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

const INTENT_RULES = [
  { test: /(sans|enleve|enlever|retire|retirer|supprime|supprimer|pas de|aucun|aucune)\b.{0,24}\b(vocal|vocaux|voix|voice)/, add: 'sans vocaux' },
  { test: /(moins|reduis|reduire|reduit|peu)\b.{0,20}\b(vocal|vocaux|voix)/, add: 'sans vocaux' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein)\b.{0,20}\b(vocal|vocaux|voix)/, add: 'ajoute 5 vocaux' },
  { test: /(moins|reduis|reduire|reduit|petit|compact|simple)\b.{0,20}\b(salon|salons|channel)/, add: 'petit serveur' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein|grand)\b.{0,20}\b(salon|salons|channel)/, add: 'serveur complet avec 30 salons' },
  { test: /(moins|reduis|reduire|reduit)\b.{0,20}\b(role|roles|grade)/, add: 'avec 8 rôles' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein)\b.{0,20}\b(role|roles|grade)/, add: 'avec 14 rôles' },
  { test: /(moins|reduis|reduire|reduit)\b.{0,20}\b(commande|commandes)/, add: 'serveur simple' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein)\b.{0,20}\b(commande|commandes)/, add: 'serveur complet' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein)\b.{0,20}\b(categorie|categories)/, add: 'serveur complet' },
  { test: /(plus|ajoute|ajouter|rajoute|rajouter|beaucoup|plein)\b.{0,20}\b(automatisation|automatisations|flux|module|modules)/, add: 'serveur complet' },
  { test: /(moins|reduis|reduire|reduit)\b.{0,20}\b(automatisation|automatisations|flux|module|modules)/, add: 'petit serveur' },
  { test: /(moins|reduis|reduire|reduit|enleve|retire|supprime)\b.{0,20}\b(panel|panneaux|bouton|boutons)/, add: 'petit serveur' },
];

const THEME_HINTS = /\b(theme|themes|ambiance|style|univers|monde|vibe)\b/;

// « thème anime », « ambiance chill »… : le thème nommé remplace celui du prompt.
export function detectThemeChange(message) {
  const flat = ascii(message);
  if (!THEME_HINTS.test(flat)) return '';
  return findThemeByText(message)?.key || '';
}

export function chatContribution(message) {
  const text = String(message || '').trim();
  if (!text) return '';
  const flat = ascii(text);
  const additions = [];
  for (const rule of INTENT_RULES) {
    if (rule.test.test(flat) && !additions.includes(rule.add)) additions.push(rule.add);
  }
  const isQuestion = text.includes('?');
  const wantsTheme = THEME_HINTS.test(flat);
  if (!additions.length && !isQuestion && text.length <= 160) additions.push(text);
  if (wantsTheme && isQuestion) {
    const cleaned = text.replace(/[?!.]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleaned) additions.push(cleaned);
  }
  return additions.join(' ').trim();
}

export function composeChatPrompt(basePrompt, history = []) {
  const base = String(basePrompt || '').trim();
  const contributions = [];
  for (const entry of history) {
    if (!entry || entry.role !== 'user') continue;
    const part = chatContribution(entry.text);
    if (part && !contributions.includes(part)) contributions.push(part);
  }
  // La dernière consigne passe en premier : c'est elle qui doit fixer les
  // nombres (salons, vocaux, rôles) et le thème.
  const merged = [...contributions.reverse(), base].join(' ').replace(/\s{2,}/g, ' ').trim();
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

function nextQuestion(plan) {
  const stats = plan?.stats || {};
  if (!(stats.voiceChannels || 0)) return 'Tu veux que j’ajoute des salons vocaux ?';
  if ((stats.channels || 0) < 25) return 'Tu veux plus de salons ou plus de rôles ?';
  if ((stats.commands || 0) < 18) return 'Tu veux que j’ajoute d’autres commandes ?';
  return 'Tu veux que je change le thème ou que j’ajuste encore les salons ?';
}

export function buildChatReply({ message, plan, previous }) {
  const before = previous && typeof previous === 'object'
    ? {
        theme: String(previous.theme || ''),
        roles: (previous.roles || []).map(plain),
        channels: (previous.channels || []).map(plain),
      }
    : null;
  const after = snapshot(plan);
  const stats = after?.stats || {};
  const lines = [opener(message)];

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
    }
    if (addedRoles.length) lines.push(`J’ai ajouté ${addedRoles.length} rôle(s) : ${listNames(addedRoles)}.`);
    if (removedRoles.length) lines.push(`J’ai retiré ${removedRoles.length} rôle(s) : ${listNames(removedRoles)}.`);
    if (addedChannels.length) lines.push(`J’ai ajouté ${addedChannels.length} salon(s) : ${listNames(addedChannels.map((name) => `#${name}`))}.`);
    if (removedChannels.length) lines.push(`J’ai retiré ${removedChannels.length} salon(s) : ${listNames(removedChannels.map((name) => `#${name}`))}.`);
    if (!addedRoles.length && !removedRoles.length && !addedChannels.length && !removedChannels.length && before.theme === after.theme) {
      lines.push('Ça ne change pas encore le plan. Essaie « plus de salons », « sans vocaux », « plus de rôles » ou « thème anime ».');
    }
  } else {
    lines.push('Voilà la base que je prépare pour ton serveur.');
  }

  lines.push(
    `Au total : ${stats.roles || 0} rôles, ${stats.categories || 0} catégories, ${stats.channels || 0} salons (${stats.textChannels || 0} texte et ${stats.voiceChannels || 0} vocaux) et ${stats.commands || 0} commandes.`,
  );
  if ((stats.reusedRoles || 0) + (stats.reusedChannels || 0) > 0) {
    lines.push(`Je garde les ${stats.reusedRoles || 0} rôle(s) et ${stats.reusedChannels || 0} salon(s) déjà présents sur ton serveur, sans doublon.`);
  }
  lines.push(nextQuestion(plan));
  return lines.join('\n\n');
}

export function buildChatIntro(plan) {
  const stats = plan?.stats || {};
  const theme = plan?.theme?.label || 'Communauté';
  const existing = plan?.existing || {};
  const parts = [
    `Salut ! Je viens de préparer une base « ${theme} » pour ton serveur.`,
  ];
  if (existing.channels || existing.roles) {
    parts.push(`J’ai d’abord regardé ce qu’il y avait déjà : ${existing.channels || 0} salon(s) et ${existing.roles || 0} rôle(s), que je réutilise.`);
  }
  parts.push(
    `Pour l’instant : ${stats.roles || 0} rôles, ${stats.categories || 0} catégories, ${stats.channels || 0} salons (${stats.textChannels || 0} texte, ${stats.voiceChannels || 0} vocaux) et ${stats.commands || 0} commandes.`,
  );
  parts.push('Dis-moi ce que tu veux changer : plus de salons, des vocaux, un autre thème, plus de commandes… et je reconstruis aussitôt.');
  return parts.join('\n\n');
}
