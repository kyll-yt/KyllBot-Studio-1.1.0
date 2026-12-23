import { BLOCKS, OPERATORS, PING_TARGETS, TRIGGERS } from './flows.js';
import { AUTOMATION_KEYS, AUTOMATION_LABELS, AUTOMATION_TYPES } from './flow-ai.js';
import { PLANS } from './plans.js';
import { TEMPLATE_KINDS, TEMPLATE_STATUSES } from './templates.js';

/**
 * Catalogue des capacités du studio, construit à partir des vraies listes du
 * code (blocs, déclencheurs, automatisations, limites, modèles).
 * Les assistants IA le lisent pour ne jamais proposer une fonctionnalité qui
 * n'existe pas, et l'endpoint /api/ai/manifest le sert aux bots.
 */
export function buildCapabilities({ version = '' } = {}) {
  const blocks = Object.entries(BLOCKS).map(([type, meta]) => ({
    type,
    label: meta.label,
    group: meta.group,
  }));
  const groups = [...new Set(blocks.map((block) => block.group))];

  return {
    name: 'KyllBot Studio',
    version,
    language: 'fr',
    generatedAt: new Date().toISOString(),
    purpose:
      'Studio no-code pour créer des bots Discord, des flux 2D, des automatisations, des formations et des modèles partagés.',
    rules: [
      'Ne propose jamais une fonctionnalité absente de ce manifeste.',
      'Un flux se déclenche (déclencheur) puis exécute des blocs dans l’ordre.',
      'Une commande slash répond un texte, un embed ou des variantes.',
      'Les textes utilisent {user} et {server} pour les commandes, et {{user.mention}}, {{user.name}}, {{user.avatar}}, {{server.name}}, {{message}}, {{ping}} dans les flux.',
      'Les crédits servent à acheter des plans, des options et des modèles. Aucun paiement par carte n’est demandé dans un modèle.',
    ],
    studio: {
      sections: [
        { key: 'dashboard', label: 'Vue d’ensemble', role: 'compteurs, activité récente, récompense quotidienne' },
        { key: 'bots', label: 'Mes bots', role: 'créer un bot, coller son token, commandes, flux, automatisations, messages, scripts, salon Discord' },
        { key: 'courses', label: 'Formations', role: 'modules, leçons, quiz, certificats, apprenants' },
        { key: 'learners', label: 'Apprenants', role: 'suivi de progression et de score' },
        { key: 'templates', label: 'Modèles', role: 'créer, installer, publier et acheter des modèles (vérification anti-arnaque incluse)' },
        { key: 'stats', label: 'Statistiques', role: 'exécutions réelles des commandes et des flux, activité par bot' },
        { key: 'team', label: 'Équipe', role: 'membres avec accès au studio' },
        { key: 'feedback', label: 'Avis & idées', role: 'suggestions et notes' },
        { key: 'api', label: 'API & webhooks', role: 'clés d’API, webhooks sortants' },
        { key: 'billing', label: 'Facturation', role: 'plans, crédits, boutique' },
        { key: 'settings', label: 'Paramètres', role: 'apparence, fuseau, langue, sécurité' },
        { key: 'docs', label: 'Documents', role: 'guide utilisateur' },
      ],
    },
    bot: {
      fields: ['name', 'description', 'prefix', 'color', 'tags', 'token'],
      commands: {
        fields: ['name', 'description', 'response', 'embed{title,description,color,footer}', 'cooldown', 'enabled', 'variants', 'variantMode'],
        placeholders: ['{user}', '{server}'],
        notes: 'Une commande sans réponse ni embed est refusée. Les variantes permettent plusieurs réponses au hasard.',
        limitPerBot: Object.fromEntries(Object.entries(PLANS).map(([plan, entry]) => [plan, entry.limits.commandsPerBot])),
      },
      flows: {
        triggers: Object.entries(TRIGGERS).map(([type, meta]) => ({ type, label: meta.label })),
        pingTargets: Object.entries(PING_TARGETS).map(([type, label]) => ({ type, label })),
        blocks,
        blockGroups: groups,
        blockCount: blocks.length,
        operators: Object.entries(OPERATORS).map(([type, label]) => ({ type, label })),
        variables: ['{{user.mention}}', '{{user.name}}', '{{user.avatar}}', '{{user.roles}}', '{{server.name}}', '{{message}}', '{{ping}}'],
        limits: { blocksPerFlow: 200, buttonsPerMessage: 5, pages: 20, steps: 400 },
      },
      automations: AUTOMATION_TYPES.map((type) => ({
        type,
        label: AUTOMATION_LABELS[type] || type,
        config: AUTOMATION_KEYS[type] || [],
      })),
      otherTabs: ['messages enregistrés', 'messages programmés', 'scripts JavaScript', 'constructeur de serveur', 'salon Discord live'],
    },
    templates: {
      kinds: TEMPLATE_KINDS,
      statuses: TEMPLATE_STATUSES,
      trustLevels: [
        { level: 'safe', label: 'Vérifié', meaning: 'aucun signal d’arnaque détecté' },
        { level: 'caution', label: 'À vérifier', meaning: 'un ou deux signaux : liens externes, mentions générales, sujet sensible' },
        { level: 'danger', label: 'Arnaque probable', meaning: 'publication bloquée : token, mot de passe, paiement réel, raid ou Nitro gratuit' },
      ],
      rules: [
        'La vérification est automatique à la création et à chaque modification du contenu.',
        'Un modèle marqué « Arnaque probable » ne peut pas être publié ni acheté.',
        'Les signaux sont affichés avec leur explication, jamais masqués.',
      ],
    },
    courses: {
      structure: 'formation → modules → leçons (texte, vidéo, quiz, live) → quiz noté → certificat à 100 %',
      fields: ['title', 'description', 'category', 'level', 'status', 'modules', 'quiz'],
    },
    stats: {
      fields: ['bots', 'botsOnline', 'commands', 'executions', 'executions7d', 'flowRuns', 'flowRuns7d', 'topCommands', 'topFlows', 'series', 'perBot', 'learners', 'avgProgress', 'certificates'],
      rules: [
        'Chaque exécution réelle d’une commande ou d’un flux est enregistrée avec sa date et sa source (studio ou Discord).',
        'Un compteur à zéro signifie qu’il n’y a pas encore eu d’exécution, pas que la statistique est cassée.',
      ],
    },
    plans: Object.entries(PLANS).map(([name, entry]) => ({
      name,
      credits: entry.credits,
      limits: entry.limits,
      features: entry.features,
    })),
    ai: {
      assistants: [
        { key: 'template', label: 'Créer un modèle avec l’IA', output: 'bot (commandes) ou formation (modules, leçons, quiz)' },
        { key: 'flow', label: 'Assistant de flux', output: 'déclencheur + blocs' },
        { key: 'automation', label: 'Assistant d’automatisation', output: 'type + réglages' },
        { key: 'server-builder', label: 'Constructeur de serveur', output: 'rôles, catégories, salons, commandes, flux, automatisations, panneaux' },
        { key: 'scripts', label: 'Assistant de code', output: 'script JavaScript pour le bot' },
      ],
      manifest: {
        json: '/api/ai/manifest',
        text: '/api/ai/manifest.txt',
        auth: 'Authorization: Bearer <jeton IA> (créé dans #/ai)',
      },
    },
  };
}

const GROUP_LABELS = {
  message: 'messages',
  gestion: 'gestion',
  logique: 'logique',
  service: 'service',
  technique: 'technique',
  moderation: 'modération',
  interaction: 'interaction',
};

const groupLabel = (group) => GROUP_LABELS[group] || group;

export function capabilitiesAnswer(capabilities = buildCapabilities()) {
  const flows = capabilities.bot.flows;
  const groups = flows.blockGroups.map(
    (group) =>
      `${groupLabel(group)} (${flows.blocks.filter((block) => block.group === group).length})`,
  );
  return [
    'Voici exactement ce que KyllBot Studio sait faire aujourd’hui :',
    `• ${capabilities.studio.sections.length} sections : ${capabilities.studio.sections.map((section) => section.label).join(', ')}.`,
    `• Commandes : nom, description, réponse, embed, cooldown et variantes, avec {user} et {server}.`,
    `• Flux 2D : ${flows.triggers.length} déclencheurs et ${flows.blockCount} blocs répartis en ${groups.join(', ')}.`,
    `• Automatisations : ${capabilities.bot.automations.map((entry) => entry.label).join(', ')}.`,
    '• Modèles partagés (commandes, flux, formation, bot complet) avec vérification anti-arnaque automatique.',
    '• Formations : modules, leçons, quiz et certificats ; statistiques réelles des exécutions.',
    'Si tu veux le détail complet, la page #/ai contient le manifeste exact que lisent les assistants.',
  ].join('\n');
}

function list(value, max = 12) {
  const items = Array.isArray(value) ? value : [];
  return items.slice(0, max).join(', ');
}

/**
 * Résumé compact injecté dans les prompts des assistants IA.
 */
export function capabilitiesPrompt(capabilities = buildCapabilities()) {
  const flows = capabilities.bot.flows;
  const automations = capabilities.bot.automations.map((entry) => entry.label);
  return [
    'CATALOGUE RÉEL DU STUDIO (ne propose rien en dehors) :',
    `- Sections : ${list(capabilities.studio.sections.map((section) => section.label), 14)}.`,
    `- Commandes : nom, description, réponse, embed, cooldown, variantes. Placeholders {user} et {server}.`,
    `- Flux : déclencheurs ${list(flows.triggers.map((trigger) => trigger.type), 14)}.`,
    `- ${flows.blockCount} blocs : ${list(flows.blocks.map((block) => `${block.label} (${block.type})`), 90)}.`,
    `- Variables de flux : ${list(flows.variables, 10)}.`,
    `- Automatisations : ${list(automations, 20)}.`,
    `- Modèles : commandes, flux, formation, bot complet ; statuts test, bêta, public ; vérification anti-arnaque automatique.`,
    `- Formations : modules, leçons, quiz, certificats.`,
    `- Statistiques : exécutions réelles des commandes et des flux, par bot et sur 14 jours.`,
    'Quand une demande sort de ce catalogue, dis-le clairement et propose l’équivalent disponible le plus proche.',
  ].join('\n');
}

export function capabilitiesText(capabilities = buildCapabilities()) {
  const flows = capabilities.bot.flows;
  const lines = [
    `${capabilities.name}${capabilities.version ? ` ${capabilities.version}` : ''} — capacités réelles`,
    '',
    capabilities.purpose,
    '',
    'RÈGLES',
    ...capabilities.rules.map((rule) => `- ${rule}`),
    '',
    'SECTIONS DU SITE',
    ...capabilities.studio.sections.map((section) => `- ${section.label} : ${section.role}`),
    '',
    'COMMANDES',
    `- Champs : ${capabilities.bot.commands.fields.join(', ')}`,
    `- Placeholders : ${capabilities.bot.commands.placeholders.join(', ')}`,
    '',
    'FLUX',
    `- Déclencheurs : ${flows.triggers.map((trigger) => `${trigger.type} (${trigger.label})`).join(', ')}`,
    `- Variables : ${flows.variables.join(', ')}`,
    `- Blocs (${flows.blockCount}) :`,
    ...flows.blockGroups.map(
      (group) =>
        `  * ${group} : ${flows.blocks.filter((block) => block.group === group).map((block) => `${block.label} [${block.type}]`).join(', ')}`,
    ),
    '',
    'AUTOMATISATIONS',
    ...capabilities.bot.automations.map(
      (automation) => `- ${automation.label} [${automation.type}]${automation.config.length ? ` : ${automation.config.join(', ')}` : ''}`,
    ),
    '',
    'MODÈLES ET VÉRIFICATION ANTI-ARNAQUE',
    ...capabilities.templates.trustLevels.map((level) => `- ${level.label} : ${level.meaning}`),
    '',
    'FORMATIONS',
    `- ${capabilities.courses.structure}`,
    '',
    'STATISTIQUES',
    `- Champs : ${capabilities.stats.fields.join(', ')}`,
  ];
  return lines.join('\n');
}
