import { chatComplete } from './ai.js';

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
  'booster', 'automation',
];

const STEP_KEYS = [
  'text', 'channel', 'title', 'description', 'color', 'footer', 'author', 'image', 'thumbnail',
  'role', 'roles', 'action', 'minutes', 'seconds', 'emoji', 'question', 'options', 'prize',
  'duration', 'message', 'value', 'name', 'operator', 'amount', 'url', 'label', 'silent',
  'ephemeral', 'dm', 'limit', 'style', 'target',
];

const AUTOMATION_TYPES = [
  'welcome', 'autorole', 'levels', 'ticketPanel', 'moderation', 'antiSpam', 'autoMod',
  'antiRaid', 'botGuard', 'repair', 'logs', 'reminders', 'autoResponder', 'joinDm', 'tempVoice',
  'reactionRoles',
];

const AUTOMATION_LABELS = {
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

const AUTOMATION_KEYS = {
  welcome: ['channel', 'category', 'message'],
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
  joinDm: ['message'],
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

function roleFrom(text) {
  const match = String(text || '').match(/(?:r[ôo]le|grade)\s+(?:de\s+|du\s+|des\s+)?([\p{L}0-9 _-]{2,30})/iu);
  if (!match) return '';
  return match[1].replace(/\b(aux|pour|sur|quand|si|et|avec|dans|qui|que)\b.*$/i, '').trim().slice(0, 30);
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
    "trigger": { "type": "slash|keyword|join|leave|reaction|button|schedule|dm|booster|botJoin|automation", "command": "nom", "keyword": "mot", "emoji": "✅", "cron": "tous les jours 18:00" },
    "steps": [ { "block": "message", "text": "…", "channel": "#général" } ]
  }
}

Règles :
- Si l'utilisateur n'a pas dit QUAND le flux doit se lancer, pose la question et laisse "plan": null.
- Si l'utilisateur n'a pas dit CE QUE le bot doit faire, pose la question et laisse "plan": null.
- "steps" est une suite linéaire de 1 à 5 blocs, du premier au dernier.
- Blocs autorisés : ${FLOW_BLOCK_TYPES.join(', ')}.
- Champs utiles : text, channel, title, description, color, role, action, minutes, seconds, emoji, question, options, prize, duration, message, buttons.
- Variables utilisables : {{user.mention}}, {{user.name}}, {{server.name}}.
- Ne mets jamais de HTML ni de balisage Markdown complexe.`;

function sanitizeTrigger(raw, fallbackText) {
  const type = FLOW_TRIGGER_TYPES.includes(raw?.type) ? raw.type : '';
  if (!type) return null;
  const trigger = { type };
  if (type === 'slash') {
    trigger.command = slugCommand(raw.command || '') || slugCommand(fallbackText.split(' ')[0]) || 'commande';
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
  for (const entry of raw.slice(0, 6)) {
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
    steps.push(step);
  }
  return steps;
}

function sanitizeFlowPlan(raw, request) {
  if (!raw || typeof raw !== 'object') return null;
  const trigger = sanitizeTrigger(raw.trigger, request);
  if (!trigger) return null;
  const steps = sanitizeSteps(raw.steps);
  if (!steps.length) return null;
  return {
    name: clean(raw.name, 60) || 'Flux assisté',
    trigger,
    steps,
  };
}

function localTrigger(text) {
  const lower = text.toLowerCase();
  const slash = text.match(/\/([a-z0-9_-]{2,32})/i);
  if (slash) return { type: 'slash', command: slugCommand(slash[1]) };
  const command = lower.match(/commande\s+([a-z0-9_-]{2,32})/);
  if (command) return { type: 'slash', command: slugCommand(command[1]) };
  if (/arriv|bienvenue|accueil|nouveau membre|inscription/.test(lower)) return { type: 'join' };
  if (/d[ée]part|quitte le serveur/.test(lower)) return { type: 'leave' };
  if (/boost/.test(lower)) return { type: 'booster' };
  if (/r[ée]action|emoji/.test(lower)) return { type: 'reaction', emoji: '✅' };
  if (/bouton/.test(lower)) return { type: 'button' };
  if (/tous les jours|chaque (jour|semaine|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|planifi|\d{1,2}h\d{0,2}/.test(lower)) {
    const time = lower.match(/(\d{1,2})h(\d{0,2})/);
    const hour = time ? `${time[1].padStart(2, '0')}:${(time[2] || '00').padStart(2, '0')}` : '18:00';
    return { type: 'schedule', cron: `tous les jours ${hour}` };
  }
  if (/mot[- ]?cl[ée]|quand.*(écrit|dit|tape un message)|message contient/.test(lower)) {
    const keyword = lower.match(/(?:mot[- ]?cl[ée]|contient|dit)\s*[:«"']?\s*([\p{L}0-9_-]{2,20})/u);
    return { type: 'keyword', keyword: keyword ? keyword[1] : 'bonjour' };
  }
  if (/\bmp\b|message priv[ée]/.test(lower)) return { type: 'dm' };
  return null;
}

function localSteps(text, trigger) {
  const lower = text.toLowerCase();
  const channel = channelFrom(text);
  const role = roleFrom(text);
  const steps = [];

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
  const wantsEmbed = /embed|carte|annonce/.test(lower.replace(/#[\p{L}0-9_-]+/gu, ''));
  const body = /bienvenue|accueil|arriv/.test(lower)
    ? 'Bienvenue {{user.mention}} sur **{{server.name}}** !'
    : /r[èe]gles/.test(lower)
      ? 'Rappel des règles : respect, pas de spam, pas de publicité.'
      : /merci|remerci/.test(lower)
        ? 'Merci beaucoup !'
        : 'Message envoyé par le bot.';
  const speaks = /pr[ée]venir|annonce|message|r[ée]pond|dit|bienvenue|accueil|envoie|affiche|[ée]cris|poste|pr[ée]sente/.test(lower);
  if (speaks && !steps.some((step) => ['message', 'embed', 'reply', 'ai'].includes(step.block))) {
    steps.unshift(
      wantsEmbed
        ? { block: 'embed', title: 'Annonce', description: body, color: '#7c5cff', channel }
        : { block: 'message', text: body, channel },
    );
  }
  if (role) steps.push({ block: 'role', role, action: /retir|enl[èe]ve/.test(lower) ? 'remove' : 'add' });
  if (/\bmp\b|message priv[ée]|en priv[ée]/.test(lower) && trigger?.type !== 'dm') {
    steps.push({ block: 'dm', text: 'Merci d’être là ! Si tu as une question, écris au staff.' });
  }
  if (/bouton|menu/.test(lower) && !steps.some((step) => step.block === 'button')) {
    steps.push({ block: 'button', text: 'Que veux-tu faire ?', buttons: [{ label: 'Voir', value: 'voir' }, { label: 'Non merci', value: 'non' }] });
  }
  if (/attendre|pause|dans \d+ (secondes|minutes)/.test(lower)) {
    const seconds = lower.match(/(\d+)\s*(secondes?|sec|minutes?)/);
    const value = seconds ? Number(seconds[1]) * (/minute/.test(seconds[2]) ? 60 : 1) : 5;
    steps.push({ block: 'wait', seconds: Math.min(600, Math.max(1, value)) });
  }
  if (/\bia\b|intelligence|r[ée]ponse automatique/.test(lower) && steps.length < 3) {
    steps.push({ block: 'ai', text: text.slice(0, 200) });
  }
  if (/bannir|ban\b/.test(lower)) steps.push({ block: 'ban', action: 'ban' });
  else if (/expulser|kick/.test(lower)) steps.push({ block: 'kick', action: 'kick' });
  else if (/mute|exclure|timeout/.test(lower)) steps.push({ block: 'timeout', minutes: 10 });
  if (/supprimer|efface|nettoie/.test(lower)) steps.push({ block: 'delete', amount: 5 });
  if (!steps.length) return [];
  return steps.slice(0, 5);
}

function localFlowPlan(text, { history, flow }) {
  const combined = conversationText(history, text);
  const trigger = localTrigger(combined);
  const questions = [];
  if (!trigger) questions.push('Quand le flux doit-il se lancer : une commande (/aide), un mot-clé, une arrivée de membre ou une heure précise ?');
  const steps = localSteps(combined, trigger);
  if (!steps.length) questions.push('Que doit faire le bot quand ça arrive : répondre un message, donner un rôle, ouvrir un ticket, envoyer un MP ?');
  if (questions.length) {
    return {
      reply: 'Il me manque une information pour préparer un flux correct.',
      questions: questions.slice(0, 3),
      plan: null,
    };
  }
  const name = trigger.type === 'slash'
    ? `Réponse /${trigger.command}`
    : trigger.type === 'join'
      ? 'Accueil des nouveaux membres'
      : trigger.type === 'keyword'
        ? `Réponse à « ${trigger.keyword} »`
        : 'Flux assisté';
  return {
    reply: `Je prépare un flux avec ${steps.length} bloc(s). Tu pourras tout modifier après l’application.`,
    questions: [],
    plan: { name, trigger, steps },
  };
}

export async function flowAssist({ prompt = '', history = [], flow = null, ai = {} } = {}) {
  const request = clean(prompt);
  if (!request) return { error: 'Écris ce que le flux doit faire.' };
  const context = flow
    ? `Flux actuel : ${clean(flow.name, 60)} · déclencheur ${clean(flow.trigger?.type, 20) || 'aucun'} · ${(flow.blocks || []).length} bloc(s).`
    : 'Aucun flux existant.';
  const raw = await askModel({
    system: FLOW_SYSTEM,
    prompt: `${context}\nConversation :\n${historyPrompt(history)}\nNouveau message : ${request}`,
    ai,
    maxTokens: 900,
  });
  const plan = sanitizeFlowPlan(raw?.plan, request);
  const questions = Array.isArray(raw?.questions)
    ? raw.questions.map((question) => clean(question, 160)).filter(Boolean).slice(0, 3)
    : [];
  if (raw && (plan || questions.length)) {
    return {
      reply: clean(raw.reply, 300) || 'Voilà ce que je propose.',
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
- Champs de config autorisés : channel, category, message, roles, xpPerMessage, announce, cooldownSeconds, threshold, action, timeoutMinutes, joinThreshold, joinWindow, logChannel, cron, triggers, hubChannel, nameTemplate, userLimit, deleteWhenEmpty, title, maxRoles.
- Si l'utilisateur n'a pas dit de salon important, tu peux mettre "#général" mais pose la question quand le salon change tout.
- Si la demande est trop vague, laisse "automation": null et pose une question.`;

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
  [/r[ée]ponse[s]? auto|auto[- ]?r[ée]pond|mot[- ]?cl[ée]|quand.*(dit|écrit)/i, 'autoResponder'],
  [/vocal|vocal temporaire|salon temporaire/i, 'tempVoice'],
  [/r[ôo]le.*(bouton|r[ée]action)|bouton.*r[ôo]le/i, 'reactionRoles'],
  [/\bmp\b|message priv[ée]|bienvenue en priv[ée]/i, 'joinDm'],
  [/ticket|support/i, 'ticketPanel'],
  [/bienvenue|accueil|arriv[ée]e/i, 'welcome'],
  [/r[ôo]le automatique|autorole/i, 'autorole'],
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

function localAutomationConfig(type, text, existing) {
  const channel = channelFrom(text) || existing?.config?.channel || '';
  const role = roleFrom(text);
  const base = existing?.config ? { ...existing.config } : {};
  switch (type) {
    case 'welcome':
      return { ...base, channel: channel || '#bienvenue', message: 'Bienvenue {user} sur **{server}** ! Pense à lire les règles.' };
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
      const keyword = text.match(/(?:mot[- ]?cl[ée]|quand.*(?:dit|écrit))\s*[:«"']?\s*([\p{L}0-9_-]{2,20})/iu);
      return { ...base, channel, triggers: `${keyword ? keyword[1] : 'bonjour'}=Salut ! Comment puis-je aider ?`, cooldownSeconds: 30 };
    }
    case 'joinDm':
      return { ...base, message: 'Bienvenue sur {server} ! Voici les règles, et à bientôt dans les salons.' };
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
