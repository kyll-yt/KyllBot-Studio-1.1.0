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

function deltaParts(text, counts) {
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
    if (target.key === 'channels' && onlyVoice) continue;
    const base = counts[target.key] || 0;
    const step = explicit || target.step;
    const value = wantsRemove ? Math.max(target.floor, base - step) : Math.min(200, base + step);
    if (target.key === 'voice') voiceDelta = value - base;
    const part = target.prompt(value);
    if (!parts.includes(part)) parts.push(part);
  }
  // Un vocal ajouté ou retiré change aussi le total de salons : sinon le
  // constructeur complète avec des salons texte pour garder le même total.
  if (voiceDelta && !COUNT_TARGETS[1].test.test(flat)) {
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
  const additions = counts ? deltaParts(text, counts) : [];
  if (!additions.length) {
    for (const rule of FALLBACK_RULES) {
      if (rule.test.test(flat) && !additions.includes(rule.add)) additions.push(rule.add);
    }
  }
  const isQuestion = text.includes('?');
  const wantsTheme = THEME_HINTS.test(flat);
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
  const askedVoice = contributions.some((part) => /voca|voix|voice/.test(part));
  // « petit serveur » ou « version compacte » doivent pouvoir réduire le
  // volume : on ne réimpose alors ni le total de salons ni celui des vocaux.
  if (!SHRINK_WORDS.test(ascii(message))) {
    if (stats.channels) parts.push(`avec ${stats.channels} salons`);
    if (!askedVoice) {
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

function snapshot(plan) {
  if (!plan || typeof plan !== 'object') return null;
  return {
    theme: String(plan.theme?.label || ''),
    roles: (plan.roles || []).map((role) => plain(role.name)),
    channels: (plan.categories || []).flatMap((category) => (category.channels || []).map((channel) => plain(channel.name))),
    stats: plan.stats || {},
  };
}

function prettyPlanName(name) {
  return String(name || '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s・|•▸✦【】]+/u, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]+$/u, '')
    .trim() || String(name || '');
}

function listNames(items, limit = 4) {
  const clean = items.map(prettyPlanName).filter(Boolean);
  if (!clean.length) return '';
  if (clean.length <= limit) return clean.join(', ');
  return `${clean.slice(0, limit).join(', ')} et ${clean.length - limit} autre(s)`;
}

function opener(message) {
  const seed = ascii(message).length % 5;
  return ['C’est noté !', 'Bien vu.', 'Parfait, je change ça.', 'Ok, je m’en occupe.', 'Reçu !'][seed];
}

const TOTALS_WORDS = /\b(combien|total|recap|resume|bilan|detail|detaille|liste)\b/;

function asksForTotals(message) {
  return TOTALS_WORDS.test(ascii(message)) || String(message || '').includes('?');
}

function summaryLine(stats) {
  return `Pour rappel : ${stats.roles || 0} rôles, ${stats.categories || 0} catégories, ${stats.channels || 0} salons (${stats.textChannels || 0} texte, ${stats.voiceChannels || 0} vocaux) et ${stats.commands || 0} commandes.`;
}

function explainNoChange(message, plan) {
  const flat = ascii(message);
  const stats = plan?.stats || {};
  if (/\bcommandes?\b/.test(flat)) {
    return `Les commandes sont déjà au maximum pour ce thème (${stats.commands || 0}).`;
  }
  if (VOICE_WORDS.test(flat) && (stats.voiceChannels || 0) === 0) {
    return 'Il n’y a déjà plus de salon vocal à retirer.';
  }
  if (/\bsalons?\b/.test(flat)) {
    return `Il y a déjà ${stats.channels || 0} salons : donne-moi un nombre précis (ex. « 30 salons ») et je change.`;
  }
  if (/\b(roles?|grades?)\b/.test(flat)) {
    return `Il y a déjà ${stats.roles || 0} rôles : donne-moi un nombre précis (ex. « 15 rôles ») et je change.`;
  }
  const shown = String(message || '').trim().slice(0, 60);
  return `Je n’ai rien trouvé à modifier dans « ${shown} ». Dis-moi un nombre (« 30 salons ») ou un thème (« thème anime ») et je le fais.`;
}

export function buildChatReply({ message, plan, previous }) {
  const before = previous && typeof previous === 'object'
    ? {
        theme: String(previous.theme || ''),
        roles: (previous.roles || []).map(plain),
        channels: (previous.channels || []).map(plain),
        commands: Number(previous.stats?.commands || 0),
      }
    : null;
  const after = snapshot(plan);
  const stats = after?.stats || {};
  const lines = [opener(message)];
  let changed = false;

  if (before && after) {
    const beforeRoles = new Set(before.roles || []);
    const beforeChannels = new Set(before.channels || []);
    const afterRoles = new Set(after.roles);
    const afterChannels = new Set(after.channels);
    const addedRoles = after.roles.filter((name) => !beforeRoles.has(name));
    const removedRoles = (before.roles || []).filter((name) => !afterRoles.has(name));
    const addedChannels = after.channels.filter((name) => !beforeChannels.has(name));
    const removedChannels = (before.channels || []).filter((name) => !afterChannels.has(name));

    if (before.theme && after.theme && before.theme !== after.theme) {
      lines.push(`Nouveau thème : « ${after.theme} ».`);
      changed = true;
    }
    if (addedRoles.length) {
      lines.push(`J’ai ajouté ${addedRoles.length} rôle(s) : ${listNames(addedRoles)}.`);
      changed = true;
    }
    if (removedRoles.length) {
      lines.push(`J’ai retiré ${removedRoles.length} rôle(s) : ${listNames(removedRoles)}.`);
      changed = true;
    }
    if (addedChannels.length) {
      lines.push(`J’ai ajouté ${addedChannels.length} salon(s) : ${listNames(addedChannels.map((name) => `#${name}`))}.`);
      changed = true;
    }
    if (removedChannels.length) {
      lines.push(`J’ai retiré ${removedChannels.length} salon(s) : ${listNames(removedChannels.map((name) => `#${name}`))}.`);
      changed = true;
    }
    const commandDelta = (stats.commands || 0) - (before.commands || 0);
    if (commandDelta > 0) {
      lines.push(`J’ai ajouté ${commandDelta} commande(s) (total ${stats.commands}).`);
      changed = true;
    } else if (commandDelta < 0) {
      lines.push(`J’ai retiré ${Math.abs(commandDelta)} commande(s) (total ${stats.commands}).`);
      changed = true;
    }
    const flat = ascii(message);
    if (/\bcommandes?\b/.test(flat) && commandDelta === 0) {
      lines.push(`Les commandes sont déjà au maximum pour ce thème (${stats.commands || 0}).`);
    }
    if (!changed && !asksForTotals(message)) lines.push(explainNoChange(message, plan));
  } else {
    lines.push('Voilà la base que je prépare pour ton serveur.');
  }

  // Les compteurs sont affichés en direct dans le constructeur : on ne répète
  // les totaux que si la personne les demande (ou si rien n'a bougé).
  if (!changed || asksForTotals(message)) lines.push(summaryLine(stats));
  if ((stats.reusedRoles || 0) + (stats.reusedChannels || 0) > 0) {
    lines.push(`Je garde les ${stats.reusedRoles || 0} rôle(s) et ${stats.reusedChannels || 0} salon(s) déjà présents sur ton serveur, sans doublon.`);
  }
  return lines.join('\n\n');
}

export function buildChatIntro(plan) {
  const stats = plan?.stats || {};
  const theme = plan?.theme?.label || 'Communauté';
  const existing = plan?.existing || {};
  const parts = [`Salut ! Base « ${theme} » prête.`];
  if (existing.channels || existing.roles) {
    const when = existing.syncedAt ? ` (synchro du ${String(existing.syncedAt).slice(0, 10)})` : '';
    parts.push(`Sur ton serveur Discord${when} : ${existing.channels || 0} salon(s) et ${existing.roles || 0} rôle(s) seront réutilisés, pas dupliqués.`);
  }
  parts.push(summaryLine(stats));
  parts.push('Écris ce que tu veux changer : « 30 salons », « ajoute 4 vocaux », « thème anime »…');
  return parts.join('\n\n');
}
