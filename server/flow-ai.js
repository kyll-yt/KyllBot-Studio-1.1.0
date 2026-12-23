import { chatComplete } from './ai.js';
import { capabilitiesPrompt } from './capabilities.js';

const MAX_PROMPT = 600;
const MAX_HISTORY = 8;

const FLOW_BLOCK_TYPES = [
  'message', 'embed', 'dm', 'button', 'react', 'random', 'checklist', 'role', 'channel', 'pin',
  'delete', 'setvar', 'counter', 'condition', 'wait', 'timer', 'chrono', 'serviceStart',
  'serviceStop', 'servicePenalty', 'serviceLeaderboard', 'serviceOnline', 'serviceConfig',
  'serviceReset', 'serviceRemove', 'cooldown', 'typing', 'webhook', 'log', 'note', 'reply',
  'edit', 'thread', 'forum', 'forumAction', 'forumDelete', 'ai', 'image', 'music', 'poll',
  'signup', 'select', 'pages', 'hierarchy', 'modal', 'giveaway', 'event', 'await',
  'accountCheck', 'automationRun', 'moderation', 'timeout', 'kick', 'ban', 'nickname', 'move',
  'invite', 'ticket', 'level', 'randomNumber', 'string', 'json', 'date', 'stop', 'database',
  'leaderboard', 'captcha',
];

const FLOW_TRIGGER_TYPES = [
  'slash', 'keyword', 'join', 'leave', 'reaction', 'button', 'schedule', 'dm', 'botJoin',
  'booster', 'automation', 'ping', 'mention',
];

const STEP_KEYS = [
  'text', 'channel', 'title', 'description', 'color', 'footer', 'author', 'image', 'thumbnail',
  'role', 'roles', 'action', 'minutes', 'seconds', 'emoji', 'question', 'options', 'prize',
  'duration', 'message', 'value', 'name', 'operator', 'amount', 'url', 'label', 'silent',
  'ephemeral', 'dm', 'limit', 'style', 'target', 'buttons',
  'replyWhen', 'keywords', 'insultRule',
];

export const AUTOMATION_TYPES = [
  'welcome', 'autorole', 'levels', 'ticketPanel', 'moderation', 'antiSpam', 'autoMod',
  'antiRaid', 'botGuard', 'repair', 'logs', 'reminders', 'autoResponder', 'joinDm', 'tempVoice',
  'reactionRoles',
];

export const AUTOMATION_LABELS = {
  welcome: 'Message d’accueil',
  autorole: 'Rôle automatique',
  levels: 'Niveaux et XP',
  ticketPanel: 'Panneau de tickets',
  moderation: 'Modération automatique',
  antiSpam: 'Anti-spam',
  autoMod: 'Auto-modération',
  antiRaid: 'Anti-raid',
  botGuard: 'Bouclier anti-bots',
  repair: 'Réparation salons / rôles',
  logs: 'Journaux de modération',
  reminders: 'Rappels de formation',
  autoResponder: 'Réponses automatiques',
  joinDm: 'Message privé de bienvenue',
  tempVoice: 'Salons vocaux temporaires',
  reactionRoles: 'Rôles par boutons',
};

export const AUTOMATION_KEYS = {
  welcome: ['channel', 'category', 'message', 'avatar'],
  autorole: ['roles', 'category'],
  levels: ['channel', 'xpPerMessage', 'announce', 'cooldownSeconds'],
  ticketPanel: ['channel', 'category', 'staffRoles', 'logChannel', 'panelTitle', 'panelMessage', 'buttonLabel', 'maxOpen'],
  moderation: ['channel', 'category', 'antiSpam'],
  antiSpam: ['channel', 'threshold'],
  autoMod: ['channel', 'category', 'blockLinks', 'blockInvites', 'blockNitro', 'blockBadWords', 'badWords', 'blockCaps', 'blockMentions', 'maxMentions', 'blockRepeat', 'blockZalgo', 'blockEmojiSpam', 'action', 'timeoutMinutes', 'warnMessage', 'exemptRoles', 'logChannel'],
  antiRaid: ['joinThreshold', 'joinWindow', 'minAccountAgeDays', 'action', 'lockdown', 'logChannel'],
  botGuard: ['minAccountAgeDays', 'requireAvatar', 'suspiciousNames', 'blockBotAccounts', 'scoreThreshold', 'action', 'timeoutMinutes', 'quarantineRole', 'logChannel', 'scanMessages'],
  repair: ['channelDeleteThreshold', 'roleDeleteThreshold', 'windowSeconds', 'restoreMessages', 'repairChannels', 'repairRoles', 'logChannel'],
  logs: ['channel'],
  reminders: ['channel', 'cron', 'message'],
  autoResponder: ['channel', 'triggers', 'cooldownSeconds'],
  joinDm: ['message', 'avatar'],
  tempVoice: ['hubChannel', 'nameTemplate', 'userLimit', 'deleteWhenEmpty'],
  reactionRoles: ['channel', 'title', 'message', 'roles', 'maxRoles'],
};

function clean(value, max = MAX_PROMPT) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function parseJSON(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  const text = String(raw).trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function askModel({ system, prompt, ai, maxTokens = 900 }) {
  if (String(process.env.AI_BUILDER || 'auto').toLowerCase() === 'local') return null;
  const raw = await chatComplete({
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt },
    ],
    maxTokens,
    temperature: 0.4,
    json: true,
    model: ai?.model || '',
    provider: ai?.provider || '',
    apiKey: ai?.key || '',
    timeoutMs: 30000,
  }).catch(() => null);
  return parseJSON(raw);
}

function historyPrompt(history = []) {
  return (Array.isArray(history) ? history : [])
    .slice(-MAX_HISTORY)
    .map((entry) => `${entry?.role === 'assistant' ? 'Assistant' : 'Membre'} : ${clean(entry?.text, 400)}`)
    .filter((line) => line.length > 12)
    .join('\n');
}

function conversationText(history = [], prompt = '') {
  const parts = (Array.isArray(history) ? history : [])
    .filter((entry) => entry?.role !== 'assistant')
    .slice(-MAX_HISTORY)
    .map((entry) => clean(entry?.text, 400));
  parts.push(clean(prompt));
  return parts.filter(Boolean).join(' · ');
}

function slugCommand(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function channelFrom(text) {
  const match = String(text || '').match(/#([\p{L}0-9_-]{2,40})/u);
  return match ? `#${match[1]}` : '';
}

function pickQuoted(text) {
  const match = String(text || '').match(/«\s*([^»]{2,160})\s*»|"\s*([^"]{2,160})\s*"|“\s*([^”]{2,160})\s*”/);
  if (!match) return '';
  return (match[1] || match[2] || match[3] || '').trim();
}

const ROLE_STOP = /\s(?:puis|ensuite|et|pour|sur|quand|si|avec|dans|qui|que|afin|avant|apr[èe]s|aux|au|à|automatiquement|auto|r[ée]pond\p{L}*|dis|dit|envoie|alors|sinon|[ée]cris|affiche|poste)(?=\s|$|[.,!?;:])/iu;

function roleFrom(text) {
  const match = String(text || '').match(/(?:r[ôo]le|grade)\s+(?:de\s+|du\s+|des\s+|d['’])?([\p{L}0-9 _-]{2,40})/iu);
  if (!match) return '';
  const raw = match[1].split(/[,.;!?]/)[0];
  const stop = raw.search(ROLE_STOP);
  return (stop > 0 ? raw.slice(0, stop) : raw).trim().slice(0, 30);
}

const REPLY_STOP = /\s(?:quand|si|lorsque|dans|pour|avec|et|puis|mais|sur|au|aux|à|qui|que|car|donc|tout|tous|toute|toutes|le|la|les|un|une|des|du|de)(?=\s|$|[.,!?;:])/i;

// Le texte que le bot doit dire, tel que demandé (« réponds salut », « dis « Bienvenue ! » »).
function replyTextFrom(text) {
  const quoted = pickQuoted(text);
  if (quoted) return quoted.slice(0, 200);
  const match = String(text || '').match(/\b(?:r[ée]pond(?:s|re|ent)?|dis|dit|[ée]cris|envoie|poste|affiche)\s+(?:avec\s+|par\s+|juste\s+|le\s+message\s+|un\s+message\s+)?(.{2,120})/i);
  if (!match) return '';
  const raw = match[1].replace(/\s+#[\p{L}0-9_-]+/gu, '').trim().replace(/^[«"“']/, '');
  if (!raw || /^#|^(dans|sur|au|aux|pour|avec|le|la|les|un|une|des|du|de|en|vers)\b/i.test(raw)) return '';
  const stop = raw.search(REPLY_STOP);
  return (stop > 0 ? raw.slice(0, stop) : raw).replace(/[.!?,;:]+$/, '').trim().slice(0, 200);
}

/* ------------------------------------------------------------------ */
/* flux : plan d'actions                                               */
/* ------------------------------------------------------------------ */

const FLOW_SYSTEM = `Tu es l'assistant de l'éditeur de flux de KyllBot Studio (bots Discord, public adolescent francophone).
Tu discutes en français, simplement, et tu prépares un flux prêt à appliquer.

Réponds UNIQUEMENT en JSON :
{
  "reply": "une ou deux phrases courtes, sans jargon",
  "questions": ["question précise si une info manque (0 à 3)"],
  "plan": {
    "name": "Nom court du flux",
    "trigger": { "type": "slash|keyword|mention|join|leave|reaction|button|schedule|dm|booster|botJoin|automation|ping", "command": "nom", "keyword": "mot", "emoji": "✅", "cron": "tous les jours 18:00", "pingTarget": "role|all|everyone|here", "role": "Membre" },
    "steps": [ { "block": "message", "text": "…", "channel": "#général" } ]
  }
}

Règles :
- Si l'utilisateur n'a pas dit QUAND le flux doit se lancer, pose la question et laisse "plan": null.
- Si l'utilisateur n'a pas dit CE QUE le bot doit faire, pose la question et laisse "plan": null.
- "steps" est une suite linéaire de 1 à 12 blocs, du premier au dernier.
- Blocs autorisés : ${FLOW_BLOCK_TYPES.join(', ')}.
- Champs utiles : text, channel, title, description, color, role, roles, action, minutes, seconds, emoji, question, options, prize, duration, message, buttons, url, amount, then, else.
- Boutons : "buttons": [{"label": "Voir les règles", "value": "regles"}] (5 maximum).
- Condition : "block": "condition" avec "target" (rôle à tester) ; "then" et "else" sont les numéros (à partir de 0) des blocs à exécuter selon le résultat.
- Bloc "ai" (Réponse IA) : "text" contient la consigne ou {{message}}. Champs facultatifs : "replyWhen" (auto|mention|keyword|always), "keywords" (mots-clés séparés par des virgules) et "insultRule" (ignore|calm|answer).
- Si le membre veut que le bot réponde seulement quand on le mentionne ou lui parle, mets "replyWhen": "mention". S'il dit de ne pas répondre aux insultes, laisse "insultRule": "ignore" (c'est le défaut).
- Variables utilisables : {{user.mention}}, {{user.name}}, {{user.roles}}, {{user.avatar}} (photo de profil), {{server.name}}, {{message}}, {{ping}}.
- Photo du membre : mets {{user.avatar}} dans "thumbnail" ou "image" d'un bloc embed. Pour une grande photo, utilise "image".
- Ne mets jamais de HTML ni de balisage Markdown complexe.
- Respecte les mots exacts du membre : s'il dit « réponds salut » ou cite un texte entre guillemets, recopie ce texte dans "text" ; ne le remplace jamais par une phrase générique.
- Recopie le salon cité (#salon) dans "channel" de chaque bloc qui envoie un message.
- Un bloc par action demandée, dans l'ordre de la phrase. N'ajoute aucun bloc que le membre n'a pas demandé.
- Si le membre demande plusieurs messages, ou « en déroulé », mets plusieurs blocs "message" à la suite, un par texte, dans l'ordre.
- Si la demande est riche (message, rôle, MP, boutons, condition, attente, journal…), construis le flux complet avec tous les blocs nécessaires plutôt qu'un seul message.
- Déclencheur "ping" : c'est /ping avec les options role (un rôle) et tous (tous les rôles). Renseigne "command", "pingTarget" (role, all, everyone ou here) et "role". Le ou les messages à envoyer doivent contenir {{ping}} pour placer la mention.
- Le "reply" dit ce qui a été préparé, avec le texte et le salon réellement utilisés. Mets en **gras** l'information la plus importante (le texte exact, le salon, la commande) et, s'il manque quelque chose, pose la question dans le "reply" en mettant en **gras** ce que tu attends.`;

function sanitizeTrigger(raw, fallbackText) {
  const type = FLOW_TRIGGER_TYPES.includes(raw?.type) ? raw.type : '';
  if (!type) return null;
  const trigger = { type };
  if (type === 'slash' || type === 'ping') {
    trigger.command = slugCommand(raw.command || '') || slugCommand(fallbackText.split(' ')[0]) || (type === 'ping' ? 'ping' : 'commande');
  }
  if (type === 'ping') {
    trigger.pingTarget = ['role', 'all', 'everyone', 'here'].includes(raw.pingTarget) ? raw.pingTarget : 'role';
    if (trigger.pingTarget === 'role') trigger.role = clean(raw.role, 40) || 'Membre';
  }
  if (type === 'keyword') trigger.keyword = clean(raw.keyword, 40) || 'bonjour';
  if (type === 'reaction') trigger.emoji = clean(raw.emoji, 8) || '✅';
  if (type === 'schedule') trigger.cron = clean(raw.cron, 40) || 'tous les jours 18:00';
  if (type === 'automation') trigger.automationType = clean(raw.automationType, 30) || '';
  if (raw.channel) trigger.channel = channelFrom(raw.channel) || clean(raw.channel, 40);
  return trigger;
}

function sanitizeSteps(raw) {
  if (!Array.isArray(raw)) return [];
  const steps = [];
  for (const entry of raw.slice(0, 12)) {
    const block = clean(entry?.block || entry?.type, 30);
    if (!FLOW_BLOCK_TYPES.includes(block)) continue;
    const step = { block };
    for (const key of STEP_KEYS) {
      const value = entry?.[key];
      if (value === undefined || value === null || value === '') continue;
      if (key === 'buttons' && Array.isArray(value)) {
        step.buttons = value
          .slice(0, 5)
          .map((button) => ({ label: clean(button?.label || button?.text, 60), value: clean(button?.value, 60) }))
          .filter((button) => button.label);
        continue;
      }
      if (key === 'options' && Array.isArray(value)) {
        step.options = value.map((option) => clean(option, 60)).filter(Boolean).slice(0, 10);
        continue;
      }
      if (key === 'roles' && Array.isArray(value)) {
        step.roles = value.map((role) => clean(role, 30)).filter(Boolean).slice(0, 5);
        continue;
      }
      step[key] = typeof value === 'number' ? value : clean(value, 300);
    }
    // Branches d'un bloc Condition : index des blocs « vrai » et « faux ».
    for (const key of ['then', 'else']) {
      const index = Number(entry?.[key]);
      if (Number.isInteger(index) && index >= 0 && index < 12) step[key] = index;
    }
    steps.push(step);
  }
  return steps;
}

function sanitizeFlowPlan(raw, request) {
  if (!raw || typeof raw !== 'object') return null;
  const trigger = sanitizeTrigger(raw.trigger, request);
  if (!trigger) return null;
  const steps = applyAIHints(sanitizeSteps(raw.steps), request);
  if (!steps.length) return null;
  return {
    name: clean(raw.name, 60) || 'Flux assisté',
    trigger,
    steps,
  };
}

// « réponds seulement quand on me mentionne », « ne réponds pas aux insultes »
// ne sont pas toujours renvoyés par le modèle : on les relit dans la demande.
function applyAIHints(steps, request) {
  const lower = String(request || '').toLowerCase();
  const wantsMention = /(?:seulement|uniquement)?\s*(?:quand|si)\s+(?:on|quelqu'un)\s+(?:me )?(?:mentionne|mention|parle|ping)|que (?:quand|lorsqu)'?on me (?:mentionne|parle)|quand on me mentionne/.test(lower);
  const ignoreInsults = /(?:ne )?(?:pas )?r[ée]pond(?:s|re)?\s*(?:pas )?aux insults?|ignore[rs]?\s*(?:les )?insult|sans (?:se )?d[ée]fend/.test(lower);
  const calmInsults = /r[ée]pond(?:s|re)? calmement|reste calme/.test(lower);
  return steps.map((step) => {
    if (step.block !== 'ai') return step;
    const next = { ...step };
    if (wantsMention) next.replyWhen = 'mention';
    if (ignoreInsults) next.insultRule = 'ignore';
    else if (calmInsults) next.insultRule = 'calm';
    return next;
  });
}

function allQuoted(text) {
  const matches = String(text || '').match(/«\s*[^»]{1,160}\s*»|"\s*[^"]{1,160}\s*"|“\s*[^”]{1,160}\s*”/g) || [];
  return matches
    .map((raw) => raw.replace(/^[«"“]\s*/, '').replace(/\s*[»"”]$/, '').trim())
    .filter(Boolean);
}

function localPingTrigger(text) {
  const lower = text.toLowerCase();
  if (!/\bping\b|@everyone|@here|tous les r[ôo]les/.test(lower)) return null;
  const command = slugCommand((lower.match(/\/([a-z0-9_-]{2,32})/) || [])[1] || 'ping');
  if (/@here|\bici seulement\b/.test(lower)) return { type: 'ping', command, pingTarget: 'here' };
  if (/@everyone|tout le monde|tous les membres/.test(lower)) return { type: 'ping', command, pingTarget: 'everyone' };
  if (/tous les r[ôo]les/.test(lower)) return { type: 'ping', command, pingTarget: 'all' };
  const role = roleFrom(text);
  return { type: 'ping', command, pingTarget: role ? 'role' : 'all', ...(role ? { role } : {}) };
}

function localTrigger(text) {
  const lower = text.toLowerCase();
  // « quand on me mentionne » : le bot répond seulement si on s'adresse à lui.
  if (!/\/ping\b/.test(lower) && /mentionn|on me parle|on m['’]appelle|quand on me ping|on s['’]adresse à moi/.test(lower)) {
    return { type: 'mention' };
  }
  const ping = localPingTrigger(text);
  if (ping) return ping;
  const slash = text.match(/\/([a-z0-9_-]{2,32})/i);
  if (slash) return { type: 'slash', command: slugCommand(slash[1]) };
  const command = lower.match(/commande\s+([a-z0-9_-]{2,32})/);
  if (command) return { type: 'slash', command: slugCommand(command[1]) };
  if (/arriv|bienvenue|accueil|nouveau membre|inscription/.test(lower)) return { type: 'join' };
  if (/d[ée]part|quitte le serveur/.test(lower)) return { type: 'leave' };
  if (/boost/.test(lower)) return { type: 'booster' };
  if (/r[ée]agi|r[ée]agis|r[ée]action|r[ée]agir|emoji/.test(lower)) {
    const emoji = (String(text).match(/\p{Extended_Pictographic}/u) || [])[0] || '✅';
    return { type: 'reaction', emoji };
  }
  if (/bouton/.test(lower)) return { type: 'button' };
  if (/tous les jours|chaque (jour|semaine|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|planifi|\d{1,2}h\d{0,2}/.test(lower)) {
    const time = lower.match(/(\d{1,2})h(\d{0,2})/);
    const hour = time ? `${time[1].padStart(2, '0')}:${(time[2] || '00').padStart(2, '0')}` : '18:00';
    return { type: 'schedule', cron: `tous les jours ${hour}` };
  }
  if (/mot[- ]?cl[ée]|quand.*(écrit|dit|tape un message)|message contient/.test(lower)) {
    const keyword = lower.match(/(?:mot[- ]?cl[ée]|contient|dit)\s*[:«"']?\s*([\p{L}0-9_-]{2,20})/u);
    const quotedKeyword = pickQuoted(text);
    const channel = channelFrom(text);
    return {
      type: 'keyword',
      keyword: keyword ? keyword[1] : quotedKeyword ? quotedKeyword.toLowerCase().slice(0, 40) : 'bonjour',
      ...(channel ? { channel } : {}),
    };
  }
  if (/\bmp\b|message priv[ée]/.test(lower)) return { type: 'dm' };
  return null;
}

// « … avec un bouton « Voir » » : tout ce qui suit « bouton » est un libellé.
// « clique sur le bouton support » décrit un déclencheur, pas une demande de boutons.
const BUTTON_ASK = /\b(?:avec\s+(?:un|des|deux|trois|\d+)?\s*(?:boutons?|menu)|ajoute\s+(?:un|des)\s+boutons?|(?:boutons?|menu)\s*[:«"“])/i;

function splitButtons(text) {
  const raw = String(text || '');
  const match = raw.match(BUTTON_ASK);
  if (!match) return null;
  return { before: raw.slice(0, match.index), after: raw.slice(match.index) };
}

// « si le membre a le rôle VIP, réponds X sinon Y » → condition + deux messages.
function localBranch(text, channel) {
  const parts = String(text || '').split(/\bsinon\b/i);
  if (parts.length !== 2) return null;
  const [before, after] = parts;
  const role = roleFrom(before);
  if (!role) return null;
  const thenText = pickQuoted(before) || replyTextFrom(before);
  const elseText = pickQuoted(after) || replyTextFrom(after);
  if (!thenText || !elseText) return null;
  const condition = { block: 'condition', value: '{{user.roles}}', operator: 'contains', target: role, then: 1, else: 2 };
  return [
    condition,
    { block: 'message', text: thenText.slice(0, 200), channel },
    { block: 'message', text: elseText.slice(0, 200), channel },
  ];
}

function embedTitleFrom(text, trigger) {
  const lower = String(text || '').toLowerCase();
  if (/r[èe]gles|r[èe]glement/.test(lower)) return 'Règlement';
  if (/bienvenue|accueil/.test(lower)) return 'Bienvenue';
  if (/concours|giveaway|tirage/.test(lower)) return 'Concours';
  if (/sondage|vote/.test(lower)) return 'Sondage';
  if (/annonce/.test(lower)) return 'Annonce';
  if (trigger?.type === 'slash' && trigger.command) return `/${trigger.command}`;
  return 'Annonce';
}

function localSteps(text, trigger) {
  const lower = text.toLowerCase();
  const channel = channelFrom(text);
  const role = roleFrom(text);
  const keyword = String(trigger?.keyword || '').trim().toLowerCase();
  const branch = localBranch(text, channel);
  const buttonPart = splitButtons(text);
  const buttonLabels = buttonPart ? allQuoted(buttonPart.after).slice(0, 5) : [];
  const quoted = allQuoted(buttonPart ? buttonPart.before : text).filter(
    (quote) => !(keyword && quote.trim().toLowerCase() === keyword),
  );
  const requested = buttonLabels.length && quoted.length <= 1
    ? ''
    : quoted[0] || replyTextFrom(buttonPart ? buttonPart.before : text);
  const steps = [];

  // « si … sinon … » : un bloc Condition, puis les deux réponses.
  if (branch) steps.push(...branch);

  // Plusieurs textes cités = plusieurs messages à la suite (« en déroulé »).
  if (!branch && quoted.length > 1) {
    for (const quote of quoted.slice(0, 6)) steps.push({ block: 'message', text: quote, channel });
  }

  if (/ticket|support/.test(lower)) {
    steps.push({ block: 'ticket', action: 'open', channel });
    steps.push({ block: 'message', text: 'Ton ticket est ouvert, le staff arrive.', channel });
  }
  if (/sondage|vote/.test(lower)) {
    const options = (text.match(/(?:options?|choix)\s*:?\s*(.+)$/i)?.[1] || '')
      .replace(/\s+(quand|si|dans|pour|sur|avec|au|à)\b.*$/i, '')
      .split(/,| et /)
      .map((option) => option.trim())
      .filter(Boolean)
      .slice(0, 6);
    steps.push({
      block: 'poll',
      question: /sur quoi|à propos de/i.test(text) ? text.replace(/^.*(?:sur|à propos de)\s*/i, '').slice(0, 120) : 'Ton avis ?',
      options: options.length ? options : ['Oui', 'Non'],
      channel,
    });
  }
  if (/concours|giveaway|tirage/.test(lower)) {
    const prize = text.match(/(?:gagner|pour|prix)\s+(.{3,40})/i)?.[1] || 'un cadeau';
    steps.push({ block: 'giveaway', prize: prize.slice(0, 60), duration: 60, channel });
  }
  const plain = lower.replace(/#[\p{L}0-9_-]+/gu, '');
  const wantsAvatar = /\bavatar\b|photo de profil|\bpdp\b|sa photo|son image|sa t[êe]te/.test(plain);
  const wantsEmbed = trigger?.type !== 'ping' && (wantsAvatar || /embed|carte|annonce/.test(plain));
  const genericWelcome = /^(la\s+)?bienvenue$/i.test(requested);
  const body = requested && !genericWelcome
    ? requested
    : /bienvenue|accueil|arriv/.test(lower)
      ? 'Bienvenue {{user.mention}} sur **{{server.name}}** !'
      : /r[èe]gles/.test(lower)
        ? 'Rappel des règles : respect, pas de spam, pas de publicité.'
        : /merci|remerci/.test(lower)
          ? 'Merci beaucoup !'
          : /d[ée]part|quitte|au revoir/.test(lower)
            ? '😢 **{{user.name}}** a quitté le serveur.'
            : /rappel/.test(lower)
              ? '⏰ Petit rappel du jour !'
              : wantsAvatar
                ? '**{{user.name}}**\n{{user.mention}}'
                : 'Message envoyé par le bot.';
  const wantsDm = /\bmp\b|message priv[ée]|en priv[ée]/.test(lower);
  const wantsPublic = /pr[ée]venir|annonce|message|r[ée]pond|dit|bienvenue|accueil|envoie|affiche|[ée]cris|poste|pr[ée]sente/.test(lower);
  const dmOnly = wantsDm && !channel && !/annonce|embed|public|salon/.test(lower.replace(/#[\p{L}0-9_-]+/gu, ''));
  const handled = branch || buttonLabels.length;
  if (!handled && wantsPublic && !dmOnly && !steps.some((step) => ['message', 'embed', 'reply', 'ai'].includes(step.block))) {
    steps.unshift(
      wantsEmbed
        ? {
            block: 'embed',
            title: embedTitleFrom(text, trigger),
            description: body,
            color: '#7c5cff',
            channel,
            ...(wantsAvatar ? { thumbnail: '{{user.avatar}}' } : {}),
          }
        : { block: 'message', text: body, channel },
    );
  }
  // En ping, le rôle cité est la cible de la mention : ce n'est pas un rôle à donner.
  // Dans une condition, le rôle est testé, jamais attribué.
  if (role && trigger?.type !== 'ping' && !branch) steps.push({ block: 'role', role, action: /retir|enl[èe]ve/.test(lower) ? 'remove' : 'add' });
  if (wantsDm && trigger?.type !== 'dm' && !branch) {
    const dmText = /ticket|support/.test(lower)
      ? 'Ton ticket est ouvert : un membre du staff arrive dès que possible.'
      : /bienvenue|accueil|arriv/.test(lower)
      ? 'Bienvenue sur **{{server.name}}** ! Si tu as une question, écris au staff.'
      : requested || 'Merci d’être là ! Si tu as une question, écris au staff.';
    steps.push({ block: 'dm', text: dmText });
  }
  if (!steps.some((step) => step.block === 'button')) {
    if (buttonLabels.length) {
      const labels = buttonLabels.map((label) => label.slice(0, 60));
      const intro = quoted.length === 1 && !branch ? quoted[0].slice(0, 120) : 'Choisis une option :';
      steps.push({
        block: 'button',
        text: intro,
        buttons: labels.map((label) => ({ label, value: slugCommand(label) || 'choix' })),
      });
    } else if (BUTTON_ASK.test(lower)) {
      steps.push({ block: 'button', text: 'Que veux-tu faire ?', buttons: [{ label: 'Voir', value: 'voir' }, { label: 'Non merci', value: 'non' }] });
    }
  }
  if (/attendre|pause|dans \d+ (secondes|minutes)/.test(lower)) {
    const seconds = lower.match(/(\d+)\s*(secondes?|sec|minutes?)/);
    const value = seconds ? Number(seconds[1]) * (/minute/.test(seconds[2]) ? 60 : 1) : 5;
    steps.push({ block: 'wait', seconds: Math.min(600, Math.max(1, value)) });
  }
  if (/\bia\b|intelligence|r[ée]ponse automatique/.test(lower) && steps.length < 3) {
    steps.push({ block: 'ai', text: text.slice(0, 200) });
  }
  if (/[ée]pingl/.test(lower)) steps.push({ block: 'pin' });
  if (/\bfil\b|fil de discussion|thread/.test(lower)) steps.push({ block: 'thread', text: 'Suite de la discussion' });
  if (/\br[ée]agis\b|\br[ée]agir\b|ajoute une r[ée]action/.test(lower) && trigger?.type !== 'reaction') {
    const emoji = (String(text).match(/\p{Extended_Pictographic}/u) || [])[0] || '✅';
    steps.push({ block: 'react', emoji });
  }
  if (/journal|log\b|trace/.test(lower)) steps.push({ block: 'log', text: 'Événement enregistré.' });
  if (/bannir|ban\b/.test(lower)) steps.push({ block: 'ban', action: 'ban' });
  else if (/expulser|kick/.test(lower)) steps.push({ block: 'kick', action: 'kick' });
  else if (/mute|exclure|timeout/.test(lower)) steps.push({ block: 'timeout', minutes: 10 });
  if (/anti[- ]?spam|cooldown|d[ée]lai minimum/.test(lower)) steps.push({ block: 'cooldown', seconds: 10 });
  if (/supprimer|efface|nettoie/.test(lower)) steps.push({ block: 'delete', amount: 5 });
  if (!steps.length) return [];
  return steps.slice(0, 12);
}

// Le déclencheur ping n'a de sens que si un message porte {{ping}}.
function ensurePingStep(steps, text) {
  if (!steps.length) return;
  const hasToken = steps.some((step) =>
    ['text', 'description', 'message'].some((key) => String(step?.[key] || '').includes('{{ping}}')),
  );
  if (hasToken) return;
  const target = steps.find(
    (step) => ['message', 'embed', 'dm', 'reply'].includes(step.block) && (step.text || step.description || step.message),
  );
  if (target) {
    if (target.text) target.text = `{{ping}} ${target.text}`;
    else if (target.description) target.description = `{{ping}} ${target.description}`;
    else target.message = `{{ping}} ${target.message}`;
    return;
  }
  const body = replyTextFrom(text) || 'Petit rappel !';
  steps.unshift({ block: 'message', text: `{{ping}} ${body}`, channel: channelFrom(text) });
}

function localFlowPlan(text, { history, flow }) {
  const combined = conversationText(history, text);
  const latest = clean(text);
  const trigger = localTrigger(latest) || localTrigger(combined);
  const questions = [];
  if (!trigger) questions.push('**Quand** le flux doit-il se lancer : une commande (/aide), un mot-clé, une arrivée de membre ou une heure précise ?');
  // Les blocs viennent du dernier message dès qu'il en contient, sinon un ancien
  // « réponds salut » resterait collé à la nouvelle demande.
  const latestSteps = localSteps(latest, trigger);
  const steps = latestSteps.length ? latestSteps : localSteps(combined, trigger);
  if (trigger?.type === 'ping') {
    if (!steps.length) {
      const fallback = trigger.pingTarget === 'all' ? 'Attention tout le monde !' : 'Mention du rôle.';
      steps.push({ block: 'message', text: replyTextFrom(latest) || fallback, channel: channelFrom(latest) });
    }
    ensurePingStep(steps, latest);
  }
  if (!steps.length) questions.push('**Que** doit faire le bot quand ça arrive : répondre un message, donner un rôle, ouvrir un ticket, envoyer un MP ?');
  if (questions.length) {
    return {
      reply: `Il me manque **${questions.length > 1 ? `${questions.length} informations` : 'une information'}** pour préparer un flux correct.\n${questions.join('\n')}`,
      questions: questions.slice(0, 3),
      plan: null,
    };
  }
  const name = trigger.type === 'ping'
    ? `Ping /${trigger.command}`
    : trigger.type === 'slash'
      ? `Réponse /${trigger.command}`
      : trigger.type === 'join'
        ? 'Accueil des nouveaux membres'
        : trigger.type === 'leave'
          ? 'Départs des membres'
          : trigger.type === 'keyword'
            ? `Réponse à « ${trigger.keyword} »`
            : trigger.type === 'schedule'
              ? 'Rappel planifié'
              : trigger.type === 'reaction'
                ? 'Rôle par réaction'
                : trigger.type === 'booster'
                  ? 'Remerciement des boosts'
                  : 'Flux assisté';
  const pingWho = trigger.type === 'ping'
    ? trigger.pingTarget === 'all'
      ? 'tous les rôles'
      : trigger.pingTarget === 'everyone'
        ? '@everyone'
        : trigger.pingTarget === 'here'
          ? '@here'
          : `le rôle **${trigger.role}**`
    : '';
  return {
    reply: trigger.type === 'ping'
      ? `Je prépare **/${trigger.command}** : il mentionne ${pingWho}, puis ${steps.length} bloc(s) s’enchaînent. Tu pourras tout modifier après l’application.`
      : `Je prépare un flux avec **${steps.length} bloc(s)**. Tu pourras tout modifier après l’application.`,
    questions: [],
    plan: { name, trigger, steps: applyAIHints(steps, latest) },
  };
}

function withQuestions(reply, questions) {
  const plain = (value) => String(value || '').replace(/\*/g, '').toLowerCase();
  const words = (label) => plain(label).split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4);
  const missing = (questions || []).filter((question) => {
    const keys = words(question);
    return !keys.length || !keys.some((word) => plain(reply).includes(word));
  });
  return missing.length ? `${reply} ${missing.map((question) => `• ${question}`).join(' ')}` : reply;
}

export async function flowAssist({ prompt = '', history = [], flow = null, ai = {} } = {}) {
  const request = clean(prompt);
  if (!request) return { error: 'Écris ce que le flux doit faire.' };
  const context = flow
    ? `Flux actuel : ${clean(flow.name, 60)} · déclencheur ${clean(flow.trigger?.type, 20) || 'aucun'} · ${(flow.blocks || []).length} bloc(s).`
    : 'Aucun flux existant.';
  const raw = await askModel({
    system: `${FLOW_SYSTEM}\n\n${capabilitiesPrompt()}`,
    prompt: `${context}\nConversation :\n${historyPrompt(history)}\nNouveau message : ${request}`,
    ai,
    maxTokens: 900,
  });
  const plan = sanitizeFlowPlan(raw?.plan, request);
  const questions = Array.isArray(raw?.questions)
    ? raw.questions.map((question) => clean(question, 160)).filter(Boolean).slice(0, 3)
    : [];
  if (raw && (plan || questions.length)) {
    const reply = clean(raw.reply, 300) || 'Voilà ce que je propose.';
    return {
      reply: withQuestions(reply, questions),
      questions,
      plan,
      source: 'ai',
    };
  }
  return { ...localFlowPlan(request, { history, flow }), source: 'local' };
}

/* ------------------------------------------------------------------ */
/* automatisations : réglage proposé                                   */
/* ------------------------------------------------------------------ */

const AUTOMATION_SYSTEM = `Tu es l'assistant des automatisations de KyllBot Studio (bots Discord, public adolescent francophone).
Tu discutes en français simplement et tu prépares le réglage d'une automatisation.

Réponds UNIQUEMENT en JSON :
{
  "reply": "une ou deux phrases courtes",
  "questions": ["question si une info manque (0 à 3)"],
  "automation": { "type": "${AUTOMATION_TYPES.join('|')}", "label": "Nom court", "config": { "channel": "#général" } }
}

Règles :
- Champs de config autorisés : channel, category, message, roles, xpPerMessage, announce, cooldownSeconds, threshold, action, timeoutMinutes, joinThreshold, joinWindow, logChannel, cron, triggers, hubChannel, nameTemplate, userLimit, deleteWhenEmpty, title, maxRoles, avatar.
- Photo du membre : pour « message d'accueil » et « message privé de bienvenue », "avatar" vaut "image" (grande photo) ou "thumb" (petite, à droite) ; "none" sinon. Dans le texte, {avatar} affiche le lien de la photo.
- Si l'utilisateur n'a pas dit de salon important, tu peux mettre "#général" mais pose la question quand le salon change tout.
- Si la demande est trop vague, laisse "automation": null et pose une question.
- Respecte les mots exacts : « réponds bonjour quand on dit salut » → "triggers": "salut=bonjour" ; recopie le salon et le rôle cités.
- Ne change pas le type d'automatisation demandé et ne remplis que les champs utiles.`;

function sanitizeAutomation(raw, fallbackText) {
  if (!raw || typeof raw !== 'object') return null;
  const type = AUTOMATION_TYPES.includes(raw.type) ? raw.type : '';
  if (!type) return null;
  const allowed = AUTOMATION_KEYS[type] || [];
  const config = {};
  const source = raw.config && typeof raw.config === 'object' ? raw.config : {};
  for (const key of allowed) {
    const value = source[key];
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      config[key] = value.map((entry) => clean(entry, 40)).filter(Boolean).slice(0, 8);
    } else if (typeof value === 'boolean' || typeof value === 'number') {
      config[key] = value;
    } else if (key === 'triggers') {
      config[key] = clean(value, 600)
        .split(/[,;\n]+/)
        .map((pair) => {
          const [keyword, ...rest] = pair.split('=');
          const answer = rest.join('=');
          return `${tidyWord(keyword)}=${tidyWord(answer)}`.replace(/=$/, '');
        })
        .filter(Boolean)
        .join(', ');
    } else {
      config[key] = clean(value, 600);
    }
  }
  if (!config.channel && !config.hubChannel && /#[\p{L}0-9_-]/u.test(fallbackText)) {
    config.channel = channelFrom(fallbackText);
  }
  return {
    type,
    label: clean(raw.label, 60) || AUTOMATION_LABELS[type] || 'Automatisation',
    config,
  };
}

const LOCAL_AUTOMATION_RULES = [
  [/r[ée]ponse[s]? auto|auto[- ]?r[ée]pond|mot[- ]?cl[ée]|quand.*(dit|écrit|tape)/i, 'autoResponder'],
  [/voca(?:l|ux)|salon[s]? temporaire/i, 'tempVoice'],
  [/r[ôo]le.*(bouton|r[ée]action)|bouton.*r[ôo]le/i, 'reactionRoles'],
  [/\bmp\b|message priv[ée]|bienvenue en priv[ée]/i, 'joinDm'],
  [/ticket|support/i, 'ticketPanel'],
  [/r[ôo]les?.*(automatique(?:ment)?|auto\b|arriv|nouveau|membre)|autorole/i, 'autorole'],
  [/bienvenue|accueil|arriv[ée]e/i, 'welcome'],
  [/niveau|\bxp\b/i, 'levels'],
  [/anti[- ]?spam|spam/i, 'antiSpam'],
  [/auto[- ]?mod|insulte|mots interdits|filtre/i, 'autoMod'],
  [/raid/i, 'antiRaid'],
  [/self[- ]?bot|compte suspect|bouclier/i, 'botGuard'],
  [/r[ée]paration|restaur/i, 'repair'],
  [/log|journal/i, 'logs'],
  [/rappel|reminder|tous les jours|chaque semaine/i, 'reminders'],
  [/mod[ée]ration|sanction/i, 'moderation'],
];

// « réponds bonjour quand on dit salut » → { keyword: 'salut', answer: 'bonjour' }.
function tidyWord(value) {
  return String(value || '')
    .replace(/^[\s«"“'([\]]+/, '')
    .replace(/[\s»"”')\]]+$/, '')
    .trim();
}

function autoResponderPair(text) {
  const quoted = pickQuoted(text);
  const answerRaw = (String(text).match(/\br[ée]pond(?:s|re|ent)?\s+(?:avec\s+|par\s+|juste\s+)?(.{2,60})/i) || [])[1] || '';
  const stop = answerRaw.search(REPLY_STOP);
  const answer = (stop > 0 ? answerRaw.slice(0, stop) : answerRaw).replace(/[.!?,;:]+$/, '').trim();
  const keyword = (String(text).match(/(?:quand|si)\s+(?:on|quelqu'un|un membre|ils?|une personne)\s+(?:dit|écrit|tape|envoie)\s*[:«"']?\s*([\p{L}0-9_-]{2,20})/iu)
    || String(text).match(/mot[- ]?cl[ée]\s*[:«"']?\s*([\p{L}0-9_-]{2,20})/iu)
    || [])[1] || '';
  return {
    keyword: tidyWord(keyword) || 'bonjour',
    answer: tidyWord(answer) || tidyWord(quoted) || 'Salut ! Comment puis-je aider ?',
  };
}

function wantsMemberPhoto(text) {
  return /\bavatar\b|photo de profil|\bpdp\b|sa photo|son image|sa t[êe]te|avec (?:la )?photo/i.test(String(text || ''));
}

function localAutomationConfig(type, text, existing) {
  const channel = channelFrom(text) || existing?.config?.channel || '';
  const role = roleFrom(text);
  const base = existing?.config ? { ...existing.config } : {};
  switch (type) {
    case 'welcome':
      return {
        ...base,
        channel: channel || '#bienvenue',
        message: pickQuoted(text) || 'Bienvenue {user} sur **{server}** ! Pense à lire les règles.',
        ...(wantsMemberPhoto(text) ? { avatar: 'image' } : {}),
      };
    case 'autorole':
      return { ...base, roles: role ? [role] : ['Membre'] };
    case 'levels':
      return { ...base, channel: channel || '#niveaux', xpPerMessage: 5, announce: true, cooldownSeconds: 60 };
    case 'ticketPanel':
      return { ...base, channel: channel || '#support', panelTitle: '🎫 Support', buttonLabel: 'Ouvrir un ticket', maxOpen: 1 };
    case 'antiSpam':
      return { ...base, channel: channel || '#général', threshold: 5 };
    case 'autoMod':
      return { ...base, channel: channel || '#général', blockLinks: true, blockInvites: true, blockNitro: true, blockCaps: true, blockMentions: true, maxMentions: 5, action: 'delete', logChannel: channel || '#logs' };
    case 'antiRaid':
      return { ...base, joinThreshold: 10, joinWindow: 10, minAccountAgeDays: 7, action: 'kick', lockdown: true, logChannel: channel || '#logs' };
    case 'botGuard':
      return { ...base, minAccountAgeDays: 3, requireAvatar: true, suspiciousNames: true, scoreThreshold: 5, action: 'timeout', logChannel: channel || '#logs' };
    case 'repair':
      return { ...base, channelDeleteThreshold: 3, roleDeleteThreshold: 2, windowSeconds: 60, repairChannels: true, repairRoles: true, logChannel: channel || '#logs' };
    case 'logs':
      return { ...base, channel: channel || '#logs' };
    case 'reminders': {
      const time = text.match(/(\d{1,2})h(\d{0,2})/);
      const hour = time ? `${time[1].padStart(2, '0')}:${(time[2] || '00').padStart(2, '0')}` : '09:00';
      return { ...base, channel: channel || '#annonces', cron: `tous les jours ${hour}`, message: 'Rappel : pense à ton parcours de formation.' };
    }
    case 'autoResponder': {
      const { keyword, answer } = autoResponderPair(text);
      return { ...base, channel, triggers: `${keyword}=${answer}`, cooldownSeconds: 30 };
    }
    case 'joinDm':
      return {
        ...base,
        message: pickQuoted(text) || 'Bienvenue sur {server} ! Voici les règles, et à bientôt dans les salons.',
        ...(wantsMemberPhoto(text) ? { avatar: 'thumb' } : {}),
      };
    case 'tempVoice':
      return { ...base, hubChannel: channel || '#crée-ton-vocal', nameTemplate: '🔊 {user}', userLimit: 0, deleteWhenEmpty: true };
    case 'reactionRoles':
      return { ...base, channel: channel || '#rôles', title: '🎭 Choisis tes rôles', message: 'Clique sur un bouton pour recevoir le rôle.', roles: role ? [role] : ['Membre'], maxRoles: 3 };
    default:
      return { ...base, channel: channel || '#général' };
  }
}

function localAutomationPlan(text, { automations }) {
  const list = Array.isArray(automations) ? automations : [];
  const rule = LOCAL_AUTOMATION_RULES.find(([pattern]) => pattern.test(text));
  const type = rule ? rule[1] : '';
  if (!type) {
    return {
      reply: 'Je peux régler une automatisation, mais je ne vois pas laquelle.',
      questions: ['Quel sujet : accueil, rôles, tickets, anti-spam, niveaux, rappels, réponses automatiques, vocaux temporaires ?'],
      automation: null,
    };
  }
  const existing = list.find((entry) => entry.type === type);
  const improve = /am[ée]liore|optimise|compl[èe]te|renforce|corrige/i.test(text);
  const config = localAutomationConfig(type, text, existing);
  const label = existing?.label || AUTOMATION_LABELS[type] || 'Automatisation';
  return {
    reply: existing
      ? `Je propose une version ${improve ? 'améliorée' : 'à jour'} de « ${label} ». Vérifie les réglages puis applique.`
      : `Je propose une automatisation « ${label} ». Vérifie les réglages puis applique.`,
    questions: [],
    automation: { type, label, config },
    targetId: existing?.id || '',
  };
}

export async function automationAssist({ prompt = '', history = [], automations = [], ai = {} } = {}) {
  const request = clean(prompt);
  if (!request) return { error: 'Écris ce que l’automatisation doit faire.' };
  const list = (Array.isArray(automations) ? automations : []).slice(0, 20);
  const context = list.length
    ? `Automatisations actuelles : ${list.map((entry) => `${entry.label} (${entry.type})`).join(', ')}.`
    : 'Aucune automatisation pour l’instant.';
  const raw = await askModel({
    system: AUTOMATION_SYSTEM,
    prompt: `${context}\nConversation :\n${historyPrompt(history)}\nNouveau message : ${request}`,
    ai,
    maxTokens: 700,
  });
  const automation = sanitizeAutomation(raw?.automation, request);
  const questions = Array.isArray(raw?.questions)
    ? raw.questions.map((question) => clean(question, 160)).filter(Boolean).slice(0, 3)
    : [];
  if (raw && (automation || questions.length)) {
    const existing = list.find((entry) => entry.type === automation?.type);
    return {
      reply: clean(raw.reply, 300) || 'Voilà ce que je propose.',
      questions,
      automation,
      targetId: existing?.id || '',
      source: 'ai',
    };
  }
  return { ...localAutomationPlan(request, { automations: list }), source: 'local' };
}
