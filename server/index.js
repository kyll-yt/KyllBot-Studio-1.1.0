import './env.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { db, findUserByEmail, findUserById, flushPersistence, newId, persist, storageStats, storageStatus } from './db.js';
import { remoteStoreInfo } from './supabase-store.js';
import {
  allowDemoLogin,
  beginSecurityChallenge,
  clearCookie,
  clearDemoCookie,
  completeSecurityChallenge,
  completeSecurityCodeReset,
  createSession,
  destroySession,
  devLoginEnabled,
  exchangeGoogleCode,
  findOrCreateUser,
  googleAuthUrl,
  googleConfigured,
  googleRedirectUri,
  loginWithPassword,
  mailConfigured,
  mailMode,
  parseCookies,
  publicUser,
  registerWithPassword,
  requireAuth,
  requestLoginCode,
  requestSecurityCodeReset,
  sessionCookie,
  userFromRequest,
  verifyLoginCode,
} from './auth.js';
import { AI_LOG_LIMIT } from './ai.js';
import { assetHash, compressResponses, rewriteAssetUrls, sendHtml, sendText, serveAsset } from './assets.js';
import { seedWorkspace } from './seed.js';
import { FEEDBACK_COOLDOWN_MS, feedbackCooldown, nonsenseWord } from './feedback.js';
import { pushActivity, recordEvent } from './activity.js';
import {
  activeDiscordServer,
  defaultDiscordServer,
  normalizeDiscordServer,
  removeDiscordServer,
  resolveDiscordServer,
  scopedServerId,
  selectDiscordServer,
  upsertDiscordServer,
} from './discord.js';
import { decryptSecret, encryptSecret, tokenKeySource } from './secrets.js';
import { completeDiscordOAuth, createDiscordOAuthUrl, discordOAuthRedirectUri, takeDiscordOAuthResult } from './discord-oauth.js';
import {
  discordLoginAuthUrl,
  discordLoginConfigured,
  discordLoginRedirectUri,
  exchangeDiscordLoginCode,
  exchangeGithubLoginCode,
  githubLoginAuthUrl,
  githubLoginConfigured,
  githubLoginRedirectUri,
  socialProviders,
} from './social-login.js';
import {
  applyServerPlan,
  autostartBots,
  deleteServerPlan,
  getBotRuntime,
  listBotGuilds,
  liveGuildChannels,
  testForumPost,
  refreshBotSnapshots,
  runAutomationTrigger,
  runChecklistBranch,
  listBotMembers,
  refreshScripts,
  runFlowBlockNow,
  sendBotDirectMessage,
  sendSavedMessageNow,
  sendScheduledMessageNow,
  sendTestMessage,
  shutdownBots,
  botUptimeSummary,
  startBot,
  startBotWatchdog,
  startHierarchyRefresher,
  stopBot,
  syncBotCommands,
  syncDiscordMetadata,
  testBotConnection,
  validateDiscordToken,
} from './discord-runtime.js';
import { findByToken, markEntry, renderCheckPage, renderChecklistNotFound, renderRegisterPage, setEntryActive } from './checklists.js';
import {
  OWNER_LIMITS,
  canAttemptOwnerUnlock,
  generateOwnerCode,
  isAppOwner,
  ownerAccessStatus,
  ownerUser,
  revokeOwnerCode,
  setOwnerCode,
  verifyOwnerCode,
} from './owner.js';
import { describeTrigger, ensureBotFlows, flowTemplate, runFlow, sanitizeFlow } from './flows.js';
import {
  TEMPLATE_DESCRIPTION_MAX,
  TEMPLATE_KINDS,
  TEMPLATE_NAME_MAX,
  TEMPLATE_PRICE_MAX,
  TEMPLATE_STATUSES,
  ensureTemplates,
  flowSnapshot,
  installTemplate,
  publicTemplate,
  snapshotBot,
  snapshotCourse,
  sanitizeSnapshot,
} from './templates.js';
import { SCRIPT_MODES, checkScript, codingAssist, ensureBotScripts, sanitizeScript } from './coding.js';
import { analyzeTemplate, trustFromSnapshot } from './template-trust.js';
import { buildCapabilities, capabilitiesText } from './capabilities.js';
import { courseAssist, templateAssist } from './studio-ai.js';
import { automationAssist, flowAssist } from './flow-ai.js';
import {
  DEFAULT_PLAN,
  PLAN_NAMES,
  SHOP,
  dailyRewardStatus,
  effectiveLimits,
  ensureAddons,
  normalizePlanName,
  publicPlans,
  publicShop,
} from './plans.js';
import { sanitizeScheduledMessage, scheduledMessageLabel } from './scheduled.js';
import { generateServerPlan } from './ai-plan.js';
import { filterServerPlan } from './server-builder.js';
import { buildChatIntro, buildChatReply, composeChatPrompt, detectThemeChange } from './builder-chat.js';
import {
  sanitizeSavedMessage,
  savedMessageHasEmbed,
  savedMessageLabel,
  savedMessagePreview,
} from './messages.js';

const app = express();
const PORT = Number(process.env.PORT || 12000);
const PID_FILE = process.env.PID_FILE || path.join(os.tmpdir(), 'kyllbot-app.pid');

const APPEARANCE_THEMES = new Set(['classic', 'neon', 'ocean', 'sunset', 'forest', 'mono', 'candy', 'aurora', 'sakura', 'ember', 'custom']);
const APPEARANCE_TOGGLES = ['neon', 'glass', 'animations', 'compact', 'rounded', 'grid', 'glowText', 'reducedMotion'];
const CANVAS_STYLES = new Set(['dots', 'grid', 'aurora', 'plain']);
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const CUSTOM_THEME_DEFAULTS = {
  accent: '#7c5cff',
  accent2: '#22d3ee',
  bg: '#07060d',
  surface: '#110f1d',
  radius: 18,
  glow: 60,
};

function normalizeHexColor(value, fallback) {
  const raw = String(value || '').trim();
  if (!HEX_COLOR.test(raw)) return fallback;
  if (raw.length === 4) return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toLowerCase();
  return raw.toLowerCase();
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function sanitizeCustomTheme(input = {}, previous = {}) {
  const base = {
    ...CUSTOM_THEME_DEFAULTS,
    ...(previous && typeof previous === 'object' ? previous : {}),
  };
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  return {
    accent: normalizeHexColor(source.accent, normalizeHexColor(base.accent, CUSTOM_THEME_DEFAULTS.accent)),
    accent2: normalizeHexColor(source.accent2, normalizeHexColor(base.accent2, CUSTOM_THEME_DEFAULTS.accent2)),
    bg: normalizeHexColor(source.bg, normalizeHexColor(base.bg, CUSTOM_THEME_DEFAULTS.bg)),
    surface: normalizeHexColor(source.surface, normalizeHexColor(base.surface, CUSTOM_THEME_DEFAULTS.surface)),
    radius: clampNumber(source.radius, 6, 32, clampNumber(base.radius, 6, 32, CUSTOM_THEME_DEFAULTS.radius)),
    glow: clampNumber(source.glow, 0, 100, clampNumber(base.glow, 0, 100, CUSTOM_THEME_DEFAULTS.glow)),
  };
}

function sanitizeAppearance(input, previous = {}) {
  const next = {
    theme: APPEARANCE_THEMES.has(previous.theme) ? previous.theme : 'classic',
    canvasStyle: CANVAS_STYLES.has(previous.canvasStyle) ? previous.canvasStyle : 'dots',
    custom: sanitizeCustomTheme(previous.custom),
    ...Object.fromEntries(APPEARANCE_TOGGLES.map((key) => [key, Boolean(previous[key])])),
  };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return next;
  if (APPEARANCE_THEMES.has(input.theme)) next.theme = input.theme;
  if (CANVAS_STYLES.has(input.canvasStyle)) next.canvasStyle = input.canvasStyle;
  if (input.custom !== undefined) next.custom = sanitizeCustomTheme(input.custom, next.custom);
  for (const key of APPEARANCE_TOGGLES) {
    if (input[key] !== undefined) next[key] = Boolean(input[key]);
  }
  return next;
}

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(compressResponses());
app.use(express.json({ limit: '256kb' }));

const apiHits = new Map();
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const now = Date.now();
  const key = req.ip || 'unknown';
  const bucket = (apiHits.get(key) || []).filter((time) => now - time < 60_000);
  bucket.push(now);
  apiHits.set(key, bucket);
  if (apiHits.size > 5000) {
    for (const [ip, times] of apiHits) {
      if (!times.some((time) => now - time < 60_000)) apiHits.delete(ip);
    }
  }
  if (bucket.length > 600) {
    res.set('Retry-After', '60');
    return res.status(429).json({ error: 'Trop de requêtes. Réessaie dans une minute.' });
  }
  next();
});

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

app.use('/api', (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) {
    if (req.get('sec-fetch-site') === 'cross-site') {
      return res.status(403).json({ error: 'Origine non autorisée.' });
    }
    return next();
  }
  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    return res.status(403).json({ error: 'Origine non autorisée.' });
  }
  const allowedHosts = new Set([req.get('host')].filter(Boolean));
  try {
    if (process.env.PUBLIC_URL) allowedHosts.add(new URL(process.env.PUBLIC_URL).host);
  } catch {
    /* PUBLIC_URL invalide : le contrôle se limite à l'hôte de la requête */
  }
  if (!allowedHosts.has(originHost)) {
    return res.status(403).json({ error: 'Origine non autorisée.' });
  }
  next();
});

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "img-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "script-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'self'",
    ].join('; '),
  );
  next();
});

function healthDetails() {
  const storage = storageStatus();
  const keySource = tokenKeySource();
  return {
    ok: true,
    pid: process.pid,
    uptime: Math.round(process.uptime()),
    storage: storage.mode,
    storageError: storage.error || null,
    storageLastSaveAt: storage.lastSaveAt,
    storagePending: storage.pending,
    storageUsage: storageStats(),
    storageWarning:
      keySource === 'invalid-env'
        ? 'TOKEN_ENCRYPTION_KEY est invalide : utilise 32 octets en hex (64 caractères) ou en base64.'
        : storage.mode === 'supabase' && keySource === 'file'
          ? 'Ajoute TOKEN_ENCRYPTION_KEY dans Render : la clé locale data/.token-key disparaît au redéploiement.'
          : null,
    env: {
      supabaseUrl: remoteStoreInfo.urlConfigured,
      supabaseServiceRoleKey: remoteStoreInfo.keyConfigured,
      supabaseTable: remoteStoreInfo.table,
      supabaseKeyRole: remoteStoreInfo.keyRole,
      supabaseConfigError: remoteStoreInfo.configError,
      tokenKeySource: keySource,
    },
  };
}

app.get('/healthz', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const bots = { total: 0, online: 0, starting: 0, error: 0 };
  for (const ws of Object.values(db.workspaces || {})) {
    for (const bot of ws.bots || []) {
      if (!bot.tokenEnc || bot.status === 'offline') continue;
      bots.total += 1;
      const runtime = getBotRuntime(bot.id);
      if (runtime.status === 'online') bots.online += 1;
      else if (runtime.status === 'starting') bots.starting += 1;
      else if (runtime.status === 'error') bots.error += 1;
    }
  }
  res.json({ ok: true, bots });
});

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const str = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const describeFlowTrigger = (trigger) => describeTrigger(trigger);

const SCHEMA_VERSION = 4;
const APP_VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  } catch {
    return '1.1.8';
  }
})();
const FAKE_EMAIL = /(?:^demo@|^demo\+|@example\.(?:com|org|net)$)/i;
const FAKE_NAME = /Emma Petit|Lucas Moreau|Sarah Benali|Hugo Lefèvre|Inès Garnier|Nathan Roy|Léa Martin|Noah Bernard|Alex Démo|Apprenant\s+[A-Z]|Étudiant\s+[A-Z]|^(?:test|demo|démo)\b/i;
const TEST_ACTIVITY =
  /test API|Bot de test|Formation de test|Inconnu|a traité [\d\s]+ commandes|certificats ont été générés|panneau de tickets a été désactivé|Le module « Prévenir » a été ajouté/i;
const ACTIVITY_EVENTS = new Set(['command.run', 'flow.run', 'learner.active', 'learner.created']);

function migrateWorkspace(ws) {
  let changed = false;
  const previousSchema = ws.schemaVersion || 1;
  if (previousSchema < SCHEMA_VERSION) {
    for (const bot of ws.bots || []) {
      for (const command of bot.commands || []) {
        command.uses = 0;
        if (!Array.isArray(command.variants)) command.variants = [];
        if (command.variantMode === undefined) command.variantMode = false;
      }
      for (const flow of bot.flows || []) flow.runs = 0;
    }
    ws.schemaVersion = SCHEMA_VERSION;
    changed = true;
  }
  for (const bot of ws.bots || []) {
    if (!bot.createdBy && ws.ownerId) {
      bot.createdBy = ws.ownerId;
      changed = true;
    }
    if (!Array.isArray(bot.aiLog)) {
      bot.aiLog = [];
      changed = true;
    }
    const discord = normalizeDiscordServer(bot.discord, bot);
    if (JSON.stringify(bot.discord) !== JSON.stringify(discord)) {
      bot.discord = discord;
      changed = true;
    }
    const servers = bot.discord?.servers || [];
    const fallbackServerId = servers[0]?.id || activeDiscordServer(bot.discord)?.id || '';
    const serverIds = new Set(servers.flatMap((server) => [server.id, server.guildId]).filter(Boolean));
    const inferServerId = (values = []) => {
      const keys = values.map((value) => String(value || '').replace(/^#/, '').trim()).filter(Boolean);
      if (!keys.length) return '';
      for (const server of servers) {
        if ((server.channels || []).some((channel) => keys.includes(String(channel.id)) || keys.includes(String(channel.name)))) return server.id;
        if ((server.categories || []).some((category) => keys.includes(String(category)))) return server.id;
        if ((server.roles || []).some((role) => keys.includes(String(role.id)) || keys.includes(String(role.name)))) return server.id;
      }
      return '';
    };
    for (const command of bot.commands || []) {
      if (!command.serverId || !serverIds.has(command.serverId)) {
        command.serverId = fallbackServerId;
        changed = true;
      }
    }
    for (const flow of bot.flows || []) {
      if (!flow.serverId || !serverIds.has(flow.serverId)) {
        flow.serverId = fallbackServerId;
        changed = true;
      }
    }
    for (const automation of bot.automations || []) {
      if (!automation.serverId || !serverIds.has(automation.serverId)) {
        automation.serverId =
          inferServerId([
            automation.config?.channel,
            automation.config?.channelId,
            automation.config?.category,
            automation.config?.role,
            automation.config?.staffRole,
            ...(Array.isArray(automation.config?.roles) ? automation.config.roles : []),
            ...(Array.isArray(automation.config?.staffRoles) ? automation.config.staffRoles : []),
            ...(Array.isArray(automation.config?.deniedRoles) ? automation.config.deniedRoles : []),
          ]) ||
          fallbackServerId;
        changed = true;
      }
    }
    for (const message of bot.scheduledMessages || []) {
      if (!message.serverId || !serverIds.has(message.serverId)) {
        message.serverId = inferServerId([message.channelId, message.channelName]) || fallbackServerId;
        changed = true;
      }
    }
    if (bot.tokenHash && !bot.tokenEnc) {
      bot.tokenHash = null;
      bot.tokenHint = '••••••••';
      bot.tokenNeedsReconnect = true;
      if (bot.status === 'online') bot.status = 'offline';
      bot.desiredStatus = 'offline';
      changed = true;
    }
    if (bot.tokenEnc === undefined) bot.tokenEnc = null;
    if (bot.tokenNeedsReconnect === undefined) bot.tokenNeedsReconnect = false;
    if (!Array.isArray(bot.scheduledMessages)) {
      bot.scheduledMessages = [];
      changed = true;
    }
    if (!Array.isArray(bot.savedMessages)) {
      bot.savedMessages = [];
      changed = true;
    }
    for (const flow of bot.flows || []) {
      if (flow.trigger?.type !== 'slash') continue;
      const command = String(flow.trigger.command || '')
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 32) || 'mon-flux';
      if (flow.trigger.command !== command) {
        flow.trigger.command = command;
        changed = true;
      }
    }
  }
  {
    const owner = findUserById(ws.ownerId);
    const ownerEmail = String(owner?.email || '').toLowerCase();
    const isRealPerson = (person) => {
      const email = String(person.email || '').toLowerCase();
      if (ownerEmail && email === ownerEmail) return true;
      return !FAKE_EMAIL.test(email) && !FAKE_NAME.test(person.name || '');
    };
    const learners = (ws.learners || []).filter(isRealPerson);
    if (learners.length !== (ws.learners || []).length) {
      ws.learners = learners;
      changed = true;
    }
    const team = (ws.team || []).filter(isRealPerson);
    if (team.length !== (ws.team || []).length) {
      ws.team = team;
      changed = true;
    }
    const teamNames = new Set((ws.team || []).map((member) => String(member.name || '').toLowerCase()));
    const learnerNames = new Set((ws.learners || []).map((learner) => String(learner.name || '').toLowerCase()));
    const activity = (ws.activity || []).filter((entry) => {
      const message = String(entry.message || '');
      if (FAKE_NAME.test(message) || TEST_ACTIVITY.test(message)) return false;
      const added = message.match(/([\p{L}][\p{L}-]+) a été ajouté à l.équipe/iu);
      if (added && !teamNames.has(added[1].toLowerCase())) return false;
      const enrolled = message.match(/^(.+?) a été inscrit à /i);
      return !enrolled || learnerNames.has(enrolled[1].trim().toLowerCase());
    });
    if (activity.length !== (ws.activity || []).length) {
      ws.activity = activity;
      changed = true;
    }
  }
  if (!Array.isArray(ws.events)) {
    ws.events = [];
    changed = true;
  }
  const botIds = new Set((ws.bots || []).map((bot) => bot.id));
  const commandIds = new Set((ws.bots || []).flatMap((bot) => (bot.commands || []).map((command) => command.id)));
  const flowIds = new Set((ws.bots || []).flatMap((bot) => (bot.flows || []).map((flow) => flow.id)));
  const courseIds = new Set((ws.courses || []).map((course) => course.id));
  const learnerIds = new Set((ws.learners || []).map((learner) => learner.id));
  const memberIds = new Set((ws.team || []).map((member) => member.id));
  const events = ws.events.filter((event) => {
    if (event.botId && !botIds.has(event.botId)) return false;
    if (event.commandId && !commandIds.has(event.commandId)) return false;
    if (event.flowId && !flowIds.has(event.flowId)) return false;
    if (event.courseId && !courseIds.has(event.courseId)) return false;
    if (event.learnerId && !learnerIds.has(event.learnerId)) return false;
    if (event.memberId && !memberIds.has(event.memberId)) return false;
    return true;
  });
  if (events.length !== ws.events.length) {
    ws.events = events;
    changed = true;
  }
  if (ensureTemplates(ws)) changed = true;
  if (!Array.isArray(ws.purchases)) {
    ws.purchases = [];
    changed = true;
  }
  if (!Array.isArray(ws.invoices)) {
    ws.invoices = [];
    changed = true;
  }
  if (typeof ws.credits !== 'number') {
    ws.credits = 0;
    changed = true;
  }
  if (!ws.dailyReward || typeof ws.dailyReward !== 'object') {
    ws.dailyReward = { lastClaimAt: null, streak: 0, totalClaimed: 0 };
    changed = true;
  }
  if (ws.plan === 'Starter' || !PLAN_NAMES.includes(ws.plan)) {
    ws.plan = normalizePlanName(ws.plan);
    changed = true;
  }
  if (ws.planExpiresAt && Date.parse(ws.planExpiresAt) <= Date.now() && ws.plan !== DEFAULT_PLAN) {
    ws.plan = DEFAULT_PLAN;
    ws.planExpiresAt = null;
    changed = true;
  }
  const previousAddons = JSON.stringify(ws.addons || {});
  ensureAddons(ws);
  if (JSON.stringify(ws.addons) !== previousAddons) changed = true;
  if (!ws.settings || typeof ws.settings !== 'object') {
    ws.settings = {};
    changed = true;
  }
  const appearance = sanitizeAppearance(ws.settings.appearance, {});
  if (JSON.stringify(ws.settings.appearance) !== JSON.stringify(appearance)) {
    ws.settings.appearance = appearance;
    changed = true;
  }
  return changed;
}

function getWorkspace(userId) {
  if (!db.workspaces[userId]) {
    const user = findUserById(userId);
    db.workspaces[userId] = seedWorkspace(user, { includeBots: user?.provider === 'demo' });
    persist();
  }
  const ws = db.workspaces[userId];
  if (migrateWorkspace(ws)) persist();
  if (Array.isArray(ws.deletedBots)) {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const kept = ws.deletedBots.filter((entry) => !entry.deletedAt || Date.parse(entry.deletedAt) >= cutoff);
    if (kept.length !== ws.deletedBots.length) {
      ws.deletedBots = kept;
      persist();
    }
  }
  return ws;
}

function findOr404(list, id, label = 'Élément') {
  const item = list.find((entry) => entry.id === id);
  if (!item) throw Object.assign(new Error(`${label} introuvable.`), { status: 404 });
  return item;
}

function botCreatorId(ws, bot) {
  return String(bot?.createdBy || ws?.ownerId || '');
}

function assertBotCreator(ws, bot, user) {
  if (isAppOwner(user)) return;
  if (botCreatorId(ws, bot) !== String(user?.id || '')) {
    throw Object.assign(new Error('La Vue AI est réservée au créateur de ce bot.'), { status: 403 });
  }
}

const bad = (message) => Object.assign(new Error(message), { status: 400 });

function pickColors(value) {
  return /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#6d5efc';
}

function sanitizeCommandVariants(input) {
  if (!Array.isArray(input)) return [];
  const ids = new Set();
  return input
    .map((variant) => {
      const text = str(variant?.text, 50000);
      if (!text) return null;
      let id = str(variant?.id, 80).replace(/[^\w-]/g, '') || newId();
      if (ids.has(id)) id = newId();
      ids.add(id);
      return {
        id,
        text,
        weight: Math.min(100, Math.max(1, Number(variant?.weight) || 1)),
      };
    })
    .filter(Boolean);
}

function publicSavedMessage(message) {
  return {
    ...message,
    label: savedMessageLabel(message),
    preview: savedMessagePreview(message),
    hasEmbed: savedMessageHasEmbed(message),
    buttonCount: (message.buttons || []).length,
  };
}

function publicBot(bot) {
  const { tokenHash, tokenEnc, aiLog, builderHistory, polls, flowDatabase, checklists, ...rest } = bot;
  return {
    ...rest,
    scheduledMessages: (bot.scheduledMessages || []).map((message) => ({
      ...message,
      scheduleLabel: scheduledMessageLabel(message),
    })),
    savedMessages: (bot.savedMessages || []).map(publicSavedMessage),
    hasToken: Boolean(tokenEnc),
    tokenNeedsReconnect: Boolean(bot.tokenNeedsReconnect),
    runtime: getBotRuntime(bot.id),
    uptime: botUptimeSummary(bot),
  };
}

async function applyBotToken(bot, token) {
  const value = String(token ?? '').trim();
  if (value.length < 20 || /\s/.test(value)) {
    throw bad('Token Discord invalide : il doit contenir au moins 20 caractères, sans espace.');
  }
  let account;
  try {
    account = await validateDiscordToken(value);
  } catch (error) {
    if (error.code === 'DISCORD_NETWORK') {
      throw bad('Impossible de joindre Discord pour vérifier le token. Vérifie la connexion réseau du serveur.');
    }
    throw bad(`Token refusé par Discord : ${error.message}`);
  }
  bot.tokenEnc = encryptSecret(value);
  bot.tokenHash = null;
  bot.tokenHint = value.slice(-4);
  bot.tokenUpdatedAt = new Date().toISOString();
  bot.tokenNeedsReconnect = false;
  bot.discordAccount = account;
  bot.status = 'online';
  bot.desiredStatus = 'online';
  if (!bot.discord?.guildId && account.guilds.length) {
    bot.discord = { ...(bot.discord || {}), guildId: account.guilds[0].id, guildName: account.guilds[0].name };
  }
  return account;
}

async function startBotWithTimeout(botId, timeoutMs = 12000) {
  return Promise.race([
    startBot(botId, { force: true }).catch((error) => ({ status: 'error', lastError: error.message })),
    new Promise((resolve) => setTimeout(() => resolve(getBotRuntime(botId)), timeoutMs)),
  ]);
}

async function connectBot(bot) {
  // Reconnecter un bot, c'est demander qu'il reste en ligne : le watchdog
  // pourra de nouveau le relancer après une coupure.
  bot.desiredStatus = 'online';
  const runtime = await startBotWithTimeout(bot.id);
  // On ne passe « hors ligne » que si Discord refuse le bot (token, intents).
  // Une coupure réseau ou un démarrage lent ne doit pas bloquer la reconnexion
  // automatique : le bot doit revenir tout seul.
  if (runtime?.fatal && runtime.status !== 'online') {
    bot.status = 'offline';
    persist();
  }
  return runtime;
}

const AUTOMATION_TYPE_LABELS = {
  welcome: "Message d'accueil",
  autorole: 'Rôle automatique',
  levels: 'Niveaux et XP',
  ticketPanel: 'Panneau de tickets',
  moderation: 'Modération automatique',
  antiSpam: 'Anti-spam',
  autoMod: 'Auto-modération',
  logs: 'Journaux de modération',
  reminders: 'Rappels de formation',
  antiRaid: 'Anti-raid',
  botGuard: 'Bouclier anti-bots',
  repair: 'Réparation des salons et rôles',
  autoResponder: 'Réponses automatiques',
  joinDm: 'Message privé de bienvenue',
  tempVoice: 'Salons vocaux temporaires',
  reactionRoles: 'Rôles par boutons',
};

const AUTOMATION_CONFIG_KEYS = new Set([
  'channel',
  'category',
  'message',
  'role',
  'roles',
  'exemptRoles',
  'staffRole',
  'staffRoles',
  'deniedRoles',
  'panelTitle',
  'panelMessage',
  'buttonLabel',
  'welcomeMessage',
  'avatar',
  'maxOpen',
  'namePrefix',
  'reason',
  'blockDm',
  'dmReply',
  'cron',
  'threshold',
  'xpPerMessage',
  'antiSpam',
  'blockLinks',
  'blockInvites',
  'blockNitro',
  'blockBadWords',
  'badWords',
  'blockCaps',
  'capsThreshold',
  'blockMentions',
  'maxMentions',
  'blockRepeat',
  'repeatWindow',
  'blockZalgo',
  'blockEmojiSpam',
  'timeoutMinutes',
  'warnMessage',
  'scoreThreshold',
  'suspiciousNames',
  'blockBotAccounts',
  'quarantineRole',
  'scanMessages',
  'logChannel',
  'joinThreshold',
  'joinWindow',
  'minAccountAgeDays',
  'action',
  'lockdown',
  'channelDeleteThreshold',
  'roleDeleteThreshold',
  'windowSeconds',
  'restoreMessages',
  'repairChannels',
  'repairRoles',
  'triggers',
  'cooldownSeconds',
  'announce',
  'hubChannel',
  'nameTemplate',
  'userLimit',
  'deleteWhenEmpty',
  'title',
  'maxRoles',
]);

function sanitizeAutomationConfig(input, previous = {}) {
  const next = { ...previous };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return next;
  let hasRoles = false;
  let hasLegacyRole = false;
  let hasStaffRoles = false;
  for (const [key, value] of Object.entries(input)) {
    if (!AUTOMATION_CONFIG_KEYS.has(key)) continue;
    if (typeof value === 'boolean') next[key] = value;
    else if (typeof value === 'number' && Number.isFinite(value)) next[key] = Math.max(0, Math.min(1_000_000, value));
    else if (typeof value === 'string') {
      const maxLength = ['panelMessage', 'welcomeMessage', 'message', 'triggers'].includes(key) ? 1000 : key === 'dmReply' ? 500 : 200;
      next[key] = str(value, maxLength);
      if (key === 'role') hasLegacyRole = true;
    } else if (['roles', 'exemptRoles', 'staffRoles', 'deniedRoles'].includes(key) && Array.isArray(value)) {
      if (key === 'roles') hasRoles = true;
      if (key === 'staffRoles') hasStaffRoles = true;
      next[key] = [...new Set(value.map((role) => str(role, 100)).filter(Boolean))].slice(0, 25);
    }
  }
  if (hasRoles) delete next.role;
  else if (hasLegacyRole) delete next.roles;
  if (hasStaffRoles) delete next.staffRole;
  return next;
}

function builderCommandName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function applyBuilderContent(ws, bot, targetServer, plan, options = {}) {
  const content = {
    commands: { created: 0, skipped: 0, names: [] },
    flows: { created: 0, skipped: 0, names: [] },
    automations: { created: 0, skipped: 0, types: [] },
    panels: { created: 0, skipped: 0, names: [] },
  };
  if (!targetServer) return content;

  const commandNames = new Set(
    (bot.commands || []).filter((command) => scopedServerId(bot, command) === targetServer.id).map((command) => command.name),
  );
  const slashNames = new Set(
    (bot.flows || [])
      .filter((flow) => scopedServerId(bot, flow) === targetServer.id && flow.trigger?.type === 'slash')
      .map((flow) => String(flow.trigger?.command || '').trim())
      .filter(Boolean),
  );
  const flowNames = new Set(
    (bot.flows || []).filter((flow) => scopedServerId(bot, flow) === targetServer.id).map((flow) => flow.name),
  );
  const automationTypes = new Set(
    (bot.automations || []).filter((automation) => scopedServerId(bot, automation) === targetServer.id).map((automation) => automation.type),
  );

  if (options.commands !== false) {
    const maxCommands = effectiveLimits(ws).commandsPerBot;
    for (const command of plan.commands || []) {
      const name = builderCommandName(command.name);
      if (!name || commandNames.has(name) || slashNames.has(name) || (bot.commands || []).length >= maxCommands) {
        content.commands.skipped += 1;
        continue;
      }
      const embed = command.embed || {};
      bot.commands.push({
        id: newId(),
        name,
        serverId: targetServer.id,
        description: str(command.description, 100) || `Commande /${name}`,
        response: str(command.response, 50000),
        embed: {
          title: str(embed.title, 120),
          description: str(embed.description, 500),
          color: pickColors(embed.color),
          footer: str(embed.footer, 80),
        },
        enabled: command.enabled !== false,
        cooldown: Math.min(600, Math.max(0, Number(command.cooldown) || 3)),
        variants: sanitizeCommandVariants(command.variants),
        variantMode: Boolean(command.variantMode),
        uses: 0,
      });
      commandNames.add(name);
      content.commands.names.push(name);
      content.commands.created += 1;
    }
  }

  if (options.flows !== false) {
    for (const flow of plan.flows || []) {
      const clean = sanitizeFlow({ ...flow, id: flow.id || newId(), serverId: targetServer.id }, null);
      const slash = clean.trigger?.type === 'slash' ? String(clean.trigger.command || '') : '';
      if (flowNames.has(clean.name) || (slash && (slashNames.has(slash) || commandNames.has(slash)))) {
        content.flows.skipped += 1;
        continue;
      }
      bot.flows.push(clean);
      flowNames.add(clean.name);
      if (slash) slashNames.add(slash);
      content.flows.names.push(clean.name);
      content.flows.created += 1;
    }
  }

  if (options.automations !== false) {
    for (const automation of plan.automations || []) {
      if (!Object.hasOwn(AUTOMATION_TYPE_LABELS, automation.type) || automationTypes.has(automation.type)) {
        content.automations.skipped += 1;
        continue;
      }
      bot.automations.push({
        id: newId(),
        type: automation.type,
        serverId: targetServer.id,
        label: str(automation.label, 80) || AUTOMATION_TYPE_LABELS[automation.type],
        enabled: automation.enabled !== false,
        config: sanitizeAutomationConfig(automation.config, {}),
      });
      automationTypes.add(automation.type);
      content.automations.types.push(automation.type);
      content.automations.created += 1;
    }
  }

  if (options.panels !== false) {
    if (!Array.isArray(bot.savedMessages)) bot.savedMessages = [];
    const panelNames = new Set(bot.savedMessages.map((message) => savedMessageLabel(message)));
    for (const panel of plan.panels || []) {
      const label = str(panel.name, 80);
      if (!label || panelNames.has(label) || bot.savedMessages.length >= 100) {
        content.panels.skipped += 1;
        continue;
      }
      const saved = sanitizeSavedMessage({
        name: label,
        channelName: str(panel.channelName, 60),
        content: str(panel.content, 2000),
        embed: panel.embed,
        buttons: panel.buttons,
      });
      saved.id = newId();
      saved.serverId = targetServer.id;
      bot.savedMessages.unshift(saved);
      panelNames.add(label);
      content.panels.names.push(label);
      content.panels.created += 1;
    }
  }

  return content;
}

const AI_SETTING_PROVIDERS = new Set(['openai', 'auto', 'free', 'local']);

function workspaceAIConfig(ws) {
  const settings = ws?.settings?.ai && typeof ws.settings.ai === 'object' ? ws.settings.ai : {};
  let key = '';
  if (settings.keyEnc) {
    try {
      key = decryptSecret(settings.keyEnc);
    } catch {
      key = '';
    }
  }
  return {
    provider: AI_SETTING_PROVIDERS.has(settings.provider) ? settings.provider : '',
    model: str(settings.model, 60),
    key,
  };
}

function aiCacheTag(ws) {
  const ai = workspaceAIConfig(ws);
  return `${ai.provider || 'auto'}:${ai.model || ''}`;
}

function publicAISettings(ws) {
  const settings = ws?.settings?.ai && typeof ws.settings.ai === 'object' ? ws.settings.ai : {};
  return {
    provider: AI_SETTING_PROVIDERS.has(settings.provider) ? settings.provider : 'auto',
    model: str(settings.model, 60) || 'gpt-6.2-astra',
    hasKey: Boolean(settings.keyEnc),
    keyHint: str(settings.keyHint, 12),
    keySource: settings.keyEnc ? 'studio' : process.env.OPENAI_API_KEY ? 'serveur' : 'aucune',
  };
}

function builderOptionsFromBody(body) {
  return {
    roles: body?.options?.roles !== false,
    categories: body?.options?.categories !== false,
    channels: body?.options?.channels !== false,
    textChannels: body?.options?.textChannels !== false,
    voiceChannels: body?.options?.voiceChannels !== false,
    permissions: body?.options?.permissions !== false,
    commands: body?.options?.commands !== false,
    flows: body?.options?.flows !== false,
    automations: body?.options?.automations !== false,
    panels: body?.options?.panels !== false,
    renameGuild: body?.options?.renameGuild !== false,
  };
}

function rememberBuilderHistory(bot, guildId, plan, result, content) {
  const previous = bot.builderHistory?.[guildId] || {};
  const mergeEntries = (key) => {
    const entries = [...(previous.created?.[key] || []), ...(result.created?.[key] || [])];
    return [...new Map(entries.map((entry) => [String(entry.id || ''), entry])).values()].filter((entry) => entry.id);
  };
  bot.builderHistory = {
    ...(bot.builderHistory || {}),
    [guildId]: {
      guildId,
      guildName: result.guildName || previous.guildName || '',
      prompt: plan.summary || previous.prompt || '',
      updatedAt: new Date().toISOString(),
      created: {
        roles: mergeEntries('roles'),
        categories: mergeEntries('categories'),
        channels: mergeEntries('channels'),
      },
      commands: [...new Set([...(previous.commands || []), ...(content.commands?.names || [])])],
      flows: [...new Set([...(previous.flows || []), ...(content.flows?.names || [])])],
      automations: [...new Set([...(previous.automations || []), ...(content.automations?.types || [])])],
      panels: [...new Set([...(previous.panels || []), ...(content.panels?.names || [])])],
    },
  };
}

function deleteBuilderContent(bot, targetServer, plan, history) {
  const result = {
    commands: { deleted: 0 },
    flows: { deleted: 0 },
    automations: { deleted: 0 },
    panels: { deleted: 0 },
  };
  if (!targetServer) return result;

  const commandNames = new Set(
    history
      ? (history.commands || []).map(builderCommandName)
      : (plan.commands || []).map((command) => builderCommandName(command.name)),
  );
  const flowNames = new Set(history ? history.flows || [] : (plan.flows || []).map((flow) => flow.name));
  const automationTypes = new Set(
    history ? history.automations || [] : (plan.automations || []).map((automation) => automation.type),
  );

  bot.flows = (bot.flows || []).filter((flow) => {
    if (scopedServerId(bot, flow) !== targetServer.id || !flowNames.has(flow.name)) return true;
    result.flows.deleted += 1;
    return false;
  });
  bot.automations = (bot.automations || []).filter((automation) => {
    if (scopedServerId(bot, automation) !== targetServer.id || !automationTypes.has(automation.type)) return true;
    result.automations.deleted += 1;
    return false;
  });
  bot.commands = (bot.commands || []).filter((command) => {
    if (scopedServerId(bot, command) !== targetServer.id || !commandNames.has(builderCommandName(command.name))) return true;
    result.commands.deleted += 1;
    return false;
  });
  const panelNames = new Set(history ? history.panels || [] : (plan.panels || []).map((panel) => panel.name));
  bot.savedMessages = (bot.savedMessages || []).filter((message) => {
    if (!panelNames.has(savedMessageLabel(message))) return true;
    result.panels.deleted += 1;
    return false;
  });
  return result;
}

function nextInvoiceId(ws) {
  return `INV-${new Date().getFullYear()}-${String((ws.invoices || []).length + 1).padStart(4, '0')}`;
}

function pushInvoice(ws, { label, amount = 0, status = 'Payée', credits = 0 }) {
  if (!Array.isArray(ws.invoices)) ws.invoices = [];
  ws.invoices.unshift({
    id: nextInvoiceId(ws),
    date: new Date().toISOString(),
    label,
    amount,
    credits,
    status,
  });
  ws.invoices = ws.invoices.slice(0, 50);
}

function assertLimit(ws, kind, current, user) {
  const limits = isAppOwner(user) ? OWNER_LIMITS : effectiveLimits(ws);
  const labels = {
    bots: 'bots',
    courses: 'formations',
    learners: 'apprenants',
    members: 'membres d’équipe',
    commands: 'commandes par bot',
    apiKeys: 'clés API',
  };
  const max = kind === 'commands' ? limits.commandsPerBot : limits[kind];
  if (current >= max) {
    throw bad(
      `Limite du plan ${normalizePlanName(ws.plan)} atteinte (${max} ${labels[kind]}). Passez à un plan supérieur ou utilisez vos crédits.`,
    );
  }
}

const dayKey = (date = new Date()) => new Date(date).toISOString().slice(0, 10);

function computeStats(ws) {
  const commands = ws.bots.flatMap((bot) => bot.commands);
  const executions = commands.reduce((sum, command) => sum + (command.uses || 0), 0);
  const published = ws.courses.filter((course) => course.status === 'published').length;
  const avgProgress = ws.learners.length
    ? Math.round(ws.learners.reduce((sum, learner) => sum + learner.progress, 0) / ws.learners.length)
    : 0;
  const certificates = ws.learners.filter((learner) => learner.progress === 100).length;
  const modules = ws.courses.reduce((sum, course) => sum + course.modules.length, 0);
  const lessons = ws.courses.reduce(
    (sum, course) => sum + course.modules.reduce((count, module) => count + module.lessons.length, 0),
    0,
  );
  const flowRuns = ws.bots.reduce(
    (sum, bot) => sum + (bot.flows || []).reduce((count, flow) => count + (flow.runs || 0), 0),
    0,
  );

  const events = Array.isArray(ws.events) ? ws.events : [];
  const since7d = Date.now() - 7 * 864e5;
  const recent = events.filter((event) => new Date(event.at).getTime() >= since7d);
  const executions7d = recent.filter((event) => event.type === 'command.run').length;
  const flowRuns7d = recent.filter((event) => event.type === 'flow.run').length;
  const activeLearners7d = new Set(
    recent
      .filter((event) => event.type === 'learner.active' || event.type === 'learner.created')
      .map((event) => event.learnerId)
      .filter(Boolean),
  ).size;

  const series = Array.from({ length: 14 }, (_, index) => {
    const date = dayKey(new Date(Date.now() - (13 - index) * 864e5));
    const dayEvents = events.filter((event) => String(event.at || '').slice(0, 10) === date);
    const learners = new Set(
      dayEvents
        .filter((event) => event.type === 'learner.active' || event.type === 'learner.created')
        .map((event) => event.learnerId)
        .filter(Boolean),
    );
    return {
      date,
      commands: dayEvents.filter((event) => event.type === 'command.run').length,
      learners: learners.size,
    };
  });

  const usage = eventUsage(ws);

  return {
    bots: ws.bots.length,
    botsOnline: ws.bots.filter((bot) => getBotRuntime(bot.id).status === 'online').length,
    commands: commands.length,
    executions,
    executions7d,
    flowRuns,
    flowRuns7d,
    activeLearners7d,
    runs: usage.totals,
    topCommands: usage.commands,
    topFlows: usage.flows,
    hasActivity: events.some((event) => ACTIVITY_EVENTS.has(event.type)),
    courses: ws.courses.length,
    published,
    modules,
    lessons,
    learners: ws.learners.length,
    avgProgress,
    certificates,
    team: ws.team.length + 1,
    series,
    perBot: ws.bots.map((bot) => ({
      id: bot.id,
      name: bot.name,
      color: bot.color,
      uses:
        bot.commands.reduce((sum, command) => sum + (command.uses || 0), 0) +
        (bot.flows || []).reduce((sum, flow) => sum + (flow.runs || 0), 0),
      commands: bot.commands.length,
      flows: (bot.flows || []).length,
    })),
  };
}

/**
 * Compte les vraies exécutions par commande et par flux.
 * Les événements donnent le détail (date, source) ; les compteurs du bot
 * servent de secours pour les exécutions antérieures à leur enregistrement.
 */
function eventUsage(ws) {
  const commandStats = new Map();
  const flowStats = new Map();
  const totals = { total: 0, studio: 0, discord: 0 };

  for (const bot of ws.bots) {
    for (const command of bot.commands || []) {
      commandStats.set(command.id, {
        id: command.id,
        name: command.name,
        botId: bot.id,
        botName: bot.name,
        runs: 0,
        studio: 0,
        discord: 0,
        lastRunAt: command.lastUsedAt || null,
      });
    }
    for (const flow of bot.flows || []) {
      if (!flow?.id) continue;
      flowStats.set(flow.id, {
        id: flow.id,
        name: flow.name,
        botId: bot.id,
        botName: bot.name,
        runs: 0,
        studio: 0,
        discord: 0,
        lastRunAt: flow.lastRunAt || null,
      });
    }
  }

  for (const event of Array.isArray(ws.events) ? ws.events : []) {
    if (event.type !== 'command.run' && event.type !== 'flow.run') continue;
    const bucket = event.type === 'command.run' ? commandStats : flowStats;
    const entry = bucket.get(event.type === 'command.run' ? event.commandId : event.flowId);
    if (!entry) continue;
    const source = event.source === 'studio' ? 'studio' : 'discord';
    entry.runs += 1;
    entry[source] += 1;
    if (!entry.lastRunAt || String(event.at) > entry.lastRunAt) entry.lastRunAt = event.at;
    totals.total += 1;
    totals[source] += 1;
  }

  // Le compteur du bot reste la référence quand l'historique d'événements
  // a été purgé : on prend le plus grand des deux, jamais la somme.
  const finalize = (entry, stored) => {
    const runs = Math.max(entry.runs, stored);
    const studio = Math.min(entry.studio, runs);
    return { ...entry, runs, studio, discord: runs - studio };
  };
  const sortRuns = (entries) =>
    entries
      .filter((entry) => entry.runs > 0)
      .sort((a, b) => b.runs - a.runs || String(b.lastRunAt || '').localeCompare(String(a.lastRunAt || '')));

  const commands = sortRuns(
    [...commandStats.values()].map((entry) => {
      const command = ws.bots.find((bot) => bot.id === entry.botId)?.commands.find((item) => item.id === entry.id);
      return finalize(entry, Number(command?.uses) || 0);
    }),
  );
  const flows = sortRuns(
    [...flowStats.values()].map((entry) => {
      const flow = ws.bots.find((bot) => bot.id === entry.botId)?.flows?.find((item) => item.id === entry.id);
      return finalize(entry, Number(flow?.runs) || 0);
    }),
  );
  totals.commands = commands.reduce((sum, entry) => sum + entry.runs, 0);
  totals.flows = flows.reduce((sum, entry) => sum + entry.runs, 0);
  totals.total = Math.max(totals.total, totals.commands + totals.flows);
  return { commands, flows, totals };
}

function workspacePayload(user, req) {
  const ws = getWorkspace(user.id);
  const owner = isAppOwner(user);
  for (const bot of ws.bots) {
    ensureBotFlows(bot);
    ensureBotScripts(bot);
  }
  const { events, ...workspace } = ws;
  workspace.settings = { ...ws.settings, ai: publicAISettings(ws) };
  workspace.bots = ws.bots.map(publicBot);
  ensureTemplates(ws);
  workspace.templates = ws.templates.map((template) =>
    publicTemplate(template, {
      mine: true,
      owned: true,
      snapshot: template.snapshot,
      trust: trustFromSnapshot(template),
    }),
  );
  workspace.deletedBots = (ws.deletedBots || []).map((bot) => ({
    id: bot.id,
    name: bot.name,
    description: bot.description || '',
    color: bot.color || '#7c5cff',
    tags: Array.isArray(bot.tags) ? bot.tags : [],
    deletedAt: bot.deletedAt || null,
  }));
  workspace.team = ws.team.map((member) => ({
    ...member,
    hasAccount: Boolean(findUserByEmail(member.email)),
  }));
  workspace.learners = ws.learners.map((learner) => ({
    ...learner,
    hasAccount: Boolean(findUserByEmail(learner.email)),
  }));
  workspace.server = { keepAlive: keepAliveStatus(), build: BUILD_TAG };
  workspace.credits = Number(ws.credits) || 0;
  workspace.addons = ensureAddons(ws);
  workspace.dailyReward = ws.dailyReward;
  workspace.owner = owner;
  workspace.ownerAccess = owner ? ownerAccessStatus() : null;
  const demoMatch = /^demo-([a-z0-9]{16,40})@kyllbot\.studio$/i.exec(String(user.email || ''));
  return {
    user: { ...publicUser(user), demoCode: demoMatch ? demoMatch[1] : null },
    workspace,
    stats: computeStats(ws),
    billing: {
      plans: publicPlans(ws),
      shop: publicShop(ws),
      limits: owner ? OWNER_LIMITS : effectiveLimits(ws),
      credits: workspace.credits,
      dailyReward: dailyRewardStatus(ws),
      addons: workspace.addons,
      purchases: ws.purchases || [],
      invoices: ws.invoices || [],
    },
    config: {
      google: googleConfigured,
      mail: mailConfigured,
      mailMode,
      passwordSignup: !mailConfigured || process.env.ALLOW_PASSWORD_SIGNUP === '1',
      resetCode: mailConfigured || devLoginEnabled,
      googleRedirectUri: req ? googleRedirectUri(req) : '',
      discordOAuthRedirectUri: req ? discordOAuthRedirectUri(req) : '',
    },
    storage: storageStatus(),
  };
}

/* ------------------------------------------------------------------ */
/* authentication                                                      */
/* ------------------------------------------------------------------ */

const BUILD_TAG = (() => {
  try {
    const sw = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');
    return sw.match(/kyllbot-studio-[^']+/)?.[0] || '';
  } catch {
    return '';
  }
})();

app.get('/api/build', (req, res) => res.json({ ok: true, build: BUILD_TAG, keepAlive: keepAliveStatus() }));

app.get('/api/auth/config', (req, res) => {
  res.json({
    google: googleConfigured,
    ...socialProviders(),
    mail: mailConfigured,
    mailMode,
    passwordSignup: !mailConfigured || process.env.ALLOW_PASSWORD_SIGNUP === '1',
    resetCode: mailConfigured || devLoginEnabled,
    devLogin: devLoginEnabled,
    demo: true,
    googleRedirectUri: googleRedirectUri(req),
    discordLoginRedirectUri: discordLoginRedirectUri(req),
    githubLoginRedirectUri: githubLoginRedirectUri(req),
    discordRedirectUri: discordOAuthRedirectUri(req),
  });
});

app.post(
  '/api/auth/request-code',
  wrap(async (req, res) => {
    const result = await requestLoginCode(req.body?.email, req.ip);
    res.json(result);
  }),
);

app.post(
  '/api/auth/verify-code',
  wrap(async (req, res) => {
    const result = verifyLoginCode(req.body?.email, req.body?.code, req);
    res.json(result);
  }),
);

app.post(
  '/api/auth/reset-code/request',
  wrap(async (req, res) => {
    const result = await requestSecurityCodeReset(req.body?.email, req.ip);
    res.json(result);
  }),
);

app.post(
  '/api/auth/reset-code',
  wrap(async (req, res) => {
    const result = completeSecurityCodeReset(req.body?.email, req.body?.emailCode, req.body || {}, req);
    res.setHeader('Set-Cookie', [sessionCookie(result.token), clearDemoCookie()]);
    res.json({ user: result.user, recoveryCode: result.recoveryCode, mode: result.mode });
  }),
);

app.post(
  '/api/auth/password',
  wrap(async (req, res) => {
    const mode = req.body?.mode === 'register' ? 'register' : 'login';
    const result = mode === 'register'
      ? registerWithPassword(req.body?.email, req.body?.password, req, req.body?.securityCode)
      : loginWithPassword(req.body?.email, req.body?.password, req);
    res.setHeader('Set-Cookie', [sessionCookie(result.token), clearDemoCookie()]);
    res.json({ user: result.user, mode });
  }),
);

app.post(
  '/api/auth/security-code',
  wrap(async (req, res) => {
    const result = completeSecurityChallenge(req.body?.ticket, req.body || {}, req);
    res.setHeader('Set-Cookie', [sessionCookie(result.token), clearDemoCookie()]);
    res.json({ user: result.user, recoveryCode: result.recoveryCode || '', mode: result.mode });
  }),
);

app.post(
  '/api/auth/demo',
  wrap(async (req, res) => {
    const cookieName = 'kyll_demo';
    const requested = String(req.body?.code || '').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 40);
    const cookieValue = String(parseCookies(req.headers.cookie || '')[cookieName] || '').replace(/[^a-z0-9]/gi, '').slice(0, 40);
    const existing = requested.length >= 16 ? requested : cookieValue;
    if (!existing && !allowDemoLogin(req.ip)) {
      throw Object.assign(new Error('Trop de comptes démo créés depuis cette connexion. Réessaie dans une heure.'), { status: 429 });
    }
    const demoId = existing || crypto.randomBytes(12).toString('hex');
    const user = findOrCreateUser(`demo-${demoId}@kyllbot.studio`, { name: 'Alex Démo', provider: 'demo' });
    const { token } = createSession(user.id, req);
    const secure = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === '1';
    res.setHeader('Set-Cookie', [
      `${cookieName}=${demoId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}${secure ? '; Secure' : ''}`,
      sessionCookie(token),
    ]);
    res.json({ user: publicUser(user) });
  }),
);

app.get('/api/auth/google', (req, res) => {
  if (!googleConfigured) {
    return res.redirect('/login?google=unconfigured');
  }
  const state = crypto.randomBytes(16).toString('base64url');
  const secure = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === '1';
  res.setHeader(
    'Set-Cookie',
    `kyll_oauth=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secure ? '; Secure' : ''}`,
  );
  res.redirect(googleAuthUrl(req, state));
});

app.get(
  '/api/auth/google/callback',
  wrap(async (req, res) => {
    const state = parseCookies(req.headers.cookie || '').kyll_oauth;
    if (!googleConfigured || !state || state !== req.query.state) {
      return res.redirect('/login?google=error');
    }
    if (req.query.error) return res.redirect('/login?google=cancelled');
    try {
      const profile = await exchangeGoogleCode(req, String(req.query.code || ''));
      const user = findOrCreateUser(profile.email, {
        name: profile.name,
        avatar: profile.avatar,
        googleId: profile.googleId,
        provider: 'google',
      });
      const challenge = beginSecurityChallenge(user);
      res.setHeader('Set-Cookie', ['kyll_oauth=; Path=/; Max-Age=0', clearDemoCookie()]);
      res.redirect(`/login?security=${encodeURIComponent(challenge.ticket)}&mode=${challenge.mode}`);
    } catch (error) {
      console.error('Google OAuth:', error.message);
      res.redirect('/login?google=error');
    }
  }),
);

function oauthStateCookie(provider, state, secure) {
  return `kyll_oauth_${provider}=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secure ? '; Secure' : ''}`;
}

function oauthSecure() {
  return process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === '1';
}

function finishSocialLogin(req, res, provider, profile) {
  const user = findOrCreateUser(profile.email, {
    name: profile.name,
    avatar: profile.avatar,
    provider,
    discordId: profile.discordId,
    githubId: profile.githubId,
  });
  const challenge = beginSecurityChallenge(user);
  res.setHeader('Set-Cookie', [`kyll_oauth_${provider}=; Path=/; Max-Age=0`, clearDemoCookie()]);
  res.redirect(`/login?security=${encodeURIComponent(challenge.ticket)}&mode=${challenge.mode}`);
}

app.get('/api/auth/discord', (req, res) => {
  if (!discordLoginConfigured) return res.redirect('/login?discord=unconfigured');
  const state = crypto.randomBytes(16).toString('base64url');
  res.setHeader('Set-Cookie', oauthStateCookie('discord', state, oauthSecure()));
  res.redirect(discordLoginAuthUrl(req, state));
});

app.get(
  '/api/auth/discord/callback',
  wrap(async (req, res) => {
    const state = parseCookies(req.headers.cookie || '').kyll_oauth_discord;
    if (!discordLoginConfigured || !state || state !== req.query.state) {
      return res.redirect('/login?discord=error');
    }
    if (req.query.error) return res.redirect('/login?discord=cancelled');
    try {
      const profile = await exchangeDiscordLoginCode(req, String(req.query.code || ''));
      finishSocialLogin(req, res, 'discord', profile);
    } catch (error) {
      console.error('Discord OAuth:', error.message);
      res.redirect(`/login?discord=${error.code === 'noemail' ? 'noemail' : 'error'}`);
    }
  }),
);

app.get('/api/auth/github', (req, res) => {
  if (!githubLoginConfigured) return res.redirect('/login?github=unconfigured');
  const state = crypto.randomBytes(16).toString('base64url');
  res.setHeader('Set-Cookie', oauthStateCookie('github', state, oauthSecure()));
  res.redirect(githubLoginAuthUrl(req, state));
});

app.get(
  '/api/auth/github/callback',
  wrap(async (req, res) => {
    const state = parseCookies(req.headers.cookie || '').kyll_oauth_github;
    if (!githubLoginConfigured || !state || state !== req.query.state) {
      return res.redirect('/login?github=error');
    }
    if (req.query.error) return res.redirect('/login?github=cancelled');
    try {
      const profile = await exchangeGithubLoginCode(req, String(req.query.code || ''));
      finishSocialLogin(req, res, 'github', profile);
    } catch (error) {
      console.error('GitHub OAuth:', error.message);
      res.redirect(`/login?github=${error.code === 'noemail' ? 'noemail' : 'error'}`);
    }
  }),
);

app.post('/api/auth/logout', (req, res) => {
  destroySession(req);
  res.setHeader('Set-Cookie', [clearCookie(), clearDemoCookie()]);
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* accès créateur                                                      */
/* ------------------------------------------------------------------ */

function requireAppOwner(req) {
  if (!isAppOwner(req.user)) {
    throw Object.assign(new Error('Accès créateur réservé.'), { status: 403 });
  }
}

app.get(
  '/api/system/health',
  requireAuth,
  wrap(async (req, res) => {
    requireAppOwner(req);
    res.set('Cache-Control', 'no-store');
    res.json(healthDetails());
  }),
);

app.get(
  '/api/owner/access',
  requireAuth,
  wrap(async (req, res) => {
    requireAppOwner(req);
    res.json({ access: ownerAccessStatus(), limits: OWNER_LIMITS });
  }),
);

app.post(
  '/api/owner/access-code',
  requireAuth,
  wrap(async (req, res) => {
    requireAppOwner(req);
    const code = generateOwnerCode();
    setOwnerCode(code);
    persist();
    res.json({ code, access: ownerAccessStatus() });
  }),
);

app.delete(
  '/api/owner/access-code',
  requireAuth,
  wrap(async (req, res) => {
    requireAppOwner(req);
    revokeOwnerCode();
    persist();
    res.json({ access: ownerAccessStatus() });
  }),
);

app.post(
  '/api/owner/unlock',
  wrap(async (req, res) => {
    if (!canAttemptOwnerUnlock(req.ip)) {
      throw Object.assign(new Error('Trop de tentatives. Réessayez dans quelques minutes.'), { status: 429 });
    }
    const user = ownerUser();
    if (!user || !verifyOwnerCode(req.body?.code)) {
      throw Object.assign(new Error('Code créateur invalide.'), { status: 401 });
    }
    persist();
    const { token } = createSession(user.id, req);
    res.setHeader('Set-Cookie', [sessionCookie(token), clearDemoCookie()]);
    res.json({ ok: true, user: publicUser(user) });
  }),
);

function serializeWorkspace(payload) {
  try {
    return JSON.stringify(payload);
  } catch {
    for (const bot of payload?.workspace?.bots || []) {
      const runtime = bot.runtime || {};
      bot.runtime = { status: runtime.status || 'offline', logs: [] };
    }
    return JSON.stringify(payload);
  }
}

app.get('/api/me', (req, res) => {
  const user = userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Non authentifié.' });
  const started = Date.now();
  try {
    const payload = workspacePayload(user, req);
    const body = serializeWorkspace(payload);
    const elapsed = Date.now() - started;
    if (elapsed > 3000) console.warn(`[perf] /api/me ${elapsed} ms · ${(body.length / 1024).toFixed(0)} Ko`);
    res.type('json').send(body);
  } catch (error) {
    console.error('[api/me]', error);
    res.status(500).json({ error: `Chargement impossible : ${error.message}` });
  }
});

app.get('/api/stats', (req, res) => {
  const user = userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Non authentifié.' });
  try {
    const ws = getWorkspace(user.id);
    res.set('Cache-Control', 'no-store');
    res.json({
      at: new Date().toISOString(),
      stats: computeStats(ws),
      credits: Number(ws.credits) || 0,
      dailyReward: dailyRewardStatus(ws),
      bots: ws.bots.map((bot) => {
        const runtime = getBotRuntime(bot.id);
        return {
          id: bot.id,
          status: runtime.status,
          uptime: botUptimeSummary(bot),
          uses: (bot.commands || []).reduce((total, command) => total + (command.uses || 0), 0),
          lastSyncAt: runtime.lastSyncAt,
        };
      }),
    });
  } catch (error) {
    console.error('[api/stats]', error);
    res.status(500).json({ error: `Statistiques indisponibles : ${error.message}` });
  }
});

app.get('/api/diag', (req, res) => {
  const user = userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Non authentifié.' });
  const started = Date.now();
  try {
    const payload = workspacePayload(user, req);
    const body = JSON.stringify(payload);
    const ws = payload.workspace || {};
    res.json({
      ok: true,
      build: BUILD_TAG,
      elapsedMs: Date.now() - started,
      sizeKo: Math.round(body.length / 1024),
      bots: (ws.bots || []).length,
      flows: (ws.bots || []).reduce((total, bot) => total + (bot.flows || []).length, 0),
      commands: (ws.bots || []).reduce((total, bot) => total + (bot.commands || []).length, 0),
      courses: (ws.courses || []).length,
      learners: (ws.learners || []).length,
      keepAlive: keepAliveStatus(),
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      uptimeSec: Math.round(process.uptime()),
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message, stack: String(error.stack || '').slice(0, 600) });
  }
});

app.patch(
  '/api/me',
  requireAuth,
  wrap(async (req, res) => {
    const name = str(req.body?.name, 60);
    if (name.length < 2) throw bad('Le nom doit contenir au moins 2 caractères.');
    req.user.name = name;
    persist();
    res.json({ user: publicUser(req.user) });
  }),
);

/* ------------------------------------------------------------------ */
/* workspace                                                           */
/* ------------------------------------------------------------------ */

app.get('/api/workspace', requireAuth, (req, res) => {
  res.json(workspacePayload(req.user, req));
});

app.patch(
  '/api/settings',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const body = req.body || {};
    if (body.studioName !== undefined) ws.studioName = str(body.studioName, 60) || 'KyllBot Studio';
    if (body.timezone !== undefined) ws.settings.timezone = str(body.timezone, 60);
    if (body.language !== undefined) ws.settings.language = ['fr', 'en', 'es'].includes(body.language) ? body.language : 'fr';
    if (body.notifications && typeof body.notifications === 'object') {
      for (const key of ['email', 'product', 'weekly']) {
        if (body.notifications[key] !== undefined) ws.settings.notifications[key] = Boolean(body.notifications[key]);
      }
    }
    if (body.branding) ws.settings.branding.accent = pickColors(body.branding.accent);
    if (body.appearance && typeof body.appearance === 'object') {
      ws.settings.appearance = sanitizeAppearance(body.appearance, ws.settings.appearance || {});
    }
    if (body.ai && typeof body.ai === 'object') {
      const current = ws.settings.ai && typeof ws.settings.ai === 'object' ? ws.settings.ai : {};
      if (body.ai.provider !== undefined) {
        current.provider = AI_SETTING_PROVIDERS.has(body.ai.provider) ? body.ai.provider : 'auto';
      }
      if (body.ai.model !== undefined) current.model = str(body.ai.model, 60);
      if (body.ai.clearKey === true) {
        delete current.keyEnc;
        delete current.keyHint;
        delete current.keyAt;
      }
      const rawKey = String(body.ai.apiKey || '').trim();
      if (rawKey) {
        if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(rawKey)) throw bad('La clé OpenAI (ChatGPT) doit commencer par « sk- ».');
        current.keyEnc = encryptSecret(rawKey);
        current.keyHint = `…${rawKey.slice(-4)}`;
        current.keyAt = new Date().toISOString();
        if (!current.provider) current.provider = 'openai';
      }
      ws.settings.ai = current;
    }
    if (body.plan !== undefined && PLAN_NAMES.includes(body.plan)) {
      const nextPlan = normalizePlanName(body.plan);
      if (nextPlan !== ws.plan) {
        const target = publicPlans(ws).find((entry) => entry.id === nextPlan);
        if (target && target.credits > 0) {
          throw bad('Les plans payants s’activent avec des crédits depuis la boutique de facturation.');
        }
        const previousPlan = ws.plan;
        ws.plan = nextPlan;
        pushActivity(ws, 'team', `Le plan du studio est passé de ${previousPlan} à ${nextPlan}`);
        recordEvent(ws, 'plan.change', { from: previousPlan, to: nextPlan });
      }
    }
    persist();
    res.json({ ok: true });
  }),
);

/* ------------------------------------------------------------------ */
/* bots & commands                                                     */
/* ------------------------------------------------------------------ */

app.post(
  '/api/bots',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const name = str(req.body?.name, 60);
    if (name.length < 2) throw bad('Le nom du bot doit contenir au moins 2 caractères.');
    assertLimit(ws, 'bots', ws.bots.length, req.user);
    const bot = {
      id: newId(),
      createdBy: req.user.id,
      name,
      description: str(req.body?.description, 240),
      prefix: str(req.body?.prefix, 4) || '!',
      status: 'draft',
      color: pickColors(req.body?.color),
      tags: Array.isArray(req.body?.tags) ? req.body.tags.slice(0, 5).map((t) => str(t, 24)) : [],
      discord: defaultDiscordServer({ name, tags: Array.isArray(req.body?.tags) ? req.body.tags : [] }),
      tokenHint: '••••••••',
      tokenHash: null,
      tokenEnc: null,
      tokenNeedsReconnect: false,
      tokenUpdatedAt: null,
      discordAccount: null,
      createdAt: new Date().toISOString(),
      commands: [],
      automations: [
        { id: newId(), type: 'welcome', label: "Message d'accueil", enabled: false, config: {} },
        { id: newId(), type: 'moderation', label: 'Modération automatique', enabled: false, config: {} },
      ],
      flows: [],
      scripts: [],
      scheduledMessages: [],
      savedMessages: [],
      aiLog: [],
    };
    if (req.body?.token) await applyBotToken(bot, req.body.token);
    ws.bots.unshift(bot);
    pushActivity(ws, 'bot', `Le bot « ${bot.name} » a été créé`);
    recordEvent(ws, 'bot.created', { botId: bot.id });
    persist();
    const runtime = bot.tokenEnc ? await connectBot(bot) : getBotRuntime(bot.id);
    res.status(201).json({ bot: publicBot(bot), runtime });
  }),
);

app.get(
  '/api/bots/:id/ai-log',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    assertBotCreator(ws, bot, req.user);
    const entries = (Array.isArray(bot.aiLog) ? bot.aiLog : [])
      .slice(0, AI_LOG_LIMIT)
      .map((entry) => ({
        id: str(entry?.id, 80),
        at: str(entry?.at, 40),
        guildId: str(entry?.guildId, 40),
        guildName: str(entry?.guildName, 100),
        channelId: str(entry?.channelId, 40),
        channelName: str(entry?.channelName, 100),
        userId: str(entry?.userId, 40),
        userName: str(entry?.userName, 80) || 'Membre',
        userTag: str(entry?.userTag, 80),
        userAvatar: str(entry?.userAvatar, 500),
        message: str(entry?.message, 1000),
        prompt: str(entry?.prompt, 1200),
        reply: str(entry?.reply, 4000),
        model: str(entry?.model, 80),
        provider: str(entry?.provider, 20) || 'auto',
        flowId: str(entry?.flowId, 80),
        flowName: str(entry?.flowName, 80),
      }));
    res.json({ botId: bot.id, entries, limit: AI_LOG_LIMIT });
  }),
);

app.post(
  '/api/bots/:id/token',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    await applyBotToken(bot, req.body?.token);
    pushActivity(ws, 'bot', `Le token Discord de ${bot.name} a été mis à jour`);
    recordEvent(ws, 'bot.token', { botId: bot.id });
    persist();
    const runtime = await connectBot(bot);
    res.json({ bot: publicBot(bot), runtime });
  }),
);

app.delete(
  '/api/bots/:id/token',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    bot.tokenHash = null;
    bot.tokenEnc = null;
    bot.tokenHint = '••••••••';
    bot.tokenNeedsReconnect = false;
    bot.tokenUpdatedAt = null;
    bot.discordAccount = null;
    if (bot.status === 'online') bot.status = 'offline';
    bot.desiredStatus = 'offline';
    await stopBot(bot.id);
    recordEvent(ws, 'bot.token.removed', { botId: bot.id });
    persist();
    res.json({ bot: publicBot(bot), runtime: getBotRuntime(bot.id) });
  }),
);

app.post(
  '/api/bots/:id/test',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    try {
      const result = await testBotConnection(bot.id);
      res.json(result);
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.post(
  '/api/bots/:id/sync',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    try {
      const metadata = await syncDiscordMetadata(bot.id).catch((error) => ({ ok: false, error: error.message }));
      const result = await syncBotCommands(bot.id);
      res.json({ ...result, metadata, runtime: getBotRuntime(bot.id) });
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.post(
  '/api/bots/:id/commands/sync',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    try {
      const result = await syncBotCommands(bot.id);
      res.json({ ...result, bot: publicBot(bot), runtime: getBotRuntime(bot.id) });
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.get(
  '/api/bots/:id/discord/guilds',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    try {
      const guilds = await listBotGuilds(bot.id);
      res.json({ guilds, bot: publicBot(bot) });
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.get(
  '/api/bots/:id/discord/oauth/start',
  requireAuth,
  (req, res) => {
    try {
      const ws = getWorkspace(req.user.id);
      const bot = findOr404(ws.bots, req.params.id, 'Bot');
      if (!bot.tokenEnc) throw new Error('Ajoute le token du bot avant de voir tes serveurs Discord.');
      const token = decryptSecret(bot.tokenEnc);
      res.redirect(createDiscordOAuthUrl(req, bot, token, req.user.id));
    } catch (error) {
      const botPath = error.status === 404 ? '' : `/${encodeURIComponent(req.params.id)}`;
      res.redirect(`/app?discord_oauth_error=${encodeURIComponent(error.message)}#/bots${botPath}`);
    }
  },
);

app.get('/api/discord/oauth/callback', async (req, res) => {
  const state = String(req.query.state || '');
  try {
    const result = await completeDiscordOAuth(state, String(req.query.code || ''), String(req.query.error || ''));
    if (result.botId) {
      res.redirect(`/app?discord_oauth=${encodeURIComponent(state)}#/bots/${encodeURIComponent(result.botId)}`);
    } else {
      res.redirect('/app?discord_oauth_error=Autorisation%20Discord%20expir%C3%A9e.#/bots');
    }
  } catch (error) {
    const botPath = error.botId ? `/${encodeURIComponent(error.botId)}` : '';
    res.redirect(`/app?discord_oauth_error=${encodeURIComponent(error.message)}#/bots${botPath}`);
  }
});

app.get(
  '/api/discord/oauth/result',
  requireAuth,
  wrap(async (req, res) => {
    const result = takeDiscordOAuthResult(String(req.query.state || ''), req.user.id);
    if (!result) throw Object.assign(new Error('Résultat d’autorisation expiré. Recommence depuis le bot.'), { status: 404 });
    res.json(result);
  }),
);

app.post(
  '/api/bots/:id/discord/test-forum-post',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    res.json(await testForumPost(bot.id, str(req.body?.flowId, 60), str(req.body?.blockId, 60)));
  }),
);

app.get(
  '/api/bots/:id/discord/live-channels',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    res.json(liveGuildChannels(bot.id) || { channels: [] });
  }),
);

app.post(
  '/api/bots/:id/discord/sync',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    try {
      const metadata = await syncDiscordMetadata(bot.id, req.body?.guildId);
      res.json({ ...metadata, bot: publicBot(bot), runtime: getBotRuntime(bot.id) });
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.post(
  '/api/bots/:id/discord/server',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const guildId = str(req.body?.guildId || req.body?.serverId, 30);
    if (!guildId) throw bad('Choisis un serveur.');
    const target = (bot.discord?.servers || []).find((server) => server.id === guildId || server.guildId === guildId);
    if (!target) throw bad('Serveur introuvable dans ce bot.');
    bot.discord = selectDiscordServer(bot.discord, target.id, bot);
    persist();
    // La synchro Discord peut dépasser le délai du proxy : elle tourne en arrière-plan.
    if (bot.tokenEnc && target.guildId) {
      syncDiscordMetadata(bot.id, target.guildId).catch((error) =>
        console.warn('[discord] synchro après changement de serveur :', error?.message || error),
      );
    }
    res.json({ bot: publicBot(bot), metadata: null, runtime: getBotRuntime(bot.id) });
  }),
);

app.get(
  '/api/bots/:id/discord/members',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    res.json(await listBotMembers(bot.id, str(req.query.guildId, 30)));
  }),
);

app.post(
  '/api/bots/:id/flows/:flowId/blocks/:blockId/run',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const result = await runFlowBlockNow({
      bot,
      ws,
      flowId: req.params.flowId,
      blockId: req.params.blockId,
      memberId: str(req.body?.memberId, 30),
      guildId: str(req.body?.guildId, 30),
    });
    if (result.ok) {
      const flow = (bot.flows || []).find((entry) => entry.id === req.params.flowId);
      if (flow) {
        flow.runs = (flow.runs || 0) + 1;
        flow.lastRunAt = new Date().toISOString();
        recordEvent(ws, 'flow.run', {
          botId: bot.id,
          flowId: flow.id,
          source: result.sent ? 'discord' : 'studio',
        });
        persist();
      }
    }
    res.status(result.ok ? 200 : 400).json(result);
  }),
);

app.post(
  '/api/bots/:id/flows/:flowId/blocks/:blockId/check-menu',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const flow = (bot.flows || []).find((entry) => entry.id === req.params.flowId);
    const block = flow?.blocks?.find((entry) => entry.id === req.params.blockId);
    if (!flow || !block) throw Object.assign(new Error('Bloc introuvable.'), { status: 404 });
    const options = String(block.selectOptions || '')
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 25);
    const single = Boolean(block.selectSingle);
    const min = Math.max(1, Number(block.selectMin) || 1);
    const rawMax = Number(block.selectMax);
    const max = single ? 1 : Math.min(Math.max(min, rawMax > 1 ? rawMax : 25), Math.max(1, options.length));
    res.json({ ok: true, options, min, max, single, selectMax: block.selectMax ?? null, selectMin: block.selectMin ?? null });
  }),
);

app.delete(
  '/api/bots/:id/discord/servers/:serverId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const key = str(req.params.serverId, 60);
    const target = (bot.discord?.servers || []).find((server) => server.id === key || server.guildId === key);
    if (!target) throw Object.assign(new Error('Serveur introuvable dans ce bot.'), { status: 404 });

    const result = removeDiscordServer(bot.discord, target.id, bot);
    bot.discord = result.discord;

    const scopeKeys = new Set([target.id, target.guildId].filter(Boolean).map(String));
    const stripScoped = (items) =>
      (items || []).filter((item) => !scopeKeys.has(String(item?.serverId || '').trim()));
    const counts = {};
    for (const [field, label] of [
      ['commands', 'commande(s)'],
      ['flows', 'flux'],
      ['automations', 'automatisation(s)'],
      ['scheduledMessages', 'message(s) programmé(s)'],
    ]) {
      const before = Array.isArray(bot[field]) ? bot[field].length : 0;
      bot[field] = stripScoped(bot[field]);
      counts[field] = before - bot[field].length;
      if (counts[field]) counts[field] = `${counts[field]} ${label}`;
    }

    pushActivity(ws, 'bot', `Le serveur « ${target.guildName || target.name || 'Discord'} » a été retiré du site (le bot reste sur Discord)`);
    persist();
    res.json({
      ok: true,
      bot: publicBot(bot),
      removed: { id: target.id, guildId: target.guildId, name: target.guildName || target.name || 'Serveur Discord' },
      counts,
      runtime: getBotRuntime(bot.id),
    });
  }),
);

function builderChatHistory(body) {
  const raw = Array.isArray(body?.history) ? body.history.slice(-12) : [];
  return raw
    .map((entry) => ({
      role: entry?.role === 'ai' ? 'ai' : 'user',
      text: str(entry?.text, 600),
    }))
    .filter((entry) => entry.text);
}

// Seuls les vrais salons Discord (ID neige) comptent comme « déjà présents » :
// les serveurs de démonstration du studio portent des IDs `ch-1`/`role-1` et
// ne doivent jamais faire croire que le serveur est déjà rempli.
const SNOWFLAKE = /^\d{17,20}$/;

function builderExistingFromBot(bot, guildId) {
  const target = String(guildId || '');
  if (!SNOWFLAKE.test(target)) return null;
  const discord = bot.discord || {};
  const servers = Array.isArray(discord.servers) && discord.servers.length ? discord.servers : discord.guildId ? [discord] : [];
  const server = servers.find((entry) => String(entry.guildId || entry.id || '') === target);
  if (!server) return null;
  const channels = (server.channels || []).filter((channel) => SNOWFLAKE.test(String(channel.id || '')));
  const roles = (server.roles || []).filter((role) => SNOWFLAKE.test(String(role.id || '')));
  if (!channels.length && !roles.length) return null;
  return {
    categories: Array.isArray(server.categories) ? server.categories : [],
    channels: channels.map((channel) => ({ name: channel.name, type: channel.type })),
    roles: roles.map((role) => ({ name: role.name })),
    syncedAt: String(server.syncedAt || ''),
  };
}

const builderSyncCache = new Map();

// Une synchro Discord au plus toutes les 2 minutes par bot : sans ça, un salon
// supprimé côté Discord resterait « déjà présent » dans l'aperçu.
async function builderExistingFresh(bot, guildId) {
  const target = String(guildId || '');
  if (!bot.tokenEnc || !SNOWFLAKE.test(target)) return builderExistingFromBot(bot, target);
  const last = builderSyncCache.get(bot.id) || 0;
  if (Date.now() - last > 120000) {
    builderSyncCache.set(bot.id, Date.now());
    try {
      await syncDiscordMetadata(bot.id, target);
    } catch (error) {
      // Serveur injoignable : on garde la dernière synchro connue.
    }
  }
  return builderExistingFromBot(bot, target);
}

app.post(
  '/api/bots/:id/server-builder/preview',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const prompt = str(req.body?.prompt, 2000);
    if (prompt.length < 10) throw bad('Décris ton serveur en quelques mots pour lancer la construction.');
    const guildId = str(req.body?.guildId, 30);
    if (guildId && !/^\d{17,20}$/.test(guildId)) throw bad('Choisis un serveur Discord valide.');
    const styles = req.body?.styles && typeof req.body.styles === 'object' ? req.body.styles : {};
    const styleSeed = str(req.body?.styleSeed, 80);
    const serverName = str(req.body?.serverName, 100);
    const options = builderOptionsFromBody(req.body);
    const existing = await builderExistingFresh(bot, guildId);
    const history = builderChatHistory(req.body);
    const plan = filterServerPlan(
      await generateServerPlan(composeChatPrompt(prompt, history), {
        botName: bot.name,
        styles,
        serverName,
        styleSeed,
        existing,
        cacheKey: `${req.user.id}:${bot.id}:preview:${aiCacheTag(ws)}`,
        ai: workspaceAIConfig(ws),
      }),
      options,
    );
    plan.chatIntro = buildChatIntro(plan);
    delete plan.existingKeys;
    res.json({ plan, guildId, existing });
  }),
);

app.post(
  '/api/bots/:id/server-builder/chat',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const prompt = str(req.body?.prompt, 2000);
    if (prompt.length < 10) throw bad('Décris ton serveur en quelques mots avant de discuter avec l’assistant.');
    const message = str(req.body?.message, 600).trim();
    if (message.length < 2) throw bad('Écris un message pour l’assistant.');
    const guildId = str(req.body?.guildId, 30);
    if (guildId && !/^\d{17,20}$/.test(guildId)) throw bad('Choisis un serveur Discord valide.');
    const styles = req.body?.styles && typeof req.body.styles === 'object' ? req.body.styles : {};
    const styleSeed = str(req.body?.styleSeed, 80);
    const serverName = str(req.body?.serverName, 100);
    const options = builderOptionsFromBody(req.body);
    const existing = await builderExistingFresh(bot, guildId);
    const history = builderChatHistory(req.body);
    const previous = req.body?.previous && typeof req.body.previous === 'object' ? req.body.previous : null;
    // « ajoute un rôle de coach » ne doit pas faire disparaître un rôle existant :
// les rôles du plan courant sont conservés en plus des rôles nommés.
function chatKeepRoles(message, previous) {
  const keep = Array.isArray(previous?.explicitRoles) ? [...previous.explicitRoles] : [];
  if (/\b(ajoute|ajouter|rajoute|rajouter|plus|encore)\b/i.test(String(message || ''))) {
    keep.push(...(Array.isArray(previous?.roles) ? previous.roles : []));
  }
  return keep;
}

const effectivePrompt = composeChatPrompt(prompt, [...history, { role: 'user', text: message }], { previous });
    const plan = filterServerPlan(
      await generateServerPlan(effectivePrompt, {
        botName: bot.name,
        styles,
        serverName,
        styleSeed,
        existing,
        theme: detectThemeChange(message) || String(previous?.themeKey || ''),
        keywordText: prompt,
        keepRoles: chatKeepRoles(message, previous),
        cacheKey: `${req.user.id}:${bot.id}:chat:${aiCacheTag(ws)}`,
        ai: workspaceAIConfig(ws),
      }),
      options,
    );
    plan.chatIntro = buildChatIntro(plan);
    const reply = buildChatReply({ message, plan, previous });
    delete plan.existingKeys;
    res.json({ reply, plan, guildId, existing });
  }),
);

app.post(
  '/api/bots/:id/server-builder/apply',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const prompt = str(req.body?.prompt, 2000);
    if (prompt.length < 10) throw bad('Décris ton serveur en quelques mots pour lancer la construction.');
    const guildId = str(req.body?.guildId, 30);
    if (!/^\d{17,20}$/.test(guildId)) throw bad('Choisis un serveur Discord valide.');
    if (!bot.tokenEnc) throw bad('Ajoute le token Discord du bot dans Paramètres avant de construire le serveur.');

    const options = builderOptionsFromBody(req.body);
    const styles = req.body?.styles && typeof req.body.styles === 'object' ? req.body.styles : {};
    const styleSeed = str(req.body?.styleSeed, 80);
    const serverName = str(req.body?.serverName, 100);
    const existing = builderExistingFromBot(bot, guildId);
    const plan = filterServerPlan(
      await generateServerPlan(prompt, {
        botName: bot.name,
        styles,
        serverName,
        styleSeed,
        existing,
        cacheKey: `${req.user.id}:${bot.id}:preview:${aiCacheTag(ws)}`,
        ai: workspaceAIConfig(ws),
      }),
      options,
    );
    const result = await applyServerPlan(bot.id, guildId, plan, options);

    let sync = null;
    let syncError = null;
    try {
      sync = await syncDiscordMetadata(bot.id, guildId);
    } catch (error) {
      syncError = error.message;
    }

    const targetServer = (bot.discord?.servers || []).find(
      (server) => server.guildId === guildId || server.id === guildId,
    ) || null;
    const content = applyBuilderContent(ws, bot, targetServer, plan, options);
    if (targetServer && options.panels !== false && content.panels?.names?.length) {
      content.panels.sent = 0;
      content.panels.failed = [];
      for (const panelName of content.panels.names) {
        const saved = (bot.savedMessages || []).find((message) => savedMessageLabel(message) === panelName);
        if (!saved) continue;
        try {
          await sendSavedMessageNow(bot.id, saved.id);
          content.panels.sent += 1;
        } catch (error) {
          content.panels.failed.push({ name: panelName, message: error.message });
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
    rememberBuilderHistory(bot, guildId, plan, result, content);
    let commandSync = null;
    let commandSyncError = null;
    if (bot.tokenEnc && (content.commands.created || content.flows.created)) {
      try {
        commandSync = await syncBotCommands(bot.id);
      } catch (error) {
        commandSyncError = error.message;
      }
    }

    const counts = `${result.roles.created} rôle(s), ${result.categories.created} catégorie(s), ${result.channels.created} salon(s), ${content.commands.created} commande(s), ${content.flows.created} flux, ${content.automations.created} automatisation(s) et ${content.panels.created} panneau(x) dont ${content.panels.sent || 0} envoyé(s)`;
    pushActivity(ws, 'bot', `KyllBot a construit ${counts} sur « ${result.guildName || 'un serveur'} »`);
    recordEvent(ws, 'bot.server-builder', { botId: bot.id, guildId, counts: result, content });
    persist();
    res.json({ plan, result, sync, syncError, content, commandSync, commandSyncError, contentError: targetServer ? null : 'Serveur Discord non synchronisé : les commandes, flux et automatisations n’ont pas été ajoutés.' });
  }),
);

/* ------------------------------------------------------------------ */
/* Codage : scripts écrits à la main                                   */
/* ------------------------------------------------------------------ */

app.get('/api/coding/modes', requireAuth, (req, res) => {
  res.json({ modes: SCRIPT_MODES });
});

app.post(
  '/api/bots/:id/scripts',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const scripts = ensureBotScripts(bot);
    if (scripts.length >= 40) throw bad('Limite de 40 scripts atteinte pour ce bot.');
    const draft = sanitizeScript(req.body || {});
    if (!draft.name) throw bad('Donne un nom au script.');
    const check = checkScript(draft.code, draft.mode);
    if (!check.ok) return res.status(422).json({ error: 'Le script contient des erreurs.', check, script: draft });
    const script = { ...draft, id: newId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    scripts.push(script);
    pushActivity(ws, 'bot', `Script « ${script.name} » ajouté à ${bot.name}`);
    recordEvent(ws, 'script.created', { botId: bot.id, scriptId: script.id });
    persist();
    refreshScripts(bot.id).catch(() => {});
    res.status(201).json({ script, check, bot: publicBot(bot) });
  }),
);

app.patch(
  '/api/bots/:id/scripts/:scriptId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const script = findOr404(ensureBotScripts(bot), req.params.scriptId, 'Script');
    const next = sanitizeScript(req.body || {}, script);
    if (!next.name) throw bad('Donne un nom au script.');
    const check = checkScript(next.code, next.mode);
    if (!check.ok && req.body?.force !== true) {
      return res.status(422).json({ error: 'Le script contient des erreurs.', check, script: next });
    }
    Object.assign(script, next, { updatedAt: new Date().toISOString() });
    persist();
    refreshScripts(bot.id).catch(() => {});
    res.json({ script, check, bot: publicBot(bot) });
  }),
);

app.delete(
  '/api/bots/:id/scripts/:scriptId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    findOr404(ensureBotScripts(bot), req.params.scriptId, 'Script');
    bot.scripts = bot.scripts.filter((entry) => entry.id !== req.params.scriptId);
    persist();
    refreshScripts(bot.id).catch(() => {});
    res.json({ ok: true, bot: publicBot(bot) });
  }),
);

app.post(
  '/api/bots/:id/scripts/check',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    findOr404(ws.bots, req.params.id, 'Bot');
    const code = String(req.body?.code || '').slice(0, 20000);
    const mode = String(req.body?.mode || 'slash');
    res.json({ check: checkScript(code, mode) });
  }),
);

app.post(
  '/api/bots/:id/scripts/assist',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const message = str(req.body?.message, 1500);
    if (message.length < 3) throw bad('Décris ce que le bot doit faire.');
    const draft = sanitizeScript(req.body?.script || { mode: req.body?.mode });
    const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const history = (Array.isArray(req.body?.history) ? req.body.history : [])
      .slice(-6)
      .map((entry) => ({ role: entry?.role === 'assistant' ? 'assistant' : 'user', text: str(entry?.text, 800) }))
      .filter((entry) => entry.text);
    const result = await codingAssist({
      botName: bot.name,
      script: draft,
      message,
      answers,
      history,
      servers: (bot.discord?.servers || []).map((server) => ({
        name: server.guildName || server.name || '',
        id: server.guildId || server.id || '',
      })),
      ai: workspaceAIConfig(ws),
    });
    res.json({ ...result, check: checkScript(result.code, result.mode || draft.mode) });
  }),
);

app.post(
  '/api/ai/template',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const kind = req.body?.kind === 'course' ? 'course' : 'bot';
    const draft = await templateAssist({
      prompt: str(req.body?.prompt, 600),
      kind,
      ai: workspaceAIConfig(ws),
    });
    if (draft?.error) throw bad(draft.error);
    const trust = analyzeTemplate({
      kind,
      snapshot: draft,
      name: draft.name || draft.title,
      description: draft.description,
      price: 0,
    });
    res.json({ template: { ...draft, trust } });
  }),
);

app.post(
  '/api/ai/course',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const level = ['Débutant', 'Intermédiaire', 'Avancé'].includes(req.body?.level) ? req.body.level : '';
    const draft = await courseAssist({
      prompt: str(req.body?.prompt, 600),
      level,
      category: str(req.body?.category, 40),
      ai: workspaceAIConfig(ws),
    });
    if (draft?.error) throw bad(draft.error);
    res.json({ course: draft });
  }),
);

app.post(
  '/api/ai/flow',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const botId = str(req.body?.botId, 60);
    const bot = botId ? ws.bots.find((entry) => entry.id === botId) : null;
    const flowId = str(req.body?.flowId, 60);
    const flow = bot && flowId ? (bot.flows || []).find((entry) => entry.id === flowId) : null;
    const history = Array.isArray(req.body?.history)
      ? req.body.history.slice(-8).map((entry) => ({ role: entry?.role === 'assistant' ? 'assistant' : 'user', text: str(entry?.text, 400) }))
      : [];
    const result = await flowAssist({
      prompt: str(req.body?.prompt, 600),
      history,
      flow: flow ? { name: flow.name, trigger: flow.trigger, blocks: flow.blocks } : null,
      ai: workspaceAIConfig(ws),
    });
    if (result?.error) throw bad(result.error);
    res.json(result);
  }),
);

app.post(
  '/api/ai/automation',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const botId = str(req.body?.botId, 60);
    const bot = botId ? ws.bots.find((entry) => entry.id === botId) : null;
    const history = Array.isArray(req.body?.history)
      ? req.body.history.slice(-8).map((entry) => ({ role: entry?.role === 'assistant' ? 'assistant' : 'user', text: str(entry?.text, 400) }))
      : [];
    const result = await automationAssist({
      prompt: str(req.body?.prompt, 600),
      history,
      automations: (bot?.automations || []).map((entry) => ({ id: entry.id, type: entry.type, label: entry.label, config: entry.config })),
      ai: workspaceAIConfig(ws),
    });
    if (result?.error) throw bad(result.error);
    res.json(result);
  }),
);

/* ------------------------------------------------------------------ */
/* IA : jeton d'accès et manifeste des capacités                       */
/* ------------------------------------------------------------------ */

const hashAIToken = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

function aiTokenOwner(req) {
  const header = String(req.headers.authorization || '');
  const bearer = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  const token = bearer || str(req.query?.token, 200);
  if (token.length < 20) return null;
  const wanted = hashAIToken(token);
  for (const [ownerId, workspace] of Object.entries(db.workspaces || {})) {
    const stored = workspace?.settings?.aiToken?.hash;
    if (stored && stored === wanted) return { ownerId, workspace, user: findUserById(ownerId) };
  }
  return null;
}

app.get(
  '/api/ai/token',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const token = ws.settings?.aiToken;
    res.json({
      token: token
        ? { hint: token.hint, createdAt: token.createdAt, lastUsed: token.lastUsed || null }
        : null,
    });
  }),
);

app.post(
  '/api/ai/token',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const secret = `kyll_ai_${crypto.randomBytes(24).toString('hex')}`;
    ws.settings.aiToken = {
      hash: hashAIToken(secret),
      hint: secret.slice(-4),
      createdAt: new Date().toISOString(),
      lastUsed: null,
    };
    pushActivity(ws, 'team', 'Jeton IA régénéré');
    persist();
    res.status(201).json({ token: secret, hint: secret.slice(-4) });
  }),
);

app.delete(
  '/api/ai/token',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    delete ws.settings.aiToken;
    persist();
    res.json({ ok: true });
  }),
);

function manifestRequester(req) {
  const ai = aiTokenOwner(req);
  if (ai) {
    ai.workspace.settings.aiToken.lastUsed = new Date().toISOString();
    persist();
    return ai;
  }
  const user = userFromRequest(req);
  if (user) return { ownerId: user.id, workspace: getWorkspace(user.id), user };
  return null;
}

app.get(
  '/api/ai/manifest',
  wrap(async (req, res) => {
    const requester = manifestRequester(req);
    if (!requester) {
      throw Object.assign(
        new Error('Jeton IA requis. Crée-le dans la page #/ai, puis envoie-le en « Authorization: Bearer … ».'),
        { status: 401 },
      );
    }
    res.set('Cache-Control', 'no-store');
    res.json({ ...buildCapabilities({ version: APP_VERSION }), viewer: requester.workspace?.studioName || '' });
  }),
);

app.get(
  '/api/ai/manifest.txt',
  wrap(async (req, res) => {
    const requester = manifestRequester(req);
    if (!requester) {
      throw Object.assign(new Error('Jeton IA requis (Authorization: Bearer …).'), { status: 401 });
    }
    res.set('Cache-Control', 'no-store');
    res.type('text/plain; charset=utf-8').send(capabilitiesText(buildCapabilities({ version: APP_VERSION })));
  }),
);

app.post(
  '/api/bots/:id/server-builder/delete',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const prompt = str(req.body?.prompt, 2000);
    if (prompt.length < 10) throw bad('Décris ton serveur en quelques mots pour retrouver la construction.');
    const guildId = str(req.body?.guildId, 30);
    if (!/^\d{17,20}$/.test(guildId)) throw bad('Choisis un serveur Discord valide.');
    const confirmation = str(req.body?.confirmation, 120).trim();
    if (!confirmation) throw bad('Tape le nom du serveur pour confirmer la suppression.');
    if (!bot.tokenEnc) throw bad('Ajoute le token Discord du bot avant de supprimer la construction.');

    const styles = req.body?.styles && typeof req.body.styles === 'object' ? req.body.styles : {};
    const styleSeed = str(req.body?.styleSeed, 80);
    const serverName = str(req.body?.serverName, 100);
    const plan = await generateServerPlan(prompt, {
      botName: bot.name,
      styles,
      serverName,
      styleSeed,
      cacheKey: `${req.user.id}:${bot.id}:preview:${aiCacheTag(ws)}`,
      ai: workspaceAIConfig(ws),
    });
    const history = bot.builderHistory?.[guildId] || null;
    const targetServer = (bot.discord?.servers || []).find(
      (server) => server.guildId === guildId || server.id === guildId,
    ) || null;
    let content = { commands: { deleted: 0 }, flows: { deleted: 0 }, automations: { deleted: 0 } };
    let commandSync = null;
    let commandSyncError = null;
    const result = await deleteServerPlan(bot.id, guildId, plan, {
      confirmation,
      beforeDelete: async () => {
        content = deleteBuilderContent(bot, targetServer, plan, history);
        if (bot.tokenEnc && (content.commands.deleted || content.flows.deleted)) {
          try {
            commandSync = await syncBotCommands(bot.id);
          } catch (error) {
            commandSyncError = error.message;
          }
        }
      },
    });

    if (!result.errors.length && !result.stopped && bot.builderHistory) delete bot.builderHistory[guildId];
    const counts = `${result.channels.deleted} salon(s), ${result.categories.deleted} catégorie(s), ${result.roles.deleted} rôle(s), ${content.commands.deleted} commande(s), ${content.flows.deleted} flux, ${content.automations.deleted} automatisation(s) et ${content.panels.deleted} panneau(x) supprimés`;
    pushActivity(ws, 'bot', `KyllBot a supprimé ${counts} sur « ${result.guildName || 'un serveur'} »`);
    recordEvent(ws, 'bot.server-builder-delete', { botId: bot.id, guildId, counts: result, content });
    persist();
    delete plan.existingKeys;
    res.json({ plan, result, content, commandSync, commandSyncError });
  }),
);

app.post(
  '/api/bots/:id/test-message',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    try {
      const result = await sendTestMessage(bot.id, req.body?.channel);
      res.json(result);
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.post(
  '/api/bots/:id/restart',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    if (!bot.tokenEnc) throw bad('Ajoute d’abord un token Discord.');
    const runtime = await connectBot(bot);
    res.json({ runtime });
  }),
);

app.patch(
  '/api/bots/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const body = req.body || {};
    const previousStatus = bot.status;
    const previousGuildId = bot.discord?.guildId || '';
    if (body.name !== undefined) {
      const name = str(body.name, 60);
      if (name.length < 2) throw bad('Nom invalide.');
      bot.name = name;
    }
    if (body.description !== undefined) bot.description = str(body.description, 240);
    if (body.prefix !== undefined) bot.prefix = str(body.prefix, 4) || '!';
    if (body.status !== undefined) {
      bot.status = ['online', 'offline', 'draft'].includes(body.status) ? body.status : bot.status;
      // Ce que l'utilisateur veut : « hors ligne » choisi à la main reste hors ligne,
      // une coupure réseau ne doit pas envoyer le bot en veille définitive.
      bot.desiredStatus = bot.status === 'offline' ? 'offline' : bot.status === 'online' ? 'online' : bot.desiredStatus;
    }
    if (body.color !== undefined) bot.color = pickColors(body.color);
    if (body.tags !== undefined && Array.isArray(body.tags)) bot.tags = body.tags.slice(0, 5).map((t) => str(t, 24));
    if (body.discord !== undefined) {
      const incoming = body.discord || {};
      if (Array.isArray(incoming.servers)) {
        bot.discord = normalizeDiscordServer(incoming, bot);
      } else {
        const active = activeDiscordServer(bot.discord) || {};
        bot.discord = upsertDiscordServer(
          bot.discord,
          {
            ...active,
            ...incoming,
            guildId: incoming.guildId !== undefined ? incoming.guildId : active.guildId,
            guildName: incoming.guildName !== undefined ? incoming.guildName : active.guildName,
          },
          bot,
        );
      }
    }
    persist();
    if (body.status !== undefined && bot.status !== previousStatus) {
      if (bot.status === 'offline') await stopBot(bot.id);
      else if (bot.status === 'online') await connectBot(bot);
    }
    if (body.discord !== undefined && bot.tokenEnc) {
      if (bot.discord?.guildId && bot.discord.guildId !== previousGuildId) {
        await syncDiscordMetadata(bot.id).catch(() => {});
      }
      await syncBotCommands(bot.id).catch(() => {});
    }
    res.json({ bot: publicBot(bot), runtime: getBotRuntime(bot.id) });
  }),
);

app.delete(
  '/api/bots/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    await stopBot(bot.id);
    if (!Array.isArray(ws.deletedBots)) ws.deletedBots = [];
    const now = Date.now();
    ws.deletedBots = [
      { ...bot, deletedAt: new Date(now).toISOString(), deletedBy: req.user.id },
      ...ws.deletedBots.filter((entry) => entry.id !== bot.id),
    ]
      .filter((entry) => now - (Date.parse(entry.deletedAt) || now) < 30 * 24 * 60 * 60 * 1000)
      .slice(0, 20);
    ws.bots = ws.bots.filter((b) => b.id !== bot.id);
    pushActivity(ws, 'bot', `Le bot « ${bot.name} » a été supprimé`);
    persist();
    res.json({ ok: true, restorable: true });
  }),
);

app.post(
  '/api/bots/:id/restore',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const entry = (ws.deletedBots || []).find((item) => item.id === req.params.id);
    if (!entry) throw Object.assign(new Error('Bot introuvable dans la corbeille.'), { status: 404 });
    assertLimit(ws, 'bots', ws.bots.length, req.user);
    const { deletedAt, deletedBy, ...bot } = entry;
    ws.deletedBots = ws.deletedBots.filter((item) => item.id !== entry.id);
    ws.bots.unshift(bot);
    pushActivity(ws, 'bot', `Le bot « ${bot.name} » a été restauré`);
    persist();
    res.json({ bot: publicBot(bot) });
  }),
);

app.post(
  '/api/bots/:id/commands',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const name = builderCommandName(req.body?.name);
    if (name.length < 1) throw bad('Le nom de la commande est requis.');
    const requestedServerId = str(req.body?.serverId || req.body?.guildId, 60);
    const targetServer = requestedServerId
      ? (bot.discord?.servers || []).find((server) => server.id === requestedServerId || server.guildId === requestedServerId)
      : activeDiscordServer(bot.discord);
    if (!targetServer) {
      throw bad(requestedServerId ? 'Serveur introuvable pour cette commande.' : 'Choisis d’abord un serveur Discord pour cette commande.');
    }
    const serverId = targetServer.id;
    if (bot.commands.some((c) => c.name === name && scopedServerId(bot, c) === serverId)) {
      throw bad(`Cette commande existe déjà sur ce serveur. Essaie /${name}-2.`);
    }
    assertLimit(ws, 'commands', bot.commands.length, req.user);
    const embed = req.body?.embed || {};
    const command = {
      id: newId(),
      name,
      serverId,
      description: str(req.body?.description, 100) || `Commande /${name}`,
      response: str(req.body?.response, 50000),
      embed: {
        title: str(embed.title, 120),
        description: str(embed.description, 500),
        color: pickColors(embed.color),
        footer: str(embed.footer, 80),
      },
      enabled: req.body?.enabled !== false,
      cooldown: Math.min(600, Math.max(0, Number(req.body?.cooldown) || 3)),
      variants: sanitizeCommandVariants(req.body?.variants),
      variantMode: Boolean(req.body?.variantMode),
      uses: 0,
    };
    bot.commands.push(command);
    pushActivity(ws, 'bot', `Commande /${command.name} ajoutée à ${bot.name}`);
    recordEvent(ws, 'command.created', { botId: bot.id, commandId: command.id });
    persist();
    if (bot.tokenEnc) await syncBotCommands(bot.id).catch(() => {});
    res.status(201).json({ command, runtime: getBotRuntime(bot.id) });
  }),
);

app.post(
  '/api/bots/:id/commands/move',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const fromKey = str(req.body?.fromServerId, 60);
    const toKey = str(req.body?.toServerId, 60);
    const servers = bot.discord?.servers || [];
    const from = servers.find((server) => server.id === fromKey || server.guildId === fromKey);
    const to = servers.find((server) => server.id === toKey || server.guildId === toKey);
    if (!from) throw bad('Serveur source introuvable.');
    if (!to) throw bad('Serveur cible introuvable.');
    if (from.id === to.id) throw bad('Choisis un serveur cible différent du serveur source.');
    const includeFlows = req.body?.includeFlows !== false;
    const moved = [];
    const skipped = [];
    const targetNames = new Set();
    for (const command of bot.commands || []) {
      if (scopedServerId(bot, command) === to.id) targetNames.add(command.name);
    }
    for (const flow of bot.flows || []) {
      if (flow.trigger?.type === 'slash' && scopedServerId(bot, flow) === to.id) {
        const name = String(flow.trigger?.command || '').trim().toLowerCase();
        if (name) targetNames.add(name);
      }
    }
    for (const command of bot.commands || []) {
      if (scopedServerId(bot, command) !== from.id) continue;
      if (targetNames.has(command.name)) {
        skipped.push({ type: 'command', name: command.name, reason: 'exists' });
        continue;
      }
      command.serverId = to.id;
      targetNames.add(command.name);
      moved.push({ type: 'command', name: command.name });
    }
    if (includeFlows) {
      for (const flow of bot.flows || []) {
        if (flow.trigger?.type !== 'slash' || scopedServerId(bot, flow) !== from.id) continue;
        const name = String(flow.trigger?.command || '').trim().toLowerCase();
        if (!name) continue;
        if (targetNames.has(name)) {
          skipped.push({ type: 'flow', name, reason: 'exists' });
          continue;
        }
        flow.serverId = to.id;
        targetNames.add(name);
        moved.push({ type: 'flow', name });
      }
    }
    if (!moved.length && !skipped.length) throw bad('Aucune commande à déplacer sur ce serveur.');
    bot.discord = selectDiscordServer(bot.discord, to.id, bot);
    pushActivity(
      ws,
      'bot',
      `${moved.length} commande(s) déplacée(s) de ${from.guildName || from.name} vers ${to.guildName || to.name}`,
    );
    persist();
    let sync = null;
    if (bot.tokenEnc) sync = await syncBotCommands(bot.id).catch((error) => ({ error: error.message }));
    res.json({
      ok: true,
      moved,
      skipped,
      from: { id: from.id, name: from.guildName || from.name },
      to: { id: to.id, name: to.guildName || to.name },
      sync,
      runtime: getBotRuntime(bot.id),
    });
  }),
);

app.patch(
  '/api/bots/:id/commands/:commandId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const command = findOr404(bot.commands, req.params.commandId, 'Commande');
    const body = req.body || {};
    const changesServer = body.serverId !== undefined || body.guildId !== undefined;
    const requestedServerId = str(body.serverId || body.guildId, 60);
    const targetServer = changesServer
      ? (bot.discord?.servers || []).find((server) => server.id === requestedServerId || server.guildId === requestedServerId)
      : null;
    if (changesServer && !targetServer) throw bad('Serveur introuvable pour cette commande.');
    const nextServerId = changesServer
      ? targetServer.id
      : scopedServerId(bot, command) || bot.discord?.servers?.[0]?.id || '';
    let nextName = command.name;
    if (body.name !== undefined) {
      nextName = builderCommandName(body.name);
      if (!nextName) throw bad('Nom invalide.');
    }
    if (bot.commands.some((c) => c.id !== command.id && c.name === nextName && scopedServerId(bot, c) === nextServerId)) {
      throw bad(`Cette commande existe déjà sur ce serveur. Essaie /${nextName}-2.`);
    }
    command.serverId = nextServerId;
    command.name = nextName;
    if (body.description !== undefined) command.description = str(body.description, 100) || `Commande /${command.name}`;
    if (body.response !== undefined) command.response = str(body.response, 50000);
    if (body.enabled !== undefined) command.enabled = Boolean(body.enabled);
    if (body.cooldown !== undefined) command.cooldown = Math.min(600, Math.max(0, Number(body.cooldown) || 0));
    if (body.variants !== undefined) command.variants = sanitizeCommandVariants(body.variants);
    if (body.variantMode !== undefined) command.variantMode = Boolean(body.variantMode);
    if (body.embed) {
      for (const key of ['title', 'description', 'footer']) {
        if (body.embed[key] !== undefined) command.embed[key] = str(body.embed[key], key === 'description' ? 500 : 120);
      }
      if (body.embed.color !== undefined) command.embed.color = pickColors(body.embed.color);
    }
    persist();
    if (bot.tokenEnc) await syncBotCommands(bot.id).catch(() => {});
    res.json({ command, runtime: getBotRuntime(bot.id) });
  }),
);

app.post(
  '/api/bots/:id/commands/:commandId/run',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const command = findOr404(bot.commands, req.params.commandId, 'Commande');
    command.uses = (command.uses || 0) + 1;
    command.lastUsedAt = new Date().toISOString();
    recordEvent(ws, 'command.run', { botId: bot.id, commandId: command.id, source: 'studio' });
    persist();
    res.json({ command, uses: command.uses });
  }),
);

app.delete(
  '/api/bots/:id/commands/:commandId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    findOr404(bot.commands, req.params.commandId, 'Commande');
    bot.commands = bot.commands.filter((c) => c.id !== req.params.commandId);
    persist();
    if (bot.tokenEnc) await syncBotCommands(bot.id).catch(() => {});
    res.json({ ok: true, runtime: getBotRuntime(bot.id) });
  }),
);

app.post(
  '/api/bots/:id/automations',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const type = str(req.body?.type, 40);
    if (!Object.hasOwn(AUTOMATION_TYPE_LABELS, type)) throw bad('Type d’automatisation inconnu.');
    const targetServer =
      resolveDiscordServer(bot.discord, req.body?.serverId || req.body?.guildId) || activeDiscordServer(bot.discord);
    const automation = {
      id: newId(),
      type,
      serverId: targetServer?.id || '',
      label: str(req.body?.label, 80) || AUTOMATION_TYPE_LABELS[type],
      enabled: req.body?.enabled === true,
      config: sanitizeAutomationConfig(req.body?.config, {}),
    };
    bot.automations.push(automation);
    pushActivity(ws, 'bot', `Automatisation « ${automation.label} » ajoutée à ${bot.name}`);
    persist();
    res.status(201).json({ automation });
  }),
);

app.delete(
  '/api/bots/:id/automations/:automationId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    findOr404(bot.automations, req.params.automationId, 'Automatisation');
    bot.automations = bot.automations.filter((entry) => entry.id !== req.params.automationId);
    persist();
    res.json({ ok: true });
  }),
);

app.patch(
  '/api/bots/:id/automations/:automationId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const automation = findOr404(bot.automations, req.params.automationId, 'Automatisation');
    if (req.body?.enabled !== undefined) automation.enabled = Boolean(req.body.enabled);
    if (req.body?.label !== undefined) automation.label = str(req.body.label, 80) || automation.label;
    if (req.body?.config && typeof req.body.config === 'object') {
      automation.config = sanitizeAutomationConfig(req.body.config, automation.config);
    }
    persist();
    if (automation.type === 'repair' && automation.enabled) {
      refreshBotSnapshots(bot.id, { messages: automation.config?.restoreMessages !== false }).catch(() => {});
    }
    res.json({ automation });
  }),
);

app.post(
  '/api/bots/:id/automations/:automationId/run',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const automation = findOr404(bot.automations, req.params.automationId, 'Automatisation');
    if (!automation.enabled) throw bad('Active l’automatisation avant de la déclencher.');
    const result = await runAutomationTrigger(bot.id, automation.type, { automationLabel: automation.label }, automation);
    res.json({ ...result, automation });
  }),
);

function validateSavedMessageInput(body) {
  if (Array.isArray(body?.buttons)) {
    for (const button of body.buttons) {
      if (button?.url && !/^https?:\/\/\S+$/i.test(String(button.url).trim())) {
        throw bad('Lien de bouton invalide : utilise une adresse qui commence par http:// ou https://.');
      }
    }
  }
}

function assertSavedMessageContent(message) {
  if (!message.content && !savedMessageHasEmbed(message) && !message.buttons.length) {
    throw bad('Écris un message, un embed ou ajoute au moins un bouton.');
  }
  if (!message.channelId && !message.channelName) throw bad('Choisis un salon Discord.');
}

app.post(
  '/api/bots/:id/messages',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    if (!Array.isArray(bot.savedMessages)) bot.savedMessages = [];
    if (bot.savedMessages.length >= 100) throw bad('Limite de 100 messages sauvegardés atteinte pour ce bot.');
    validateSavedMessageInput(req.body);
    const saved = sanitizeSavedMessage(req.body || {});
    assertSavedMessageContent(saved);
    saved.id = newId();
    bot.savedMessages.unshift(saved);
    pushActivity(ws, 'bot', `Message « ${savedMessageLabel(saved)} » sauvegardé pour ${bot.name}`);
    recordEvent(ws, 'message.saved', { botId: bot.id, messageId: saved.id });
    persist();
    res.status(201).json({ savedMessage: publicSavedMessage(saved), bot: publicBot(bot) });
  }),
);

app.patch(
  '/api/bots/:id/messages/:messageId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const saved = findOr404(bot.savedMessages || [], req.params.messageId, 'Message sauvegardé');
    validateSavedMessageInput(req.body);
    const next = sanitizeSavedMessage(req.body || {}, saved);
    assertSavedMessageContent(next);
    Object.assign(saved, next);
    persist();
    res.json({ savedMessage: publicSavedMessage(saved), bot: publicBot(bot) });
  }),
);

app.delete(
  '/api/bots/:id/messages/:messageId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    findOr404(bot.savedMessages || [], req.params.messageId, 'Message sauvegardé');
    bot.savedMessages = bot.savedMessages.filter((message) => message.id !== req.params.messageId);
    persist();
    res.json({ ok: true });
  }),
);

app.post(
  '/api/bots/:id/messages/:messageId/duplicate',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const saved = findOr404(bot.savedMessages || [], req.params.messageId, 'Message sauvegardé');
    if (bot.savedMessages.length >= 100) throw bad('Limite de 100 messages sauvegardés atteinte pour ce bot.');
    const clone = sanitizeSavedMessage({
      ...JSON.parse(JSON.stringify(saved)),
      name: `${savedMessageLabel(saved)} (copie)`,
    });
    clone.id = newId();
    clone.createdAt = new Date().toISOString();
    clone.updatedAt = clone.createdAt;
    clone.lastSentAt = null;
    bot.savedMessages.unshift(clone);
    persist();
    res.status(201).json({ savedMessage: publicSavedMessage(clone), bot: publicBot(bot) });
  }),
);

app.post(
  '/api/bots/:id/messages/:messageId/run',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const saved = findOr404(bot.savedMessages || [], req.params.messageId, 'Message sauvegardé');
    try {
      const result = await sendSavedMessageNow(bot.id, saved.id);
      res.json({ ...result, bot: publicBot(bot) });
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.post(
  '/api/bots/:id/scheduled-messages',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    if (!Array.isArray(bot.scheduledMessages)) bot.scheduledMessages = [];
    if (bot.scheduledMessages.length >= 50) throw bad('Limite de 50 messages programmés atteinte pour ce bot.');
    const body = req.body || {};
    if (body.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.time))) {
      throw bad('Heure invalide : utilise le format HH:MM.');
    }
    const scheduled = sanitizeScheduledMessage(body);
    if (!scheduled.content) throw bad('Le message à envoyer est requis.');
    if (!scheduled.channelId && !scheduled.channelName) throw bad('Choisis un salon Discord.');
    if (!scheduled.serverId) {
      scheduled.serverId = (resolveDiscordServer(bot.discord, body.serverId || body.guildId) || activeDiscordServer(bot.discord))?.id || '';
    }
    if (!scheduled.label) scheduled.label = `Message de ${scheduled.time}`;
    scheduled.id = newId();
    bot.scheduledMessages.push(scheduled);
    pushActivity(ws, 'bot', `Message programmé « ${scheduled.label} » ajouté à ${bot.name}`);
    recordEvent(ws, 'scheduled.created', { botId: bot.id, scheduledId: scheduled.id });
    persist();
    res.status(201).json({
      scheduledMessage: { ...scheduled, scheduleLabel: scheduledMessageLabel(scheduled) },
      bot: publicBot(bot),
      runtime: getBotRuntime(bot.id),
    });
  }),
);

app.patch(
  '/api/bots/:id/scheduled-messages/:messageId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const scheduled = findOr404(bot.scheduledMessages || [], req.params.messageId, 'Message programmé');
    const body = req.body || {};
    if (body.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.time))) {
      throw bad('Heure invalide : utilise le format HH:MM.');
    }
    const next = sanitizeScheduledMessage(body, scheduled);
    if (!next.content) throw bad('Le message à envoyer est requis.');
    if (!next.channelId && !next.channelName) throw bad('Choisis un salon Discord.');
    if (!next.label) next.label = `Message de ${next.time}`;
    Object.assign(scheduled, next);
    persist();
    res.json({
      scheduledMessage: { ...scheduled, scheduleLabel: scheduledMessageLabel(scheduled) },
      bot: publicBot(bot),
      runtime: getBotRuntime(bot.id),
    });
  }),
);

app.delete(
  '/api/bots/:id/scheduled-messages/:messageId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    findOr404(bot.scheduledMessages || [], req.params.messageId, 'Message programmé');
    bot.scheduledMessages = bot.scheduledMessages.filter((message) => message.id !== req.params.messageId);
    persist();
    res.json({ ok: true, bot: publicBot(bot) });
  }),
);

app.post(
  '/api/bots/:id/scheduled-messages/:messageId/run',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const scheduled = findOr404(bot.scheduledMessages || [], req.params.messageId, 'Message programmé');
    try {
      const result = await sendScheduledMessageNow(bot.id, scheduled.id);
      res.json({ ...result, bot: publicBot(bot) });
    } catch (error) {
      const status = error.code === 'DISCORD_NETWORK' || (error.status && error.status >= 500) ? 502 : 400;
      throw Object.assign(new Error(error.message), { status });
    }
  }),
);

app.post(
  '/api/bots/:id/flows',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const flows = ensureBotFlows(bot);
    if (flows.length >= 40) throw bad('Limite de 40 flux atteinte pour ce bot.');
    const template = str(req.body?.template, 20);
    const flow = template ? flowTemplate(template, bot.name) : sanitizeFlow({ name: str(req.body?.name, 60) || 'Nouveau flux' });
    const targetServer = resolveDiscordServer(bot.discord, req.body?.serverId || req.body?.guildId) || activeDiscordServer(bot.discord);
    flow.serverId = targetServer?.id || '';
    flow.name = str(req.body?.name, 60) || flow.name;
    flow.description = describeFlowTrigger(flow.trigger);
    flows.push(flow);
    pushActivity(ws, 'bot', `Le flux « ${flow.name} » a été créé sur ${bot.name}`);
    persist();
    if (bot.tokenEnc) await syncBotCommands(bot.id).catch(() => {});
    res.status(201).json({ flow, runtime: getBotRuntime(bot.id) });
  }),
);

app.patch(
  '/api/bots/:id/flows/:flowId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const flows = ensureBotFlows(bot);
    const index = flows.findIndex((flow) => flow.id === req.params.flowId);
    if (index === -1) throw Object.assign(new Error('Flux introuvable.'), { status: 404 });
    const body = req.body || {};
    const previous = flows[index];
    const next = sanitizeFlow({ ...previous, ...body }, previous);
    if (!next.serverId) next.serverId = activeDiscordServer(bot.discord)?.id || '';
    if (body.name === undefined) next.name = previous.name;
    if (body.trigger) next.description = describeFlowTrigger(next.trigger);
    flows[index] = next;
    persist();
    if (bot.tokenEnc) await syncBotCommands(bot.id).catch(() => {});
    res.json({ flow: next, runtime: getBotRuntime(bot.id) });
  }),
);

app.delete(
  '/api/bots/:id/flows/:flowId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const flows = ensureBotFlows(bot);
    const flow = findOr404(flows, req.params.flowId, 'Flux');
    bot.flows = flows.filter((entry) => entry.id !== flow.id);
    pushActivity(ws, 'bot', `Le flux « ${flow.name} » a été supprimé`);
    persist();
    if (bot.tokenEnc) await syncBotCommands(bot.id).catch(() => {});
    res.json({ ok: true, runtime: getBotRuntime(bot.id) });
  }),
);

app.post(
  '/api/bots/:id/flows/:flowId/run',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const bot = findOr404(ws.bots, req.params.id, 'Bot');
    const flows = ensureBotFlows(bot);
    const flow = findOr404(flows, req.params.flowId, 'Flux');
    const vars = { ...(req.body?.vars || {}) };
    if (flow.trigger?.type === 'ping' && !vars.ping) {
      const target = flow.trigger.pingTarget || 'role';
      vars.ping = target === 'everyone' || target === 'here'
        ? `@${target}`
        : target === 'all'
          ? '@tous-les-rôles'
          : `@${str(flow.trigger.role, 40) || 'Membre'}`;
    }
    const result = await runFlow(flow, { ...req.body, vars, bot: bot.name });
    flow.runs = (flow.runs || 0) + 1;
    flow.lastRunAt = new Date().toISOString();
    recordEvent(ws, 'flow.run', { botId: bot.id, flowId: flow.id, source: req.body?.live ? 'discord' : 'studio' });
    persist();
    res.json(result);
  }),
);

/* ------------------------------------------------------------------ */
/* courses                                                             */
/* ------------------------------------------------------------------ */

app.post(
  '/api/courses',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const title = str(req.body?.title, 100);
    if (title.length < 3) throw bad('Le titre doit contenir au moins 3 caractères.');
    assertLimit(ws, 'courses', ws.courses.length, req.user);
    const course = {
      id: newId(),
      title,
      description: str(req.body?.description, 400),
      category: str(req.body?.category, 40) || 'Général',
      level: ['Débutant', 'Intermédiaire', 'Avancé'].includes(req.body?.level) ? req.body.level : 'Débutant',
      status: 'draft',
      cover: Math.floor(Math.random() * 4),
      createdAt: new Date().toISOString(),
      modules: [{ id: newId(), title: 'Module 1 — Introduction', lessons: [] }],
      quiz: [],
    };
    ws.courses.unshift(course);
    pushActivity(ws, 'course', `La formation « ${course.title} » a été créée`);
    recordEvent(ws, 'course.created', { courseId: course.id });
    persist();
    res.status(201).json({ course });
  }),
);

app.patch(
  '/api/courses/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const body = req.body || {};
    if (body.title !== undefined) {
      const title = str(body.title, 100);
      if (title.length < 3) throw bad('Titre invalide.');
      course.title = title;
    }
    if (body.description !== undefined) course.description = str(body.description, 400);
    if (body.category !== undefined) course.category = str(body.category, 40) || 'Général';
    if (body.level !== undefined && ['Débutant', 'Intermédiaire', 'Avancé'].includes(body.level)) course.level = body.level;
    if (body.status !== undefined && ['draft', 'published'].includes(body.status)) {
      const wasPublished = course.status === 'published';
      course.status = body.status;
      if (!wasPublished && course.status === 'published') {
        recordEvent(ws, 'course.published', { courseId: course.id });
      }
    }
    persist();
    res.json({ course });
  }),
);

app.delete(
  '/api/courses/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    ws.courses = ws.courses.filter((c) => c.id !== course.id);
    ws.learners = ws.learners.filter((l) => l.courseId !== course.id);
    pushActivity(ws, 'course', `La formation « ${course.title} » a été supprimée`);
    persist();
    res.json({ ok: true });
  }),
);

app.post(
  '/api/courses/:id/modules',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const title = str(req.body?.title, 100);
    if (!title) throw bad('Titre du module requis.');
    const module = { id: newId(), title, lessons: [] };
    course.modules.push(module);
    persist();
    res.status(201).json({ module });
  }),
);

app.patch(
  '/api/courses/:id/modules/:moduleId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const module = findOr404(course.modules, req.params.moduleId, 'Module');
    if (req.body?.title !== undefined) {
      const title = str(req.body.title, 100);
      if (!title) throw bad('Titre invalide.');
      module.title = title;
    }
    persist();
    res.json({ module });
  }),
);

app.delete(
  '/api/courses/:id/modules/:moduleId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    findOr404(course.modules, req.params.moduleId, 'Module');
    course.modules = course.modules.filter((m) => m.id !== req.params.moduleId);
    persist();
    res.json({ ok: true });
  }),
);

app.post(
  '/api/courses/:id/modules/:moduleId/lessons',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const module = findOr404(course.modules, req.params.moduleId, 'Module');
    const title = str(req.body?.title, 100);
    if (!title) throw bad('Titre de la leçon requis.');
    const lesson = {
      id: newId(),
      title,
      type: ['video', 'text', 'quiz', 'live'].includes(req.body?.type) ? req.body.type : 'text',
      duration: Math.min(600, Math.max(1, Number(req.body?.duration) || 5)),
      content: str(req.body?.content, 2000),
    };
    module.lessons.push(lesson);
    persist();
    res.status(201).json({ lesson });
  }),
);

app.patch(
  '/api/courses/:id/modules/:moduleId/lessons/:lessonId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const module = findOr404(course.modules, req.params.moduleId, 'Module');
    const lesson = findOr404(module.lessons, req.params.lessonId, 'Leçon');
    const body = req.body || {};
    if (body.title !== undefined) {
      const title = str(body.title, 100);
      if (!title) throw bad('Titre invalide.');
      lesson.title = title;
    }
    if (body.type !== undefined && ['video', 'text', 'quiz', 'live'].includes(body.type)) lesson.type = body.type;
    if (body.duration !== undefined) lesson.duration = Math.min(600, Math.max(1, Number(body.duration) || 1));
    if (body.content !== undefined) lesson.content = str(body.content, 2000);
    persist();
    res.json({ lesson });
  }),
);

app.delete(
  '/api/courses/:id/modules/:moduleId/lessons/:lessonId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const module = findOr404(course.modules, req.params.moduleId, 'Module');
    findOr404(module.lessons, req.params.lessonId, 'Leçon');
    module.lessons = module.lessons.filter((l) => l.id !== req.params.lessonId);
    persist();
    res.json({ ok: true });
  }),
);

app.post(
  '/api/courses/:id/quiz',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const question = str(req.body?.question, 300);
    const options = Array.isArray(req.body?.options)
      ? req.body.options.map((o) => str(o, 120)).filter(Boolean).slice(0, 6)
      : [];
    if (!question) throw bad('Question requise.');
    if (options.length < 2) throw bad('Au moins deux réponses sont nécessaires.');
    const answer = Math.min(options.length - 1, Math.max(0, Number(req.body?.answer) || 0));
    const item = { id: newId(), question, options, answer, points: Math.min(10, Math.max(1, Number(req.body?.points) || 1)) };
    course.quiz.push(item);
    persist();
    res.status(201).json({ question: item });
  }),
);

app.patch(
  '/api/courses/:id/quiz/:questionId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    const item = findOr404(course.quiz, req.params.questionId, 'Question');
    const body = req.body || {};
    if (body.question !== undefined) {
      const question = str(body.question, 300);
      if (!question) throw bad('Question invalide.');
      item.question = question;
    }
    if (Array.isArray(body.options)) {
      const options = body.options.map((o) => str(o, 120)).filter(Boolean).slice(0, 6);
      if (options.length >= 2) item.options = options;
    }
    if (body.answer !== undefined) item.answer = Math.min(item.options.length - 1, Math.max(0, Number(body.answer) || 0));
    if (body.points !== undefined) item.points = Math.min(10, Math.max(1, Number(body.points) || 1));
    persist();
    res.json({ question: item });
  }),
);

app.delete(
  '/api/courses/:id/quiz/:questionId',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const course = findOr404(ws.courses, req.params.id, 'Formation');
    findOr404(course.quiz, req.params.questionId, 'Question');
    course.quiz = course.quiz.filter((q) => q.id !== req.params.questionId);
    persist();
    res.json({ ok: true });
  }),
);

/* ------------------------------------------------------------------ */
/* modèles : création, publication, favoris, marché                    */
/* ------------------------------------------------------------------ */

function ownTemplate(ws, id) {
  return findOr404(ws.templates || [], id, 'Modèle');
}

app.post(
  '/api/templates',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    ensureTemplates(ws);
    const kind = TEMPLATE_KINDS.includes(req.body?.kind) ? req.body.kind : 'bot';
    const sourceId = str(req.body?.sourceId, 60);
    const status = TEMPLATE_STATUSES.includes(req.body?.status) ? req.body.status : 'test';
    const priceInput = Math.round(Number(req.body?.price) || 0);
    if (priceInput < 0 || priceInput > TEMPLATE_PRICE_MAX) {
      throw bad(`Le prix doit être compris entre 0 et ${TEMPLATE_PRICE_MAX} crédits.`);
    }
    let snapshot;
    let fallbackName = '';
    let fallbackDescription = '';
    if (req.body?.snapshot) {
      snapshot = sanitizeSnapshot(kind, req.body.snapshot);
      if (kind === 'commands' && !snapshot.commands.length) {
        throw bad('Ajoute au moins une commande (avec un nom) pour créer ce modèle.');
      }
      if (kind === 'bot') {
        if (snapshot.name.length < 2) throw bad('Donne un nom au bot du modèle.');
        if (!snapshot.commands.length) {
          throw bad('Ajoute au moins une commande (avec un nom) pour créer ce modèle.');
        }
      }
      if (kind === 'flow' && !snapshot.blocks.length) {
        throw bad('Ajoute au moins un message dans le flux du modèle.');
      }
      if (kind === 'course') {
        if (snapshot.title.length < 2) throw bad('Donne un titre à la formation du modèle.');
        if (!snapshot.modules.length) throw bad('Ajoute au moins un module à la formation.');
      }
      fallbackName = kind === 'course' ? snapshot.title : snapshot.name;
    } else if (kind === 'bot') {
      const bot = findOr404(ws.bots, sourceId, 'Bot');
      snapshot = snapshotBot(bot);
      fallbackName = `${bot.name} (modèle)`;
      fallbackDescription = bot.description || '';
    } else if (kind === 'flow') {
      const bot = findOr404(ws.bots, str(req.body?.botId, 60), 'Bot');
      const flow = findOr404(ensureBotFlows(bot), sourceId, 'Flux');
      snapshot = flowSnapshot(flow);
      fallbackName = `${flow.name} (flux)`;
      fallbackDescription = flow.description || '';
    } else {
      const course = findOr404(ws.courses, sourceId, 'Formation');
      snapshot = snapshotCourse(course);
      fallbackName = course.title;
      fallbackDescription = course.description || '';
    }
    const name = str(req.body?.name, TEMPLATE_NAME_MAX) || str(fallbackName, TEMPLATE_NAME_MAX);
    if (name.length < 2) throw bad('Le nom du modèle doit contenir au moins 2 caractères.');
    if (ws.templates.length >= 50) throw bad('Limite de 50 modèles atteinte.');
    const description = str(req.body?.description, TEMPLATE_DESCRIPTION_MAX) || str(fallbackDescription, TEMPLATE_DESCRIPTION_MAX);
    const trust = analyzeTemplate({ kind, snapshot, name, description, price: priceInput });
    if (status !== 'test' && !trust.canPublish) {
      throw bad(
        `Publication bloquée par la vérification anti-arnaque (${trust.label}) : ${trust.flags
          .filter((flag) => flag.severity === 'danger')
          .map((flag) => flag.label)
          .join(', ')}. Corrige le contenu ou garde le modèle en test.`,
      );
    }
    const now = new Date().toISOString();
    const template = {
      id: newId(),
      kind,
      name,
      description,
      authorName: str(req.user.name, 60) || 'Moi',
      createdBy: req.user.id,
      snapshot,
      price: priceInput,
      status,
      public: status !== 'test',
      publishedAt: status !== 'test' ? now : null,
      uses: 0,
      buyers: [],
      trust: { ...trust, checkedAt: now },
      createdAt: now,
      updatedAt: now,
    };
    ws.templates.unshift(template);
    pushActivity(ws, 'team', `Le modèle « ${template.name} » a été créé`);
    persist();
    res.status(201).json({
      template: publicTemplate(template, { mine: true, owned: true, snapshot: template.snapshot, trust }),
    });
  }),
);

app.patch(
  '/api/templates/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    ensureTemplates(ws);
    const template = ownTemplate(ws, req.params.id);
    const body = req.body || {};
    if (body.name !== undefined) {
      const name = str(body.name, TEMPLATE_NAME_MAX);
      if (name.length < 2) throw bad('Le nom du modèle doit contenir au moins 2 caractères.');
      template.name = name;
    }
    if (body.description !== undefined) {
      template.description = str(body.description, TEMPLATE_DESCRIPTION_MAX);
    }
    if (body.price !== undefined) {
      const price = Math.round(Number(body.price) || 0);
      if (price < 0 || price > TEMPLATE_PRICE_MAX) {
        throw bad(`Le prix doit être compris entre 0 et ${TEMPLATE_PRICE_MAX} crédits.`);
      }
      template.price = price;
    }
    if (body.status !== undefined) {
      const next = TEMPLATE_STATUSES.includes(body.status) ? body.status : 'test';
      if (next !== 'test' && String(template.description || '').trim().length < 10) {
        throw bad('Ajoute une description (10 caractères minimum) avant de publier le modèle.');
      }
      template.status = next;
      template.public = next !== 'test';
      template.publishedAt = next !== 'test' ? template.publishedAt || new Date().toISOString() : null;
    } else if (body.public !== undefined) {
      const next = Boolean(body.public);
      if (next && String(template.description || '').trim().length < 10) {
        throw bad('Ajoute une description (10 caractères minimum) avant de publier le modèle.');
      }
      template.status = next ? 'public' : 'test';
      template.public = next;
      template.publishedAt = next ? template.publishedAt || new Date().toISOString() : null;
    }
    if (body.snapshot !== undefined) {
      template.snapshot = sanitizeSnapshot(template.kind, body.snapshot);
    }
    const trust = trustFromSnapshot(template);
    if (template.status !== 'test' && !trust.canPublish) {
      throw bad(
        `Publication bloquée par la vérification anti-arnaque (${trust.label}) : ${trust.flags
          .filter((flag) => flag.severity === 'danger')
          .map((flag) => flag.label)
          .join(', ')}. Corrige le contenu ou repasse le modèle en test.`,
      );
    }
    template.trust = trust;
    template.updatedAt = new Date().toISOString();
    persist();
    res.json({ template: publicTemplate(template, { mine: true, owned: true, snapshot: template.snapshot, trust }) });
  }),
);

app.delete(
  '/api/templates/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    ensureTemplates(ws);
    const template = ownTemplate(ws, req.params.id);
    ws.templates = ws.templates.filter((entry) => entry.id !== template.id);
    ws.templateFavorites = ws.templateFavorites.filter((key) => !key.endsWith(`:${template.id}`) && key !== template.id);
    pushActivity(ws, 'team', `Le modèle « ${template.name} » a été supprimé`);
    persist();
    res.json({ ok: true });
  }),
);

app.post(
  '/api/templates/favorite',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    ensureTemplates(ws);
    const key = str(req.body?.key, 160);
    if (key.length < 3) throw bad('Modèle introuvable.');
    const exists = ws.templateFavorites.includes(key);
    ws.templateFavorites = exists
      ? ws.templateFavorites.filter((entry) => entry !== key)
      : [...ws.templateFavorites, key].slice(-200);
    persist();
    res.json({ ok: true, favorite: !exists, favorites: ws.templateFavorites });
  }),
);

app.post(
  '/api/templates/scan',
  requireAuth,
  wrap(async (req, res) => {
    const kind = TEMPLATE_KINDS.includes(req.body?.kind) ? req.body.kind : 'bot';
    const trust = analyzeTemplate({
      kind,
      snapshot: sanitizeSnapshot(kind, req.body?.snapshot || {}),
      name: str(req.body?.name, TEMPLATE_NAME_MAX),
      description: str(req.body?.description, TEMPLATE_DESCRIPTION_MAX),
      price: Math.max(0, Math.round(Number(req.body?.price) || 0)),
    });
    res.json({ trust });
  }),
);

app.post(
  '/api/templates/:id/install',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    ensureTemplates(ws);
    const template = ownTemplate(ws, req.params.id);
    if (template.kind === 'bot') assertLimit(ws, 'bots', ws.bots.length, req.user);
    if (template.kind === 'course') assertLimit(ws, 'courses', ws.courses.length, req.user);
    const result = installTemplate(ws, req.user, template, { botId: str(req.body?.botId, 60) });
    template.uses = (Number(template.uses) || 0) + 1;
    pushActivity(ws, 'team', `Le modèle « ${template.name} » a été installé`);
    persist();
    res.json({ ok: true, ...result });
  }),
);

app.get(
  '/api/market/templates',
  requireAuth,
  wrap(async (req, res) => {
    const me = req.user.id;
    const ws = getWorkspace(me);
    ensureTemplates(ws);
    const items = [];
    for (const [ownerId, workspace] of Object.entries(db.workspaces || {})) {
      ensureTemplates(workspace);
      for (const template of workspace.templates) {
        if (!template.public) continue;
        const mine = ownerId === me;
        const owned = mine || (template.buyers || []).includes(me);
        items.push(
          publicTemplate(template, {
            ownerId,
            mine,
            owned,
            authorName: mine ? str(req.user.name, 60) : str(findUserById(ownerId)?.name, 60) || template.authorName,
            favorite: ws.templateFavorites.includes(`market:${ownerId}:${template.id}`),
            trust: trustFromSnapshot(template),
          }),
        );
      }
    }
    items.sort((a, b) => (b.uses || 0) - (a.uses || 0) || String(b.createdAt).localeCompare(String(a.createdAt)));
    res.json({ templates: items.slice(0, 120), credits: Number(ws.credits) || 0 });
  }),
);

app.post(
  '/api/market/templates/:ownerId/:id/buy',
  requireAuth,
  wrap(async (req, res) => {
    if (req.params.ownerId === req.user.id) throw bad('Ce modèle est déjà à toi.');
    const buyer = getWorkspace(req.user.id);
    const seller = db.workspaces?.[req.params.ownerId];
    if (!seller) throw Object.assign(new Error('Modèle introuvable.'), { status: 404 });
    ensureTemplates(buyer);
    ensureTemplates(seller);
    const template = findOr404(seller.templates, req.params.id, 'Modèle');
    if (!template.public) throw bad('Ce modèle n’est plus publié.');
    const trust = trustFromSnapshot(template);
    if (!trust.canPublish) {
      throw bad(
        `Installation refusée : la vérification anti-arnaque a classé ce modèle « ${trust.label} ». ${trust.flags
          .filter((flag) => flag.severity === 'danger')
          .map((flag) => flag.label)
          .join(', ')}.`,
      );
    }
    const alreadyOwned = (template.buyers || []).includes(req.user.id);
    const price = alreadyOwned ? 0 : Math.max(0, Number(template.price) || 0);
    if (price > 0 && (Number(buyer.credits) || 0) < price) {
      throw bad(`Il te manque ${price - (Number(buyer.credits) || 0)} crédits pour ce modèle.`);
    }
    if (template.kind === 'bot') assertLimit(buyer, 'bots', buyer.bots.length, req.user);
    if (template.kind === 'course') assertLimit(buyer, 'courses', buyer.courses.length, req.user);
    const result = installTemplate(buyer, req.user, template, { botId: str(req.body?.botId, 60) });
    if (price > 0) {
      buyer.credits = (Number(buyer.credits) || 0) - price;
      seller.credits = (Number(seller.credits) || 0) + price;
      seller.templateSales.push({
        id: newId(),
        templateId: template.id,
        name: template.name,
        buyerName: str(req.user.name, 60) || 'Membre',
        price,
        at: new Date().toISOString(),
      });
      pushActivity(seller, 'team', `Vente du modèle « ${template.name} » : +${price} crédits`);
    }
    if (!alreadyOwned) template.buyers.push(req.user.id);
    template.uses = (Number(template.uses) || 0) + 1;
    pushActivity(buyer, 'team', `Le modèle « ${template.name} » a été installé`);
    persist();
    res.json({ ok: true, ...result, credits: buyer.credits, price });
  }),
);

/* ------------------------------------------------------------------ */
/* learners, team, api keys                                            */
/* ------------------------------------------------------------------ */

app.post(
  '/api/learners',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const name = str(req.body?.name, 80);
    const email = str(req.body?.email, 160).toLowerCase();
    if (name.length < 2) throw bad('Nom de l’apprenant requis.');
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw bad('Email invalide.');
    if (ws.learners.some((learner) => learner.email === email)) throw bad('Cet apprenant est déjà inscrit.');
    assertLimit(ws, 'learners', ws.learners.length, req.user);
    const course = findOr404(ws.courses, req.body?.courseId, 'Formation');
    const account = findUserByEmail(email);
    if (!account) {
      throw bad('Aucun compte KyllBot avec cet email. La personne doit d’abord créer son compte, puis tu pourras l’inscrire.');
    }
    const learner = {
      id: newId(),
      name,
      email,
      courseId: course.id,
      progress: 0,
      score: 0,
      lastActive: new Date().toISOString(),
    };
    ws.learners.unshift(learner);
    pushActivity(ws, 'learner', `${name} a été inscrit à « ${course.title} »`);
    recordEvent(ws, 'learner.created', { learnerId: learner.id, courseId: course.id });
    persist();
    res.status(201).json({ learner: { ...learner, hasAccount: Boolean(account) } });
  }),
);

app.patch(
  '/api/learners/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const learner = findOr404(ws.learners, req.params.id, 'Apprenant');
    const body = req.body || {};
    if (body.name !== undefined) {
      const name = str(body.name, 80);
      if (name.length < 2) throw bad('Nom invalide.');
      learner.name = name;
    }
    if (body.progress !== undefined) learner.progress = Math.min(100, Math.max(0, Math.round(Number(body.progress) || 0)));
    if (body.score !== undefined) learner.score = Math.min(100, Math.max(0, Math.round(Number(body.score) || 0)));
    if (body.courseId !== undefined) {
      const course = findOr404(ws.courses, body.courseId, 'Formation');
      learner.courseId = course.id;
    }
    learner.lastActive = new Date().toISOString();
    recordEvent(ws, 'learner.active', { learnerId: learner.id, courseId: learner.courseId });
    persist();
    res.json({ learner: { ...learner, hasAccount: Boolean(findUserByEmail(learner.email)) } });
  }),
);

app.delete(
  '/api/learners/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    findOr404(ws.learners, req.params.id, 'Apprenant');
    ws.learners = ws.learners.filter((l) => l.id !== req.params.id);
    persist();
    res.json({ ok: true });
  }),
);

app.post(
  '/api/team',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const email = str(req.body?.email, 160).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw bad('Email invalide.');
    if (req.user.email.toLowerCase() === email) throw bad('Vous êtes déjà créateur de ce studio.');
    if (ws.team.some((m) => m.email === email)) throw bad('Ce membre fait déjà partie de l’équipe.');
    assertLimit(ws, 'members', ws.team.length + 1, req.user);
    const account = findUserByEmail(email);
    const member = {
      id: newId(),
      name: str(req.body?.name, 60) || account?.name || email.split('@')[0],
      email,
      role: ['Éditeur', 'Analyste', 'Lecteur'].includes(req.body?.role) ? req.body.role : 'Éditeur',
      status: account ? 'active' : 'invited',
      joinedAt: new Date().toISOString(),
    };
    ws.team.push(member);
    pushActivity(
      ws,
      'team',
      account ? `${member.name} a été ajouté à l’équipe` : `Invitation envoyée à ${email} (aucun compte pour l’instant)`,
    );
    recordEvent(ws, 'team.invite', { memberId: member.id, hasAccount: Boolean(account) });
    persist();
    res.status(201).json({ member: { ...member, hasAccount: Boolean(account) } });
  }),
);

app.patch(
  '/api/team/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const member = findOr404(ws.team, req.params.id, 'Membre');
    if (req.body?.role !== undefined && ['Éditeur', 'Analyste', 'Lecteur'].includes(req.body.role)) {
      member.role = req.body.role;
    }
    persist();
    res.json({ member: { ...member, hasAccount: Boolean(findUserByEmail(member.email)) } });
  }),
);

app.post(
  '/api/team/:id/check',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const member = findOr404(ws.team, req.params.id, 'Membre');
    const account = findUserByEmail(member.email);
    if (account && member.status !== 'active') {
      member.status = 'active';
      if (!member.name || member.name === member.email.split('@')[0]) member.name = account.name;
      persist();
    }
    res.json({
      exists: Boolean(account),
      member: { ...member, hasAccount: Boolean(account) },
    });
  }),
);

app.delete(
  '/api/team/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    findOr404(ws.team, req.params.id, 'Membre');
    ws.team = ws.team.filter((m) => m.id !== req.params.id);
    persist();
    res.json({ ok: true });
  }),
);

app.post(
  '/api/keys',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    assertLimit(ws, 'apiKeys', ws.apiKeys.length, req.user);
    const secret = `kyll_live_${crypto.randomBytes(20).toString('hex')}`;
    const key = {
      id: newId(),
      label: str(req.body?.label, 60) || 'Nouvelle clé',
      prefix: 'kyll_live_',
      hint: secret.slice(-4),
      createdAt: new Date().toISOString(),
      lastUsed: null,
      scopes: ['bots:read', 'courses:read'],
    };
    ws.apiKeys.unshift(key);
    pushActivity(ws, 'team', `Nouvelle clé API « ${key.label} » créée`);
    persist();
    res.status(201).json({ key, secret });
  }),
);

app.delete(
  '/api/keys/:id',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    findOr404(ws.apiKeys, req.params.id, 'Clé');
    ws.apiKeys = ws.apiKeys.filter((k) => k.id !== req.params.id);
    persist();
    res.json({ ok: true });
  }),
);

/* ------------------------------------------------------------------ */
/* récompense quotidienne & boutique en crédits                        */
/* ------------------------------------------------------------------ */

app.post(
  '/api/rewards/daily',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const status = dailyRewardStatus(ws);
    if (status.claimedToday) {
      return res.json({ alreadyClaimed: true, awarded: 0, credits: ws.credits, status });
    }
    ws.dailyReward = {
      lastClaimAt: new Date().toISOString(),
      streak: status.nextStreak,
      totalClaimed: (Number(ws.dailyReward?.totalClaimed) || 0) + status.amount,
    };
    ws.credits = (Number(ws.credits) || 0) + status.amount;
    recordEvent(ws, 'reward.claim', { amount: status.amount, streak: status.nextStreak });
    pushActivity(ws, 'team', `Récompense quotidienne récupérée : +${status.amount} crédits`);
    persist();
    res.json({
      alreadyClaimed: false,
      awarded: status.amount,
      credits: ws.credits,
      status: dailyRewardStatus(ws),
    });
  }),
);

app.post(
  '/api/billing/redeem',
  requireAuth,
  wrap(async (req, res) => {
    const ws = getWorkspace(req.user.id);
    const item = SHOP.find((entry) => entry.id === req.body?.itemId);
    if (!item) throw bad('Article inconnu.');
    if (item.owned && item.owned(ws)) throw bad('Cet avantage est déjà activé sur votre studio.');
    if (ws.purchases.some((purchase) => purchase.itemId === item.id) && item.once) {
      throw bad('Cet avantage est déjà activé sur votre studio.');
    }
    if ((Number(ws.credits) || 0) < item.credits) {
      throw bad(`Il vous manque ${item.credits - (Number(ws.credits) || 0)} crédits pour cet article.`);
    }
    ws.credits -= item.credits;
    if (item.plan) {
      ws.plan = normalizePlanName(item.plan);
      ws.planExpiresAt = new Date(Date.now() + 30 * 864e5).toISOString();
      recordEvent(ws, 'plan.change', { to: ws.plan, via: 'credits' });
    } else if (item.apply) {
      item.apply(ws);
    }
    const purchase = {
      id: newId(),
      itemId: item.id,
      label: item.label,
      credits: item.credits,
      at: new Date().toISOString(),
    };
    ws.purchases.unshift(purchase);
    ws.purchases = ws.purchases.slice(0, 100);
    pushInvoice(ws, {
      label: `${item.label} (crédits)`,
      amount: 0,
      credits: item.credits,
      status: 'Payée en crédits',
    });
    pushActivity(ws, 'team', `Achat effectué : ${item.label} (${item.credits} crédits)`);
    persist();
    res.json({ ok: true, credits: ws.credits, plan: ws.plan, purchase });
  }),
);

/* ------------------------------------------------------------------ */
/* avis & idées                                                        */
/* ------------------------------------------------------------------ */

const FEEDBACK_KINDS = new Set(['idea', 'review', 'poll']);
function publicFeedback(item, user) {
  return {
    id: item.id,
    kind: item.kind,
    title: item.title,
    message: item.message,
    rating: item.rating || 0,
    votes: Array.isArray(item.votes) ? item.votes.length : 0,
    voted: Array.isArray(item.votes) ? item.votes.includes(user.id) : false,
    status: item.status || 'new',
    authorName: item.authorName,
    createdAt: item.createdAt,
    options: (Array.isArray(item.options) ? item.options : []).map((option) => ({
      id: option.id,
      label: option.label,
      votes: Array.isArray(option.votes) ? option.votes.length : 0,
      voted: Array.isArray(option.votes) ? option.votes.includes(user.id) : false,
    })),
    mine: item.authorId === user.id,
    canDelete: item.authorId === user.id || isAppOwner(user),
  };
}

app.get('/api/feedback', requireAuth, (req, res) => {
  const items = [...(db.feedback || [])].sort(
    (a, b) =>
      (b.votes?.length || 0) - (a.votes?.length || 0) ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const reviews = items.filter((item) => item.kind === 'review');
  const average = reviews.length
    ? Math.round((reviews.reduce((sum, item) => sum + (item.rating || 0), 0) / reviews.length) * 10) / 10
    : 0;
  res.json({
    feedback: items.map((item) => publicFeedback(item, req.user)),
    summary: {
      total: items.length,
      ideas: items.filter((item) => item.kind === 'idea').length,
      reviews: reviews.length,
      polls: items.filter((item) => item.kind === 'poll').length,
      average,
      cooldown: feedbackCooldown(db.feedback, req.user.id),
    },
  });
});

app.post(
  '/api/feedback',
  requireAuth,
  wrap(async (req, res) => {
    const kind = FEEDBACK_KINDS.has(req.body?.kind) ? req.body.kind : 'idea';
    if (kind === 'poll' && !isAppOwner(req.user)) {
      throw Object.assign(new Error('Les sondages sont réservés au créateur du studio.'), { status: 403 });
    }
    const title = str(req.body?.title, 80);
    const message = str(req.body?.message, 1000);
    const rating = Math.min(5, Math.max(0, Math.round(Number(req.body?.rating) || 0)));
    if (title.length < 3) throw bad('Le titre doit contenir au moins 3 caractères.');
    if (kind !== 'poll' && message.length < 5) throw bad('Le message doit contenir au moins 5 caractères.');
    if (kind === 'review' && (rating < 1 || rating > 5)) throw bad('Choisis une note entre 1 et 5.');

    const cooldown = feedbackCooldown(db.feedback, req.user.id);
    if (cooldown.remainingMs > 0) {
      const minutes = Math.ceil(cooldown.remainingMs / 60000);
      throw Object.assign(
        new Error(`Un seul message toutes les ${FEEDBACK_COOLDOWN_MS / 60000} minutes : réessaie dans ${minutes} min.`),
        { status: 429, retryAt: cooldown.nextAt },
      );
    }

    const nonsense = nonsenseWord({ title, message, options: req.body?.options });
    if (nonsense) {
      throw bad(`« ${nonsense} » ne ressemble pas à un mot : écris une phrase compréhensible.`);
    }

    let pollOptions = [];
    if (kind === 'poll') {
      const raw = Array.isArray(req.body?.options) ? req.body.options : [];
      pollOptions = [...new Set(raw.map((entry) => str(entry, 80)).filter(Boolean))];
      if (pollOptions.length < 2) throw bad('Un sondage a besoin d’au moins 2 options.');
      if (pollOptions.length > 10) throw bad('10 options maximum pour un sondage.');
    }

    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const recent = (db.feedback || []).filter(
      (item) => item.authorId === req.user.id && new Date(item.createdAt).getTime() > dayAgo,
    ).length;
    if (recent >= 10) throw bad('Limite de 10 contributions par jour atteinte.');

    const item = {
      id: newId(),
      kind,
      title,
      message,
      rating: kind === 'review' ? rating : 0,
      votes: [],
      options: pollOptions.map((label) => ({ id: newId(), label, votes: [] })),
      status: 'new',
      authorId: req.user.id,
      authorName: req.user.name || req.user.email.split('@')[0],
      createdAt: new Date().toISOString(),
    };
    db.feedback = [item, ...(db.feedback || [])].slice(0, 500);
    persist();
    res.status(201).json({ item: publicFeedback(item, req.user) });
  }),
);

app.post(
  '/api/feedback/:id/vote',
  requireAuth,
  wrap(async (req, res) => {
    const item = (db.feedback || []).find((entry) => entry.id === req.params.id);
    if (!item) throw Object.assign(new Error('Contribution introuvable.'), { status: 404 });
    if (!Array.isArray(item.votes)) item.votes = [];
    const index = item.votes.indexOf(req.user.id);
    if (index >= 0) item.votes.splice(index, 1);
    else item.votes.push(req.user.id);
    persist();
    res.json({ item: publicFeedback(item, req.user) });
  }),
);

app.post(
  '/api/feedback/:id/poll-vote',
  requireAuth,
  wrap(async (req, res) => {
    const item = (db.feedback || []).find((entry) => entry.id === req.params.id);
    if (!item) throw Object.assign(new Error('Contribution introuvable.'), { status: 404 });
    if (item.kind !== 'poll' || !Array.isArray(item.options)) throw bad('Ce n’est pas un sondage.');
    const option = item.options.find((entry) => entry.id === str(req.body?.option, 40));
    if (!option) throw Object.assign(new Error('Option introuvable.'), { status: 404 });
    const alreadyVoted = Array.isArray(option.votes) && option.votes.includes(req.user.id);
    for (const entry of item.options) {
      if (Array.isArray(entry.votes)) entry.votes = entry.votes.filter((id) => id !== req.user.id);
    }
    if (!alreadyVoted) option.votes.push(req.user.id);
    persist();
    res.json({ item: publicFeedback(item, req.user) });
  }),
);

app.delete(
  '/api/feedback/:id',
  requireAuth,
  wrap(async (req, res) => {
    const item = (db.feedback || []).find((entry) => entry.id === req.params.id);
    if (!item) throw Object.assign(new Error('Contribution introuvable.'), { status: 404 });
    if (item.authorId !== req.user.id && !isAppOwner(req.user)) {
      throw Object.assign(new Error('Suppression réservée à l’auteur.'), { status: 403 });
    }
    db.feedback = (db.feedback || []).filter((entry) => entry.id !== item.id);
    persist();
    res.json({ ok: true });
  }),
);

/* ------------------------------------------------------------------ */
/* pages publiques de validation (bloc « Page de validation »)          */
/* ------------------------------------------------------------------ */

const checklistHits = new Map();

function checklistRateLimited(ip) {
  const key = String(ip || 'inconnu');
  const now = Date.now();
  const hits = (checklistHits.get(key) || []).filter((at) => now - at < 60000);
  hits.push(now);
  checklistHits.set(key, hits);
  if (checklistHits.size > 5000) checklistHits.clear();
  return hits.length > 40;
}

app.get('/c/:token', (req, res) => {
  const found = findByToken(req.params.token);
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex');
  res.type('html');
  if (!found) return res.status(404).send(renderChecklistNotFound());
  if (found.kind === 'register') return res.send(renderRegisterPage(found.list, found.entry));
  return res.send(renderCheckPage(found.list));
});

app.post(
  '/c/:token/join',
  wrap(async (req, res) => {
    if (checklistRateLimited(req.ip)) {
      return res.status(429).json({ ok: false, error: 'Trop de clics, réessaie dans une minute.' });
    }
    const found = findByToken(req.params.token);
    if (!found || found.kind !== 'register') {
      return res.status(404).json({ ok: false, error: 'Page introuvable ou expirée.' });
    }
    const entry = setEntryActive(found.list, found.entry, req.body?.action !== 'out');
    return res.json({ ok: true, entry: { id: entry.id, name: entry.name, active: entry.active } });
  }),
);

app.post(
  '/c/:token/mark',
  wrap(async (req, res) => {
    if (checklistRateLimited(req.ip)) {
      return res.status(429).json({ ok: false, error: 'Trop de clics, réessaie dans une minute.' });
    }
    const found = findByToken(req.params.token);
    if (!found || found.kind !== 'check') {
      return res.status(404).json({ ok: false, error: 'Page introuvable ou expirée.' });
    }
    const row = String(req.body?.row || '');
    const entry = (found.list.entries || []).find((item) => item.id === row);
    if (!entry) return res.status(404).json({ ok: false, error: 'Personne introuvable.' });
    const result = await markEntry(found.list, entry, req.body?.action, { bot: found.bot, sendDm: sendBotDirectMessage });
    if (!result.ok) return res.status(result.status || 400).json({ ok: false, error: result.error });
    let continued = null;
    if (result.next && found.list.run?.flowId) {
      continued = await runChecklistBranch({
        bot: found.bot,
        ws: found.ws,
        guildId: found.list.run.guildId,
        flowId: found.list.run.flowId,
        startBlock: result.next,
        memberId: entry.memberId,
      });
    }
    const { id, name, active, state, stateStyle } = result.entry;
    return res.json({
      ok: true,
      entry: { id, name, active, state, stateStyle },
      delivered: result.delivered,
      continued,
    });
  }),
);

/* ------------------------------------------------------------------ */
/* pages & errors                                                      */
/* ------------------------------------------------------------------ */

const sendStudio = (req, res) => {
  if (!userFromRequest(req)) return res.redirect('/login');
  fs.readFile(path.join(process.cwd(), 'public/app.html'), 'utf8', (error, html) => {
    if (error) return res.status(500).send('Studio indisponible.');
    sendHtml(req, res, html);
  });
};

app.get('/app', sendStudio);
app.get('/studio', sendStudio);
app.get('/studio/:version', sendStudio);

app.use((req, res, next) => {
  if (['/', '/index.html', '/login'].includes(req.path)) res.set('Cache-Control', 'no-store');
  next();
});

// Immutable, content-hashed assets: the URL carries the SHA-1 of the file, so the
// browser can keep it forever and a change produces a brand new URL.
app.get('/js/:hash/:file', (req, res, next) => {
  if (assetHash('js', req.params.file) !== req.params.hash) return next();
  if (!serveAsset(req, res, 'js', req.params.file)) return next();
});

app.get('/css/:hash/:file', (req, res, next) => {
  if (assetHash('css', req.params.file) !== req.params.hash) return next();
  if (!serveAsset(req, res, 'css', req.params.file)) return next();
});

// Legacy versioned URLs still resolve (no-store) so old links and cached pages keep working.
app.get('/js/v:version/:file', (req, res, next) => {
  if (!/^\d+$/.test(req.params.version) || !/^[\w.-]+\.js$/.test(req.params.file)) return next();
  if (!serveAsset(req, res, 'js', req.params.file, { immutable: false })) return next();
});

app.get('/css/v:version/:file', (req, res, next) => {
  if (!/^\d+$/.test(req.params.version) || !/^[\w.-]+\.css$/.test(req.params.file)) return next();
  if (!serveAsset(req, res, 'css', req.params.file, { immutable: false })) return next();
});

app.get('/sw.js', (req, res) => {
  let sw = '';
  try {
    sw = fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8');
  } catch {
    return res.status(500).send('');
  }
  res.set('Service-Worker-Allowed', '/');
  sendText(req, res, rewriteAssetUrls(sw), 'application/javascript; charset=utf-8');
});

app.get('/manifest.webmanifest', (req, res) => {
  let manifest = '';
  try {
    manifest = fs.readFileSync(path.join(process.cwd(), 'public/manifest.webmanifest'), 'utf8');
  } catch {
    return res.status(500).send('');
  }
  sendText(req, res, manifest, 'application/manifest+json; charset=utf-8', { cacheControl: 'no-cache' });
});

/* ------------------------------------------------------------------ */
/* URLs publiques — indépendantes de l'hébergeur                       */
/* ------------------------------------------------------------------ */

const LEGACY_HOST = 'https://kyllbot-studio-1-1-0.onrender.com';

function publicBase(req) {
  const configured = String(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configured) return configured;
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  return `${proto}://${req.get('host')}`;
}

const PUBLIC_PAGES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/legal': 'legal.html',
  '/login': 'login.html',
};

app.use((req, res, next) => {
  const file = PUBLIC_PAGES[req.path];
  if (!file) return next();
  fs.readFile(path.join(process.cwd(), 'public', file), 'utf8', (error, html) => {
    if (error) return next();
    sendHtml(req, res, html.split(LEGACY_HOST).join(publicBase(req)));
  });
});

app.get('/robots.txt', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.type('text/plain');
  res.send(
    [
      '# KyllBot Studio — robots.txt',
      '# Les pages publiques (accueil, mentions légales) sont indexables.',
      "# Seule l'API technique est exclue : elle ne contient aucune page.",
      '',
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      '',
      'User-agent: Googlebot',
      'Allow: /',
      'Disallow: /api/',
      '',
      `Sitemap: ${publicBase(req)}/sitemap.xml`,
      '',
    ].join('\n'),
  );
});

app.get('/sitemap.xml', (req, res) => {
  const base = publicBase(req);
  const lastmod = new Date().toISOString().slice(0, 10);
  res.set('Cache-Control', 'no-store');
  res.type('application/xml');
  res.send(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url>',
      `    <loc>${base}/</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      '    <changefreq>weekly</changefreq>',
      '    <priority>1.0</priority>',
      '  </url>',
      '  <url>',
      `    <loc>${base}/legal</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      '    <changefreq>yearly</changefreq>',
      '    <priority>0.3</priority>',
      '  </url>',
      '</urlset>',
      '',
    ].join('\n'),
  );
});

app.use(
  express.static(path.join(process.cwd(), 'public'), {
    extensions: ['html'],
    maxAge: 0,
    setHeaders: (res) => res.setHeader('Cache-Control', 'no-store'),
  }),
);

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Route inconnue.' });
  res.status(404).sendFile(path.join(process.cwd(), 'public/404.html'));
});

app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  if (res.headersSent) return next(error);
  res.status(status).json({
    error: status >= 500 ? 'Une erreur interne est survenue.' : error.message,
    ...(error.code ? { code: error.code } : {}),
  });
});

let migratedAtBoot = false;
for (const workspace of Object.values(db.workspaces || {})) {
  if (migrateWorkspace(workspace)) migratedAtBoot = true;
}
if (migratedAtBoot) persist();

const keepAlive = {
  enabled: false,
  url: '',
  intervalMs: 0,
  pings: 0,
  failures: 0,
  lastAt: null,
  lastOk: null,
  lastLatencyMs: null,
};

function keepAliveStatus() {
  return { ...keepAlive };
}

function startKeepAlive() {
  if (process.env.KEEPALIVE === '0') return;
  const base = String(process.env.KEEPALIVE_URL || process.env.RENDER_EXTERNAL_URL || LEGACY_HOST || '').trim();
  if (!base) return;
  const url = /\/healthz$/.test(base) ? base : `${base.replace(/\/+$/, '')}/healthz`;
  const interval = Math.max(60000, Number(process.env.KEEPALIVE_MS || 5 * 60 * 1000));
  Object.assign(keepAlive, { enabled: true, url, intervalMs: interval });
  const ping = async () => {
    const started = Date.now();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      keepAlive.pings += 1;
      keepAlive.lastOk = response.ok;
      keepAlive.lastAt = new Date().toISOString();
      keepAlive.lastLatencyMs = Date.now() - started;
      if (!response.ok) {
        keepAlive.failures += 1;
        setTimeout(ping, 30000).unref?.();
      }
    } catch {
      keepAlive.pings += 1;
      keepAlive.failures += 1;
      keepAlive.lastOk = false;
      keepAlive.lastAt = new Date().toISOString();
      // Une instance endormie peut mettre ~60 s à répondre : on réessaie vite.
      setTimeout(ping, 30000).unref?.();
    }
  };
  setTimeout(ping, 30000).unref?.();
  setInterval(ping, interval).unref?.();
  setInterval(() => {
    const age = keepAlive.lastAt ? Date.now() - new Date(keepAlive.lastAt).getTime() : Infinity;
    if (age > 15 * 60 * 1000) ping();
  }, 5 * 60 * 1000).unref?.();
  console.log(`  Keep-alive : ${url} toutes les ${Math.round(interval / 60000)} min.`);
}

app.listen(PORT, '0.0.0.0', () => {
  try {
    fs.writeFileSync(PID_FILE, String(process.pid));
  } catch {
    /* le PID est optionnel */
  }
  console.log(`\n  KyllBot Studio — http://localhost:${PORT}`);
  console.log(`  Google OAuth : ${googleConfigured ? 'activé' : 'non configuré (mode démo)'}`);
  console.log(`  Discord OAuth : ${discordLoginConfigured ? 'activé' : 'non configuré'}`);
  console.log(`  GitHub OAuth : ${githubLoginConfigured ? 'activé' : 'non configuré'}`);
  console.log(`  Envoi d'emails : ${mailMode === 'resend' ? 'Resend activé' : mailMode === 'smtp' ? 'SMTP activé' : 'mode démo (code affiché)'}`);
  let migrated = false;
  for (const ws of Object.values(db.workspaces || {})) {
    if (migrateWorkspace(ws)) migrated = true;
  }
  if (migrated) persist();
  autostartBots();
  startBotWatchdog();
  startHierarchyRefresher();
  startKeepAlive();
  console.log('');
});

function removePidFile() {
  try {
    fs.rmSync(PID_FILE, { force: true });
  } catch {
    /* rien à nettoyer */
  }
}

// Une erreur isolée ne doit jamais arrêter le serveur : cela couperait tous les bots.
process.on('unhandledRejection', (reason) => {
  console.error('[promesse non gérée]', reason?.stack || reason?.message || reason);
});
process.on('uncaughtException', (error) => {
  console.error('[exception non interceptée]', error?.stack || error?.message || error);
});

process.on('exit', removePidFile);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await shutdownBots();
    await flushPersistence();
    removePidFile();
    process.exit(0);
  });
}
