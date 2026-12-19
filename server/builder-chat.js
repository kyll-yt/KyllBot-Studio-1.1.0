import { normalizePlanName, findThemeByText } from './server-builder.js';

const MAX_PROMPT = 1800;

function plain(value) {
  return normalizePlanName(value);
}

function ascii(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const ADD_WORDS = /\b(ajoute|ajouter|rajoute|rajouter|plus|encore|beaucoup|plein|monte|augmente)\b/;
const REMOVE_WORDS = /\b(moins|enleve|enlever|retire|retirer|supprime|supprimer|reduis|reduire|reduit|baisse|petit|compact|simple)\b/;
const VOICE_WORDS = /\b(vocaux?|vocales?|voix|voice)\b/;
const TEXT_WORDS = /\b(texte|textuels?|ecrit|ecrits)\b/;

// Chaque cible sait lire « plus de », « moins de » et un nombre explicite
// (« ajoute 5 salons ») à partir des compteurs du plan courant.
const COUNT_TARGETS = [
  { key: 'voice', test: VOICE_WORDS, step: 3, floor: 0, prompt: (value) => (value > 0 ? `avec ${value} vocaux` : 'sans vocaux') },
  { key: 'channels', test: /\b(salons?|channels?|canaux)\b/, step: 5, floor: 8, prompt: (value) => `avec ${value} salons` },
  { key: 'roles', test: /\b(roles?|grades?)\b/, step: 3, floor: 4, prompt: (value) => `avec ${value} rôles` },
  { key: 'commands', test: /\b(commandes?|slash)\b/, step: 4, floor: 4, prompt: (value) => `avec ${value} commandes` },
  { key: 'categories', test: /\b(categories?)\b/, step: 1, floor: 2, prompt: (value) => `avec ${value} catégories` },
];

// Repli quand le plan courant n'est pas connu (premier message) : consignes
// déjà comprises par le constructeur.
const FALLBACK_RULES = [
  { test: /(sans|enleve|enlever|retire|retirer|supprime|supprimer|pas de|aucun|aucune)\b.{0,24}\b(vocal|vocaux|voix|voice)/, add: 'sans vocaux' },
  { test: /(moins|reduis|reduire|reduit|peu)\b.{0,20}\b(vocal|vocaux|voix)/, add: 'sans vocaux' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein)\b.{0,20}\b(vocal|vocaux|voix)/, add: 'ajoute 5 vocaux' },
  { test: /(moins|reduis|reduire|reduit|petit|compact|simple)\b.{0,20}\b(salon|salons|channel)/, add: 'petit serveur' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein|grand)\b.{0,20}\b(salon|salons|channel)/, add: 'serveur complet avec 30 salons' },
  { test: /(moins|reduis|reduire|reduit)\b.{0,20}\b(role|roles|grade)/, add: 'avec 8 rôles' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein)\b.{0,20}\b(role|roles|grade)/, add: 'avec 14 rôles' },
];

// « un rôle pour les coachs », « un rôle d'arbitre » : le rôle nommé dans le
// message, sinon ''. Les mots génériques (« plus de rôles ») ne comptent pas.
const ROLE_STOP = new Set([
  'plus', 'moins', 'autre', 'autres', 'nouveau', 'nouveaux', 'supplementaire', 'supplementaires',
  'utile', 'utiles', 'simple', 'simples', 'joli', 'jolis', 'cool', 'sympa', 'bien', 'different', 'differents',
  'pareil', 'memes', 'meme', 'tous', 'toutes', 'tout', 'encore', 'beaucoup', 'plein',
]);

export function namedRoleWord(message) {
  const flat = ascii(message).replace(/[\u2019\u02bc`]/g, "'");
  const match = flat.match(/\b(?:roles?|grades?)\s*(?:pour|comme|de|d'|:)?\s*(?:les?|la|des|un|une|mon|ma|mes)?\s*([a-z0-9-]{3,})/);
  if (!match) return '';
  const word = match[1];
  return ROLE_STOP.has(word) ? '' : word;
}

function previousCounts(previous) {
  const stats = previous?.stats || {};
  if (!stats || !Object.keys(stats).length) return null;
  return {
    voice: Number(stats.voiceChannels || 0),
    channels: Number(stats.channels || 0),
    roles: Number(stats.roles || 0),
    commands: Number(stats.commands || 0),
    categories: Number(stats.categories || 0),
  };
}

// « avec 30 salons » ou « serveur complet avec 30 salons » sont des consignes
// absolues : on ne les additionne pas aux compteurs courants.
const ABSOLUTE_COUNT = /\bavec\s+\d+\s*(?:salons?|vocaux?|voix|roles?|grades?|commandes?|categories?)\b/;

function deltaParts(text, counts, flags = {}) {
  const flat = ascii(text);
  if (ABSOLUTE_COUNT.test(flat)) return [];
  const wantsAdd = ADD_WORDS.test(flat);
  const wantsRemove = REMOVE_WORDS.test(flat);
  if (!wantsAdd && !wantsRemove) return [];
  const explicit = Number((flat.match(/(\d{1,2})/) || [])[1] || 0);
  const onlyVoice = VOICE_WORDS.test(flat) && !TEXT_WORDS.test(flat);
  const parts = [];
  let voiceDelta = 0;
  for (const target of COUNT_TARGETS) {
    if (!target.test.test(flat)) continue;
    if (target.key === 'channels' && (onlyVoice || flags.namedChannels)) continue;
    if (target.key === 'roles' && flags.namedRoles) continue;
    if (target.key === 'voice' && flags.excludeVoice) continue;
    const base = counts[target.key] || 0;
    const step = explicit || target.step;
    const value = wantsRemove ? Math.max(target.floor, base - step) : Math.min(200, base + step);
    if (target.key === 'voice') voiceDelta = value - base;
    const part = target.prompt(value);
    if (!parts.includes(part)) parts.push(part);
  }
  // Un vocal ajouté ou retiré change aussi le total de salons : sinon le
  // constructeur complète avec des salons texte pour garder le même total.
  // « sans vocaux » ne doit pas, lui, ajouter des salons pour compenser.
  if (voiceDelta && !flags.excludeVoice && !COUNT_TARGETS[1].test.test(flat)) {
    const total = Math.max(8, Math.min(200, (counts.channels || 0) + voiceDelta));
    const part = `avec ${total} salons`;
    if (!parts.includes(part)) parts.push(part);
  }
  return parts;
}

const THEME_HINTS = /\b(theme|themes|ambiance|style|univers|monde|vibe)\b/;

// « thème anime », « ambiance chill »… : le thème nommé remplace celui du prompt.
export function detectThemeChange(message) {
  const flat = ascii(message);
  if (!THEME_HINTS.test(flat)) return '';
  return findThemeByText(message)?.key || '';
}

export function chatContribution(message, previous = null) {
  const text = String(message || '').trim();
  if (!text) return '';
  const flat = ascii(text);
  const counts = previousCounts(previous);
  const namedChannels = /\bsalons?\b/.test(flat)
    && /\b(pour|sur|autour de|consacr)/.test(flat)
    && !/\d/.test(flat);
  const namedRoles = Boolean(namedRoleWord(text)) && !/\d/.test(flat);
  const excludeVoice = /\b(sans|pas de|aucun|aucune)\b[^.]{0,24}\b(vocal|vocaux|voix|voice)\b/.test(flat);
  const additions = counts ? deltaParts(text, counts, { namedChannels, namedRoles, excludeVoice }) : [];
  // « ajoute un rôle de coach » : un rôle nommé qui n'existe pas encore fait
  // grandir le plan d'un rôle, au lieu de remplacer un rôle existant.
  if (namedRoles && counts && ADD_WORDS.test(flat)) {
    const word = namedRoleWord(text);
    const exists = word && (previous?.roles || []).some((name) => {
      const current = plain(name);
      return current && (current.startsWith(plain(word)) || plain(word).startsWith(current));
    });
    if (word && !exists) additions.push(`avec ${Number(counts.roles || 0) + 1} rôles`);
    if (!additions.includes(text)) additions.unshift(text);
  }
  if (!additions.length && !namedChannels && !namedRoles) {
    for (const rule of FALLBACK_RULES) {
      if (rule.test.test(flat) && !additions.includes(rule.add)) additions.push(rule.add);
    }
  }
  const isQuestion = text.includes('?');
  const wantsTheme = THEME_HINTS.test(flat);
  // « des salons pour les entraînements » : le sujet compte autant que le
  // nombre, sinon on ajoute des salons génériques.
  const wantsTopicChannel = /\bsalons?\b/.test(flat) && /\b(pour|sur|autour de|consacr)/.test(flat);
  if (wantsTopicChannel && !additions.includes(text)) additions.push(text);
  if (!additions.length && !isQuestion && text.length <= 160) additions.push(text);
  if (wantsTheme && isQuestion) {
    const cleaned = text.replace(/[?!.]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleaned && !additions.includes(cleaned)) additions.push(cleaned);
  }
  return additions.join(' ').trim();
}

// Les compteurs du plan courant, pour que « plus de commandes » ne réinitialise
// pas les salons ajoutés lors du message précédent.
const COUNT_PHRASE = /\b(?:avec|dont|et)?\s*\d{1,2}\s*(?:salons?|vocaux?|voix|roles?|grades?|commandes?|categories?)\b/g;

function stripCounts(text) {
  return String(text || '').replace(COUNT_PHRASE, ' ').replace(/\s{2,}/g, ' ').trim();
}

const SHRINK_WORDS = /\b(petit|petite|compact|compacte|mini|simple|reduit|reduite)\b/;

function stateFragment(previous, message = '', contributions = []) {
  const stats = previous?.stats;
  if (!stats) return '';
  const parts = [];
  // Le thème choisi reste celui du plan : sans cette ligne, « combien de
  // salons ? » revenait au thème écrit dans le prompt de départ.
  if (previous?.theme) parts.push(`thème ${previous.theme}`);
  const askedVoice = contributions.some((part) => /voca|voix|voice/.test(part));
  const dropVoice = /\b(sans|pas de|aucun|aucune)\b[^.]{0,24}\b(vocal|vocaux|voix|voice)\b/.test(ascii(message));
  // « petit serveur » ou « version compacte » doivent pouvoir réduire le
  // volume : on ne réimpose alors ni le total de salons ni celui des vocaux.
  if (!SHRINK_WORDS.test(ascii(message))) {
    const channelTarget = dropVoice ? Math.max(0, Number(stats.channels || 0) - Number(stats.voiceChannels || 0)) : Number(stats.channels || 0);
    if (channelTarget) parts.push(`avec ${channelTarget} salons`);
    if (dropVoice) parts.push('sans vocaux');
    else if (!askedVoice) {
      if (stats.voiceChannels) parts.push(`avec ${stats.voiceChannels} vocaux`);
      else parts.push('sans vocaux');
    }
  }
  if (stats.roles) parts.push(`avec ${stats.roles} rôles`);
  if (stats.commands) parts.push(`avec ${stats.commands} commandes`);
  return parts.join(' ');
}

export function composeChatPrompt(basePrompt, history = [], { previous = null } = {}) {
  const base = String(basePrompt || '').trim();
  const contributions = [];
  // Seul le dernier message est rejoué : les précédents sont déjà appliqués au
  // plan courant, les rejouer écraserait les compteurs à chaque échange.
  const lastUserIndex = history.reduce((found, entry, index) => (entry?.role === 'user' ? index : found), -1);
  history.forEach((entry, index) => {
    if (!entry || entry.role !== 'user' || index !== lastUserIndex) return;
    const part = chatContribution(entry.text, previous);
    if (part && !contributions.includes(part)) contributions.push(part);
  });
  // La dernière consigne passe en premier : c'est elle qui doit fixer les
  // nombres (salons, vocaux, rôles) et le thème. L'état courant vient ensuite,
  // sinon chaque message repartirait des nombres du prompt initial.
  const lastMessage = lastUserIndex >= 0 ? String(history[lastUserIndex]?.text || '') : '';
  const state = stateFragment(previous, lastMessage, contributions);
  // Un changement de format (« petit serveur ») doit aussi effacer les volumes
  // écrits dans le prompt de départ, sinon ils gagnent contre la nouvelle consigne.
  const startPrompt = SHRINK_WORDS.test(ascii(lastMessage)) ? stripCounts(base) : base;
  const merged = [...contributions.reverse(), state, startPrompt].join(' ').replace(/\s{2,}/g, ' ').trim();
  return merged.slice(0, MAX_PROMPT);
}

function channelLabel(name) {
  return String(name || '').replace(/^[^\p{L}\p{N}]+/u, '').trim() || prettyPlanName(name);
}

// On compare les éléments par leur clé normalisée mais on les affiche avec
// leur vrai nom : « 🔊・vocal-6 » doit rester lisible dans la réponse.
function snapshot(plan) {
  if (!plan || typeof plan !== 'object') return null;
  return {
    theme: String(plan.theme?.label || ''),
    roles: (plan.roles || []).map((role) => ({ key: plain(role.name), label: prettyPlanName(role.name) })),
    channels: (plan.categories || []).flatMap((category) => (category.channels || []).map((channel) => ({
      key: plain(channel.name),
      label: channelLabel(channel.name),
    }))),
    stats: plan.stats || {},
  };
}

function prettyPlanName(name) {
  return String(name || '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s・|•▸✦【】]+/u, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]+$/u, '')
    .trim() || String(name || '');
}

// « 1 rôle », « 3 rôles » : les messages doivent se lire comme du français.
function plural(count, singular, pluralForm = `${singular}s`) {
  return Number(count) > 1 ? pluralForm : singular;
}

function countPhrase(count, singular, pluralForm) {
  return `${count} ${plural(count, singular, pluralForm)}`;
}

// Liste à la française : « a, b et c », ou « a, b et 3 autres ».
function listNames(items, limit = 4) {
  const clean = items.map(prettyPlanName).filter(Boolean);
  if (!clean.length) return '';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} et ${clean[1]}`;
  if (clean.length <= limit) return `${clean.slice(0, -1).join(', ')} et ${clean[clean.length - 1]}`;
  const rest = clean.length - limit;
  return `${clean.slice(0, limit).join(', ')} et ${rest} ${plural(rest, 'autre', 'autres')}`;
}

const OPENERS = ['C’est fait !', 'C’est noté, j’ai mis le plan à jour.', 'Parfait, j’ai ajusté le plan.', 'Voilà, c’est modifié.'];

function opener(message) {
  return OPENERS[ascii(message).length % OPENERS.length];
}

const TOTALS_WORDS = /\b(combien|total|recap|resume|bilan|detail|detaille|liste)\b/;

function asksForTotals(message) {
  return TOTALS_WORDS.test(ascii(message)) || String(message || '').includes('?');
}

function summaryLine(stats) {
  const text = Number(stats.textChannels || 0);
  const voice = Number(stats.voiceChannels || 0);
  return `Le plan compte ${countPhrase(Number(stats.roles || 0), 'rôle')}, ${countPhrase(Number(stats.categories || 0), 'catégorie')}, `
    + `${countPhrase(Number(stats.channels || 0), 'salon')} (${text} en texte et ${voice} ${plural(voice, 'vocal', 'vocaux')}) `
    + `et ${countPhrase(Number(stats.commands || 0), 'commande')}.`;
}

const HINT = 'Tu peux encore ajuster : dis-moi « plus de vocaux », « moins de salons » ou « thème anime ».';

function explainNoChange(message, plan) {
  const flat = ascii(message);
  const stats = plan?.stats || {};
  if (/\bcommandes?\b/.test(flat)) {
    return `Les ${stats.commands || 0} commandes prévues suffisent déjà pour ce thème : je n’en ajoute pas d’autres.`;
  }
  if (VOICE_WORDS.test(flat) && (stats.voiceChannels || 0) === 0) {
    return 'Il n’y a déjà plus de salon vocal à retirer.';
  }
  const namedChannel = flat.match(/\b(?:salons?|channels?|canaux)\s+(?:pour|sur|de|comme)\s+(?:les?\s+|la\s+|des\s+|un\s+|une\s+|mon\s+|ma\s+|mes\s+)?([a-z0-9-]{3,})/);
  const target = plain((namedChannel && namedChannel[1]) || namedRoleWord(message));
  if (target) {
    const channels = (plan?.categories || []).flatMap((category) => category.channels || []);
    const matches = (name) => {
      const current = plain(name);
      return current && (current.includes(target) || target.includes(current));
    };
    const foundChannel = channels.find((channel) => matches(channel.name));
    if (foundChannel) return `Le salon #${prettyPlanName(foundChannel.name)} existe déjà : je n’en crée pas un deuxième.`;
    const foundRole = (plan?.roles || []).find((role) => matches(role.name));
    if (foundRole) return `Le rôle ${prettyPlanName(foundRole.name)} existe déjà, rien à ajouter.`;
  }
  if (/\bsalons?\b/.test(flat)) {
    return `Il y a déjà ${countPhrase(Number(stats.channels || 0), 'salon')} : donne-moi un nombre précis, par exemple « 30 salons », et je change.`;
  }
  if (/\b(roles?|grades?)\b/.test(flat)) {
    return `Il y a déjà ${countPhrase(Number(stats.roles || 0), 'rôle')} : donne-moi un nombre précis, par exemple « 15 rôles », et je change.`;
  }
  const shown = String(message || '').trim().slice(0, 60);
  return `Je n’ai rien trouvé à modifier dans « ${shown} ». Dis-moi un nombre (« 30 salons ») ou un thème (« thème anime ») et je le fais.`;
}

export function buildChatReply({ message, plan, previous }) {
  const before = previous && typeof previous === 'object'
    ? {
        theme: String(previous.theme || ''),
        roles: (previous.roles || []).map((entry) => {
          const name = typeof entry === 'string' ? entry : String(entry?.label || entry?.name || '');
          return { key: plain(name), label: prettyPlanName(name) };
        }),
        channels: (previous.channels || []).map((entry) => {
          const name = typeof entry === 'string' ? entry : String(entry?.label || entry?.name || '');
          return { key: plain(name), label: channelLabel(name) };
        }),
        commands: Number(previous.stats?.commands || 0),
      }
    : null;
  const after = snapshot(plan);
  const stats = after?.stats || {};
  const lines = [];
  let changed = false;

  if (before && after) {
    const beforeRoles = new Map((before.roles || []).map((item) => [item.key, item]));
    const beforeChannels = new Map((before.channels || []).map((item) => [item.key, item]));
    const afterRoles = new Map(after.roles.map((item) => [item.key, item]));
    const afterChannels = new Map(after.channels.map((item) => [item.key, item]));
    const addedRoles = after.roles.filter((item) => !beforeRoles.has(item.key)).map((item) => item.label);
    const removedRoles = (before.roles || []).filter((item) => !afterRoles.has(item.key)).map((item) => item.label);
    const addedChannels = after.channels.filter((item) => !beforeChannels.has(item.key)).map((item) => item.label);
    const removedChannels = (before.channels || []).filter((item) => !afterChannels.has(item.key)).map((item) => item.label);

    if (before.theme && after.theme && before.theme !== after.theme) {
      lines.push(`Le thème est maintenant « ${after.theme} ».`);
      changed = true;
    }
    if (addedRoles.length) {
      lines.push(`J’ai ajouté ${countPhrase(addedRoles.length, 'rôle')} : ${listNames(addedRoles)}.`);
      changed = true;
    }
    if (removedRoles.length) {
      lines.push(`J’ai retiré ${countPhrase(removedRoles.length, 'rôle')} : ${listNames(removedRoles)}.`);
      changed = true;
    }
    if (addedChannels.length) {
      lines.push(`J’ai ajouté ${countPhrase(addedChannels.length, 'salon')} : ${listNames(addedChannels.map((name) => `#${name}`))}.`);
      changed = true;
    }
    if (removedChannels.length) {
      lines.push(`J’ai retiré ${countPhrase(removedChannels.length, 'salon')} : ${listNames(removedChannels.map((name) => `#${name}`))}.`);
      changed = true;
    }
    const commandDelta = (stats.commands || 0) - (before.commands || 0);
    if (commandDelta > 0) {
      lines.push(`J’ai ajouté ${countPhrase(commandDelta, 'commande')} (${stats.commands} au total).`);
      changed = true;
    } else if (commandDelta < 0) {
      lines.push(`J’ai retiré ${countPhrase(Math.abs(commandDelta), 'commande')} (${stats.commands} au total).`);
      changed = true;
    }
    if (/\bcommandes?\b/.test(ascii(message)) && commandDelta === 0) {
      lines.push(explainNoChange(message, plan));
    }
    if (!changed && !asksForTotals(message)) lines.push(explainNoChange(message, plan));
  } else {
    lines.push('Voilà la base que je prépare pour ton serveur.');
  }

  // Les compteurs sont affichés en direct dans le constructeur : on ne répète
  // les totaux que si la personne les demande (ou si rien n'a bougé).
  if (!changed || asksForTotals(message)) lines.push(summaryLine(stats));
  if ((stats.reusedRoles || 0) + (stats.reusedChannels || 0) > 0) {
    const roles = Number(stats.reusedRoles || 0);
    const channels = Number(stats.reusedChannels || 0);
    lines.push(`Je réutilise ${countPhrase(roles, 'rôle')} et ${countPhrase(channels, 'salon')} déjà présents sur ton serveur, sans créer de doublon.`);
  }
  if (changed) lines.push(HINT);
  return [changed ? opener(message) : '', ...lines].filter(Boolean).join('\n\n');
}

export function buildChatIntro(plan) {
  const stats = plan?.stats || {};
  const theme = plan?.theme?.label || 'Communauté';
  const existing = plan?.existing || {};
  const parts = [`Salut ! J’ai préparé une base « ${theme} » pour ton serveur.`];
  if (existing.channels || existing.roles) {
    const when = existing.syncedAt ? ` (synchro du ${String(existing.syncedAt).slice(0, 10)})` : '';
    parts.push(`Sur ton serveur Discord${when}, ${countPhrase(Number(existing.channels || 0), 'salon')} et ${countPhrase(Number(existing.roles || 0), 'rôle')} seront réutilisés au lieu d’être dupliqués.`);
  }
  parts.push(summaryLine(stats));
  parts.push('Dis-moi ce que tu veux changer : « 30 salons », « ajoute 4 vocaux » ou « thème anime ».');
  return parts.join('\n\n');
}
