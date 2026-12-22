import { askAI } from './ai.js';
import { parseSignupOptions } from './signups.js';
import { newId } from './db.js';
import { localAIResponse } from './local-ai.js';

/* ------------------------------------------------------------------ */
/* vocabulaire                                                         */
/* ------------------------------------------------------------------ */

export const TRIGGERS = {
  slash: { label: 'Commande slash' },
  keyword: { label: 'Mot-clé' },
  join: { label: 'Arrivée d’un membre' },
  leave: { label: 'Départ d’un membre' },
  reaction: { label: 'Réaction' },
  button: { label: 'Bouton' },
  schedule: { label: 'Planification' },
  dm: { label: 'Message privé reçu' },
  botJoin: { label: 'Arrivée d’un bot' },
  booster: { label: 'Boost du serveur' },
  automation: { label: 'Automatisation' },
  ping: { label: 'Ping / mention' },
  mention: { label: 'Mention ou réponse au bot' },
};

// Un bloc « Réponse IA » ne doit pas répondre à n'importe quoi : on peut
// exiger une mention, des mots-clés, ou ignorer les insultes.
const AI_REPLY_WHEN = new Set(['auto', 'mention', 'keyword', 'always']);
const AI_INSULT_RULES = new Set(['ignore', 'calm', 'answer']);

const INSULT_PATTERN = /\b(?:connard|connasse|con(?:ne)?s?|con|abruti(?:e)?|debile|idiote?|imbecile|cretin(?:e)?|salope|salopard|putes?|putain|merde|encules?|encule|fdp|ntm|tg|ta gueule|ferme la|batard|ordure|degages?|degage|bouffon|clochard|nique|baltringue|trouduc|attarde|tapette|pede)\b/i;

export function looksInsulting(text) {
  const plain = String(text || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  if (!plain) return false;
  return INSULT_PATTERN.test(plain);
}

export const PING_TARGETS = {
  role: 'Un rôle précis',
  all: 'Tous les rôles',
  everyone: '@everyone',
  here: '@here',
};

export const BLOCKS = {
  message: { label: 'Envoyer un message', group: 'message' },
  embed: { label: 'Envoyer un embed', group: 'message' },
  dm: { label: 'Message privé', group: 'message' },
  button: { label: 'Boutons interactifs', group: 'message' },
  react: { label: 'Ajouter une réaction', group: 'message' },
  random: { label: 'Variante aléatoire', group: 'message' },
  checklist: { label: 'Page de validation (✅/❌)', group: 'message' },
  role: { label: 'Rôle', group: 'gestion' },
  channel: { label: 'Créer un salon', group: 'gestion' },
  pin: { label: 'Épingler le message', group: 'gestion' },
  delete: { label: 'Supprimer des messages', group: 'gestion' },
  setvar: { label: 'Définir une variable', group: 'logique' },
  counter: { label: 'Calculer une variable', group: 'logique' },
  condition: { label: 'Condition', group: 'logique' },
  wait: { label: 'Attendre', group: 'logique' },
  timer: { label: 'Compte à rebours', group: 'logique' },
  chrono: { label: 'Chronomètre', group: 'logique' },
  serviceStart: { label: 'Service : démarrer', group: 'service' },
  serviceStop: { label: 'Service : arrêter', group: 'service' },
  servicePenalty: { label: 'Service : pénalité', group: 'service' },
  serviceLeaderboard: { label: 'Service : classement', group: 'service' },
  serviceOnline: { label: 'Service : chrono en ligne', group: 'service' },
  serviceConfig: { label: 'Service : période', group: 'service' },
  serviceReset: { label: 'Service : réinitialiser', group: 'service' },
  serviceRemove: { label: 'Service : retirer une personne', group: 'service' },
  cooldown: { label: 'Anti-spam', group: 'logique' },
  typing: { label: 'Indicateur de saisie', group: 'technique' },
  webhook: { label: 'Requête HTTP', group: 'technique' },
  log: { label: 'Journaliser', group: 'technique' },
  note: { label: 'Note', group: 'logique' },
  reply: { label: 'Répondre', group: 'message' },
  edit: { label: 'Modifier un message', group: 'message' },
  thread: { label: 'Créer un fil', group: 'message' },
  forum: { label: 'Post forum', group: 'message' },
  forumAction: { label: 'Forum : message / fermer', group: 'message' },
  forumDelete: { label: 'Supprimer un message forum', group: 'moderation' },
  ai: { label: 'Réponse IA', group: 'message' },
  image: { label: 'Image / GIF', group: 'message' },
  poll: { label: 'Sondage', group: 'interaction' },
  signup: { label: 'Inscription', group: 'interaction' },
  select: { label: 'Menu déroulant', group: 'interaction' },
  pages: { label: 'Pages', group: 'interaction' },
  hierarchy: { label: 'Hiérarchie', group: 'gestion' },
  modal: { label: 'Formulaire', group: 'interaction' },
  giveaway: { label: 'Giveaway', group: 'interaction' },
  event: { label: 'Événement', group: 'interaction' },
  await: { label: 'Attendre interaction', group: 'interaction' },
  accountCheck: { label: 'Vérifier le compte', group: 'moderation' },
  automationRun: { label: 'Lancer une automatisation', group: 'moderation' },
  moderation: { label: 'Modération complète', group: 'moderation' },
  timeout: { label: 'Exclure temporairement', group: 'moderation' },
  kick: { label: 'Expulser', group: 'moderation' },
  ban: { label: 'Bannir', group: 'moderation' },
  nickname: { label: 'Changer le pseudo', group: 'moderation' },
  move: { label: 'Déplacer en vocal', group: 'gestion' },
  invite: { label: 'Invitation', group: 'gestion' },
  ticket: { label: 'Gérer un ticket', group: 'gestion' },
  level: { label: 'Ajouter de l’XP', group: 'gestion' },
  randomNumber: { label: 'Nombre aléatoire', group: 'logique' },
  string: { label: 'Manipuler le texte', group: 'logique' },
  json: { label: 'Extraire du JSON', group: 'logique' },
  date: { label: 'Date / heure', group: 'logique' },
  stop: { label: 'Arrêter le flux', group: 'logique' },
  database: { label: 'Base de données', group: 'technique' },
  leaderboard: { label: 'Classement', group: 'logique' },
  captcha: { label: 'Vérification', group: 'technique' },
  music: { label: 'Musique', group: 'technique' },
};

export const OPERATORS = {
  eq: 'est égal à',
  neq: 'est différent de',
  contains: 'contient',
  notContains: 'ne contient pas',
  startsWith: 'commence par',
  endsWith: 'se termine par',
  gt: 'est supérieur à',
  lt: 'est inférieur à',
  gte: 'est supérieur ou égal à',
  lte: 'est inférieur ou égal à',
  hasRole: 'possède le rôle',
  chance: 'chance (en %)',
};

const MAX_BLOCKS = 200;
const MAX_BUTTONS = 5;
const MAX_PAGES = 20;
const MAX_HIERARCHY_ROLES = 200;
const MAX_HIERARCHY_PAGES = 50;
const MAX_STEPS = 400;

const str = (value, max = 300) => String(value ?? '').trim().slice(0, max);

export function formatDuration(ms) {
  const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours) return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
  if (minutes) return seconds ? `${minutes} min ${seconds} s` : `${minutes} min`;
  return `${seconds} s`;
}

const HIERARCHY_PAGE_CHARS = 3800;

function hierarchyMembers(list) {
  return (Array.isArray(list) ? list : [])
    .map((member) => ({ id: str(member?.id, 30), name: str(member?.name, 80) }))
    .filter((member) => member.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}

/**
 * Remplit les pages avec les sections de rôles : une page peut regrouper
 * plusieurs rôles, et une section trop longue continue sur la page suivante.
 */
function splitHierarchySections(sections, maxChars) {
  const chunks = [];
  let current = [];
  let length = 0;
  const flush = () => {
    if (current.length) {
      chunks.push(current);
      current = [];
      length = 0;
    }
  };

  for (const section of sections) {
    const header = section.role.length + 10;
    if (!section.members.length) {
      if (length && length + header + 26 > maxChars) flush();
      current.push({ ...section, members: [], continued: false });
      length += header + 26;
      continue;
    }
    let remaining = section.members;
    let continued = false;
    while (remaining.length) {
      const room = maxChars - length - header;
      const take = [];
      let used = 0;
      for (const member of remaining) {
        const cost = member.id.length + 5;
        if (take.length && used + cost > room) break;
        take.push(member);
        used += cost;
      }
      if (!take.length) {
        if (current.length) {
          flush();
          continue;
        }
        take.push(remaining[0]);
        used = remaining[0].id.length + 5;
      }
      current.push({
        role: section.role,
        roleId: section.roleId,
        total: section.members.length,
        members: take,
        continued,
      });
      length += header + used;
      remaining = remaining.slice(take.length);
      continued = true;
      if (remaining.length) flush();
    }
  }
  flush();
  return chunks;
}

/**
 * Construit les pages du tableau de hiérarchie.
 * `entries` accepte deux formes : la liste plate historique
 * `[{ role, roleId, members }]` (une page par rôle) ou des pages groupées
 * `[{ title, roles: [{ role, roleId, members }] }]`.
 */
export function buildHierarchyPages(entries, options = {}) {
  const maxChars = Math.min(Math.max(Number(options.maxChars) || HIERARCHY_PAGE_CHARS, 500), 4000);
  const list = Array.isArray(entries) ? entries : [];
  const pageDefs = list.map((entry) => {
    if (Array.isArray(entry?.roles)) {
      return {
        title: str(entry?.title, 100),
        roles: entry.roles.map((role) => ({
          role: str(role?.role, 100) || 'Rôle',
          roleId: str(role?.roleId, 30),
          members: hierarchyMembers(role?.members),
        })),
      };
    }
    return {
      title: '',
      roles: [{
        role: str(entry?.role, 100) || 'Rôle',
        roleId: str(entry?.roleId, 30),
        members: hierarchyMembers(entry?.members),
      }],
    };
  });

  const pages = [];
  let totalMembers = 0;
  for (const def of pageDefs) {
    if (!def.roles.length) continue;
    totalMembers += def.roles.reduce((sum, role) => sum + role.members.length, 0);
    const chunks = splitHierarchySections(def.roles, maxChars);
    chunks.forEach((sections, index) => {
      const members = sections.flatMap((section) => section.members);
      pages.push({
        title: def.title || sections.map((section) => section.role).join(' · '),
        role: sections[0]?.role || def.title || 'Rôle',
        roleId: sections[0]?.roleId || '',
        roleIds: [...new Set(sections.map((section) => section.roleId).filter(Boolean))],
        sections,
        count: members.length,
        chunk: index + 1,
        chunks: chunks.length,
        members,
      });
    });
  }
  return { pages, totalMembers };
}

export function formatSignedDuration(ms) {
  const value = Math.round(Number(ms) || 0);
  return value < 0 ? `-${formatDuration(Math.abs(value))}` : formatDuration(value);
}

export function parseDurationInput(value) {
  const raw = String(value ?? '').trim().toLowerCase().replace(',', '.');
  if (!raw) return null;
  let total = 0;
  let matched = false;
  const hoursMinutes = raw.match(/^(\d+(?:\.\d+)?)\s*h(?:eures?)?\s*(\d+(?:\.\d+)?)?\s*(?:min|m)?$/);
  if (hoursMinutes) {
    total += Number(hoursMinutes[1]) * 3600e3;
    if (hoursMinutes[2]) total += Number(hoursMinutes[2]) * 60e3;
    matched = true;
  } else {
    const unitPattern = /(\d+(?:\.\d+)?)\s*(jours?|j|heures?|h|minutes?|mins?|m|secondes?|secs?|s)\b/g;
    let match;
    while ((match = unitPattern.exec(raw))) {
      const amount = Number(match[1]);
      const unit = match[2];
      if (/^j/.test(unit)) total += amount * 864e5;
      else if (/^h/.test(unit)) total += amount * 3600e3;
      else if (/^m/.test(unit)) total += amount * 60e3;
      else total += amount * 1000;
      matched = true;
    }
    if (!matched && /^\d+(?:\.\d+)?$/.test(raw)) {
      total = Number(raw) * 60e3;
      matched = true;
    }
  }
  if (!matched || !Number.isFinite(total) || total <= 0) return null;
  return Math.min(Math.round(total), 365 * 864e5);
}
const num = (value, min, max, fallback) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const MODAL_FIELD_TYPES = new Set(['short', 'paragraph', 'select', 'checkbox', 'multi', 'role', 'user', 'channel', 'audience', 'info']);
const MAX_MODAL_FIELDS = 35;

function modalFieldTypeFromStyle(style) {
  const value = String(style || '').toLowerCase();
  if (/para|long/.test(value)) return 'paragraph';
  if (/multi/.test(value)) return 'multi';
  if (/role/.test(value)) return 'role';
  if (/salon|channel/.test(value)) return 'channel';
  if (/user|membre|personne/.test(value)) return 'user';
  if (/select|liste|dropdown/.test(value)) return 'select';
  if (/check|case/.test(value)) return 'checkbox';
  if (/info|information/.test(value)) return 'info';
  return 'short';
}

function parseLegacyModalField(line, index) {
  const [rawLabel, rawStyle, rawRequired, rawPlaceholder] = String(line || '').split('|').map((part) => part.trim());
  return {
    label: rawLabel || `Champ ${index + 1}`,
    type: modalFieldTypeFromStyle(rawStyle),
    required: !/optionnel|optional|non|false/i.test(rawRequired || ''),
    placeholder: rawPlaceholder || '',
    options: '',
    value: '',
  };
}

function modalFieldOptions(value, type) {
  const raw = Array.isArray(value) ? value.join('\n') : String(value || '');
  const options = raw.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean).slice(0, 25);
  if (options.length) return options;
  if (type === 'select' || type === 'multi') return ['Option 1', 'Option 2'];
  return [];
}

function alignOptionList(value, count, fallback) {
  const source = Array.isArray(value) ? value : [];
  return Array.from({ length: count }, (_, index) => source[index] ?? fallback);
}

export function activeSelectOptions(block) {
  const labels = String(block?.options || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 25);
  const targets = alignOptionList(block?.optionTargets, labels.length, null);
  const disabled = alignOptionList(block?.optionDisabled, labels.length, false);
  const descriptions = alignOptionList(block?.optionDescriptions, labels.length, '');
  const emojis = alignOptionList(block?.optionEmojis, labels.length, '');
  return labels
    .map((label, index) => ({
      label,
      target: str(targets[index], 40) || null,
      disabled: Boolean(disabled[index]),
      description: str(descriptions[index], 100),
      emoji: str(emojis[index], 60),
    }))
    .filter((option) => !option.disabled);
}

export function normalizeModalFields(raw) {
  const source = Array.isArray(raw)
    ? raw
    : String(raw || '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, MAX_MODAL_FIELDS)
        .map(parseLegacyModalField);
  if (!source.length) source.push({ label: 'Champ', type: 'short', required: true });
  return source.slice(0, MAX_MODAL_FIELDS).map((entry, index) => {
    const field = typeof entry === 'string' ? parseLegacyModalField(entry, index) : entry || {};
    const type = MODAL_FIELD_TYPES.has(field.type) ? field.type : 'short';
    return {
      id: str(field.id, 60) || `field_${index + 1}`,
      label: str(field.label, 100) || `Champ ${index + 1}`,
      type,
      required: type === 'info' ? false : field.required !== false,
      placeholder: str(field.placeholder, 100),
      options: modalFieldOptions(field.options, type),
      value: str(field.value, 1000),
      includeEveryone: type === 'audience' ? field.includeEveryone !== false : false,
    };
  });
}

/* ------------------------------------------------------------------ */
/* normalisation des blocs                                             */
/* ------------------------------------------------------------------ */

function normalizeRule(rule) {
  return {
    id: str(rule?.id, 40) || newId(),
    left: str(rule?.left, 120),
    op: Object.prototype.hasOwnProperty.call(OPERATORS, rule?.op) ? rule.op : 'eq',
    right: str(rule?.right, 160),
  };
}

function normalizeVariant(variant) {
  return {
    id: str(variant?.id, 40) || newId(),
    text: str(variant?.text, 50000),
    weight: num(variant?.weight, 1, 100, 1),
    next: str(variant?.next, 40) || null,
  };
}

function normalizeEmbedField(field) {
  return {
    id: str(field?.id, 40) || newId(),
    name: str(field?.name, 256),
    value: str(field?.value, 1024),
    inline: Boolean(field?.inline),
  };
}

function normalizeButton(button, index) {
  return {
    id: str(button?.id, 40) || newId(),
    label: str(button?.label, 60) || `Bouton ${index + 1}`,
    value: str(button?.value, 80),
    style: ['primary', 'secondary', 'success', 'danger', 'link'].includes(button?.style) ? button.style : 'primary',
    emoji: str(button?.emoji, 8),
    disabled: Boolean(button?.disabled),
    url: str(button?.url, 500),
    target: str(button?.target, 60),
    next: str(button?.next, 40) || null,
  };
}

export const CHECKLIST_MAX_BUTTONS = 6;

function normalizeChecklistButton(button, index, used) {
  let id = str(button?.id, 20).replace(/[^\w-]/g, '') || `b${index + 1}`;
  while (used.has(id)) id = `${id}${index + 1}`;
  used.add(id);
  return {
    id,
    label: str(button?.label, 40) || `Bouton ${index + 1}`,
    style: ['primary', 'secondary', 'success', 'danger'].includes(button?.style) ? button.style : 'secondary',
    emoji: str(button?.emoji, 60),
    text: str(button?.text, 900),
    linkLabel: str(button?.linkLabel, 80),
    linkUrl: str(button?.linkUrl, 400),
    next: str(button?.next, 40) || null,
  };
}

function normalizeChecklistButtons(block) {
  const source =
    Array.isArray(block?.buttons) && block.buttons.length
      ? block.buttons
      : block?.acceptText !== undefined || block?.denyText !== undefined
        ? [
            { id: 'ok', label: 'Valider', style: 'success', emoji: '✅', text: block.acceptText, linkLabel: block.linkLabel, linkUrl: block.acceptLinkUrl },
            { id: 'no', label: 'Refuser', style: 'danger', emoji: '❌', text: block.denyText, linkLabel: block.linkLabel, linkUrl: block.denyLinkUrl },
          ]
        : [
            { id: 'ok', label: 'Valider', style: 'success', emoji: '✅', text: '✅ {{name}}, c’est validé !' },
            { id: 'no', label: 'Refuser', style: 'danger', emoji: '❌', text: '❌ {{name}}, ce n’est pas validé.' },
          ];
  const used = new Set();
  return source.slice(0, CHECKLIST_MAX_BUTTONS).map((button, index) => normalizeChecklistButton(button, index, used));
}

function normalizePage(page, index) {
  return {
    id: str(page?.id, 40) || newId(),
    title: str(page?.title, 120) || `Page ${index + 1}`,
    description: str(page?.description, 1800),
    image: str(page?.image, 500),
  };
}

function normalizeBlock(block) {
  const type = Object.prototype.hasOwnProperty.call(BLOCKS, block?.type) ? block.type : 'message';
  const base = {
    id: str(block?.id, 40) || newId(),
    type,
    x: Math.round(num(block?.x, -20000, 20000, 0)),
    y: Math.round(num(block?.y, -20000, 20000, 0)),
    next: str(block?.next, 40) || null,
    customName: str(block?.customName, 40),
  };

  switch (type) {
    case 'message':
      return {
        ...base,
        channel: str(block?.channel, 60),
        text: str(block?.text, 50000),
        variantMode: Boolean(block?.variantMode),
        variants: Array.isArray(block?.variants)
          ? block.variants.map(normalizeVariant)
          : [],
        buttons: Array.isArray(block?.buttons) ? block.buttons.slice(0, MAX_BUTTONS).map(normalizeButton) : [],
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        reply: Boolean(block?.reply),
        tts: Boolean(block?.tts),
        silent: Boolean(block?.silent),
        suppressEmbeds: Boolean(block?.suppressEmbeds),
        deleteAfter: num(block?.deleteAfter, 0, 300, 0),
      };
    case 'embed':
      return {
        ...base,
        channel: str(block?.channel, 60),
        title: str(block?.title, 120),
        url: str(block?.url, 500),
        description: str(block?.description, 1800),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
        deleteAfter: num(block?.deleteAfter, 0, 300, 0),
        color: /^#[0-9a-f]{6}$/i.test(String(block?.color || '')) ? block.color : '#7c5cff',
        footer: str(block?.footer, 80),
        author: str(block?.author, 100),
        authorIcon: str(block?.authorIcon, 500),
        image: str(block?.image, 500),
        thumbnail: str(block?.thumbnail, 500),
        footerIcon: str(block?.footerIcon, 500),
        timestamp: Boolean(block?.timestamp),
        fields: Array.isArray(block?.fields) ? block.fields.slice(0, 5).map(normalizeEmbedField) : [],
      };
    case 'dm':
      return {
        ...base,
        text: str(block?.text, 50000),
        target: str(block?.target, 80),
        dmMode: ['trigger', 'everyone', 'role', 'member'].includes(block?.dmMode) ? block.dmMode : '',
        embed: Boolean(block?.embed),
        title: str(block?.title, 120),
        description: str(block?.description, 1800),
        color: /^#[0-9a-f]{6}$/i.test(String(block?.color || '')) ? block.color : '#7c5cff',
        buttons: Array.isArray(block?.buttons) ? block.buttons.slice(0, MAX_BUTTONS).map(normalizeButton) : [],
        selectOptions: str(block?.selectOptions, 800),
        selectPlaceholder: str(block?.selectPlaceholder, 80),
        selectNext: str(block?.selectNext, 40) || null,
        selectMin: num(block?.selectMin, 1, 25, 1),
        selectMax: block?.selectSingle
          ? 1
          : Math.max(
              num(block?.selectMin, 1, 25, 1),
              Number(block?.selectMax) > 1 ? num(block?.selectMax, 2, 25, 25) : 25,
            ),
        selectSingle: Boolean(block?.selectSingle),
        keepPrivate: block?.keepPrivate !== false,
      };
    case 'button': {
      const source = Array.isArray(block?.buttons) && block.buttons.length
        ? block.buttons
        : [{ label: block?.label, style: block?.style, emoji: block?.emoji, disabled: block?.disabled, url: block?.url, target: block?.target }];
      return {
        ...base,
        channel: str(block?.channel, 60),
        buttons: source.slice(0, MAX_BUTTONS).map(normalizeButton),
      };
    }
    case 'checklist':
      return {
        ...base,
        channel: str(block?.channel, 60),
        panel: block?.panel === 'check' ? 'check' : 'register',
        list: str(block?.list, 40) || 'principale',
        title: str(block?.title, 80) || 'Inscription',
        intro: str(block?.intro, 400),
        message: str(block?.message, 900),
        buttonLabel: str(block?.buttonLabel, 80) || 'Ouvrir la page',
        buttons: normalizeChecklistButtons(block),
        group: num(block?.group, 1, 99, 1),
      };
    case 'react':
      return { ...base, emoji: str(block?.emoji, 8) || '👍' };
    case 'random': {
      const variants = Array.isArray(block?.variants) && block.variants.length
        ? block.variants.map(normalizeVariant)
        : [normalizeVariant({ text: '' }), normalizeVariant({ text: '' })];
      return {
        ...base,
        channel: str(block?.channel, 60),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
        reply: Boolean(block?.reply),
        tts: Boolean(block?.tts),
        suppressEmbeds: Boolean(block?.suppressEmbeds),
        deleteAfter: num(block?.deleteAfter, 0, 300, 0),
        embed: Boolean(block?.embed),
        title: str(block?.title, 120),
        url: str(block?.url, 500),
        description: str(block?.description, 1800),
        color: /^#[0-9a-f]{6}$/i.test(String(block?.color || '')) ? block.color : '#7c5cff',
        footer: str(block?.footer, 80),
        author: str(block?.author, 100),
        authorIcon: str(block?.authorIcon, 500),
        image: str(block?.image, 500),
        thumbnail: str(block?.thumbnail, 500),
        footerIcon: str(block?.footerIcon, 500),
        timestamp: Boolean(block?.timestamp),
        fields: Array.isArray(block?.fields) ? block.fields.slice(0, 5).map(normalizeEmbedField) : [],
        variants,
      };
    }
    case 'role':
      return {
        ...base,
        action: block?.action === 'remove' ? 'remove' : 'add',
        role: str(block?.role, 60),
        target: str(block?.target, 80),
        duration: num(block?.duration, 0, 525600, 0),
        durationUnit: ['minutes', 'hours', 'days'].includes(block?.durationUnit) ? block.durationUnit : 'minutes',
        reason: str(block?.reason, 200),
      };
    case 'channel':
      return {
        ...base,
        name: str(block?.name, 60).replace(/[^\w\s-]/g, '') || 'nouveau-salon',
        kind: ['text', 'voice', 'forum'].includes(block?.kind) ? block.kind : 'text',
        category: str(block?.category, 60),
        topic: str(block?.topic, 200),
        nsfw: Boolean(block?.nsfw),
        slowmode: num(block?.slowmode, 0, 21600, 0),
      };
    case 'pin':
      return { ...base, unpin: Boolean(block?.unpin) };
    case 'delete':
      return {
        ...base,
        count: num(block?.count, 1, 100, 1),
        channel: str(block?.channel, 60),
        targetBlock: str(block?.targetBlock, 40),
        post: Boolean(block?.post),
      };
    case 'setvar':
      return { ...base, name: str(block?.name, 40).replace(/[^\w.-]/g, ''), value: str(block?.value, 300) };
    case 'counter':
      return {
        ...base,
        name: str(block?.name, 40).replace(/[^\w.-]/g, '') || 'compteur',
        op: ['add', 'sub', 'mul', 'set', 'read'].includes(block?.op) ? block.op : 'add',
        value: str(block?.value, 40) || '1',
        target: str(block?.target, 100),
      };
    case 'condition':
      return {
        ...base,
        mode: block?.mode === 'any' ? 'any' : 'all',
        rules: Array.isArray(block?.rules) ? block.rules.slice(0, 10).map(normalizeRule) : [],
        thenId: str(block?.thenId, 40) || null,
        elseId: str(block?.elseId, 40) || null,
      };
    case 'wait':
      return { ...base, seconds: num(block?.seconds, 1, 30, 3) };
    case 'timer': {
      if (['start', 'stop'].includes(block?.action)) {
        return normalizeBlock({ ...block, type: 'chrono' });
      }
      const unit = ['seconds', 'minutes', 'hours'].includes(block?.unit) ? block.unit : 'minutes';
      const max = unit === 'hours' ? 24 : unit === 'minutes' ? 1440 : 86400;
      return {
        ...base,
        action: 'countdown',
        channel: str(block?.channel, 60),
        duration: num(block?.duration, 1, max, 5),
        unit,
        startText: str(block?.startText, 1000),
        endText: str(block?.endText, 1000),
        wait: Boolean(block?.wait),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
      };
    }
    case 'chrono':
      return {
        ...base,
        action: ['start', 'stop', 'service'].includes(block?.action) ? block.action : 'start',
        channel: str(block?.channel, 60),
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'chrono_start',
        startText: str(block?.startText, 1000),
        stopText: str(block?.stopText, 1000),
        serviceText: str(block?.serviceText, 1000),
        emptyServiceText: str(block?.emptyServiceText, 1000),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
      };
    case 'serviceStart':
      return {
        ...base,
        channel: str(block?.channel, 60),
        startText: str(block?.startText, 1000),
        alreadyText: str(block?.alreadyText, 1000),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
      };
    case 'serviceStop':
      return {
        ...base,
        channel: str(block?.channel, 60),
        stopText: str(block?.stopText, 1000),
        emptyText: str(block?.emptyText, 1000),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
      };
    case 'servicePenalty':
      return {
        ...base,
        channel: str(block?.channel, 60),
        title: str(block?.title, 45) || 'Pénalité de service',
        penaltyText: str(block?.penaltyText, 1000),
      };
    case 'serviceLeaderboard':
      return {
        ...base,
        channel: str(block?.channel, 60),
        title: str(block?.title, 80) || 'Classement du service',
        top: num(block?.top, 1, 25, 10),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
      };
    case 'serviceOnline':
      return {
        ...base,
        channel: str(block?.channel, 60),
        title: str(block?.title, 80) || '🟢 Chrono en ligne',
        emptyText: str(block?.emptyText, 500) || 'Personne n’est en service pour le moment.',
        interval: Number(block?.interval) === 30 ? 30 : 60,
        maxEntries: num(block?.maxEntries, 1, 50, 25),
      };
    case 'serviceConfig':
      return {
        ...base,
        channel: str(block?.channel, 60),
        period: block?.period === 'month' ? 'month' : 'week',
        resetDay: num(block?.resetDay, 1, 7, 1),
        resetHour: num(block?.resetHour, 0, 23, 0),
        timezone: str(block?.timezone, 60) || 'Europe/Paris',
        message: str(block?.message, 1000),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
      };
    case 'serviceReset':
      return {
        ...base,
        channel: str(block?.channel, 60),
        message: str(block?.message, 1000),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
      };
    case 'serviceRemove':
      return {
        ...base,
        channel: str(block?.channel, 60),
        target: str(block?.target, 120) || '{{user.mention}}',
        mode: block?.mode === 'clear' ? 'clear' : 'stop',
        text: str(block?.text, 1000),
        emptyText: str(block?.emptyText, 1000),
        notFoundText: str(block?.notFoundText, 1000),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        silent: Boolean(block?.silent),
      };
    case 'cooldown':
      return {
        ...base,
        seconds: num(block?.seconds, 1, 3600, 10),
        scope: block?.scope === 'channel' ? 'channel' : 'member',
      };
    case 'typing':
      return { ...base, seconds: num(block?.seconds, 1, 15, 2) };
    case 'webhook':
      return {
        ...base,
        method: ['POST', 'GET', 'PATCH'].includes(block?.method) ? block.method : 'POST',
        url: str(block?.url, 300),
        body: str(block?.body, 600),
      };
    case 'log':
      return { ...base, text: str(block?.text, 300) };
    case 'note':
      return { ...base, title: str(block?.title, 80) || 'Note', text: str(block?.text, 4000) };
    case 'reply':
      return {
        ...base,
        channel: str(block?.channel, 60),
        text: str(block?.text, 50000),
        ping: block?.ping === undefined ? true : Boolean(block.ping),
        ephemeral: Boolean(block?.ephemeral),
        dm: Boolean(block?.dm),
        deleteAfter: num(block?.deleteAfter, 0, 300, 0),
      };
    case 'edit':
      return {
        ...base,
        messageRef: str(block?.messageRef, 60) || 'dernier',
        text: str(block?.text, 50000),
        embed: Boolean(block?.embed),
        title: str(block?.title, 120),
        description: str(block?.description, 1800),
        color: /^#[0-9a-f]{6}$/i.test(String(block?.color || '')) ? block.color : '#7c5cff',
      };
    case 'thread':
      return {
        ...base,
        name: str(block?.name, 80) || 'discussion',
        archive: ['60', '1440', '4320', '10080'].includes(String(block?.archive)) ? String(block.archive) : '1440',
        private: Boolean(block?.private),
      };
    case 'forum':
      return {
        ...base,
        channel: str(block?.channel, 60),
        title: str(block?.title, 120) || 'Nouveau post',
        content: str(block?.content, 1800),
        tags: str(block?.tags, 200),
      };
    case 'forumAction':
      return {
        ...base,
        action: ['message', 'close'].includes(block?.action) ? block.action : 'message',
        channel: str(block?.channel, 60),
        post: str(block?.post, 120),
        content: str(block?.content, 1800),
        reason: str(block?.reason, 200),
      };
    case 'forumDelete':
      return {
        ...base,
        channel: str(block?.channel, 60),
        post: str(block?.post, 120),
        message: str(block?.message, 120) || 'last',
      };
    case 'ai':
      return {
        ...base,
        channel: str(block?.channel, 60),
        prompt: str(block?.prompt, 1200),
        provider: ['auto', 'openai', 'local'].includes(block?.provider) ? block.provider : 'auto',
        model: ['gpt-4o-mini', 'gpt-4o'].includes(block?.model) ? block.model : 'gpt-4o-mini',
        maxTokens: num(block?.maxTokens, 50, 4000, 300),
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'ia',
        replyWhen: AI_REPLY_WHEN.has(block?.replyWhen) ? block.replyWhen : 'auto',
        keywords: str(block?.keywords, 200),
        insultRule: AI_INSULT_RULES.has(block?.insultRule) ? block.insultRule : 'ignore',
      };
    case 'image':
      return { ...base, channel: str(block?.channel, 60), url: str(block?.url, 500), alt: str(block?.alt, 200) };
    case 'music':
      return {
        ...base,
        action: ['play', 'stop'].includes(block?.action) ? block.action : 'play',
        mode: ['voice', 'personal'].includes(block?.mode) ? block.mode : 'voice',
        channel: str(block?.channel, 60),
        url: str(block?.url, 500),
        title: str(block?.title, 120),
        volume: num(block?.volume, 0, 200, 80),
        loop: Boolean(block?.loop),
      };
    case 'poll':
      return {
        ...base,
        channel: str(block?.channel, 60),
        question: str(block?.question, 200) || 'Votre avis ?',
        options: str(block?.options, 800),
        duration: num(block?.duration, 1, 168, 24),
        multiple: Boolean(block?.multiple),
      };
    case 'signup':
      return {
        ...base,
        channel: str(block?.channel, 60),
        title: str(block?.title, 120) || 'Inscription',
        description: str(block?.description, 600),
        ping: str(block?.ping, 200),
        options: str(block?.options, 1500) || 'Samedi 20h\nDimanche 18h',
        variants: str(block?.variants, 900) || '✅ Oui\n❌ Non\n❔ Peut-être\n🙋 Je participe\n👀 Je regarde\n⏰ En retard\n🚫 Absent\n🔁 Je confirme plus tard\n✍️ Autre (texte libre)',
        info: str(block?.info, 1500),
        closeNext: str(block?.closeNext, 40) || null,
        answerNext: str(block?.answerNext ?? block?.noteNext, 40) || null,
        postNext: str(block?.postNext, 40) || null,
        forumChannel: str(block?.forumChannel, 60),
        channel: str(block?.channel, 60),
        forumTitle: str(block?.forumTitle, 100),
        noteNext: str(block?.noteNext, 40) || null,
        compact: Boolean(block?.compact),
      };
    case 'select': {
      const labels = String(block?.options || '')
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 25);
      const count = labels.length;
      return {
        ...base,
        channel: str(block?.channel, 60),
        placeholder: str(block?.placeholder, 80) || 'Choisissez…',
        options: labels.join('\n'),
        optionTargets: alignOptionList(block?.optionTargets, count, null).map((target) => str(target, 40) || null),
        optionDisabled: alignOptionList(block?.optionDisabled, count, false).map(Boolean),
        optionDescriptions: alignOptionList(block?.optionDescriptions, count, '').map((item) => str(item, 100)),
        optionEmojis: alignOptionList(block?.optionEmojis, count, '').map((item) => str(item, 60)),
        min: num(block?.min, 1, 25, 1),
        max: num(block?.max, 1, 25, 1),
      };
    }
    case 'pages': {
      const source = Array.isArray(block?.pages) && block.pages.length ? block.pages : [{}, {}];
      return {
        ...base,
        channel: str(block?.channel, 60),
        pages: source.slice(0, MAX_PAGES).map(normalizePage),
        color: /^#[0-9a-f]{6}$/i.test(String(block?.color || '')) ? block.color : '#7c5cff',
        footer: str(block?.footer, 80),
        showIndicator: block?.showIndicator !== false,
        prevLabel: str(block?.prevLabel, 40) || '◀ Précédent',
        nextLabel: str(block?.nextLabel, 40) || 'Suivant ▶',
        useSelect: Boolean(block?.useSelect),
        selectPlaceholder: str(block?.selectPlaceholder, 80) || 'Aller à la page…',
        timeout: num(block?.timeout, 10, 3600, 180),
      };
    }
    case 'hierarchy': {
      const pages = [];
      let roleCount = 0;
      const rawPages = Array.isArray(block?.pages) ? block.pages : [];
      const sourcePages = rawPages.length
        ? rawPages
        : (Array.isArray(block?.roles) ? block.roles.map((role) => ({ title: '', roles: [role] })) : []);
      for (const rawPage of sourcePages.slice(0, MAX_HIERARCHY_PAGES)) {
        const page = { title: str(rawPage?.title, 100), roles: [] };
        for (const entry of Array.isArray(rawPage?.roles) ? rawPage.roles : []) {
          const name = str(entry, 100).replace(/^@/, '');
          if (!name || roleCount >= MAX_HIERARCHY_ROLES) continue;
          if (page.roles.some((role) => role.toLowerCase() === name.toLowerCase())) continue;
          page.roles.push(name);
          roleCount += 1;
        }
        pages.push(page);
        if (roleCount >= MAX_HIERARCHY_ROLES) break;
      }
      return {
        ...base,
        channel: str(block?.channel, 60),
        pages,
        roles: pages.flatMap((page) => page.roles).filter((role, index, all) => all.findIndex((entry) => entry.toLowerCase() === role.toLowerCase()) === index),
        title: str(block?.title, 100) || 'Hiérarchie du serveur',
        color: /^#[0-9a-f]{6}$/i.test(String(block?.color || '')) ? block.color : '#7c5cff',
        footer: str(block?.footer, 80),
        showCount: block?.showCount !== false,
        allowRemove: block?.allowRemove !== false,
        refreshMinutes: num(block?.refreshMinutes, 5, 1440, 30),
      };
    }
    case 'modal':
      return {
        ...base,
        channel: str(block?.channel, 60),
        title: str(block?.title, 80) || 'Formulaire',
        fields: normalizeModalFields(block?.fields),
        submitLabel: str(block?.submitLabel, 40) || 'Envoyer',
      };
    case 'giveaway':
      return {
        ...base,
        channel: str(block?.channel, 60),
        prize: str(block?.prize, 120) || 'Un mois de Nitro',
        duration: num(block?.duration, 1, 720, 24),
        winners: num(block?.winners, 1, 50, 1),
        emoji: str(block?.emoji, 8) || '🎉',
      };
    case 'await':
      return {
        ...base,
        kind: ['button', 'reaction', 'message'].includes(block?.kind) ? block.kind : 'button',
        timeout: num(block?.timeout, 5, 3600, 60),
      };
    case 'automationRun':
      return {
        ...base,
        automationType: str(block?.automationType, 40) || 'autoMod',
        notify: block?.notify === undefined ? true : Boolean(block.notify),
      };
    case 'accountCheck':
      return {
        ...base,
        minAgeDays: num(block?.minAgeDays, 0, 365, 7),
        requireAvatar: Boolean(block?.requireAvatar),
        blockBots: block?.blockBots !== false,
        failAction: block?.failAction === 'continue' ? 'continue' : 'stop',
        failMessage: str(block?.failMessage, 1000),
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'account_ok',
        channel: str(block?.channel, 60),
      };
    case 'moderation': {
      const actions = [
        'warn', 'timeout', 'untimeout', 'kick', 'ban', 'softban', 'unban', 'purge', 'slowmode',
        'lock', 'unlock', 'roleAdd', 'roleRemove', 'nickname', 'voiceMute', 'voiceUnmute',
        'voiceDeafen', 'voiceUndeafen', 'voiceMove', 'dm', 'log',
      ];
      return {
        ...base,
        action: actions.includes(block?.action) ? block.action : 'warn',
        target: str(block?.target, 80),
        duration: num(block?.duration, 1, 10080, 10),
        durationUnit: ['minutes', 'hours', 'days'].includes(block?.durationUnit) ? block.durationUnit : 'minutes',
        reason: str(block?.reason, 200),
        deleteDays: num(block?.deleteDays, 0, 7, 0),
        deleteMessages: Boolean(block?.deleteMessages),
        amount: num(block?.amount, 1, 100, 10),
        seconds: num(block?.seconds, 0, 21600, 10),
        role: str(block?.role, 60),
        channel: str(block?.channel, 60),
        nickname: str(block?.nickname, 32),
        notify: block?.notify === undefined ? true : Boolean(block.notify),
        notifyMessage: str(block?.notifyMessage, 1000),
        logChannel: str(block?.logChannel, 60),
        evidence: str(block?.evidence, 300),
      };
    }
    case 'timeout':
      return {
        ...base,
        duration: num(block?.duration, 1, 10080, 10),
        reason: str(block?.reason, 200),
      };
    case 'kick':
      return { ...base, reason: str(block?.reason, 200) };
    case 'ban':
      return { ...base, reason: str(block?.reason, 200), deleteDays: num(block?.deleteDays, 0, 7, 0) };
    case 'nickname':
      return { ...base, nickname: str(block?.nickname, 32) };
    case 'move':
      return { ...base, channel: str(block?.channel, 100), member: str(block?.member, 100) };
    case 'invite':
      return {
        ...base,
        action: ['create', 'view'].includes(block?.action) ? block.action : 'create',
        channel: str(block?.channel, 60),
        invite: str(block?.invite, 200),
        maxUses: num(block?.maxUses, 0, 100, 0),
        maxAge: num(block?.maxAge, 0, 720, 24),
        temporary: Boolean(block?.temporary),
        delivery: ['channel', 'dm', 'none'].includes(block?.delivery) ? block.delivery : 'channel',
        message: str(block?.message, 500) || 'Invitation : {{invite}}',
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'invite',
      };
    case 'ticket': {
      const hasStaffRoles = Array.isArray(block?.staffRoles);
      const legacyStaffRole = hasStaffRoles ? '' : str(block?.staffRole, 60);
      const staffRoles = (hasStaffRoles ? block.staffRoles : legacyStaffRole ? [legacyStaffRole] : [])
        .map((role) => str(role, 100))
        .filter(Boolean)
        .slice(0, 25);
      const deniedRoles = (Array.isArray(block?.deniedRoles) ? block.deniedRoles : [])
        .map((role) => str(role, 100))
        .filter(Boolean)
        .slice(0, 25);
      return {
        ...base,
        action: ['open', 'claim', 'close'].includes(block?.action) ? block.action : 'open',
        category: str(block?.category, 60),
        reason: str(block?.reason, 200),
        staffRole: legacyStaffRole || staffRoles[0] || '',
        staffRoles,
        deniedRoles,
        logChannel: str(block?.logChannel, 60),
        welcomeMessage: str(block?.welcomeMessage, 1000),
        maxOpen: num(block?.maxOpen, 1, 10, 1),
        namePrefix: str(block?.namePrefix, 20) || 'ticket',
        topicTemplate: str(block?.topicTemplate, 200) || 'Ticket de {user} — {reason}',
        closeMode: ['delete', 'archive', 'keep'].includes(block?.closeMode) ? block.closeMode : 'delete',
        closeDelay: num(block?.closeDelay, 0, 300, 3),
        archiveCategory: str(block?.archiveCategory, 60),
        transcript: Boolean(block?.transcript),
        pingStaff: block?.pingStaff !== false,
        claimButton: block?.claimButton !== false,
        closeButton: block?.closeButton !== false,
        buttons: (Array.isArray(block?.buttons) ? block.buttons : []).slice(0, MAX_BUTTONS).map(normalizeButton),
      };
    }
    case 'level':
      return { ...base, amount: num(block?.amount, -10000, 10000, 10), variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'xp' };
    case 'randomNumber':
      return {
        ...base,
        mode: ['number', 'decimal', 'letter', 'list', 'dice', 'coin'].includes(block?.mode) ? block.mode : 'number',
        min: num(block?.min, -100000, 100000, 1),
        max: num(block?.max, -100000, 100000, 100),
        decimals: num(block?.decimals, 0, 6, 2),
        charset: ['letters', 'digits', 'alnum', 'hex', 'symbols', 'custom'].includes(block?.charset)
          ? block.charset
          : 'letters',
        customChars: str(block?.customChars, 60),
        letters: num(block?.letters, 1, 12, 1),
        letterCase: ['upper', 'lower'].includes(block?.letterCase) ? block.letterCase : 'upper',
        items: str(block?.items, 2000),
        dice: num(block?.dice, 1, 10, 1),
        faces: num(block?.faces, 2, 100, 6),
        coinA: str(block?.coinA, 20) || 'Pile',
        coinB: str(block?.coinB, 20) || 'Face',
        count: num(block?.count, 1, 20, 1),
        unique: Boolean(block?.unique),
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'nombre',
        historyVariable: str(block?.historyVariable, 40).replace(/[^\w.-]/g, ''),
        announce: Boolean(block?.announce),
        announceText: str(block?.announceText, 500),
        channel: str(block?.channel, 60),
      };
    case 'event':
      return {
        ...base,
        variant: ['tirage', 'annonce', 'rendez-vous'].includes(block?.variant) ? block.variant : 'tirage',
        channel: str(block?.channel, 60),
        title: str(block?.title, 200) || 'Événement',
        description: str(block?.description, 1800),
        image: str(block?.image, 500),
        color: /^#[0-9a-f]{6}$/i.test(String(block?.color || '')) ? block.color : '#7c5cff',
        footer: str(block?.footer, 100),
        pingRole: str(block?.pingRole, 60),
        date: str(block?.date, 40),
        duration: num(block?.duration, 1, 720, 24),
        winners: num(block?.winners, 1, 50, 1),
        emoji: str(block?.emoji, 8) || '🎉',
        remindMinutes: num(block?.remindMinutes, 0, 10080, 60),
      };
    case 'string':
      return {
        ...base,
        operation: ['upper', 'lower', 'trim', 'reverse', 'length', 'replace'].includes(block?.operation) ? block.operation : 'upper',
        source: str(block?.source, 500),
        search: str(block?.search, 200),
        replace: str(block?.replace, 200),
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'texte',
      };
    case 'json':
      return {
        ...base,
        source: str(block?.source, 2000),
        path: str(block?.path, 200),
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'valeur',
      };
    case 'date':
      return {
        ...base,
        format: str(block?.format, 60) || 'dd/MM/yyyy HH:mm',
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'date',
      };
    case 'stop':
      return { ...base, reason: str(block?.reason, 200) };
    case 'database':
      return {
        ...base,
        action: ['get', 'set', 'delete'].includes(block?.action) ? block.action : 'set',
        key: normalizeDatabaseKey(block?.key),
        value: str(block?.value, 500),
        variable: str(block?.variable, 40).replace(/[^\w.-]/g, '') || 'valeur',
      };
    case 'leaderboard':
      return {
        ...base,
        variant: block?.variant === 'text' ? 'text' : 'number',
        key: normalizeDatabaseKey(block?.key),
        limit: num(block?.limit, 1, 25, 10),
        title: str(block?.title, 80) || 'Classement',
        color: str(block?.color, 9) || '#7c5cff',
        channel: str(block?.channel, 60),
        emptyText: str(block?.emptyText, 200) || 'Aucune valeur enregistrée pour le moment.',
      };
    case 'captcha':
      return {
        ...base,
        kind: ['button', 'modal'].includes(block?.kind) ? block.kind : 'button',
        timeout: num(block?.timeout, 10, 3600, 120),
        role: str(block?.role, 60),
      };
    default:
      return { ...base, text: '' };
  }
}

/* ------------------------------------------------------------------ */
/* arbre (ancien format) -> graphe                                     */
/* ------------------------------------------------------------------ */

function treeToGraph(items) {
  const blocks = [];

  const link = (tail, targetId) => {
    if (!tail) return;
    if (tail.type === 'condition') {
      if (!tail.thenId) tail.thenId = targetId;
      if (!tail.elseId) tail.elseId = targetId;
      return;
    }
    tail.next = targetId;
  };

  const walk = (list) => {
    let first = null;
    let tails = [];

    for (const item of list || []) {
      const node = normalizeBlock(item);
      if (first) tails.forEach((tail) => link(tail, node.id));
      else first = node.id;

      if (node.type === 'condition' && (Array.isArray(item?.then) || Array.isArray(item?.else))) {
        const thenBranch = walk(item.then || []);
        const elseBranch = walk(item.else || []);
        node.thenId = thenBranch.first;
        node.elseId = elseBranch.first;
        blocks.push(node);
        tails = [
          ...(thenBranch.first ? thenBranch.tails : [node]),
          ...(elseBranch.first ? elseBranch.tails : [node]),
        ];
      } else {
        blocks.push(node);
        tails = [node];
      }
    }

    return { first, tails };
  };

  const result = walk(items);
  return { blocks, start: result.first };
}

/* ------------------------------------------------------------------ */
/* disposition automatique                                             */
/* ------------------------------------------------------------------ */

const COLUMN = 400;
const ROW = 260;

function autoLayout(blocks, start) {
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const levels = new Map();
  const queue = [];
  if (start && byId.has(start)) {
    levels.set(start, 0);
    queue.push(start);
  }

  while (queue.length) {
    const id = queue.shift();
    const block = byId.get(id);
    if (!block) continue;
    const targets = block.type === 'condition' ? [block.thenId, block.elseId] : [block.next];
    for (const target of targets) {
      if (target && byId.has(target) && !levels.has(target)) {
        levels.set(target, levels.get(id) + 1);
        queue.push(target);
      }
    }
  }

  let maxLevel = 0;
  for (const level of levels.values()) maxLevel = Math.max(maxLevel, level);
  const used = new Map();
  const orphans = [];

  for (const block of blocks) {
    if (!levels.has(block.id)) {
      orphans.push(block);
      continue;
    }
    const level = levels.get(block.id);
    const index = used.get(level) || 0;
    used.set(level, index + 1);
    block.x = 60 + level * COLUMN;
    block.y = 60 + index * ROW;
  }

  orphans.forEach((block, index) => {
    block.x = 60 + (index % 3) * COLUMN;
    block.y = 80 + (maxLevel + 2) * ROW + Math.floor(index / 3) * ROW;
  });
}

/* ------------------------------------------------------------------ */
/* graphe : validation des liens                                       */
/* ------------------------------------------------------------------ */

function normalizeGraph(rawBlocks, rawStart) {
  const source = Array.isArray(rawBlocks) ? rawBlocks : [];
  const hasBranches = source.some((block) => Array.isArray(block?.then) || Array.isArray(block?.else));
  const hasGraphKeys = source.some(
    (block) => block && ('next' in block || 'thenId' in block || 'elseId' in block),
  );
  const isTree = hasBranches || (!hasGraphKeys && source.length > 1);
  const graph = isTree
    ? treeToGraph(source)
    : { blocks: source.slice(0, MAX_BLOCKS).map(normalizeBlock), start: rawStart };
  const ids = new Set(graph.blocks.map((block) => block.id));

  for (const block of graph.blocks) {
    if (block.type === 'condition') {
      block.thenId = ids.has(block.thenId) ? block.thenId : null;
      block.elseId = ids.has(block.elseId) ? block.elseId : null;
      delete block.next;
    } else {
      block.next = ids.has(block.next) ? block.next : null;
      delete block.thenId;
      delete block.elseId;
    }
    if (block.next === block.id || block.thenId === block.id || block.elseId === block.id) {
      block.next = null;
      block.thenId = null;
      block.elseId = null;
    }
    for (const button of block.buttons || []) {
      button.next = ids.has(button.next) && button.next !== block.id ? button.next : null;
    }
    for (const variant of Array.isArray(block.variants) ? block.variants : []) {
      if (!variant || typeof variant !== 'object') continue;
      variant.next = ids.has(variant.next) && variant.next !== block.id ? variant.next : null;
    }
    for (const field of ['closeNext', 'noteNext', 'answerNext', 'postNext']) {
      if (field in block) {
        block[field] = ids.has(block[field]) && block[field] !== block.id ? block[field] : null;
      }
    }
    if (Array.isArray(block.optionTargets)) {
      block.optionTargets = block.optionTargets.map((target) =>
        ids.has(target) && target !== block.id ? target : null,
      );
    }
  }

  let start = ids.has(graph.start) ? graph.start : null;
  if (!start && graph.blocks.length) {
    const incoming = new Set(
      graph.blocks.flatMap((block) => [
        block.next,
        block.thenId,
        block.elseId,
        ...(block.buttons || []).map((button) => button.next),
        ...(Array.isArray(block.variants) ? block.variants : []).map((variant) => (variant && typeof variant === 'object' ? variant.next : null)),
        block.closeNext,
        block.noteNext,
        block.answerNext,
        block.postNext,
      ]).filter(Boolean),
    );
    start = (graph.blocks.find((block) => !incoming.has(block.id)) || graph.blocks[0]).id;
  }

  return { blocks: graph.blocks, start };
}

function normalizeTrigger(trigger) {
  return {
    type: Object.prototype.hasOwnProperty.call(TRIGGERS, trigger?.type) ? trigger.type : 'slash',
    command:
      str(trigger?.command, 40).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '') ||
      (trigger?.type === 'ping' ? 'ping' : 'mon-flux'),
    keyword: str(trigger?.keyword, 120),
    match: ['contains', 'exact', 'startsWith'].includes(trigger?.match) ? trigger.match : 'contains',
    channel: str(trigger?.channel, 60),
    category: str(trigger?.category, 60),
    schedule: str(trigger?.schedule, 60),
    emoji: str(trigger?.emoji, 8),
    botName: str(trigger?.botName, 60),
    automationType: str(trigger?.automationType, 40),
    pingTarget: Object.prototype.hasOwnProperty.call(PING_TARGETS, trigger?.pingTarget) ? trigger.pingTarget : 'role',
    role: str(trigger?.role, 40),
  };
}

function normalizeVariable(variable) {
  return {
    id: str(variable?.id, 40) || newId(),
    name: str(variable?.name, 40).replace(/[^\w.-]/g, ''),
    value: str(variable?.value, 300),
  };
}

export function describeTrigger(trigger) {
  switch (trigger.type) {
    case 'slash':
      return `Déclenché par /${trigger.command || 'commande'}`;
    case 'keyword':
      return `Déclenché quand un message ${
        trigger.match === 'exact' ? 'est exactement' : trigger.match === 'startsWith' ? 'commence par' : 'contient'
      } « ${trigger.keyword || '…'} »`;
    case 'join':
      return 'Déclenché à l’arrivée d’un membre';
    case 'leave':
      return 'Déclenché au départ d’un membre';
    case 'reaction':
      return `Déclenché par la réaction ${trigger.emoji || '…'}`;
    case 'button':
      return 'Déclenché par un bouton';
    case 'schedule':
      return `Planifié : ${trigger.schedule || 'à définir'}`;
    case 'dm':
      return 'Déclenché par un message privé';
    case 'botJoin':
      return trigger.botName ? `Déclenché à l’arrivée du bot « ${trigger.botName} »` : 'Déclenché à l’arrivée d’un bot';
    case 'booster':
      return 'Déclenché quand un membre booste le serveur';
    case 'automation':
      return trigger.automationType
        ? `Déclenché par l’automatisation « ${trigger.automationType} »`
        : 'Déclenché par une automatisation';
    case 'mention':
      return 'Déclenché quand on mentionne le bot ou qu’on répond à un de ses messages';
    case 'ping':
      return `Déclenché par /${trigger.command || 'ping'} · mentionne ${
        trigger.pingTarget === 'all'
          ? 'tous les rôles'
          : trigger.pingTarget === 'everyone'
            ? '@everyone'
            : trigger.pingTarget === 'here'
              ? '@here'
              : trigger.role
                ? `le rôle « ${trigger.role} »`
                : 'un rôle au choix'
      }`;
    default:
      return 'Déclencheur à définir';
  }
}

export function sanitizeFlow(input = {}, previous = null) {
  const { blocks, start } = normalizeGraph(
    Array.isArray(input.blocks) ? input.blocks : previous?.blocks,
    input.start ?? previous?.start,
  );

  if (blocks.some((block) => !block.x && !block.y)) autoLayout(blocks, start);

  const flow = {
    id: previous?.id || str(input.id, 40) || newId(),
    serverId: str(input.serverId, 60) || previous?.serverId || '',
    name: str(input.name, 60) || previous?.name || 'Nouveau flux',
    description: str(input.description, 200),
    enabled: input.enabled === undefined ? previous?.enabled ?? true : Boolean(input.enabled),
    trigger: normalizeTrigger(input.trigger ?? previous?.trigger),
    canvasStyle: ['dots', 'grid', 'aurora', 'plain'].includes(input.canvasStyle)
      ? input.canvasStyle
      : ['dots', 'grid', 'aurora', 'plain'].includes(previous?.canvasStyle)
        ? previous.canvasStyle
        : 'dots',
    variables: (Array.isArray(input.variables) ? input.variables : previous?.variables || [])
      .slice(0, 20)
      .map(normalizeVariable)
      .filter((variable) => variable.name),
    blocks,
    start,
    runs: previous?.runs || 0,
    lastRunAt: previous?.lastRunAt || null,
    createdAt: previous?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (!flow.description) flow.description = describeTrigger(flow.trigger);
  return flow;
}

/* ------------------------------------------------------------------ */
/* gabarits                                                            */
/* ------------------------------------------------------------------ */

export function flowTemplate(template, botName = 'KyllBot') {
  const base = { name: 'Nouveau flux', description: '', enabled: true, variables: [], blocks: [] };

  if (template === 'welcome') {
    return sanitizeFlow({
      ...base,
      name: 'Bienvenue',
      trigger: { type: 'join' },
      blocks: [
        { type: 'typing', seconds: 2 },
        { type: 'message', channel: '#bienvenue', text: 'Bienvenue {{user.mention}} sur **{{server.name}}** !' },
        {
          type: 'condition',
          mode: 'all',
          rules: [{ left: '{{user.roles}}', op: 'contains', right: 'Invité' }],
          then: [
            { type: 'message', channel: '#bienvenue', text: 'Pense à passer te présenter dans #présentations.' },
            { type: 'role', action: 'add', role: 'Membre' },
            { type: 'dm', text: 'Salut {{user.name}}, bienvenue sur {{server.name}} !' },
          ],
          else: [{ type: 'message', channel: '#bienvenue', text: 'Bon retour parmi nous !' }],
        },
        { type: 'react', emoji: '👋' },
      ],
    });
  }

  if (template === 'ticket') {
    return sanitizeFlow({
      ...base,
      name: 'Ouverture de ticket',
      trigger: { type: 'slash', command: 'ticket' },
      blocks: [
        { type: 'message', text: 'Je crée ton ticket privé, {{user.name}}…', ephemeral: true },
        {
          type: 'ticket',
          action: 'open',
          category: 'Support',
          reason: 'Demande de support',
          staffRoles: ['Support'],
          deniedRoles: [],
          logChannel: '#logs',
          welcomeMessage: 'Ton ticket est ouvert. Décris ton problème, un membre du staff arrive.',
          maxOpen: 1,
          namePrefix: 'ticket',
        },
      ],
    });
  }

  if (template === 'servicechrono') {
    return sanitizeFlow({
      ...base,
      name: 'Chrono du service actuel',
      trigger: { type: 'slash', command: 'chrono' },
      blocks: [
        {
          type: 'chrono',
          action: 'service',
          serviceText: '⏱️ {{member}} est en service depuis {{elapsed}}.',
          emptyServiceText: '⚠️ Aucun service en cours pour {{member}}.',
        },
      ],
    });
  }

  if (template === 'serviceonline') {
    return sanitizeFlow({
      ...base,
      name: 'Chrono en ligne',
      trigger: { type: 'slash', command: 'chrono-en-ligne' },
      blocks: [
        {
          type: 'serviceOnline',
          title: '🟢 Chrono en ligne',
          emptyText: 'Personne n’est en service pour le moment.',
          interval: 60,
          maxEntries: 25,
        },
      ],
    });
  }

  if (template === 'quiz') {
    return sanitizeFlow({
      ...base,
      name: 'Quiz éclair',
      trigger: { type: 'keyword', keyword: 'quiz', match: 'exact' },
      variables: [{ name: 'score', value: '0' }],
      blocks: [
        {
          type: 'random',
          variants: [
            { text: 'Question : quelle commande affiche ton niveau ?', weight: 1 },
            { text: 'Question : quel rôle obtient-on à 10 messages ?', weight: 1 },
            { text: 'Question : combien de modules dans la formation Discord ?', weight: 1 },
          ],
        },
        { type: 'wait', seconds: 3 },
        {
          type: 'condition',
          mode: 'all',
          rules: [{ left: '{{message}}', op: 'contains', right: 'rank' }],
          then: [
            { type: 'counter', name: 'score', op: 'add', value: '1' },
            { type: 'message', text: 'Bonne réponse ! Score : {{score}}/1' },
          ],
          else: [{ type: 'message', text: 'Raté, la réponse était `/rank`.' }],
        },
      ],
    });
  }

  if (template === 'moderation') {
    return sanitizeFlow({
      ...base,
      name: 'Filtre anti-spam',
      trigger: { type: 'keyword', keyword: 'http', match: 'contains' },
      blocks: [
        { type: 'cooldown', seconds: 15, scope: 'member' },
        {
          type: 'condition',
          mode: 'any',
          rules: [
            { left: '{{message}}', op: 'contains', right: 'discord.gg' },
            { left: '{{message}}', op: 'contains', right: 'http' },
          ],
          then: [
            { type: 'delete', count: 1 },
            { type: 'message', text: '{{user.mention}}, les liens ne sont pas autorisés ici.', ephemeral: true },
            { type: 'role', action: 'remove', role: 'Membre' },
            { type: 'log', text: 'Lien supprimé pour {{user.name}}' },
          ],
          else: [],
        },
      ],
    });
  }

  if (template === 'support') {
    return sanitizeFlow({
      ...base,
      name: 'Relance support',
      trigger: { type: 'schedule', schedule: 'tous les jours 09:00' },
      blocks: [
        { type: 'webhook', method: 'POST', url: 'https://api.exemple.com/relances', body: '{"membre":"{{user.name}}"}' },
        { type: 'dm', text: 'Petit rappel : ton ticket est toujours ouvert, {{user.name}}.' },
        { type: 'wait', seconds: 5 },
        { type: 'pin', unpin: false },
      ],
    });
  }

  if (template === 'botjoin') {
    return sanitizeFlow({
      ...base,
      name: 'Arrivée d’un bot',
      trigger: { type: 'botJoin' },
      blocks: [
        { type: 'message', channel: '#logs', text: 'Le bot **{{bot.name}}** vient de rejoindre **{{server.name}}**.' },
        { type: 'role', action: 'add', role: 'Bots' },
        { type: 'log', text: 'Bot {{bot.name}} ajouté au serveur' },
      ],
    });
  }

  if (template === 'verification') {
    return sanitizeFlow({
      ...base,
      name: 'Vérification des membres',
      trigger: { type: 'join' },
      blocks: [
        { type: 'message', channel: '#bienvenue', text: 'Bienvenue {{user.mention}} ! Clique sur **Se vérifier** pour accéder au serveur.' },
        { type: 'button', label: 'Se vérifier', style: 'success', target: 'verification' },
        { type: 'await', kind: 'button', timeout: 120 },
        { type: 'modal', title: 'Vérification', fields: 'Âge | court | requis\nPays | court | requis', submitLabel: 'Valider' },
        { type: 'role', action: 'add', role: 'Vérifié' },
        { type: 'log', text: '{{user.name}} vérifié' },
      ],
    });
  }

  if (template === 'booster') {
    return sanitizeFlow({
      ...base,
      name: 'Remerciement boost',
      trigger: { type: 'booster' },
      blocks: [
        { type: 'message', channel: '#général', text: 'Merci {{user.mention}} pour ton boost sur **{{server.name}}** ! 💜' },
      ],
    });
  }

  if (template === 'botguard') {
    return sanitizeFlow({
      ...base,
      name: 'Bouclier anti-bots',
      description: 'Vérifie chaque arrivée et isole les comptes suspects.',
      trigger: { type: 'join' },
      blocks: [
        {
          type: 'accountCheck',
          minAgeDays: 3,
          requireAvatar: true,
          blockBots: true,
          failAction: 'continue',
          failMessage: '🚫 Ton compte est trop récent ou suspect. Contacte le staff.',
          variable: 'account_ok',
          channel: '#logs',
        },
        {
          type: 'condition',
          mode: 'all',
          rules: [{ left: '{{account_ok}}', op: 'eq', right: 'non' }],
          then: [
            { type: 'moderation', action: 'timeout', duration: 60, durationUnit: 'minutes', reason: 'Compte suspect — bouclier anti-bots', logChannel: '#logs' },
            { type: 'log', text: 'Bouclier anti-bots : {{user.name}} isolé ({{account_reasons}}).' },
          ],
          else: [
            { type: 'message', channel: '#bienvenue', text: 'Bienvenue {{user.mention}} ! Ton compte est vérifié. 🎉' },
          ],
        },
      ],
    });
  }

  if (template === 'automation') {
    return sanitizeFlow({
      ...base,
      name: 'Réaction automatisation',
      trigger: { type: 'automation', automationType: 'antiRaid' },
      blocks: [
        { type: 'log', text: 'Automatisation {{automation}} déclenchée.' },
        { type: 'message', channel: '#logs', text: '🛡️ Automatisation **{{automation}}** déclenchée sur {{server.name}}.' },
      ],
    });
  }

  if (template === 'giveaway') {
    return sanitizeFlow({
      ...base,
      name: 'Giveaway',
      trigger: { type: 'slash', command: 'giveaway' },
      blocks: [
        { type: 'giveaway', prize: 'Un mois de Nitro', duration: 24, winners: 1, emoji: '🎉' },
        { type: 'poll', question: 'Participer ?', options: 'Oui\nNon', duration: 24 },
        { type: 'await', kind: 'reaction', timeout: 300 },
        { type: 'message', text: 'Le tirage aura lieu dans 24 h, {{user.mention}} !' },
      ],
    });
  }

  return sanitizeFlow({ ...base, trigger: { type: 'slash', command: 'mon-flux' } });
}

/* ------------------------------------------------------------------ */
/* exécution                                                           */
/* ------------------------------------------------------------------ */

const VAR_PATTERN = /\{\{\s*([\w.-]+)\s*\}\}/g;

const PERSON_VAR_FIELDS = {
  declancher: 'mention',
  declancheur: 'mention',
  declencheur: 'mention',
  declencheuse: 'mention',
  mention: 'mention',
  name: 'name',
  pseudo: 'name',
  username: 'name',
  tag: 'name',
  id: 'id',
  roles: 'roles',
};

function resolvePath(expr, ctx, vars) {
  if (expr.startsWith('pers.')) {
    const field = PERSON_VAR_FIELDS[expr.slice(5)];
    if (field) return resolvePath(`user.${field}`, ctx, vars);
  }
  if (expr === 'user.name') return ctx.user.name;
  if (expr === 'user.id') return ctx.user.id;
  if (expr === 'user.mention') return ctx.user.mention || `<@${ctx.user.id || ctx.user.name}>`;
  if (expr === 'mention' || expr === 'member') return ctx.user.mention || `<@${ctx.user.id || ctx.user.name}>`;
  if (expr === 'user.roles') return ctx.user.roles.join(', ');
  if (['user.avatar', 'user.photo', 'user.image', 'avatar', 'photo'].includes(expr)) return ctx.user.avatar || '';
  if (expr === 'server.name' || expr === 'server') return ctx.server;
  if (expr === 'channel' || expr === 'channel.name') return ctx.channel;
  if (expr === 'message') return ctx.message;
  if (expr === 'bot.name' || expr === 'bot') return ctx.bot;
  if (Object.prototype.hasOwnProperty.call(vars, expr)) return vars[expr];
  return `{{${expr}}}`;
}

export const RANDOM_CHARSETS = {
  letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  alnum: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
  hex: '0123456789ABCDEF',
  symbols: '!?@#$%&*+-=',
};

export const RANDOM_MODE_LABELS = {
  number: 'nombre entier',
  decimal: 'nombre décimal',
  letter: 'lettres / caractères',
  list: 'liste',
  dice: 'dés',
  coin: 'pile ou face',
};

export function drawRandomValues(block = {}, { history = '' } = {}) {
  const count = Math.min(Math.max(Number(block.count) || 1, 1), 20);
  const mode = RANDOM_MODE_LABELS[block.mode] ? block.mode : 'number';
  const results = [];

  if (mode === 'decimal') {
    const a = Number(block.min ?? 0);
    const b = Number(block.max ?? 1);
    const min = Math.min(Number.isFinite(a) ? a : 0, Number.isFinite(b) ? b : 1);
    const max = Math.max(Number.isFinite(a) ? a : 0, Number.isFinite(b) ? b : 1);
    const decimals = Math.min(Math.max(Number(block.decimals) || 0, 0), 6);
    for (let i = 0; i < count; i += 1) results.push((Math.random() * (max - min) + min).toFixed(decimals));
    return results;
  }

  if (mode === 'letter') {
    const charset =
      block.charset === 'custom'
        ? String(block.customChars || 'ABC').slice(0, 60)
        : RANDOM_CHARSETS[block.charset] || RANDOM_CHARSETS.letters;
    const length = Math.min(Math.max(Number(block.letters) || 1, 1), 12);
    for (let i = 0; i < count; i += 1) {
      let word = '';
      for (let j = 0; j < length; j += 1) {
        const char = charset[Math.floor(Math.random() * charset.length)];
        word += block.letterCase === 'lower' ? char.toLowerCase() : char;
      }
      results.push(word);
    }
    return results;
  }

  if (mode === 'list') {
    const items = String(block.items || '')
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 100);
    if (!items.length) return [];
    const used = new Set(
      String(history || '')
        .split(/\s*·\s*/)
        .map((item) => item.trim())
        .filter(Boolean),
    );
    let pool = block.unique ? items.filter((item) => !used.has(item)) : [...items];
    if (!pool.length) pool = [...items];
    for (let i = 0; i < count; i += 1) {
      if (!pool.length) pool = [...items];
      const index = Math.floor(Math.random() * pool.length);
      results.push(pool[index]);
      if (block.unique) pool.splice(index, 1);
    }
    return results;
  }

  if (mode === 'dice') {
    const faces = Math.min(Math.max(Number(block.faces) || 6, 2), 100);
    const dice = Math.min(Math.max(Number(block.dice) || 1, 1), 10);
    for (let i = 0; i < count; i += 1) {
      const rolls = [];
      for (let j = 0; j < dice; j += 1) rolls.push(Math.floor(Math.random() * faces) + 1);
      results.push(dice === 1 ? String(rolls[0]) : `${rolls.join('+')} = ${rolls.reduce((sum, roll) => sum + roll, 0)}`);
    }
    return results;
  }

  if (mode === 'coin') {
    const sideA = String(block.coinA || 'Pile').slice(0, 20);
    const sideB = String(block.coinB || 'Face').slice(0, 20);
    for (let i = 0; i < count; i += 1) results.push(Math.random() < 0.5 ? sideA : sideB);
    return results;
  }

  const min = Math.min(Number(block.min ?? 1), Number(block.max ?? 100));
  const max = Math.max(Number(block.min ?? 1), Number(block.max ?? 100));
  const low = Number.isFinite(min) ? Math.trunc(min) : 1;
  const high = Number.isFinite(max) ? Math.trunc(max) : 100;
  for (let i = 0; i < count; i += 1) results.push(String(Math.floor(Math.random() * (high - low + 1)) + low));
  return results;
}

function parseEventDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00` : raw.replace(' ', 'T');
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function interpolate(text, ctx, vars) {
  return String(text ?? '').replace(VAR_PATTERN, (_, expr) => resolvePath(expr, ctx, vars));
}

// Accepte « -2 », « −2 » (moins unicode), « 1 000 » et « 1,5 ».
function parseNumber(raw) {
  const text = String(raw ?? '')
    .trim()
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .replace(/[\u00a0\s]/g, '')
    .replace(',', '.');
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function resolveOperand(value, ctx, vars) {
  const raw = String(value ?? '').trim();
  const single = raw.match(/^\{\{\s*([\w.-]+)\s*\}\}$/);
  return single ? resolvePath(single[1], ctx, vars) : interpolate(raw, ctx, vars);
}

function normalizeDatabaseKey(value) {
  const raw = String(value ?? '').trim().slice(0, 80);
  if (!raw) return 'cle';
  const cleaned = raw
    .split(/(\{\{\s*[\w.-]+\s*\}\})/g)
    .map((part) => {
      const placeholder = part.match(/^\{\{\s*([\w.-]+)\s*\}\}$/);
      return placeholder ? `{{${placeholder[1]}}}` : part.replace(/[^\w.*-]/g, '');
    })
    .join('');
  return cleaned || 'cle';
}

function normalizeRoleName(value) {
  const input = String(value || '').trim();
  if (!input) return '';
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/^@+/, '')
    .replace(/[–—―‒﹣－─━]/g, '-')
    .replace(/\s*-\s*/g, '-')
    .replace(/-+/g, '-')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim()
    .replace(/^[\p{P}\p{S}\s]+/u, '')
    .replace(/[\p{P}\p{S}\s]+$/u, '');
  return normalized || '#separateur';
}

function evaluateRule(rule, ctx, vars) {
  const left = resolveOperand(rule.left, ctx, vars);
  const right = resolveOperand(rule.right, ctx, vars);
  const a = String(left).toLowerCase();
  const b = String(right).toLowerCase();
  const numA = Number(a.replace(',', '.'));
  const numB = Number(b.replace(',', '.'));
  const isRoleList = String(rule.left || '').trim() === '{{user.roles}}';
  const wantedRole = normalizeRoleName(right);
  const hasRole = Boolean(wantedRole) && ctx.user.roles.some(
    (role) => role.toLowerCase() === b || normalizeRoleName(role) === wantedRole,
  );

  let pass = false;
  switch (rule.op) {
    case 'eq': pass = isRoleList ? hasRole : a === b; break;
    case 'neq': pass = isRoleList ? !hasRole : a !== b; break;
    case 'contains': pass = isRoleList ? a.includes(b) || hasRole : a.includes(b); break;
    case 'notContains': pass = isRoleList ? !(a.includes(b) || hasRole) : !a.includes(b); break;
    case 'startsWith': pass = a.startsWith(b); break;
    case 'endsWith': pass = a.endsWith(b); break;
    case 'gt': pass = Number.isFinite(numA) && Number.isFinite(numB) && numA > numB; break;
    case 'lt': pass = Number.isFinite(numA) && Number.isFinite(numB) && numA < numB; break;
    case 'gte': pass = Number.isFinite(numA) && Number.isFinite(numB) && numA >= numB; break;
    case 'lte': pass = Number.isFinite(numA) && Number.isFinite(numB) && numA <= numB; break;
    case 'hasRole': pass = hasRole; break;
    case 'chance': pass = Math.random() * 100 < (Number.isFinite(numB) ? numB : 50); break;
    default: pass = false;
  }

  return { pass, left: String(left), op: rule.op, right: String(right) };
}

function pickVariant(variants) {
  const total = variants.reduce((sum, variant) => sum + variant.weight, 0);
  let roll = Math.random() * total;
  for (const variant of variants) {
    roll -= variant.weight;
    if (roll <= 0) return variant;
  }
  return variants[variants.length - 1];
}

function matchesCurrentUser(ref, user) {
  const raw = String(ref || '').trim();
  if (!raw) return false;
  if (user?.id && raw.includes(String(user.id))) return true;
  const clean = (value) => String(value || '').replace(/[<@!>]/g, '').trim().toLowerCase();
  const needle = clean(raw);
  if (!needle) return false;
  return needle === clean(user?.name) || needle === clean(user?.mention);
}

// Un bloc interactif rend la main : le flux s'arrête et reprend au clic.
export function waitsForClick(block) {
  if (!block) return false;
  if (['button', 'select', 'modal', 'await', 'giveaway'].includes(block.type)) return true;
  if (block.type === 'dm') {
    return (Array.isArray(block.buttons) && block.buttons.some((button) => button && !button.url && (button.next || button.target)))
      || Boolean(String(block.selectOptions || '').trim());
  }
  if (['message', 'embed', 'reply', 'edit', 'dm'].includes(block.type)) {
    return (Array.isArray(block.buttons) ? block.buttons : []).some(
      (button) => button && !button.url && (button.next || button.target || button.modal || button.form),
    );
  }
  return false;
}

// « Automatique » : le déclencheur du flux a déjà fait le tri (mot-clé,
// commande, arrivée…), donc on répond. On peut exiger une mention ou des
// mots-clés pour éviter les réponses à tout et à n'importe quoi.
function aiBlockReplies(block, ctx, flow) {
  const when = block.replyWhen || 'auto';
  if (when === 'auto' || when === 'always') return true;
  const addressed = Boolean(ctx.mentionsBot) || Boolean(ctx.isDM);
  if (when === 'mention') return addressed;
  if (when === 'keyword') {
    const words = String(block.keywords || '')
      .split(/[,;\n]/)
      .map((word) => word.trim().toLowerCase())
      .filter(Boolean);
    if (!words.length) return true;
    const text = String(ctx.message || '').toLowerCase();
    return words.some((word) => text.includes(word));
  }
  return true;
}

export async function runFlow(flow, input = {}) {
  const aiHistory = Array.isArray(input.aiHistory) ? input.aiHistory : [];
  const ctx = {
    user: {
      name: str(input.user?.name, 40) || 'Alex',
      id: str(input.user?.id, 40),
      mention: str(input.user?.mention, 60),
      roles: Array.isArray(input.user?.roles) ? input.user.roles.map((role) => str(role, 100)).filter(Boolean) : ['Membre'],
      createdTimestamp: Number(input.user?.createdTimestamp) || 0,
      bot: Boolean(input.user?.bot),
      hasAvatar: Boolean(input.user?.hasAvatar),
      avatar: str(input.user?.avatar, 500),
    },
    server: str(input.server, 60) || 'Mon serveur',
    channel: str(input.channel, 60) || '#général',
    message: str(input.message, 300),
    bot: str(input.bot, 60) || 'KyllBot',
    mentionsBot: Boolean(input.mentionsBot),
    isDM: Boolean(input.isDM),
  };

  const vars = {};
  for (const variable of flow.variables || []) vars[variable.name] = variable.value;
  if (input.vars && typeof input.vars === 'object') {
    for (const [key, value] of Object.entries(input.vars)) vars[str(key, 80)] = str(value, 1000);
  }

  const trace = [];
  const outputs = [];
  const byId = new Map((flow.blocks || []).map((block) => [block.id, block]));
  let current = input.startBlock && byId.has(input.startBlock) ? input.startBlock : flow.start && byId.has(flow.start) ? flow.start : null;
  let steps = 0;
  const started = Date.now();
  const visited = new Map();

  while (current && steps < MAX_STEPS) {
    const block = byId.get(current);
    if (!block) break;
    steps += 1;
    visited.set(current, (visited.get(current) || 0) + 1);
    if (visited.get(current) > 12) {
      trace.push({
        id: current,
        type: 'loop',
        status: 'error',
        title: 'Boucle arrêtée',
        detail: 'Ce bloc a été exécuté plus de 12 fois, le flux est interrompu.',
      });
      break;
    }

    const entry = {
      id: block.id,
      type: block.type,
      status: 'ok',
      title: BLOCKS[block.type]?.label || block.type,
      detail: '',
    };
    let next = block.type === 'condition' ? null : block.next;

    switch (block.type) {
      case 'message': {
        const variant = block.variantMode && block.variants?.length ? pickVariant(block.variants) : null;
        const text = interpolate(variant?.text || block.text, ctx, vars);
        const buttons = (Array.isArray(block.buttons) ? block.buttons : []).slice(0, MAX_BUTTONS).map((button) => ({
          ...button,
          label: interpolate(button.label, ctx, vars),
          value: interpolate(button.value, ctx, vars),
          url: interpolate(button.url, ctx, vars),
          target: interpolate(button.target, ctx, vars),
        }));
        outputs.push({
          kind: 'message',
          channel: block.channel || '',
          text,
          buttons,
          blockId: block.id,
          ephemeral: block.ephemeral,
          dm: block.dm,
          reply: block.reply,
          tts: block.tts,
          silent: block.silent,
          suppressEmbeds: block.suppressEmbeds,
          deleteAfter: block.deleteAfter,
          variant: variant?.id,
        });
        if (buttons.some((button) => !button.url)) next = null;
        entry.detail = `${block.channel || ctx.channel} · ${text.slice(0, 90)}${buttons.length ? ` · ${buttons.length} bouton(s)` : ''}`;
        break;
      }
      case 'embed': {
        const embed = {
          title: interpolate(block.title, ctx, vars),
          url: interpolate(block.url, ctx, vars),
          description: interpolate(block.description, ctx, vars),
          color: block.color,
          footer: interpolate(block.footer, ctx, vars),
          author: interpolate(block.author, ctx, vars),
          authorIcon: interpolate(block.authorIcon, ctx, vars),
          image: interpolate(block.image, ctx, vars),
          thumbnail: interpolate(block.thumbnail, ctx, vars),
          footerIcon: interpolate(block.footerIcon, ctx, vars),
          timestamp: block.timestamp,
          fields: (block.fields || []).map((field) => ({
            ...field,
            name: interpolate(field.name, ctx, vars),
            value: interpolate(field.value, ctx, vars),
          })),
        };
        outputs.push({
          kind: 'embed',
          channel: block.channel || '',
          embed,
          ephemeral: block.ephemeral,
          dm: block.dm,
          silent: block.silent,
          suppressEmbeds: block.suppressEmbeds,
          deleteAfter: block.deleteAfter,
        });
        entry.detail = embed.title || String(embed.description || '').slice(0, 80);
        break;
      }
      case 'dm': {
        const text = interpolate(block.text, ctx, vars);
        const target = interpolate(block.target, ctx, vars);
        const embed = block.embed
          ? {
              title: interpolate(block.title, ctx, vars),
              description: interpolate(block.description || block.text, ctx, vars),
              color: block.color,
            }
          : null;
        const dmButtons = (Array.isArray(block.buttons) ? block.buttons : []).map((button) => ({
          ...button,
          label: interpolate(button.label, ctx, vars),
          value: interpolate(button.value, ctx, vars),
          url: interpolate(button.url, ctx, vars),
        }));
        const dmSelectOptions = String(block.selectOptions || '')
          .split(/\r?\n/)
          .map((item) => interpolate(item, ctx, vars).trim())
          .filter(Boolean)
          .slice(0, 25);
        outputs.push({
          kind: 'dm',
          to: target || ctx.user.name,
          text,
          embed,
          target,
          blockId: block.id,
          buttons: dmButtons,
          selectOptions: dmSelectOptions,
          selectPlaceholder: interpolate(block.selectPlaceholder, ctx, vars) || 'Choisis une option…',
          selectNext: block.selectNext || null,
          selectMin: block.selectMin || 1,
          selectMax: block.selectSingle
            ? 1
            : Math.max(block.selectMin || 1, Number(block.selectMax) > 1 ? Number(block.selectMax) : 25),
          keepPrivate: block.keepPrivate !== false,
        });
        const dmLabel = /^(everyone|@everyone|all|tous|tout le monde|tlm)$/i.test(target) ? 'tout le monde' : target || ctx.user.name;
        entry.detail = `message privé à ${dmLabel} · ${text.slice(0, 80)}`;
        break;
      }
      case 'button': {
        const source = Array.isArray(block.buttons) && block.buttons.length
          ? block.buttons
          : [{ label: block.label, style: block.style, emoji: block.emoji, disabled: block.disabled, url: block.url, target: block.target }];
        const buttons = source.map((button) => ({
          ...button,
          label: interpolate(button.label, ctx, vars),
          target: interpolate(button.target, ctx, vars),
        }));
        outputs.push({ kind: 'buttons', channel: block.channel || '', buttons, blockId: block.id });
        next = null;
        entry.detail = `${buttons.length} bouton(s) · en attente d’un clic · ${buttons.map((button) => button.label).join(', ')}`;
        break;
      }
      case 'checklist': {
        outputs.push({
          kind: 'checklist',
          channel: block.channel || '',
          blockId: block.id,
          panel: block.panel,
          list: interpolate(block.list, ctx, vars),
          title: interpolate(block.title, ctx, vars),
          intro: interpolate(block.intro, ctx, vars),
          message: interpolate(block.message, ctx, vars),
          buttonLabel: interpolate(block.buttonLabel, ctx, vars),
          group: block.group,
          buttons: block.buttons.map((button) => ({
            id: button.id,
            label: interpolate(button.label, ctx, vars),
            style: button.style,
            emoji: button.emoji,
            text: interpolate(button.text, ctx, vars),
            linkLabel: interpolate(button.linkLabel, ctx, vars),
            linkUrl: interpolate(button.linkUrl, ctx, vars),
            next: button.next || null,
          })),
        });
        if (block.panel === 'check') next = null;
        entry.detail =
          block.panel === 'check'
            ? `page de cochage · liste ${block.list} · ${block.buttons.length} bouton(s)`
            : `page d’inscription · liste ${block.list}`;
        break;
      }
      case 'react': {
        outputs.push({ kind: 'react', emoji: block.emoji });
        entry.detail = block.emoji;
        break;
      }
      case 'random': {
        const variant = pickVariant(block.variants);
        const text = interpolate(variant.text, ctx, vars);
        if (block.embed) {
          outputs.push({
            kind: 'embed',
            channel: block.channel || '',
            embed: {
              title: interpolate(block.title, ctx, vars),
              url: interpolate(block.url, ctx, vars),
              description: interpolate(block.description || variant.text, ctx, vars),
              color: block.color,
              footer: interpolate(block.footer, ctx, vars),
              author: interpolate(block.author, ctx, vars),
              authorIcon: block.authorIcon,
              image: block.image,
              thumbnail: block.thumbnail,
              footerIcon: block.footerIcon,
              timestamp: block.timestamp,
              fields: (block.fields || []).map((field) => ({
                ...field,
                name: interpolate(field.name, ctx, vars),
                value: interpolate(field.value, ctx, vars),
              })),
            },
            ephemeral: block.ephemeral,
            dm: block.dm,
            silent: block.silent,
            reply: block.reply,
            tts: block.tts,
            suppressEmbeds: block.suppressEmbeds,
            deleteAfter: block.deleteAfter,
            variant: variant.id,
          });
        } else {
          outputs.push({
            kind: 'message',
            channel: block.channel || '',
            text,
            ephemeral: block.ephemeral,
            dm: block.dm,
            silent: block.silent,
            reply: block.reply,
            tts: block.tts,
            suppressEmbeds: block.suppressEmbeds,
            deleteAfter: block.deleteAfter,
            variant: variant.id,
          });
        }
        if (variant.next) next = variant.next;
        entry.detail = `variante choisie · ${text.slice(0, 80)}`;
        break;
      }
      case 'role': {
        const roleRef = interpolate(block.role, ctx, vars).trim();
        if (!roleRef || roleRef.includes('{{')) {
          entry.status = 'error';
          entry.detail = `rôle introuvable : « ${block.role || '—'} » (vérifie la variable du formulaire ou du bouton)`;
          break;
        }
        outputs.push({
          kind: 'role',
          action: block.action,
          role: roleRef,
          target: interpolate(block.target, ctx, vars).trim(),
          user: ctx.user.name,
          duration: block.duration,
          durationUnit: block.durationUnit,
          temporary: block.duration > 0,
          reason: interpolate(block.reason, ctx, vars),
        });
        const duration = block.duration > 0 ? ` · ${block.duration} ${block.durationUnit}` : ' · permanent';
        entry.detail = `${block.action === 'remove' ? 'Retire' : 'Ajoute'} le rôle ${roleRef} à ${ctx.user.name}${duration}`;
        break;
      }
      case 'channel': {
        outputs.push({
          kind: 'channel',
          name: block.name,
          channelKind: block.kind,
          category: block.category,
          topic: block.topic,
          nsfw: block.nsfw,
          slowmode: block.slowmode,
        });
        entry.detail = `salon ${block.kind === 'voice' ? 'vocal' : block.kind === 'forum' ? 'forum' : 'textuel'} « ${block.name} »${block.category ? ` · ${block.category}` : ''}`;
        break;
      }
      case 'pin': {
        outputs.push({ kind: 'pin', unpin: block.unpin });
        entry.detail = block.unpin ? 'Désépingle le message' : 'Épingle le message';
        break;
      }
      case 'delete': {
        outputs.push({
          kind: 'delete',
          targetBlock: block.targetBlock || '',
          count: block.count,
          channel: block.channel || '',
          post: Boolean(block.post),
        });
        entry.detail = block.targetBlock
          ? `supprime le message du bloc ${block.targetBlock}`
          : `${block.count} message(s) supprimé(s)${block.channel ? ` dans ${block.channel}` : ''}`;
        break;
      }
      case 'setvar': {
        const value = interpolate(block.value, ctx, vars);
        vars[block.name] = value;
        outputs.push({ kind: 'var', name: block.name, value });
        entry.detail = `${block.name} = ${value}`;
        break;
      }
      case 'counter': {
        const raw = interpolate(block.value, ctx, vars);
        const targetRef = block.target ? interpolate(block.target, ctx, vars).trim() : '';
        let person = null;
        if (targetRef) {
          person = input.resolveMember ? await input.resolveMember(targetRef) : null;
          if (!person && matchesCurrentUser(targetRef, ctx.user)) {
            // Aperçu studio : pas d'identifiant Discord, le calcul reste local.
            person = { id: ctx.user.id, name: ctx.user.name, preview: !ctx.user.id };
          }
          if (!person) {
            entry.status = 'error';
            entry.detail = `membre introuvable : ${targetRef}`;
            break;
          }
        }
        const delta = block.op === 'read' ? 0 : parseNumber(raw);
        if (delta === null) {
          entry.status = 'error';
          entry.detail = `valeur invalide : « ${raw} » (écris un nombre, par exemple -2 ou 1)`;
          break;
        }
        const storageKey = person ? `db:${block.name}:${person.id || person.name}` : block.name;
        const stored = vars[storageKey] ?? vars[`db:${storageKey}`] ?? '0';
        const currentValue = parseNumber(stored) ?? 0;
        const result =
          block.op === 'read'
            ? currentValue
            : block.op === 'sub'
              ? currentValue - delta
              : block.op === 'mul'
                ? currentValue * delta
                : block.op === 'set'
                  ? delta
                  : currentValue + delta;
        vars[storageKey] = String(result);
        vars[`${block.name}_avant`] = String(currentValue);
        vars[block.name] = String(result);
        if (person) {
          vars[`${block.name}_membre`] = person.name;
          vars[`${block.name}_id`] = person.id;
        }
        outputs.push({
          kind: 'var',
          name: block.name,
          value: String(result),
          ...(person && !person.preview && block.op !== 'read'
            ? { databaseKey: `${block.name}:${person.id}`, databaseAction: 'set' }
            : {}),
        });
        entry.detail = block.op === 'read'
          ? `${person ? `${person.name} · ` : ''}${block.name} = ${result} (lu, rien de modifié)`
          : `${person ? `${person.name} · ` : ''}${block.name} : ${currentValue} ${block.op === 'sub' ? '−' : block.op === 'mul' ? '×' : block.op === 'set' ? '→' : '+'} ${delta} = ${result}`;
        break;
      }
      case 'condition': {
        const results = (block.rules || []).map((rule) => ({ ...rule, ...evaluateRule(rule, ctx, vars) }));
        const pass = block.mode === 'any' ? results.some((result) => result.pass) : results.every((result) => result.pass);
        entry.status = pass ? 'ok' : 'skipped';
        entry.branch = pass ? 'then' : 'else';
        entry.rules = results;
        entry.detail = results.length
          ? results.map((result) => `${result.left} ${OPERATORS[result.op]} ${result.right} → ${result.pass ? 'vrai' : 'faux'}`).join(' · ')
          : 'Aucune règle : branche « sinon »';
        next = pass ? block.thenId : block.elseId;
        break;
      }
      case 'wait': {
        outputs.push({ kind: 'wait', seconds: block.seconds });
        entry.detail = `${block.seconds} s`;
        break;
      }
      case 'timer': {
        const unitMs = block.unit === 'hours' ? 3600000 : block.unit === 'minutes' ? 60000 : 1000;
        const durationMs = Math.max(1000, block.duration * unitMs);
        const end = Date.now() + durationMs;
        vars.time = `<t:${Math.floor(end / 1000)}:R>`;
        vars.timestamp = `<t:${Math.floor(end / 1000)}:F>`;
        vars.duration = formatDuration(durationMs);
        outputs.push({
          kind: 'timer',
          action: 'countdown',
          channel: block.channel || '',
          text: interpolate(block.startText, ctx, vars) || `⏳ Fin ${vars.time}`,
          endText: interpolate(block.endText, ctx, vars) || '⏰ Temps écoulé !',
          durationMs,
          end,
          wait: block.wait,
          ephemeral: block.ephemeral,
          dm: block.dm,
          silent: block.silent,
        });
        entry.detail = `compte à rebours ${vars.duration}${block.wait ? ' · attend la fin' : ''}`;
        break;
      }
      case 'chrono': {
        const variable = block.variable || 'chrono_start';
        if (block.action === 'service') {
          outputs.push({
            kind: 'chrono',
            action: 'service',
            channel: block.channel || '',
            serviceText: interpolate(block.serviceText, ctx, vars),
            emptyServiceText: interpolate(block.emptyServiceText, ctx, vars),
            ephemeral: block.ephemeral,
            dm: block.dm,
            silent: block.silent,
          });
          entry.detail = 'chrono du service actuel';
        } else if (block.action === 'stop') {
          const started = Number(vars[variable] || 0);
          const elapsed = formatDuration(started ? Date.now() - started : 0);
          vars.elapsed = elapsed;
          const stopTemplate = String(block.stopText || '⏱️ Temps écoulé : {{elapsed}}')
            .replace(/{{\s*elapsed\s*}}/gi, '__ELAPSED__')
            .replace(/{{\s*duration\s*}}/gi, '__ELAPSED__');
          outputs.push({
            kind: 'chrono',
            action: 'stop',
            channel: block.channel || '',
            variable,
            text: interpolate(block.stopText, ctx, vars) || `⏱️ Temps écoulé : ${elapsed}`,
            stopText: interpolate(stopTemplate, ctx, vars),
            ephemeral: block.ephemeral,
            dm: block.dm,
            silent: block.silent,
          });
          entry.detail = `chronomètre arrêté · ${elapsed}`;
        } else {
          vars[variable] = String(Date.now());
          outputs.push({
            kind: 'chrono',
            action: 'start',
            channel: block.channel || '',
            variable,
            startText: interpolate(block.startText, ctx, vars) || '⏱️ Chronomètre démarré.',
            ephemeral: block.ephemeral,
            dm: block.dm,
            silent: block.silent,
          });
          entry.detail = `chronomètre démarré · ${variable}`;
        }
        break;
      }
      case 'serviceStart': {
        outputs.push({
          kind: 'serviceStart',
          channel: block.channel || '',
          blockId: block.id,
          text: interpolate(block.startText, ctx, vars),
          alreadyText: interpolate(block.alreadyText, ctx, vars),
          ephemeral: block.ephemeral,
          dm: block.dm,
          silent: block.silent,
        });
        entry.detail = 'service démarré';
        break;
      }
      case 'serviceStop': {
        outputs.push({
          kind: 'serviceStop',
          channel: block.channel || '',
          blockId: block.id,
          text: interpolate(block.stopText, ctx, vars),
          emptyText: interpolate(block.emptyText, ctx, vars),
          ephemeral: block.ephemeral,
          dm: block.dm,
          silent: block.silent,
        });
        entry.detail = 'service arrêté';
        break;
      }
      case 'servicePenalty': {
        outputs.push({
          kind: 'servicePenalty',
          channel: block.channel || '',
          blockId: block.id,
          title: interpolate(block.title, ctx, vars),
          penaltyText: interpolate(block.penaltyText, ctx, vars),
          next: block.next,
        });
        next = null;
        entry.detail = 'attend la durée de la pénalité';
        break;
      }
      case 'serviceLeaderboard': {
        outputs.push({
          kind: 'serviceLeaderboard',
          channel: block.channel || '',
          title: interpolate(block.title, ctx, vars),
          top: block.top,
          ephemeral: block.ephemeral,
          dm: block.dm,
        });
        entry.detail = `classement · top ${block.top}`;
        break;
      }
      case 'serviceOnline': {
        outputs.push({
          kind: 'serviceOnline',
          channel: block.channel || '',
          blockId: block.id,
          title: interpolate(block.title, ctx, vars),
          emptyText: interpolate(block.emptyText, ctx, vars),
          interval: block.interval,
          maxEntries: block.maxEntries,
        });
        entry.detail = `chrono en ligne · actualisation ${block.interval} s`;
        break;
      }
      case 'serviceConfig': {
        outputs.push({
          kind: 'serviceConfig',
          channel: block.channel || '',
          period: block.period,
          resetDay: block.resetDay,
          resetHour: block.resetHour,
          timezone: block.timezone,
          message: interpolate(block.message, ctx, vars),
          ephemeral: block.ephemeral,
          dm: block.dm,
          silent: block.silent,
        });
        entry.detail = `${block.period === 'month' ? 'mois' : 'semaine'} · reset ${block.resetDay} ${block.resetHour} h`;
        break;
      }
      case 'serviceRemove': {
        outputs.push({
          kind: 'serviceRemove',
          channel: block.channel || '',
          blockId: block.id,
          target: interpolate(block.target, ctx, vars),
          mode: block.mode,
          text: interpolate(block.text, ctx, vars),
          emptyText: interpolate(block.emptyText, ctx, vars),
          notFoundText: interpolate(block.notFoundText, ctx, vars),
          ephemeral: block.ephemeral,
          dm: block.dm,
          silent: block.silent,
        });
        entry.detail = block.mode === 'clear' ? 'retire la personne du service' : 'arrête le service de la personne';
        break;
      }
      case 'serviceReset': {
        outputs.push({
          kind: 'serviceReset',
          channel: block.channel || '',
          message: interpolate(block.message, ctx, vars),
          ephemeral: block.ephemeral,
          dm: block.dm,
          silent: block.silent,
        });
        entry.detail = 'compteurs du service réinitialisés';
        break;
      }
      case 'cooldown': {
        outputs.push({ kind: 'cooldown', seconds: block.seconds, scope: block.scope });
        entry.detail = `${block.seconds} s par ${block.scope === 'channel' ? 'salon' : 'membre'} · vérifié`;
        break;
      }
      case 'typing': {
        outputs.push({ kind: 'typing', seconds: block.seconds });
        entry.detail = `saisie pendant ${block.seconds} s`;
        break;
      }
      case 'webhook': {
        outputs.push({
          kind: 'webhook',
          method: block.method,
          url: block.url,
          body: interpolate(block.body, ctx, vars),
          status: 200,
          simulated: true,
        });
        entry.detail = `${block.method} ${block.url || '(url vide)'} → 200 (simulé)`;
        break;
      }
      case 'log': {
        const text = interpolate(block.text, ctx, vars);
        outputs.push({ kind: 'log', text });
        entry.detail = text;
        break;
      }
      case 'automationRun': {
        outputs.push({
          kind: 'automationRun',
          automationType: block.automationType || 'autoMod',
          notify: block.notify !== false,
        });
        entry.detail = `automatisation ${block.automationType || 'autoMod'}`;
        break;
      }
      case 'note': {
        entry.detail = block.text ? `${block.title} · ${block.text.slice(0, 80)}` : block.title;
        break;
      }
      case 'reply': {
        const text = interpolate(block.text, ctx, vars);
        outputs.push({
          kind: 'message',
          channel: block.channel || '',
          text,
          ephemeral: block.ephemeral,
          dm: block.dm,
          reply: true,
          ping: block.ping,
          deleteAfter: block.deleteAfter,
        });
        entry.detail = `réponse${block.ping ? ' avec mention' : ''} · ${text.slice(0, 80)}`;
        break;
      }
      case 'edit': {
        outputs.push({
          kind: 'edit',
          ref: block.messageRef,
          text: interpolate(block.text, ctx, vars),
          embed: block.embed,
          title: interpolate(block.title, ctx, vars),
          description: interpolate(block.description, ctx, vars),
          color: block.color,
        });
        entry.detail = `message « ${block.messageRef} » modifié`;
        break;
      }
      case 'thread': {
        outputs.push({ kind: 'thread', name: interpolate(block.name, ctx, vars), archive: block.archive, private: block.private });
        entry.detail = `fil « ${block.name} » · archivage ${block.archive} min`;
        break;
      }
      case 'forum': {
        outputs.push({
          kind: 'forum',
          channel: block.channel || '',
          title: interpolate(block.title, ctx, vars),
          content: interpolate(block.content, ctx, vars),
          tags: block.tags,
        });
        entry.detail = `post forum « ${block.title} »`;
        break;
      }
      case 'forumAction': {
        outputs.push({
          kind: 'forumAction',
          action: block.action,
          channel: block.channel || '',
          post: interpolate(block.post, ctx, vars),
          content: interpolate(block.content, ctx, vars),
          reason: interpolate(block.reason, ctx, vars),
        });
        entry.detail = `${block.action === 'close' ? 'fermeture' : 'message'} forum · ${block.post || 'post actuel'}`;
        break;
      }
      case 'forumDelete': {
        outputs.push({
          kind: 'forumDelete',
          channel: block.channel || '',
          post: interpolate(block.post, ctx, vars),
          message: interpolate(block.message, ctx, vars),
        });
        entry.detail = `suppression forum · ${block.post || 'post actuel'} · ${block.message || 'dernier message'}`;
        break;
      }
      case 'ai': {
        if (!aiBlockReplies(block, ctx, flow)) {
          entry.status = 'skipped';
          entry.detail = 'Message non adressé au bot — aucune réponse.';
          break;
        }
        const insult = looksInsulting(ctx.message);
        const insultRule = block.insultRule || 'ignore';
        if (insult && insultRule === 'ignore') {
          entry.status = 'skipped';
          entry.detail = 'Insulte ignorée — aucune réponse.';
          break;
        }
        let prompt = interpolate(block.prompt, ctx, vars);
        if (insult && insultRule === 'calm') {
          prompt = `${prompt}\n\n(Consigne : le message contient une insulte. Ne te défends pas, ne réponds pas sur ce ton. Réponds calmement en une phrase courte, ou invite poliment à rester respectueux.)`;
        }
        let text = '';
        try {
          text = await askAI({ model: block.model, prompt, maxTokens: block.maxTokens, provider: block.provider, history: aiHistory });
        } catch {
          text = localAIResponse(prompt);
        }
        if (!text) text = localAIResponse(prompt);
        aiHistory.push({ role: 'user', content: prompt });
        aiHistory.push({ role: 'assistant', content: text });
        vars[block.variable] = text;
        outputs.push({
          kind: 'ai',
          channel: block.channel || '',
          model: block.model,
          provider: block.provider,
          prompt,
          text,
          variable: block.variable,
          maxTokens: block.maxTokens,
          simulated: false,
        });
        entry.detail = `${block.provider || 'auto'} · ${block.model} · ${text.slice(0, 80)}`;
        break;
      }
      case 'image': {
        outputs.push({ kind: 'image', channel: block.channel || '', url: block.url, alt: interpolate(block.alt, ctx, vars) });
        entry.detail = block.url || 'image sans URL';
        break;
      }
      case 'music': {
        const url = interpolate(block.url, ctx, vars);
        outputs.push({
          kind: 'music',
          action: block.action,
          mode: block.mode,
          channel: block.channel || '',
          url,
          title: interpolate(block.title, ctx, vars),
          volume: block.volume,
          loop: block.loop,
        });
        entry.detail = block.action === 'stop' ? 'musique arrêtée' : `${block.mode === 'personal' ? 'privé' : 'vocal'} · ${url || 'aucune URL'}`;
        break;
      }
      case 'poll': {
        const options = block.options.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 10);
        outputs.push({ kind: 'poll', channel: block.channel || '', question: interpolate(block.question, ctx, vars), options, duration: block.duration, multiple: block.multiple, blockId: block.id });
        entry.detail = `sondage · ${options.length} option(s)`;
        break;
      }
      case 'signup': {
        const options = parseSignupOptions(block.options, 25).map((option) => interpolate(option, ctx, vars));
        const variants = parseSignupOptions(block.variants, 25).map((variant) => interpolate(variant, ctx, vars));
        if (!options.length || !variants.length) {
          entry.detail = 'inscription · options ou variantes manquantes (bloc ignoré)';
          break;
        }
        outputs.push({
          kind: 'signup',
          channel: block.channel || '',
          blockId: block.id,
          title: interpolate(block.title, ctx, vars),
          description: interpolate(block.description, ctx, vars),
          ping: interpolate(block.ping, ctx, vars),
          options,
          variants,
          info: interpolate(block.info, ctx, vars),
          compact: Boolean(block.compact),
          closeNext: block.closeNext || null,
          noteNext: block.noteNext || null,
          answerNext: block.answerNext || block.noteNext || null,
          postNext: block.postNext || null,
          forumChannel: block.forumChannel || '',
          forumTitle: block.forumTitle || '',
        });
        entry.detail = `inscription · ${options.length} option(s) · ${variants.length} variante(s)`;
        break;
      }
      case 'pages': {
        const pages = (block.pages || []).map((page) => ({
          id: page.id,
          title: interpolate(page.title, ctx, vars),
          description: interpolate(page.description, ctx, vars),
          image: interpolate(page.image, ctx, vars),
        }));
        if (!pages.length) {
          entry.detail = 'pages · aucune page (bloc ignoré)';
          break;
        }
        outputs.push({
          kind: 'pages',
          channel: block.channel || '',
          blockId: block.id,
          pages,
          color: block.color,
          footer: interpolate(block.footer, ctx, vars),
          showIndicator: block.showIndicator,
          prevLabel: interpolate(block.prevLabel, ctx, vars),
          nextLabel: interpolate(block.nextLabel, ctx, vars),
          useSelect: block.useSelect,
          selectPlaceholder: block.selectPlaceholder,
          timeout: block.timeout,
        });
        entry.detail = `pages · ${pages.length} page(s) · ${block.useSelect ? 'boutons + menu' : 'boutons'}`;
        break;
      }
      case 'hierarchy': {
        const pages = (Array.isArray(block.pages) && block.pages.length
          ? block.pages
          : (block.roles || []).map((role) => ({ title: '', roles: [role] })))
          .map((page) => ({ title: page.title || '', roles: page.roles || [] }))
          .filter((page) => page.roles.length);
        if (!pages.length) {
          entry.detail = 'hiérarchie · aucun rôle (bloc ignoré)';
          break;
        }
        outputs.push({
          kind: 'hierarchy',
          channel: block.channel || '',
          blockId: block.id,
          pages,
          roles: pages.flatMap((page) => page.roles).filter((role, index, all) => all.findIndex((entry) => entry.toLowerCase() === role.toLowerCase()) === index),
          title: interpolate(block.title, ctx, vars),
          color: block.color,
          footer: interpolate(block.footer, ctx, vars),
          showCount: block.showCount,
          allowRemove: block.allowRemove,
          refreshMinutes: block.refreshMinutes,
        });
        entry.detail = `hiérarchie · ${pages.length} page(s) · ${pages.reduce((sum, page) => sum + page.roles.length, 0)} rôle(s) · actualisation ${block.refreshMinutes} min`;
        break;
      }
      case 'select': {
        const active = activeSelectOptions(block);
        const total = block.options.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).length;
        if (!active.length) {
          entry.detail = 'menu · aucune option active (bloc ignoré)';
          break;
        }
        outputs.push({
          kind: 'select',
          channel: block.channel || '',
          placeholder: block.placeholder,
          options: active.map((option) => option.label),
          optionDescriptions: active.map((option) => option.description),
          optionEmojis: active.map((option) => option.emoji),
          optionTargets: active.map((option) => option.target),
          min: block.min,
          max: block.max,
          blockId: block.id,
          next: block.next,
        });
        next = null;
        entry.detail = `menu · ${active.length} option(s) active(s)${total > active.length ? ` · ${total - active.length} désactivée(s)` : ''} · en attente du choix`;
        break;
      }
      case 'modal': {
        const fields = normalizeModalFields(block.fields);
        outputs.push({
          kind: 'modal',
          channel: block.channel || '',
          title: block.title,
          fields: fields.map((field) => field.label),
          submitLabel: block.submitLabel,
          blockId: block.id,
          next: block.next,
        });
        next = null;
        entry.detail = `formulaire · ${fields.length} champ(s) · en attente de validation`;
        break;
      }
      case 'giveaway': {
        outputs.push({
          kind: 'giveaway',
          channel: block.channel || '',
          prize: interpolate(block.prize, ctx, vars),
          duration: block.duration,
          winners: block.winners,
          emoji: block.emoji,
        });
        entry.detail = `${block.winners} gagnant(s) · ${block.duration} h`;
        break;
      }
      case 'await': {
        outputs.push({
          kind: 'await',
          interaction: block.kind,
          timeout: block.timeout,
          blockId: block.id,
          next: block.next,
        });
        next = null;
        entry.detail = `${block.kind} · en attente pendant ${block.timeout} s`;
        break;
      }
      case 'accountCheck': {
        const reasons = [];
        const ageDays = ctx.user.createdTimestamp ? (Date.now() - ctx.user.createdTimestamp) / 86400000 : 0;
        if (block.blockBots && ctx.user.bot) reasons.push('compte bot');
        if (block.minAgeDays > 0 && ctx.user.createdTimestamp && ageDays < block.minAgeDays) {
          reasons.push(`compte trop récent (${Math.max(0, Math.floor(ageDays))} j)`);
        }
        if (block.requireAvatar && !ctx.user.hasAvatar) reasons.push('aucun avatar');
        const pass = reasons.length === 0;
        vars[block.variable] = pass ? 'oui' : 'non';
        vars.account_ok = pass ? 'oui' : 'non';
        vars.account_reasons = reasons.join(', ');
        const text = pass ? '' : interpolate(block.failMessage, ctx, vars);
        outputs.push({
          kind: 'accountCheck',
          pass,
          reasons,
          text,
          channel: block.channel || '',
          stop: !pass && block.failAction !== 'continue',
        });
        entry.status = pass ? 'ok' : 'skipped';
        entry.detail = pass ? 'compte valide' : reasons.join(' · ');
        if (!pass && block.failAction !== 'continue') next = null;
        break;
      }
      case 'moderation': {
        const target = interpolate(block.target, ctx, vars) || ctx.user.name;
        const reason = interpolate(block.reason, ctx, vars);
        const notifyMessage = interpolate(block.notifyMessage, ctx, vars);
        const evidence = interpolate(block.evidence, ctx, vars);
        outputs.push({
          kind: 'moderation',
          action: block.action,
          target,
          duration: block.duration,
          durationUnit: block.durationUnit,
          reason,
          deleteDays: block.deleteDays,
          deleteMessages: block.deleteMessages,
          amount: block.amount,
          seconds: block.seconds,
          role: interpolate(block.role, ctx, vars),
          channel: block.channel || '',
          nickname: interpolate(block.nickname, ctx, vars),
          notify: block.notify,
          notifyMessage,
          logChannel: block.logChannel,
          evidence,
        });
        entry.detail = `${block.action} · ${target}${reason ? ` · ${reason}` : ''}`;
        break;
      }
      case 'timeout': {
        outputs.push({ kind: 'timeout', user: ctx.user.name, duration: block.duration, reason: interpolate(block.reason, ctx, vars) });
        entry.detail = `${ctx.user.name} exclu ${block.duration} min`;
        break;
      }
      case 'kick': {
        outputs.push({ kind: 'kick', user: ctx.user.name, reason: interpolate(block.reason, ctx, vars) });
        entry.detail = `${ctx.user.name} expulsé`;
        break;
      }
      case 'ban': {
        outputs.push({ kind: 'ban', user: ctx.user.name, reason: interpolate(block.reason, ctx, vars), deleteDays: block.deleteDays });
        entry.detail = `${ctx.user.name} banni`;
        break;
      }
      case 'nickname': {
        const nickname = interpolate(block.nickname, ctx, vars);
        outputs.push({ kind: 'nickname', user: ctx.user.name, nickname });
        entry.detail = `pseudo → ${nickname}`;
        break;
      }
      case 'move': {
        const channel = interpolate(block.channel, ctx, vars);
        const member = interpolate(block.member, ctx, vars);
        outputs.push({ kind: 'move', user: member || ctx.user.name, channel, member });
        entry.detail = `${member || ctx.user.name} déplacé vers ${channel}`;
        break;
      }
      case 'invite': {
        const action = block.action === 'view' ? 'view' : 'create';
        outputs.push({
          kind: 'invite',
          action,
          channel: block.channel,
          invite: interpolate(block.invite, ctx, vars),
          maxUses: block.maxUses,
          maxAge: block.maxAge,
          temporary: block.temporary,
          delivery: block.delivery,
          message: interpolate(block.message, ctx, vars),
          variable: block.variable,
        });
        entry.detail = action === 'view'
          ? `voir le lien ${block.invite || '—'} · ${block.delivery === 'dm' ? 'message privé' : block.delivery === 'none' ? 'sans envoi' : 'dans le salon'}`
          : `invitation ${block.channel} · ${block.maxAge} h · ${block.delivery === 'dm' ? 'message privé' : block.delivery === 'none' ? 'sans envoi' : 'dans le salon'}`;
        break;
      }
      case 'ticket': {
        const buttons = (block.buttons || []).map((button) => ({
          ...button,
          label: interpolate(button.label, ctx, vars),
          value: interpolate(button.value, ctx, vars),
          target: interpolate(button.target, ctx, vars),
        }));
        outputs.push({
          kind: 'ticket',
          action: block.action,
          category: block.category,
          reason: interpolate(block.reason, ctx, vars),
          staffRole: block.staffRole,
          staffRoles: block.staffRoles,
          deniedRoles: block.deniedRoles,
          logChannel: block.logChannel,
          welcomeMessage: interpolate(block.welcomeMessage, ctx, vars),
          maxOpen: block.maxOpen,
          namePrefix: block.namePrefix,
          topicTemplate: interpolate(block.topicTemplate, ctx, vars),
          closeMode: block.closeMode,
          closeDelay: block.closeDelay,
          archiveCategory: block.archiveCategory,
          transcript: block.transcript,
          pingStaff: block.pingStaff,
          claimButton: block.claimButton,
          closeButton: block.closeButton,
          buttons,
          flowId: flow.id,
          blockId: block.id,
        });
        entry.detail = `ticket ${block.action}${block.category ? ` · ${block.category}` : ''}${buttons.length ? ` · ${buttons.length} bouton(s)` : ''}`;
        break;
      }
      case 'level': {
        const current = Number(String(vars[block.variable] ?? '0').replace(',', '.')) || 0;
        const result = current + block.amount;
        vars[block.variable] = String(result);
        outputs.push({ kind: 'var', name: block.variable, value: String(result) });
        entry.detail = `${block.variable} : ${current} ${block.amount >= 0 ? '+' : '−'} ${Math.abs(block.amount)} = ${result}`;
        break;
      }
      case 'randomNumber': {
        const history = block.historyVariable ? String(vars[block.historyVariable] || '') : '';
        const results = drawRandomValues(block, { history });
        if (!results.length) {
          entry.detail = 'aucune valeur à tirer (liste vide)';
          break;
        }
        const value = results.join(', ');
        vars[block.variable] = value.slice(0, 300);
        outputs.push({ kind: 'var', name: block.variable, value: value.slice(0, 300) });
        if (block.historyVariable) {
          const previous = history ? history.split(' · ').filter(Boolean) : [];
          vars[block.historyVariable] = [...previous, ...results].slice(-50).join(' · ').slice(-900);
        }
        if (block.announce) {
          const template = block.announceText || '🎲 {variable} : **{values}**';
          const text = template
            .split('{value}').join(results[0] ?? '')
            .split('{values}').join(value)
            .split('{count}').join(String(results.length))
            .split('{variable}').join(block.variable)
            .split('{history}').join(vars[block.historyVariable] || value);
          outputs.push({
            kind: 'message',
            channel: block.channel || '',
            text: interpolate(text, ctx, vars).slice(0, 1900),
          });
        }
        entry.detail = `${block.variable} = ${value.slice(0, 120)} (${RANDOM_MODE_LABELS[block.mode]})`;
        break;
      }
      case 'event': {
        const title = interpolate(block.title, ctx, vars);
        if (block.variant === 'tirage') {
          outputs.push({
            kind: 'giveaway',
            channel: block.channel || '',
            prize: title,
            duration: block.duration,
            winners: block.winners,
            emoji: block.emoji,
            blockId: block.id,
          });
          entry.detail = `tirage · ${title} · ${block.duration} h`;
          break;
        }
        const start = parseEventDate(interpolate(block.date, ctx, vars));
        outputs.push({
          kind: 'event',
          variant: block.variant,
          channel: block.channel || '',
          title,
          description: interpolate(block.description, ctx, vars),
          image: block.image,
          color: block.color,
          footer: block.footer,
          pingRole: block.pingRole,
          timestamp: start ? Math.floor(start.getTime() / 1000) : 0,
          remindMinutes: block.remindMinutes,
          blockId: block.id,
        });
        entry.detail = `${block.variant} · ${title}${start ? ` · ${start.toISOString().slice(0, 16).replace('T', ' ')}` : ''}`;
        break;
      }
      case 'string': {
        const source = interpolate(block.source, ctx, vars);
        let value = source;
        if (block.operation === 'upper') value = source.toUpperCase();
        else if (block.operation === 'lower') value = source.toLowerCase();
        else if (block.operation === 'trim') value = source.trim();
        else if (block.operation === 'reverse') value = [...source].reverse().join('');
        else if (block.operation === 'length') value = String(source.length);
        else if (block.operation === 'replace') value = source.split(block.search).join(block.replace);
        vars[block.variable] = value;
        outputs.push({ kind: 'var', name: block.variable, value });
        entry.detail = `${block.operation} · ${value.slice(0, 80)}`;
        break;
      }
      case 'json': {
        try {
          const parsed = JSON.parse(interpolate(block.source, ctx, vars));
          const value = block.path.split('.').filter(Boolean).reduce((acc, key) => (acc == null ? acc : acc[key]), parsed);
          const result = typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
          vars[block.variable] = result;
          outputs.push({ kind: 'var', name: block.variable, value: result });
          entry.detail = `${block.path} = ${result.slice(0, 80)}`;
        } catch {
          entry.status = 'error';
          entry.detail = 'JSON invalide ou chemin introuvable';
        }
        break;
      }
      case 'date': {
        const now = new Date();
        const pad = (value) => String(value).padStart(2, '0');
        const value = block.format
          .replace(/yyyy/g, String(now.getFullYear()))
          .replace(/MM/g, pad(now.getMonth() + 1))
          .replace(/dd/g, pad(now.getDate()))
          .replace(/HH/g, pad(now.getHours()))
          .replace(/mm/g, pad(now.getMinutes()))
          .replace(/ss/g, pad(now.getSeconds()));
        vars[block.variable] = value;
        outputs.push({ kind: 'var', name: block.variable, value });
        entry.detail = `${block.variable} = ${value}`;
        break;
      }
      case 'stop': {
        outputs.push({ kind: 'stop', reason: interpolate(block.reason, ctx, vars) });
        entry.detail = interpolate(block.reason, ctx, vars) || 'Flux arrêté';
        next = null;
        break;
      }
      case 'database': {
        const dbKey = String(interpolate(block.key, ctx, vars)).replace(/[{}]/g, '').slice(0, 80) || 'cle';
        const key = `db:${dbKey}`;
        if (block.action === 'get') {
          const value = vars[key] ?? '';
          vars[block.variable] = value;
          outputs.push({ kind: 'var', name: block.variable, value, databaseKey: dbKey, databaseAction: 'get' });
          entry.detail = `lecture ${dbKey} = ${value}`;
        } else if (block.action === 'delete') {
          delete vars[key];
          vars[block.variable] = '';
          outputs.push({ kind: 'var', name: block.variable, value: '', databaseKey: dbKey, databaseAction: 'delete' });
          entry.detail = `effacement ${dbKey}`;
        } else {
          const value = interpolate(block.value, ctx, vars);
          vars[key] = value;
          vars[block.variable] = value;
          outputs.push({ kind: 'var', name: block.variable, value, databaseKey: dbKey, databaseAction: 'set' });
          entry.detail = `écriture ${dbKey} = ${value}`;
        }
        break;
      }
      case 'leaderboard': {
        const prefix = `db:${block.key}`;
        const rows = [];
        for (const [key, value] of Object.entries(vars)) {
          if (!key.startsWith(prefix)) continue;
          const id = key.slice(prefix.length);
          const text = String(value ?? '').trim();
          if (!id || !text) continue;
          rows.push({ id, value: text });
        }
        if (block.variant === 'number') {
          rows.sort((a, b) => {
            const av = Number(a.value.replace(',', '.'));
            const bv = Number(b.value.replace(',', '.'));
            const an = Number.isFinite(av) ? av : Number.NEGATIVE_INFINITY;
            const bn = Number.isFinite(bv) ? bv : Number.NEGATIVE_INFINITY;
            return bn - an || a.id.localeCompare(b.id);
          });
        } else {
          rows.sort((a, b) => a.value.localeCompare(b.value, 'fr', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
        }
        const top = rows.slice(0, block.limit).map((row, index) => ({ rank: index + 1, id: row.id, value: row.value }));
        outputs.push({
          kind: 'leaderboard',
          variant: block.variant,
          channel: block.channel || '',
          title: interpolate(block.title, ctx, vars),
          color: block.color,
          entries: top,
          total: rows.length,
          emptyText: block.emptyText,
          blockId: block.id,
        });
        entry.detail = `classement ${block.key}* · ${top.length}/${rows.length}`;
        break;
      }
      case 'captcha': {
        outputs.push({
          kind: 'captcha',
          user: ctx.user.name,
          mode: block.kind,
          timeout: block.timeout,
          role: interpolate(block.role, ctx, vars),
          blockId: block.id,
          next: block.next,
        });
        next = null;
        entry.detail = `vérification ${block.kind} · en attente pendant ${block.timeout} s`;
        break;
      }
      default:
        entry.status = 'error';
        entry.detail = 'Type de bloc inconnu';
    }

    trace.push(entry);
    if (entry.status === 'error') break;
    if (waitsForClick(block)) {
      entry.detail = `${entry.detail ? `${entry.detail} · ` : ''}⏸️ en attente d’un clic`;
      break;
    }
    current = next || null;
  }

  return { trace, outputs, variables: vars, steps, durationMs: Date.now() - started };
}

export function ensureBotFlows(bot) {
  if (!Array.isArray(bot.flows)) bot.flows = [];
  return bot.flows;
}
