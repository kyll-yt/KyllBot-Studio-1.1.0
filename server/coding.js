import vm from 'node:vm';
import { chatComplete } from './ai.js';

const MAX_CODE = 20000;
const MAX_SCRIPT_NAME = 80;
const MAX_TRIGGER = 80;
const MAX_DESCRIPTION = 240;

// Chaque « façon » de coder a son contrat : ce que le studio fournit dans
// execute() et quand le code est appelé.
export const SCRIPT_MODES = [
  {
    key: 'slash',
    label: 'Commande slash',
    hint: 'Le code tourne quand un membre tape la commande sur Discord.',
    triggerLabel: 'Nom de la commande',
    triggerPlaceholder: 'salut',
    context: 'interaction (discord.js v14), client, guild, channel, config, log()',
    starter: `module.exports = {
  data: {
    name: 'salut',
    description: 'Dit bonjour à la personne qui utilise la commande.',
  },
  async execute({ interaction }) {
    const nom = interaction.user.username;
    await interaction.reply({ content: \`Salut \${nom} ! 👋\`, ephemeral: true });
  },
};`,
  },
  {
    key: 'message',
    label: 'Message surveillé',
    hint: 'Le code tourne quand un message contient le mot-clé choisi.',
    triggerLabel: 'Mot-clé à surveiller',
    triggerPlaceholder: 'bonjour',
    context: 'message, client, guild, channel, config, log()',
    starter: `module.exports = {
  // Le code tourne pour chaque message qui contient ce mot.
  match: 'bonjour',
  async execute({ message }) {
    await message.reply('Salut ! 👋');
  },
};`,
  },
  {
    key: 'event',
    label: 'Événement du serveur',
    hint: 'Le code tourne quand un événement Discord arrive (arrivée, départ, suppression…).',
    triggerLabel: 'Événement',
    triggerPlaceholder: 'guildMemberAdd',
    triggers: ['guildMemberAdd', 'guildMemberRemove', 'messageDelete', 'messageUpdate', 'guildMemberUpdate', 'voiceStateUpdate'],
    context: 'member / message / oldMessage selon l’événement, client, guild, channel, config, log()',
    starter: `module.exports = {
  event: 'guildMemberAdd',
  async execute({ member }) {
    const salon = member.guild.channels.cache.find((c) => c.name === 'bienvenue');
    if (!salon) return;
    await salon.send(\`Bienvenue \${member} sur \${member.guild.name} ! 🎉\`);
  },
};`,
  },
  {
    key: 'task',
    label: 'Tâche répétée',
    hint: 'Le code tourne tout seul, à intervalle régulier.',
    triggerLabel: 'Intervalle (minutes)',
    triggerPlaceholder: '30',
    context: 'client, guild, channel, config, log()',
    starter: `module.exports = {
  every: 30, // minutes
  async execute({ client, guild }) {
    const salon = guild.channels.cache.find((c) => c.name === 'statistiques');
    if (!salon) return;
    await salon.send(\`Serveur actif : \${guild.memberCount} membres.\`);
  },
};`,
  },
];

export const SCRIPT_MODE_KEYS = new Set(SCRIPT_MODES.map((mode) => mode.key));

export function scriptMode(modeKey) {
  return SCRIPT_MODES.find((mode) => mode.key === modeKey) || SCRIPT_MODES[0];
}

export function ensureBotScripts(bot) {
  if (!Array.isArray(bot.scripts)) bot.scripts = [];
  return bot.scripts;
}

export function sanitizeScript(body = {}, existing = null) {
  const source = existing && typeof existing === 'object' ? existing : {};
  const mode = SCRIPT_MODE_KEYS.has(String(body.mode ?? source.mode)) ? String(body.mode ?? source.mode) : 'slash';
  const meta = scriptMode(mode);
  const code = String(body.code ?? source.code ?? meta.starter).slice(0, MAX_CODE);
  const name = String(body.name ?? source.name ?? '').trim().slice(0, MAX_SCRIPT_NAME);
  const trigger = String(body.trigger ?? source.trigger ?? '').trim().slice(0, MAX_TRIGGER);
  return {
    name,
    mode,
    trigger,
    description: String(body.description ?? source.description ?? '').trim().slice(0, MAX_DESCRIPTION),
    enabled: body.enabled === undefined ? source.enabled !== false : Boolean(body.enabled),
    code,
  };
}

// ---------------------------------------------------------------------------
// Vérification : on compile le script (vm.Script) sans jamais l'exécuter, puis
// on applique quelques règles pour éviter les pièges classiques.
// ---------------------------------------------------------------------------

const FORBIDDEN = [
  {
    test: /\brequire\s*\(/,
    message: "require() n'est pas disponible ici.",
    hint: 'Le studio charge déjà discord.js : utilise l’objet client fourni dans execute().',
  },
  {
    test: /^\s*import\s+[\s\S]*\bfrom\b/m,
    message: 'Les imports ES ne sont pas exécutés.',
    hint: 'Le script est un module CommonJS : écris module.exports = { ... }.',
  },
  {
    test: /\bprocess\s*\.\s*(?:env|exit|binding|kill)\b/,
    message: 'process.env / process.exit sont bloqués.',
    hint: 'Les secrets restent dans le studio : utilise config (serverName, serverId, botName).',
  },
  {
    test: /\beval\s*\(|new\s+Function\s*\(/,
    message: 'eval() et new Function() sont bloqués.',
    hint: 'Écris directement le code dont tu as besoin.',
  },
  {
    test: /\b(?:child_process|node:fs|from ['"]fs['"])\b/,
    message: 'Les accès au système de fichiers et aux processus sont bloqués.',
    hint: 'Le script ne peut parler qu’à Discord via client.',
  },
];

const WARNINGS = [
  {
    test: /\bclient\s*\.\s*on\s*\(/,
    message: 'client.on() dans un script ajoute un écouteur à chaque exécution.',
    hint: 'Déclare plutôt l’événement dans les options du script (façon « Événement du serveur »).',
  },
  {
    test: /\bsetInterval\s*\(/,
    message: 'setInterval() tourne en boucle sans s’arrêter.',
    hint: 'Utilise la façon « Tâche répétée » avec every: nombre de minutes.',
  },
  {
    test: /\bwhile\s*\(\s*true\s*\)/,
    message: 'while (true) bloque le bot.',
    hint: 'Ajoute une condition de sortie ou utilise une tâche répétée.',
  },
];

function lineFromStack(error) {
  const stack = String(error?.stack || '');
  const match = stack.match(/script\.js:(\d+)(?::(\d+))?/);
  if (!match) return { line: 0, column: 0 };
  return { line: Number(match[1]) || 0, column: Number(match[2]) || 0 };
}

function syntaxError(error, code) {
  const { line, column } = lineFromStack(error);
  const raw = String(error?.message || 'Erreur de syntaxe');
  const message = raw.replace(/^script\.js:\d+\s*/, '').trim();
  const source = line ? String(code).split('\n')[line - 1] || '' : '';
  return {
    severity: 'error',
    line,
    column,
    message,
    hint: source ? `Ligne ${line} : ${source.trim().slice(0, 120)}` : 'Vérifie les parenthèses, accolades et guillemets.',
  };
}

export function checkScript(code, modeKey = 'slash') {
  const source = String(code || '');
  const meta = scriptMode(modeKey);
  const errors = [];
  const warnings = [];
  if (!source.trim()) {
    return { ok: false, errors: [{ severity: 'error', line: 0, column: 0, message: 'Le code est vide.', hint: `Colle un modèle « ${meta.label} » pour commencer.` }], warnings: [] };
  }
  if (source.length > MAX_CODE) {
    errors.push({ severity: 'error', line: 0, column: 0, message: `Le script dépasse ${MAX_CODE} caractères.`, hint: 'Découpe-le en deux scripts plus courts.' });
  }
  for (const rule of FORBIDDEN) {
    if (rule.test.test(source)) {
      const index = source.search(rule.test);
      const line = index >= 0 ? source.slice(0, index).split('\n').length : 0;
      errors.push({ severity: 'error', line, column: 0, message: rule.message, hint: rule.hint });
    }
  }
  for (const rule of WARNINGS) {
    if (rule.test.test(source)) {
      const index = source.search(rule.test);
      const line = index >= 0 ? source.slice(0, index).split('\n').length : 0;
      warnings.push({ severity: 'warning', line, column: 0, message: rule.message, hint: rule.hint });
    }
  }
  try {
    // Compilation seule : aucune ligne du script n'est exécutée.
    new vm.Script(source, { filename: 'script.js' });
  } catch (error) {
    errors.push(syntaxError(error, source));
  }
  if (!/module\.exports\s*=/.test(source)) {
    errors.push({
      severity: 'error',
      line: 0,
      column: 0,
      message: 'module.exports est absent.',
      hint: `Un script « ${meta.label} » doit exporter { data/event/every, execute }. Repars du modèle.`,
    });
  } else if (!/\bexecute\s*[:(]/.test(source)) {
    warnings.push({
      severity: 'warning',
      line: 0,
      column: 0,
      message: 'Aucune fonction execute() trouvée.',
      hint: 'Le studio appelle execute() : sans elle, le script ne fait rien.',
    });
  }
  return { ok: errors.length === 0, errors, warnings };
}

// ---------------------------------------------------------------------------
// Assistant IA : le modèle écrit le code, pose des questions quand il manque une
// info (salon, rôle, identifiant de serveur) et renvoie le script complet.
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `Tu es l'assistant Codage de KyllBot Studio, pour un utilisateur francophone qui préfère écrire du code plutôt que l'éditeur visuel.
Tu écris des scripts Discord.js v14 courts, lisibles et commentés en français.

Contrat d'exécution d'un script :
- module.exports = { data | match | event | every, execute(ctx) }
- ctx contient : client, guild, channel, config { serverName, serverId, botName }, log(...)
- façon « slash » : ctx.interaction (interaction.reply, interaction.options…)
- façon « message » : ctx.message (message.reply, message.channel.send…)
- façon « event » : ctx.member / ctx.message / ctx.oldMessage selon l'événement
- façon « task » : ctx.client et ctx.guild, l'intervalle est dans every (minutes)
- Interdits : require, import, process, eval, new Function, fs, child_process, setInterval, client.on.

Réponds UNIQUEMENT avec un objet JSON :
{
  "reply": "2 à 4 phrases en français : ce que fait le script, ce qu'il reste à faire.",
  "questions": [{"key": "salon", "label": "Nom du salon", "placeholder": "#annonces"}],
  "mode": "slash | message | event | task (facultatif)",
  "code": "le script complet, prêt à coller"
}
Règles :
- Recopie mot pour mot le texte demandé par l'utilisateur (surtout entre guillemets) dans le message envoyé : ne le remplace pas par une phrase générique.
- Recopie le salon (#annonces) et le rôle cités ; ne les invente pas.
- Si la demande parle d'un horaire (« tous les jours à 18h », « toutes les heures »), la bonne façon est « task » : mets "mode": "task" et écris le code correspondant.
- Si la demande parle d'un événement (« quand un membre arrive », « quand un message est supprimé »), la bonne façon est « event » : mets "mode": "event".
- Si la demande parle d'un mot à surveiller (« quand on écrit bonjour »), la bonne façon est « message » : mets "mode": "message".
- Sinon, garde la façon choisie et ne mets pas "mode".
- questions est vide [] si tu as tout ce qu'il faut.
- Pose au maximum 3 questions, seulement pour des infos indispensables (nom du salon, nom du rôle, identifiant du serveur, mot-clé, heure).
- Quand tu poses une question, écris-la aussi dans "reply" sous forme de phrase, en mettant en **gras** l'information attendue (ex. « Il me manque le **nom du rôle** : comment s'appelle-t-il ? »). Le membre répond dans la discussion.
- Si l'utilisateur ne donne pas d'identifiant de serveur, ne l'invente jamais : cherche par nom (guild.channels.cache.find) ou demande-le.
- Si la liste des serveurs connus est fournie, utilise l'identifiant réel de la liste au lieu de poser la question.
- Réutilise les réponses déjà fournies (answers) au lieu de reposer la question.
- Garde le code existant quand la demande est un ajustement ; sinon repars du modèle de la façon choisie.`;

export function codingMessages({ botName = 'KyllBot', script = {}, message = '', answers = {}, history = [], servers = [] } = {}) {
  const meta = scriptMode(script.mode);
  const lines = [
    `Bot : ${botName}`,
    `Façon choisie : ${meta.label} (${script.mode})`,
    `Nom du script : ${script.name || '(sans nom)'}`,
    `Déclencheur : ${script.trigger || '(non défini)'}`,
    `Contexte disponible : ${meta.context}`,
  ];
  const known = (Array.isArray(servers) ? servers : []).filter((server) => server?.id);
  if (known.length) {
    lines.push(`Serveurs Discord connus du studio (nom → identifiant) :\n${known.slice(0, 8).map((server) => `- ${server.name || 'sans nom'} → ${server.id}`).join('\n')}`);
  }
  if (script.code) lines.push(`Code actuel :\n\`\`\`js\n${String(script.code).slice(0, 12000)}\n\`\`\``);
  const answered = Object.entries(answers || {}).filter(([, value]) => String(value || '').trim());
  if (answered.length) lines.push(`Réponses aux questions :\n${answered.map(([key, value]) => `- ${key} : ${value}`).join('\n')}`);
  const recent = (Array.isArray(history) ? history : [])
    .slice(-6)
    .map((entry) => `${entry.role === 'assistant' ? 'Assistant' : 'Utilisateur'} : ${String(entry.text || '').slice(0, 500)}`);
  if (recent.length) lines.push(`Conversation récente :\n${recent.join('\n')}`);
  lines.push(`Demande : ${String(message || '').slice(0, 1500)}`);
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: lines.join('\n\n') },
  ];
}

function stripFence(text) {
  return String(text || '')
    .trim()
    .replace(/^```(?:json|js|javascript)?\s*/i, '')
    .replace(/```$/, '')
    .trim();
}

export function parseCodingReply(raw, fallbackCode = '') {
  const text = stripFence(raw);
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        data = JSON.parse(text.slice(start, end + 1));
      } catch {
        data = null;
      }
    }
  }
  if (!data || typeof data !== 'object') {
    const codeMatch = String(raw || '').match(/```(?:js|javascript)?\s*([\s\S]*?)```/i);
    const prose = String(raw || '').replace(/```[\s\S]*?```/g, '').trim();
    return {
      reply: prose.slice(0, 800) || 'Voici une première version.',
      questions: [],
      code: codeMatch ? codeMatch[1].trim() : fallbackCode,
    };
  }
  const questions = (Array.isArray(data.questions) ? data.questions : [])
    .slice(0, 3)
    .map((question, index) => ({
      key: String(question?.key || `info${index + 1}`).slice(0, 40),
      label: String(question?.label || 'Information').slice(0, 120),
      placeholder: String(question?.placeholder || '').slice(0, 60),
    }));
  const mode = SCRIPT_MODE_KEYS.has(String(data.mode || '').trim()) ? String(data.mode).trim() : '';
  return {
    reply: withQuestions(String(data.reply || '').trim().slice(0, 1200), questions),
    questions,
    mode,
    code: typeof data.code === 'string' && data.code.trim() ? data.code.slice(0, MAX_CODE) : fallbackCode,
  };
}

// Les questions vivent dans le message de l'assistant (en gras) : plus de
// panneau jaune séparé. On les ajoute seulement si le modèle les a oubliées.
function withQuestions(reply, questions) {
  const plain = (value) => String(value || '').replace(/\*/g, '').toLowerCase();
  const words = (label) => plain(label).split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4);
  const missing = (questions || []).filter((question) => {
    const keys = words(question.label);
    return !keys.length || !keys.some((word) => plain(reply).includes(word));
  });
  const text = missing.map((question) => `**${question.label}** ?`).join(' ');
  return missing.length ? `${reply}${reply ? ' ' : ''}Il me manque ${text}`.trim() : reply;
}

// ---------------------------------------------------------------------------
// Repli sans IA : le script est composé à partir de la demande (verbes, salon,
// rôle, durée, texte cité). Aucune clé IA n'est nécessaire.
// ---------------------------------------------------------------------------

const STOPWORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'mon', 'mes', 'ton', 'tes', 'son', 'ses',
  'dans', 'pour', 'avec', 'qui', 'que', 'quoi', 'est', 'sur', 'pas', 'plus', 'aux', 'et', 'ou',
  'ce', 'cette', 'nos', 'vos', 'leur', 'leurs', 'au', 'en', 'il', 'elle', 'on', 'je', 'tu',
  'nous', 'vous', 'me', 'te', 'se', 'y', 'a', 'à', 'd', 'l', 's', 't', 'qu', 'slash',
  'nom', 'salon', 'rôle', 'role', 'commande', 'bot', 'script', 'serveur',
]);

const QUOTED = /«\s*([^»]{2,160})\s*»|"\s*([^"]{2,160})\s*"|“\s*([^”]{2,160})\s*”/;

function pickQuoted(text) {
  const match = String(text || '').match(QUOTED);
  if (!match) return '';
  return (match[1] || match[2] || match[3] || '').trim();
}

function pickWord(text, patterns) {
  for (const pattern of patterns) {
    const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    for (const match of text.matchAll(global)) {
      const word = match[1] ? match[1].replace(/^#/, '').trim() : '';
      if (word && !STOPWORDS.has(word.toLowerCase())) return word;
    }
  }
  return '';
}

// « le bot répond salut quand… » → « salut » : on coupe au premier mot
// de liaison pour ne pas recopier toute la phrase dans la réponse.
const REPLY_STOP = /["»”']|\s(?:quand|si|lorsque|le|la|les|un|une|des|du|de|dans|pour|avec|et|puis|mais|sur|au|aux|à|qui|que|car|donc|tout|tous|toute|toutes|mon|ma|mes|ton|ta|tes|son|sa|ses|ce|cette|ces|notre|nos|votre|vos|leur|leurs|il|elle|on|je|tu|nous|vous|moi|toi|lui|en|y|ne|pas|très)(?=\s|$|[.,!?;:])/i;

function pickReplyText(text) {
  const match = String(text || '').match(/\br[ée]pond(?:s|re|ent)?\s+(?:avec\s+|par\s+|juste\s+)?(.{2,80})/i);
  if (!match) return '';
  const raw = match[1].trim().replace(/^["«“']/, '');
  const stop = raw.search(REPLY_STOP);
  return (stop > 0 ? raw.slice(0, stop) : raw).trim().replace(/[.!?,;:]+$/, '').trim();
}

export function parseCodingRequest(raw, answers = {}) {
  const text = String(raw || '');
  // Le texte entre guillemets est le contenu du message, pas une consigne :
  // on le retire avant de chercher les intentions.
  const lower = text.replace(/[«"“'][^»"”']*[»"”']/g, ' ').toLowerCase();
  const answer = (key) => String((answers || {})[key] || '').trim();

  const slashName = (text.match(/\/([a-z0-9_-]{1,32})/i) || [])[1] || '';
  const commandName = (slashName && slashName.toLowerCase() !== 'slash' ? slashName : '')
    || pickWord(text, [/\bcommande\s+(?:slash\s+)?([a-z0-9_-]{1,32})/i]);
  const salon = answer('salon') || pickWord(text, [
    /\bsalon\s+#?([a-z0-9_-]{2,32})/i,
    /\bdans\s+#([a-z0-9_-]{2,32})/i,
    /\bchannel\s+#?([a-z0-9_-]{2,32})/i,
  ]);
  const role = answer('role') || pickWord(text, [
    /\br[oô]le\s+(?:de\s+|du\s+|des\s+|d['’])?([a-z0-9_-]{2,32})/i,
    /\bgrade\s+(?:de\s+)?([a-z0-9_-]{2,32})/i,
  ]);
  const quoted = pickQuoted(text);

  let ms = 0;
  const duration = text.match(/(\d+)\s*(minutes?|mins?|heures?|h|jours?|j)\b/i);
  if (duration) {
    const unit = duration[2].toLowerCase();
    ms = Number(duration[1]) * (unit.startsWith('j') ? 86400000 : unit.startsWith('h') ? 3600000 : 60000);
  }

  let every = 0;
  const interval = lower.match(/(?:toutes?\s+les|tous\s+les|chaque)\s+(\d+)\s*(minutes?|heures?|h)\b/);
  if (interval) every = Number(interval[1]) * (interval[2].startsWith('h') ? 60 : 1);
  else if (/\btous les jours\b|\bchaque jour\b|\bquotidien/.test(lower)) every = 1440;
  else if (/\bchaque heure\b|\btoutes les heures\b|\bhoraire\b/.test(lower)) every = 60;

  let event = '';
  if (/arriv|rejoint|nouveau membre|bienvenue|accueil/.test(lower)) event = 'guildMemberAdd';
  else if (/d[ée]part|quitte|au revoir|parti/.test(lower)) event = 'guildMemberRemove';
  else if (/supprim[^\s]*\s*(?:un\s+)?message|message\s+supprim/.test(lower)) event = 'messageDelete';
  else if (/modifi[^\s]*\s*(?:un\s+)?message|message\s+modifi|édit/.test(lower)) event = 'messageUpdate';
  else if (/vocal|voice/.test(lower)) event = 'voiceStateUpdate';

  const keyword = pickWord(text, [/(?:^|[\s,;:])(?:dit|écrit|envoie|tape|contient|commence par)\s+(?:le mot\s+)?["«]?([a-z0-9_-]{2,32})/i]) || quoted;
  const answerText = pickReplyText(text) || quoted;
  const emoji = (text.match(/\p{Extended_Pictographic}/u) || [])[0] || '✅';

  return { text, lower, commandName, salon, role, quoted, answerText, emoji, ms, every, event, keyword };
}

// Une intention = un verbe repéré dans la demande.
const ACTION_TESTS = [
  ['ping', /\bping\b|\blatence\b/],
  ['avatar', /\bavatar\b|\bphoto de profil\b|\bpdp\b/],
  ['info', /\bqui est\b|\binfos?\b|\bfiche\b|\bprofil complet\b/],
  ['welcome', /\bbienvenue\b|\baccueil|\bsouhaite(?:r)? la bienvenue/],
  ['leave', /\bau revoir\b|\bd[ée]part\b|\bquitte\b/],
  ['poll', /\bsondage\b|\bvote\b/],
  ['rules', /\br[eè]gles?\b/],
  ['embed', /\bembed\b/],
  ['help', /\bhelp\b|\baide\b|\bliste des commandes\b/],
  ['uptime', /\buptime\b|\bstatut du bot\b|\bdepuis quand\b/],
  ['warn', /\baverti|\bwarn\b/],
  ['notify', /\bpr[ée]vien|\bpr[ée]venir|\bnotifi|\bpr[ée]venu/],
  ['announce', /\bannonce\b|\bcommuniqu/],
  ['ticket', /\bticket\b|\bsupport\b/],
  ['giveaway', /\bconcours\b|\bgiveaway\b/],
  ['counter', /\bcompteur\b|\bnombre de membres\b|\bstatistiques?\b|\bstats\b/],
  ['reminder', /\brappel|\bme rappeler\b/],
  ['ban', /\bban(?:nir|ni)?\b/],
  ['kick', /\bkick\b|\bexpuls/],
  ['mute', /\bmute\b|\btimeout\b|\bexclu(?:re|sion)?\b|\bmuet\b/],
  ['dm', /\bmp\b|\bmessage priv[ée]\b|\bpriv[ée]\b|\bdm\b/],
  ['purge', /\bpurge\b|\bclear\b|\bsupprime(?:r)? les messages\b|\bnettoy/],
  ['button', /\bbouton\b|\bbutton\b/],
  ['role', /\br[oô]le\b|\bgrade\b/],
  ['react', /\br[ée]action|\breact\b|\br[ée]agi/],
  ['say', /\bdis\b|\br[ée]p[èe]te\b|\br[ée]p[ée]ter\b|\brenvoie\b/],
  ['reply', /\br[ée]pond/],
];

const tpl = (parts) => '`' + parts.join('') + '`';
const v = (expr) => '${' + expr + '}';
const js = (value) => JSON.stringify(String(value ?? ''));

// Discord n'accepte que des minuscules sans accent pour le nom d'une commande.
const commandSlug = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9_-]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 32) || 'script';

function dataLiteral({ name, description, options }) {
  const lines = ['  data: {', `    name: ${js(name)},`, `    description: ${js(description)},`];
  if (options.length) {
    lines.push('    options: [');
    for (const option of options) {
      lines.push(`      { name: ${js(option.name)}, description: ${js(option.description)}, type: ${option.type}${option.required ? ', required: true' : ''} },`);
    }
    lines.push('    ],');
  }
  lines.push('  },');
  return lines.join('\n');
}

function composeLocalScript(facts, mode) {
  const { lower } = facts;
  const actions = new Set(ACTION_TESTS.filter(([, test]) => test.test(lower)).map(([key]) => key));
  const steps = [];
  const options = [];
  const needs = [];
  const declared = new Set();
  let usesSalon = false;

  // Deux actions peuvent créer la même variable : on numérote la seconde.
  const uniq = (base) => {
    let name = base;
    let index = 2;
    while (declared.has(name)) name = `${base}${index++}`;
    declared.add(name);
    return name;
  };

  const salonName = facts.salon || 'general';
  const author = mode === 'slash' ? 'interaction.user' : mode === 'message' ? 'message.author' : mode === 'event' ? 'member?.user' : 'client.user';
  const guildName = 'guild?.name || "le serveur"';

  const salonDecl = () => {
    usesSalon = true;
    if (mode === 'slash') return `const salon = guild.channels.cache.find((c) => c.name === ${js(salonName)}) || interaction.channel;`;
    if (mode === 'message') return `const salon = message.guild.channels.cache.find((c) => c.name === ${js(salonName)}) || message.channel;`;
    return `const salon = guild.channels.cache.find((c) => c.name === ${js(salonName)}) || channel;\nif (!salon) return log(${js(`Salon « ${salonName} » introuvable.`)});`;
  };

  const replyTo = (expr) => {
    if (mode === 'slash') return `await interaction.reply({ content: ${expr}, ephemeral: true });`;
    if (mode === 'message') return `await message.reply(${expr});`;
    return `await salon.send(${expr});`;
  };

  const add = (describe, lines) => steps.push({ describe, lines });

  // Actions qui répondent déjà : inutile d'ajouter une réponse générique.
  const ANSWERING = ['help', 'uptime', 'ping', 'avatar', 'info', 'poll', 'say', 'counter', 'rules', 'embed', 'announce', 'giveaway', 'warn', 'ticket'];
  const SENDING = ['welcome', 'leave', 'announce', 'embed', 'poll', 'giveaway', 'rules', 'counter', 'ticket'];

  if (actions.has('ping')) {
    add('répond « pong » avec la latence du bot', [replyTo(tpl(['🏓 Pong ! Latence : ', v('client.ws.ping'), ' ms']))]);
  }

  if (actions.has('avatar')) {
    const target = mode === 'slash' ? 'interaction.options.getUser("membre") || interaction.user' : mode === 'message' ? 'message.mentions.users.first() || message.author' : author;
    const send = mode === 'slash' ? 'await interaction.reply' : mode === 'message' ? 'await message.reply' : 'await salon.send';
    if (mode === 'slash') options.push({ name: 'membre', description: 'Quel membre ? (toi par défaut)', type: 6 });
    const cible = uniq('cible');
    const image = uniq('image');
    add('affiche la photo de profil', [
      `const ${cible} = ${target};`,
      `const ${image} = ${cible}.displayAvatarURL({ size: 512 });`,
      `${send}({ embeds: [{ title: ${tpl(['Avatar de ', v(`${cible}.username`)])}, image: { url: ${image} }, color: 0x7c5cff }] });`,
    ]);
  }

  if (actions.has('info')) {
    const target = mode === 'slash' ? 'interaction.options.getUser("membre") || interaction.user' : mode === 'message' ? 'message.mentions.users.first() || message.author' : author;
    const send = mode === 'slash' ? 'await interaction.reply' : mode === 'message' ? 'await message.reply' : 'await salon.send';
    if (mode === 'slash') options.push({ name: 'membre', description: 'Quel membre ? (toi par défaut)', type: 6 });
    const cible = uniq('cible');
    add('affiche la fiche d’un membre', [
      `const ${cible} = ${target};`,
      `${send}({ embeds: [{ title: ${tpl(['Fiche de ', v(`${cible}.username`)])}, description: ${tpl(['Compte créé le ', v(`${cible}.createdAt.toLocaleDateString("fr-FR")`), '.'])}, color: 0x7c5cff }] });`,
    ]);
  }

  if (actions.has('welcome')) {
    if (mode === 'event') {
      add('souhaite la bienvenue aux nouveaux membres', [
        `await salon.send(${tpl(['👋 Bienvenue ', v('member'), ' sur **', v(guildName), '** ! Pense à lire les règles.'])});`,
      ]);
    } else {
      add('souhaite la bienvenue', [replyTo(tpl(['👋 Bienvenue ', v(author), ' !']))]);
    }
  }

  if (actions.has('leave')) {
    if (mode === 'event') {
      add('prévient quand un membre part', [
        `await salon.send(${tpl(['😢 ', v('member?.user.username || "Un membre"'), ' a quitté le serveur.'])});`,
      ]);
    } else {
      add('prévient quand un membre part', [replyTo(tpl(['😢 ', v(author), ' a quitté le serveur.']))]);
    }
  }

  if (actions.has('poll')) {
    options.push({ name: 'question', description: 'La question du sondage', type: 3, required: true });
    const question = mode === 'slash'
      ? 'interaction.options.getString("question")'
      : mode === 'message'
        ? 'message.content.slice(message.content.indexOf(" ") + 1)'
        : js(facts.quoted || 'Sondage');
    const message = uniq('message');
    add('lance un sondage oui / non avec les réactions ✅ et ❌', [
      `const question = ${question};`,
      `const ${message} = await salon.send(${tpl(['📊 ', v('question || "Sondage"')])});`,
      `await ${message}.react('✅');`,
      `await ${message}.react('❌');`,
      mode === 'slash' ? `await interaction.reply({ content: 'Sondage envoyé !', ephemeral: true });` : '',
    ].filter(Boolean));
  }

  if (actions.has('rules')) {
    add('envoie les règles du serveur en embed', [
      `await salon.send({ embeds: [{ title: '📜 Règles du serveur', description: ${js('1. Respecte tout le monde.\n2. Pas de spam ni de publicité.\n3. Amuse-toi bien !')}, color: 0x7c5cff }] });`,
      mode === 'slash' ? `await interaction.reply({ content: 'Règles envoyées !', ephemeral: true });` : '',
    ].filter(Boolean));
  }

  if (actions.has('embed') && !actions.has('rules')) {
    add('envoie un embed', [
      `await salon.send({ embeds: [{ description: ${js(facts.quoted || 'Écris ici le texte de ton embed.')}, color: 0x7c5cff }] });`,
      mode === 'slash' ? `await interaction.reply({ content: 'Embed envoyé !', ephemeral: true });` : '',
    ].filter(Boolean));
  }

  if (actions.has('help')) {
    add('liste les commandes du bot', [
      replyTo(js('Voici mes commandes : /ping, /avatar, /sondage, /role, /help.')),
    ]);
  }

  if (actions.has('uptime')) {
    add('affiche depuis combien de temps le bot tourne', [
      replyTo(tpl(['⏱️ En ligne depuis ', v('Math.floor((client.uptime || 0) / 60000)'), ' minutes.'])),
    ]);
  }

  if (actions.has('warn') && mode === 'slash') {
    options.push({ name: 'membre', description: 'Qui avertir ?', type: 6, required: true });
    options.push({ name: 'raison', description: 'Pourquoi ?', type: 3 });
    add('avertit un membre', [
      `const membre = interaction.options.getMember("membre");`,
      `if (!membre) return interaction.reply({ content: 'Choisis un membre du serveur.', ephemeral: true });`,
      `const raison = interaction.options.getString("raison") || 'Aucune raison donnée.';`,
      `await membre.send(${tpl(['⚠️ Tu as reçu un avertissement : ', v('raison')])}).catch(() => {});`,
      `await interaction.reply({ content: ${tpl(['⚠️ ', v('membre.user.tag'), ' a été averti.'])}, ephemeral: true });`,
    ]);
  }

  if (actions.has('notify') && !actions.has('warn') && !SENDING.some((key) => actions.has(key))) {
    add('prévient dans le salon', [
      `await salon.send(${js(facts.quoted || 'Un événement vient d’arriver sur le serveur.')});`,
    ]);
  }

  if (actions.has('announce')) {
    add('publie une annonce dans le salon', [
      `await salon.send({ content: ${js(facts.quoted || 'Voici une annonce importante !')} });`,
      mode === 'slash' ? `await interaction.reply({ content: 'Annonce publiée !', ephemeral: true });` : '',
    ].filter(Boolean));
  }

  if (actions.has('ticket')) {
    const fil = uniq('fil');
    add('ouvre un ticket privé avec la personne', [
      `const ${fil} = await interaction.channel.threads.create({ name: ${tpl(['ticket-', v('interaction.user.username')])}, autoArchiveDuration: 1440 });`,
      `await ${fil}.members.add(interaction.user.id);`,
      `await interaction.reply({ content: ${tpl(['🎫 Ton ticket est ouvert : ', v(fil)])}, ephemeral: true });`,
    ]);
  }

  if (actions.has('giveaway')) {
    options.push({ name: 'prix', description: 'Ce qu’on peut gagner', type: 3, required: true });
    const message = uniq('message');
    add('lance un concours avec la réaction 🎉', [
      `const prix = ${mode === 'slash' ? 'interaction.options.getString("prix")' : js(facts.quoted || 'un cadeau')};`,
      `const ${message} = await salon.send(${tpl(['🎉 **Concours !** Réagis avec 🎉 pour participer. Prix : ', v('prix')])});`,
      `await ${message}.react('🎉');`,
      mode === 'slash' ? `await interaction.reply({ content: 'Concours lancé !', ephemeral: true });` : '',
    ].filter(Boolean));
  }

  if (actions.has('counter')) {
    const text = tpl(['👥 ', v('guild.memberCount'), ' membres sur **', v('guild.name'), '**']);
    if (mode === 'task') add('publie le nombre de membres à intervalle régulier', [`await salon.send(${text});`]);
    else add('affiche le nombre de membres du serveur', [replyTo(text)]);
  }

  // « tous les jours à 18h » n'est pas un rappel différé : la tâche tourne déjà seule.
  const dailyReminder = ['task', 'schedule'].includes(mode) && /tous les jours|chaque (jour|matin|soir|semaine)|\b\d{1,2}\s*h\b/.test(facts.lower);
  if (actions.has('reminder') && dailyReminder) {
    add('envoie le rappel à chaque passage', [`await salon.send(${tpl(['⏰ Rappel du jour !'])});`]);
  } else if (actions.has('reminder')) {
    const minutes = Math.max(1, Math.round((facts.ms || 600000) / 60000));
    if (mode === 'slash') options.push({ name: 'minutes', description: 'Dans combien de minutes ?', type: 4 });
    const delay = uniq('minutes');
    add(`pose un rappel (${minutes} minutes)`, [
      `const ${delay} = ${mode === 'slash' ? `interaction.options.getInteger("minutes")` : minutes} || ${minutes};`,
      mode === 'slash' ? `await interaction.reply({ content: ${tpl(['⏰ Je te rappelle dans ', v(delay), ' minutes.'])}, ephemeral: true });` : '',
      `setTimeout(() => {`,
      mode === 'slash'
        ? `  interaction.followUp(${tpl(['⏰ C’est l’heure ! (', v(delay), ' minutes écoulées)'])}).catch(() => {});`
        : mode === 'message'
          ? `  message.channel.send(${tpl(['⏰ Rappel : ', v(delay), ' minutes écoulées !'])}).catch(() => {});`
          : `  salon.send(${tpl(['⏰ Rappel : ', v(delay), ' minutes écoulées !'])}).catch(() => {});`,
      `}, ${delay} * 60000);`,
    ].filter(Boolean));
  }

  if (actions.has('ban')) {
    options.push({ name: 'membre', description: 'Qui bannir ?', type: 6, required: true });
    add('bannit un membre', [
      `const membre = interaction.options.getMember("membre");`,
      `if (!membre) return interaction.reply({ content: 'Choisis un membre du serveur.', ephemeral: true });`,
      `await membre.ban({ reason: ${tpl(['Banni par ', v('interaction.user.tag')])} });`,
      `await interaction.reply({ content: ${tpl(['🔨 ', v('membre.user.tag'), ' a été banni.'])}, ephemeral: true });`,
    ]);
  }

  if (actions.has('kick')) {
    options.push({ name: 'membre', description: 'Qui expulser ?', type: 6, required: true });
    add('expulse un membre', [
      `const membre = interaction.options.getMember("membre");`,
      `if (!membre) return interaction.reply({ content: 'Choisis un membre du serveur.', ephemeral: true });`,
      `await membre.kick(${js('Expulsé par la commande du bot.')});`,
      `await interaction.reply({ content: ${tpl(['👢 ', v('membre.user.tag'), ' a été expulsé.'])}, ephemeral: true });`,
    ]);
  }

  if (actions.has('mute')) {
    const minutes = Math.max(1, Math.round((facts.ms || 600000) / 60000));
    options.push({ name: 'membre', description: 'Qui rendre muet ?', type: 6, required: true });
    add(`rend un membre muet ${minutes} minutes`, [
      `const membre = interaction.options.getMember("membre");`,
      `if (!membre) return interaction.reply({ content: 'Choisis un membre du serveur.', ephemeral: true });`,
      `await membre.timeout(${minutes} * 60000, ${js('Exclusion temporaire demandée par la commande.')});`,
      `await interaction.reply({ content: ${tpl(['🔇 ', v('membre.user.tag'), ` est muet pendant ${minutes} minutes.`])}, ephemeral: true });`,
    ]);
  }

  if (actions.has('dm')) {
    options.push({ name: 'membre', description: 'Qui prévenir en message privé ?', type: 6 });
    add('envoie un message privé', [
      `const membre = interaction.options.getMember("membre") || interaction.member;`,
      `try {`,
      `  await membre.send(${js(facts.quoted || 'Coucou ! Message envoyé par le bot.')});`,
      `  await interaction.reply({ content: 'Message privé envoyé !', ephemeral: true });`,
      `} catch {`,
      `  await interaction.reply({ content: 'Impossible d’envoyer un MP à cette personne.', ephemeral: true });`,
      `}`,
    ]);
  }

  if (actions.has('purge')) {
    options.push({ name: 'nombre', description: 'Combien de messages supprimer ?', type: 4 });
    add('supprime des messages du salon', [
      `const nombre = interaction.options.getInteger("nombre") || 10;`,
      `await interaction.channel.bulkDelete(nombre, true);`,
      `await interaction.reply({ content: ${tpl(['🧹 ', v('nombre'), ' messages supprimés.'])}, ephemeral: true });`,
    ]);
  }

  if (actions.has('button') && facts.role) {
    add(`envoie un panneau avec un bouton pour le rôle ${facts.role}`, [
      `await salon.send({`,
      `  content: 'Clique sur le bouton pour obtenir le rôle !',`,
      `  components: [{ type: 1, components: [{ type: 2, style: 3, label: ${js(facts.role)}, custom_id: ${js(`role:${facts.role}`)} }] }],`,
      `});`,
      mode === 'slash' ? `await interaction.reply({ content: 'Panneau envoyé !', ephemeral: true });` : '',
    ].filter(Boolean));
  } else if (actions.has('role')) {
    if (!facts.role) {
      needs.push('role');
    } else {
      const target = mode === 'slash'
        ? 'interaction.options.getMember("membre") || interaction.member'
        : mode === 'message'
          ? 'message.member'
          : mode === 'event'
            ? 'member'
            : 'guild.members.me';
      if (mode === 'slash') options.push({ name: 'membre', description: 'À qui donner le rôle ? (toi par défaut)', type: 6 });
      const missingRole = js(`Rôle « ${facts.role} » introuvable.`);
      const doneRole = js(`Rôle « ${facts.role} » ajouté !`);
      const membre = uniq('membre');
      const roleVar = uniq('role');
      add(`donne le rôle ${facts.role}`, [
        `const ${membre} = ${target};`,
        `const ${roleVar} = guild.roles.cache.find((r) => r.name.toLowerCase() === ${js(facts.role.toLowerCase())});`,
        mode === 'slash'
          ? `if (!${roleVar}) return interaction.reply({ content: ${missingRole}, ephemeral: true });`
          : mode === 'message'
            ? `if (!${roleVar}) return message.reply(${missingRole});`
            : `if (!${roleVar}) return log(${missingRole});`,
        `await ${membre}.roles.add(${roleVar});`,
        mode === 'slash'
          ? `await interaction.reply({ content: ${doneRole}, ephemeral: true });`
          : mode === 'message'
            ? `await message.reply(${doneRole});`
            : `await salon.send(${doneRole});`,
      ]);
    }
  }

  if (actions.has('react') && !actions.has('poll') && !actions.has('giveaway')) {
    if (mode === 'message') {
      add(`ajoute la réaction ${facts.emoji} au message`, [`await message.react(${js(facts.emoji)});`]);
    } else {
      const message = uniq('message');
      add(`ajoute la réaction ${facts.emoji} au message`, [
        `const ${message} = await salon.send(${js(facts.quoted || 'Réagis à ce message !')});`,
        `await ${message}.react(${js(facts.emoji)});`,
      ]);
    }
  }

  if (actions.has('say')) {
    if (mode === 'slash') {
      options.push({ name: 'texte', description: 'Ce que le bot doit répéter', type: 3, required: true });
      add('répète le texte donné', [`await interaction.reply({ content: interaction.options.getString("texte") });`]);
    } else if (mode === 'message') {
      add('répète le message', [`await message.reply(message.content);`]);
    } else {
      add('publie un message', [`await salon.send(${js(facts.quoted || 'Message du bot.')});`]);
    }
  }

  if (actions.has('reply') && !ANSWERING.some((key) => actions.has(key))) {
    const text = facts.answerText || facts.quoted || 'Coucou !';
    add('répond avec le texte demandé', [replyTo(js(text.replace(/[.!?]+$/, '').trim() || 'Coucou !'))]);
  }

  if (!steps.length) {
    if (mode === 'task') {
      add('publie un message à intervalle régulier', [`await salon.send(${js(facts.quoted || 'Le bot est toujours là !')});`]);
    } else if (mode === 'event') {
      add('réagit à un événement du serveur', [`await salon.send(${js(facts.quoted || 'Un événement vient d’arriver sur le serveur.')});`]);
    } else if (facts.salon) {
      // « envoie un message dans #annonces » : on poste dans le salon demandé.
      add(`envoie un message dans le salon ${facts.salon}`, [`await salon.send(${js(facts.quoted || 'Message du bot.')});`]);
    } else {
      add('répond avec un message', [replyTo(js(facts.quoted || 'Coucou ! Le bot te répond.'))]);
    }
  }

  const uniqueOptions = options.filter((option, index) => options.findIndex((other) => other.name === option.name) === index);
  const description = steps.map((step) => step.describe).join(', ').slice(0, 96);
  const name = commandSlug(facts.commandName);
  const head = mode === 'slash'
    ? `module.exports = {\n${dataLiteral({ name, description: description.charAt(0).toUpperCase() + description.slice(1) + '.', options: uniqueOptions })}\n  async execute({ interaction, guild, client }) {`
    : mode === 'message'
      ? `module.exports = {\n  match: ${js(facts.keyword || 'bonjour')},\n  async execute({ message, guild, client }) {`
      : mode === 'event'
        ? `module.exports = {\n  event: ${js(facts.event || 'guildMemberAdd')},\n  async execute({ member, message, guild, client, channel, log }) {`
        : `module.exports = {\n  every: ${facts.every || 30},\n  async execute({ client, guild, channel, log }) {`;

  const body = [];
  const touchesSalon = steps.some((step) => step.lines.some((line) => /(^|[^.\w])salon\./.test(line)));
  if (touchesSalon || usesSalon) body.push(...salonDecl().split('\n'));
  for (const step of steps) body.push(...step.lines);
  const code = [head, ...body.map((line) => `    ${line}`), '  },', '};'].join('\n');

  return { code, description, needs, steps: steps.map((step) => step.describe) };
}

// Actions qui fonctionnent telles quelles dans un script d'événement.
const EVENT_SAFE_ACTIONS = new Set(['welcome', 'leave', 'react', 'announce', 'embed', 'counter', 'reply', 'say', 'rules']);

function inferScriptMode(facts, current) {
  const mode = current || 'slash';
  if (mode !== 'slash') return mode;
  const actions = ACTION_TESTS.filter(([, test]) => test.test(facts.lower)).map(([key]) => key);
  if (facts.every) return 'task';
  if (facts.event && /\b(quand|si|lorsqu|chaque fois)\b/i.test(facts.lower)) {
    // Les actions réservées aux commandes (ban, mp, rôle…) resteraient cassées : on ne bascule pas.
    return actions.some((action) => !EVENT_SAFE_ACTIONS.has(action)) ? mode : 'event';
  }
  if (facts.keyword && /\b(quand|si|lorsqu)\b/i.test(facts.lower) && !facts.commandName) return 'message';
  return mode;
}

export function localCodingReply({ script = {}, message = '', answers = {}, history = [] } = {}) {
  const meta = scriptMode(script.mode);
  // Les réponses arrivent souvent dans un second message : on relit la demande
  // précédente pour retrouver ce qui était visé.
  const previous = (Array.isArray(history) ? history : [])
    .filter((entry) => entry?.role !== 'assistant')
    .map((entry) => String(entry?.text || ''))
    .join(' ');
  const facts = parseCodingRequest(`${previous} ${String(message || '')}`.trim(), answers);
  const mode = inferScriptMode(facts, script.mode);
  const composed = composeLocalScript(facts, mode);

  if (composed.needs.length) {
    const labels = {
      role: { key: 'role', label: 'Nom exact du rôle à donner', placeholder: 'Membre' },
    };
    return {
      reply: 'Il me manque juste le **nom du rôle** pour écrire le script : comment s’appelle-t-il ?',
      questions: composed.needs.map((key) => labels[key] || { key, label: key, placeholder: '' }),
      code: script.code || meta.starter,
      source: 'local',
    };
  }

  const switched = mode !== (script.mode || 'slash');
  // Nom et déclencheur suivent la façon retenue : en tâche répétée, un texte cité
  // ne doit pas devenir un mot-clé.
  const eventName = facts.event === 'guildMemberAdd'
    ? 'Bienvenue'
    : facts.event === 'guildMemberRemove'
      ? 'Départs'
      : '';
  const suggestedName = mode === 'slash' && facts.commandName
    ? `/${facts.commandName}`
    : mode === 'message' && facts.keyword
      ? `Mot-clé ${facts.keyword}`
      : mode === 'event'
        ? eventName || 'Événement du serveur'
        : mode === 'task'
          ? 'Tâche planifiée'
          : '';
  const suggestedTrigger = mode === 'slash'
    ? facts.commandName
    : mode === 'message'
      ? facts.keyword
      : mode === 'event'
        ? facts.event
        : mode === 'task' && facts.every
          ? String(facts.every)
          : '';
  // Un événement demandé en mode « commande slash » ne se déclencherait jamais tout seul.
  const eventHint = !switched && (script.mode || 'slash') === 'slash' && facts.event && /\b(quand|si|lorsqu)\b/i.test(facts.lower)
    ? ' Attention : ta demande parle d’un événement du serveur — choisis « Événement du serveur » dans Façon pour que le script se déclenche tout seul.'
    : '';
  return {
    reply: `Script écrit sans IA : ${composed.steps.join(', ')}.${switched ? ` Façon passée à « ${scriptMode(mode).label} » pour coller à ta demande.` : ''}${eventHint} Vérifie le code puis enregistre.`,
    questions: [],
    code: composed.code,
    mode,
    name: suggestedName,
    trigger: suggestedTrigger,
    source: 'local',
  };
}

export async function codingAssist({ botName = 'KyllBot', script = {}, message = '', answers = {}, history = [], servers = [], ai = {} } = {}) {
  const meta = scriptMode(script.mode);
  const fallbackCode = script.code || meta.starter;
  if (String(process.env.AI_BUILDER || 'auto').toLowerCase() === 'local') {
    return localCodingReply({ script, message, answers, history });
  }
  const raw = await chatComplete({
    messages: codingMessages({ botName, script, message, answers, history, servers }),
    maxTokens: 2200,
    temperature: 0.3,
    json: true,
    model: ai?.model || '',
    provider: ai?.provider || '',
    apiKey: ai?.key || '',
    timeoutMs: 30000,
  }).catch(() => null);
  if (!raw) return localCodingReply({ script, message, answers, history });
  const parsed = parseCodingReply(raw, fallbackCode);
  if (!parsed.reply) parsed.reply = 'Voici le script mis à jour.';
  return { ...parsed, source: 'ai' };
}
