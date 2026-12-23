import { createHash } from 'node:crypto';
import { chatComplete, DEFAULT_OPENAI_MODEL } from './ai.js';
import { sanitizeFlow } from './flows.js';
import { buildServerPlan, enforcePlanCounts, recomputePlanStats, roleKey, singularName, ROLE_LIMITS } from './server-builder.js';

const CACHE_TTL = 20 * 60 * 1000;
const CACHE_LIMIT = 200;
const FAILURE_TTL = 2 * 60 * 1000;
const DEFAULT_TIMEOUT = 32000;

const PERMISSIONS = new Set([
  'administrator',
  'manageChannels',
  'manageRoles',
  'manageMessages',
  'manageThreads',
  'kickMembers',
  'banMembers',
  'moderateMembers',
  'manageNicknames',
  'viewAuditLog',
  'mentionEveryone',
  'manageWebhooks',
  'sendMessages',
  'embedLinks',
  'attachFiles',
  'readMessageHistory',
  'addReactions',
  'useExternalEmojis',
  'connect',
  'speak',
  'stream',
  'muteMembers',
  'deafenMembers',
  'moveMembers',
  'createInstantInvite',
  'prioritySpeaker',
]);

const CHANNEL_TYPES = new Set(['text', 'voice', 'announcement', 'forum']);
const ACCESS = new Set(['', 'readonly', 'staff']);
const TRIGGERS = new Set(['join', 'leave', 'keyword', 'reaction', 'button', 'schedule', 'booster', 'botJoin', 'automation', 'dm', 'slash']);
const BLOCK_TYPES = new Set([
  'message', 'embed', 'button', 'image', 'reply', 'dm', 'role', 'react', 'wait', 'typing',
  'thread', 'log', 'poll', 'level', 'delete', 'cooldown', 'setvar',
]);

const CACHE = new Map();
const FAILURES = new Map();

let providerDownUntil = 0;
let providerFailures = 0;

function providersDown() {
  return Date.now() < providerDownUntil;
}

function noteProviderResult(ok) {
  if (ok) {
    providerFailures = 0;
    providerDownUntil = 0;
    return;
  }
  providerFailures += 1;
  if (providerFailures >= 2) providerDownUntil = Date.now() + 45 * 1000;
}

const str = (value, max = 300) => String(value ?? '').trim().slice(0, max);

function norm(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function slug(value, max = 32) {
  return norm(value)
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max);
}

function hexColor(value, fallback = '#7c5cff') {
  const hex = String(value || '').replace('#', '').trim();
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : fallback;
}

function cleanChannelName(value) {
  return String(value || '')
    .replace(/^#+/, '')
    .replace(/[\\/:*?"<>|@`]/g, '')
    .replace(/\s+/g, '-')
    .toLowerCase()
    .trim()
    .slice(0, 100);
}

function cleanRoleName(value) {
  return String(value || '')
    .replace(/^@+/, '')
    .replace(/_+/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^[^:]{0,40}:\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function aiEnabled(flag) {
  if (flag === false) return false;
  const mode = norm(process.env.AI_BUILDER || 'auto');
  return !['off', '0', 'false', 'local', 'disabled'].includes(mode);
}

function timeoutMs() {
  const value = Number(process.env.AI_BUILDER_TIMEOUT_MS);
  return Number.isFinite(value) && value >= 3000 ? Math.min(value, 60000) : DEFAULT_TIMEOUT;
}

function cacheKey(payload) {
  return createHash('sha1').update(JSON.stringify(payload)).digest('hex');
}

function readCache(key) {
  const entry = CACHE.get(key);
  if (!entry || Date.now() - entry.at > CACHE_TTL) {
    CACHE.delete(key);
    return null;
  }
  return entry.plan;
}

function writeCache(key, plan) {
  CACHE.set(key, { plan, at: Date.now() });
  if (CACHE.size > CACHE_LIMIT) CACHE.delete(CACHE.keys().next().value);
  return plan;
}

function recentFailure(key) {
  const at = FAILURES.get(key);
  if (!at) return false;
  if (Date.now() - at > FAILURE_TTL) {
    FAILURES.delete(key);
    return false;
  }
  return true;
}

function markFailure(key) {
  FAILURES.set(key, Date.now());
  if (FAILURES.size > CACHE_LIMIT) FAILURES.delete(FAILURES.keys().next().value);
}

function balancedObject(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  return null;
}

function extractJSON(text) {
  const raw = String(text || '').replace(/```(?:json)?/gi, '').trim();
  if (!raw) return null;
  const candidates = [];
  for (let index = 0; index < raw.length; index += 1) {
    if (raw[index] !== '{') continue;
    const candidate = balancedObject(raw, index);
    if (candidate) candidates.push(candidate);
    if (candidates.length >= 4) break;
  }
  for (const candidate of candidates) {
    const parsed = parseObject(candidate);
    if (parsed) return parsed;
  }
  return salvageJSON(raw);
}

function parseObject(body) {
  for (const attempt of [body, body.replace(/,\s*([}\]])/g, '$1')]) {
    try {
      const parsed = JSON.parse(attempt);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Try the repaired version or the next candidate.
    }
  }
  return null;
}

function salvageJSON(raw) {
  const start = raw.indexOf('{');
  if (start === -1) return null;
  const stack = [];
  const cuts = [];
  let inString = false;
  let escaped = false;
  for (let index = start; index < raw.length; index += 1) {
    const char = raw[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === '{' || char === '[') stack.push(char);
    else if (char === '}' || char === ']') stack.pop();
    else if (char === ',') cuts.push({ at: index, stack: [...stack] });
    if (stack.length === 0) break;
  }
  for (let index = cuts.length - 1; index >= Math.max(0, cuts.length - 120); index -= 1) {
    const { at, stack: open } = cuts[index];
    const closers = open
      .slice()
      .reverse()
      .map((char) => (char === '{' ? '}' : ']'))
      .join('');
    const parsed = parseObject(`${raw.slice(start, at)}${closers}`);
    if (parsed && (parsed.roles || parsed.categories || parsed.flows)) return parsed;
  }
  return null;
}

function budgets(base) {
  return {
    roleBudget: Math.max(5, (base.roles || []).length, (base.intent?.requiredRoles || []).length + 4),
    categoryBudget: Math.max(3, (base.categories || []).length),
    commandBudget: Math.max(10, (base.commands || []).length),
    flowBudget: Math.max(4, (base.flows || []).length),
    excluded: (base.intent?.exclusions || []).map((entry) => entry.label).join(', ') || 'aucune',
    voice: base.intent?.wantsVoice ? 'oui' : 'non',
    roleExample: (base.roles || [])[0]?.name || '👑 Fondateur',
    categoryExample: (base.categories || [])[0]?.name || '🚀・Accueil',
    channelExample: (base.categories || [])[0]?.channels?.[0]?.name || '📢・annonces',
  };
}

const SYSTEM = [
  'Tu es un architecte de serveurs Discord et un expert en communautés.',
  'Tu conçois des serveurs cohérents, utiles et bien nommés, jamais génériques.',
  'Tu comprends les demandes écrites en français courant, même approximatives : tu identifies le thème, le public et ce que la personne veut vraiment faire sur son serveur.',
  'Tu réponds UNIQUEMENT avec un objet JSON valide et compact, sur une seule ligne, sans texte autour ni balise de code.',
  'Tu écris en français simple, avec des noms courts, clairs, sans abréviation inventée et sans doublon.',
].join(' ');

function buildStructureMessages(prompt, base) {
  const budget = budgets(base);
  const gameName = str(base.intent?.game, 60);
  const gameLine = gameName
    ? `\n- Jeu : ${gameName}. Crée des rôles, des salons et des catégories propres à ce jeu (modes, rangs, classes, agents, maps, ressources, sessions), pas seulement des salons génériques.`
    : '';

  const user = `Construis la structure du serveur Discord demandé.

DEMANDE DE L'UTILISATEUR :
"""
${prompt}
"""

CONTRAINTES :
- Entre 5 et ${budget.roleBudget} rôles : un rôle fondateur/propriétaire avec la permission administrator, un rôle de modération, le rôle membre, un rôle Bot, puis TOUS les rôles du thème (grades dans l'ordre hiérarchique + spécialités/fonctions), y compris ceux cités dans la demande.${gameLine}
- Un seul rôle par fonction : pas de doublon du type "Admin" + "Administrateur" ou "Membre" + "Membres".
- Chaque rôle a une couleur hexadécimale, hoist et mentionable explicites, et la liste exacte de ses permissions (tableau vide si aucune). Le rôle fondateur vient en premier (plus haut dans la hiérarchie).
- Chaque catégorie contient au moins 2 salons utiles et chaque salon un topic spécifique de 70 caractères maximum.
- Au moins ${Math.max(budget.categoryBudget, 5)} catégories et au moins 3 salons par catégorie : pas de maximum, tu peux en créer autant que la demande le justifie (un seul salon par besoin).
- Aucun salon redondant : un seul salon par besoin (pas de #support + #tickets, ni #signaler + #signalements, ni #general + #discussion).
- Chaque salon doit servir à quelque chose de précis dans ce serveur ; pas de salon décoratif.
- Entre 10 et ${Math.min(budget.commandBudget, 14)} commandes réellement utiles (accueil, aide, règles, annonces, support, animation, modération), réponse de 220 caractères maximum.
- Salons vocaux : ${budget.voice}. Éléments à exclure : ${budget.excluded}.
- Reprends les rôles, salons et catégories explicitement cités dans la demande, avec leurs noms exacts.
- Complète la hiérarchie : si le thème a des grades ou des fonctions (armée, police, école, entreprise, sport, jeu…), liste TOUS les rôles pertinents de ce thème, du plus haut au plus bas, puis les spécialités. Ne t'arrête pas aux rôles cités.
- Si la demande parle d'un sujet précis (foot, musique, classe, jeu, métier…), les rôles et les salons doivent parler de ce sujet, pas de la vie générique d'un serveur Discord.
- Le champ "summary" reformule la demande en une phrase simple : on doit y reconnaître le thème et le public voulus.
- Pertinence obligatoire : chaque rôle et chaque salon doit servir un usage cité ou directement déduit de la demande. Interdit d'ajouter des salons génériques non demandés (memes, suggestions, giveaways, niveaux, classement, statistiques, coups-de-cœur) ou des rôles décoratifs.
- Un nom de rôle fait 1 à 3 mots, jamais une phrase. Un nom de salon fait 1 à 3 mots en minuscules avec des tirets.
- Noms compréhensibles par un débutant : des mots français courants, jamais d'abréviation inventée ("Adm", "Modo", "Staf", "Gér" sont interdits) ni de numéro ("Salon 2", "Rôle 3").
- Chaque rôle doit correspondre à une fonction réelle de CE serveur : on doit comprendre à quoi il sert rien qu'en lisant son nom (Joueur, Coach, Gardien, Modérateur, Annonceur…).
- Chaque catégorie regroupe des salons qui vont ensemble et porte un nom d'usage clair (Accueil, Matchs, Entraînements, Support…), pas un nom décoratif.
- Noms : imite ce style, emoji + séparateur : "${budget.roleExample}", "${budget.categoryExample}", "${budget.channelExample}".
- Les sujets (topic) font 70 caractères maximum : une phrase en français qui dit ce qu'on écrit dans ce salon.
- Aucune permission inventée : utilise uniquement ${[...PERMISSIONS].join(', ')}.

FORMAT EXACT :
{"guildName":"nom du serveur","summary":"une phrase","memberRole":"nom exact d'un rôle","staffRoles":["nom exact d'un rôle staff"],"supportCategory":"nom exact d'une catégorie","roles":[{"name":"👑 Fondateur","color":"#f5b942","permissions":["administrator"],"hoist":true,"mentionable":false}],"categories":[{"name":"🚀・Accueil","channels":[{"name":"annonces","type":"text","topic":"Annonces officielles","access":"readonly"}]}],"commands":[{"name":"accueil","description":"Affiche l'accueil","response":"Bienvenue {user} sur **{server}** !"}],"flows":[{"name":"🚪 Arrivée","description":"Accueille les nouveaux membres","trigger":{"type":"join"},"blocks":[{"type":"message","channel":"annonces","text":"Bienvenue {{user.mention}} !"},{"type":"role","action":"add","role":"nom exact d'un rôle"},{"type":"dm","text":"Bienvenue sur {{server.name}} !"}]}]}

RÈGLES POUR LES SALONS :
- type ∈ text, voice, announcement, forum.
- access ∈ readonly (lecture seule), staff (staff uniquement), "" (public).
- Le nom ne contient ni "#" ni espace.

FLUX AUTOMATIQUES (dans le même JSON, clé "flows") :
- Entre 4 et ${budget.flowBudget} flux, chacun avec 4 à 7 blocs, utiles à cette communauté (arrivée, départ, support, règles, animation).
- Utilise uniquement les salons et rôles que tu définis toi-même ci-dessus (noms exacts).
- trigger.type ∈ ${[...TRIGGERS].join(', ')}.
- blocks[].type ∈ ${[...BLOCK_TYPES].join(', ')}.
- Champs par bloc : message {channel, text} ; embed {channel, title, description, color, footer, image} ; button {channel, text, buttons:[{label, value}]} ; image {channel, url} ; reply {text} ; dm {text} ; role {action: add|remove, role} ; react {emoji} ; wait {seconds} ; typing {seconds} ; thread {name} ; log {text} ; poll {channel, question, options} ; level {amount} ; delete {channel, amount} ; cooldown {seconds} ; setvar {name, value}.
- Textes de 250 caractères maximum. Variables : {user}, {server}, {{user.mention}}, {{user.name}}, {{server.name}}.

Réponds maintenant avec le JSON complet, compact, sans commentaire.`;

  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: user },
  ];
}


const ROLE_STOPWORDS = new Set([
  'un', 'une', 'des', 'de', 'du', 'la', 'le', 'les', 'et', 'ou', 'avec', 'pour', 'dans', 'sur', 'aux', 'au', 'par',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'ce', 'cette', 'ces', 'tout', 'tous', 'toutes', 'chaque',
]);

const STRUCTURAL_WORDS = new Set([
  'salon', 'salons', 'categorie', 'categories', 'commande', 'commandes', 'flux', 'automatisation',
  'automatisations', 'panneau', 'panneaux', 'role', 'roles',
]);

function normalizeRole(role, index) {
  const name = cleanRoleName(role?.name);
  if (name.length < 2) return null;
  const words = norm(name).split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length || words.length > 3) return null;
  if (ROLE_STOPWORDS.has(words[0])) return null;
  if (words.some((word) => STRUCTURAL_WORDS.has(word))) return null;
  const permissions = Array.isArray(role?.permissions)
    ? uniqueBy(role.permissions.map((value) => str(value, 40)).filter((value) => PERMISSIONS.has(value)), (value) => value).slice(0, 10)
    : [];
  const palette = ['#f5b942', '#e05c5c', '#4aa3ff', '#41c48b', '#b57cff', '#ff8a5c', '#5cc8d7'];
  return {
    name,
    color: hexColor(role?.color, palette[index % palette.length]),
    permissions,
    hoist: Boolean(role?.hoist),
    mentionable: Boolean(role?.mentionable),
  };
}

function normalizeChannel(channel, index) {
  const name = cleanChannelName(channel?.name);
  if (name.length < 1 || name.length > 40) return null;
  const words = norm(name).split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length || words.length > 4) return null;
  const type = CHANNEL_TYPES.has(channel?.type) ? channel.type : 'text';
  const access = ACCESS.has(channel?.access) ? channel.access : '';
  return {
    name,
    type,
    topic: str(channel?.topic, 180),
    access: type === 'voice' ? '' : access,
    _index: index,
  };
}

function normalizeCategory(category, index) {
  const name = str(category?.name, 100) || `📁・catégorie-${index + 1}`;
  const channels = uniqueBy(
    (Array.isArray(category?.channels) ? category.channels : [])
      .map((channel, position) => normalizeChannel(channel, position))
      .filter(Boolean),
    (channel) => `${channel.type}:${norm(channel.name)}`,
  );
  if (!channels.length) return null;
  return {
    key: slug(name, 30) || `categorie-${index + 1}`,
    name,
    priority: index + 1,
    channels: channels.map(({ _index, ...channel }) => channel),
  };
}

function normalizeCommand(command, base, index) {
  const name = slug(command?.name, 32);
  if (name.length < 2) return null;
  const description = str(command?.description, 100) || `Commande ${name}`;
  const response = str(command?.response, 1200);
  if (!response) return null;
  return {
    name,
    description,
    response,
    embed: {
      title: `✨ ${description.slice(0, 90)}`,
      description: '',
      color: base.theme?.accent || '#7c5cff',
      footer: `KyllBot Studio • ${base.theme?.label || 'KyllBot'}`,
    },
    cooldown: 3 + (index % 3),
    variants: [],
    variantMode: false,
    enabled: true,
  };
}

function normalizeFlow(flow, index) {
  const name = str(flow?.name, 60);
  if (name.length < 2) return null;
  const blocks = Array.isArray(flow?.blocks) ? flow.blocks.filter((block) => BLOCK_TYPES.has(block?.type)) : [];
  if (blocks.length < 2) return null;
  const triggerType = TRIGGERS.has(flow?.trigger?.type) ? flow.trigger.type : 'join';
  try {
    const flowPlan = sanitizeFlow({
      name,
      description: str(flow?.description, 200),
      trigger: { ...(flow?.trigger || {}), type: triggerType },
      blocks,
    });
    if (!flowPlan.blocks || flowPlan.blocks.length < 2) return null;
    return {
      name: flowPlan.name,
      description: flowPlan.description,
      trigger: flowPlan.trigger,
      blocks: flowPlan.blocks,
      enabled: true,
      variables: flowPlan.variables,
      _index: index,
    };
  } catch {
    return null;
  }
}

function normalizeAIPlan(raw, base) {
  const roles = uniqueBy(
    (Array.isArray(raw?.roles) ? raw.roles : []).map(normalizeRole).filter(Boolean),
    (role) => roleKey(role.name) || norm(role.name),
  ).slice(0, MAX_PLAN_ROLES);

  const categories = uniqueBy(
    (Array.isArray(raw?.categories) ? raw.categories : []).map(normalizeCategory).filter(Boolean),
    (category) => norm(category.name),
  ).slice(0, 50);

  const channelBudget = Math.min(MAX_PLAN_CHANNELS, Math.max(12, (base.stats?.channels || 24) * 2));
  let channelCount = 0;
  const seenChannels = new Set();
  const limitedCategories = categories
    .map((category) => {
      const room = Math.max(0, channelBudget - channelCount);
      const channels = category.channels
        .filter((channel) => {
          const key = `${channel.type}:${norm(channel.name)}`;
          if (seenChannels.has(key)) return false;
          seenChannels.add(key);
          return true;
        })
        .slice(0, room);
      channelCount += channels.length;
      return { ...category, channels };
    })
    .filter((category) => category.channels.length);

  const commands = uniqueBy(
    (Array.isArray(raw?.commands) ? raw.commands : []).map((command, index) => normalizeCommand(command, base, index)).filter(Boolean),
    (command) => command.name,
  ).slice(0, Math.max(8, (base.commands || []).length));

  const flows = uniqueBy(
    (Array.isArray(raw?.flows) ? raw.flows : []).map(normalizeFlow).filter(Boolean),
    (flow) => norm(flow.name),
  )
    .slice(0, Math.max(4, (base.flows || []).length))
    .map(({ _index, ...flow }) => flow);

  return {
    guildName: str(raw?.guildName, 100),
    summary: str(raw?.summary, 200),
    memberRole: str(raw?.memberRole, 100),
    staffRoles: (Array.isArray(raw?.staffRoles) ? raw.staffRoles : []).map((value) => str(value, 100)).filter(Boolean).slice(0, 4),
    supportCategory: str(raw?.supportCategory, 100),
    roles,
    categories: limitedCategories,
    commands,
    flows,
  };
}

const CHANNEL_GROUPS = [
  ['bienvenue', 'welcome', 'accueil', 'arrivee', 'presentation', 'presentations', 'introduction', 'introductions'],
  ['regle', 'regles', 'reglement', 'reglements', 'charte'],
  ['annonce', 'annonces', 'news', 'actualite', 'actualites', 'information', 'informations'],
  ['support', 'ticket', 'tickets', 'aide', 'entraide', 'assistance'],
  ['role', 'roles', 'choix', 'reaction', 'reactions'],
  ['log', 'logs', 'journal', 'journaux', 'staff'],
  ['niveau', 'niveaux', 'progression', 'classement', 'classe'],
  ['general', 'discussion', 'bavardage', 'chat', 'salon', 'taverne', 'communaute'],
  ['suggestion', 'suggestions', 'idee', 'idees'],
  ['bug', 'bugs', 'signaler', 'signalement', 'signalements'],
  ['operation', 'operations', 'briefing', 'briefings', 'rapport', 'rapports', 'debriefing', 'debriefings', 'ordre', 'ordres', 'mission', 'missions', 'tactique', 'tactiques'],
  ['recrutement', 'recrutements', 'candidature', 'candidatures', 'engagement', 'engagements'],
  ['galerie', 'galeries', 'photo', 'photos', 'portfolio'],
  ['defi', 'defis', 'challenge', 'concours', 'evenement', 'evenements'],
].map((group) => group.map((word) => norm(word)));

function channelGroup(value) {
  const key = norm(value).replace(/[^a-z0-9]/g, '');
  if (!key) return -1;
  return CHANNEL_GROUPS.findIndex((group) =>
    group.some((word) => key === word || (word.length >= 4 && key.startsWith(word)) || (key.length >= 4 && word.startsWith(key))),
  );
}

// Variante stricte : « staff-general » et « staff-logs » ne sont pas des doublons,
// alors que « support » et « tickets » le sont.
function channelGroupExact(value) {
  const key = norm(value).replace(/[^a-z0-9]/g, '');
  if (!key) return -1;
  return CHANNEL_GROUPS.findIndex((group) => group.includes(key));
}

function channelBySlug(categories, wanted) {
  const target = slug(wanted, 60);
  if (!target) return '';
  const all = (categories || []).flatMap((category) => category.channels || []);
  const exact = all.find((channel) => slug(channel.name, 60) === target);
  if (exact) return exact.name;
  const group = channelGroup(target);
  if (group !== -1) {
    const member = all.find((channel) => channelGroup(slug(channel.name, 60)) === group);
    if (member) return member.name;
  }
  const partial = all.find((channel) => {
    const key = slug(channel.name, 60);
    return key && (key.includes(target) || target.includes(key));
  });
  return partial ? partial.name : '';
}

function fallbackChannel(categories) {
  const all = (categories || []).flatMap((category) => category.channels || []);
  const staffCategory = (categories || []).find((category) =>
    /staff|support|equipe|coulisses|admin|moderation|secret|ticket/.test(norm(category.name)),
  );
  const staffChannel = (staffCategory?.channels || []).find((channel) => channel.type !== 'voice');
  return staffChannel?.name || all.find((channel) => channel.type !== 'voice')?.name || all[0]?.name || '';
}

function generalChannel(categories) {
  const all = (categories || []).flatMap((category) => category.channels || []);
  const preferred = all.find((channel) => /general|discussion|bavardage|chat|salon|taverne|communaute/.test(slug(channel.name, 60)));
  if (preferred) return preferred.name;
  const open = all.find((channel) => channel.type === 'text' && channel.access === '');
  return open?.name || all.find((channel) => channel.type === 'text')?.name || all[0]?.name || '';
}

function resolveChannelRefs(value, categories, fallback = '') {
  if (typeof value === 'string') {
    if (!value.includes('#')) return value;
    return value.replace(/#([\p{L}\p{N}_-]+)/gu, (match, slug) => {
      const name = channelBySlug(categories, slug) || fallback;
      return name ? `#${name}` : match;
    });
  }
  if (Array.isArray(value)) return value.map((entry) => resolveChannelRefs(entry, categories, fallback));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, resolveChannelRefs(entry, categories, fallback)]),
    );
  }
  return value;
}

function alignPanels(panels, categories) {
  const used = new Set();
  return (panels || [])
    .map((panel) => {
      const name = channelBySlug(categories, panel.channelName);
      if (!name || used.has(name)) return null;
      used.add(name);
      return { ...panel, channelName: name };
    })
    .filter(Boolean);
}

function remapStrings(value, map) {
  if (typeof value === 'string') {
    let next = value;
    for (const [from, to] of map) {
      if (from && to && from !== to) next = next.split(from).join(to);
    }
    return next;
  }
  if (Array.isArray(value)) return value.map((entry) => remapStrings(entry, map));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, remapStrings(entry, map)]));
  }
  return value;
}

const channelSlugOf = (value) => norm(value).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);

const MAX_PLAN_ROLES = 40;
const MAX_PLAN_CHANNELS = 200;
const ESSENTIAL_ROLE_TESTS = [/(^|\s)bot(\s|$)/, /support|ticket|aide/];

const plainWords = (value) => norm(value).replace(/[^a-z0-9]+/g, ' ').trim();

function sameRole(left, right) {
  if (plainWords(left) === plainWords(right)) return true;
  const leftKey = roleKey(left);
  const rightKey = roleKey(right);
  return Boolean(leftKey && rightKey && leftKey === rightKey);
}

const FILLER_CHANNELS = new Set([
  'presentation', 'presentations', 'memes', 'suggestion', 'suggestions',
  'coups-de-coeur', 'giveaway', 'giveaways', 'niveau', 'niveaux', 'classement', 'statistiques',
]);

function pickCategoryForChannel(categories, name) {
  const group = channelGroup(name);
  if (group >= 0) {
    const match = categories.find((category) =>
      (category.channels || []).some((channel) => channelGroup(channel.name) === group),
    );
    if (match) return match;
  }
  return [...categories].sort((left, right) => (right.channels || []).length - (left.channels || []).length)[0];
}

function ensureRequestedItems(base, plan) {
  const requestedRoles = (base.intent?.requiredRoles || base.intent?.explicitRoles || [])
    .filter((name) => cleanRoleName(name).length >= 2);
  if (requestedRoles.length) {
    const isRequested = (role) => requestedRoles.some((name) => sameRole(role.name, name));
    const resolved = requestedRoles.map(
      (name) =>
        (plan.roles || []).find((role) => sameRole(role.name, name))
        || { name: cleanRoleName(name), color: '#41c48b', permissions: [], hoist: false, mentionable: true },
    );
    const keepFirst = (role) => (role.permissions || []).length || ESSENTIAL_ROLE_TESTS.some((test) => test.test(plainWords(role.name)));
    const staff = (plan.roles || []).filter((role) => keepFirst(role) && !isRequested(role));
    const others = (plan.roles || []).filter((role) => !keepFirst(role) && !isRequested(role));
    plan.roles = [...staff, ...resolved, ...others].slice(0, MAX_PLAN_ROLES);
  }

  for (const test of ESSENTIAL_ROLE_TESTS) {
    if ((plan.roles || []).some((role) => test.test(plainWords(role.name)))) continue;
    const source = (base.roles || []).find((role) => test.test(plainWords(role.name)));
    if (source) plan.roles = [...(plan.roles || []), source];
  }

  const categories = (plan.categories || []).map((category) => ({ ...category, channels: [...(category.channels || [])] }));
  const baseChannelKeys = new Set(
    (base.categories || []).flatMap((category) => (category.channels || []).map((channel) => singularName(channel.name))),
  );
  for (const category of categories) {
    const seenGroups = new Set();
    category.channels = category.channels.filter((channel) => {
      const key = singularName(channel.name);
      if (FILLER_CHANNELS.has(key) && !baseChannelKeys.has(key)) return false;
      const group = channelGroupExact(channel.name);
      const groupKey = group >= 0 ? `g${group}` : `n${key}`;
      if (seenGroups.has(groupKey)) return false;
      seenGroups.add(groupKey);
      return true;
    });
  }
  const known = new Set(categories.flatMap((category) => category.channels.map((channel) => singularName(channel.name))));
  for (const name of base.intent?.explicitChannels || []) {
    const key = singularName(name);
    if (!key || known.has(key)) continue;
    const slug = norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
    const target = pickCategoryForChannel(categories, name);
    if (!slug || !target) continue;
    target.channels.push({
      name: slug,
      type: 'text',
      topic: `Salon « ${str(name, 60)} » ajouté depuis ta demande.`,
      access: '',
      _index: target.channels.length,
    });
    known.add(key);
  }
  organiseChannels(categories);
  padThinCategories(categories, base.categories || []);
  ensureCoreCategories(categories, base.categories || []);
  plan.categories = categories.filter((category) => category.channels.length);
  return plan;
}

const CORE_CATEGORY_NAMES = { support: '🛟・Support', staff: '🛠️・Staff' };

function ensureCoreCategories(categories, baseCategories) {
  for (const key of ['support', 'staff']) {
    const base = baseCategories.find((category) => category.key === key);
    if (!base) continue;
    const present = categories.some((category) =>
      category.channels.some((channel) => channelGroup(channel.name) === channelGroup(key)),
    );
    if (present) continue;
    const channels = (base.channels || [])
      .filter((channel) => channel.type !== 'voice')
      .map((channel, index) => ({
        ...channel,
        name: channelSlugOf(channel.name) || channel.name,
        _index: index,
      }));
    if (channels.length) categories.push({ ...base, name: CORE_CATEGORY_NAMES[key] || base.name, channels });
  }
}

const PAD_MIN_CHANNELS = 4;
const PAD_CORE_CHANNELS = new Set([
  'annonce', 'regle', 'bienvenue', 'role', 'verification',
  'support', 'signaler', 'bug', 'log', 'signalement', 'ticket', 'candidature', 'recrutement',
]);

function padThinCategories(categories, baseCategories) {
  const usedNames = new Set();
  const usedGroups = new Set();
  for (const category of categories) {
    for (const channel of category.channels) {
      usedNames.add(singularName(channel.name));
      const group = channelGroup(channel.name);
      if (group >= 0) usedGroups.add(group);
    }
  }

  for (const category of categories) {
    if (category.channels.length >= PAD_MIN_CHANNELS) continue;
    const words = new Set(plainWords(category.name).split(' ').filter(Boolean));
    const byName = baseCategories.find((base) =>
      plainWords(base.name).split(' ').some((word) => word.length > 3 && words.has(word)),
    );
    const groups = new Set(category.channels.map((channel) => channelGroup(channel.name)).filter((group) => group >= 0));
    const byGroup = baseCategories.find((base) =>
      (base.channels || []).some((channel) => groups.has(channelGroup(channel.name))),
    );
    const source = byName || byGroup;
    if (!source) continue;
    for (const channel of source.channels || []) {
      if (category.channels.length >= PAD_MIN_CHANNELS) break;
      if (channel.type === 'voice') continue;
      const key = singularName(channel.name);
      if (!PAD_CORE_CHANNELS.has(key) || usedNames.has(key)) continue;
      const group = channelGroup(channel.name);
      if (group >= 0 && usedGroups.has(group)) continue;
      category.channels.push({
        name: channelSlugOf(channel.name) || key.replace(/\s+/g, '-'),
        type: 'text',
        topic: channel.topic || '',
        access: channel.access || '',
        _index: category.channels.length,
      });
      usedNames.add(key);
      if (group >= 0) usedGroups.add(group);
    }
  }
}

function groupOwnerIndex(categories, group) {
  const owners = categories
    .map((category, index) => ({ category, index }))
    .filter(({ category }) => (category.channels || []).some((channel) => channelGroup(channel.name) === group));
  if (!owners.length) return -1;
  const words = CHANNEL_GROUPS[group];
  const named = owners.find(({ category }) => {
    const parts = plainWords(category.name).split(' ').filter(Boolean);
    return words.some((word) => word.length >= 4 && parts.some((part) => part === word || part.startsWith(word)));
  });
  return named ? named.index : -1;
}

function organiseChannels(categories) {
  const groups = new Set();
  for (const category of categories) {
    for (const channel of category.channels) {
      const group = channelGroup(channel.name);
      if (group >= 0) groups.add(group);
    }
  }
  const owners = new Map([...groups].map((group) => [group, groupOwnerIndex(categories, group)]));
  categories.forEach((category, index) => {
    const moved = [];
    category.channels = category.channels.filter((channel) => {
      const group = channelGroup(channel.name);
      const owner = group >= 0 ? owners.get(group) : -1;
      if (owner === undefined || owner < 0 || owner === index) return true;
      moved.push(channel);
      return false;
    });
    for (const channel of moved) {
      categories[owners.get(channelGroup(channel.name))].channels.push(channel);
    }
  });

  const seen = new Set();
  for (const category of categories) {
    category.channels = category.channels.filter((channel) => {
      const key = singularName(channel.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  return categories;
}

function mergePlan(base, ai, { preferAI = false, aiConfig = null } = {}) {
  const plan = { ...base };
  const rolesReplaced = ai.roles.length >= (preferAI ? 1 : 4);
  const categoriesReplaced = ai.categories.length >= (preferAI ? 1 : 3);
  const flowsReplaced = ai.flows.length >= (preferAI ? 1 : 3);
  const replacedStructure = rolesReplaced || categoriesReplaced;

  if (rolesReplaced) plan.roles = ai.roles;
  if (categoriesReplaced) plan.categories = ai.categories;
  if (ai.commands.length >= (preferAI ? 1 : 5)) plan.commands = ai.commands;
  if (flowsReplaced) plan.flows = ai.flows;
  if (ai.guildName.length >= 2) plan.guildName = ai.guildName;
  if (ai.summary.length >= 10) {
    plan.summary = ai.summary;
    if (plan.theme) plan.theme = { ...plan.theme, tagline: ai.summary };
  }
  if (!flowsReplaced && categoriesReplaced && base.theme?.label) {
    const suffix = ` ・ ${base.theme.label}`;
    plan.flows = (plan.flows || []).map((flow) => ({ ...flow, name: String(flow.name || '').split(suffix).join('') }));
  }

  const memberRole = [ai.memberRole, ...ai.roles.map((role) => role.name)]
    .find((name) => name && ai.roles.some((role) => norm(role.name) === norm(name)))
    || ai.roles.find((role) => !role.permissions.length)?.name
    || '';
  const supportCategory = ai.supportCategory
    || ai.categories.find((category) => /support|ticket|aide|entraide/.test(norm(category.name)))?.name
    || '';

  if (replacedStructure) {
    const baseMember = (base.roles || []).find((role) => !(role.permissions || []).length)?.name || '';
    const baseSupport = (base.categories || []).find((category) => category.key === 'support')?.name || '';
    const map = [
      [baseMember, memberRole],
      [baseSupport, supportCategory],
      ...(base.roles || [])
        .filter((role) => (role.permissions || []).length)
        .map((role) => [role.name, ai.staffRoles[0] || role.name]),
    ].filter(([from, to]) => from && to && from !== to);
    if (map.length) {
      plan.automations = remapStrings(base.automations || [], map);
      plan.panels = remapStrings(base.panels || [], map);
      plan.live = remapStrings(base.live || [], map);
      if (!flowsReplaced) plan.flows = remapStrings(plan.flows || [], map);
    }
    if (categoriesReplaced) {
      const fallback = fallbackChannel(plan.categories);
      plan.panels = alignPanels(plan.panels || [], plan.categories);
      plan.automations = resolveChannelRefs(plan.automations || [], plan.categories, fallback);
      plan.live = resolveChannelRefs(plan.live || [], plan.categories, fallback);
      plan.flows = resolveChannelRefs(plan.flows || [], plan.categories, generalChannel(plan.categories));
    }
  }

  ensureRequestedItems(base, plan);
  if (categoriesReplaced) {
    const fallback = fallbackChannel(plan.categories);
    plan.panels = alignPanels(plan.panels || [], plan.categories);
    plan.automations = resolveChannelRefs(plan.automations || [], plan.categories, fallback);
    plan.live = resolveChannelRefs(plan.live || [], plan.categories, fallback);
    plan.flows = resolveChannelRefs(plan.flows || [], plan.categories, generalChannel(plan.categories));
  }

  plan.intent = {
    ...(base.intent || {}),
    generatedBy: 'ai',
    aiModel: str(
      aiConfig?.model
        || process.env.OPENAI_MODEL
        || (aiConfig?.provider === 'openai' || process.env.OPENAI_API_KEY ? DEFAULT_OPENAI_MODEL : 'free'),
      60,
    ),
    aiAt: new Date().toISOString(),
  };
  return recomputePlanStats(plan);
}

async function requestJSON(messages, maxTokens, label, { retryEmpty = false, timeout = 0, ai = null } = {}) {
  const limit = timeout ? Math.min(timeout, timeoutMs()) : timeoutMs();
  const debug = process.env.AI_PLAN_DEBUG === '1';
  const aiCall = ai ? { provider: ai.provider, apiKey: ai.key, model: ai.model } : {};
  let text = await chatComplete({ messages, maxTokens, temperature: 0.5, json: true, timeoutMs: limit, ...aiCall });
  if (debug) {
    console.error(`[ai-plan] ${label} raw:`, String(text || '').length, String(text || '').slice(-160));
  }
  let parsed = extractJSON(text);
  if (parsed) return parsed;

  if (!String(text || '').trim()) {
    if (retryEmpty) {
      text = await chatComplete({ messages, maxTokens, temperature: 0.7, json: true, timeoutMs: limit, ...aiCall });
      if (debug) console.error(`[ai-plan] ${label} empty retry:`, String(text || '').length);
      parsed = extractJSON(text);
      if (parsed) return parsed;
    }
    return null;
  }

  const retry = await chatComplete({
    messages: [
      ...messages,
      { role: 'assistant', content: str(text, 4000) || '{}' },
      { role: 'user', content: 'Ton JSON est invalide, tronqué ou trop long. Renvoie uniquement le JSON complet et compact, sans texte ni balise de code.' },
    ],
    maxTokens,
    temperature: 0.2,
    json: true,
    timeoutMs: limit,
    ...aiCall,
  });
  if (debug) console.error(`[ai-plan] ${label} retry raw:`, String(retry || '').length, String(retry || '').slice(-160));
  return extractJSON(retry);
}

export async function generateServerPlan(prompt, options = {}) {
  const { botName = 'KyllBot', serverName = '', styles = {}, styleSeed = '', cacheKey: scope = '', useAI = true, ai = null, existing = null, theme = '', keywordText = '', keepRoles = [] } = options;
  const base = buildServerPlan(prompt, { botName, styles, serverName, styleSeed, existing, theme, keywordText, keepRoles });
  if (!aiEnabled(useAI)) return base;
  const preferAI = ai?.provider === 'openai';

  const existingTag = existing
    ? `${(existing.channels || []).length}:${(existing.roles || []).length}`
    : '';
  const key = cacheKey({ scope, prompt, botName, serverName, styles, styleSeed, existingTag });
  const cached = readCache(key);
  if (cached) return cached;
  if (recentFailure(key) || providersDown()) return base;

  try {
    const structureTokens = Math.min(24000, 6000 + budgets(base).roleBudget * 140);
    const structure = await requestJSON(buildStructureMessages(prompt, base), structureTokens, 'structure', { ai });
    if (!structure) {
      noteProviderResult(false);
      markFailure(key);
      return base;
    }
    const aiPlan = normalizeAIPlan(structure, base);
    if (process.env.AI_PLAN_DEBUG === '1') {
      console.error('[ai-plan] normalized:', {
        keys: Object.keys(structure),
        roles: aiPlan.roles.length,
        categories: aiPlan.categories.length,
        channels: aiPlan.categories.reduce((total, category) => total + category.channels.length, 0),
        commands: aiPlan.commands.length,
      });
    }
    if (aiPlan.roles.length < (preferAI ? 1 : 4) && aiPlan.categories.length < (preferAI ? 1 : 3)) {
      noteProviderResult(false);
      markFailure(key);
      return base;
    }
    noteProviderResult(true);

    const aiFlows = Array.isArray(structure.flows) ? normalizeAIPlan({ flows: structure.flows }, base).flows : [];
    if (process.env.AI_PLAN_DEBUG === '1') console.error('[ai-plan] flows:', aiFlows.length);

    const merged = mergePlan(base, { ...aiPlan, flows: aiFlows }, { preferAI, aiConfig: ai });
    return writeCache(key, enforcePlanCounts(merged, prompt));
  } catch (error) {
    if (process.env.AI_PLAN_DEBUG === '1') console.error('[ai-plan] failed:', error);
    noteProviderResult(false);
    markFailure(key);
    return base;
  }
}
