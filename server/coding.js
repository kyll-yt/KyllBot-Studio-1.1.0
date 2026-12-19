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
  "code": "le script complet, prêt à coller"
}
Règles :
- questions est vide [] si tu as tout ce qu'il faut.
- Pose au maximum 3 questions, seulement pour des infos indispensables (nom du salon, nom du rôle, identifiant du serveur, mot-clé, heure).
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
  return {
    reply: String(data.reply || '').trim().slice(0, 1200),
    questions,
    code: typeof data.code === 'string' && data.code.trim() ? data.code.slice(0, MAX_CODE) : fallbackCode,
  };
}

// Repli sans IA : le script est construit à partir de mots-clés, et les
// informations manquantes deviennent des questions.
const STOPWORDS = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'mon', 'mes', 'ton', 'tes', 'son', 'ses', 'dans', 'pour', 'avec', 'qui', 'que', 'quoi', 'est', 'sur', 'pas', 'plus', 'aux', 'et', 'ou']);
const LOCAL_RECIPES = [
  {
    test: /bienvenue|accueil|arriv/,
    event: 'guildMemberAdd',
    code: (salon) => `module.exports = {
  event: 'guildMemberAdd',
  async execute({ member }) {
    const salon = member.guild.channels.cache.find((c) => c.name === '${salon}');
    if (!salon) return;
    await salon.send(\`Bienvenue \${member} sur \${member.guild.name} ! 🎉\`);
  },
};`,
    needs: ['salon'],
    reply: 'Le script souhaite la bienvenue aux nouveaux membres dans le salon indiqué.',
  },
  {
    test: /au revoir|départ|depart|quitte/,
    event: 'guildMemberRemove',
    code: (salon) => `module.exports = {
  event: 'guildMemberRemove',
  async execute({ member }) {
    const salon = member.guild.channels.cache.find((c) => c.name === '${salon}');
    if (!salon) return;
    await salon.send(\`\${member.user.username} a quitté le serveur.\`);
  },
};`,
    needs: ['salon'],
    reply: 'Le script prévient le serveur quand un membre part.',
  },
  {
    test: /r[oô]le|grade/,
    code: (role) => `module.exports = {
  data: { name: 'donner-role', description: 'Ajoute le rôle ${role} à la personne.' },
  async execute({ interaction, guild }) {
    const role = guild.roles.cache.find((r) => r.name.toLowerCase() === '${role}'.toLowerCase());
    if (!role) return interaction.reply({ content: 'Rôle introuvable.', ephemeral: true });
    await interaction.member.roles.add(role);
    await interaction.reply({ content: 'Rôle ajouté !', ephemeral: true });
  },
};`,
    needs: ['role'],
    reply: 'Le script ajoute le rôle demandé à la personne qui lance la commande.',
  },
  {
    test: /r[eè]gle|embed/,
    code: (salon) => `module.exports = {
  data: { name: 'regles', description: 'Rappelle les règles du serveur.' },
  async execute({ interaction, guild }) {
    const salon = guild.channels.cache.find((c) => c.name === '${salon}') || interaction.channel;
    await salon.send({
      embeds: [{
        title: '📜 Règles du serveur',
        description: '1. Respecte tout le monde.\\n2. Pas de spam ni de publicité.\\n3. Amuse-toi bien !',
        color: 0x7c5cff,
      }],
    });
    await interaction.reply({ content: 'Règles envoyées !', ephemeral: true });
  },
};`,
    needs: ['salon'],
    reply: 'Le script envoie un embed avec les règles dans le salon indiqué.',
  },
  {
    test: /sondage|vote/,
    code: (salon) => `module.exports = {
  data: { name: 'sondage', description: 'Crée un sondage oui / non.' },
  async execute({ interaction, guild }) {
    const question = interaction.options.getString('question');
    const salon = guild.channels.cache.find((c) => c.name === '${salon}') || interaction.channel;
    const message = await salon.send(\`📊 \${question}\`);
    await message.react('✅');
    await message.react('❌');
    await interaction.reply({ content: 'Sondage envoyé !', ephemeral: true });
  },
};`,
    needs: ['salon'],
    reply: 'Le script envoie un sondage avec les réactions ✅ et ❌.',
  },
  {
    test: /compte|compteur|statistique|stats/,
    code: () => `module.exports = {
  every: 30,
  async execute({ guild, log }) {
    const salon = guild.channels.cache.find((c) => c.name === 'statistiques');
    if (!salon) return log('Salon statistiques introuvable.');
    await salon.send(\`👥 \${guild.memberCount} membres sur \${guild.name}.\`);
  },
};`,
    needs: [],
    reply: 'Le script publie le nombre de membres toutes les 30 minutes.',
  },
];

export function localCodingReply({ script = {}, message = '', answers = {}, history = [] } = {}) {
  // Les réponses arrivent souvent dans un second message : on relit la demande
  // précédente pour retrouver le modèle visé.
  const previous = (Array.isArray(history) ? history : [])
    .filter((entry) => entry?.role !== 'assistant')
    .map((entry) => String(entry?.text || ''))
    .join(' ');
  const flat = `${previous} ${String(message || '')}`.toLowerCase();
  const meta = scriptMode(script.mode);
  const recipe = LOCAL_RECIPES.find((entry) => entry.test.test(flat)) || null;
  if (!recipe) {
    return {
      reply: `Je n’ai pas de modèle exact pour cette demande. Je te laisse le modèle « ${meta.label} » : décris ce que le bot doit faire et je le complète, ou demande-moi un exemple (bienvenue, rôle, sondage, statistiques).`,
      questions: [],
      code: script.code || meta.starter,
      source: 'local',
    };
  }
  // Si le nom du salon ou du rôle est déjà dans la phrase, inutile de le redemander.
  const guessed = {};
  const salonMatch = flat.match(/salon\s+#?([a-z0-9_-]{2,32})/) || flat.match(/dans\s+#([a-z0-9_-]{2,32})/);
  if (salonMatch && !STOPWORDS.has(salonMatch[1])) guessed.salon = salonMatch[1];
  const roleMatch = flat.match(/r[oô]le\s+(?:de\s+|du\s+|des\s+|d['’])?([a-z0-9_-]{2,32})/);
  if (roleMatch && !STOPWORDS.has(roleMatch[1])) guessed.role = roleMatch[1];
  const filled = { ...guessed, ...Object.fromEntries(Object.entries(answers).filter(([, value]) => String(value || '').trim())) };
  const missing = recipe.needs.filter((key) => !String(filled[key] || '').trim());
  if (missing.length) {
    const labels = {
      salon: { key: 'salon', label: 'Nom du salon (sans #)', placeholder: 'bienvenue' },
      role: { key: 'role', label: 'Nom exact du rôle', placeholder: 'Membre' },
    };
    return {
      reply: `Presque : il me manque ${missing.length > 1 ? 'deux informations' : 'une information'} pour écrire le script complet.`,
      questions: missing.map((key) => labels[key] || { key, label: key, placeholder: '' }),
      code: script.code || meta.starter,
      source: 'local',
    };
  }
  const value = String(filled.salon || filled.role || '').replace(/^#/, '');
  return {
    reply: `${recipe.reply} Vérifie le code puis enregistre : le studio contrôle la syntaxe avant de garder le script.`,
    questions: [],
    code: recipe.code(value),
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
