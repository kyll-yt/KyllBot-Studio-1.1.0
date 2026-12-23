import { newId } from './db.js';
import { defaultDiscordServer } from './discord.js';
import { ensureBotFlows, sanitizeFlow } from './flows.js';

export const TEMPLATE_KINDS = ['commands', 'flow', 'course', 'bot'];
export const TEMPLATE_STATUSES = ['test', 'beta', 'public'];
export const TEMPLATE_PRICE_MAX = 5000;
export const TEMPLATE_NAME_MAX = 60;
export const TEMPLATE_DESCRIPTION_MAX = 240;

const str = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const clone = (value) => JSON.parse(JSON.stringify(value ?? null));
const color = (value) => (/^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : '#7c5cff');

export function ensureTemplates(ws) {
  let changed = false;
  if (!Array.isArray(ws.templates)) {
    ws.templates = [];
    changed = true;
  }
  if (!Array.isArray(ws.templateFavorites)) {
    ws.templateFavorites = [];
    changed = true;
  }
  if (!Array.isArray(ws.templateSales)) {
    ws.templateSales = [];
    changed = true;
  }
  for (const template of ws.templates) {
    if (!TEMPLATE_STATUSES.includes(template.status)) {
      template.status = template.public ? 'public' : 'test';
      changed = true;
    }
    const published = template.status !== 'test';
    if (template.public !== published) {
      template.public = published;
      changed = true;
    }
    if (!Number.isFinite(template.price)) {
      template.price = 0;
      changed = true;
    }
    if (!Number.isFinite(template.uses)) {
      template.uses = 0;
      changed = true;
    }
    if (!Array.isArray(template.buyers)) {
      template.buyers = [];
      changed = true;
    }
  }
  return changed;
}

/* ------------------------------------------------------------------ */
/* instantanés (snapshots)                                             */
/* ------------------------------------------------------------------ */

function commandSnapshot(command) {
  return {
    name: str(command.name, 40),
    description: str(command.description, 100),
    response: str(command.response, 50000),
    embed: clone(command.embed) || { title: '', description: '', color: '#7c5cff', footer: '' },
    enabled: command.enabled !== false,
    cooldown: Math.min(600, Math.max(0, Number(command.cooldown) || 3)),
    variants: clone(command.variants) || [],
    variantMode: Boolean(command.variantMode),
  };
}

export function flowSnapshot(flow) {
  return {
    name: str(flow.name, 60),
    description: str(flow.description, 200),
    enabled: flow.enabled !== false,
    trigger: clone(flow.trigger) || { type: 'command' },
    canvasStyle: flow.canvasStyle || 'dots',
    variables: clone(flow.variables) || [],
    blocks: clone(flow.blocks) || [],
    start: str(flow.start, 40),
  };
}

export function snapshotBot(bot) {
  return {
    name: str(bot.name, 60),
    description: str(bot.description, 240),
    prefix: str(bot.prefix, 4) || '!',
    color: color(bot.color),
    tags: Array.isArray(bot.tags) ? bot.tags.slice(0, 5).map((tag) => str(tag, 24)) : [],
    commands: (bot.commands || []).map(commandSnapshot),
    flows: (ensureBotFlows(bot) || []).map(flowSnapshot),
    automations: (bot.automations || []).map((automation) => ({
      type: str(automation.type, 40),
      label: str(automation.label, 60),
      enabled: Boolean(automation.enabled),
      config: clone(automation.config) || {},
    })),
  };
}

export function snapshotCourse(course) {
  return {
    title: str(course.title, 100),
    description: str(course.description, 400),
    category: str(course.category, 40) || 'Général',
    level: ['Débutant', 'Intermédiaire', 'Avancé'].includes(course.level) ? course.level : 'Débutant',
    modules: (course.modules || []).map((module) => ({
      title: str(module.title, 100),
      lessons: (module.lessons || []).map((lesson) => ({
        title: str(lesson.title, 100),
        type: ['video', 'text', 'quiz', 'live'].includes(lesson.type) ? lesson.type : 'text',
        duration: Math.min(600, Math.max(1, Number(lesson.duration) || 5)),
        content: str(lesson.content, 2000),
      })),
    })),
    quiz: (course.quiz || []).map((question) => ({
      question: str(question.question, 300),
      options: (question.options || []).slice(0, 6).map((option) => str(option, 120)),
      answer: Math.max(0, Number(question.answer) || 0),
      points: Math.min(10, Math.max(1, Number(question.points) || 1)),
    })),
  };
}

/**
 * Construit l'instantané d'un modèle créé directement dans le studio
 * (contenu saisi dans l'éditeur du modèle, sans passer par un bot existant).
 */
export function sanitizeSnapshot(kind, raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const commands = (Array.isArray(source.commands) ? source.commands : [])
    .slice(0, 40)
    .map(commandSnapshot)
    .filter((command) => command.name);

  if (kind === 'commands') return { commands };

  if (kind === 'bot') {
    return {
      name: str(source.name, 60),
      description: str(source.description, 240),
      prefix: str(source.prefix, 4) || '!',
      color: color(source.color),
      tags: [],
      commands,
      flows: [],
      automations: [],
    };
  }

  if (kind === 'flow') {
    const blocks = (Array.isArray(source.blocks) ? source.blocks : [])
      .slice(0, 40)
      .filter((block) => block && typeof block.type === 'string')
      .map((block) => clone(block));
    const trigger = sanitizeFlow({ name: 'modele', trigger: clone(source.trigger), blocks: [] }).trigger;
    return {
      name: str(source.name, 60),
      description: str(source.description, 200),
      enabled: true,
      trigger,
      canvasStyle: 'dots',
      variables: [],
      blocks,
      start: '',
    };
  }

  const modules = (Array.isArray(source.modules) ? source.modules : [])
    .slice(0, 20)
    .map((module) => ({
      title: str(module?.title, 100) || 'Module',
      lessons: (Array.isArray(module?.lessons) ? module.lessons : [])
        .slice(0, 30)
        .map((lesson) => ({
          title: str(lesson?.title, 100) || 'Leçon',
          type: 'text',
          duration: Math.min(600, Math.max(1, Number(lesson?.duration) || 5)),
          content: str(lesson?.content, 2000),
        })),
    }));
  const quiz = (Array.isArray(source.quiz) ? source.quiz : [])
    .slice(0, 20)
    .map((question) => ({
      question: str(question?.question, 300),
      options: (Array.isArray(question?.options) ? question.options : [])
        .slice(0, 6)
        .map((option) => str(option, 120))
        .filter(Boolean),
      answer: Math.max(0, Number(question?.answer) || 0),
      points: Math.min(10, Math.max(1, Number(question?.points) || 1)),
    }))
    .filter((question) => question.question && question.options.length > 1);
  return {
    title: str(source.title, 100),
    description: str(source.description, 400),
    category: str(source.category, 40) || 'Général',
    level: ['Débutant', 'Intermédiaire', 'Avancé'].includes(source.level) ? source.level : 'Débutant',
    modules,
    quiz,
  };
}

export function templateSummary(template) {
  const snapshot = template.snapshot || {};
  if (template.kind === 'commands') return `${snapshot.commands?.length || 0} commande(s)`;
  if (template.kind === 'bot') {
    const flows = snapshot.flows?.length || 0;
    const automations = snapshot.automations?.length || 0;
    const parts = [
      `${snapshot.commands?.length || 0} commande(s)`,
      flows ? `${flows} flux` : '',
      automations ? `${automations} automatisation(s)` : '',
    ].filter(Boolean);
    return parts.join(' · ');
  }
  if (template.kind === 'flow') {
    const blocks = snapshot.blocks?.length || 0;
    return `${blocks} bloc(s) · ${describeKind(snapshot.trigger)}`;
  }
  const modules = snapshot.modules?.length || 0;
  const lessons = (snapshot.modules || []).reduce((sum, module) => sum + (module.lessons?.length || 0), 0);
  return `${modules} module(s) · ${lessons} leçon(s) · ${snapshot.quiz?.length || 0} quiz`;
}

function describeKind(trigger = {}) {
  return (
    {
      slash: 'déclenché par une commande',
      command: 'déclenché par une commande',
      keyword: 'déclenché par un mot-clé',
      leave: 'au départ d’un membre',
      join: 'à l’arrivée d’un membre',
      ping: 'sur mention',
      message: 'sur message',
      reaction: 'sur réaction',
      schedule: 'planifié',
    }[trigger?.type] || 'déclencheur à définir'
  );
}

export function publicTemplate(template, extra = {}) {
  return {
    id: template.id,
    kind: template.kind,
    name: template.name,
    description: template.description,
    price: Number(template.price) || 0,
    status: TEMPLATE_STATUSES.includes(template.status) ? template.status : 'test',
    public: Boolean(template.public),
    beta: template.status === 'beta',
    uses: Number(template.uses) || 0,
    authorName: template.authorName || 'Studio',
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
    summary: templateSummary(template),
    favorite: false,
    ...extra,
  };
}

/* ------------------------------------------------------------------ */
/* installation                                                        */
/* ------------------------------------------------------------------ */

function installCommands(snapshot, serverId) {
  return (snapshot.commands || []).map((command) => ({
    id: newId(),
    name: str(command.name, 40),
    serverId,
    description: str(command.description, 100) || `Commande /${str(command.name, 40)}`,
    response: str(command.response, 50000),
    embed: {
      title: str(command.embed?.title, 120),
      description: str(command.embed?.description, 500),
      color: color(command.embed?.color),
      footer: str(command.embed?.footer, 80),
    },
    enabled: command.enabled !== false,
    cooldown: Math.min(600, Math.max(0, Number(command.cooldown) || 3)),
    variants: clone(command.variants) || [],
    variantMode: Boolean(command.variantMode),
    uses: 0,
  }));
}

export function installFlow(bot, snapshot) {
  const flows = ensureBotFlows(bot);
  const flow = sanitizeFlow({
    name: str(snapshot.name, 60) || 'Flux importé',
    description: str(snapshot.description, 200),
    enabled: snapshot.enabled !== false,
    trigger: clone(snapshot.trigger) || { type: 'command' },
    canvasStyle: snapshot.canvasStyle || 'dots',
    variables: clone(snapshot.variables) || [],
    blocks: clone(snapshot.blocks) || [],
    start: str(snapshot.start, 40),
  });
  flow.serverId = bot.discord?.servers?.[0]?.id || flow.serverId || '';
  flows.push(flow);
  return flow;
}

export function installBot(ws, user, snapshot) {
  const name = str(snapshot.name, 60) || 'Bot importé';
  const bot = {
    id: newId(),
    createdBy: user.id,
    name,
    description: str(snapshot.description, 240),
    prefix: str(snapshot.prefix, 4) || '!',
    status: 'draft',
    color: color(snapshot.color),
    tags: Array.isArray(snapshot.tags) ? snapshot.tags.slice(0, 5).map((tag) => str(tag, 24)) : [],
    discord: defaultDiscordServer({ name, tags: Array.isArray(snapshot.tags) ? snapshot.tags : [] }),
    tokenHint: '••••••••',
    tokenHash: null,
    tokenEnc: null,
    tokenNeedsReconnect: false,
    tokenUpdatedAt: null,
    discordAccount: null,
    createdAt: new Date().toISOString(),
    commands: [],
    automations: [],
    flows: [],
    scripts: [],
    scheduledMessages: [],
    savedMessages: [],
    aiLog: [],
  };
  const serverId = bot.discord.servers?.[0]?.id || '';
  bot.commands = installCommands(snapshot, serverId);
  bot.automations = (snapshot.automations || []).length
    ? snapshot.automations.map((automation) => ({
        id: newId(),
        type: str(automation.type, 40),
        label: str(automation.label, 60) || 'Automatisation',
        enabled: Boolean(automation.enabled),
        serverId,
        config: clone(automation.config) || {},
      }))
    : [
        { id: newId(), type: 'welcome', label: "Message d'accueil", enabled: false, serverId, config: {} },
        { id: newId(), type: 'moderation', label: 'Modération automatique', enabled: false, serverId, config: {} },
      ];
  bot.flows = (snapshot.flows || []).map((flow) => {
    const created = sanitizeFlow({
      name: str(flow.name, 60) || 'Flux importé',
      description: str(flow.description, 200),
      enabled: flow.enabled !== false,
      trigger: clone(flow.trigger) || { type: 'command' },
      canvasStyle: flow.canvasStyle || 'dots',
      variables: clone(flow.variables) || [],
      blocks: clone(flow.blocks) || [],
      start: str(flow.start, 40),
    });
    created.serverId = serverId;
    return created;
  });
  ws.bots.unshift(bot);
  return bot;
}

export function installCourse(ws, snapshot) {
  const course = {
    id: newId(),
    title: str(snapshot.title, 100) || 'Formation importée',
    description: str(snapshot.description, 400),
    category: str(snapshot.category, 40) || 'Général',
    level: ['Débutant', 'Intermédiaire', 'Avancé'].includes(snapshot.level) ? snapshot.level : 'Débutant',
    status: 'draft',
    cover: Math.floor(Math.random() * 4),
    createdAt: new Date().toISOString(),
    modules: (snapshot.modules || []).map((module) => ({
      id: newId(),
      title: str(module.title, 100) || 'Module',
      lessons: (module.lessons || []).map((lesson) => ({
        id: newId(),
        title: str(lesson.title, 100) || 'Leçon',
        type: ['video', 'text', 'quiz', 'live'].includes(lesson.type) ? lesson.type : 'text',
        duration: Math.min(600, Math.max(1, Number(lesson.duration) || 5)),
        content: str(lesson.content, 2000),
      })),
    })),
    quiz: (snapshot.quiz || []).map((question) => ({
      id: newId(),
      question: str(question.question, 300),
      options: (question.options || []).slice(0, 6).map((option) => str(option, 120)),
      answer: Math.max(0, Number(question.answer) || 0),
      points: Math.min(10, Math.max(1, Number(question.points) || 1)),
    })),
  };
  if (!course.modules.length) course.modules = [{ id: newId(), title: 'Module 1 — Introduction', lessons: [] }];
  ws.courses.unshift(course);
  return course;
}

/**
 * Installe un modèle dans l'espace de travail et renvoie la route à ouvrir.
 * `botId` sert uniquement aux modèles de type « flux ».
 */
export function installTemplate(ws, user, template, { botId = '' } = {}) {
  const snapshot = template.snapshot || {};
  if (template.kind === 'bot') {
    const bot = installBot(ws, user, snapshot);
    return { kind: 'bot', hash: `#/bots/${bot.id}`, label: bot.name, id: bot.id };
  }
  if (template.kind === 'flow' || template.kind === 'commands') {
    const bot = (ws.bots || []).find((entry) => entry.id === botId) || (ws.bots || [])[0];
    if (!bot) {
      throw Object.assign(new Error('Crée d’abord un bot pour installer ce modèle.'), {
        status: 400,
      });
    }
    const serverId = bot.discord?.servers?.[0]?.id || '';
    if (template.kind === 'commands') {
      const commands = installCommands(snapshot, serverId);
      bot.commands = [...(bot.commands || []), ...commands];
      return {
        kind: 'commands',
        hash: `#/bots/${bot.id}/commands`,
        label: `${commands.length} commande(s)`,
        id: bot.id,
        botId: bot.id,
      };
    }
    const flow = installFlow(bot, snapshot);
    return { kind: 'flow', hash: `#/bots/${bot.id}/flows/${flow.id}`, label: flow.name, id: flow.id, botId: bot.id };
  }
  const course = installCourse(ws, snapshot);
  return { kind: 'course', hash: `#/courses/${course.id}`, label: course.title, id: course.id };
}
