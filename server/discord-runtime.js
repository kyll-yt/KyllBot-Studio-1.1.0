import {
  ActionRowBuilder,
  ActivityType,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  CheckboxGroupBuilder,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  Options,
  Partials,
  PermissionsBitField,
  RoleSelectMenuBuilder,
  Routes,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
} from 'discord.js';
import { Readable } from 'node:stream';
import ffmpegPath from 'ffmpeg-static';
import { db, persist } from './db.js';
import { activeEntries, addChecklistEntry, ensureChecklistList, pendingEntries, publicBaseUrl } from './checklists.js';
import { recordEvent } from './activity.js';
import { activeSelectOptions, buildHierarchyPages, formatDuration, formatSignedDuration, normalizeModalFields, parseDurationInput, runFlow } from './flows.js';
import { aiHistoryKey, appendAIConversation, readAIHistory, rememberAIMessage } from './ai.js';
import { decryptSecret } from './secrets.js';
import { safeFetch } from './url-safety.js';
import { activeDiscordServer, itemMatchesGuild, resolveDiscordServer, scopedServerId, upsertDiscordServer } from './discord.js';
import {
  SCRIPT_EVENT_NAMES,
  clearScriptTimers,
  findEventScripts,
  findMessageScripts,
  findScriptForCommand,
  findTaskScripts,
  runScript,
  scriptCommands,
  scriptMeta,
} from './scripts-runtime.js';
import { savedMessageHasEmbed } from './messages.js';
import { POLL_MAX_OPTIONS, castPollVote, pollExpired, pollPayload, prunePolls } from './polls.js';
import { SIGNUP_MAX_OPTIONS, closeSignup, findSignup, isFreeTextVariant, pruneSignups, setSignupAnswer, setSignupNote, signupFreeTextPick, signupInfoPayload, signupPageOf, signupPages, signupPayload, signupPostOwner, signupPostPayload, signupPostTitle, signupVars } from './signups.js';
import { scheduledMessageDue, zonedParts } from './scheduled.js';
import { normalizePlanName } from './server-builder.js';
import { addServicePenalty, applyServiceTokens, applyServiceTokensDeep, ensureServiceState, safeTimezone, serviceDisplayName, serviceEntry, servicePeriodLabel, serviceResetLabel, serviceTokens, serviceTotals } from './service.js';

function resolveSignupPing(guild, raw) {
  const parts = String(raw || '')
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const roles = [];
  const users = [];
  const out = [];
  for (const part of parts) {
    const roleId = part.match(/^<@&(\d{17,20})>$/);
    const userId = part.match(/^<@!?(\d{17,20})>$/);
    if (roleId) {
      roles.push(roleId[1]);
      out.push(part);
      continue;
    }
    if (userId) {
      users.push(userId[1]);
      out.push(part);
      continue;
    }
    if (/^@(everyone|here)$/i.test(part)) {
      out.push(part);
      continue;
    }
    const name = part.replace(/^@/, '').trim().toLowerCase();
    const role = name ? guild?.roles?.cache?.find((entry) => String(entry.name || '').toLowerCase() === name) : null;
    if (role) {
      roles.push(role.id);
      out.push(`<@&${role.id}>`);
      continue;
    }
    const member = name
      ? guild?.members?.cache?.find(
          (entry) =>
            String(entry.displayName || '').toLowerCase() === name ||
            String(entry.user?.username || '').toLowerCase() === name,
        )
      : null;
    if (member) {
      users.push(member.id);
      out.push(`<@${member.id}>`);
      continue;
    }
    out.push(part);
  }
  return { text: out.join(' '), allowedMentions: { parse: [], roles, users } };
}

if (ffmpegPath) process.env.FFMPEG_PATH = ffmpegPath;

const DISCORD_API = 'https://discord.com/api/v10';
const runtimes = new Map();
const cooldowns = new Map();
const spamBuckets = new Map();
const repeatBuckets = new Map();
const guardPunished = new Map();
const flowCooldowns = new Map();
const activeFlowRuns = new Set();
const pendingSelects = new Map();
const pendingPages = new Map();
const pendingHierarchy = new Map();
const pendingHierarchyRoles = new Map();
const pendingModals = new Map();
const pendingAwaits = new Map();
const pendingCaptchas = new Map();
const pendingButtons = new Map();
const musicSessions = new Map();
const chronos = new Map();
const servicePanels = new Map();
const pendingServicePenalties = new Map();
const ticketMeta = new Map();
const dmBlockNotified = new Set();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const DISCORD_CONTENT_LIMIT = 2000;

function signupNoteModal(flowId, blockId, previous = '') {
  return new ModalBuilder()
    .setCustomId(`kfnotemodal:${flowId}:${blockId}`)
    .setTitle('Ta réponse libre')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('note')
          .setLabel('Écris ce que tu veux')
          .setStyle(TextInputStyle.Paragraph)
          .setMaxLength(1000)
          .setRequired(false)
          .setValue(String(previous || '').slice(0, 1000)),
      ),
    );
}

// Membre ciblé par un bloc : mention, identifiant, pseudo, ou vide = membre du flux.
export async function resolveTargetMember(guild, ref, fallback = null) {
  const raw = String(ref || '').trim();
  if (!raw) return fallback;
  if (!guild) return null;
  const id = raw.replace(/[<@!>]/g, '').trim();
  if (/^\d{17,20}$/.test(id)) {
    return guild.members?.cache?.get(id) || await guild.members?.fetch?.(id).catch(() => null) || null;
  }
  const name = raw.replace(/^@/, '').trim().toLowerCase();
  if (!name) return fallback;
  const cached = guild.members?.cache;
  const matches = (entry) => [entry?.displayName, entry?.user?.username, entry?.user?.globalName]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase() === name);
  const found = typeof cached?.find === 'function'
    ? cached.find(matches)
    : [...(cached?.values?.() || [])].find(matches);
  if (found) return found;
  const fetched = await guild.members?.fetch?.({ query: name, limit: 5 }).catch(() => null);
  const list = fetched ? [...(fetched.values?.() || [])] : [];
  return list.find((entry) => String(entry.displayName || '').toLowerCase() === name) || list[0] || null;
}

// Post forum du membre : les blocs reliés à l'inscription écrivent dedans.
async function fetchSignupThread(guild, signup, userId) {
  const id = signup?.posts?.[userId]?.threadId;
  if (!id || !guild) return null;
  return guild.channels?.cache?.get?.(id)
    || await guild.channels?.fetch?.(id).catch(() => null)
    || null;
}

// Un post forum par membre : créé à la première réponse, mis à jour ensuite.
export async function syncSignupPost(args) {
  try {
    return await syncSignupPostUnsafe(args);
  } catch (error) {
    if (args?.signup) args.signup.lastPostError = `erreur interne : ${error.message}`;
    log(ensureRuntime(args?.signup?.botId || 'signup'), 'error', `Post forum : ${error.message}`);
    return null;
  }
}

async function syncSignupPostUnsafe({ bot: liveBot = null, guild, flow, signup, userId, userName, last = {} }) {
  const block = (flow?.blocks || []).find((entry) => entry.id === signup?.blockId);
  if (!block && (signup?.forumChannel || signup?.blockId)) {
    log(
      ensureRuntime(signup?.botId || 'signup'),
      'warn',
      `Post forum ignoré : bloc « ${signup?.blockId || '?'} » introuvable dans le flux « ${flow?.id || '?'} » (flux renommé ou recréé ?).`,
    );
  }
  const wanted = block?.forumChannel || signup?.forumChannel || '';
  const fail = (reason) => {
    if (signup) signup.lastPostError = reason;
    log(ensureRuntime(signup?.botId || 'signup'), 'warn', `Post forum : ${reason}`);
    return null;
  };
  if (!wanted) {
    return fail('aucun salon forum enregistré (bloc Inscription → Salon forum).');
  }
  if (!guild) return fail('serveur Discord introuvable.');
  if (!userId) return null;
  const target = resolveChannel(guild, wanted, 'forum')
    || (/^\d{17,20}$/.test(String(wanted).trim()) ? await guild.channels?.fetch?.(String(wanted).trim()).catch(() => null) : null);
  if (!target) {
    return fail(`salon forum « ${wanted} » introuvable (vérifie qu’il existe encore et que le bot le voit).`);
  }
  if (!signup.posts || typeof signup.posts !== 'object') signup.posts = {};
  // Un membre n'a qu'un post par inscription : on réutilise celui d'un envoi précédent.
  if (!signup.posts[userId]?.threadId && signup.flowId) {
    const previous = Object.values(liveBot?.signups || getBotContext(signup.botId)?.bot?.signups || {})
      .find((entry) => entry && entry !== signup && entry.flowId === signup.flowId && entry.posts?.[userId]?.threadId);
    if (previous) signup.posts[userId] = { ...previous.posts[userId] };
  }
  const payload = signupPostPayload(signup, userId, userName);
  const existing = signup.posts[userId];
  if (existing?.threadId) {
    const thread = guild.channels?.cache?.get?.(existing.threadId)
      || await guild.channels?.fetch?.(existing.threadId).catch(() => null);
    const message = (existing.messageId
      ? await thread?.messages?.fetch?.(existing.messageId).catch(() => null)
      : null) || await thread?.fetchStarterMessage?.().catch(() => null);
    if (!message && thread) return existing;
    if (message) {
      await message.edit(payload).catch(() => {});
      const wantedName = signupPostTitle(signup, userName, block?.forumTitle, signupVars(signup, userId, userName, last));
      if (typeof thread?.setName === 'function' && thread.name && thread.name !== wantedName) {
        await thread.setName(wantedName).catch(() => {});
      }
      return existing;
    }
  }
  if (typeof target.threads?.create !== 'function') {
    return fail(`« ${target.name || wanted} » est un ${channelKindOf(target)} et non un forum.`);
  }
  // Deux créations rapprochées pour le même membre = doublon : on garde la première.
  const cooldownKey = `${signup.botId}:${signup.flowId}:${userId}`;
  const lastCreate = postCreateCooldowns.get(cooldownKey) || 0;
  if (Date.now() - lastCreate < 15000) {
    return fail('post déjà en cours de création pour ce membre (patiente quelques secondes).');
  }
  postCreateCooldowns.set(cooldownKey, Date.now());
  if (postCreateCooldowns.size > 2000) postCreateCooldowns.clear();
  const thread = await target.threads
    .create({
      name: signupPostTitle(signup, userName, block?.forumTitle, signupVars(signup, userId, userName, last)),
      message: payload,
      reason: 'KyllBot Studio',
    })
    .catch((error) => {
      fail(`Discord a refusé dans « ${target.name || wanted} » : ${error.message}.`);
      return null;
    });
  if (!thread) return null;
  const starter = typeof thread.fetchStarterMessage === 'function'
    ? await thread.fetchStarterMessage().catch(() => null)
    : null;
  signup.posts[userId] = { threadId: thread.id, messageId: starter?.id || null };
  signup.lastPostError = '';
  log(ensureRuntime(signup?.botId || 'signup'), 'info', `Post forum créé pour ${userName} dans #${target.name || target.id}.`);
  return signup.posts[userId];
}

// Post du membre pour le flux en cours : retrouvé, ou créé s'il n'existe pas encore.
export async function ensureMemberPost({ bot, flow, guild, member, interaction, channel }) {
  const userId = member?.user?.id || interaction?.user?.id;
  if (!userId || !flow) return null;
  if (channel?.isThread?.()) return channel;
  const signups = Object.values(bot?.signups || {}).filter(Boolean);
  const signup = findSignup(bot, { messageId: interaction?.message?.id, flowId: flow.id })
    || signups.find((entry) => entry.flowId === flow.id && (entry.answers?.[userId] || entry.posts?.[userId]))
    || null;
  if (!signup) return null;
  const existing = await fetchSignupThread(guild, signup, userId);
  if (existing) return existing;
  const userName = member?.displayName || interaction?.user?.globalName || interaction?.user?.username || 'Membre';
  await syncSignupPost({ bot, guild, flow, signup, userId, userName });
  return fetchSignupThread(guild, signup, userId);
}

// Sortie « post créé » : ne part qu'à la création du post du membre.
export async function runSignupPostCreatedFlow({ bot, ws, flow, guild, member, interaction, signup, userName, last = {}, depth = 0 }) {
  if (!flow) return false;
  const block = (flow.blocks || []).find((entry) => entry.id === signup.blockId);
  const nextId = block?.postNext || signup.postNext || null;
  if (!nextId) return false;
  const userId = interaction?.user?.id;
  const thread = await fetchSignupThread(guild, signup, userId);
  if (!thread) return false;
  const guard = `${bot?.id}:${flow.id}:${signup.blockId}:${userId || 'anon'}:post`;
  if (signupRunGuards.has(guard)) return false;
  signupRunGuards.add(guard);
  try {
    await executeFlow({
      bot,
      ws,
      flow,
      guild,
      member,
      channel: thread,
      message: null,
      interaction,
      startBlock: nextId,
      vars: signupVars(signup, userId, userName, last),
      postChannel: thread,
      depth,
    });
  } finally {
    signupRunGuards.delete(guard);
  }
  bumpFlow(ws, bot, flow, 'discord:signup-post', interaction?.user);
  return true;
}

// Enregistre le post puis démarre la sortie « post créé » si le post vient d'apparaître.
export async function syncSignupPostAndRun({ bot, ws, flow, guild, member, interaction, signup, userId, userName, last = {}, depth = 0 }) {
  const existed = Boolean(signup?.posts?.[userId]);
  if (signup) signup.lastPostError = '';
  const post = await syncSignupPost({ bot, guild, flow, signup, userId, userName, last });
  if (!post && signup?.lastPostError && typeof interaction?.followUp === 'function') {
    await interaction
      .followUp({ content: `⚠️ Post forum non créé : ${signup.lastPostError}`, ephemeral: true })
      .catch(() => {});
  }
  if (post && !existed) {
    await runSignupPostCreatedFlow({ bot, ws, flow, guild, member, interaction, signup, userName, last, depth });
  }
  return post;
}

// Sortie « quand un membre répond » : les blocs suivants reçoivent {{variante}}, {{texte_libre}}, {{reponses}}…
export async function runSignupAnswerFlow({ bot, ws, flow, guild, member, channel, interaction, signup, userName, last = {}, depth = 0 }) {
  if (!flow) return false;
  const block = (flow.blocks || []).find((entry) => entry.id === signup.blockId);
  const nextId = block?.answerNext || block?.noteNext || signup.answerNext || null;
  if (!nextId) return false;
  const guard = `${bot?.id}:${flow.id}:${signup.blockId}:${interaction?.user?.id || 'anon'}:answer`;
  if (signupRunGuards.has(guard)) return false;
  signupRunGuards.add(guard);
  try {
    const thread = (await fetchSignupThread(guild, signup, interaction?.user?.id))
      || (await ensureMemberPost({ bot, flow, guild, member, interaction, channel }));
    const runChannel = thread || resolveChannel(guild, block?.channel) || channel;
    await executeFlow({
      bot,
      ws,
      flow,
      guild,
      member,
      channel: runChannel,
      message: null,
      interaction,
      startBlock: nextId,
      vars: signupVars(signup, interaction?.user?.id, userName, last),
      postChannel: thread,
      depth,
    });
  } finally {
    signupRunGuards.delete(guard);
  }
  bumpFlow(ws, bot, flow, 'discord:signup-answer', interaction?.user);
  return true;
}

// La variante ✍️ publie le texte libre du membre dans le salon de l'inscription.
async function publishSignupNote({ channel, userName, option, variant, note }) {
  const text = String(note || '').trim();
  if (!text || typeof channel?.send !== 'function') return false;
  const head = [userName, option, variant].filter(Boolean).join(' · ');
  const content = `✍️ **${head}**\n> ${text.replace(/\n/g, '\n> ')}`.slice(0, DISCORD_CONTENT_LIMIT);
  return Boolean(await channel.send({ content, allowedMentions: { parse: [] } }).catch(() => null));
}

function splitDiscordContent(value, limit = DISCORD_CONTENT_LIMIT) {
  const text = String(value ?? '');
  if (text.length <= limit) return [text];
  const chunks = [];
  let rest = text;
  while (rest.length > limit) {
    let cut = limit;
    const window = rest.slice(0, limit);
    const newline = window.lastIndexOf('\n');
    const space = window.lastIndexOf(' ');
    if (newline >= limit * 0.6) cut = newline + 1;
    else if (space >= limit * 0.6) cut = space + 1;
    if (cut < rest.length && /[\uD800-\uDBFF]/.test(rest[cut - 1])) cut -= 1;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\s+/, '');
  }
  if (rest) chunks.push(rest);
  return chunks;
}

function chunkPayload(payload, content, index) {
  const next = { ...payload, content };
  if (index > 0) {
    for (const key of ['reply', 'tts', 'embeds', 'components', 'files', 'attachments', 'sticker', 'flags']) delete next[key];
  }
  return next;
}

async function sendInChunks(send, payload) {
  if (!payload || payload.content == null) return send(payload);
  const chunks = splitDiscordContent(payload.content);
  let last = null;
  for (let index = 0; index < chunks.length; index += 1) {
    last = await send(chunkPayload(payload, chunks[index], index));
  }
  return last;
}

async function replyInteractionInChunks(interaction, payload, { ephemeral = false, mode = 'reply' } = {}) {
  if (!payload) return null;
  if (payload.content == null) {
    if (ephemeral) payload = { ...payload, ephemeral: true };
    if (mode === 'edit') return interaction.editReply(payload);
    if (interaction.replied || interaction.deferred) return interaction.followUp(payload);
    return interaction.reply(payload);
  }
  const chunks = splitDiscordContent(payload.content);
  let last = null;
  for (let index = 0; index < chunks.length; index += 1) {
    const next = chunkPayload(payload, chunks[index], index);
    if (ephemeral) next.ephemeral = true;
    if (index === 0 && mode === 'edit') last = await interaction.editReply(next);
    else if (index === 0 && mode === 'reply' && !interaction.replied && !interaction.deferred) last = await interaction.reply(next);
    else last = await interaction.followUp(next);
  }
  return last;
}

async function replyMessageInChunks(message, payload) {
  if (!payload || payload.content == null) return message.reply(payload);
  const chunks = splitDiscordContent(payload.content);
  let last = null;
  for (let index = 0; index < chunks.length; index += 1) {
    const next = chunkPayload(payload, chunks[index], index);
    last = index === 0 ? await message.reply(next) : await message.channel.send(next);
  }
  return last;
}

function getBotContext(botId) {
  for (const ws of Object.values(db.workspaces || {})) {
    const bot = (ws.bots || []).find((entry) => entry.id === botId);
    if (bot) return { ws, bot };
  }
  return null;
}

function buildServicePenaltyModal(flow, block) {
  return new ModalBuilder()
    .setCustomId(`kfservicepenaltysubmit:${flow.id}:${block.id}`)
    .setTitle(String(block?.title || 'Pénalité de service').slice(0, 45))
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Membre concerné')
        .setUserSelectMenuComponent(
          new UserSelectMenuBuilder()
            .setCustomId('member')
            .setPlaceholder('Choisir le membre…')
            .setMinValues(1)
            .setMaxValues(1)
            .setRequired(true),
        ),
      new LabelBuilder()
        .setLabel('Durée de la pénalité')
        .setDescription('Ex : 30 min, 1 h 30, 90 min, 2 jours')
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId('duration')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('30 min')
            .setMinLength(1)
            .setMaxLength(40)
            .setRequired(true),
        ),
    );
}

// Dernier message envoyé par bloc, pour que « Supprimer » retrouve les messages d'un autre run.
const sentMessageRefs = new Map();
// Empêche qu'un flux d'inscription se relance lui-même en boucle (post créé → … → inscription).
const signupRunGuards = new Set();
const MAX_FLOW_DEPTH = 6;
const postCreateCooldowns = new Map();
const refKey = (botId, flowId, blockId, userId) => `${botId}:${flowId}:${blockId}:${userId || 'anon'}`;

function rememberSentMessage(botId, flowId, blockId, userId, message) {
  if (!botId || !flowId || !blockId || !message?.id) return;
  const channelId = message.channelId || message.channel?.id || '';
  sentMessageRefs.set(refKey(botId, flowId, blockId, userId), { channelId, messageId: message.id, at: Date.now() });
  if (sentMessageRefs.size > 5000) {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const [key, value] of sentMessageRefs) if ((value?.at || 0) < cutoff) sentMessageRefs.delete(key);
  }
}

async function deleteRememberedMessage(guild, ref) {
  if (!ref?.messageId) return false;
  const channel = guild?.channels?.cache?.get?.(ref.channelId)
    || await guild?.channels?.fetch?.(ref.channelId).catch(() => null);
  const message = await channel?.messages?.fetch?.(ref.messageId).catch(() => null);
  if (!message?.delete) return false;
  await message.delete().catch(() => {});
  return true;
}

function uptimeDayKey(ts = Date.now()) {
  const date = new Date(ts);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function uptimeAdd(bot, ms) {
  if (!bot || !(ms > 0)) return;
  if (!bot.uptime || typeof bot.uptime !== 'object') bot.uptime = { days: {} };
  if (!bot.uptime.days || typeof bot.uptime.days !== 'object') bot.uptime.days = {};
  const key = uptimeDayKey();
  bot.uptime.days[key] = (Number(bot.uptime.days[key]) || 0) + ms;
  const keys = Object.keys(bot.uptime.days).sort();
  while (keys.length > 400) delete bot.uptime.days[keys.shift()];
}

function uptimeStart(bot) {
  if (!bot) return;
  uptimeFlush(bot);
  if (!bot.uptime || typeof bot.uptime !== 'object') bot.uptime = { days: {} };
  bot.uptime.since = Date.now();
}

function uptimeFlush(bot) {
  const since = Number(bot?.uptime?.since);
  if (!since) return;
  bot.uptime.since = null;
  uptimeAdd(bot, Date.now() - since);
}

export function botUptimeSummary(bot) {
  const days = bot?.uptime?.days && typeof bot.uptime.days === 'object' ? bot.uptime.days : {};
  const since = Number(bot?.uptime?.since) || 0;
  const today = uptimeDayKey();
  const month = today.slice(0, 7);
  let todayMs = Number(days[today]) || 0;
  let monthMs = 0;
  for (const [key, value] of Object.entries(days)) {
    if (key.startsWith(month)) monthMs += Number(value) || 0;
  }
  if (since) {
    const elapsed = Math.max(0, Date.now() - since);
    todayMs += elapsed;
    monthMs += elapsed;
  }
  return { todayMs, monthMs, onlineSince: since || null };
}

function ensureRuntime(botId) {
  let runtime = runtimes.get(botId);
  if (!runtime) {
    runtime = {
      botId,
      status: 'offline',
      client: null,
      tag: null,
      userId: null,
      guilds: [],
      mode: null,
      intents: [],
      lastError: null,
      lastErrorAt: null,
      lastDisconnect: null,
      fatal: false,
      warning: null,
      lastSyncAt: null,
      commandCount: 0,
      lastMetadataSyncAt: null,
      metadata: null,
      startedAt: null,
      uptimeTimer: null,
      logs: [],
      snapshots: new Map(),
      deletions: new Map(),
      joins: new Map(),
      ticketPanelsSent: new Set(),
      scriptTasks: [],
      raidLockUntil: 0,
      lastRepairAt: null,
    };
    runtimes.set(botId, runtime);
  }
  return runtime;
}

function log(runtime, level, message) {
  const entry = { at: new Date().toISOString(), level, message: String(message).slice(0, 300) };
  runtime.logs.unshift(entry);
  runtime.logs = runtime.logs.slice(0, 30);
  const prefix = `[Discord ${runtime.botId.slice(0, 8)}]`;
  if (level === 'error') console.error(prefix, message);
  else if (level === 'warn') console.warn(prefix, message);
  else console.log(prefix, message);
}

export async function sendBotDirectMessage({ botId, guildId, memberId, payload }) {
  const runtime = runtimes.get(botId);
  const client = runtime?.client;
  if (!client) return { ok: false, reason: 'Bot hors ligne.' };
  const id = String(memberId || '').trim();
  if (!/^\d{17,20}$/.test(id)) return { ok: false, reason: 'Destinataire invalide.' };
  const guild = client.guilds?.cache?.get?.(String(guildId || '')) || null;
  let target = guild?.members?.cache?.get?.(id) || null;
  if (!target && guild?.members?.fetch) target = await guild.members.fetch(id).catch(() => null);
  if (!target) target = await client.users.fetch(id).catch(() => null);
  if (!target) return { ok: false, reason: 'Membre introuvable.' };
  try {
    const message = await target.send(payload);
    return { ok: true, messageId: message?.id || null };
  } catch (error) {
    return { ok: false, reason: String(error?.message || 'Envoi impossible.').slice(0, 200) };
  }
}

export async function resolveChecklistTarget(client, guildId, memberId) {
  const guild = client.guilds?.cache?.get?.(String(guildId || '')) || null;
  if (!guild) return { error: 'Serveur introuvable.' };
  let member = guild.members?.cache?.get?.(String(memberId || '')) || null;
  if (!member && guild.members?.fetch) member = await guild.members.fetch(String(memberId)).catch(() => null);
  if (!member) return { error: 'Membre introuvable.' };
  let channel = null;
  try {
    channel = (await member.createDM?.()) || (await member.user?.createDM?.()) || null;
  } catch {
    channel = null;
  }
  if (!channel) return { error: 'MP impossible : ce membre n’accepte pas les messages privés.' };
  return { guild, member, channel };
}

export async function listBotMembers(botId, guildId = '') {
  const runtime = runtimes.get(botId);
  const client = runtime?.client;
  if (!client || !client.isReady?.()) return { ok: false, reason: 'Le bot doit être en ligne pour lister les membres.' };
  const bot = getBotContext(botId)?.bot;
  const wanted = String(guildId || bot?.discord?.activeGuildId || bot?.discord?.guildId || '').trim();
  const guild = (wanted && client.guilds.cache.get(wanted)) || client.guilds.cache.first();
  if (!guild) return { ok: false, reason: 'Serveur introuvable.' };
  const fetched = await guild.members.fetch({ limit: 1000 }).catch(() => guild.members.cache);
  const members = [...fetched.values()]
    .filter((entry) => !entry.user?.bot)
    .sort((a, b) => String(a.displayName || '').localeCompare(String(b.displayName || ''), 'fr'))
    .map((entry) => ({
      id: entry.id,
      name: entry.displayName || entry.user?.username || entry.id,
      username: entry.user?.username || '',
    }));
  return { ok: true, members, guildId: guild.id, guildName: guild.name };
}

export async function runFlowBlockNow({ bot, ws, flowId, blockId, memberId, guildId = '' }) {
  const runtime = runtimes.get(bot?.id);
  const client = runtime?.client;
  if (!client || !client.isReady?.()) return { ok: false, reason: 'Le bot doit être en ligne pour déclencher un bloc.' };
  const flow = (bot.flows || []).find((entry) => entry.id === flowId);
  if (!flow) return { ok: false, reason: 'Flux introuvable.' };
  const block = (flow.blocks || []).find((entry) => entry.id === blockId);
  if (!block) return { ok: false, reason: 'Bloc introuvable.' };
  const wanted = String(guildId || bot.discord?.activeGuildId || bot.discord?.guildId || '').trim();
  const guild = (wanted && client.guilds.cache.get(wanted)) || client.guilds.cache.first();
  if (!guild) return { ok: false, reason: 'Serveur introuvable.' };
  const member = await resolveMember(guild, memberId).catch(() => null);
  if (!member) return { ok: false, reason: 'Choisis un membre du serveur.' };
  const channel =
    resolveChannel(guild, block.channel) ||
    guild.channels.cache.find(
      (entry) => entry.type === ChannelType.GuildText && entry.permissionsFor?.(guild.members.me)?.has('SendMessages'),
    ) ||
    null;
  try {
    const result = await executeFlow({
      bot,
      ws,
      flow,
      guild,
      member,
      channel,
      message: null,
      interaction: null,
      startBlock: blockId,
      onlyBlock: true,
    });
    bumpFlow(ws, bot, flow, 'web:trigger', member.user);
    return { ok: true, sent: Boolean(result.sent), outputs: (result.outputs || []).length };
  } catch (error) {
    return { ok: false, reason: String(error?.message || 'Déclenchement impossible.').slice(0, 200) };
  }
}

export async function runChecklistBranch({ bot, ws, guildId, flowId, startBlock, memberId, vars = {} }) {
  const runtime = runtimes.get(bot?.id);
  const client = runtime?.client;
  if (!client || !client.isReady?.()) return { ok: false, reason: 'Bot hors ligne.' };
  const flow = (bot.flows || []).find((entry) => entry.id === flowId);
  if (!flow) return { ok: false, reason: 'Flux introuvable.' };
  const { guild, member, channel, error } = await resolveChecklistTarget(client, guildId, memberId);
  if (error) return { ok: false, reason: error };
  try {
    await executeFlow({ bot, ws, flow, guild, member, channel, message: null, interaction: null, startBlock, vars, dmOnly: true });
    bumpFlow(ws, bot, flow, 'web:checklist', member.user);
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: String(error?.message || 'Flux impossible.').slice(0, 200) };
  }
}

// Types réels des salons, lus dans le cache du bot connecté (un forum n'a pas `send`).
// Test manuel depuis l'éditeur : crée un post puis le supprime, pour voir l'erreur exacte.
export async function testForumPost(botId, flowId, blockId) {
  const context = getBotContext(botId);
  if (!context) return { ok: false, error: 'Bot introuvable.' };
  const { bot } = context;
  const client = runtimes.get(botId)?.client;
  if (!client?.guilds?.cache?.size) return { ok: false, error: 'Le bot n’est pas connecté : démarre-le puis réessaie.' };
  const guilds = [...client.guilds.cache.values()];
  const wanted = String(bot.discord?.activeGuildId || bot.discord?.guildId || '');
  const guild = guilds.find((entry) => entry.id === wanted) || guilds[0];
  const flow = (bot.flows || []).find((entry) => entry.id === flowId);
  const result = await createForumTestPost({ guild, flow, blockId });
  return { ...result, signups: signupReport(bot, flow, blockId) };
}

// Résumé des inscriptions envoyées : ce que le bot a réellement en mémoire.
export function signupReport(bot, flow, blockId = '') {
  const all = Object.values(bot?.signups || {}).filter((entry) => entry && entry.flowId === flow?.id);
  const posts = all.reduce((total, entry) => total + Object.keys(entry.posts || {}).length, 0);
  const lastError = all.map((entry) => entry.lastPostError).filter(Boolean).pop() || '';
  const runtime = runtimes.get(bot?.id);
  const logs = (runtime?.logs || [])
    .filter((entry) => /post forum|inscription|signup/i.test(entry.message))
    .slice(0, 8)
    .map((entry) => `${entry.level === 'error' ? '⛔' : entry.level === 'warn' ? '⚠️' : '•'} ${entry.message}`);
  return {
    total: all.length,
    posts,
    lastError,
    connected: Boolean(runtime?.client),
    status: runtime?.status || 'offline',
    tag: runtime?.tag || '',
    logs,
    forumChannel: String((flow?.blocks || []).find((entry) => entry.id === blockId)?.forumChannel || ''),
    blockFound: Boolean((flow?.blocks || []).find((entry) => entry.id === blockId)),
    last: all.slice(-3).map((entry) => ({
      messageId: entry.messages?.[0] || '',
      blockId: entry.blockId || '',
      forumChannel: entry.forumChannel || '',
      answers: Object.keys(entry.answers || {}).length,
      posts: Object.keys(entry.posts || {}).length,
      closed: Boolean(entry.closed),
      error: entry.lastPostError || '',
    })),
  };
}

export async function createForumTestPost({ guild, flow, blockId }) {
  if (!guild) return { ok: false, error: 'Serveur Discord introuvable.' };
  const block = (flow?.blocks || []).find((entry) => entry.id === blockId);
  if (!block) return { ok: false, error: 'Bloc inscription introuvable dans ce flux.' };
  const forums = [...guild.channels.cache.values()]
    .filter((channel) => channelKindOf(channel) === 'forum')
    .map((channel) => channel.name);
  const ref = block.forumChannel || '';
  if (!ref) return { ok: false, error: 'Aucun salon forum enregistré dans le bloc : choisis-en un puis enregistre le flux.', forums };
  const target = resolveChannel(guild, ref, 'forum');
  if (!target) return { ok: false, error: `Salon forum « ${ref} » introuvable sur ${guild.name}.`, forums };
  if (typeof target.threads?.create !== 'function') {
    return { ok: false, error: `« ${target.name} » est un ${channelKindOf(target)}, pas un forum.`, forums };
  }
  try {
    const thread = await target.threads.create({
      name: 'Test KyllBot',
      message: 'Test de création de post — ce message est supprimé tout de suite.',
      reason: 'KyllBot Studio',
    });
    const deleted = await thread.delete().then(() => true).catch(() => false);
    return { ok: true, channel: target.name, forums, deleted, threadId: thread.id };
  } catch (error) {
    return { ok: false, error: `Discord a refusé dans #${target.name} : ${error.message}`, forums };
  }
}

export function liveGuildChannels(botId) {
  const runtime = runtimes.get(botId);
  const client = runtime?.client;
  if (!client?.guilds?.cache) return null;
  const guilds = [...client.guilds.cache.values()];
  const context = getBotContext(botId);
  const wanted = String(context?.bot?.discord?.activeGuildId || context?.bot?.discord?.guildId || '');
  const guild = guilds.find((entry) => entry.id === wanted) || guilds[0];
  if (!guild?.channels?.cache) return null;
  const channels = [...guild.channels.cache.values()]
    .filter((channel) => channel?.name)
    .map((channel) => ({
      id: channel.id,
      name: String(channel.name),
      type: channelKindOf(channel),
      category: String(channel.parent?.name || 'Sans catégorie'),
    }));
  return { guildId: guild.id, guildName: guild.name, channels };
}

export function getBotRuntime(botId) {
  const runtime = runtimes.get(botId);
  if (!runtime) {
    return {
      status: 'offline',
      tag: null,
      guilds: [],
      mode: null,
      intents: [],
      lastError: null,
      lastErrorAt: null,
      lastDisconnect: null,
      fatal: false,
      warning: null,
      lastSyncAt: null,
      commandCount: 0,
      lastMetadataSyncAt: null,
      metadata: null,
      startedAt: null,
      logs: [],
    };
  }
  // Liste blanche : un spread laisserait passer client/uptimeTimer (objets
  // circulaires) et casserait la serialisation JSON de /api/me.
  return {
    status: runtime.status,
    tag: runtime.tag ?? null,
    guilds: runtime.guilds || [],
    mode: runtime.mode ?? null,
    intents: runtime.intents || [],
    lastError: runtime.lastError ?? null,
    lastErrorAt: runtime.lastErrorAt ?? null,
    lastDisconnect: runtime.lastDisconnect ?? null,
    fatal: Boolean(runtime.fatal),
    warning: runtime.warning ?? null,
    lastSyncAt: runtime.lastSyncAt ?? null,
    commandCount: runtime.commandCount || 0,
    lastMetadataSyncAt: runtime.lastMetadataSyncAt ?? null,
    metadata: runtime.metadata ?? null,
    startedAt: runtime.startedAt ?? null,
    logs: (runtime.logs || []).slice(0, 12),
  };
}

async function discordRequest(token, pathName, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${DISCORD_API}${pathName}`, {
      method,
      headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    const wrapped = new Error(`Impossible de joindre Discord : ${error.message}`);
    wrapped.code = 'DISCORD_NETWORK';
    throw wrapped;
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!response.ok) {
    const error = new Error(data?.message || `Discord a refusé la requête (${response.status}).`);
    error.status = response.status;
    error.discord = data;
    if (response.status === 401) error.code = 'DISCORD_UNAUTHORIZED';
    if (response.status === 403) error.code = 'DISCORD_FORBIDDEN';
    throw error;
  }
  return data;
}

export async function validateDiscordToken(token) {
  const me = await discordRequest(token, '/users/@me');
  const guilds = await discordRequest(token, '/users/@me/guilds');
  return {
    id: me.id,
    username: me.username,
    globalName: me.global_name || me.username,
    avatar: me.avatar || null,
    guilds: (Array.isArray(guilds) ? guilds : []).map((guild) => ({
      id: guild.id,
      name: guild.name,
      icon: guild.icon || null,
      owner: Boolean(guild.owner),
    })),
  };
}

// Cible spéciale : le post forum du membre, créé au besoin.
export const POST_CHANNEL = '@post';

const CHANNEL_TYPES = {
  0: 'text',
  2: 'voice',
  5: 'text',
  13: 'voice',
  15: 'forum',
  16: 'forum',
};

function roleColor(value) {
  const color = Number(value) || 0;
  return color ? `#${color.toString(16).padStart(6, '0')}` : '#94a3b8';
}

export async function listBotGuilds(botId) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const { bot } = context;
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const token = decryptSecret(bot.tokenEnc);
  const guilds = await discordRequest(token, '/users/@me/guilds');
  const configured = new Set((bot.discord?.servers || []).map((server) => String(server.guildId || server.id)));
  return (Array.isArray(guilds) ? guilds : [])
    .map((guild) => ({
      id: guild.id,
      name: guild.name,
      icon: guild.icon || null,
      owner: Boolean(guild.owner),
      configured: configured.has(String(guild.id)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export async function syncDiscordMetadata(botId, requestedGuildId = '') {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const { bot } = context;
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const token = decryptSecret(bot.tokenEnc);
  const requested = String(requestedGuildId || '').trim();
  const active = String(bot.discord?.activeGuildId || bot.discord?.guildId || '').trim();
  let guildId = /^\d{17,20}$/.test(requested) ? requested : '';
  if (!guildId && /^\d{17,20}$/.test(active)) guildId = active;
  if (!guildId) {
    const guilds = await discordRequest(token, '/users/@me/guilds');
    guildId = String(guilds?.[0]?.id || '');
  }
  if (!guildId) throw new Error('Aucun serveur Discord disponible. Ajoute le bot à un serveur.');

  const [guild, rawChannels, rawRoles] = await Promise.all([
    discordRequest(token, `/guilds/${guildId}`),
    discordRequest(token, `/guilds/${guildId}/channels`),
    discordRequest(token, `/guilds/${guildId}/roles`),
  ]);

  const channelList = Array.isArray(rawChannels) ? rawChannels : [];
  const categoryChannels = channelList.filter((channel) => channel.type === 4);
  const categoryById = new Map(categoryChannels.map((channel) => [channel.id, channel.name]));
  const categoryPosition = new Map(categoryChannels.map((channel) => [channel.id, Number(channel.position) || 0]));
  const channels = channelList
    .filter((channel) => CHANNEL_TYPES[channel.type])
    .map((channel) => ({
      id: channel.id,
      name: String(channel.name || '').trim(),
      type: CHANNEL_TYPES[channel.type],
      category: categoryById.get(channel.parent_id) || 'Sans catégorie',
      position: Number(channel.position) || 0,
      categoryPosition: categoryPosition.get(channel.parent_id) ?? 9999,
    }))
    .filter((channel) => channel.name)
    .sort((a, b) => a.categoryPosition - b.categoryPosition || a.position - b.position)
    .map(({ position, categoryPosition: _categoryPosition, ...channel }) => channel);
  if (!channels.length) throw new Error('Aucun salon accessible sur ce serveur. Vérifie les permissions du bot.');

  const categories = categoryChannels
    .sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0))
    .map((channel) => String(channel.name || '').trim())
    .filter(Boolean);
  if (channels.some((channel) => channel.category === 'Sans catégorie')) categories.push('Sans catégorie');

  const roles = (Array.isArray(rawRoles) ? rawRoles : [])
    .filter((role) => role.id !== guildId && !role.managed && role.name)
    .sort((a, b) => (Number(b.position) || 0) - (Number(a.position) || 0))
    .map((role) => ({ id: role.id, name: role.name, color: roleColor(role.color) }));

  const current = activeDiscordServer(bot.discord) || {};
  bot.discord = upsertDiscordServer(
    bot.discord,
    {
      ...current,
      id: guildId,
      name: guild?.name || current.name || `Serveur ${bot.name}`,
      guildId,
      guildName: guild?.name || current.guildName || '',
      channels,
      categories,
      roles,
      syncedAt: new Date().toISOString(),
    },
    bot,
  );
  persist();

  const runtime = ensureRuntime(botId);
  runtime.lastMetadataSyncAt = bot.discord.syncedAt;
  runtime.metadata = { channels: channels.length, categories: categories.length, roles: roles.length, servers: bot.discord.servers?.length || 1 };
  runtime.lastError = null;
  return {
    ok: true,
    guildId,
    guildName: bot.discord.guildName,
    channels: channels.length,
    categories: categories.length,
    roles: roles.length,
    servers: bot.discord.servers?.length || 1,
    syncedAt: bot.discord.syncedAt,
  };
}


const BUILDER_PERMISSIONS = new Set([
  'administrator',
  'manageChannels',
  'manageRoles',
  'manageMessages',
  'manageThreads',
  'kickMembers',
  'banMembers',
  'moderateMembers',
  'manageNicknames',
  'viewAuditLog',
  'mentionEveryone',
  'manageWebhooks',
  'sendMessages',
  'embedLinks',
  'attachFiles',
  'readMessageHistory',
  'addReactions',
  'useExternalEmojis',
  'connect',
  'speak',
  'stream',
  'muteMembers',
  'deafenMembers',
  'moveMembers',
  'createInstantInvite',
  'prioritySpeaker',
]);

const BUILDER_CHANNEL_TYPES = { text: 0, voice: 2, announcement: 5, forum: 15 };

function builderPermissionBits(permissions = []) {
  let bits = 0n;
  for (const name of permissions) {
    if (!BUILDER_PERMISSIONS.has(name)) continue;
    const flag = PermissionsBitField.Flags[name];
    if (typeof flag === 'bigint') bits |= flag;
  }
  return bits.toString();
}

function builderColor(value) {
  const hex = String(value || '').replace('#', '');
  return /^[0-9a-f]{6}$/i.test(hex) ? Number.parseInt(hex, 16) : 0;
}

function builderOverwrites(access, everyoneId, staffRoleIds = []) {
  if (access === 'readonly') {
    const overwrites = [
      { id: everyoneId, type: 0, allow: '0', deny: String(PermissionsBitField.Flags.SendMessages) },
    ];
    for (const roleId of staffRoleIds) {
      overwrites.push({ id: roleId, type: 0, allow: String(PermissionsBitField.Flags.SendMessages), deny: '0' });
    }
    return overwrites;
  }
  if (access === 'staff' && staffRoleIds.length) {
    return [
      { id: everyoneId, type: 0, allow: '0', deny: String(PermissionsBitField.Flags.ViewChannel) },
      ...staffRoleIds.map((roleId) => ({
        id: roleId,
        type: 0,
        allow: String(PermissionsBitField.Flags.ViewChannel),
        deny: '0',
      })),
    ];
  }
  return undefined;
}

function builderFatal(error) {
  return [401, 403, 404].includes(error?.status) || error?.code === 'DISCORD_NETWORK';
}

async function builderCreate(token, pathName, body) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await discordRequest(token, pathName, { method: 'POST', body });
    } catch (error) {
      if (error.status !== 429) throw error;
      const retryAfter = Number(error.discord?.retry_after || 0);
      if (retryAfter > 20) {
        throw Object.assign(
          new Error(`Discord limite la création pour le moment. Réessaie dans ${Math.max(1, Math.ceil(retryAfter / 60))} minute(s).`),
          { status: 429, retryAfter },
        );
      }
      await sleep(Math.max(1000, retryAfter * 1000) + 250);
    }
  }
  throw Object.assign(new Error('Discord a limité la création. Réessaie dans quelques minutes.'), { status: 429 });
}

export async function applyServerPlan(botId, guildId, plan, options = {}) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const { bot } = context;
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const targetGuildId = String(guildId || '').trim();
  if (!/^\d{17,20}$/.test(targetGuildId)) throw new Error('Choisis un serveur Discord valide.');

  const token = decryptSecret(bot.tokenEnc);
  const [guild, rawChannels, rawRoles] = await Promise.all([
    discordRequest(token, `/guilds/${targetGuildId}`),
    discordRequest(token, `/guilds/${targetGuildId}/channels`),
    discordRequest(token, `/guilds/${targetGuildId}/roles`),
  ]);

  const createRoles = options.roles !== false;
  const createCategories = options.categories !== false;
  const createChannels = options.channels !== false;
  const createTextChannels = options.textChannels !== false;
  const createVoiceChannels = options.voiceChannels !== false;
  const applyPermissions = options.permissions !== false;
  const roles = Array.isArray(rawRoles) ? rawRoles : [];
  const channels = Array.isArray(rawChannels) ? rawChannels : [];
  const roleByKey = new Map(roles.map((role) => [normalizePlanName(role.name), role]));
  const categoryByKey = new Map(
    channels.filter((channel) => channel.type === 4).map((channel) => [normalizePlanName(channel.name), channel]),
  );
  const channelKeyFor = (channel) => `${channel.type}:${channel.parent_id || 'root'}:${normalizePlanName(channel.name)}`;
  const channelByKey = new Map(channels.map((channel) => [channelKeyFor(channel), channel]));
  const channelKeys = new Set(channelByKey.keys());
  const result = {
    guildId: targetGuildId,
    guildName: guild.name,
    guildRenamed: null,
    roles: { created: 0, reused: 0, updated: 0 },
    categories: { created: 0, reused: 0 },
    channels: { created: 0, reused: 0, updated: 0, skipped: 0 },
    created: { roles: [], categories: [], channels: [] },
    errors: [],
    stopped: null,
  };
  const errors = result.errors;
  const createdRoles = [];

  if (options.renameGuild !== false && plan.guildName && plan.guildName !== guild.name) {
    try {
      const updated = await discordRequest(token, `/guilds/${targetGuildId}`, {
        method: 'PATCH',
        body: { name: String(plan.guildName).slice(0, 100) },
      });
      result.guildName = updated?.name || plan.guildName;
      result.guildRenamed = { from: guild.name, to: result.guildName };
    } catch (error) {
      errors.push({ type: 'guild', name: 'Nom du serveur', message: error.message });
    }
  }

  if (createRoles) {
    for (const role of plan.roles || []) {
      const key = normalizePlanName(role.name);
      const existing = roleByKey.get(key);
      if (existing) {
        if (applyPermissions && role.permissions?.length) {
          try {
            await discordRequest(token, `/guilds/${targetGuildId}/roles/${existing.id}`, {
              method: 'PATCH',
              body: { permissions: builderPermissionBits(role.permissions) },
            });
            result.roles.updated += 1;
          } catch (error) {
            errors.push({ type: 'role', name: role.name, message: `Permissions non appliquées : ${error.message}` });
          }
        }
        result.roles.reused += 1;
        createdRoles.push({ id: existing.id, name: existing.name, permissions: role.permissions || [] });
        continue;
      }
      try {
        const created = await builderCreate(token, `/guilds/${targetGuildId}/roles`, {
          name: String(role.name || 'Rôle').slice(0, 100),
          color: builderColor(role.color),
          permissions: builderPermissionBits(role.permissions),
          hoist: Boolean(role.hoist),
          mentionable: Boolean(role.mentionable),
        });
        roleByKey.set(key, created);
        createdRoles.push({ id: created.id, name: created.name, permissions: role.permissions || [] });
        result.created.roles.push({ id: created.id, name: created.name });
        result.roles.created += 1;
        await sleep(250);
      } catch (error) {
        errors.push({ type: 'role', name: role.name, message: error.message });
        if (error.status === 429 || builderFatal(error)) {
          result.stopped = error.message;
          break;
        }
      }
    }
  }

  if (!result.stopped && createChannels && createCategories) {
    const staffRoleIds = [
      ...createdRoles,
      ...roles.map((role) => ({ id: role.id, name: role.name, permissions: [] })),
    ]
      .filter((role) => role.id !== targetGuildId)
      .filter(
        (role) =>
          /fondateur|admin|moderateur|staff|professeur|maitre|equipe|responsable|animateur|mentor/.test(normalizePlanName(role.name)) ||
          (role.permissions || []).includes('manageMessages'),
      )
      .map((role) => role.id)
      .filter((id, index, list) => id && list.indexOf(id) === index);

    for (const category of plan.categories || []) {
      if (result.stopped) break;
      const categoryKey = normalizePlanName(category.name);
      let categoryId = categoryByKey.get(categoryKey)?.id || '';
      if (!categoryId) {
        try {
          const created = await builderCreate(token, `/guilds/${targetGuildId}/channels`, {
            name: String(category.name || 'Catégorie').slice(0, 100),
            type: 4,
          });
          categoryByKey.set(categoryKey, created);
          categoryId = created.id;
          result.created.categories.push({ id: created.id, name: created.name });
          result.categories.created += 1;
          await sleep(300);
        } catch (error) {
          errors.push({ type: 'category', name: category.name, message: error.message });
          if (error.status === 429 || builderFatal(error)) result.stopped = error.message;
          continue;
        }
      } else {
        result.categories.reused += 1;
      }

      for (const channel of category.channels || []) {
        if (result.stopped) break;
        const type = BUILDER_CHANNEL_TYPES[channel.type] ?? 0;
        if ((type === 2 && !createVoiceChannels) || (type !== 2 && !createTextChannels)) {
          result.channels.skipped += 1;
          continue;
        }
        const channelName = String(channel.name || '').replace(/^#+/, '').trim().slice(0, 100);
        if (!channelName) {
          result.channels.skipped += 1;
          continue;
        }
        const channelKey = `${type}:${categoryId}:${normalizePlanName(channelName)}`;
        const existingChannel = channelByKey.get(channelKey);
        if (existingChannel) {
          if (applyPermissions && channel.access) {
            const overwrites = builderOverwrites(channel.access, targetGuildId, staffRoleIds);
            if (overwrites) {
              try {
                await discordRequest(token, `/channels/${existingChannel.id}`, {
                  method: 'PATCH',
                  body: { permission_overwrites: overwrites },
                });
                result.channels.updated += 1;
              } catch (error) {
                errors.push({ type: 'channel', name: channel.name, message: `Permissions non appliquées : ${error.message}` });
              }
            }
          }
          result.channels.reused += 1;
          continue;
        }
        const payload = {
          name: channelName,
          type,
          parent_id: categoryId,
        };
        if (type !== 2) payload.topic = String(channel.topic || '').slice(0, 1024);
        if (applyPermissions) {
          const overwrites = builderOverwrites(channel.access, targetGuildId, staffRoleIds);
          if (overwrites) payload.permission_overwrites = overwrites;
        }
        try {
          const created = await builderCreate(token, `/guilds/${targetGuildId}/channels`, payload);
          channelKeys.add(channelKey);
          if (created?.id) {
            channelByKey.set(channelKey, created);
            result.created.channels.push({ id: created.id, name: created.name });
            result.channels.created += 1;
          } else result.channels.skipped += 1;
          await sleep(350);
        } catch (error) {
          errors.push({ type: 'channel', name: channel.name, message: error.message });
          if (error.status === 429 || builderFatal(error)) result.stopped = error.message;
        }
      }
    }
  }

  return result;
}

async function builderDelete(token, pathName) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await discordRequest(token, pathName, { method: 'DELETE' });
    } catch (error) {
      if (error.status === 404) return null;
      if (error.status !== 429) throw error;
      const retryAfter = Number(error.discord?.retry_after || 0);
      if (retryAfter > 20) {
        throw Object.assign(
          new Error(`Discord limite la suppression. Réessaie dans ${Math.max(1, Math.ceil(retryAfter / 60))} minute(s).`),
          { status: 429, retryAfter },
        );
      }
      await sleep(Math.max(1000, retryAfter * 1000) + 250);
    }
  }
  throw Object.assign(new Error('Discord a limité la suppression. Réessaie dans quelques minutes.'), { status: 429 });
}

function builderPlanTargets(plan) {
  const categories = new Map();
  for (const category of plan.categories || []) {
    const key = normalizePlanName(category.name);
    if (!key) continue;
    const channels = new Map();
    for (const channel of category.channels || []) {
      const type = BUILDER_CHANNEL_TYPES[channel.type] ?? 0;
      const channelKey = normalizePlanName(channel.name);
      if (channelKey) channels.set(`${type}:${channelKey}`, channel);
    }
    categories.set(key, { name: category.name, channels });
  }
  return categories;
}

export async function deleteServerPlan(botId, guildId, plan, options = {}) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const { bot } = context;
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const targetGuildId = String(guildId || '').trim();
  if (!/^\d{17,20}$/.test(targetGuildId)) throw new Error('Choisis un serveur Discord valide.');

  const token = decryptSecret(bot.tokenEnc);
  const [guild, rawChannels, rawRoles] = await Promise.all([
    discordRequest(token, `/guilds/${targetGuildId}`),
    discordRequest(token, `/guilds/${targetGuildId}/channels`),
    discordRequest(token, `/guilds/${targetGuildId}/roles`),
  ]);
  const confirmation = String(options.confirmation || '').trim();
  if (!confirmation || confirmation.toLowerCase() !== String(guild.name || '').trim().toLowerCase()) {
    throw Object.assign(new Error('Le nom du serveur ne correspond pas. Vérifie l’orthographe et réessaie.'), {
      status: 400,
      code: 'BUILDER_CONFIRMATION',
    });
  }
  if (typeof options.beforeDelete === 'function') {
    await options.beforeDelete({ bot, guild, guildId: targetGuildId });
  }

  const channels = Array.isArray(rawChannels) ? rawChannels : [];
  const roles = Array.isArray(rawRoles) ? rawRoles : [];
  const history = bot.builderHistory?.[targetGuildId] || null;
  const historyChannels = new Set((history?.created?.channels || []).map((entry) => String(entry.id || '')).filter(Boolean));
  const historyCategories = new Set((history?.created?.categories || []).map((entry) => String(entry.id || '')).filter(Boolean));
  const historyRoles = new Set((history?.created?.roles || []).map((entry) => String(entry.id || '')).filter(Boolean));
  const planCategories = builderPlanTargets(plan);

  const targetChannels = [];
  const targetCategories = [];
  if (history) {
    for (const channel of channels) {
      if (historyChannels.has(String(channel.id))) targetChannels.push(channel);
      else if (historyCategories.has(String(channel.id))) targetCategories.push(channel);
    }
  } else {
    for (const channel of channels) {
      const channelName = normalizePlanName(channel.name);
      if (channel.type === 4) {
        if (planCategories.has(channelName)) targetCategories.push(channel);
        continue;
      }
      const category = planCategories.get(normalizePlanName(channel.parent_id ? channels.find((entry) => entry.id === channel.parent_id)?.name : ''));
      if (!category) continue;
      const type = Number(channel.type);
      if (category.channels.has(`${type}:${channelName}`)) targetChannels.push(channel);
    }
  }

  const planRoles = new Set((plan.roles || []).map((role) => normalizePlanName(role.name)).filter(Boolean));
  const targetRoles = roles.filter((role) => {
    if (String(role.id) === targetGuildId || role.managed) return false;
    if (history) return historyRoles.has(String(role.id));
    const key = normalizePlanName(role.name);
    return key && key !== 'bot' && key !== 'bots' && planRoles.has(key);
  });

  const targetChannelIds = new Set(targetChannels.map((channel) => String(channel.id)));
  const safeCategories = targetCategories.filter((category) => {
    const children = channels.filter((channel) => String(channel.parent_id || '') === String(category.id) && channel.type !== 4);
    return children.every((channel) => targetChannelIds.has(String(channel.id)));
  });
  const skippedCategories = targetCategories.length - safeCategories.length;

  const result = {
    guildId: targetGuildId,
    guildName: guild.name,
    usedHistory: Boolean(history),
    channels: { deleted: 0, skipped: 0 },
    categories: { deleted: 0, skipped: skippedCategories },
    roles: { deleted: 0, skipped: 0 },
    errors: [],
    stopped: null,
  };

  for (const channel of targetChannels) {
    if (result.stopped) break;
    try {
      await builderDelete(token, `/channels/${channel.id}`);
      result.channels.deleted += 1;
      await sleep(250);
    } catch (error) {
      result.errors.push({ type: 'salon', name: channel.name, message: error.message });
      result.channels.skipped += 1;
      if (error.status === 429 || builderFatal(error)) result.stopped = error.message;
    }
  }

  for (const category of safeCategories) {
    if (result.stopped) break;
    try {
      await builderDelete(token, `/channels/${category.id}`);
      result.categories.deleted += 1;
      await sleep(250);
    } catch (error) {
      result.errors.push({ type: 'catégorie', name: category.name, message: error.message });
      result.categories.skipped += 1;
      if (error.status === 429 || builderFatal(error)) result.stopped = error.message;
    }
  }

  for (const role of targetRoles) {
    if (result.stopped) break;
    try {
      await builderDelete(token, `/guilds/${targetGuildId}/roles/${role.id}`);
      result.roles.deleted += 1;
      await sleep(250);
    } catch (error) {
      result.errors.push({ type: 'rôle', name: role.name, message: error.message });
      result.roles.skipped += 1;
      if (error.status === 429 || builderFatal(error)) result.stopped = error.message;
    }
  }

  return result;
}

function safeIntents() {
  return [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMessageReactions,
  ];
}

function fullIntents() {
  return [...safeIntents(), GatewayIntentBits.GuildMembers, GatewayIntentBits.MessageContent];
}

function intentNames(mode) {
  return mode === 'full'
    ? ['Guilds', 'GuildMessages', 'DirectMessages', 'GuildMessageReactions', 'GuildMembers', 'MessageContent']
    : ['Guilds', 'GuildMessages', 'DirectMessages', 'GuildMessageReactions'];
}

function isDisallowedIntents(error) {
  return /disallowed intents|4014/i.test(String(error?.message || ''));
}

// « #Catégorie/salon » → « salon » (un nom de salon Discord ne contient jamais « / »).
function channelRefName(ref) {
  const raw = String(ref || '').trim().replace(/^#/, '');
  const slash = raw.indexOf('/');
  return (slash > 0 ? raw.slice(slash + 1) : raw).trim();
}

// Un forum n'a pas `send` : on doit le reconnaître par son type, pas par ses méthodes.
export function channelKindOf(channel) {
  const type = channel?.type;
  if (typeof type === 'number' || /^\d+$/.test(String(type))) return CHANNEL_TYPES[Number(type)] || 'text';
  return String(type || 'text');
}

// Accepte « #salon » et « #Catégorie/salon » (deux salons peuvent avoir le même nom).
export function resolveChannel(guild, ref, kind = '') {
  if (!guild) return null;
  const raw = String(ref || '')
    .trim()
    .replace(/^#/, '')
    .replace(/^<#(\d{17,20})>$/, '$1');
  if (!raw) return null;
  if (/^\d{17,20}$/.test(raw)) {
    const byId = guild.channels.cache.get(raw) || null;
    if (byId && kind && channelKindOf(byId) !== kind) return null;
    return byId;
  }

  const byName = (needle, categoryNeedle = '') => {
    const lower = needle.toLowerCase();
    const normalized = normalizePlanName(needle);
    const categoryKey = normalizePlanName(categoryNeedle);
    const pool = [...guild.channels.cache.values()].filter((channel) => {
      if (!categoryKey) return true;
      const parent = channel.parent || guild.channels.cache.get(channel.parentId);
      const parentName = String(parent?.name || '');
      return parentName && (normalizePlanName(parentName) === categoryKey || parentName.toLowerCase() === categoryNeedle.toLowerCase());
    });
    const exact = pool.filter((channel) => channel.name?.toLowerCase() === lower);
    const loose = exact.length
      ? exact
      : pool.filter((channel) => normalized && normalizePlanName(channel.name) === normalized);
    if (!loose.length) return null;
    if (kind) {
      const typed = loose.find((channel) => channelKindOf(channel) === kind);
      if (typed) return typed;
    }
    return loose.find((channel) => typeof channel.send === 'function') || loose[0];
  };

  const slash = raw.indexOf('/');
  if (slash > 0) {
    const categoryRef = raw.slice(0, slash).trim();
    const nameRef = raw.slice(slash + 1).trim();
    if (nameRef) return byName(nameRef, categoryRef) || byName(nameRef);
  }
  return byName(raw);
}

function resolveForumPost(guild, ref, channelRef, currentChannel, lastChannel) {
  const threadTypes = new Set([ChannelType.PublicThread, ChannelType.PrivateThread]);
  const isThread = (entry) => entry && threadTypes.has(entry.type);
  const raw = String(ref || '').trim().replace(/^#/, '');
  if (raw) {
    const id = raw.replace(/\D/g, '');
    const byId = id ? guild?.channels?.cache?.get(id) : null;
    if (isThread(byId)) return byId;
    const parent = resolveChannel(guild, channelRef);
    const candidates = [...(guild?.channels?.cache?.values() || [])].filter(isThread);
    const lower = raw.toLowerCase();
    return (
      candidates.find((entry) => entry.name?.toLowerCase() === lower && (!parent || entry.parentId === parent.id)) ||
      candidates.find((entry) => entry.name?.toLowerCase().includes(lower) && (!parent || entry.parentId === parent.id)) ||
      null
    );
  }
  if (isThread(currentChannel)) return currentChannel;
  if (isThread(lastChannel)) return lastChannel;
  return null;
}

function stopMusicSession(guildId) {
  const session = musicSessions.get(guildId);
  if (!session) return false;
  session.stopped = true;
  try { session.player.stop(true); } catch {}
  try { session.connection.destroy(); } catch {}
  musicSessions.delete(guildId);
  return true;
}

function resolveCategory(guild, ref) {
  if (!guild) return null;
  const raw = String(ref || '').trim().replace(/^#/, '');
  if (!raw) return null;
  if (/^\d{17,20}$/.test(raw)) {
    const channel = guild.channels.cache.get(raw);
    return channel?.type === ChannelType.GuildCategory ? channel : null;
  }
  const lower = raw.toLowerCase();
  return guild.channels.cache.find((channel) => channel.type === ChannelType.GuildCategory && channel.name?.toLowerCase() === lower) || null;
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

function resolveRole(guild, ref) {
  if (!guild) return null;
  const raw = String(ref || '').trim().replace(/^@/, '');
  if (!raw || raw.toLowerCase() === 'everyone') return null;
  const mention = raw.match(/^<@&(\d{17,20})>$/);
  if (mention) return guild.roles.cache.get(mention[1]) || null;
  if (/^\d{17,20}$/.test(raw)) return guild.roles.cache.get(raw) || null;
  const lower = raw.toLowerCase();
  const exact = guild.roles.cache.find((role) => role.name?.toLowerCase() === lower && !role.managed);
  if (exact) return exact;
  const normalized = normalizeRoleName(raw);
  if (!normalized) return null;
  return guild.roles.cache.find(
    (role) => !role.managed && normalizeRoleName(role.name) === normalized,
  ) || null;
}

function resolveRoleList(guild, refs) {
  const list = Array.isArray(refs) ? refs : String(refs || '').split(',');
  const roles = new Map();
  for (const ref of list) {
    const role = resolveRole(guild, ref);
    if (role) roles.set(role.id, role);
  }
  return [...roles.values()];
}

function memberHasAnyRole(member, refs) {
  const list = Array.isArray(refs) ? refs : String(refs || '').split(',');
  const wanted = new Set();
  const wantedNormalized = new Set();
  for (const entry of list) {
    const raw = String(entry || '').trim().replace(/^@/, '');
    if (!raw || raw.toLowerCase() === 'everyone') continue;
    const mention = raw.match(/^<@&(\d{17,20})>$/);
    if (mention) wanted.add(mention[1]);
    wanted.add(raw);
    wanted.add(raw.toLowerCase());
    const normalized = normalizeRoleName(raw);
    if (normalized) wantedNormalized.add(normalized);
  }
  if (!wanted.size) return false;
  for (const role of member?.roles?.cache?.values?.() || []) {
    const name = String(role.name || '');
    if (wanted.has(role.id) || wanted.has(name) || wanted.has(name.toLowerCase())) return true;
    const normalized = normalizeRoleName(name);
    if (normalized && wantedNormalized.has(normalized)) return true;
  }
  return false;
}

function ticketOwnerId(topic) {
  return String(topic || '').match(/(?:\(|· )(\d{17,20})/)?.[1] || '';
}

async function sendTicketTranscript({ guild, bot, channel, meta = {}, closedBy = '' }) {
  const logChannel = resolveChannel(guild, ticketLogChannel(bot, meta));
  if (!logChannel?.send) return;
  const messages = await channel.messages?.fetch?.({ limit: 100 }).catch(() => null);
  if (!messages) return;
  const lines = [...messages.values()]
    .reverse()
    .map((message) => `${message.author?.tag || message.author?.username || 'Inconnu'} : ${message.content || '[embed ou pièce jointe]'}`)
    .join('\n');
  const body = `📄 Transcript · #${channel.name}\nFermé par ${closedBy || 'inconnu'}\n\n${lines}`;
  for (let index = 0; index < body.length; index += 1900) {
    await logChannel.send({ content: body.slice(index, index + 1900) }).catch(() => {});
  }
}

function ticketLogChannel(bot, meta = {}) {
  return meta.logChannel || bot?.discord?.logChannel || 'logs';
}

async function createTicketChannel({ bot, guild, member, user, config = {}, source = 'flux' }) {
  if (!guild) return { ok: false, error: 'Ticket uniquement disponible dans un serveur.' };
  const owner = user || member?.user;
  if (!owner?.id) return { ok: false, error: 'Membre introuvable pour ouvrir le ticket.' };

  const limit = Math.min(10, Math.max(1, Number(config.maxOpen) || 1));
  const openTickets = guild.channels.cache.filter(
    (entry) => entry.type === ChannelType.GuildText && ticketOwnerId(entry.topic) === owner.id,
  );
  if (openTickets.size >= limit) {
    const existing = openTickets.first();
    return {
      ok: false,
      channel: existing,
      error: limit === 1
        ? `Tu as déjà un ticket ouvert : <#${existing.id}>.`
        : `Tu as déjà ${openTickets.size} ticket(s) ouvert(s), la limite est de ${limit}.`,
    };
  }

  const parent = resolveCategory(guild, config.category);
  const staffRoles = resolveRoleList(guild, Array.isArray(config.staffRoles) ? config.staffRoles : config.staffRole);
  const deniedRoles = resolveRoleList(guild, config.deniedRoles);
  const deniedIds = new Set(deniedRoles.map((role) => role.id));
  if (member && deniedIds.size && memberHasAnyRole(member, [...deniedIds])) {
    return { ok: false, error: 'Tu n’es pas autorisé à ouvrir un ticket.' };
  }
  const activeStaffRoles = staffRoles.filter((role) => !deniedIds.has(role.id));
  const prefix = String(config.namePrefix || 'ticket')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 20) || 'ticket';
  const safeName = String(owner.username || 'membre')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40);
  const reason = String(config.reason || 'Demande de support').slice(0, 300);
  const ownerLabel = owner.tag || owner.username || 'membre';
  const topicBase = String(config.topicTemplate || 'Ticket de {user} — {reason}')
    .replace(/\{user\}/g, ownerLabel)
    .replace(/\{reason\}/g, reason)
    .replace(/\{id\}/g, `(${owner.id})`)
    .slice(0, 1000);
  const topic = topicBase.includes(owner.id) ? topicBase : `${topicBase} (${owner.id})`;

  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
    {
      id: owner.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles,
      ],
    },
    {
      id: ensureRuntime(bot.id).client?.user?.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.ManageChannels,
      ],
    },
  ];
  for (const staffRole of activeStaffRoles) {
    overwrites.push({
      id: staffRole.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles,
        PermissionsBitField.Flags.ManageMessages,
        PermissionsBitField.Flags.ManageChannels,
      ],
    });
  }

  const ticketChannel = await guild.channels.create({
    name: `${prefix}-${safeName || 'membre'}`.slice(0, 100),
    type: ChannelType.GuildText,
    parent: parent?.id || undefined,
    topic: topic.slice(0, 1024),
    permissionOverwrites: overwrites.filter((entry) => entry.id),
  });

  ticketMeta.set(ticketChannel.id, {
    ownerId: owner.id,
    staffRole: config.staffRole || activeStaffRoles[0]?.id || '',
    staffRoles: activeStaffRoles.map((role) => role.id).join(','),
    deniedRoles: [...deniedIds].join(','),
    logChannel: config.logChannel || '',
    closeMode: config.closeMode || 'delete',
    closeDelay: Number(config.closeDelay) || 3,
    archiveCategory: config.archiveCategory || '',
    transcript: Boolean(config.transcript),
    automationId: config.automationId || '',
    source,
  });

  const welcome = String(
    config.welcomeMessage || 'Ton ticket est ouvert. Décris ton problème, un membre du staff arrive.',
  ).slice(0, 1000);
  const rows = [];
  const customButtons = Array.isArray(config.buttons) ? config.buttons.slice(0, 5) : [];
  if (customButtons.length && config.flowId && config.blockId) {
    const customRow = new ActionRowBuilder();
    customButtons.forEach((entry, index) => {
      const button = new ButtonBuilder().setLabel(String(entry.label || `Bouton ${index + 1}`).slice(0, 80));
      if (entry.emoji) button.setEmoji(entry.emoji);
      if (entry.disabled) button.setDisabled(true);
      if (entry.url) {
        button.setStyle(ButtonStyle.Link).setURL(entry.url);
      } else {
        const style =
          entry.style === 'success'
            ? ButtonStyle.Success
            : entry.style === 'danger'
              ? ButtonStyle.Danger
              : entry.style === 'secondary'
                ? ButtonStyle.Secondary
                : ButtonStyle.Primary;
        button.setStyle(style).setCustomId(`kf:${config.flowId}:${config.blockId}:${index}`.slice(0, 100));
      }
      customRow.addComponents(button);
    });
    rows.push(customRow);
  }
  const actionButtons = [];
  if (config.claimButton !== false) {
    actionButtons.push(
      new ButtonBuilder()
        .setCustomId(`kfticket:claim:${ticketChannel.id}`)
        .setLabel('Réclamer')
        .setEmoji('🙋')
        .setStyle(ButtonStyle.Primary),
    );
  }
  if (config.closeButton !== false) {
    actionButtons.push(
      new ButtonBuilder()
        .setCustomId(`kfticket:close:${ticketChannel.id}`)
        .setLabel('Fermer')
        .setEmoji('🔒')
        .setStyle(ButtonStyle.Danger),
    );
  }
  if (actionButtons.length) rows.push(new ActionRowBuilder().addComponents(...actionButtons));
  const mentionRoles = config.pingStaff !== false ? activeStaffRoles : [];
  const staffMention = mentionRoles.length ? `${mentionRoles.map((role) => `<@&${role.id}>`).join(' ')} ` : '';
  await ticketChannel.send({
    content: `${owner ? `<@${owner.id}>` : ''} ${staffMention}${welcome}\nRaison : **${reason}**`,
    components: rows,
    allowedMentions: { users: [owner.id], roles: mentionRoles.map((role) => role.id) },
  }).catch(() => {});

  await sendLog(
    guild,
    bot,
    `🎫 Ticket ouvert par ${owner.tag || owner.username || owner.id} · <#${ticketChannel.id}> · ${reason}`,
    config.logChannel || '',
  );
  return { ok: true, channel: ticketChannel };
}

async function sendTicketPanel(bot, guild, automation) {
  if (!guild || !automation) return false;
  const config = automation.config || {};
  const channel = resolveChannel(guild, config.channel);
  if (!channel?.send) return false;
  const embed = new EmbedBuilder()
    .setTitle(String(config.panelTitle || '🎫 Support').slice(0, 256))
    .setDescription(String(config.panelMessage || 'Besoin d’aide ? Ouvre un ticket privé avec le staff.').slice(0, 4096))
    .setColor(0x7c5cff)
    .setFooter({ text: 'KyllBot Studio' });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`kfticket:open:${automation.id}`.slice(0, 100))
      .setLabel(String(config.buttonLabel || 'Ouvrir un ticket').slice(0, 80))
      .setEmoji('🎫')
      .setStyle(ButtonStyle.Primary),
  );
  const sent = await channel.send({ embeds: [embed], components: [row] }).catch(() => null);
  return Boolean(sent);
}

async function handleTicketButton(bot, interaction, guild, member) {
  const [, action, targetId] = String(interaction.customId || '').split(':');
  if (!guild) {
    await interaction.reply({ content: 'Les tickets ne sont disponibles que dans un serveur.', ephemeral: true }).catch(() => {});
    return;
  }

  if (action === 'open') {
    const automation = (bot.automations || []).find(
      (entry) => entry.id === targetId && entry.enabled && entry.type === 'ticketPanel',
    );
    if (!automation) {
      await interaction.reply({ content: 'Ce panneau de tickets n’est plus actif.', ephemeral: true }).catch(() => {});
      return;
    }
    const result = await createTicketChannel({
      bot,
      guild,
      member,
      user: interaction.user,
      config: { ...(automation.config || {}), automationId: automation.id },
      source: 'panneau',
    }).catch((error) => ({ ok: false, error: `Impossible de créer le ticket : ${error.message}` }));
    await interaction.reply({
      content: result.ok ? `Ton ticket est ouvert : <#${result.channel.id}>` : result.error,
      ephemeral: true,
    }).catch(() => {});
    return;
  }

  const channel = guild.channels.cache.get(targetId);
  if (!channel) {
    await interaction.reply({ content: 'Ce ticket n’existe plus.', ephemeral: true }).catch(() => {});
    return;
  }
  const meta = ticketMeta.get(channel.id) || {};
  const ownerId = meta.ownerId || ticketOwnerId(channel.topic);
  const denied = memberHasAnyRole(member, String(meta.deniedRoles || '').split(','));
  if (denied) {
    await interaction.reply({ content: 'Tu n’es pas autorisé à gérer ce ticket.', ephemeral: true }).catch(() => {});
    return;
  }
  const isStaff =
    Boolean(member?.permissions?.has?.(PermissionsBitField.Flags.ManageChannels)) ||
    memberHasAnyRole(member, String(meta.staffRoles || meta.staffRole || '').split(',')) ||
    Boolean(member && channel.permissionsFor?.(member)?.has?.(PermissionsBitField.Flags.ManageChannels));

  if (action === 'claim') {
    if (!isStaff) {
      await interaction.reply({ content: 'Seul le staff peut réclamer ce ticket.', ephemeral: true }).catch(() => {});
      return;
    }
    if (channel.setTopic) {
      await channel
        .setTopic(`${channel.topic || ''} · Réclamé par ${interaction.user.tag || interaction.user.username}`.slice(0, 1024))
        .catch(() => {});
    }
    await channel.send({ content: `✅ Ticket réclamé par <@${interaction.user.id}>.` }).catch(() => {});
    await interaction.reply({ content: 'Ticket réclamé.', ephemeral: true }).catch(() => {});
    return;
  }

  if (action === 'close') {
    if (!isStaff && ownerId !== interaction.user.id) {
      await interaction.reply({ content: 'Seul le staff ou l’auteur du ticket peut le fermer.', ephemeral: true }).catch(() => {});
      return;
    }
    const closeMode = ['delete', 'archive', 'keep'].includes(meta.closeMode) ? meta.closeMode : 'delete';
    const closeDelay = Math.max(0, Math.min(300, Number(meta.closeDelay) || 0));
    const closedBy = interaction.user.tag || interaction.user.username;
    await interaction.reply({
      content: closeMode === 'delete' ? `Ticket fermé. Suppression dans ${closeDelay} seconde(s)…` : 'Ticket fermé.',
      ephemeral: true,
    }).catch(() => {});
    await channel.send({ content: `🔒 Ticket fermé par <@${interaction.user.id}>.` }).catch(() => {});
    if (meta.transcript) await sendTicketTranscript({ guild, bot, channel, meta, closedBy });
    await sendLog(
      guild,
      bot,
      `🔒 Ticket fermé par ${closedBy} · #${channel.name} · mode ${closeMode}`,
      ticketLogChannel(bot, meta),
    );
    ticketMeta.delete(channel.id);
    if (closeMode === 'delete') {
      const closing = channel;
      const timer = setTimeout(() => {
        if (closing?.delete) closing.delete('Ticket fermé — KyllBot Studio').catch(() => {});
      }, closeDelay * 1000);
      timer.unref?.();
      return;
    }
    await channel.setTopic(`Ticket fermé par ${closedBy} · ${channel.name}`.slice(0, 1024)).catch(() => {});
    if (closeMode === 'archive') {
      const archive = resolveCategory(guild, meta.archiveCategory);
      if (archive) await channel.setParent(archive.id, { lockPermissions: false }).catch(() => {});
      await channel.setName(`closed-${channel.name}`.slice(0, 100)).catch(() => {});
    }
  }
}

async function resolveMember(guild, ref) {
  if (!guild) return null;
  const raw = String(ref || '').trim();
  const id = raw.match(/\d{17,20}/)?.[0];
  if (id) return guild.members.cache.get(id) || (await guild.members.fetch(id).catch(() => null));
  const needle = raw.replace(/^@/, '').trim().toLowerCase();
  if (!needle) return null;
  return (
    guild.members.cache.find(
      (entry) =>
        entry.user?.username?.toLowerCase() === needle ||
        entry.user?.tag?.toLowerCase() === needle ||
        entry.displayName?.toLowerCase() === needle,
    ) || null
  );
}

function toEmbed(input = {}) {
  const embed = new EmbedBuilder();
  if (input.title) embed.setTitle(String(input.title).slice(0, 256));
  if (input.url) embed.setURL(String(input.url).slice(0, 2048));
  if (input.description) embed.setDescription(String(input.description).slice(0, 4096));
  if (/^#[0-9a-f]{6}$/i.test(String(input.color || ''))) embed.setColor(Number.parseInt(input.color.slice(1), 16));
  if (input.footer) embed.setFooter({ text: String(input.footer).slice(0, 2048) });
  if (input.author) embed.setAuthor({ name: String(input.author).slice(0, 256), iconURL: input.authorIcon || undefined });
  if (input.image) embed.setImage(input.image);
  if (input.thumbnail) embed.setThumbnail(input.thumbnail);
  if (input.timestamp) embed.setTimestamp(new Date());
  const fields = (input.fields || []).filter((field) => field.name && field.value).slice(0, 25);
  if (fields.length) {
    embed.addFields(
      fields.map((field) => ({
        name: String(field.name).slice(0, 256),
        value: String(field.value).slice(0, 1024),
        inline: Boolean(field.inline),
      })),
    );
  }
  return embed;
}

function serviceOnlineEmbed({ state, title, emptyText, interval, maxEntries }) {
  const now = Date.now();
  const entries = Object.values(state?.members || {})
    .filter((entry) => entry && entry.startedAt)
    .map((entry) => ({
      id: String(entry.id || ''),
      name: String(entry.name || entry.id || 'Membre').replace(/@/g, '@\u200b'),
      liveMs: Math.max(0, now - Number(entry.startedAt || now)),
    }))
    .sort((a, b) => b.liveMs - a.liveMs || a.name.localeCompare(b.name, 'fr'));
  const max = Math.max(1, Math.min(50, Number(maxEntries) || 25));
  const lines = entries.slice(0, max).map((entry, index) => `**${index + 1}.** ${entry.name} — ${formatDuration(entry.liveMs)}`);
  if (entries.length > max) lines.push(`… et ${entries.length - max} autre(s)`);
  const secondes = Number(interval) === 30 ? 30 : 60;
  return new EmbedBuilder()
    .setTitle(String(title || '🟢 Chrono en ligne').slice(0, 256))
    .setDescription((lines.length ? lines.join('\n') : String(emptyText || 'Personne n’est en service pour le moment.')).slice(0, 4096))
    .setColor(0x2b2d31)
    .setFooter({ text: `Actualisé toutes les ${secondes} s` });
}

function startServicePanel({ bot, guildId, channel, message, config, key }) {
  const panel = { message, channel, config, key, timer: null, refresh: null };
  panel.refresh = async () => {
    try {
      const state = ensureServiceState(bot, guildId);
      await message.edit({ embeds: [serviceOnlineEmbed({ state, ...config })] });
    } catch {
      if (panel.timer) clearInterval(panel.timer);
      panel.timer = null;
      servicePanels.delete(key);
    }
  };
  const previous = servicePanels.get(key);
  if (previous?.timer) clearInterval(previous.timer);
  const seconds = Number(config.interval) === 30 ? 30 : 60;
  panel.timer = setInterval(() => { panel.refresh().catch(() => {}); }, seconds * 1000);
  panel.timer.unref?.();
  servicePanels.set(key, panel);
  return panel;
}

function rememberServicePanel(bot, meta) {
  if (!Array.isArray(bot.servicePanels)) bot.servicePanels = [];
  const index = bot.servicePanels.findIndex((entry) => entry?.key === meta.key);
  if (index >= 0) bot.servicePanels[index] = meta;
  else bot.servicePanels.push(meta);
  if (bot.servicePanels.length > 50) bot.servicePanels.splice(0, bot.servicePanels.length - 50);
  persist();
}

function refreshServicePanels(bot, guildId) {
  const prefix = `${bot.id}:${String(guildId || 'dm')}:`;
  for (const [key, panel] of servicePanels) {
    if (!key.startsWith(prefix)) continue;
    panel.refresh?.().catch(() => {});
  }
}

async function restoreServicePanels(botId, client) {
  const context = getBotContext(botId);
  const bot = context?.bot;
  if (!bot || !Array.isArray(bot.servicePanels) || !bot.servicePanels.length) return;
  const kept = [];
  for (const meta of bot.servicePanels) {
    if (!meta?.key || !meta.channelId || !meta.messageId) continue;
    const guild = client.guilds?.cache?.get(String(meta.guildId || ''));
    const channel =
      guild?.channels?.cache?.get(String(meta.channelId)) ||
      client.channels?.cache?.get(String(meta.channelId));
    if (!channel?.messages?.fetch) continue;
    try {
      const message = await channel.messages.fetch(String(meta.messageId));
      const panel = startServicePanel({ bot, guildId: meta.guildId, channel, message, config: meta, key: meta.key });
      panel.refresh().catch(() => {});
      kept.push(meta);
    } catch {
      // Le message a été supprimé ou le salon n’est plus accessible.
    }
  }
  bot.servicePanels = kept;
  persist();
}

function renderTemplate(text, { guild, member, interaction, client }) {
  const user = member?.user || interaction?.user;
  const display = member?.displayName || user?.globalName || user?.username || 'membre';
  return String(text || '')
    .replace(/\{user\}/g, user ? `<@${user.id}>` : display)
    .replace(/\{user\.name\}/g, display)
    .replace(/\{member\}/g, display)
    .replace(/\{server\}/g, guild?.name || 'Discord')
    .replace(/\{server\.name\}/g, guild?.name || 'Discord')
    .replace(/\{channel\}/g, interaction?.channel?.name ? `#${interaction.channel.name}` : '')
    .replace(/\{latency\}/g, String(client?.ws?.ping ?? 0))
    .replace(/\{level\}/g, '1')
    .replace(/\{xp\}/g, '0')
    .replace(/\{avatar\}|\{user\.avatar\}|\{user\.photo\}/g, user?.displayAvatarURL?.({ size: 256 }) || '');
}

// Carte d'accueil avec la photo du membre (option « avatar » des automatisations).
const CARD_MODES = new Set(['thumb', 'image']);

function memberCard(text, member, mode) {
  const embed = {
    description: String(text || '').slice(0, 4000) || 'Bienvenue !',
    color: 0x7c5cff,
  };
  const url = member?.displayAvatarURL?.({ size: 256 }) || '';
  if (url) embed[mode === 'thumb' ? 'thumbnail' : 'image'] = { url };
  return embed;
}

function commandResponseText(command) {
  const variants = Array.isArray(command.variants) ? command.variants.filter((variant) => variant?.text) : [];
  if (!command.variantMode || !variants.length) return command.response;
  const total = variants.reduce((sum, variant) => sum + Math.max(1, Number(variant.weight) || 1), 0);
  let roll = Math.random() * total;
  for (const variant of variants) {
    roll -= Math.max(1, Number(variant.weight) || 1);
    if (roll <= 0) return variant.text;
  }
  return variants[variants.length - 1].text;
}

function commandPayload(command, context) {
  const content = renderTemplate(commandResponseText(command), context);
  const embed = command.embed || {};
  const hasEmbed = Boolean(embed.title || embed.description || embed.footer);
  const payload = {};
  if (content) payload.content = content;
  if (hasEmbed) payload.embeds = [toEmbed(embed)];
  if (!payload.content && !payload.embeds) payload.content = 'Commande exécutée.';
  return payload;
}

function cooldownRemaining(botId, userId, name, seconds) {
  const key = `${botId}:${userId}:${name}`;
  const now = Date.now();
  const until = cooldowns.get(key) || 0;
  if (until > now) return Math.ceil((until - now) / 1000);
  cooldowns.set(key, now + Math.max(0, Number(seconds) || 0) * 1000);
  if (cooldowns.size > 5000) {
    for (const [entry, value] of cooldowns) if (value < now) cooldowns.delete(entry);
  }
  return 0;
}

function bumpCommand(ws, bot, command, source, user) {
  command.uses = (command.uses || 0) + 1;
  command.lastUsedAt = new Date().toISOString();
  recordEvent(ws, 'command.run', { botId: bot.id, commandId: command.id, source, userId: user?.id || null });
  persist();
}

function bumpFlow(ws, bot, flow, source, user) {
  flow.runs = (flow.runs || 0) + 1;
  flow.lastRunAt = new Date().toISOString();
  recordEvent(ws, 'flow.run', { botId: bot.id, flowId: flow.id, source, userId: user?.id || null });
  persist();
}

function setPresence(client, bot) {
  if (!client.user) return;
  const result = client.user.setPresence({
    status: bot.status === 'draft' ? 'idle' : 'online',
    activities: [{ name: bot.description || 'KyllBot Studio', type: ActivityType.Watching }],
  });
  if (result && typeof result.catch === 'function') result.catch(() => {});
}

// Nom court du formulaire (titre), pour que deux formulaires différents
// n'écrivent pas dans la même variable.
function formSlug(title) {
  const slug = String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || 'formulaire';
}

// Clés écrites pour un champ : nom brut, `form.<champ>` (compatibilité) et
// `form.<formulaire>.<champ>` (une variable par formulaire).
async function advanceModalPage({ interaction, flow, block, nextPage, pages, guild = null, onWarn = null }) {
  let failure = '';
  if (typeof interaction?.showModal === 'function') {
    try {
      const { modal } = buildModal(flow, block, nextPage, guild);
      await interaction.showModal(modal);
      return true;
    } catch (error) {
      failure = error.message;
      if (onWarn) onWarn(`Formulaire page ${nextPage + 1} : ${error.message}`);
    }
  }
  // discord.js n'expose pas showModal() sur un envoi de formulaire, mais l'API
  // Discord accepte une réponse de type 9 (MODAL) : on la poste directement.
  if (interaction?.isModalSubmit?.() && interaction?.client?.rest && !interaction.replied && !interaction.deferred) {
    try {
      const { modal } = buildModal(flow, block, nextPage, guild);
      await interaction.client.rest.post(Routes.interactionCallback(interaction.id, interaction.token), {
        body: { type: 9, data: modal.toJSON() },
        auth: false,
      });
      interaction.replied = true;
      return true;
    } catch (error) {
      failure = error.message;
      if (onWarn) onWarn(`Formulaire page ${nextPage + 1} (ouverture auto) : ${error.message}`);
    }
  }
  const button = new ButtonBuilder()
    .setCustomId(`kfmodalnext:${flow.id}:${block.id}:${nextPage}`)
    .setLabel(`Continuer (${nextPage + 1}/${pages})`)
    .setStyle(ButtonStyle.Primary);
  await interaction.reply({
    content: `Formulaire page ${nextPage}/${pages} enregistrée ✅ Clique sur « Continuer » pour la page ${nextPage + 1}/${pages}.${failure ? `\n⚠️ ${failure}` : ''}`,
    components: [new ActionRowBuilder().addComponents(button)],
    ephemeral: true,
  });
  return false;
}

function readValues(interaction, customId) {
  try {
    return interaction.fields.getStringSelectValues(customId) || [];
  } catch {
    return [];
  }
}

function readText(interaction, customId) {
  try {
    return interaction.fields.getTextInputValue(customId) || '';
  } catch {
    return '';
  }
}

function readSelected(interaction, kind, customId) {
  try {
    if (kind === 'role') {
      const selected = interaction.fields.getSelectedRoles(customId);
      return selected ? [...selected.values()] : [];
    }
    const selected = interaction.fields.getSelectedChannels(customId);
    return selected ? [...selected.values()] : [];
  } catch {
    return [];
  }
}

function modalVariableKeys(block, field) {
  return [field.key, `form.${field.key}`, `form.${formSlug(block?.title)}.${field.key}`];
}

function formVarKey(label, index) {
  return String(label || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `champ_${index + 1}`;
}

const MODAL_CHANNEL_TYPES = {
  text: () => ChannelType.GuildText,
  voice: () => ChannelType.GuildVoice,
  forum: () => ChannelType.GuildForum,
  announcement: () => ChannelType.GuildAnnouncement,
  category: () => ChannelType.GuildCategory,
  stage: () => ChannelType.GuildStageVoice,
};

function modalChannelTypes(field) {
  const keys = Array.isArray(field?.options) ? field.options : [];
  const values = keys
    .map((key) => MODAL_CHANNEL_TYPES[String(key).trim().toLowerCase()])
    .filter(Boolean)
    .map((build) => build());
  return values.length
    ? values
    : [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum];
}

function parseModalFields(block) {
  return normalizeModalFields(block?.fields).map((field, index) => ({
    ...field,
    index,
    customId: `field_${index}`,
    key: formVarKey(field.label, index),
  }));
}

const MODAL_PAGE_SIZE = 5;

function modalPage(block, page = 0) {
  const all = parseModalFields(block);
  const pages = Math.max(1, Math.ceil(all.length / MODAL_PAGE_SIZE));
  const current = Math.min(Math.max(0, Number(page) || 0), pages - 1);
  return {
    all,
    fields: all.slice(current * MODAL_PAGE_SIZE, current * MODAL_PAGE_SIZE + MODAL_PAGE_SIZE),
    page: current,
    pages,
  };
}

function buildModal(flow, block, page = 0, guild = null) {
  const { fields, page: current, pages } = modalPage(block, page);
  // Les sélecteurs de rôle / salon / audience n'existent pas en message privé :
  // Discord refuse le formulaire entier. En DM on les remplace par une saisie.
  const dmMode = !guild;
  const suffix = pages > 1 ? ` (${current + 1}/${pages})` : '';
  const modal = new ModalBuilder()
    .setCustomId(`kfmodalsubmit:${flow.id}:${block.id}:${current}`)
    .setTitle(`${String(block?.title || 'Formulaire').slice(0, 45 - suffix.length)}${suffix}`);
  for (const field of fields) {
    const rawLabel = String(field.label || 'Champ').trim();
    const label = new LabelBuilder().setLabel(rawLabel.slice(0, 45));
    const extra = [rawLabel.slice(45), field.placeholder].filter(Boolean).join(' · ');
    if (extra) label.setDescription(extra.slice(0, 100));
    if (dmMode && ['role', 'channel', 'audience'].includes(field.type)) {
      const input = new TextInputBuilder()
        .setCustomId(field.customId)
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setPlaceholder('Nom, identifiant ou lien (facultatif)'.slice(0, 100));
      if (field.placeholder) input.setPlaceholder(String(field.placeholder).slice(0, 100));
      label.setTextInputComponent(input);
    } else if (field.type === 'role') {
      const select = new RoleSelectMenuBuilder()
        .setCustomId(field.customId)
        .setPlaceholder(field.placeholder || 'Choisissez un rôle…')
        .setMinValues(field.required ? 1 : 0)
        .setMaxValues(1)
        .setRequired(field.required);
      label.setRoleSelectMenuComponent(select);
    } else if (field.type === 'user') {
      const select = new UserSelectMenuBuilder()
        .setCustomId(field.customId)
        .setPlaceholder(field.placeholder || 'Choisissez une personne…')
        .setMinValues(field.required ? 1 : 0)
        .setMaxValues(1)
        .setRequired(field.required);
      label.setUserSelectMenuComponent(select);
    } else if (field.type === 'channel') {
      const select = new ChannelSelectMenuBuilder()
        .setCustomId(field.customId)
        .setPlaceholder(field.placeholder || 'Choisissez un salon…')
        .setMinValues(field.required ? 1 : 0)
        .setMaxValues(1)
        .setRequired(field.required)
        .addChannelTypes(...modalChannelTypes(field));
      label.setChannelSelectMenuComponent(select);
    } else if (field.type === 'audience') {
      const options = [];
      if (field.includeEveryone !== false) {
        options.push({ label: 'Tout le monde', description: 'Mentionne tout le serveur', value: 'everyone', emoji: '🌍' });
      }
      const roles = guild?.roles?.cache ? [...guild.roles.cache.values()] : [];
      roles
        .filter((role) => role && role.id !== guild?.id && !role.managed)
        .sort((a, b) => (b.position || 0) - (a.position || 0))
        .forEach((role) => {
          if (options.length >= 25) return;
          const members = role.members?.size;
          options.push({
            label: `@${String(role.name || 'Rôle')}`.slice(0, 100),
            description: (members ? `${members} membre(s) avec ce rôle` : 'Tout le monde qui a ce rôle').slice(0, 100),
            value: `role:${role.id}`.slice(0, 100),
          });
        });
      if (!options.length) options.push({ label: 'Tout le monde', description: 'Mentionne tout le serveur', value: 'everyone', emoji: '🌍' });
      const select = new StringSelectMenuBuilder()
        .setCustomId(field.customId)
        .setPlaceholder(field.placeholder || 'Tout le monde ou un rôle…')
        .setMinValues(field.required ? 1 : 0)
        .setMaxValues(1)
        .setRequired(field.required)
        .addOptions(options);
      label.setStringSelectMenuComponent(select);
    } else if (field.type === 'select') {
      const select = new StringSelectMenuBuilder()
        .setCustomId(field.customId)
        .setPlaceholder(field.placeholder || 'Choisissez…')
        .setMinValues(field.required ? 1 : 0)
        .setMaxValues(1)
        .setRequired(field.required)
        .addOptions(field.options.slice(0, 25).map((option) => ({ label: option.slice(0, 100), value: option.slice(0, 100) })));
      label.setStringSelectMenuComponent(select);
    } else if (field.type === 'checkbox') {
      const group = new CheckboxGroupBuilder()
        .setCustomId(field.customId)
        .setMinValues(field.required ? 1 : 0)
        .setMaxValues(1)
        .setRequired(field.required)
        .addOptions({ label: (field.placeholder || 'Oui').slice(0, 100), value: 'oui' });
      label.setCheckboxGroupComponent(group);
    } else if (field.type === 'multi') {
      const group = new CheckboxGroupBuilder()
        .setCustomId(field.customId)
        .setMinValues(field.required ? 1 : 0)
        .setMaxValues(Math.max(1, Math.min(25, field.options.length)))
        .setRequired(field.required)
        .addOptions(field.options.slice(0, 25).map((option) => ({ label: option.slice(0, 100), value: option.slice(0, 100) })));
      label.setCheckboxGroupComponent(group);
    } else if (field.type === 'info') {
      const input = new TextInputBuilder()
        .setCustomId(field.customId)
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false);
      if (field.value) input.setValue(field.value.slice(0, 4000));
      if (field.placeholder) input.setPlaceholder(field.placeholder.slice(0, 100));
      label.setTextInputComponent(input);
    } else {
      const input = new TextInputBuilder()
        .setCustomId(field.customId)
        .setStyle(field.type === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
        .setRequired(field.required);
      if (field.placeholder) input.setPlaceholder(field.placeholder.slice(0, 100));
      label.setTextInputComponent(input);
    }
    modal.addLabelComponents(label);
  }
  return { modal, fields, page: current, pages };
}

function buildCaptchaModal(flow, block) {
  return new ModalBuilder()
    .setCustomId(`kfcaptchasubmit:${flow.id}:${block.id}`)
    .setTitle('Vérification')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('captcha')
          .setLabel('Écris OK pour confirmer')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(20),
      ),
    );
}

function pendingKey(flowId, blockId, userId) {
  return `${flowId}:${blockId}:${userId || 'anon'}`;
}

function rememberPending(map, key, value, ttlSeconds) {
  map.set(key, { ...value, expiresAt: Date.now() + Math.max(10, Number(ttlSeconds) || 900) * 1000 });
  if (map.size > 1000) {
    const now = Date.now();
    for (const [entry, item] of map) if (item.expiresAt < now) map.delete(entry);
  }
}

function takePending(map, key) {
  const item = map.get(key);
  if (!item) return null;
  map.delete(key);
  if (item.expiresAt && item.expiresAt < Date.now()) return null;
  return item;
}

function peekPending(map, key) {
  const item = map.get(key);
  if (!item) return null;
  if (item.expiresAt && item.expiresAt < Date.now()) {
    map.delete(key);
    return null;
  }
  return item;
}

function takePendingAwait({ botId, flowId, blockId, userId, channelId, messageId, kind }) {
  const now = Date.now();
  for (const [key, item] of pendingAwaits) {
    if (item.expiresAt < now) {
      pendingAwaits.delete(key);
      continue;
    }
    if (botId && item.botId !== botId) continue;
    if (flowId && item.flowId !== flowId) continue;
    if (blockId && item.blockId !== blockId) continue;
    if (userId && item.userId !== userId) continue;
    if (channelId && item.channelId !== channelId) continue;
    if (messageId && item.messageId && item.messageId !== messageId) continue;
    if (kind && item.kind !== kind) continue;
    pendingAwaits.delete(key);
    return item;
  }
  return null;
}

function scheduleGiveaway({ message, channel, prize, winners, emoji, duration }) {
  const delay = Math.min(Math.max(Number(duration) || 24, 1) * 3600000, 2147483647);
  const timer = setTimeout(async () => {
    try {
      const fetched = await message.fetch().catch(() => message);
      const reaction = fetched.reactions?.cache?.get(emoji) || fetched.reactions?.cache?.first();
      const users = reaction ? await reaction.users.fetch().catch(() => null) : null;
      const participants = users ? [...users.values()].filter((user) => !user.bot) : [];
      participants.sort(() => Math.random() - 0.5);
      const selected = participants.slice(0, Math.max(1, Number(winners) || 1));
      const text = selected.length
        ? `🎉 **Giveaway terminé !**\nLot : **${prize}**\nGagnant(s) : ${selected.map((user) => `<@${user.id}>`).join(', ')}`
        : `🎉 **Giveaway terminé !**\nLot : **${prize}**\nAucun participant valide.`;
      await channel.send({ content: text, allowedMentions: { users: selected.map((user) => user.id) } });
    } catch {
      // The giveaway message may have been deleted before the draw.
    }
  }, delay);
  timer.unref?.();
}


async function deliverFlowPayload({ output, target, payload, member, interaction, interactionUsed }) {
  if (output.dm) {
    if (!member?.send) return { sent: false, interactionUsed };
    const dmPayload = { ...payload };
    delete dmPayload.ephemeral;
    delete dmPayload.reply;
    const sentMessage = await sendInChunks((chunk) => member.send(chunk).catch(() => null), dmPayload);
    return { sent: Boolean(sentMessage), message: sentMessage, interactionUsed };
  }
  if (output.ephemeral && interaction) {
    const ephemeralPayload = { ...payload, ephemeral: true };
    delete ephemeralPayload.reply;
    if (interaction.deferred && !interactionUsed) {
      const sentMessage = await replyInteractionInChunks(interaction, ephemeralPayload, { ephemeral: true, mode: 'edit' });
      return { sent: true, message: sentMessage, interactionUsed: true };
    }
    if (interaction.replied || interactionUsed) {
      const sentMessage = await replyInteractionInChunks(interaction, ephemeralPayload, { ephemeral: true, mode: 'followUp' });
      return { sent: true, message: sentMessage, interactionUsed: true };
    }
    const sentMessage = await replyInteractionInChunks(interaction, ephemeralPayload, { ephemeral: true });
    return { sent: true, message: sentMessage, interactionUsed: true };
  }
  if (!target?.send) return { sent: false, interactionUsed };
  const sentMessage = await sendInChunks((chunk) => target.send(chunk).catch(() => null), payload);
  return { sent: Boolean(sentMessage), message: sentMessage, channel: target, interactionUsed };
}

function interactionInputText(interaction) {
  const options = [...(interaction?.options?.data || [])];
  while (options.length) {
    const option = options.shift();
    if (Array.isArray(option.options)) options.push(...option.options);
    if (typeof option.value === 'string' && option.value.trim()) return option.value.trim();
  }
  for (const field of interaction?.fields?.fields?.values?.() || []) {
    if (typeof field.value === 'string' && field.value.trim()) return field.value.trim();
  }
  return '';
}

const FLOW_DB_MAX_KEYS = 1000;
const FLOW_DB_VALUE_MAX = 1000;

function deleteFlowDatabaseKeys(bot, key) {
  if (!bot.flowDatabase || typeof bot.flowDatabase !== 'object') return 0;
  const raw = String(key || '');
  if (!raw.includes('*')) {
    if (!(raw in bot.flowDatabase)) return 0;
    delete bot.flowDatabase[raw];
    return 1;
  }
  const pattern = new RegExp(
    `^${raw
      .split('*')
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*')}$`,
  );
  let removed = 0;
  for (const existing of Object.keys(bot.flowDatabase)) {
    if (pattern.test(existing)) {
      delete bot.flowDatabase[existing];
      removed += 1;
    }
  }
  return removed;
}

// Un salon créé par un flux doit apparaître tout de suite dans les sélecteurs,
// sans attendre une synchronisation complète du serveur.
function rememberCreatedChannel(bot, channel, parent, output) {
  const server = activeDiscordServer(bot.discord);
  if (!server || !channel?.id) return;
  const channels = (Array.isArray(server.channels) ? server.channels : []).filter((entry) => entry.id !== channel.id);
  channels.push({
    id: channel.id,
    name: String(channel.name || output?.name || 'salon'),
    type: output?.channelKind === 'voice' ? 'voice' : output?.channelKind === 'forum' ? 'forum' : 'text',
    category: String(parent?.name || output?.category || 'Sans catégorie'),
  });
  const categories = Array.isArray(server.categories) ? [...server.categories] : [];
  const categoryName = String(parent?.name || '').trim();
  if (categoryName && !categories.includes(categoryName)) categories.push(categoryName);
  bot.discord = upsertDiscordServer(
    bot.discord,
    { ...server, channels, categories, syncedAt: new Date().toISOString() },
    bot,
  );
}

function setFlowDatabaseValue(bot, key, value) {
  if (!bot.flowDatabase || typeof bot.flowDatabase !== 'object') bot.flowDatabase = {};
  const cleanKey = String(key).slice(0, 80);
  const entries = Object.entries(bot.flowDatabase);
  if (!(cleanKey in bot.flowDatabase) && entries.length >= FLOW_DB_MAX_KEYS) {
    const oldest = entries[0];
    if (oldest) delete bot.flowDatabase[oldest[0]];
  }
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  bot.flowDatabase[cleanKey] = String(text ?? '').slice(0, FLOW_DB_VALUE_MAX);
}

function pageEmbed(config, page, index, total) {
  const embed = new EmbedBuilder()
    .setColor(config.color || '#7c5cff')
    .setTitle(String(page.title || `Page ${index + 1}`).slice(0, 256))
    .setDescription(String(page.description || '').slice(0, 4096));
  if (page.image) {
    try {
      embed.setImage(page.image);
    } catch {
      /* URL d’image invalide : on garde le texte */
    }
  }
  const footer = [String(config.footer || '').trim(), config.showIndicator === false ? '' : `Page ${index + 1}/${total}`]
    .filter(Boolean)
    .join(' · ');
  if (footer) embed.setFooter({ text: footer.slice(0, 2048) });
  return embed;
}

function pagesPayload(flowId, blockId, config, pages, index) {
  const total = pages.length;
  const current = Math.max(0, Math.min(total - 1, Number(index) || 0));
  const rows = [];
  if (total > 1) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`kfpage:${flowId}:${blockId}:${current - 1}`.slice(0, 100))
        .setLabel(String(config.prevLabel || '◀ Précédent').slice(0, 80))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(current <= 0),
      new ButtonBuilder()
        .setCustomId(`kfpage:${flowId}:${blockId}:${current + 1}`.slice(0, 100))
        .setLabel(String(config.nextLabel || 'Suivant ▶').slice(0, 80))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(current >= total - 1),
    ));
  }
  if (config.useSelect && total <= 25) {
    rows.push(new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`kfpagesel:${flowId}:${blockId}`.slice(0, 100))
        .setPlaceholder(String(config.selectPlaceholder || 'Aller à la page…').slice(0, 150))
        .addOptions(pages.map((page, i) => new StringSelectMenuOptionBuilder()
          .setLabel(String(page.title || `Page ${i + 1}`).slice(0, 100))
          .setValue(String(i))
          .setDefault(i === current))),
    ));
  }
  return { embeds: [pageEmbed(config, pages[current], current, total)], components: rows };
}

const HIERARCHY_MAX_BOARDS = 20;

function hierarchyBoards(bot) {
  if (!Array.isArray(bot.hierarchyBoards)) bot.hierarchyBoards = [];
  return bot.hierarchyBoards;
}

function findHierarchyBoard(boardId) {
  for (const ws of Object.values(db.workspaces || {})) {
    for (const bot of ws.bots || []) {
      const board = (bot.hierarchyBoards || []).find((entry) => entry.id === boardId);
      if (board) return { bot, board };
    }
  }
  return null;
}

async function collectHierarchyEntries(guild, roles) {
  if (!guild) return [];
  const fetched = await guild.members.fetch().catch(() => null);
  const all = fetched ? [...fetched.values()] : [...guild.members.cache.values()];
  return (roles || []).map((ref) => {
    const role = resolveRole(guild, ref);
    const members = role ? all.filter((member) => member.roles?.cache?.has(role.id)) : [];
    return {
      roleId: role?.id || '',
      role: role?.name || String(ref || ''),
      members: members.map((member) => ({
        id: member.id,
        name: member.displayName || member.user?.username || member.id,
      })),
    };
  });
}

function hierarchyPageDefs(board) {
  const pages = Array.isArray(board?.pages) && board.pages.length
    ? board.pages
    : (Array.isArray(board?.roles) ? board.roles : []).map((role) => ({ title: '', roles: [role] }));
  return pages
    .map((page) => ({
      title: String(page?.title || '').slice(0, 100),
      roles: (Array.isArray(page?.roles) ? page.roles : []).map((role) => String(role || '')).filter(Boolean),
    }))
    .filter((page) => page.roles.length);
}

async function buildHierarchyBoardPages(board, guild) {
  const pageDefs = hierarchyPageDefs(board);
  if (!pageDefs.length) return [];
  const names = [...new Set(pageDefs.flatMap((page) => page.roles))];
  const entries = await collectHierarchyEntries(guild, names);
  const byName = new Map(entries.map((entry) => [String(entry.role).toLowerCase(), entry]));
  const grouped = pageDefs.map((page) => ({
    title: page.title,
    roles: page.roles.map((name) => byName.get(name.toLowerCase()) || { role: name, roleId: '', members: [] }),
  }));
  return buildHierarchyPages(grouped).pages;
}

function hierarchyPayload(board, pages, index) {
  const total = Math.max(1, pages.length);
  const current = Math.max(0, Math.min(total - 1, Number(index) || 0));
  const page = pages[current] || { title: board.title, sections: [], count: 0, chunk: 1, chunks: 1, members: [] };
  const heading = `${page.title || board.title || 'Hiérarchie'}${page.chunks > 1 ? ` (${page.chunk}/${page.chunks})` : ''}`;
  const countLine = board.showCount === false ? '' : `**${page.count} membre${page.count > 1 ? 's' : ''}**`;
  const sections = (page.sections || []).map((section) => {
    const totalMembers = Number.isFinite(section.total) ? section.total : section.members.length;
    const label = board.showCount === false ? `**${section.role}**` : `**${section.role}** · ${totalMembers}`;
    const lines = section.members.length
      ? section.members.map((member) => `• <@${member.id}>`).join('\n')
      : '_Personne pour le moment._';
    return `${label}${section.continued ? ' (suite)' : ''}\n${lines}`;
  }).join('\n\n');
  const embed = new EmbedBuilder()
    .setColor(board.color || '#7c5cff')
    .setTitle(String(heading || board.title || 'Hiérarchie').slice(0, 256))
    .setDescription([countLine, sections].filter(Boolean).join('\n').slice(0, 4096))
    .setFooter({
      text: [
        String(board.footer || '').trim(),
        `Page ${current + 1}/${total}`,
        `maj toutes les ${Math.max(5, Number(board.refreshMinutes) || 30)} min`,
      ].filter(Boolean).join(' · ').slice(0, 2048),
    });

  const nav = [];
  if (total > 1) {
    nav.push(
      new ButtonBuilder()
        .setCustomId(`kfhier:${board.id}:${current - 1}`.slice(0, 100))
        .setLabel('◀ Précédent')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(current <= 0),
      new ButtonBuilder()
        .setCustomId(`kfhier:${board.id}:${current + 1}`.slice(0, 100))
        .setLabel('Suivant ▶')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(current >= total - 1),
    );
  }
  nav.push(
    new ButtonBuilder()
      .setCustomId(`kfhierupd:${board.id}`.slice(0, 100))
      .setLabel('🔄 Actualiser')
      .setStyle(ButtonStyle.Secondary),
  );

  const rows = [new ActionRowBuilder().addComponents(nav)];
  const memberIds = [...new Set((page.members || []).map((member) => member.id))];
  if (board.allowRemove !== false && memberIds.length) {
    const menu = new UserSelectMenuBuilder()
      .setCustomId(`kfhierdel:${board.id}:${current}`.slice(0, 100))
      .setPlaceholder('Retirer un ou plusieurs membres…')
      .setMinValues(1)
      .setMaxValues(Math.min(10, memberIds.length));
    menu.addDefaultUsers(...memberIds.slice(0, 25));
    rows.push(new ActionRowBuilder().addComponents(menu));
  }
  return { embeds: [embed], components: rows };
}

async function renderHierarchyBoard(board, index = 0) {
  const found = findHierarchyBoard(board.id);
  const runtime = found?.bot ? runtimes.get(found.bot.id) : null;
  const client = runtime?.client;
  if (!client?.isReady?.()) return null;
  const guild = client.guilds.cache.get(board.guildId);
  const channel = guild?.channels?.cache?.get(board.channelId);
  if (!guild || !channel) return null;
  const pages = await buildHierarchyBoardPages(board, guild);
  if (!pages.length) return null;
  return { pages, payload: hierarchyPayload(board, pages, index), channel, guild };
}

async function refreshHierarchyBoard(board, index = 0) {
  const rendered = await renderHierarchyBoard(board, index);
  if (!rendered) return false;
  const message = await rendered.channel.messages.fetch(board.messageId).catch(() => null);
  if (!message) return false;
  await message.edit(rendered.payload).catch(() => {});
  board.lastRefreshAt = Date.now();
  persist();
  return true;
}

const DM_BLAST_LIMIT = 400;
const DM_EVERYONE = /^(everyone|@everyone|here|@here|all|tous|tout le monde|tlm)$/i;

function dmHumans(guild) {
  const list = [];
  for (const entry of guild?.members?.cache?.values?.() || []) {
    if (!entry?.user || entry.user.bot) continue;
    list.push(entry);
    if (list.length >= DM_BLAST_LIMIT) break;
  }
  return list;
}

function dmRoleByName(guild, raw) {
  const text = String(raw || '').trim();
  const mention = text.match(/^<@&([^>]+)>$/);
  if (mention) return guild?.roles?.cache?.get?.(mention[1]) || null;
  const bare = text.replace(/^role\s*:\s*/i, '').replace(/^@/, '').trim();
  if (!bare) return null;
  const byId = guild?.roles?.cache?.get?.(bare) || null;
  if (byId) return byId;
  const lower = bare.toLowerCase();
  return [...(guild?.roles?.cache?.values?.() || [])].find((role) => String(role?.name || '').toLowerCase() === lower) || null;
}

function dmRoleMembers(guild, role) {
  if (!role) return [];
  const cached = role.members?.size ? [...role.members.values()] : null;
  const list = cached || [...(guild?.members?.cache?.values?.() || [])].filter((entry) => entry?.roles?.cache?.has?.(role.id));
  return list.filter((entry) => entry && !entry.user?.bot).slice(0, DM_BLAST_LIMIT);
}

async function resolveDmRecipients(guild, member, rawTarget) {
  const raw = String(rawTarget || '').trim();
  if (!raw) return member ? [member] : [];
  if (DM_EVERYONE.test(raw)) return dmHumans(guild);
  if (/^(role\s*:|<@&)/i.test(raw)) return dmRoleMembers(guild, dmRoleByName(guild, raw));
  const person = await resolveMember(guild, raw);
  if (person) return [person];
  return dmRoleMembers(guild, dmRoleByName(guild, raw));
}

async function resolveRunContext({ bot, guild, member, interaction, context }) {
  if (guild) return { guild, member };
  const client = runtimes.get(bot?.id)?.client;
  const wanted = String(context?.guildId || bot?.discord?.activeGuildId || bot?.discord?.guildId || '');
  const target = client?.guilds?.cache?.get?.(wanted) || client?.guilds?.cache?.first?.() || null;
  if (!target) return { guild: null, member };
  const id = interaction?.user?.id || member?.id || '';
  const found = id
    ? target.members?.cache?.get?.(id) || (await target.members?.fetch?.(id).catch(() => null))
    : null;
  return { guild: target, member: found || member };
}

async function executeFlow({ bot, ws, flow, guild, member, channel, message, interaction, startBlock, vars = {}, dmOnly = false, postChannel: forcedPost = null, depth = 0, onlyBlock = false }) {
  const runtime = ensureRuntime(bot.id);
  const user = member?.user || interaction?.user || message?.author;
  let postChannel = forcedPost
    || ((flow?.blocks || []).some((block) => String(block.channel || '').trim() === POST_CHANNEL)
      ? await ensureMemberPost({ bot, flow, guild, member, interaction, channel })
      : null);
  // @post : seulement le bloc qui le demande. Flux d'inscription : tout part dans le post du membre.
  // En message privé (pas de serveur), tout reste dans la conversation privée.
  const dmContext = dmOnly || !guild;
  let privateTarget = null;
  const channelOf = (ref) => {
    if (privateTarget) return privateTarget;
    if (dmContext) return channel || null;
    const raw = String(ref || '').trim();
    if (raw === POST_CHANNEL) return postChannel;
    const resolved = resolveChannel(guild, raw);
    if (forcedPost && (!resolved || channelKindOf(resolved) !== 'forum')) return forcedPost;
    return resolved;
  };
  const roles = member?.roles?.cache ? member.roles.cache.map((role) => role.name) : [];
  const clientUserId = runtime.client?.user?.id || bot.discordAccount?.id || '';
  if (!bot.flowDatabase || typeof bot.flowDatabase !== 'object') bot.flowDatabase = {};
  const persistedVars = Object.fromEntries(
    Object.entries(bot.flowDatabase).map(([key, value]) => [`db:${key}`, value]),
  );
  const historyKey = aiHistoryKey({ bot, guild, channel, member, interaction });
  const aiHistory = [...readAIHistory(historyKey)];
  const historyStart = aiHistory.length;
  const result = await runFlow(flow, {
    user: {
      name: member?.displayName || user?.globalName || user?.username || 'Membre',
      id: user?.id || '',
      mention: user ? `<@${user.id}>` : '',
      roles,
      createdTimestamp: user?.createdTimestamp || 0,
      bot: Boolean(user?.bot),
      hasAvatar: Boolean(user?.avatar),
      avatar: user?.displayAvatarURL?.({ size: 256 }) || '',
    },
    server: guild?.name || 'Message privé',
    channel: channel?.name ? `#${channel.name}` : '',
    message: message?.content || interactionInputText(interaction),
    bot: bot.name,
    mentionsBot: Boolean(
      (clientUserId
        && (message?.mentions?.users?.has?.(clientUserId)
          || message?.mentions?.repliedUser?.id === clientUserId))
      || (interaction?.mentions?.users?.has?.(clientUserId)),
    ),
    isDM: dmContext,
    startBlock,
    vars: { ...persistedVars, ...vars },
    aiHistory,
    resolveMember: async (ref) => {
      const found = await resolveMember(guild, ref);
      if (!found) return null;
      return { id: found.id, name: found.displayName || found.user?.username || found.id };
    },
  });
  for (const entry of aiHistory.slice(historyStart)) {
    rememberAIMessage(historyKey, entry.role, entry.content);
  }
  let aiOutputs = (result.outputs || []).filter((output) => output.kind === 'ai' && String(output.text || '').trim());
  // Une seule réponse IA par message, même si plusieurs flux se déclenchent.
  if (aiOutputs.length) {
    const answeredKey = message?.id ? `m:${message.id}` : interaction ? `i:${interaction.id}` : '';
    const lastAnswer = answeredKey ? aiAnsweredAt.get(answeredKey) : 0;
    if (lastAnswer && Date.now() - lastAnswer < 120000) {
      aiOutputs = [];
    } else if (answeredKey) {
      aiAnsweredAt.set(answeredKey, Date.now());
      if (aiAnsweredAt.size > 500) aiAnsweredAt.delete(aiAnsweredAt.keys().next().value);
    }
  }
  if (aiOutputs.length) {
    const userName = member?.displayName || user?.globalName || user?.username || 'Membre';
    let userAvatar = '';
    try {
      userAvatar = user?.displayAvatarURL?.({ extension: 'png', size: 64 }) || '';
    } catch {
      userAvatar = '';
    }
    const userMessage = message?.content || interactionInputText(interaction) || '';
    const at = new Date().toISOString();
    appendAIConversation(
      bot,
      aiOutputs.map((output) => ({
        at,
        guildId: guild?.id || '',
        guildName: guild?.name || '',
        channelId: channel?.id || '',
        channelName: channel?.name ? `#${channel.name}` : '',
        userId: user?.id || '',
        userName,
        userTag: user?.tag || user?.username || '',
        userAvatar,
        message: userMessage,
        prompt: output.prompt || '',
        reply: output.text || '',
        model: output.model || '',
        provider: output.provider || 'auto',
        flowId: flow?.id || '',
        flowName: flow?.name || '',
      })),
    );
    persist();
  }
  if (depth > MAX_FLOW_DEPTH) {
    log(runtime, 'warn', `Flux interrompu : trop d’appels imbriqués (${flow?.name || flow?.id || '?'}).`);
    return { outputs: [], trace: [], sent: false, interactionUsed: false };
  }
  let lastMessage = null;
  let runChannel = channel;
  let lastChannel = channel || null;
  let stopped = false;
  let sent = false;
  let interactionUsed = false;
  let formShown = false;
  const pendingPostSyncs = [];

  const serviceVarsNow = () => {
    try {
      const state = ensureServiceState(bot, guild?.id || 'dm');
      const id = String(user?.id || 'inconnu');
      const entry = state.members?.[id] || { id, name: serviceDisplayName(member, user), serviceMs: 0, penaltyMs: 0, startedAt: null };
      const now = Date.now();
      return serviceTokens(state, entry, { now, sinceMs: entry.startedAt ? Math.max(0, now - entry.startedAt) : 0 });
    } catch {
      return {};
    }
  };

  const sentByBlock = new Map();
  for (const rawOutput of (onlyBlock ? result.outputs.slice(0, 1) : result.outputs)) {
    const messageBefore = lastMessage;
    const liveService = serviceVarsNow();
    const outputVars = { ...liveService, ...result.variables };
    if (liveService.chrono !== undefined) {
      outputVars.chrono = liveService.chrono;
      outputVars.current_service = liveService.current_service;
    }
    const output = String(rawOutput.kind || '').startsWith('service')
      ? rawOutput
      : applyServiceTokensDeep(rawOutput, outputVars);
    try {
      switch (output.kind) {
        case 'message':
        case 'reply': {
          const target = channelOf(output.channel) || runChannel;
          const content = String(output.text || '').trim();
          const messageButtons = Array.isArray(output.buttons) ? output.buttons.slice(0, 5) : [];
          if (!content && !messageButtons.length) {
            log(runtime, 'warn', `Message vide ignoré (bloc ${output.blockId}).`);
            break;
          }
          const mentionParse = output.ping === false ? [] : ['users', 'roles'];
          if (output.ping !== false && /@everyone|@here/.test(content)) mentionParse.push('everyone');
          const payload = { allowedMentions: { parse: mentionParse } };
          if (content) payload.content = content;
          if (output.tts) payload.tts = true;
          if (output.silent || output.suppressEmbeds) {
            payload.flags =
              (output.silent ? MessageFlags.SuppressNotifications : 0) |
              (output.suppressEmbeds ? MessageFlags.SuppressEmbeds : 0);
          }
          if (output.reply && message?.id) payload.reply = { messageReference: message.id, failIfNotExists: false };
          if (messageButtons.length) {
            const row = new ActionRowBuilder();
            messageButtons.forEach((entry, index) => {
              const button = new ButtonBuilder().setLabel(String(entry.label || 'Bouton').slice(0, 80));
              if (entry.emoji) button.setEmoji(entry.emoji);
              if (entry.disabled) button.setDisabled(true);
              if (entry.url) {
                button.setStyle(ButtonStyle.Link).setURL(entry.url);
              } else {
                const style =
                  entry.style === 'success'
                    ? ButtonStyle.Success
                    : entry.style === 'danger'
                      ? ButtonStyle.Danger
                      : entry.style === 'secondary'
                        ? ButtonStyle.Secondary
                        : ButtonStyle.Primary;
                button.setStyle(style).setCustomId(`kf:${flow.id}:${output.blockId}:${index}`.slice(0, 100));
              }
              row.addComponents(button);
            });
            payload.components = [row];
          }
          const delivered = await deliverFlowPayload({ output, target, payload, member, interaction, interactionUsed });
          interactionUsed = delivered.interactionUsed;
          if (delivered.message) {
            lastMessage = delivered.message;
            lastChannel = delivered.channel;
          }
          sent = delivered.sent;
          if (messageButtons.some((entry) => !entry.url) && output.blockId) {
            rememberPending(pendingButtons, pendingKey(flow.id, output.blockId, user?.id), { vars: result.variables, dmOnly: false }, 3600);
          }
          if (output.deleteAfter > 0 && delivered.message) {
            setTimeout(() => delivered.message.delete().catch(() => {}), Math.min(Number(output.deleteAfter) * 1000, 300000)).unref?.();
          }
          break;
        }
        case 'embed': {
          const target = channelOf(output.channel) || runChannel;
          const embed = toEmbed(output.embed);
          if (!embed.data.title && !embed.data.description && !embed.data.fields?.length && !embed.data.image && !embed.data.thumbnail && !embed.data.author) {
            log(runtime, 'warn', `Embed vide ignoré (bloc ${output.blockId}).`);
            break;
          }
          const payload = { embeds: [embed] };
          if (output.silent || output.suppressEmbeds) {
            payload.flags =
              (output.silent ? MessageFlags.SuppressNotifications : 0) |
              (output.suppressEmbeds ? MessageFlags.SuppressEmbeds : 0);
          }
          const delivered = await deliverFlowPayload({ output, target, payload, member, interaction, interactionUsed });
          interactionUsed = delivered.interactionUsed;
          if (delivered.message) {
            lastMessage = delivered.message;
            lastChannel = delivered.channel;
          }
          sent = delivered.sent;
          if (output.deleteAfter > 0 && delivered.message) {
            setTimeout(() => delivered.message.delete().catch(() => {}), Math.min(Number(output.deleteAfter) * 1000, 300000)).unref?.();
          }
          break;
        }
        case 'dm': {
          const recipients = await resolveDmRecipients(guild, member, output.target);
          if (!recipients.length) {
            log(runtime, 'warn', 'Message privé : aucun destinataire trouvé.');
            break;
          }
          const components = [];
          if (Array.isArray(output.buttons) && output.buttons.length) {
            components.push(flowButtonRow(flow, output.blockId, output.buttons));
          }
          if (Array.isArray(output.selectOptions) && output.selectOptions.length) {
            components.push(
              flowSelectRow(flow, output.blockId, output.selectOptions, output.selectPlaceholder, {
                min: output.selectMin,
                max: output.selectMax,
              }),
            );
          }
          const payload = output.embed
            ? { embeds: [toEmbed(output.embed)], ...(components.length ? { components } : {}) }
            : { content: String(output.text || ''), ...(components.length ? { components } : {}) };
          let delivered = 0;
          for (let index = 0; index < recipients.length; index += 1) {
            const person = recipients[index];
            const result = await sendInChunks((chunk) => person.send(chunk).catch(() => null), payload).catch(() => null);
            if (result) {
              delivered += 1;
              if (components.length) {
                const dmContextInfo = {
                  vars: result.variables,
                  dmOnly: output.keepPrivate !== false,
                  guildId: guild?.id || '',
                };
                rememberPending(pendingButtons, pendingKey(flow.id, output.blockId, person.id), dmContextInfo, 3600);
                if (Array.isArray(output.selectOptions) && output.selectOptions.length) {
                  rememberPending(
                    pendingSelects,
                    pendingKey(flow.id, output.blockId, person.id),
                    {
                      ...dmContextInfo,
                      options: output.selectOptions,
                      optionTargets: [],
                      next: output.selectNext
                        || (flow.blocks || []).find((entry) => entry.id === output.blockId)?.next
                        || null,
                    },
                    3600,
                  );
                }
              }
            }
            if ((index + 1) % 5 === 0 && index + 1 < recipients.length) {
              await new Promise((resolve) => setTimeout(resolve, 700));
            }
          }
          if (output.keepPrivate !== false && delivered && recipients.length === 1) {
            const person = recipients[0];
            privateTarget = (await (person?.createDM?.() || person?.user?.createDM?.())?.catch?.(() => null)) || null;
          }
          if (!delivered) log(runtime, 'warn', 'Message privé : aucun envoi réussi (MP fermés ?).');
          else if (recipients.length > 1) log(runtime, 'info', `Message privé envoyé à ${delivered}/${recipients.length} membre(s).`);
          sent = delivered > 0;
          break;
        }
        case 'buttons': {
          const target = channelOf(output.channel) || runChannel;
          if (!target) break;
          const row = new ActionRowBuilder();
          output.buttons.slice(0, 5).forEach((entry, index) => {
            const button = new ButtonBuilder().setLabel(String(entry.label || 'Bouton').slice(0, 80));
            if (entry.emoji) button.setEmoji(entry.emoji);
            if (entry.disabled) button.setDisabled(true);
            if (entry.url) {
              button.setStyle(ButtonStyle.Link).setURL(entry.url);
            } else {
              const style =
                entry.style === 'success'
                  ? ButtonStyle.Success
                  : entry.style === 'danger'
                    ? ButtonStyle.Danger
                    : entry.style === 'secondary'
                      ? ButtonStyle.Secondary
                      : ButtonStyle.Primary;
              button.setStyle(style).setCustomId(`kf:${flow.id}:${output.blockId}:${index}`.slice(0, 100));
            }
            row.addComponents(button);
          });
          lastMessage = await target.send({ components: [row] });
          lastChannel = target;
          rememberPending(
            pendingButtons,
            pendingKey(flow.id, output.blockId, user?.id),
            { vars: result.variables, dmOnly: false },
            3600,
          );
          sent = true;
          break;
        }
        case 'checklist': {
          const target = channelOf(output.channel) || runChannel;
          if (!target) {
            log(runtime, 'warn', `Bloc « page de validation » ignoré : salon introuvable (bloc ${output.blockId || '?'}).`);
            break;
          }
          const base = publicBaseUrl();
          if (!base) log(runtime, 'warn', 'PUBLIC_URL manquant : le lien de la page de validation ne sera pas cliquable.');
          const list = ensureChecklistList(bot, {
            flowId: flow.id,
            blockId: output.blockId,
            guildId: guild?.id || 'dm',
            panel: output.panel,
            list: output.list,
            title: output.title,
            intro: output.intro,
            buttons: output.buttons,
            group: output.group,
            run: {
              flowId: flow.id,
              blockId: output.blockId,
              guildId: guild?.id || 'dm',
              channelId: target?.id || runChannel?.id || '',
            },
          });
          let url;
          let detail;
          if (output.panel === 'check') {
            url = `${base}/c/${list.checkToken}`;
            detail = `${pendingEntries(list).length} à traiter`;
          } else {
            const entry = addChecklistEntry(list, { memberId: user?.id, name: serviceDisplayName(member, user), username: user?.username || '' });
            url = `${base}/c/${entry.token}`;
            detail = `inscription de ${entry.name}`;
          }
          result.variables.url = url;
          result.variables.lien = url;
          result.variables.inscrits = String(activeEntries(list).length);

          const fallback =
            output.panel === 'check'
              ? 'Clique sur le bouton pour ouvrir la page de validation.'
              : 'Clique sur le bouton pour confirmer ton inscription.';
          const isCheck = output.panel === 'check';
          const description = String(output.message || output.intro || fallback).slice(0, 3000);
          const embed = new EmbedBuilder()
            .setColor(isCheck ? 0x2dd4bf : 0x7c5cff)
            .setTitle(`${isCheck ? '📋' : '📝'} ${String(output.title || 'Validation').slice(0, 240)}`)
            .setDescription(`${description}\n\n${isCheck ? '👉 **Ouvre la page pour valider les inscrits.**' : '👉 **Clique sur le bouton pour t’inscrire.**'}`)
            .addFields(
              { name: 'Liste', value: `\`${String(output.list || 'principale').slice(0, 60)}\``, inline: true },
              { name: isCheck ? 'À traiter' : 'Inscrits', value: `${(isCheck ? pendingEntries(list) : activeEntries(list)).length}`, inline: true },
              { name: 'Lien privé', value: 'ne le partage pas', inline: true },
            )
            .setFooter({ text: detail })
            .setTimestamp();
          const botAvatar = runtime.client?.user?.displayAvatarURL?.({ extension: 'png', size: 64 });
          if (botAvatar) embed.setAuthor({ name: bot.name || 'KyllBot', iconURL: botAvatar });
          const guildIcon = guild?.iconURL?.({ extension: 'png', size: 64 });
          if (guildIcon) embed.setThumbnail(guildIcon);
          const payload = { embeds: [embed] };
          if (base) {
            payload.components = [
              new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                  .setStyle(ButtonStyle.Link)
                  .setURL(url)
                  .setLabel(String(output.buttonLabel || 'Ouvrir la page').slice(0, 80)),
              ),
            ];
          } else {
            payload.content = url;
          }
          lastMessage = await target.send(payload);
          lastChannel = target;
          sent = true;
          break;
        }
        case 'react': {
          const target = lastMessage || message;
          if (target) await target.react(output.emoji || '✅');
          break;
        }
        case 'role': {
          const roles = resolveRoleList(guild, output.role);
          if (!roles.length) log(runtime, 'warn', `Rôle introuvable : « ${output.role || '—'} » (${flow.name || flow.id}).`);
          const roleTarget = await resolveTargetMember(guild, output.target, member);
          if (!roleTarget) {
            log(runtime, 'warn', `Membre introuvable pour le rôle : « ${output.target || '—'} » (${flow.name || flow.id}).`);
            break;
          }
          for (const role of roles) {
            if (output.action === 'remove') await roleTarget.roles.remove(role, 'KyllBot Studio').catch(() => {});
            else await roleTarget.roles.add(role, 'KyllBot Studio').catch(() => {});
            if (Number(output.duration) > 0) {
              const unit = output.durationUnit === 'hours' ? 3600000 : output.durationUnit === 'minutes' ? 60000 : 1000;
              setTimeout(
                () => roleTarget.roles.remove(role, 'KyllBot Studio — durée écoulée').catch(() => {}),
                Math.min(Number(output.duration) * unit, 7 * 864e5),
              ).unref?.();
            }
          }
          break;
        }
        case 'pin': {
          const target = lastMessage || message;
          if (target) await (output.unpin ? target.unpin() : target.pin()).catch(() => {});
          break;
        }
        case 'delete': {
          const wanted = String(output.targetBlock || '').trim();
          if (wanted) {
            const sent = sentByBlock.get(wanted);
            if (sent?.delete && sent.id !== sent.channelId) {
              await sent.delete().catch(() => {});
              break;
            }
            const userId = user?.id || interaction?.user?.id || '';
            const ref = sentMessageRefs.get(refKey(bot.id, flow.id, wanted, userId))
              || sentMessageRefs.get(refKey(bot.id, flow.id, wanted, 'anon'));
            if (await deleteRememberedMessage(guild, ref)) break;
            log(runtime, 'warn', `Aucun message à supprimer pour le bloc ${wanted} (${flow.name || flow.id}).`);
            break;
          }
          const target = channelOf(output.channel) || runChannel;
          if (output.post) {
            if (target?.isThread?.() && typeof target.delete === 'function') {
              await target.delete().catch((error) => log(runtime, 'warn', `Suppression du post impossible : ${error.message}`));
            } else {
              log(runtime, 'warn', `Bloc « supprimer le post » : ${target ? '#' + (target.name || target.id) + ' n’est pas un post' : 'aucun post trouvé'}.`);
            }
            break;
          }
          const count = Math.min(Math.max(Number(output.count) || 1, 1), 100);
          // Le premier message d'un post est le post : on ne le supprime jamais.
          const starterId = target?.isThread?.() ? target.id : '';
          if (count > 1) {
            const messages = await target?.messages?.fetch?.({ limit: count + (starterId ? 1 : 0) }).catch(() => null);
            if (messages?.size) {
              if (starterId) messages.delete(starterId);
              if (messages.size && target.bulkDelete) {
                await target.bulkDelete(messages, true).catch(() => {});
              } else {
                // Un post (thread) n'a pas bulkDelete : on supprime message par message.
                for (const [, entry] of messages) await entry.delete().catch(() => {});
              }
            }
          } else if (lastMessage && lastMessage.id !== starterId) {
            await lastMessage.delete().catch(() => {});
          } else if (message && message.id !== starterId) {
            await message.delete().catch(() => {});
          }
          break;
        }
        case 'cooldown': {
          const key = `${bot.id}:${flow.id}:${output.scope === 'channel' ? channel?.id || 'channel' : user?.id || 'user'}`;
          const now = Date.now();
          const until = flowCooldowns.get(key) || 0;
          if (until > now) {
            const remaining = Math.ceil((until - now) / 1000);
            if (interaction && !interaction.replied && !interaction.deferred) {
              await interaction.reply({ content: `Patiente encore ${remaining}s avant de relancer ce flux.`, ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (channel?.send) {
              await channel.send({ content: `Patiente encore ${remaining}s avant de relancer ce flux.` }).catch(() => {});
            }
            stopped = true;
            break;
          }
          flowCooldowns.set(key, now + Math.max(1, Number(output.seconds) || 1) * 1000);
          if (flowCooldowns.size > 5000) {
            for (const [entry, value] of flowCooldowns) if (value < now) flowCooldowns.delete(entry);
          }
          break;
        }
        case 'wait':
          await sleep(Math.min(Number(output.seconds) || 0, 30) * 1000);
          break;
        case 'timer': {
          const target = channelOf(output.channel) || runChannel;
          const delivered = await deliverFlowPayload({
            output,
            target,
            payload: { content: String(output.text || ' ') },
            member,
            interaction,
            interactionUsed,
          });
          interactionUsed = delivered.interactionUsed;
          const timerMessage = delivered.message;
          if (timerMessage) {
            lastMessage = timerMessage;
            lastChannel = delivered.channel;
          }
          sent = delivered.sent;
          const finish = async () => {
            const text = String(output.endText || '⏰ Temps écoulé !');
            await deliverFlowPayload({
              output,
              target,
              payload: { content: text },
              member,
              interaction,
              interactionUsed,
            });
          };
          const durationMs = Math.max(1000, Number(output.durationMs) || 1000);
          if (output.wait) {
            await sleep(Math.min(durationMs, 86400000));
            await finish();
          } else {
            const timer = setTimeout(() => { finish().catch(() => {}); }, Math.min(durationMs, 2147483647));
            timer.unref?.();
          }
          break;
        }
        case 'chrono': {
          const target = channelOf(output.channel) || runChannel;
          if (output.action === 'service') {
            const state = ensureServiceState(bot, guild?.id || 'dm');
            const id = String(user?.id || 'inconnu');
            const entry = state.members?.[id] || { id, name: serviceDisplayName(member, user), serviceMs: 0, penaltyMs: 0, startedAt: null };
            const now = Date.now();
            const sinceMs = entry.startedAt ? Math.max(0, now - entry.startedAt) : 0;
            const tokens = { ...serviceTokens(state, entry, { now, sinceMs }), elapsed: formatDuration(sinceMs) };
            const template = entry.startedAt
              ? output.serviceText || '⏱️ {{member}} est en service depuis {{elapsed}}.'
              : output.emptyServiceText || '⚠️ Aucun service en cours pour {{member}}.';
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { content: applyServiceTokens(template, tokens) },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
            break;
          }
          const variable = output.variable || 'chrono_start';
          const key = `${bot.id}:${guild.id}:${variable}`;
          if (output.action === 'start') {
            chronos.set(key, Date.now());
            const text = String(output.startText || '').trim();
            if (text) {
              const delivered = await deliverFlowPayload({
                output,
                target,
                payload: { content: text },
                member,
                interaction,
                interactionUsed,
              });
              interactionUsed = delivered.interactionUsed;
              if (delivered.message) {
                lastMessage = delivered.message;
                lastChannel = delivered.channel;
              }
              sent = delivered.sent;
            }
            break;
          }
          const started = chronos.get(key);
          if (!started) {
            await deliverFlowPayload({
              output,
              target,
              payload: { content: 'Aucun chronomètre démarré avec cette variable. Lance d’abord le bloc « Démarrer le chronomètre ».' },
              member,
              interaction,
              interactionUsed,
            });
            break;
          }
          chronos.delete(key);
          const elapsed = formatDuration(Date.now() - started);
          const template = String(output.stopText || '⏱️ Temps écoulé : __ELAPSED__');
          const text = template.replaceAll('__ELAPSED__', elapsed);
          {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { content: text },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          break;
        }
        case 'serviceStart': {
          const target = channelOf(output.channel) || runChannel;
          const state = ensureServiceState(bot, guild?.id || 'dm');
          const entry = serviceEntry(state, user?.id, serviceDisplayName(member, user));
          const now = Date.now();
          let text;
          if (entry.startedAt) {
            Object.assign(result.variables, serviceTokens(state, entry, { now, sinceMs: now - entry.startedAt }));
            refreshServicePanels(bot, guild?.id || 'dm');
            text = applyServiceTokens(
              output.alreadyText || '⚠️ Service déjà en cours depuis {{since}}.',
              serviceTokens(state, entry, { now, sinceMs: now - entry.startedAt }),
            );
          } else {
            entry.startedAt = now;
            entry.name = serviceDisplayName(member, user);
            Object.assign(result.variables, serviceTokens(state, entry, { now }));
            persist();
            refreshServicePanels(bot, guild?.id || 'dm');
            text = applyServiceTokens(
              output.text || '▶️ Service démarré pour {{member}}.',
              serviceTokens(state, entry, { now }),
            );
          }
          if (text) {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { content: text },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          break;
        }
        case 'serviceStop': {
          const target = channelOf(output.channel) || runChannel;
          const state = ensureServiceState(bot, guild?.id || 'dm');
          const userId = String(user?.id || 'inconnu');
          const existing = state.members[userId];
          const entry = existing || {
            id: userId,
            name: serviceDisplayName(member, user),
            serviceMs: 0,
            penaltyMs: 0,
            startedAt: null,
          };
          const now = Date.now();
          let text;
          let durationMs = 0;
          if (entry.startedAt) {
            durationMs = Math.max(0, now - Number(entry.startedAt));
            entry.serviceMs = Math.max(0, Number(entry.serviceMs) || 0) + durationMs;
            entry.startedAt = null;
            entry.name = serviceDisplayName(member, user);
            Object.assign(result.variables, serviceTokens(state, entry, { now, durationMs }));
            persist();
            refreshServicePanels(bot, guild?.id || 'dm');
            text = applyServiceTokens(
              output.text || '⏹️ Service terminé : {{duration}} ajoutées.',
              serviceTokens(state, entry, { now, durationMs }),
            );
          } else {
            Object.assign(result.variables, serviceTokens(state, entry, { now }));
            text = applyServiceTokens(
              output.emptyText || '⚠️ Aucun service en cours pour {{member}}.',
              serviceTokens(state, entry, { now }),
            );
          }
          if (text) {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { content: text },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          break;
        }
        case 'serviceRemove': {
          const target = channelOf(output.channel) || runChannel;
          const state = ensureServiceState(bot, guild?.id || 'dm');
          const rawTarget = String(output.target || '').trim();
          const resolved = await resolveMember(guild, rawTarget);
          let userId = String(resolved?.id || '');
          if (!userId) {
            const idMatch = rawTarget.match(/\d{17,20}/)?.[0];
            const needle = rawTarget.replace(/^@/, '').trim().toLowerCase();
            const known = Object.values(state.members).find(
              (item) => item && (item.id === idMatch || String(item.name || '').toLowerCase() === needle),
            );
            if (known) userId = String(known.id);
          }
          const now = Date.now();
          let text;
          if (!userId) {
            text = applyServiceTokens(output.notFoundText || '⚠️ Membre introuvable : {{cible}}.', { cible: rawTarget });
          } else {
            const existing = state.members[userId];
            if (!existing || (output.mode !== 'clear' && !existing.startedAt)) {
              const entry = existing || {
                id: userId,
                name: serviceDisplayName(resolved, resolved?.user),
                serviceMs: 0,
                penaltyMs: 0,
                startedAt: null,
              };
              text = applyServiceTokens(
                output.emptyText || '⚠️ {{member}} n’est pas en service.',
                serviceTokens(state, entry, { now }),
              );
            } else if (output.mode === 'clear') {
              const tokens = serviceTokens(state, existing, { now });
              delete state.members[userId];
              Object.assign(result.variables, tokens);
              persist();
              refreshServicePanels(bot, guild?.id || 'dm');
              text = applyServiceTokens(output.text || '🗑️ {{member}} retiré du service.', tokens);
            } else {
              const durationMs = Math.max(0, now - Number(existing.startedAt));
              existing.serviceMs = Math.max(0, Number(existing.serviceMs) || 0) + durationMs;
              existing.startedAt = null;
              if (resolved) existing.name = serviceDisplayName(resolved, resolved.user);
              const tokens = serviceTokens(state, existing, { now, durationMs });
              Object.assign(result.variables, tokens);
              persist();
              refreshServicePanels(bot, guild?.id || 'dm');
              text = applyServiceTokens(output.text || '⏹️ Service de {{member}} arrêté : {{duration}} ajoutées.', tokens);
            }
          }
          if (text) {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { content: text },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          break;
        }
        case 'servicePenalty': {
          const target = channelOf(output.channel) || runChannel;
          const pending = {
            flowId: flow.id,
            blockId: output.blockId,
            next: output.next,
            vars: result.variables,
            botId: bot.id,
            userId: user?.id,
            channelId: channel?.id,
          };
          rememberPending(
            pendingServicePenalties,
            pendingKey(flow.id, output.blockId, user?.id),
            pending,
            900,
          );
          if (interaction && !interaction.replied && !interaction.deferred) {
            try {
              await interaction.showModal(buildServicePenaltyModal(flow, { id: output.blockId, title: output.title }));
              interactionUsed = true;
              sent = true;
              break;
            } catch (error) {
              log(runtime, 'warn', `Formulaire de pénalité direct impossible : ${error.message}. Repli sur un bouton.`);
            }
          }
          if (!target?.send) break;
          const openButton = new ButtonBuilder()
            .setCustomId(`kfservicepenalty:${flow.id}:${output.blockId}`)
            .setLabel('Ouvrir la pénalité')
            .setStyle(ButtonStyle.Primary);
          lastMessage = await target.send({
            content: `**${String(output.title || 'Pénalité de service').slice(0, 200)}**`,
            components: [new ActionRowBuilder().addComponents(openButton)],
          }).catch(() => null);
          if (lastMessage) {
            lastChannel = target;
            sent = true;
          }
          break;
        }
        case 'serviceLeaderboard': {
          const target = channelOf(output.channel) || runChannel;
          const state = ensureServiceState(bot, guild?.id || 'dm');
          const now = Date.now();
          const entries = Object.values(state.members)
            .map((entry) => ({ ...serviceTotals(entry, now), name: entry.name || entry.id || 'Membre', id: entry.id, startedAt: entry.startedAt }))
            .filter((entry) => entry.serviceMs > 0 || entry.penaltyMs > 0 || entry.liveMs > 0 || entry.startedAt)
            .sort((a, b) => b.totalMs - a.totalMs || b.serviceMs - a.serviceMs || a.name.localeCompare(b.name, 'fr'));
          const top = Math.max(1, Math.min(25, Number(output.top) || 10));
          const lines = entries.slice(0, top).map((entry, index) => {
            const name = String(entry.name || 'Membre').replace(/@/g, '@\u200b');
            return `**${index + 1}.** ${name} — Service : ${formatDuration(entry.serviceMs)} · Pénalité : ${formatDuration(entry.penaltyMs)} · Total : ${formatSignedDuration(entry.totalMs)}${entry.liveMs > 0 ? ' · en service' : ''}`;
          });
          const period = servicePeriodLabel(state);
          const reset = serviceResetLabel(state.config);
          Object.assign(result.variables, { period, reset });
          const title = applyServiceTokens(output.title || 'Classement du service', result.variables);
          const embed = new EmbedBuilder()
            .setTitle(String(title).slice(0, 256))
            .setDescription((lines.length ? lines.join('\n') : 'Aucun temps de service enregistré pour cette période.').slice(0, 4096))
            .setColor(0x7c5cff)
            .setFooter({ text: `${period} · remise à zéro ${reset}` });
          {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { embeds: [embed] },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          break;
        }
        case 'serviceOnline': {
          const target = channelOf(output.channel) || runChannel;
          if (!target?.send) break;
          const guildId = guild?.id || 'dm';
          const interval = Number(output.interval) === 30 ? 30 : 60;
          const key = `${bot.id}:${guildId}:${target.id}:${flow.id}:${output.blockId}`;
          const previous = servicePanels.get(key);
          const config = {
            title: output.title,
            emptyText: output.emptyText,
            interval,
            maxEntries: output.maxEntries,
          };
          const state = ensureServiceState(bot, guildId);
          const embed = serviceOnlineEmbed({ state, ...config });
          let panelMessage = previous?.message
            ? await previous.message.edit({ embeds: [embed] }).catch(() => null)
            : null;
          if (!panelMessage) {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { embeds: [embed] },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            panelMessage = delivered.message || null;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          if (!panelMessage) break;
          startServicePanel({ bot, guildId, channel: target, message: panelMessage, config, key });
          rememberServicePanel(bot, {
            key,
            guildId,
            channelId: target.id,
            messageId: panelMessage.id,
            flowId: flow.id,
            blockId: output.blockId,
            ...config,
          });
          lastMessage = panelMessage;
          lastChannel = target;
          sent = true;
          break;
        }
        case 'serviceConfig': {
          const target = channelOf(output.channel) || runChannel;
          const state = ensureServiceState(bot, guild?.id || 'dm');
          const nextConfig = {
            period: output.period === 'month' ? 'month' : 'week',
            resetDay: Math.min(7, Math.max(1, Number(output.resetDay) || 1)),
            resetHour: Math.min(23, Math.max(0, Number(output.resetHour) || 0)),
            timezone: safeTimezone(output.timezone),
          };
          const configChanged = JSON.stringify(state.config) !== JSON.stringify(nextConfig);
          state.config = nextConfig;
          if (configChanged) {
            state.periodKey = null;
            state.members = {};
          }
          ensureServiceState(bot, guild?.id || 'dm');
          persist();
          refreshServicePanels(bot, guild?.id || 'dm');
          const tokens = {
            ...result.variables,
            period: servicePeriodLabel(state),
            reset: serviceResetLabel(state.config),
          };
          Object.assign(result.variables, tokens);
          const text = applyServiceTokens(
            output.message || '✅ Période du service : {{period}} (reset {{reset}}).',
            tokens,
          );
          if (text) {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { content: text },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          break;
        }
        case 'serviceReset': {
          const target = channelOf(output.channel) || runChannel;
          const state = ensureServiceState(bot, guild?.id || 'dm');
          state.members = {};
          persist();
          refreshServicePanels(bot, guild?.id || 'dm');
          const tokens = { ...result.variables, period: servicePeriodLabel(state), reset: serviceResetLabel(state.config) };
          Object.assign(result.variables, tokens);
          const text = applyServiceTokens(
            output.message || '🧹 Les compteurs du service ont été réinitialisés.',
            tokens,
          );
          if (text) {
            const delivered = await deliverFlowPayload({
              output,
              target,
              payload: { content: text },
              member,
              interaction,
              interactionUsed,
            });
            interactionUsed = delivered.interactionUsed;
            if (delivered.message) {
              lastMessage = delivered.message;
              lastChannel = delivered.channel;
            }
            sent = delivered.sent;
          }
          break;
        }
        case 'typing': {
          const target = lastChannel || runChannel;
          if (target?.sendTyping) await target.sendTyping();
          break;
        }
        case 'webhook': {
          if (output.url) {
            const method = String(output.method || 'POST').toUpperCase();
            const request = { method };
            if (method !== 'GET') {
              request.headers = { 'Content-Type': 'application/json' };
              request.body = output.body || '{}';
            }
            await safeFetch(output.url, request);
          }
          break;
        }
        case 'log': {
          const logChannel = resolveChannel(guild, bot.discord?.logChannel || 'logs');
          if (logChannel) await sendInChunks((chunk) => logChannel.send(chunk), { content: String(output.text || '') });
          break;
        }
        case 'thread': {
          const target = lastMessage || message;
          if (target?.startThread) {
            await target.startThread({
              name: String(output.name || 'Discussion').slice(0, 100),
              autoArchiveDuration: [60, 1440, 4320, 10080].includes(Number(output.archive)) ? Number(output.archive) : 1440,
              reason: 'KyllBot Studio',
            });
          }
          break;
        }
        case 'edit': {
          const target = lastMessage || message;
          if (target?.edit) {
            if (output.embed) {
              await target.edit({
                content: null,
                embeds: [
                  toEmbed({
                    title: output.title,
                    description: output.description || output.text,
                    color: output.color,
                  }),
                ],
              });
            } else {
              await target.edit({ content: String(output.text || ' ').slice(0, 2000) });
            }
            lastMessage = target;
          }
          break;
        }
        case 'forum': {
          const target = channelOf(output.channel) || runChannel;
          if (target?.threads?.create) {
            const availableTags = target.availableTags || [];
            const wantedTags = String(output.tags || '')
              .split(',')
              .map((tag) => tag.trim().toLowerCase())
              .filter(Boolean);
            const appliedTags = availableTags
              .filter((tag) => wantedTags.includes(String(tag.name || '').toLowerCase()))
              .slice(0, 5)
              .map((tag) => tag.id);
            const threadOptions = {
              name: String(output.title || 'Nouveau post').slice(0, 100),
              message: { content: String(output.content || '').slice(0, 2000) || ' ' },
              reason: 'KyllBot Studio',
            };
            if (target.type === ChannelType.GuildForum && appliedTags.length) threadOptions.appliedTags = appliedTags;
            const thread = await target.threads.create(threadOptions);
            lastChannel = thread;
            lastMessage = await thread.fetchStarterMessage().catch(() => null);
            sent = true;
          } else if (target?.send) {
            lastMessage = await target.send({
              content: `**${String(output.title || 'Nouveau post').slice(0, 200)}**\n${String(output.content || '').slice(0, 1800)}`,
            });
            lastChannel = target;
            sent = true;
          }
          break;
        }
        case 'forumAction': {
          const target = resolveForumPost(guild, output.post, output.channel, channel, lastChannel);
          if (!target?.send) {
            if (channel?.send) await channel.send({ content: 'Aucun post de forum trouvé. Vérifie le nom du post ou utilise ce bloc dans un post.' }).catch(() => {});
            break;
          }
          if (output.action === 'close') {
            const reason = String(output.reason || 'Post fermé par le staff.').slice(0, 200);
            await sendInChunks((chunk) => target.send(chunk), { content: String(output.content || '🔒 Post fermé.') }).catch(() => {});
            if (target.setLocked) await target.setLocked(true, reason).catch(() => {});
            if (target.setArchived) await target.setArchived(true, reason).catch(() => {});
          } else {
            lastMessage = await sendInChunks((chunk) => target.send(chunk), { content: String(output.content || ' ') });
            lastChannel = target;
            sent = true;
          }
          break;
        }
        case 'forumDelete': {
          const target = resolveForumPost(guild, output.post, output.channel, channel, lastChannel);
          if (!target?.messages) {
            log(runtime, 'warn', 'Bloc suppression forum : post introuvable.');
            break;
          }
          const ref = String(output.message || '').trim();
          let targetMessage = null;
          if (!ref || ref.toLowerCase() === 'last' || ref.toLowerCase() === 'dernier') {
            if (lastMessage?.channelId === target.id) targetMessage = lastMessage;
            if (!targetMessage) {
              const recent = await target.messages.fetch({ limit: 1 }).catch(() => null);
              targetMessage = recent?.first() || null;
            }
          } else if (/^\d{17,20}$/.test(ref)) {
            targetMessage = await target.messages.fetch(ref).catch(() => null);
          } else {
            const recent = await target.messages.fetch({ limit: 50 }).catch(() => null);
            targetMessage = recent?.find((entry) => String(entry.content || '').toLowerCase().includes(ref.toLowerCase())) || null;
          }
          if (!targetMessage) {
            log(runtime, 'warn', `Bloc suppression forum : message « ${ref || 'dernier'} » introuvable.`);
            break;
          }
          await targetMessage.delete().catch((error) => log(runtime, 'warn', `Bloc suppression forum : ${error.message}`));
          break;
        }
        case 'ai': {
          const target = channelOf(output.channel) || runChannel;
          if (!target) break;
          const text = output.text || 'Je n’ai pas pu générer de réponse.';
          lastMessage = await sendInChunks((chunk) => target.send(chunk), { content: String(text), allowedMentions: { parse: [] } });
          lastChannel = target;
          sent = true;
          break;
        }
        case 'image': {
          const target = channelOf(output.channel) || runChannel;
          if (target && output.url) {
            lastMessage = await target.send({ content: output.url });
            lastChannel = target;
            sent = true;
          }
          break;
        }
        case 'music': {
          if (!guild) break;
          if (output.action === 'stop') {
            const stoppedMusic = stopMusicSession(guild.id);
            if (interaction && !interaction.replied && !interaction.deferred) {
              await interaction.reply({ content: stoppedMusic ? 'Musique arrêtée.' : 'Aucune musique en cours.', ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (channel?.send) {
              await channel.send({ content: stoppedMusic ? 'Musique arrêtée.' : 'Aucune musique en cours.' }).catch(() => {});
            }
            break;
          }
          const url = String(output.url || '').trim();
          if (!url) {
            if (interaction && !interaction.replied && !interaction.deferred) {
              await interaction.reply({ content: 'Ajoute une URL audio directe au bloc Musique.', ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (channel?.send) {
              await channel.send({ content: 'Ajoute une URL audio directe au bloc Musique.' }).catch(() => {});
            }
            break;
          }
          if (output.mode === 'personal') {
            const content = `🎵 ${output.title ? `**${String(output.title).slice(0, 100)}** — ` : ''}${url}`;
            if (interaction && !interaction.replied && !interaction.deferred) {
              await replyInteractionInChunks(interaction, { content }, { ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (user?.send) {
              await user.send({ content }).catch(() => {});
            } else if (channel?.send) {
              await channel.send({ content: user ? `<@${user.id}> ${content}` : content }).catch(() => {});
            }
            break;
          }
          const voiceChannel = channelOf(output.channel) || member?.voice?.channel;
          if (!voiceChannel || ![ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(voiceChannel.type)) {
            if (interaction && !interaction.replied && !interaction.deferred) {
              await interaction.reply({ content: 'Rejoins d’abord un salon vocal, ou choisis un salon vocal dans le bloc.', ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (channel?.send) {
              await channel.send({ content: 'Rejoins d’abord un salon vocal, ou choisis un salon vocal dans le bloc.' }).catch(() => {});
            }
            break;
          }
          try {
            const voice = await import('@discordjs/voice');
            stopMusicSession(guild.id);
            const connection = voice.joinVoiceChannel({
              channelId: voiceChannel.id,
              guildId: guild.id,
              adapterCreator: guild.voiceAdapterCreator,
              selfDeaf: true,
            });
            const player = voice.createAudioPlayer();
            const volumePct = Number(output.volume);
            const volume = Math.min(2, Math.max(0, (Number.isFinite(volumePct) ? volumePct : 80) / 100));
            const makeResource = async () => {
              const response = await safeFetch(url);
              if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
              const resource = voice.createAudioResource(Readable.fromWeb(response.body), { inlineVolume: true, inputType: voice.StreamType.Arbitrary });
              resource.volume?.setVolume(volume);
              return resource;
            };
            const session = { player, connection, stopped: false, loop: Boolean(output.loop), url, volume };
            musicSessions.set(guild.id, session);
            connection.subscribe(player);
            player.play(await makeResource());
            player.on(voice.AudioPlayerStatus.Idle, () => {
              if (session.stopped) return;
              if (session.loop) {
                makeResource().then((resource) => player.play(resource)).catch(() => stopMusicSession(guild.id));
              } else {
                stopMusicSession(guild.id);
              }
            });
            player.on('error', () => stopMusicSession(guild.id));
            const notice = `🎶 **${String(output.title || 'Musique').slice(0, 100)}** en lecture dans ${voiceChannel}.`;
            if (interaction && !interaction.replied && !interaction.deferred) {
              await interaction.reply({ content: notice, ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (channel?.send) {
              lastMessage = await channel.send({ content: notice }).catch(() => null);
              sent = Boolean(lastMessage);
            }
          } catch (error) {
            stopMusicSession(guild.id);
            log(runtime, 'warn', `Bloc musique : ${error.message}`);
            if (interaction && !interaction.replied && !interaction.deferred) {
              await interaction.reply({ content: `Impossible de lancer la musique : ${error.message}`, ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (channel?.send) {
              await channel.send({ content: `Impossible de lancer la musique : ${error.message}` }).catch(() => {});
            }
          }
          break;
        }
        case 'poll': {
          const options = [...new Set((output.options || []).map((option) => String(option).trim()).filter(Boolean))]
            .slice(0, POLL_MAX_OPTIONS)
            .map((option) => option.slice(0, 80));
          const targets = [channelOf(output.channel), channel]
            .filter((entry) => entry && typeof entry.send === 'function')
            .filter((entry, index, list) => list.indexOf(entry) === index);
          if (!targets.length) {
            log(runtime, 'warn', `Bloc « poll » ignoré : aucun salon disponible pour le bloc ${output.blockId || '?'}.`);
            break;
          }
          if (options.length < 2) {
            log(runtime, 'warn', `Bloc « poll » ignoré : il faut au moins 2 options (bloc ${output.blockId || '?'}).`);
            await targets[0].send({ content: '⚠️ **Sondage** : ajoute au moins 2 options dans le bloc.' }).catch(() => {});
            break;
          }
          const hours = Math.min(Math.max(Number(output.duration) || 24, 1), 168);
          const createdAt = Date.now();
          const poll = {
            flowId: flow.id,
            blockId: output.blockId || '',
            botId: bot.id,
            guildId: guild?.id || '',
            channelId: targets[0].id,
            question: String(output.question || 'Sondage').slice(0, 300),
            options,
            multiple: Boolean(output.multiple),
            votes: {},
            createdAt,
            endsAt: createdAt + hours * 3600000,
          };
          let delivered = null;
          for (const entry of targets) {
            try {
              delivered = await entry.send(pollPayload(poll));
              lastChannel = entry;
              break;
            } catch (error) {
              log(runtime, 'warn', `Sondage : envoi impossible dans #${entry.name || entry.id} (${error.message}).`);
            }
          }
          if (!delivered) {
            log(runtime, 'warn', 'Sondage non envoyé : aucun salon accessible par le bot.');
            break;
          }
          lastMessage = delivered;
          poll.channelId = delivered.channelId || poll.channelId;
          if (!bot.polls || typeof bot.polls !== 'object') bot.polls = {};
          bot.polls[delivered.id] = poll;
          prunePolls(bot);
          persist();
          sent = true;
          break;
        }
        case 'signup': {
          // Salon d'envoi = « post du membre » : le post est créé, puis les menus y sont publiés.
          const wantsPost = String(output.channel || '').trim() === POST_CHANNEL;
          let target = wantsPost ? null : (resolveChannel(guild, output.channel, 'text') || runChannel);
          if (!wantsPost && output.channel && !resolveChannel(guild, output.channel, 'text')) {
            const other = channelOf(output.channel);
            if (other) {
              log(runtime, 'warn', `Bloc « inscription » : « ${output.channel} » est un ${channelKindOf(other)}, choisis-le dans le champ Salon forum.`);
            }
          }
          if (target) runChannel = target;
          const options = (output.options || [])
            .map((option) => String(option || '').trim())
            .filter(Boolean)
            .slice(0, SIGNUP_MAX_OPTIONS);
          const variants = (output.variants || []).map((variant) => String(variant || '').trim()).filter(Boolean).slice(0, 25);
          if (!wantsPost && (!target || typeof target.send !== 'function')) {
            log(
              runtime,
              'warn',
              target
                ? `Bloc « inscription » : « ${output.channel} » est un forum (${channelKindOf(target)}), choisis-le dans le champ Salon forum et garde un salon texte comme Salon d’envoi.`
                : `Bloc « inscription » ignoré : aucun salon disponible pour le bloc ${output.blockId || '?'}.`,
            );
            break;
          }
          if (!options.length || !variants.length) {
            log(runtime, 'warn', `Bloc « inscription » ignoré : options ou variantes manquantes (bloc ${output.blockId || '?'}).`);
            break;
          }
          const ping = resolveSignupPing(guild, output.ping);
          const signup = {
            flowId: flow.id,
            blockId: output.blockId || '',
            botId: bot.id,
            guildId: guild?.id || '',
            channelId: target?.id || '',
            title: String(output.title || 'Inscription').slice(0, 200),
            description: String(output.description || '').slice(0, 600),
            ping: ping.text,
            options: options.map((option) => option.slice(0, 100)),
            variants: variants.map((variant) => variant.slice(0, 100)),
            info: String(output.info || '').slice(0, 1500),
            answers: {},
            messages: [],
            closeNext: output.closeNext || null,
            answerNext: output.answerNext || null,
            postNext: output.postNext || null,
            forumChannel: output.forumChannel || '',
            forumTitle: output.forumTitle || '',
            compact: Boolean(output.compact),
            closed: false,
            createdAt: Date.now(),
          };
          if (wantsPost) {
            const signupUser = member?.user || interaction?.user || null;
            const forum = resolveChannel(guild, output.forumChannel, 'forum');
            if (!signupUser?.id || !forum) {
              log(
                runtime,
                'warn',
                `Bloc « inscription » : Salon d’envoi « post du membre » sans ${signupUser?.id ? 'Salon forum' : 'membre (déclenche le flux par un bouton ou un formulaire)'} (bloc ${output.blockId || '?'}).`,
              );
              break;
            }
            const userName = member?.displayName || signupUser.globalName || signupUser.username || 'Membre';
            await syncSignupPost({ bot, guild, flow, signup, userId: signupUser.id, userName });
            target = await fetchSignupThread(guild, signup, signupUser.id);
            if (!target) {
              log(runtime, 'warn', `Bloc « inscription » : post non créé dans #${forum.name || forum.id}.`);
              break;
            }
            signup.channelId = target.id;
          }
          if (!target || typeof target.send !== 'function') {
            log(runtime, 'warn', `Bloc « inscription » : aucun salon pour publier les menus (bloc ${output.blockId || '?'}).`);
            break;
          }
          const delivered = await target
            .send({ ...signupPayload(signup), allowedMentions: ping.allowedMentions })
            .catch((error) => {
              log(runtime, 'warn', `Inscription : envoi impossible dans #${target.name || target.id} (${error.message}).`);
              return null;
            });
          if (!delivered) break;
          lastMessage = delivered;
          lastChannel = target;
          signup.channelId = delivered.channelId || signup.channelId;
          signup.messages = [delivered.id];
          for (let page = 1; page < signupPages(signup); page += 1) {
            const payload = signupPayload(signup, page);
            const extra = await target
              .send({ ...payload, reply: { messageReference: delivered.id, failIfNotExists: false } })
              .catch(() => target.send(payload).catch(() => null));
            if (extra) signup.messages.push(extra.id);
          }
          if (output.forumChannel) {
            const forum = resolveChannel(guild, output.forumChannel, 'forum');
            log(
              runtime,
              forum ? 'info' : 'warn',
              forum
                ? `Inscription : post forum activé dans #${forum.name || forum.id} (bloc ${output.blockId}).`
                : `Inscription : salon forum « ${output.forumChannel} » introuvable (bloc ${output.blockId}).`,
            );
          } else {
            log(runtime, 'warn', `Inscription : aucun salon forum choisi dans le bloc ${output.blockId} — aucun post ne sera créé.`);
          }
          if (!bot.signups || typeof bot.signups !== 'object') bot.signups = {};
          bot.signups[delivered.id] = signup;
          pruneSignups(bot);
          persist();
          const signupUser = member?.user || interaction?.user || null;
          if (output.forumChannel && signupUser?.id) {
            const signupName = member?.displayName || signupUser.globalName || signupUser.username || 'Membre';
            pendingPostSyncs.push({ flow, signup, userId: signupUser.id, userName: signupName });
            persist();
            postChannel = (await fetchSignupThread(guild, signup, signupUser.id)) || postChannel;
          }
          sent = true;
          break;
        }
        case 'pages': {
          const target = channelOf(output.channel) || runChannel;
          const pages = Array.isArray(output.pages) ? output.pages.slice(0, 20) : [];
          if (!target || !pages.length) break;
          const ttl = Math.min(Math.max(Number(output.timeout) || 180, 10), 3600);
          rememberPending(
            pendingPages,
            `${flow.id}:${output.blockId}`,
            {
              flowId: flow.id,
              blockId: output.blockId,
              botId: bot.id,
              index: 0,
              pages,
              config: {
                color: output.color,
                footer: output.footer,
                showIndicator: output.showIndicator,
                prevLabel: output.prevLabel,
                nextLabel: output.nextLabel,
                useSelect: output.useSelect,
                selectPlaceholder: output.selectPlaceholder,
              },
            },
            ttl,
          );
          const pageMessage = await target.send(pagesPayload(flow.id, output.blockId, output, pages, 0));
          lastMessage = pageMessage;
          lastChannel = target;
          sent = true;
          const pageTimer = setTimeout(() => {
            pageMessage.edit({ components: [] }).catch(() => {});
          }, ttl * 1000);
          pageTimer.unref?.();
          break;
        }
        case 'hierarchy': {
          const target = channelOf(output.channel) || runChannel;
          const pageDefs = (Array.isArray(output.pages) && output.pages.length ? output.pages : [])
            .map((page) => ({
              title: String(page?.title || ''),
              roles: (Array.isArray(page?.roles) ? page.roles : []).map(String).filter(Boolean),
            }))
            .filter((page) => page.roles.length);
          if (!target || !guild || !pageDefs.length) break;
          const entries = await collectHierarchyEntries(guild, [...new Set(pageDefs.flatMap((page) => page.roles))]);
          const byName = new Map(entries.map((entry) => [String(entry.role).toLowerCase(), entry]));
          const { pages } = buildHierarchyPages(pageDefs.map((page) => ({
            title: page.title,
            roles: page.roles.map((name) => byName.get(name.toLowerCase()) || { role: name, roleId: '', members: [] }),
          })));
          if (!pages.length) break;
          const board = {
            id: `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
            guildId: guild.id,
            channelId: target.id,
            messageId: '',
            flowId: flow.id,
            blockId: output.blockId,
            pages: pageDefs,
            roles: pageDefs.flatMap((page) => page.roles),
            title: output.title,
            color: output.color,
            footer: output.footer,
            showCount: output.showCount,
            allowRemove: output.allowRemove,
            refreshMinutes: output.refreshMinutes,
            createdAt: Date.now(),
            lastRefreshAt: Date.now(),
          };
          const boardMessage = await target.send(hierarchyPayload(board, pages, 0));
          board.messageId = boardMessage.id;
          const store = hierarchyBoards(bot);
          const previous = store.findIndex((entry) => entry.flowId === flow.id && entry.blockId === output.blockId && entry.channelId === target.id);
          if (previous >= 0) store.splice(previous, 1);
          store.push(board);
          while (store.length > HIERARCHY_MAX_BOARDS) store.shift();
          persist();
          lastMessage = boardMessage;
          lastChannel = target;
          sent = true;
          break;
        }
        case 'select': {
          const target = channelOf(output.channel) || runChannel;
          const options = [...new Set((output.options || []).map((option) => String(option).trim()).filter(Boolean))].slice(0, 25);
          if (!target || !options.length) break;
          const min = Math.min(Math.max(Number(output.min) || 1, 1), options.length);
          const max = Math.min(Math.max(Number(output.max) || 1, min), options.length);
          const menu = new StringSelectMenuBuilder()
            .setCustomId(`kfsel:${flow.id}:${output.blockId}`)
            .setPlaceholder(String(output.placeholder || 'Choisissez…').slice(0, 150))
            .setMinValues(min)
            .setMaxValues(max)
            .addOptions(
              options.map((option, index) => {
                const builder = new StringSelectMenuOptionBuilder()
                  .setLabel(String(option).slice(0, 100))
                  .setValue(String(option).slice(0, 100));
                const description = String((output.optionDescriptions || [])[index] || '').slice(0, 100);
                if (description) builder.setDescription(description);
                const emoji = String((output.optionEmojis || [])[index] || '').trim();
                if (emoji) {
                  try {
                    builder.setEmoji(emoji);
                  } catch {
                    /* emoji invalide : l'option reste utilisable sans emoji */
                  }
                }
                return builder;
              }),
            );
          rememberPending(
            pendingSelects,
            pendingKey(flow.id, output.blockId, user?.id),
            {
              flowId: flow.id,
              blockId: output.blockId,
              next: output.next,
              options,
              optionTargets: output.optionTargets || [],
              vars: result.variables,
              botId: bot.id,
              userId: user?.id,
              channelId: channel?.id,
            },
            900,
          );
          lastMessage = await target.send({ components: [new ActionRowBuilder().addComponents(menu)] });
          lastChannel = target;
          sent = true;
          break;
        }
        case 'modal': {
          const target = channelOf(output.channel) || runChannel;
          const sourceBlock = (flow.blocks || []).find((entry) => entry.id === output.blockId) || {};
          const modalBlock = {
            id: output.blockId,
            title: output.title || sourceBlock.title,
            fields: sourceBlock.fields || output.fields || [],
          };
          const { modal } = buildModal(flow, modalBlock, 0, guild);
          rememberPending(
            pendingModals,
            pendingKey(flow.id, output.blockId, user?.id),
            {
              flowId: flow.id,
              blockId: output.blockId,
              next: output.next,
              vars: result.variables,
              values: {},
              page: 0,
              botId: bot.id,
              userId: user?.id,
              channelId: channel?.id,
            },
            1800,
          );
          if (interaction && !interaction.replied && !interaction.deferred) {
            try {
              await interaction.showModal(modal);
              formShown = true;
              interactionUsed = true;
              sent = true;
              break;
            } catch (error) {
              log(runtime, 'warn', `Formulaire direct impossible : ${error.message}. Repli sur un bouton.`);
            }
          }
          if (!target) break;
          const openButton = new ButtonBuilder()
            .setCustomId(`kfmodal:${flow.id}:${output.blockId}`)
            .setLabel('Ouvrir le formulaire')
            .setStyle(ButtonStyle.Primary);
          lastMessage = await target.send({
            content: `**${String(output.title || 'Formulaire').slice(0, 200)}**`,
            components: [new ActionRowBuilder().addComponents(openButton)],
          });
          lastChannel = target;
          sent = true;
          break;
        }
        case 'giveaway': {
          const target = channelOf(output.channel) || runChannel;
          if (!target) break;
          const duration = Math.min(Math.max(Number(output.duration) || 24, 1), 720);
          const endsAt = Math.floor(Date.now() / 1000) + duration * 3600;
          const emoji = String(output.emoji || '🎉');
          const embed = new EmbedBuilder()
            .setTitle(`🎉 Giveaway — ${String(output.prize || 'Lot à gagner').slice(0, 200)}`)
            .setDescription(
              `Réagis avec ${emoji} pour participer !\nFin : <t:${endsAt}:R>\nGagnant(s) : **${Number(output.winners) || 1}**`,
            )
            .setColor(0x7c5cff)
            .setTimestamp();
          lastMessage = await target.send({ embeds: [embed] });
          await lastMessage.react(emoji).catch(() => {});
          scheduleGiveaway({
            message: lastMessage,
            channel: target,
            prize: output.prize,
            winners: output.winners,
            emoji,
            duration,
          });
          lastChannel = target;
          sent = true;
          break;
        }
        case 'leaderboard': {
          const target = channelOf(output.channel) || runChannel;
          if (!target) {
            log(runtime, 'warn', `Bloc « classement » ignoré : salon introuvable (bloc ${output.blockId || '?'}).`);
            break;
          }
          const entries = Array.isArray(output.entries) ? output.entries : [];
          const names = new Map();
          const missing = [];
          for (const item of entries) {
            const member = guild?.members?.cache?.get?.(item.id);
            const name = member?.displayName || member?.user?.globalName || member?.user?.username;
            if (name) names.set(item.id, name);
            else if (guild?.members?.fetch) missing.push(item.id);
          }
          if (missing.length) {
            await Promise.all(
              missing.map((id) =>
                guild.members
                  .fetch(id)
                  .then((member) => {
                    const name = member?.displayName || member?.user?.globalName || member?.user?.username;
                    if (name) names.set(id, name);
                  })
                  .catch(() => null),
              ),
            );
          }
          const medals = ['🥇', '🥈', '🥉'];
          const lines = entries.map((item) => {
            const fallback = /^\d{17,20}$/.test(item.id) ? `Membre inconnu (…${item.id.slice(-4)})` : item.id;
            const name = names.get(item.id) || fallback;
            return `${medals[item.rank - 1] || `**${item.rank}.**`} ${name} — **${item.value}**`;
          });
          const color = Number.parseInt(String(output.color || '').replace('#', ''), 16);
          const embed = new EmbedBuilder()
            .setColor(Number.isFinite(color) ? color : 0x7c5cff)
            .setTitle(String(output.title || 'Classement').slice(0, 250))
            .setDescription((lines.join('\n') || String(output.emptyText || 'Aucune valeur enregistrée.')).slice(0, 4000))
            .setFooter({ text: `${Number(output.total) || entries.length} participant(s)` })
            .setTimestamp();
          lastMessage = await target.send({ embeds: [embed] });
          lastChannel = target;
          sent = true;
          break;
        }
        case 'event': {
          const target = channelOf(output.channel) || runChannel;
          if (!target) {
            log(runtime, 'warn', `Bloc « événement » ignoré : salon introuvable (bloc ${output.blockId || '?'}).`);
            break;
          }
          const start = Number(output.timestamp) || 0;
          const color = Number.parseInt(String(output.color || '').replace('#', ''), 16);
          const embed = new EmbedBuilder()
            .setColor(Number.isFinite(color) ? color : 0x7c5cff)
            .setTitle(`${output.variant === 'rendez-vous' ? '📅' : '📣'} ${String(output.title || 'Événement').slice(0, 250)}`)
            .setTimestamp();
          if (output.description) embed.setDescription(String(output.description).slice(0, 4000));
          if (output.image) embed.setImage(output.image);
          if (output.footer) embed.setFooter({ text: String(output.footer).slice(0, 2000) });
          if (start) embed.addFields({ name: 'Quand', value: `<t:${start}:F> · <t:${start}:R>`, inline: false });
          const role = output.pingRole ? resolveRole(guild, output.pingRole) : null;
          const payload = { embeds: [embed], allowedMentions: { parse: ['roles'] } };
          if (role) payload.content = `<@&${role.id}>`;
          lastMessage = await target.send(payload);
          lastChannel = target;
          sent = true;
          break;
        }
        case 'await': {
          const target = lastMessage || message;
          const timeout = Math.min(Math.max(Number(output.timeout) || 60, 5), 3600);
          rememberPending(
            pendingAwaits,
            pendingKey(flow.id, output.blockId, user?.id),
            {
              flowId: flow.id,
              blockId: output.blockId,
              next: output.next,
              vars: result.variables,
              botId: bot.id,
              userId: user?.id,
              channelId: channel?.id,
              messageId: target?.id || null,
              kind: output.interaction,
            },
            timeout,
          );
          if (output.interaction === 'button') {
            const row = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId(`kfawait:${flow.id}:${output.blockId}`)
                .setLabel('Continuer')
                .setStyle(ButtonStyle.Primary),
            );
            lastMessage = await channel.send({ content: 'Clique sur **Continuer** pour poursuivre le flux.', components: [row] });
            lastChannel = channel;
            sent = true;
          } else if (output.interaction === 'reaction') {
            if (!target) {
              lastMessage = await channel.send({ content: 'Réagis avec ✅ pour poursuivre le flux.' });
              lastChannel = channel;
            }
            const reactionTarget = lastMessage || target;
            if (reactionTarget) await reactionTarget.react('✅').catch(() => {});
            sent = sent || Boolean(reactionTarget);
          } else {
            lastMessage = await channel.send({ content: 'Envoie un message pour poursuivre le flux.' });
            lastChannel = channel;
            sent = true;
          }
          break;
        }
        case 'captcha': {
          const target = channelOf(output.channel) || runChannel;
          if (!target) break;
          const timeout = Math.min(Math.max(Number(output.timeout) || 120, 10), 3600);
          rememberPending(
            pendingCaptchas,
            pendingKey(flow.id, output.blockId, user?.id),
            {
              flowId: flow.id,
              blockId: output.blockId,
              next: output.next,
              vars: result.variables,
              botId: bot.id,
              userId: user?.id,
              channelId: channel?.id,
              role: output.role,
            },
            timeout,
          );
          if (output.mode === 'modal' && interaction && !interaction.replied && !interaction.deferred) {
            try {
              await interaction.showModal(buildCaptchaModal(flow, { id: output.blockId }));
              interactionUsed = true;
              sent = true;
              break;
            } catch (error) {
              log(runtime, 'warn', `Vérification modale impossible : ${error.message}. Repli sur un bouton.`);
            }
          }
          const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(output.mode === 'modal' ? `kfcaptchamodal:${flow.id}:${output.blockId}` : `kfcaptcha:${flow.id}:${output.blockId}`)
              .setLabel(output.mode === 'modal' ? 'Ouvrir la vérification' : 'Je ne suis pas un robot')
              .setEmoji('✅')
              .setStyle(ButtonStyle.Success),
          );
          lastMessage = await target.send({
            content: `**Vérification**\n${output.mode === 'modal' ? 'Ouvre le formulaire et écris **OK** pour confirmer.' : 'Clique sur le bouton ci-dessous pour confirmer que tu es humain.'} Tu as ${timeout} secondes.`,
            components: [row],
          });
          lastChannel = target;
          sent = true;
          break;
        }
        case 'ticket': {
          if (!guild) break;
          if (output.action === 'open') {
            const created = await createTicketChannel({
              bot,
              guild,
              member,
              user,
              config: {
                category: output.category,
                reason: output.reason,
                staffRole: output.staffRole,
                staffRoles: output.staffRoles,
                deniedRoles: output.deniedRoles,
                logChannel: output.logChannel,
                welcomeMessage: output.welcomeMessage,
                maxOpen: output.maxOpen,
                namePrefix: output.namePrefix,
                buttons: output.buttons || [],
                flowId: output.flowId || flow.id,
                blockId: output.blockId || block.id,
              },
              source: 'flux',
            }).catch((error) => ({ ok: false, error: `Impossible de créer le ticket : ${error.message}` }));
            if (created.ok) {
              lastChannel = created.channel;
              lastMessage = null;
              sent = true;
              if (Array.isArray(output.buttons) && output.buttons.length) {
                rememberPending(
                  pendingButtons,
                  pendingKey(output.flowId || flow.id, output.blockId || block.id, user?.id),
                  { vars: result.variables },
                  3600,
                );
              }
            } else if (interaction && !interaction.replied && !interaction.deferred) {
              await interaction.reply({ content: created.error, ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else {
              await channel?.send?.({ content: created.error }).catch(() => {});
            }
          } else if (output.action === 'claim') {
            if (channel?.setTopic) {
              await channel.setTopic(`Ticket réclamé par ${user?.tag || user?.username || 'staff'}`).catch(() => {});
            }
            await channel?.send?.({ content: `✅ Ticket réclamé par ${user ? `<@${user.id}>` : 'le staff'}.` }).catch(() => {});
          } else if (output.action === 'close') {
            const meta = ticketMeta.get(channel?.id) || {};
            await channel?.send?.({ content: `🔒 Ticket fermé par ${user ? `<@${user.id}>` : 'le staff'}. Suppression dans 3 secondes…` }).catch(() => {});
            await sendLog(
              guild,
              bot,
              `🔒 Ticket fermé par ${user?.tag || user?.username || 'staff'} · #${channel?.name || 'ticket'}`,
              ticketLogChannel(bot, meta),
            );
            if (channel?.id) ticketMeta.delete(channel.id);
            const closing = channel;
            const timer = setTimeout(() => {
              if (closing?.delete) closing.delete('Ticket fermé — KyllBot Studio').catch(() => {});
            }, 3000);
            timer.unref?.();
          }
          break;
        }
        case 'var':
          if (output.databaseAction === 'set' && output.databaseKey) {
            setFlowDatabaseValue(bot, output.databaseKey, output.value);
            persist();
          } else if (output.databaseAction === 'delete' && output.databaseKey) {
            if (deleteFlowDatabaseKeys(bot, output.databaseKey)) persist();
          }
          break;
        case 'automationRun': {
          const automationType = String(output.automationType || '').trim();
          if (!automationType) break;
          const count = await runTriggeredFlows({
            bot,
            ws,
            type: 'automation',
            guild,
            member,
            channel,
            message,
            interaction: null,
            match: automationType,
            vars: { automation: automationType, automationLabel: automationType },
          });
          if (output.notify !== false) log(runtime, 'info', `Automatisation « ${automationType} » déclenchée par un flux (${count} réaction(s)).`);
          break;
        }
        case 'accountCheck': {
          if (!output.pass) {
            const target = channelOf(output.channel) || runChannel;
            const content = String(output.text || '🚫 Ton compte ne remplit pas les conditions.');
            if (interaction && !interaction.replied && !interaction.deferred) {
              await replyInteractionInChunks(interaction, { content }, { ephemeral: true }).catch(() => {});
              interactionUsed = true;
            } else if (target?.send) {
              await sendInChunks((chunk) => target.send(chunk), { content, allowedMentions: { users: user?.id ? [user.id] : [] } }).catch(() => {});
            }
            if (output.stop) stopped = true;
          }
          break;
        }
        case 'moderation': {
          const action = output.action || 'warn';
          const targetMember = output.target ? await resolveMember(guild, output.target) : member;
          const targetChannel = channelOf(output.channel) || runChannel;
          const reason = String(output.reason || 'KyllBot Studio').slice(0, 500);
          const unitMs = output.durationUnit === 'days' ? 86400000 : output.durationUnit === 'hours' ? 3600000 : 60000;
          const durationMs = Math.min(Math.max(1, Number(output.duration) || 10) * unitMs, 28 * 86400000);
          let detail = '';
          try {
            switch (action) {
              case 'warn':
                detail = 'avertissement envoyé';
                break;
              case 'timeout':
                if (!targetMember) throw new Error('membre introuvable');
                await targetMember.timeout(durationMs, reason);
                detail = `exclusion de ${formatDuration(durationMs)}`;
                break;
              case 'untimeout':
                if (!targetMember) throw new Error('membre introuvable');
                await targetMember.timeout(null, reason);
                detail = 'exclusion retirée';
                break;
              case 'kick':
                if (!targetMember) throw new Error('membre introuvable');
                await targetMember.kick(reason);
                detail = 'membre expulsé';
                break;
              case 'ban':
                if (!targetMember) throw new Error('membre introuvable');
                await targetMember.ban({ reason, deleteMessageSeconds: Math.min((Number(output.deleteDays) || 0) * 86400, 604800) });
                detail = 'membre banni';
                break;
              case 'softban':
                if (!targetMember) throw new Error('membre introuvable');
                await targetMember.ban({ reason, deleteMessageSeconds: 604800 });
                await guild.members.unban(targetMember.id, reason).catch(() => {});
                detail = 'softban appliqué';
                break;
              case 'unban': {
                let id = String(output.target || '').match(/\d{17,20}/)?.[0];
                if (!id) {
                  const needle = String(output.target || '').replace(/^@/, '').trim().toLowerCase();
                  const bans = await guild.bans.fetch().catch(() => null);
                  const found = bans?.find(
                    (entry) => entry.user.username.toLowerCase() === needle || entry.user.tag.toLowerCase() === needle,
                  );
                  id = found?.user.id;
                }
                if (!id) throw new Error('identifiant introuvable');
                await guild.members.unban(id, reason);
                detail = 'membre débanni';
                break;
              }
              case 'purge': {
                if (!targetChannel?.bulkDelete) throw new Error('salon introuvable');
                const messages = await targetChannel.messages.fetch({ limit: Math.min(100, Math.max(1, Number(output.amount) || 10)) });
                await targetChannel.bulkDelete(messages, true);
                detail = `${messages.size} message(s) supprimé(s)`;
                break;
              }
              case 'slowmode':
                if (!targetChannel?.setRateLimitPerUser) throw new Error('salon introuvable');
                await targetChannel.setRateLimitPerUser(Math.min(21600, Math.max(0, Number(output.seconds) || 0)), reason);
                detail = `ralenti à ${Number(output.seconds) || 0} s`;
                break;
              case 'lock':
              case 'unlock':
                if (!targetChannel?.permissionOverwrites) throw new Error('salon introuvable');
                await targetChannel.permissionOverwrites.edit(guild.roles.everyone, {
                  SendMessages: action === 'unlock' ? null : false,
                });
                detail = action === 'lock' ? 'salon verrouillé' : 'salon déverrouillé';
                break;
              case 'roleAdd':
              case 'roleRemove': {
                const roles = resolveRoleList(guild, output.role);
                if (!roles.length || !targetMember) throw new Error('rôle ou membre introuvable');
                for (const role of roles) {
                  if (action === 'roleAdd') await targetMember.roles.add(role, reason);
                  else await targetMember.roles.remove(role, reason);
                }
                detail = `rôle ${roles.map((role) => role.name).join(', ')} ${action === 'roleAdd' ? 'ajouté' : 'retiré'}`;
                break;
              }
              case 'nickname':
                if (!targetMember) throw new Error('membre introuvable');
                await targetMember.setNickname(String(output.nickname || '').slice(0, 32), reason);
                detail = 'pseudo modifié';
                break;
              case 'voiceMute':
              case 'voiceUnmute':
              case 'voiceDeafen':
              case 'voiceUndeafen':
                if (!targetMember?.voice) throw new Error('membre introuvable');
                if (action === 'voiceMute') await targetMember.voice.setMute(true, reason);
                if (action === 'voiceUnmute') await targetMember.voice.setMute(false, reason);
                if (action === 'voiceDeafen') await targetMember.voice.setDeaf(true, reason);
                if (action === 'voiceUndeafen') await targetMember.voice.setDeaf(false, reason);
                detail = 'état vocal modifié';
                break;
              case 'voiceMove': {
                const voiceChannel = channelOf(output.channel);
                if (!targetMember?.voice || !voiceChannel) throw new Error('salon vocal introuvable');
                await targetMember.voice.setChannel(voiceChannel);
                detail = 'membre déplacé';
                break;
              }
              case 'dm':
                if (!targetMember) throw new Error('membre introuvable');
                await sendInChunks((chunk) => targetMember.send(chunk), { content: String(output.notifyMessage || output.reason || 'Message du staff') }).catch(() => {});
                detail = 'message privé envoyé';
                break;
              case 'log':
                detail = String(output.evidence || reason).slice(0, 500);
                break;
              default:
                detail = action;
            }
            if (output.notify !== false && targetMember && ['warn', 'timeout', 'kick', 'ban', 'softban'].includes(action)) {
              const notify = String(output.notifyMessage || 'Tu as reçu une sanction : {{reason}}').replaceAll('{{reason}}', reason);
              await sendInChunks((chunk) => targetMember.send(chunk), { content: notify }).catch(() => {});
            }
            await sendLog(guild, bot, `🛡️ **${action}** · ${targetMember?.user?.tag || output.target || user?.tag || 'membre'} · ${detail}${reason ? ` · raison : ${reason}` : ''}`, output.logChannel);
            if (action !== 'log' && output.logChannel && targetChannel?.send) {
              await targetChannel.send({ content: `🛡️ ${action} : ${detail}` }).catch(() => {});
            }
            result.variables.moderation_ok = true;
            result.variables.moderation_action = action;
          } catch (error) {
            result.variables.moderation_ok = false;
            result.variables.moderation_error = error.message;
            if (targetChannel?.send) await targetChannel.send({ content: `⚠️ Modération impossible : ${error.message}` }).catch(() => {});
          }
          break;
        }
        case 'timeout':
          if (member && Number(output.duration) > 0) {
            await member.timeout(Math.min(Number(output.duration), 40320) * 60000, output.reason || 'KyllBot Studio');
          }
          break;
        case 'kick':
          if (member) await member.kick(output.reason || 'KyllBot Studio');
          break;
        case 'ban':
          if (member) {
            await member.ban({
              reason: output.reason || 'KyllBot Studio',
              deleteMessageSeconds: Math.min((Number(output.deleteDays) || 0) * 86400, 604800),
            });
          }
          break;
        case 'nickname':
          if (member && output.nickname) await member.setNickname(String(output.nickname).slice(0, 32), 'KyllBot Studio');
          break;
        case 'move': {
          const target = channelOf(output.channel);
          if (!target || ![ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(target.type)) break;
          const who = String(output.member || '').trim();
          const victim = who ? await resolveMember(guild, who) : member;
          if (victim?.voice) await victim.voice.setChannel(target);
          break;
        }
        case 'invite': {
          let url = '';
          if (output.action === 'view') {
            const raw = String(output.invite || '').trim();
            if (!raw) break;
            url = /^https?:\/\//i.test(raw) ? raw : `https://discord.gg/${raw.replace(/^\/+/, '')}`;
          } else {
            const target = channelOf(output.channel) || runChannel;
            if (!target?.createInvite) break;
            const invite = await target.createInvite({
              maxUses: Number(output.maxUses) || 0,
              maxAge: (Number(output.maxAge) || 0) * 3600,
              temporary: Boolean(output.temporary),
              reason: 'KyllBot Studio',
            });
            url = invite.url;
          }
          if (output.variable) result.variables[output.variable] = url;
          const message = String(output.message || 'Invitation : {{invite}}').replace(/\{\{invite\}\}/g, url);
          if (output.delivery === 'dm') {
            if (member) await sendInChunks((chunk) => member.send(chunk), { content: message }).catch(() => {});
          } else if (output.delivery !== 'none') {
            const sendTarget = channelOf(output.channel) || runChannel;
            if (sendTarget?.send) await sendInChunks((chunk) => sendTarget.send(chunk), { content: message });
          }
          sent = true;
          break;
        }
        case 'channel':
          if (guild) {
            const parent = resolveCategory(guild, output.category);
            lastChannel = await guild.channels.create({
              name: String(output.name || 'salon').slice(0, 90),
              type:
                output.channelKind === 'voice'
                  ? ChannelType.GuildVoice
                  : output.channelKind === 'forum'
                    ? ChannelType.GuildForum
                    : ChannelType.GuildText,
              parent: parent?.id || undefined,
              topic: output.topic || undefined,
              nsfw: Boolean(output.nsfw),
              rateLimitPerUser: Number(output.slowmode) || 0,
            });
            rememberCreatedChannel(bot, lastChannel, parent, output);
            persist();
          }
          break;
        case 'stop':
          stopped = true;
          break;
        default:
          log(runtime, 'warn', `Bloc « ${output.kind} » non exécuté en mode réel.`);
      }
      if (lastMessage && lastMessage !== messageBefore && output.blockId) {
        sentByBlock.set(output.blockId, lastMessage);
        rememberSentMessage(bot.id, flow.id, output.blockId, user?.id || interaction?.user?.id || '', lastMessage);
      }
    } catch (error) {
      log(runtime, 'error', `Bloc « ${output.kind} » : ${error.message}`);
    }
    if (stopped) break;
  }
  if (!formShown) {
    for (const pending of pendingPostSyncs) {
      const current = pending.signup;
      if (!current) continue;
      if (current.posts?.[pending.userId]) {
        await runSignupPostCreatedFlow({ bot, ws, flow: pending.flow, guild, member, interaction, signup: current, userName: pending.userName, last: {}, depth: depth + 1 });
      } else {
        await syncSignupPostAndRun({
          bot,
          ws,
          flow: pending.flow,
          guild,
          member,
          interaction,
          signup: current,
          userId: pending.userId,
          userName: pending.userName,
          last: {},
          depth: depth + 1,
        });
      }
    }
  }
  return { outputs: result.outputs, trace: result.trace, sent, interactionUsed };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchKeyword(trigger, content) {
  const keyword = String(trigger?.keyword || '').trim();
  if (!keyword) return false;
  const haystack = String(content || '').toLowerCase();
  const needle = keyword.toLowerCase();
  if (trigger.match === 'exact') return haystack.trim() === needle;
  if (trigger.match === 'startsWith') return haystack.startsWith(needle);
  // Un mot-clé très court (« ia », « bot »…) doit être un mot entier, sinon il
  // déclenche sur « spécial », « robot »… et le bot répond à tout.
  if (needle.length <= 3 && /^[\p{L}\p{N}]+$/u.test(needle)) {
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(needle)}($|[^\\p{L}\\p{N}])`, 'u');
    return pattern.test(haystack);
  }
  return haystack.includes(needle);
}

// Un flux à mot-clé limité à un salon (« dans #général ») ne répond que là.
function triggerChannelAllows(trigger, channel) {
  const raw = String(trigger?.channel || '').trim().replace(/^#/, '');
  if (!raw) return true;
  if (!channel) return false;
  if (String(channel.id) === raw) return true;
  return String(channel.name || '').toLowerCase() === raw.toLowerCase();
}

function matchReaction(trigger, emoji) {
  const expected = String(trigger?.emoji || '').trim();
  if (!expected) return false;
  return String(emoji || '').toLowerCase() === expected.toLowerCase();
}

async function runTriggeredFlows({ bot, ws, type, guild, member, channel, message, interaction, match, vars = {} }) {
  const guildId = String(guild?.id || '').trim();
  const flows = (bot.flows || []).filter(
    (flow) =>
      flow.enabled !== false &&
      flow.trigger?.type === type &&
      (!guildId || itemMatchesGuild(bot, flow, guildId)),
  );
  let count = 0;
  for (const flow of flows) {
    if (type === 'keyword' && !matchKeyword(flow.trigger, message?.content || '')) continue;
    if (type === 'keyword' && !triggerChannelAllows(flow.trigger, channel)) continue;
    if (type === 'reaction' && !matchReaction(flow.trigger, match)) continue;
    if (type === 'automation' && flow.trigger?.automationType && flow.trigger.automationType !== match) continue;
    const runKey = flow.id || flow.name;
    if (runKey && activeFlowRuns.has(runKey)) continue;
    if (runKey) activeFlowRuns.add(runKey);
    try {
      await executeFlow({ bot, ws, flow, guild, member, channel, message, interaction, vars });
      bumpFlow(ws, bot, flow, `discord:${type}`, member?.user || interaction?.user);
      count += 1;
    } finally {
      if (runKey) activeFlowRuns.delete(runKey);
    }
  }
  return count;
}

export async function runAutomationTrigger(botId, automationType, extraVars = {}, automation = null) {
  const context = getBotContext(botId);
  if (!context) return { count: 0 };
  const { ws, bot } = context;
  const runtime = ensureRuntime(botId);
  const server = automation ? resolveDiscordServer(bot.discord, automation.serverId) : activeDiscordServer(bot.discord);
  const guild =
    runtime.client?.guilds?.cache?.get(server?.guildId || bot.discord?.guildId) ||
    runtime.client?.guilds?.cache?.first() ||
    null;
  if (automationType === 'ticketPanel' && automation) {
    const sent = await sendTicketPanel(bot, guild, automation);
    return { count: sent ? 1 : 0 };
  }
  if (automationType === 'reactionRoles' && automation) {
    const sent = await sendRolePanel(bot, guild, automation);
    return { count: sent ? 1 : 0 };
  }
  const count = await runTriggeredFlows({
    bot,
    ws,
    type: 'automation',
    guild,
    member: null,
    channel: guild?.systemChannel || null,
    message: null,
    interaction: null,
    match: automationType,
    vars: { automation: automationType, ...extraVars },
  });
  return { count };
}

async function memberFromInteraction(interaction) {
  if (interaction.member?.roles?.cache) return interaction.member;
  if (!interaction.guild) return null;
  return interaction.guild.members.cache.get(interaction.user.id) || (await interaction.guild.members.fetch(interaction.user.id).catch(() => null));
}

async function handleInteraction(botId, interaction) {
  const context = getBotContext(botId);
  if (!context) return;
  const { ws, bot } = context;
  const member = await memberFromInteraction(interaction);
  const channel = interaction.channel;
  const guild = interaction.guild;

  if (interaction.isButton() && interaction.customId.startsWith('kfticket:')) {
    await handleTicketButton(bot, interaction, guild, member);
    return;
  }

  if (interaction.isButton() && interaction.customId.startsWith('kfrole:')) {
    await handleRoleButton(bot, interaction, guild, member);
    return;
  }

  if (interaction.isChatInputCommand()) {
    const commandName = normalizeCommandName(interaction.commandName);
    const command = (bot.commands || []).find(
      (entry) =>
        normalizeCommandName(entry.name) === commandName &&
        entry.enabled !== false &&
        itemMatchesGuild(bot, entry, interaction.guildId),
    );
    const slashFlows = (bot.flows || []).filter(
      (flow) =>
        flow.enabled !== false &&
        flow.trigger?.type === 'slash' &&
        normalizeCommandName(flow.trigger?.command) === commandName &&
        itemMatchesGuild(bot, flow, interaction.guildId),
    );
    const pingFlows = (bot.flows || []).filter(
      (flow) =>
        flow.enabled !== false &&
        flow.trigger?.type === 'ping' &&
        normalizeCommandName(flow.trigger?.command) === commandName &&
        itemMatchesGuild(bot, flow, interaction.guildId),
    );
    const commandFlows = [...slashFlows, ...pingFlows];
    const slashScript = findScriptForCommand(bot, commandName);
    if (slashScript) {
      await runSlashScript(botId, bot, slashScript, interaction, { guild, channel, member });
      return;
    }
    if (!command && !commandFlows.length) {
      await interaction.reply({ content: 'Cette commande n’est pas active sur ce serveur.', ephemeral: true });
      return;
    }
    if (command) {
      const remaining = cooldownRemaining(bot.id, interaction.user.id, command.name, command.cooldown);
      if (remaining > 0) {
        await interaction.reply({ content: `Patiente encore ${remaining}s avant de réutiliser /${command.name}.`, ephemeral: true });
        return;
      }
      await replyInteractionInChunks(interaction, commandPayload(command, { guild, member, interaction, client: ensureRuntime(botId).client }));
      bumpCommand(ws, bot, command, 'discord:slash', interaction.user);
    } else if (commandFlows.length) {
      // Deferring kills the window in which a modal can be opened, so flows with a form stay undeferred.
      const hasModal = commandFlows.some((entry) => (entry.blocks || []).some((item) => item.type === 'modal'));
      if (!hasModal) {
        // Acknowledge immediately so a flow that only sends channel messages does not leave the slash command hanging.
        await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
    let flowUsedInteraction = false;
    let flowSent = false;
    for (const flow of commandFlows) {
      const mention = flow.trigger?.type === 'ping' ? pingMentionFor(flow.trigger, interaction, guild) : '';
      const result = await executeFlow({
        bot,
        ws,
        flow: mention ? withPingMention(flow, mention) : flow,
        guild,
        member,
        channel,
        message: null,
        interaction,
        vars: mention ? { ping: mention } : {},
      });
      if (result?.interactionUsed) flowUsedInteraction = true;
      if (result?.sent) flowSent = true;
      bumpFlow(ws, bot, flow, `discord:${flow.trigger?.type === 'ping' ? 'ping' : 'slash'}`, interaction.user);
    }
    if (!command && commandFlows.length && !flowUsedInteraction) {
      if (interaction.deferred) {
        if (flowSent) await interaction.deleteReply().catch(() => {});
        else await interaction.editReply({ content: 'Flux exécuté.' }).catch(() => {});
      } else if (!interaction.replied) {
        await interaction.reply({ content: 'Flux exécuté.', ephemeral: true }).catch(() => {});
      }
    }
    return;
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('kfpagesel:')) {
    const [, flowId, blockId] = interaction.customId.split(':');
    const pending = peekPending(pendingPages, `${flowId}:${blockId}`);
    if (!pending) {
      await interaction.reply({ content: 'Ces pages ont expiré. Relance la commande pour les rouvrir.', ephemeral: true }).catch(() => {});
      return;
    }
    const index = Number((interaction.values || [])[0]) || 0;
    pending.index = index;
    await interaction.update(pagesPayload(flowId, blockId, pending.config, pending.pages, index)).catch(() => {});
    return;
  }

  if (interaction.isUserSelectMenu() && interaction.customId.startsWith('kfhierdel:')) {
    const [, boardId, rawIndex] = interaction.customId.split(':');
    const found = findHierarchyBoard(boardId);
    if (!found) {
      await interaction.reply({ content: 'Ce tableau de hiérarchie n’existe plus.', ephemeral: true }).catch(() => {});
      return;
    }
    if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageRoles)) {
      await interaction.reply({ content: 'Il faut la permission « Gérer les rôles » pour retirer quelqu’un.', ephemeral: true }).catch(() => {});
      return;
    }
    const index = Math.max(0, Number(rawIndex) || 0);
    const rendered = await renderHierarchyBoard(found.board, index);
    const page = rendered?.pages?.[index];
    const memberIds = (interaction.values || []).map(String).filter(Boolean).slice(0, 10);
    if (!page || !memberIds.length) {
      await interaction.reply({ content: 'Cette page n’est plus disponible, actualise le tableau.', ephemeral: true }).catch(() => {});
      return;
    }
    const roles = [];
    const seenRoles = new Set();
    for (const section of page.sections || []) {
      if (!section.roleId || seenRoles.has(section.roleId)) continue;
      seenRoles.add(section.roleId);
      roles.push({ id: section.roleId, name: section.role });
    }
    if (!roles.length) {
      await interaction.reply({ content: 'Aucun rôle de cette page ne peut être retiré, actualise le tableau.', ephemeral: true }).catch(() => {});
      return;
    }
    rememberPending(
      pendingHierarchyRoles,
      `${boardId}:${interaction.user.id}`,
      { boardId, memberIds, index, roles },
      180,
    );
    await interaction.reply({
      content: `Quels rôles retirer à ${memberIds.map((id) => `<@${id}>`).join(', ')} ?`,
      ephemeral: true,
      components: [new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`kfhierrole:${boardId}:${index}`.slice(0, 100))
          .setPlaceholder('Choisir le ou les rôles…')
          .setMinValues(1)
          .setMaxValues(roles.length)
          .addOptions(roles.slice(0, 25).map((role) => ({
            label: String(role.name || role.id).slice(0, 100),
            value: role.id,
          }))),
      )],
    }).catch(() => {});
    return;
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('kfhierrole:')) {
    const [, boardId] = interaction.customId.split(':');
    const pending = takePending(pendingHierarchyRoles, `${boardId}:${interaction.user.id}`);
    if (!pending) {
      await interaction.reply({ content: 'Ce choix a expiré, recommence depuis le tableau.', ephemeral: true }).catch(() => {});
      return;
    }
    const selected = new Set((interaction.values || []).map(String));
    const roles = (pending.roles || []).filter((role) => selected.has(role.id));
    if (!roles.length) {
      await interaction.reply({ content: 'Choisis au moins un rôle.', ephemeral: true }).catch(() => {});
      return;
    }
    rememberPending(
      pendingHierarchy,
      `${boardId}:${interaction.user.id}`,
      { boardId, memberIds: pending.memberIds, index: pending.index, roles },
      180,
    );
    await interaction.update({
      content: `Retirer ${pending.memberIds.map((id) => `<@${id}>`).join(', ')} ${roles.length > 1 ? 'des rôles' : 'du rôle'} ${roles.map((role) => `**${role.name}**`).join(', ')} ?`,
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`kfhierok:${boardId}`.slice(0, 100))
          .setLabel('Confirmer')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`kfhierko:${boardId}`.slice(0, 100))
          .setLabel('Annuler')
          .setStyle(ButtonStyle.Secondary),
      )],
    }).catch(() => {});
    return;
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('kfans:')) {
    const [, flowId, blockId, rawOption] = interaction.customId.split(':');
    const signup = findSignup(bot, { messageId: interaction.message?.id, flowId, blockId });
    if (!signup) {
      await interaction.reply({ content: 'Cette inscription n’est plus disponible.', ephemeral: true }).catch(() => {});
      return;
    }
    if (signup.closed) {
      await interaction.reply({ content: 'Les résultats sont terminés, les menus sont fermés.', ephemeral: true }).catch(() => {});
      return;
    }
    const userName = member?.displayName || interaction.user?.globalName || interaction.user?.username || 'Membre';
    const result = setSignupAnswer(signup, {
      userId: interaction.user?.id,
      userName,
      optionIndex: Number(rawOption),
      variantIndex: Number(interaction.values?.[0]),
    });
    if (!result) {
      await interaction.reply({ content: 'Ce choix n’existe plus.', ephemeral: true }).catch(() => {});
      return;
    }
    persist();
    if (isFreeTextVariant(result.variant) && !String(result.note || '').trim()) {
      await interaction
        .showModal(signupNoteModal(flowId, blockId, signup.answers?.[interaction.user?.id]?.note || ''))
        .catch(() => {});
      return;
    }
    const page = signupPageOf(signup, Number(rawOption));
    await interaction.update(signupPayload(signup, page)).catch(() => {});
    if (page > 0) {
      const mainId = signup.messages?.[0];
      const main = mainId && mainId !== interaction.message?.id
        ? await interaction.channel?.messages?.fetch?.(mainId).catch(() => null)
        : null;
      await main?.edit?.(signupPayload(signup, 0)).catch(() => {});
    }
    let extra = '';
    if (isFreeTextVariant(result.variant)) {
      const posted = await publishSignupNote({
        channel: interaction.channel,
        userName,
        option: result.option,
        variant: result.variant,
        note: result.note,
      });
      extra = posted ? ' · texte publié dans le salon 📣' : '';
    }
    const answerFlow = (bot.flows || []).find((entry) => entry.id === flowId);
    await syncSignupPostAndRun({
      bot, ws, flow: answerFlow, guild, member, interaction, signup, userId: interaction.user?.id, userName,
      last: { option: result.option, variant: result.variant },
    });
    persist();
    await runSignupAnswerFlow({
      bot, ws, flow: answerFlow, guild, member, channel: interaction.channel, interaction, signup, userName,
      last: { option: result.option, variant: result.variant },
    });
    await interaction
      .followUp({ content: `**${result.option}** : ${result.variant} ✅${extra}`, ephemeral: true })
      .catch(() => {});
    return;
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('kfsel:')) {
    const [, flowId, blockId] = interaction.customId.split(':');
    const flow = (bot.flows || []).find((entry) => entry.id === flowId);
    if (!flow) {
      await interaction.reply({ content: 'Ce menu n’est plus relié à un flux actif.', ephemeral: true });
      return;
    }
    const block = (flow.blocks || []).find((entry) => entry.id === blockId);
    const pending = takePending(pendingSelects, pendingKey(flowId, blockId, interaction.user.id));
    const values = Array.isArray(interaction.values) ? interaction.values : [];
    const chosen = values[0] || '';
    const chosenAll = values.join('\n');
    const vars = {
      ...(pending?.vars || {}),
      selection: chosenAll,
      select: chosen,
      choix: chosenAll,
      option: chosenAll,
      variante: chosenAll,
      reponse: chosenAll,
      reponses: chosenAll,
      interaction: 'select',
    };
    const fallbackActive = block ? activeSelectOptions(block) : [];
    const pendingOptions =
      Array.isArray(pending?.options) && pending.options.length
        ? pending.options
        : fallbackActive.map((option) => option.label);
    const pendingTargets =
      Array.isArray(pending?.optionTargets) && pending.optionTargets.length
        ? pending.optionTargets
        : fallbackActive.map((option) => option.target);
    const selectedIndex = pendingOptions.indexOf(values[0]);
    const optionTarget = selectedIndex >= 0 ? pendingTargets[selectedIndex] : null;
    const nextBlock = optionTarget || pending?.next || block?.next;
    if (!nextBlock) {
      await interaction.reply({ content: `Choix enregistré :\n**${values.join('\n')}**`, ephemeral: true }).catch(() => {});
      return;
    }
    const privateRun = Boolean(pending?.dmOnly);
    const runContext = privateRun ? { guild, member } : await resolveRunContext({ bot, guild, member, interaction, context: pending });
    const result = await executeFlow({
      bot,
      ws,
      flow,
      guild: runContext.guild,
      member: runContext.member,
      channel,
      message: null,
      interaction,
      startBlock: nextBlock,
      vars,
      dmOnly: privateRun,
    });
    bumpFlow(ws, bot, flow, 'discord:select', interaction.user);
    if (!result.interactionUsed && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: `Choix enregistré :\n**${values.join('\n')}**`, ephemeral: true }).catch(() => {});
    }
    return;
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('kfmodalsubmit:')) {
    const [, flowId, blockId, rawPage] = interaction.customId.split(':');
    const flow = (bot.flows || []).find((entry) => entry.id === flowId);
    const block = flow?.blocks?.find((entry) => entry.id === blockId);
    if (!flow || !block) {
      await interaction.reply({ content: 'Ce formulaire n’est plus relié à un flux actif.', ephemeral: true });
      return;
    }
    const pending = takePending(pendingModals, pendingKey(flowId, blockId, interaction.user.id));
    if (!pending) {
      await interaction.reply({ content: 'Ce formulaire a expiré. Relance le flux pour recommencer.', ephemeral: true });
      return;
    }
    const { fields, page, pages } = modalPage(block, rawPage);
    const values = { ...(pending.values || {}) };
    for (const field of fields) {
      let value = '';
      let idValue = '';
      let nameValue = '';
      if (field.type === 'select') {
        value = (interaction.fields.getStringSelectValues(field.customId) || []).join('\n');
      } else if (field.type === 'multi') {
        value = (interaction.fields.getCheckboxGroup(field.customId) || []).join('\n');
      } else if (field.type === 'checkbox') {
        value = (interaction.fields.getCheckboxGroup(field.customId) || []).length ? 'Oui' : 'Non';
      } else if (field.type === 'role') {
        const roles = readSelected(interaction, 'role', field.customId);
        value = roles.length ? roles.map((role) => `<@&${role.id}>`).join(', ') : readText(interaction, field.customId);
        idValue = roles.map((role) => role.id).join(', ');
        nameValue = roles.map((role) => role.name).join(', ');
      } else if (field.type === 'channel') {
        const channels = readSelected(interaction, 'channel', field.customId);
        value = channels.length ? channels.map((channel) => `<#${channel.id}>`).join(', ') : readText(interaction, field.customId);
        idValue = channels.map((channel) => channel.id).join(', ');
        nameValue = channels.map((channel) => channel.name).join(', ');
      } else if (field.type === 'audience') {
        const [picked] = readValues(interaction, field.customId);
        if (picked === 'everyone') {
          value = '@everyone';
          idValue = 'everyone';
          nameValue = 'Tout le monde';
        } else if (String(picked || '').startsWith('role:')) {
          const roleId = String(picked).slice(5);
          const role = guild?.roles?.cache?.get?.(roleId);
          value = `<@&${roleId}>`;
          idValue = roleId;
          nameValue = role?.name || 'Rôle';
        }
      } else if (field.type === 'user') {
        const selected = interaction.fields.getSelectedUsers(field.customId);
        const users = selected ? [...selected.values()] : [];
        value = users.map((user) => `<@${user.id}>`).join(', ');
        idValue = users.map((user) => user.id).join(', ');
        nameValue = users.map((user) => user.globalName || user.username).join(', ');
      } else {
        value = interaction.fields.getTextInputValue(field.customId) || '';
      }
      const keys = modalVariableKeys(block, field);
      for (const key of keys) values[key] = value;
      if (field.type === 'role' || field.type === 'user' || field.type === 'channel' || field.type === 'audience') {
        for (const key of keys) {
          values[`${key}_id`] = idValue;
          values[`${key}_name`] = nameValue;
          values[`${key}_mention`] = value;
        }
      }
    }
    if (page + 1 < pages) {
      const nextPage = page + 1;
      rememberPending(
        pendingModals,
        pendingKey(flowId, blockId, interaction.user.id),
        {
          ...pending,
          values,
          page: nextPage,
          botId: bot.id,
          userId: interaction.user.id,
          channelId: interaction.channelId,
        },
        1800,
      );
      // discord.js n'expose pas showModal() sur une interaction de formulaire :
      // on enchaîne les pages avec un bouton éphémère.
      await advanceModalPage({
        interaction,
        flow,
        block,
        nextPage,
        pages,
        guild,
        onWarn: (message) => log(runtime, 'warn', message),
      }).catch((error) => log(runtime, 'warn', `Formulaire page ${nextPage + 1} : ${error.message}`));
      return;
    }
    const vars = {
      ...(pending.vars || {}),
      ...values,
      interaction: 'form',
      form_title: block.title || 'Formulaire',
    };
    const nextBlock = pending.next || block.next;
    if (!nextBlock) {
      await interaction.reply({ content: 'Formulaire reçu ✅', ephemeral: true }).catch(() => {});
      return;
    }
    let result;
    try {
      result = await executeFlow({
        bot,
        ws,
        flow,
        guild,
        member,
        channel,
        message: null,
        interaction,
        startBlock: nextBlock,
        vars,
      });
    } catch (error) {
      log(runtime, 'error', `Formulaire : suite du flux impossible (${error.message}).`);
      if (!interaction.replied && !interaction.deferred) {
        await interaction
          .reply({ content: `Formulaire reçu ✅ mais la suite du flux a échoué : ${error.message}`, ephemeral: true })
          .catch(() => {});
      }
      return;
    }
    bumpFlow(ws, bot, flow, 'discord:modal', interaction.user);
    if (!result.interactionUsed && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: 'Formulaire reçu ✅', ephemeral: true }).catch(() => {});
    }
    return;
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('kfservicepenaltysubmit:')) {
    const [, flowId, blockId] = interaction.customId.split(':');
    const flow = (bot.flows || []).find((entry) => entry.id === flowId);
    const block = flow?.blocks?.find((entry) => entry.id === blockId);
    if (!flow || !block) {
      await interaction.reply({ content: 'Ce formulaire de pénalité n’est plus relié à un flux actif.', ephemeral: true });
      return;
    }
    const pending = takePending(pendingServicePenalties, pendingKey(flowId, blockId, interaction.user.id));
    const selected = interaction.fields.getSelectedUsers('member');
    const targetUser = selected ? [...selected.values()][0] : null;
    const penaltyMs = parseDurationInput(interaction.fields.getTextInputValue('duration'));
    if (!targetUser || !penaltyMs) {
      await interaction.reply({
        content: 'Durée invalide. Utilise par exemple `30`, `30 min`, `1 h 30`, `90 min` ou `2 jours`.',
        ephemeral: true,
      });
      return;
    }
    const { tokens } = addServicePenalty(
      bot,
      interaction.guild?.id || interaction.guildId || 'dm',
      { id: targetUser.id, name: targetUser.globalName || targetUser.username },
      penaltyMs,
    );
    persist();
    const nextBlock = pending?.next || block.next;
    if (!nextBlock) {
      const text = applyServiceTokens(
        block.penaltyText || '✅ Pénalité de {{penalty_added}} ajoutée à {{member}}.',
        tokens,
      );
      await replyInteractionInChunks(interaction, { content: text }, { ephemeral: true }).catch(() => {});
      return;
    }
    const vars = {
      ...(pending?.vars || {}),
      member: tokens.member,
      member_id: targetUser.id,
      member_name: tokens.member_name,
      member_mention: tokens.member_mention,
      service: tokens.service,
      penalty: tokens.penalty,
      total: tokens.total,
      penalty_added: tokens.penalty_added,
      period: tokens.period,
      reset: tokens.reset,
    };
    const result = await executeFlow({
      bot,
      ws,
      flow,
      guild: interaction.guild,
      member,
      channel,
      message: null,
      interaction,
      startBlock: nextBlock,
      vars,
    });
    bumpFlow(ws, bot, flow, 'discord:service-penalty', interaction.user);
    if (!result.interactionUsed && !interaction.replied && !interaction.deferred) {
      const text = applyServiceTokens(
        block.penaltyText || '✅ Pénalité de {{penalty_added}} ajoutée à {{member}}.',
        tokens,
      );
      await replyInteractionInChunks(interaction, { content: text }, { ephemeral: true }).catch(() => {});
    }
    return;
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('kfcaptchasubmit:')) {
    const [, flowId, blockId] = interaction.customId.split(':');
    const flow = (bot.flows || []).find((entry) => entry.id === flowId);
    if (!flow) {
      await interaction.reply({ content: 'Cette vérification n’est plus reliée à un flux actif.', ephemeral: true });
      return;
    }
    const pending = takePending(pendingCaptchas, pendingKey(flowId, blockId, interaction.user.id));
    if (!pending) {
      await interaction.reply({ content: 'Cette vérification a expiré. Relance le flux.', ephemeral: true });
      return;
    }
    if (pending.role && guild && member) {
      const role = resolveRole(guild, pending.role);
      if (role) await member.roles.add(role, 'KyllBot Studio — vérification').catch(() => {});
    }
    const vars = {
      ...(pending.vars || {}),
      verified: 'oui',
      captcha: interaction.fields.getTextInputValue('captcha'),
    };
    if (!pending.next) {
      await interaction.reply({ content: 'Vérification réussie ✅', ephemeral: true }).catch(() => {});
      return;
    }
    const result = await executeFlow({
      bot,
      ws,
      flow,
      guild,
      member,
      channel,
      message: null,
      interaction,
      startBlock: pending.next,
      vars,
    });
    bumpFlow(ws, bot, flow, 'discord:captcha', interaction.user);
    if (!result.interactionUsed && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: 'Vérification réussie ✅', ephemeral: true }).catch(() => {});
    }
    return;
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('kfnotemodal:')) {
    const [, flowId, blockId] = interaction.customId.split(':');
    const signup = findSignup(bot, { messageId: interaction.message?.id, flowId, blockId });
    if (!signup) {
      await interaction.reply({ content: 'Cette inscription n’est plus disponible.', ephemeral: true }).catch(() => {});
      return;
    }
    if (signup.closed) {
      await interaction.reply({ content: 'Les résultats sont terminés.', ephemeral: true }).catch(() => {});
      return;
    }
    const userName = member?.displayName || interaction.user?.globalName || interaction.user?.username || 'Membre';
    const result = setSignupNote(signup, {
      userId: interaction.user?.id,
      userName,
      note: interaction.fields.getTextInputValue('note'),
    });
    if (!result) {
      await interaction.reply({ content: 'Enregistrement impossible.', ephemeral: true }).catch(() => {});
      return;
    }
    persist();
    const pick = signupFreeTextPick(signup, interaction.user?.id);
    const answerFlowForPost = (bot.flows || []).find((entry) => entry.id === flowId);
    await syncSignupPostAndRun({
      bot, ws, flow: answerFlowForPost, guild, member, interaction, signup, userId: interaction.user?.id, userName,
      last: pick ? { option: pick.option, variant: pick.variant } : {},
    });
    persist();
    const postOwner = signupPostOwner(signup, interaction.message?.id);
    const updated = postOwner
      ? signupPostPayload(signup, postOwner, signup.answers?.[postOwner]?.name || userName)
      : signupPayload(signup, 0);
    await interaction.update(updated).catch(() => {});
    const posted = pick?.note
      ? await publishSignupNote({
        channel: interaction.channel,
        userName,
        option: pick.option,
        variant: pick.variant,
        note: pick.note,
      })
      : false;
    const answerFlow = (bot.flows || []).find((entry) => entry.id === flowId);
    await runSignupAnswerFlow({
      bot, ws, flow: answerFlow, guild, member, channel: interaction.channel, interaction, signup, userName,
      last: pick ? { option: pick.option, variant: pick.variant } : {},
    });
    await interaction
      .followUp({
        content: `${result.note ? 'Note enregistrée ✅' : 'Note effacée ✅'}${posted ? ' · texte publié dans le salon 📣' : ''}`,
        ephemeral: true,
      })
      .catch(() => {});
    return;
  }

  if (interaction.isButton() && interaction.customId.startsWith('km:')) {
    const [, messageId, rawIndex] = interaction.customId.split(':');
    const saved = (bot.savedMessages || []).find((entry) => entry.id === messageId);
    const button = saved?.buttons?.[Number(rawIndex)];
    if (!saved || !button) {
      await interaction.reply({ content: 'Ce bouton n’est plus disponible.', ephemeral: true });
      return;
    }
    await replyInteractionInChunks(
      interaction,
      { content: String(button.response || 'Merci !') },
      { ephemeral: button.ephemeral !== false },
    ).catch(() => {});
    recordEvent(ws, 'message.button', {
      botId: bot.id,
      messageId: saved.id,
      buttonIndex: Number(rawIndex),
      userId: interaction.user?.id || null,
    });
    persist();
    return;
  }

  if (interaction.isButton()) {
    const [boardPrefix, boardArg, boardExtra] = interaction.customId.split(':');

    if (boardPrefix === 'kfhier' || boardPrefix === 'kfhierupd') {
      const found = findHierarchyBoard(boardArg);
      if (!found) {
        await interaction.reply({ content: 'Ce tableau de hiérarchie n’existe plus.', ephemeral: true }).catch(() => {});
        return;
      }
      const index = boardPrefix === 'kfhier' ? Number(boardExtra) || 0 : 0;
      const rendered = await renderHierarchyBoard(found.board, index);
      if (!rendered) {
        await interaction.reply({ content: 'Impossible d’actualiser pour le moment, réessaie dans un instant.', ephemeral: true }).catch(() => {});
        return;
      }
      found.board.lastRefreshAt = Date.now();
      persist();
      await interaction.update(rendered.payload).catch(() => {});
      return;
    }

    if (boardPrefix === 'kfhierko') {
      takePending(pendingHierarchy, `${boardArg}:${interaction.user.id}`);
      takePending(pendingHierarchyRoles, `${boardArg}:${interaction.user.id}`);
      await interaction.update({ content: 'Retrait annulé.', components: [] }).catch(() => {});
      return;
    }

    if (boardPrefix === 'kfhierok') {
      const pending = takePending(pendingHierarchy, `${boardArg}:${interaction.user.id}`);
      if (!pending) {
        await interaction.reply({ content: 'Cette confirmation a expiré, recommence depuis le menu.', ephemeral: true }).catch(() => {});
        return;
      }
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageRoles)) {
        await interaction.reply({ content: 'Il faut la permission « Gérer les rôles » pour retirer quelqu’un.', ephemeral: true }).catch(() => {});
        return;
      }
      await interaction.deferReply({ ephemeral: true }).catch(() => {});
      const found = findHierarchyBoard(pending.boardId);
      const memberIds = (pending.memberIds || (pending.memberId ? [pending.memberId] : [])).map(String);
      const roles = Array.isArray(pending.roles) && pending.roles.length
        ? pending.roles
        : (pending.roleId ? [{ id: pending.roleId, name: pending.roleName }] : []);
      if (!found || !memberIds.length || !roles.length) {
        await interaction.editReply({ content: 'Ce retrait n’est plus disponible, actualise le tableau.' }).catch(() => {});
        return;
      }
      const author = interaction.user.tag || interaction.user.username;
      let removed = 0;
      let failed = 0;
      const names = [];
      for (const memberId of memberIds) {
        const targetMember = await interaction.guild?.members.fetch(memberId).catch(() => null);
        if (!targetMember) {
          failed += 1;
          continue;
        }
        names.push(targetMember.displayName || targetMember.user?.username || 'Membre');
        for (const role of roles) {
          const ok = await targetMember.roles.remove(role.id, `Hiérarchie — retiré par ${author}`)
            .then(() => true)
            .catch((error) => {
              log(ensureRuntime(found.bot.id), 'warn', `Retrait du rôle impossible : ${error.message}`);
              return false;
            });
          if (ok) removed += 1;
          else failed += 1;
        }
      }
      await refreshHierarchyBoard(found.board, pending.index || 0).catch(() => {});
      const roleLabel = roles.map((role) => `**${role.name}**`).join(', ');
      const who = names.length ? names.map((name) => `**${name}**`).join(', ') : 'ce membre';
      if (!removed) {
        await interaction.editReply({ content: 'Je n’ai pas pu retirer ces rôles : vérifie que mon rôle est au-dessus de ceux visés.' }).catch(() => {});
        return;
      }
      await interaction.editReply({
        content: `✅ ${who} ${roles.length > 1 ? 'ont été retirés des rôles' : 'a été retiré du rôle'} ${roleLabel}.${failed ? ` (${failed} action(s) impossible(s))` : ''}`,
      }).catch(() => {});
      return;
    }

    const [prefix, flowId, blockId, rawIndex] = interaction.customId.split(':');
    const flow = (bot.flows || []).find((entry) => entry.id === flowId);
    if (!flow) {
      await interaction.reply({ content: 'Ce bouton n’est plus relié à un flux actif.', ephemeral: true });
      return;
    }

    if (prefix === 'kfmodal' || prefix === 'kfmodalnext') {
      const block = (flow.blocks || []).find((entry) => entry.id === blockId);
      if (!block) {
        await interaction.reply({ content: 'Ce formulaire n’est plus disponible.', ephemeral: true });
        return;
      }
      const pending = takePending(pendingModals, pendingKey(flowId, blockId, interaction.user.id));
      if (!pending && prefix === 'kfmodalnext') {
        await interaction.reply({ content: 'Ce formulaire a expiré. Relance le flux pour recommencer.', ephemeral: true });
        return;
      }
      const state = pending || { next: block.next, vars: {}, values: {}, page: 0 };
      const page = prefix === 'kfmodalnext' ? Number(rawIndex) || 0 : Number(state.page) || 0;
      rememberPending(
        pendingModals,
        pendingKey(flowId, blockId, interaction.user.id),
        {
          ...state,
          flowId,
          blockId,
          next: state.next || block.next,
          vars: state.vars || {},
          values: state.values || {},
          page,
          botId: bot.id,
          userId: interaction.user.id,
          channelId: interaction.channelId,
        },
        1800,
      );
      try {
        const { modal } = buildModal(flow, block, page, guild);
        await interaction.showModal(modal);
      } catch (error) {
        log(runtime, 'warn', `Formulaire page ${page + 1} : ${error.message}`);
        await interaction
          .reply({ content: `Impossible d’ouvrir la page ${page + 1} du formulaire : ${error.message}`, ephemeral: true })
          .catch(() => {});
      }
      return;
    }

    if (prefix === 'kfpage') {
      const pending = peekPending(pendingPages, `${flowId}:${blockId}`);
      if (!pending) {
        await interaction.reply({ content: 'Ces pages ont expiré. Relance la commande pour les rouvrir.', ephemeral: true }).catch(() => {});
        return;
      }
      const requested = Number(rawIndex);
      const index = Number.isFinite(requested) ? requested : pending.index || 0;
      pending.index = index;
      await interaction.update(pagesPayload(flowId, blockId, pending.config, pending.pages, index)).catch(() => {});
      return;
    }

    if (prefix === 'kfservicepenalty') {
      const block = (flow.blocks || []).find((entry) => entry.id === blockId);
      if (!block) {
        await interaction.reply({ content: 'Ce formulaire de pénalité n’est plus disponible.', ephemeral: true });
        return;
      }
      const pending = takePending(pendingServicePenalties, pendingKey(flowId, blockId, interaction.user.id));
      rememberPending(
        pendingServicePenalties,
        pendingKey(flowId, blockId, interaction.user.id),
        {
          flowId,
          blockId,
          next: pending?.next || block.next,
          vars: pending?.vars || {},
          botId: bot.id,
          userId: interaction.user.id,
          channelId: interaction.channelId,
        },
        900,
      );
      try {
        await interaction.showModal(buildServicePenaltyModal(flow, block));
      } catch (error) {
        await interaction.reply({ content: `Formulaire indisponible : ${error.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    if (prefix === 'kfawait') {
      const pending = takePendingAwait({
        botId: bot.id,
        flowId,
        blockId,
        userId: interaction.user.id,
        channelId: interaction.channelId,
        kind: 'button',
      });
      if (!pending) {
        await interaction.reply({ content: 'Cette attente a expiré. Relance le flux.', ephemeral: true });
        return;
      }
      if (!pending.next) {
        await interaction.reply({ content: 'Interaction reçue ✅', ephemeral: true }).catch(() => {});
        return;
      }
      const awaitClicker = member?.displayName || interaction.user?.globalName || interaction.user?.username || '';
      const result = await executeFlow({
        bot,
        ws,
        flow,
        guild,
        member,
        channel,
        message: null,
        interaction,
        startBlock: pending.next,
        vars: {
          ...(pending.vars || {}),
          interaction: 'await_button',
          button: 'Continuer',
          button_label: 'Continuer',
          button_value: 'Continuer',
          button_index: '1',
          clicker: awaitClicker,
          clicker_id: interaction.user?.id || '',
          clicker_mention: interaction.user?.id ? `<@${interaction.user.id}>` : '',
        },
      });
      bumpFlow(ws, bot, flow, 'discord:await', interaction.user);
      if (!result.interactionUsed && !interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: 'Interaction reçue ✅', ephemeral: true }).catch(() => {});
      }
      return;
    }

    if (prefix === 'kfcaptchamodal') {
      const block = (flow.blocks || []).find((entry) => entry.id === blockId);
      if (!block) {
        await interaction.reply({ content: 'Cette vérification n’est plus disponible.', ephemeral: true });
        return;
      }
      await interaction.showModal(buildCaptchaModal(flow, block));
      return;
    }

    if (prefix === 'kfcaptcha') {
      const pending = takePending(pendingCaptchas, pendingKey(flowId, blockId, interaction.user.id));
      if (!pending) {
        await interaction.reply({ content: 'Cette vérification a expiré. Relance le flux.', ephemeral: true });
        return;
      }
      if (pending.role && guild && member) {
        const role = resolveRole(guild, pending.role);
        if (role) await member.roles.add(role, 'KyllBot Studio — vérification').catch(() => {});
      }
      if (!pending.next) {
        await interaction.reply({ content: 'Vérification réussie ✅', ephemeral: true }).catch(() => {});
        return;
      }
      const result = await executeFlow({
        bot,
        ws,
        flow,
        guild,
        member,
        channel,
        message: null,
        interaction,
        startBlock: pending.next,
        vars: pending.vars || {},
      });
      bumpFlow(ws, bot, flow, 'discord:captcha', interaction.user);
      if (!result.interactionUsed && !interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: 'Vérification réussie ✅', ephemeral: true }).catch(() => {});
      }
      return;
    }

    if (prefix === 'kfpoll') {
      const poll = bot.polls?.[interaction.message?.id];
      if (!poll) {
        await interaction.reply({ content: 'Ce sondage n’est plus disponible.', ephemeral: true }).catch(() => {});
        return;
      }
      if (pollExpired(poll)) {
        await interaction.update(pollPayload(poll, { closed: true })).catch(() => {});
        await interaction
          .followUp({ content: 'Ce sondage est terminé, les votes sont fermés.', ephemeral: true })
          .catch(() => {});
        return;
      }
      const picks = castPollVote(poll, interaction.user?.id, Number(rawIndex));
      if (!picks) {
        await interaction.reply({ content: 'Cette option n’existe plus dans le sondage.', ephemeral: true }).catch(() => {});
        return;
      }
      persist();
      await interaction.update(pollPayload(poll)).catch(() => {});
      const label = poll.options[Number(rawIndex)];
      await interaction
        .followUp({
          content: picks.length ? `Vote enregistré : **${label}** ✅` : `Vote retiré : **${label}**`,
          ephemeral: true,
        })
        .catch(() => {});
      return;
    }

    if (prefix === 'kfnote') {
      const signup = findSignup(bot, { messageId: interaction.message?.id, flowId, blockId });
      if (!signup) {
        await interaction.reply({ content: 'Cette inscription n’est plus disponible.', ephemeral: true }).catch(() => {});
        return;
      }
      if (signup.closed) {
        await interaction.reply({ content: 'Les résultats sont terminés.', ephemeral: true }).catch(() => {});
        return;
      }
      const previous = signup.answers?.[interaction.user?.id]?.note || '';
      await interaction.showModal(signupNoteModal(flowId, blockId, previous)).catch(() => {});
      return;
    }

    if (prefix === 'kfclose') {
      const signup = findSignup(bot, { messageId: interaction.message?.id, flowId, blockId });
      if (!signup) {
        await interaction.reply({ content: 'Cette inscription n’est plus disponible.', ephemeral: true }).catch(() => {});
        return;
      }
      const permissions = member?.permissions;
      const staff = Boolean(
        permissions?.has?.(PermissionsBitField.Flags.Administrator)
        || permissions?.has?.(PermissionsBitField.Flags.ManageGuild)
        || permissions?.has?.(PermissionsBitField.Flags.ManageMessages),
      );
      if (!staff) {
        await interaction.reply({ content: 'Seul le staff peut terminer les résultats.', ephemeral: true }).catch(() => {});
        return;
      }
      if (!closeSignup(signup)) {
        await interaction.reply({ content: 'Les résultats sont déjà terminés.', ephemeral: true }).catch(() => {});
        return;
      }
      persist();
      await interaction.update(signupPayload(signup, 0)).catch(() => {});
      for (const messageId of (signup.messages || []).slice(1)) {
        const extra = await interaction.channel?.messages?.fetch?.(messageId).catch(() => null);
        await extra?.edit?.({ components: [] }).catch(() => {});
      }
      await interaction
        .followUp({ content: '🔒 Résultats terminés, les menus sont fermés.', ephemeral: true })
        .catch(() => {});
      const block = (flow.blocks || []).find((entry) => entry.id === signup.blockId);
      const nextId = block?.closeNext || signup.closeNext;
      const closeThread = await fetchSignupThread(guild, signup, interaction.user?.id);
      if (nextId) {
        await executeFlow({
          bot,
          ws,
          flow,
          guild,
          member,
          channel: closeThread || channel,
          message: null,
          interaction,
          startBlock: nextId,
          vars: {},
          postChannel: closeThread,
        });
        bumpFlow(ws, bot, flow, 'discord:signup-close', interaction.user);
      }
      return;
    }

    if (prefix === 'kfinfo') {
      const signup = findSignup(bot, { messageId: interaction.message?.id, flowId, blockId });
      if (!signup) {
        await interaction.reply({ content: 'Cette inscription n’est plus disponible.', ephemeral: true }).catch(() => {});
        return;
      }
      await interaction.reply({ ...signupInfoPayload(signup, interaction.user?.id), ephemeral: true }).catch(() => {});
      return;
    }

    if (prefix === 'kfsign') {
      await interaction
        .reply({
          content: 'Ce message utilise l’ancien format d’inscription : renvoie le bloc depuis le Studio pour profiter du nouveau menu.',
          ephemeral: true,
        })
        .catch(() => {});
      return;
    }

    if (prefix !== 'kf') return;
    const block = (flow.blocks || []).find((entry) => entry.id === blockId);
    const button = block?.buttons?.[Number(rawIndex)];
    if (!block || !button) {
      await interaction.reply({ content: 'Ce bouton n’est plus disponible.', ephemeral: true });
      return;
    }
    const targetFlow = button.target
      ? (bot.flows || []).find(
          (entry) => entry.id === button.target || String(entry.name || '').toLowerCase() === String(button.target).toLowerCase(),
        )
      : null;
    // Un bouton n'exécute que sa propre cible : sinon le flux repartirait dans les blocs suivants du message.
    const nextBlock = button.next || null;
    if (!targetFlow && !nextBlock) {
      await interaction.reply({ content: 'Ce bouton n’a pas encore d’action configurée.', ephemeral: true });
      return;
    }
    const executedFlow = targetFlow || flow;
    const clicker = member?.displayName || interaction.user?.globalName || interaction.user?.username || '';
    const buttonContext = peekPending(pendingButtons, pendingKey(flowId, blockId, interaction.user?.id));
    const privateRun = Boolean(buttonContext?.dmOnly);
    const runContext = privateRun ? { guild, member } : await resolveRunContext({ bot, guild, member, interaction, context: buttonContext });
    const buttonVars = {
      ...(buttonContext?.vars || {}),
      button: button.label || '',
      button_label: button.label || '',
      button_value: button.value || button.label || '',
      button_index: String(Number(rawIndex) + 1),
      choix: button.value || button.label || '',
      option: button.value || button.label || '',
      variante: button.value || button.label || '',
      reponse: button.value || button.label || '',
      reponses: button.value || button.label || '',
      interaction: 'button',
      clicker,
      clicker_id: interaction.user?.id || '',
      clicker_mention: interaction.user?.id ? `<@${interaction.user.id}>` : '',
    };
    const result = await executeFlow({
      bot,
      ws,
      flow: executedFlow,
      guild: runContext.guild,
      member: runContext.member,
      channel,
      message: null,
      interaction,
      startBlock: targetFlow ? undefined : nextBlock,
      vars: buttonVars,
      dmOnly: privateRun,
    });
    bumpFlow(ws, bot, executedFlow, targetFlow ? 'discord:button-flow' : 'discord:button', interaction.user);
    if (!result.interactionUsed && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: 'Action exécutée ✅', ephemeral: true }).catch(() => {});
    }
  }
}

function flowButtonRow(flow, blockId, buttons = []) {
  const row = new ActionRowBuilder();
  buttons.slice(0, 5).forEach((entry, index) => {
    const button = new ButtonBuilder().setLabel(String(entry.label || 'Bouton').slice(0, 80));
    if (entry.emoji) button.setEmoji(entry.emoji);
    if (entry.disabled) button.setDisabled(true);
    if (entry.url) {
      button.setStyle(ButtonStyle.Link).setURL(entry.url);
    } else {
      const style =
        entry.style === 'success'
          ? ButtonStyle.Success
          : entry.style === 'danger'
            ? ButtonStyle.Danger
            : entry.style === 'secondary'
              ? ButtonStyle.Secondary
              : ButtonStyle.Primary;
      button.setStyle(style).setCustomId(`kf:${flow.id}:${blockId}:${index}`.slice(0, 100));
    }
    row.addComponents(button);
  });
  return row;
}

function flowSelectRow(flow, blockId, options = [], placeholder = '', { min = 1, max = 1 } = {}) {
  const used = new Set();
  const items = options.slice(0, 25).map((label) => {
    const text = String(label).slice(0, 100);
    let value = text;
    let suffix = 2;
    while (used.has(value)) value = `${text.slice(0, 95)} (${suffix++})`;
    used.add(value);
    return { label: text, value };
  });
  const limit = Math.max(1, items.length);
  const lowest = Math.min(limit, Math.max(1, Number(min) || 1));
  const select = new StringSelectMenuBuilder()
    .setCustomId(`kfsel:${flow.id}:${blockId}`.slice(0, 100))
    .setPlaceholder(String(placeholder || 'Choisis une option…').slice(0, 150))
    .setMinValues(lowest)
    .setMaxValues(Math.min(limit, Math.max(lowest, Number(max) || 1)))
    .addOptions(items);
  return new ActionRowBuilder().addComponents(select);
}

async function sendLog(guild, bot, text, channelName = '') {
  const channel = resolveChannel(guild, channelName || bot.discord?.logChannel || 'logs');
  if (channel) await sendInChunks((chunk) => channel.send(chunk), { content: String(text) }).catch(() => {});
}


function enabledAutomation(bot, type, guild = null) {
  return (
    (bot.automations || []).find(
      (entry) => entry.enabled && entry.type === type && (!guild || itemMatchesGuild(bot, entry, guild.id)),
    ) || null
  );
}

function channelSnapshot(channel) {
  return {
    id: channel.id,
    name: channel.name,
    type: channel.type,
    parentId: channel.parentId || null,
    position: Number(channel.rawPosition) || 0,
    topic: channel.topic || '',
    nsfw: Boolean(channel.nsfw),
    rateLimitPerUser: Number(channel.rateLimitPerUser) || 0,
    permissionOverwrites: channel.permissionOverwrites?.cache
      ? [...channel.permissionOverwrites.cache.values()].map((overwrite) => ({
          id: overwrite.id,
          type: overwrite.type,
          allow: overwrite.allow.bitfield.toString(),
          deny: overwrite.deny.bitfield.toString(),
        }))
      : [],
  };
}

async function captureGuildSnapshot(guild, client, { messages = true } = {}) {
  const snapshot = {
    at: Date.now(),
    channels: [...guild.channels.cache.values()].map(channelSnapshot),
    roles: [...guild.roles.cache.values()]
      .filter((role) => role.id !== guild.id && !role.managed)
      .map((role) => ({
        id: role.id,
        name: role.name,
        color: role.color,
        hoist: role.hoist,
        mentionable: role.mentionable,
        permissions: role.permissions.bitfield.toString(),
        position: Number(role.rawPosition) || 0,
      })),
    messages: [],
  };
  if (messages) {
    const textChannels = [...guild.channels.cache.values()].filter((channel) => channel.isTextBased?.() && channel.viewable);
    for (const channel of textChannels.slice(0, 12)) {
      if (!channel.messages?.fetch) continue;
      const fetched = await channel.messages.fetch({ limit: 8 }).catch(() => null);
      if (!fetched) continue;
      for (const message of fetched.values()) {
        if (message.author?.id !== client.user?.id) continue;
        if (!message.content && !message.embeds?.length && !message.components?.length) continue;
        snapshot.messages.push({
          channelId: channel.id,
          content: message.content || '',
          embeds: message.embeds?.map((embed) => embed.toJSON()) || [],
          components: message.components?.map((component) => component.toJSON()) || [],
        });
        if (snapshot.messages.length >= 60) break;
      }
      if (snapshot.messages.length >= 60) break;
    }
  }
  return snapshot;
}

async function captureBotSnapshots(botId, client, { messages = true } = {}) {
  const context = getBotContext(botId);
  if (!context) return;
  const runtime = ensureRuntime(botId);
  for (const guild of client.guilds.cache.values()) {
    const snapshot = await captureGuildSnapshot(guild, client, { messages });
    runtime.snapshots.set(guild.id, snapshot);
  }
  log(runtime, 'info', `Sauvegarde anti-raid prête pour ${runtime.snapshots.size} serveur(s).`);
}

export async function refreshBotSnapshots(botId, { messages = true } = {}) {
  const runtime = ensureRuntime(botId);
  if (!runtime.client?.guilds?.cache?.size) return { ok: false, reason: 'Bot non connecté.' };
  await captureBotSnapshots(botId, runtime.client, { messages });
  return { ok: true, servers: runtime.snapshots.size };
}

async function repairGuild(guild, bot, runtime, { channels = true, roles = true, messages = true } = {}) {
  const snapshot = runtime.snapshots.get(guild.id);
  if (!snapshot) return { channels: 0, roles: 0, messages: 0, reason: 'Aucune sauvegarde disponible.' };
  const roleIdMap = new Map();
  const channelIdMap = new Map();
  let createdRoles = 0;
  let createdChannels = 0;
  let restoredMessages = 0;

  if (roles) {
    for (const entry of snapshot.roles) {
      if (guild.roles.cache.has(entry.id)) {
        roleIdMap.set(entry.id, entry.id);
        continue;
      }
      const created = await guild.roles
        .create({
          name: entry.name,
          color: entry.color,
          hoist: entry.hoist,
          mentionable: entry.mentionable,
          permissions: BigInt(entry.permissions || '0'),
          position: entry.position,
          reason: 'KyllBot Studio — réparation anti-raid',
        })
        .catch(() => null);
      if (created) {
        createdRoles += 1;
        roleIdMap.set(entry.id, created.id);
      }
    }
  }

  const overwritePayload = (entry) =>
    entry.permissionOverwrites
      .map((overwrite) => ({
        id: roleIdMap.get(overwrite.id) || overwrite.id,
        type: overwrite.type,
        allow: BigInt(overwrite.allow || '0'),
        deny: BigInt(overwrite.deny || '0'),
      }))
      .filter((overwrite) => overwrite.id);

  const categories = snapshot.channels.filter((entry) => entry.type === ChannelType.GuildCategory);
  for (const entry of categories) {
    if (guild.channels.cache.has(entry.id)) {
      channelIdMap.set(entry.id, entry.id);
      continue;
    }
    const created = await guild.channels
      .create({
        name: entry.name,
        type: ChannelType.GuildCategory,
        position: entry.position,
        permissionOverwrites: overwritePayload(entry),
        reason: 'KyllBot Studio — réparation anti-raid',
      })
      .catch(() => null);
    if (created) {
      createdChannels += 1;
      channelIdMap.set(entry.id, created.id);
    }
  }

  const restorableTypes = new Set([ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildForum, ChannelType.GuildAnnouncement]);
  for (const entry of snapshot.channels.filter((item) => restorableTypes.has(item.type))) {
    if (guild.channels.cache.has(entry.id)) {
      channelIdMap.set(entry.id, entry.id);
      continue;
    }
    const created = await guild.channels
      .create({
        name: entry.name,
        type: entry.type,
        parent: entry.parentId ? channelIdMap.get(entry.parentId) || null : null,
        topic: entry.topic || undefined,
        nsfw: entry.nsfw || undefined,
        rateLimitPerUser: entry.rateLimitPerUser || undefined,
        position: entry.position,
        permissionOverwrites: overwritePayload(entry),
        reason: 'KyllBot Studio — réparation anti-raid',
      })
      .catch(() => null);
    if (created) {
      createdChannels += 1;
      channelIdMap.set(entry.id, created.id);
    }
  }

  if (messages && snapshot.messages?.length) {
    for (const entry of snapshot.messages.slice(0, 60)) {
      const targetId = channelIdMap.get(entry.channelId) || entry.channelId;
      const channel = guild.channels.cache.get(targetId);
      if (!channel?.send) continue;
      const sent = await channel
        .send({
          content: entry.content || undefined,
          embeds: entry.embeds?.length ? entry.embeds : undefined,
          components: entry.components?.length ? entry.components : undefined,
          allowedMentions: { parse: [] },
        })
        .catch(() => null);
      if (sent) restoredMessages += 1;
    }
  }

  const fresh = await captureGuildSnapshot(guild, runtime.client, { messages: false });
  runtime.snapshots.set(guild.id, { ...fresh, messages: snapshot.messages || [] });
  runtime.lastRepairAt = new Date().toISOString();
  return { channels: createdChannels, roles: createdRoles, messages: restoredMessages };
}

function noteDeletion(runtime, guildId, kind, config = {}) {
  const key = `${guildId}:${kind}`;
  const now = Date.now();
  const windowMs = Math.max(10, Number(config.windowSeconds) || 60) * 1000;
  const bucket = (runtime.deletions.get(key) || []).filter((time) => now - time < windowMs);
  bucket.push(now);
  runtime.deletions.set(key, bucket);
  return bucket.length;
}

async function handleChannelDelete(botId, channel) {
  const guild = channel?.guild;
  if (!guild) return;
  const context = getBotContext(botId);
  if (!context) return;
  const { bot } = context;
  const repair = enabledAutomation(bot, 'repair', guild);
  if (!repair || repair.config?.repairChannels === false) return;
  const runtime = ensureRuntime(botId);
  const count = noteDeletion(runtime, guild.id, 'channels', repair.config);
  const threshold = Math.max(1, Number(repair.config?.channelDeleteThreshold) || 3);
  if (count < threshold) return;
  runtime.deletions.set(`${guild.id}:channels`, []);
  const result = await repairGuild(guild, bot, runtime, {
    channels: true,
    roles: repair.config?.repairRoles !== false,
    messages: repair.config?.restoreMessages !== false,
  });
  log(runtime, 'warn', `Anti-raid salons : ${count} suppression(s). ${result.channels} salon(s), ${result.roles} rôle(s), ${result.messages} message(s) restauré(s).`);
  await sendLog(guild, bot, `🛡️ Anti-raid : ${count} salons supprimés en moins d'une minute. ${result.channels} salon(s), ${result.roles} rôle(s) et ${result.messages} message(s) restauré(s).`, repair.config?.logChannel);
  await runTriggeredFlows({ bot, ws: context.ws, type: 'automation', guild, member: null, channel: guild.systemChannel, message: null, interaction: null, match: 'repair', vars: { automation: 'repair', deletedChannels: count } });
}

async function handleRoleDelete(botId, role) {
  const guild = role?.guild;
  if (!guild) return;
  const context = getBotContext(botId);
  if (!context) return;
  const { bot } = context;
  const repair = enabledAutomation(bot, 'repair', guild);
  if (!repair || repair.config?.repairRoles === false) return;
  const runtime = ensureRuntime(botId);
  const count = noteDeletion(runtime, guild.id, 'roles', repair.config);
  const threshold = Math.max(1, Number(repair.config?.roleDeleteThreshold) || 2);
  if (count < threshold) return;
  runtime.deletions.set(`${guild.id}:roles`, []);
  const result = await repairGuild(guild, bot, runtime, {
    channels: repair.config?.repairChannels !== false,
    roles: true,
    messages: repair.config?.restoreMessages !== false,
  });
  log(runtime, 'warn', `Anti-raid rôles : ${count} suppression(s). ${result.channels} salon(s), ${result.roles} rôle(s), ${result.messages} message(s) restauré(s).`);
  await sendLog(guild, bot, `🛡️ Anti-raid : ${count} rôles supprimés en moins d'une minute. ${result.channels} salon(s), ${result.roles} rôle(s) et ${result.messages} message(s) restauré(s).`, repair.config?.logChannel);
  await runTriggeredFlows({ bot, ws: context.ws, type: 'automation', guild, member: null, channel: guild.systemChannel, message: null, interaction: null, match: 'repair', vars: { automation: 'repair', deletedRoles: count } });
}

async function handleRaidJoin(botId, member) {
  const context = getBotContext(botId);
  if (!context) return false;
  const { ws, bot } = context;
  const antiRaid = enabledAutomation(bot, 'antiRaid', member.guild);
  if (!antiRaid) return false;
  const runtime = ensureRuntime(botId);
  const now = Date.now();
  const config = antiRaid.config || {};
  const windowMs = Math.max(5, Number(config.joinWindow) || 10) * 1000;
  const key = `joins:${member.guild.id}`;
  const bucket = (runtime.joins.get(key) || []).filter((entry) => now - entry.at < windowMs);
  bucket.push({ at: now, memberId: member.id });
  runtime.joins.set(key, bucket);
  const threshold = Math.max(2, Number(config.joinThreshold) || 10);
  if (bucket.length < threshold) return false;
  if (now < runtime.raidLockUntil) return true;
  runtime.raidLockUntil = now + 60_000;
  runtime.joins.set(key, []);

  const minAgeDays = config.minAccountAgeDays === undefined
    ? 7
    : Math.max(0, Number(config.minAccountAgeDays) || 0);
  const action = ['kick', 'ban', 'timeout'].includes(config.action) ? config.action : 'kick';
  const targets = [];
  for (const entry of bucket) {
    const target = member.guild.members.cache.get(entry.memberId) || (await member.guild.members.fetch(entry.memberId).catch(() => null));
    if (!target) continue;
    const ageDays = (Date.now() - target.user.createdTimestamp) / 86_400_000;
    if (minAgeDays > 0 && ageDays >= minAgeDays) continue;
    targets.push(target);
  }
  let punished = 0;
  for (const target of targets.slice(0, 25)) {
    if (!target.moderatable) continue;
    if (action === 'ban') {
      await target.ban({ reason: 'Anti-raid KyllBot Studio' }).catch(() => {});
    } else if (action === 'timeout') {
      await target.timeout(10 * 60_000, 'Anti-raid KyllBot Studio').catch(() => {});
    } else {
      await target.kick('Anti-raid KyllBot Studio').catch(() => {});
    }
    punished += 1;
  }
  if (config.lockdown) await member.guild.setVerificationLevel(4).catch(() => {});
  log(runtime, 'warn', `Anti-raid : ${bucket.length} arrivées en ${Math.round(windowMs / 1000)} s. ${punished} membre(s) sanctionné(s).`);
  await sendLog(member.guild, bot, `🛡️ Anti-raid déclenché : ${bucket.length} arrivées en ${Math.round(windowMs / 1000)} s. ${punished} membre(s) sanctionné(s)${config.lockdown ? ' · niveau de vérification renforcé' : ''}.`, config.logChannel);
  await runTriggeredFlows({ bot, ws, type: 'automation', guild: member.guild, member, channel: member.guild.systemChannel, message: null, interaction: null, match: 'antiRaid', vars: { automation: 'antiRaid', raidJoins: bucket.length } });
  return true;
}

async function handleMemberUpdate(botId, oldMember, newMember) {
  if (!oldMember?.premiumSince && newMember?.premiumSince) {
    const context = getBotContext(botId);
    if (!context) return;
    const { ws, bot } = context;
    await runTriggeredFlows({
      bot,
      ws,
      type: 'booster',
      guild: newMember.guild,
      member: newMember,
      channel: newMember.guild.systemChannel,
      message: null,
      interaction: null,
      vars: { boost: 'true', booster: newMember.user?.username || '' },
    });
  }
}

const SUSPICIOUS_NAME = /(nitro|free.?gift|steam.?gift|airdrop|scam|spam|hack|cheat|casino|crypto|giveaway|self.?bot|token.?grab|account.?gen)/i;
const SUSPICIOUS_SHORT_NAME = /(^|[_\-.\s])(bot|admin|mod|support)([_\-.\s]|$)/i;
const INVITE_PATTERN = /(discord\.(gg|me)\/|discord\.com\/invite\/)/i;
const NITRO_SCAM_PATTERN = /(free\s*nitro|nitro\s*gift|steam\s*gift|gift\s*card|airdrop|claim\s+(your|now)|nitro\s+for\s+free|t\.me\/|onlyfans|casino|crypto\s*giveaway)/i;
const LINK_PATTERN = /(https?:\/\/|www\.)/i;

function parseWordList(value) {
  return String(value || '')
    .split(/[\n,;]+/)
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length >= 3)
    .slice(0, 100);
}

function mentionsCount(message) {
  const mentions = message?.mentions;
  if (!mentions) return 0;
  return (mentions.users?.size || 0) + (mentions.roles?.size || 0) + (mentions.channels?.size || 0);
}

function capsRatio(text) {
  const letters = String(text || '').replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length < 12) return 0;
  const caps = (letters.match(/[A-ZÀ-Þ]/g) || []).length;
  return caps / letters.length;
}

function zalgoCount(text) {
  return (String(text || '').match(/[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g) || []).length;
}

function emojiCount(text) {
  return (String(text || '').match(/[\p{Extended_Pictographic}]/gu) || []).length;
}

function repeatCount(botId, guildId, userId, content, windowSeconds) {
  const key = `${botId}:${guildId}:${userId}`;
  const now = Date.now();
  const windowMs = Math.max(5, Number(windowSeconds) || 15) * 1000;
  const normalized = String(content || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 240);
  const bucket = (repeatBuckets.get(key) || []).filter((entry) => now - entry.at < windowMs);
  bucket.push({ at: now, content: normalized });
  repeatBuckets.set(key, bucket);
  if (repeatBuckets.size > 5000) {
    for (const [mapKey, entries] of repeatBuckets) {
      if (!entries.some((entry) => now - entry.at < windowMs)) repeatBuckets.delete(mapKey);
    }
  }
  return bucket.filter((entry) => entry.content === normalized).length;
}

function autoModViolation(config, message, botId = 'bot') {
  const content = String(message?.content || '');
  if (!content.trim()) return null;
  if (config.blockInvites && INVITE_PATTERN.test(content)) return 'invitation Discord';
  if (config.blockNitro && NITRO_SCAM_PATTERN.test(content)) return 'faux cadeau / arnaque Nitro';
  if (config.blockLinks && LINK_PATTERN.test(content)) return 'lien non autorisé';
  if (config.blockBadWords) {
    const lowered = content.toLowerCase();
    const found = parseWordList(config.badWords).find((word) =>
      word.includes(' ') ? lowered.includes(word) : new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lowered),
    );
    if (found) return `mot interdit « ${found} »`;
  }
  if (config.blockMentions && mentionsCount(message) > Math.max(2, Number(config.maxMentions) || 5)) {
    return 'trop de mentions';
  }
  if (config.blockCaps && capsRatio(content) >= Math.max(50, Number(config.capsThreshold) || 75) / 100) {
    return 'abus de majuscules';
  }
  if (config.blockZalgo && zalgoCount(content) > 10) return 'texte zalgo';
  if (config.blockEmojiSpam && emojiCount(content) > 10) return 'rafale d’emojis';
  if (config.blockRepeat && message?.guildId && message?.author?.id) {
    const repeats = repeatCount(botId, message.guildId, message.author.id, content, config.repeatWindow);
    if (repeats >= 3) return 'message répété';
  }
  return null;
}

function assessAccountRisk(member, config = {}) {
  const user = member?.user || {};
  const reasons = [];
  let score = 0;
  const created = Number(user.createdTimestamp) || 0;
  const ageDays = created ? (Date.now() - created) / 86400000 : 999;
  const minAge = Math.max(0, Number(config.minAccountAgeDays) || 0);
  if (minAge > 0 && created && ageDays < minAge) {
    score += ageDays < 1 ? 4 : 2;
    reasons.push(`compte récent (${Math.max(0, Math.floor(ageDays))} j)`);
  }
  if (config.requireAvatar && !user.avatar) {
    score += 1;
    reasons.push('aucun avatar');
  }
  const username = String(user.username || '');
  if (config.suspiciousNames && (SUSPICIOUS_NAME.test(username) || SUSPICIOUS_SHORT_NAME.test(username))) {
    score += 3;
    reasons.push('pseudo suspect');
  }
  if (/\d{6,}/.test(username)) {
    score += 1;
    reasons.push('pseudo avec beaucoup de chiffres');
  }
  if (config.blockBotAccounts && user.bot) {
    score += 6;
    reasons.push('compte bot');
  }
  return { score: Math.min(score, 10), reasons };
}

function assessMessageRisk(message, config = {}) {
  const content = String(message?.content || '');
  const reasons = [];
  let score = 0;
  if (NITRO_SCAM_PATTERN.test(content) || INVITE_PATTERN.test(content)) {
    score += 4;
    reasons.push('contenu de type arnaque');
  } else if (LINK_PATTERN.test(content)) {
    score += 2;
    reasons.push('lien externe');
  }
  if (mentionsCount(message) > 8) {
    score += 2;
    reasons.push('mentions massives');
  }
  if (capsRatio(content) > 0.85) {
    score += 1;
    reasons.push('majuscules anormales');
  }
  if (zalgoCount(content) > 10) {
    score += 1;
    reasons.push('texte zalgo');
  }
  if (emojiCount(content) > 12) {
    score += 1;
    reasons.push('rafale d’emojis');
  }
  if (message?.guildId && message?.author?.id) {
    const repeats = repeatCount(message.client?.user?.id || 'bot', message.guildId, message.author.id, content, 30);
    if (repeats >= 3) {
      score += 2;
      reasons.push('message répété');
    }
  }
  return { score: Math.min(score, 10), reasons };
}

async function applyAutoModAction({ bot, ws, guild, member, message, channel, config, reason }) {
  const action = ['delete', 'timeout', 'kick', 'ban'].includes(config.action) ? config.action : 'delete';
  const reasonText = `AutoMod — ${reason}`.slice(0, 500);
  let detail = 'message supprimé';
  await message.delete().catch(() => {});
  try {
    if (action === 'timeout' && member?.moderatable) {
      const minutes = Math.min(Math.max(1, Number(config.timeoutMinutes) || 10), 10080);
      await member.timeout(minutes * 60000, reasonText);
      detail = `exclusion ${minutes} min`;
    } else if (action === 'kick' && member?.kickable) {
      await member.kick(reasonText);
      detail = 'membre expulsé';
    } else if (action === 'ban' && member?.bannable) {
      await member.ban({ reason: reasonText, deleteMessageSeconds: 3600 });
      detail = 'membre banni';
    }
  } catch (error) {
    detail = `action impossible (${error.message})`;
  }
  const warn = String(config.warnMessage || 'Ce message ne respecte pas les règles du serveur.').slice(0, 500);
  await channel?.send?.({ content: `${message.author}, ${warn}`, allowedMentions: { parse: [] } }).catch(() => {});
  await sendLog(guild, bot, `🛡️ AutoMod · ${reason} · ${message.author.tag || message.author.username} · ${detail}`, config.logChannel);
  await runTriggeredFlows({
    bot,
    ws,
    type: 'automation',
    guild,
    member,
    channel,
    message,
    interaction: null,
    match: 'autoMod',
    vars: { automation: 'autoMod', reason },
  });
}

async function applyBotGuardAction({ bot, ws, guild, member, channel, config, reasons, score }) {
  const action = ['timeout', 'quarantine', 'kick', 'ban', 'alert'].includes(config.action) ? config.action : 'timeout';
  const reason = `Bouclier anti-bots — score ${score}/10 · ${reasons.join(', ')}`.slice(0, 500);
  let detail = 'alerte envoyée au staff';
  try {
    if (action === 'timeout' && member?.moderatable) {
      const minutes = Math.min(Math.max(1, Number(config.timeoutMinutes) || 60), 10080);
      await member.timeout(minutes * 60000, reason);
      detail = `exclusion ${minutes} min`;
    } else if (action === 'quarantine' && member?.manageable) {
      const role = resolveRole(guild, config.quarantineRole);
      if (role) {
        await member.roles.set([role], reason);
        detail = `quarantaine via @${role.name}`;
      } else {
        await member.timeout(24 * 3600e3, reason);
        detail = 'quarantaine 24 h (aucun rôle configuré)';
      }
    } else if (action === 'kick' && member?.kickable) {
      await member.kick(reason);
      detail = 'membre expulsé';
    } else if (action === 'ban' && member?.bannable) {
      await member.ban({ reason, deleteMessageSeconds: 3600 });
      detail = 'membre banni';
    }
  } catch (error) {
    detail = `action impossible (${error.message})`;
  }
  await sendLog(guild, bot, `🤖 Bouclier anti-bots · ${member.user?.tag || member.user?.username || 'membre'} · score ${score}/10 · ${reasons.join(', ')} · ${detail}`, config.logChannel);
  await runTriggeredFlows({
    bot,
    ws,
    type: 'automation',
    guild,
    member,
    channel: channel || guild.systemChannel,
    message: null,
    interaction: null,
    match: 'botGuard',
    vars: { automation: 'botGuard', reasons: reasons.join(', '), score: String(score) },
  });
}

async function runBotGuard(bot, ws, guild, member, message, channel, config = {}) {
  const key = `${bot.id}:${guild?.id || ''}:${member?.id || ''}`;
  if (Date.now() - (guardPunished.get(key) || 0) < 10 * 60e3) return false;
  const account = assessAccountRisk(member, config);
  const content = message && config.scanMessages !== false ? assessMessageRisk(message, config) : { score: 0, reasons: [] };
  const score = Math.min(10, account.score + content.score);
  const threshold = Math.min(Math.max(Number(config.scoreThreshold) || 5, 2), 10);
  if (score < threshold) return false;
  guardPunished.set(key, Date.now());
  if (guardPunished.size > 3000) {
    const cutoff = Date.now() - 10 * 60e3;
    for (const [mapKey, at] of guardPunished) if (at < cutoff) guardPunished.delete(mapKey);
  }
  await applyBotGuardAction({
    bot,
    ws,
    guild,
    member,
    channel,
    config,
    reasons: [...account.reasons, ...content.reasons],
    score,
  });
  return config.action !== 'alert';
}

/* Automatisations : réponses automatiques, niveaux, vocaux temporaires  */

const autoResponderCooldowns = new Map();
const aiAnsweredAt = new Map();
const tempVoiceChannels = new Map();

function autoResponderEntries(config = {}) {
  const entries = [];
  for (const raw of String(config.triggers || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const separator = line.includes('=') ? '=' : line.includes(':') ? ':' : '';
    if (!separator) continue;
    const index = line.indexOf(separator);
    const keyword = line.slice(0, index).trim().toLowerCase();
    const reply = line.slice(index + 1).trim();
    if (keyword && reply) entries.push({ keyword, reply });
  }
  return entries.slice(0, 40);
}

async function handleAutoResponder(bot, automation, message, guild, channel, member, runtime) {
  const config = automation.config || {};
  const text = String(message.content || '').toLowerCase();
  if (!text) return false;
  if (config.channel) {
    const target = resolveChannel(guild, config.channel);
    if (!target || target.id !== channel.id) return false;
  }
  const entry = autoResponderEntries(config).find((item) => text.includes(item.keyword));
  if (!entry) return false;
  const cooldown = Math.max(0, Number(config.cooldownSeconds) || 0) * 1000;
  const key = `${bot.id}:${message.author.id}:${entry.keyword}`;
  const last = autoResponderCooldowns.get(key) || 0;
  if (cooldown && Date.now() - last < cooldown) return true;
  autoResponderCooldowns.set(key, Date.now());
  if (autoResponderCooldowns.size > 5000) autoResponderCooldowns.clear();
  const content = renderTemplate(entry.reply, { guild, member, client: runtime.client });
  await sendInChunks((chunk) => message.reply({ content: chunk, allowedMentions: { parse: [] } }), { content }).catch((error) =>
    log(runtime, 'error', `Réponse automatique : ${error.message}`),
  );
  await runTriggeredFlows({
    bot,
    ws: getBotContext(bot.id)?.ws,
    type: 'automation',
    guild,
    member,
    channel,
    message,
    interaction: null,
    match: 'autoResponder',
    vars: { automation: 'autoResponder', keyword: entry.keyword },
  });
  return true;
}

function levelXpFor(level) {
  return 5 * level * level + 50 * level + 100;
}

function trackLevelXp(bot, ws, guild, member, message) {
  const automation = enabledAutomation(bot, 'levels', guild);
  if (!automation || !member) return;
  const config = automation.config || {};
  const cooldown = Math.max(0, Number(config.cooldownSeconds) || 60) * 1000;
  if (!bot.levelState || typeof bot.levelState !== 'object') bot.levelState = {};
  const entry = bot.levelState[member.id] || { xp: 0, level: 0, at: 0 };
  if (Date.now() - Number(entry.at || 0) < cooldown) return;
  entry.at = Date.now();
  entry.xp = Math.max(0, Number(entry.xp) || 0) + Math.max(1, Number(config.xpPerMessage) || 5);
  let leveled = false;
  while (entry.xp >= levelXpFor(Number(entry.level) + 1) && entry.level < 500) {
    entry.level = Number(entry.level) + 1;
    leveled = true;
  }
  bot.levelState[member.id] = entry;
  persist();
  if (!leveled || config.announce === false) return;
  const target = resolveChannel(guild, config.channel) || message.channel;
  target
    ?.send({ content: `🎉 ${member} passe au niveau **${entry.level}** !`, allowedMentions: { parse: [] } })
    .catch(() => {});
  runTriggeredFlows({
    bot,
    ws,
    type: 'automation',
    guild,
    member,
    channel: target || message.channel,
    message: null,
    interaction: null,
    match: 'levels',
    vars: { automation: 'levels', level: String(entry.level), xp: String(entry.xp) },
  }).catch(() => {});
}

async function handleTempVoice(botId, oldState, newState) {
  const context = getBotContext(botId);
  if (!context) return;
  const { bot } = context;
  const guild = newState?.guild || oldState?.guild;
  if (!guild) return;
  const automation = enabledAutomation(bot, 'tempVoice', guild);
  if (!automation) return;
  const config = automation.config || {};
  const hub = resolveChannel(guild, config.hubChannel);
  const member = newState?.member || oldState?.member || null;

  if (hub && newState?.channelId === hub.id && oldState?.channelId !== hub.id) {
    const name =
      renderTemplate(String(config.nameTemplate || '🔊 {user}'), { guild, member, client: ensureRuntime(botId).client })
        .replace(/[^\p{L}0-9 _-]/gu, '')
        .trim()
        .slice(0, 90) || 'vocal';
    const created = await guild.channels
      .create({
        name,
        type: ChannelType.GuildVoice,
        parent: hub.parentId || null,
        userLimit: Math.max(0, Math.min(99, Number(config.userLimit) || 0)),
        reason: 'KyllBot Studio — salon vocal temporaire',
      })
      .catch(() => null);
    if (created) {
      tempVoiceChannels.set(created.id, { botId, ownerId: member?.id || '' });
      await member?.voice?.setChannel(created.id).catch(() => {});
      runTriggeredFlows({
        bot,
        ws: context.ws,
        type: 'automation',
        guild,
        member,
        channel: created,
        message: null,
        interaction: null,
        match: 'tempVoice',
        vars: { automation: 'tempVoice', channel: created.name },
      }).catch(() => {});
    }
    return;
  }

  const left = oldState?.channel;
  const meta = left ? tempVoiceChannels.get(left.id) : null;
  if (!meta || meta.botId !== botId || config.deleteWhenEmpty === false) return;
  const remaining = left.members?.filter((entry) => !entry.user?.bot).size ?? left.members?.size ?? 0;
  if (remaining > 0) return;
  tempVoiceChannels.delete(left.id);
  await left.delete('KyllBot Studio — salon vocal temporaire vide').catch(() => {});
}

async function sendRolePanel(bot, guild, automation) {
  if (!guild || !automation) return false;
  const config = automation.config || {};
  const channel = resolveChannel(guild, config.channel);
  if (!channel?.send) return false;
  const roles = (Array.isArray(config.roles) ? config.roles : [])
    .map((entry) => resolveRole(guild, entry))
    .filter(Boolean)
    .slice(0, 5);
  if (!roles.length) return false;
  const embed = new EmbedBuilder()
    .setTitle(String(config.title || '🎭 Choisis tes rôles').slice(0, 256))
    .setDescription(String(config.message || 'Clique sur un bouton pour recevoir le rôle.').slice(0, 4096))
    .setColor(0x7c5cff);
  const row = new ActionRowBuilder();
  roles.forEach((role, index) => {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`kfrole:${automation.id}:${index}`.slice(0, 100))
        .setLabel(role.name.slice(0, 80))
        .setStyle(ButtonStyle.Secondary),
    );
  });
  const sent = await channel.send({ embeds: [embed], components: [row] }).catch(() => null);
  return Boolean(sent);
}

async function handleRoleButton(bot, interaction, guild, member) {
  const [, automationId, rawIndex] = String(interaction.customId || '').split(':');
  const automation = (bot.automations || []).find(
    (entry) => entry.id === automationId && entry.enabled && entry.type === 'reactionRoles',
  );
  if (!automation || !guild || !member) {
    await interaction.reply({ content: 'Ce panneau de rôles n’est plus actif.', ephemeral: true }).catch(() => {});
    return;
  }
  const config = automation.config || {};
  const roles = (Array.isArray(config.roles) ? config.roles : []).map((entry) => resolveRole(guild, entry)).filter(Boolean);
  const role = roles[Number(rawIndex) || 0];
  if (!role) {
    await interaction.reply({ content: 'Ce rôle n’existe plus sur le serveur.', ephemeral: true }).catch(() => {});
    return;
  }
  const has = member.roles?.cache?.has(role.id);
  try {
    if (has) {
      await member.roles.remove(role, 'KyllBot Studio — rôles par boutons');
    } else {
      const maxRoles = Math.max(1, Math.min(roles.length, Number(config.maxRoles) || 1));
      if (maxRoles < roles.length) {
        const others = roles.filter((entry) => entry.id !== role.id && member.roles.cache.has(entry.id));
        if (others.length >= maxRoles) {
          await member.roles.remove(others.slice(0, others.length - maxRoles + 1), 'KyllBot Studio — limite de rôles');
        }
      }
      await member.roles.add(role, 'KyllBot Studio — rôles par boutons');
    }
  } catch (error) {
    await interaction.reply({ content: `Impossible de changer ce rôle : ${error.message}`, ephemeral: true }).catch(() => {});
    return;
  }
  await interaction
    .reply({ content: has ? `Rôle **${role.name}** retiré.` : `Rôle **${role.name}** ajouté.`, ephemeral: true })
    .catch(() => {});
}

function reminderDue(cron, now = new Date()) {
  const text = String(cron || '').toLowerCase();
  const time = text.match(/(\d{1,2})\s*[:h]\s*(\d{0,2})/);
  if (!time) return null;
  const hour = Math.min(23, Number(time[1]));
  const minute = Math.min(59, Number(time[2] || 0));
  const parts = zonedParts(now);
  if (parts.hour !== hour || parts.minute !== minute) return null;
  const days = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const named = days.findIndex((day) => text.includes(day));
  if (named >= 0 && named !== parts.weekday) return null;
  const pad = (value) => String(value).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(hour)}:${pad(minute)}`;
}

async function processAutomationReminders() {
  for (const [botId, runtime] of runtimes) {
    if (runtime.status !== 'online' || !runtime.client) continue;
    const context = getBotContext(botId);
    if (!context) continue;
    const { bot, ws } = context;
    for (const automation of bot.automations || []) {
      if (!automation.enabled || automation.type !== 'reminders') continue;
      const key = reminderDue(automation.config?.cron, new Date());
      if (!key || automation.lastReminderKey === key) continue;
      automation.lastReminderKey = key;
      persist();
      const guild =
        runtime.client.guilds?.cache?.get(resolveDiscordServer(bot.discord, automation.serverId)?.guildId) ||
        runtime.client.guilds?.cache?.first() ||
        null;
      if (!guild) continue;
      const channel = resolveChannel(guild, automation.config?.channel) || guild.systemChannel;
      const text = renderTemplate(String(automation.config?.message || ''), { guild, member: null, client: runtime.client });
      if (text && channel?.send) {
        await sendInChunks((chunk) => channel.send({ content: chunk, allowedMentions: { parse: [] } }), { content: text }).catch(
          () => {},
        );
      }
      await runTriggeredFlows({
        bot,
        ws,
        type: 'automation',
        guild,
        member: null,
        channel,
        message: null,
        interaction: null,
        match: 'reminders',
        vars: { automation: 'reminders', cron: String(automation.config?.cron || '') },
      }).catch(() => {});
    }
  }
}

async function handleMessage(botId, message) {
  if (!message || message.author?.bot) return;
  const context = getBotContext(botId);
  if (!context) return;
  const { ws, bot } = context;
  const member = message.member || (message.guild ? await message.guild.members.fetch(message.author.id).catch(() => null) : null);
  const guild = message.guild;
  const channel = message.channel;
  const runtime = ensureRuntime(botId);

  const pendingMessageAwait = takePendingAwait({
    botId: bot.id,
    userId: message.author.id,
    channelId: channel.id,
    kind: 'message',
  });
  if (pendingMessageAwait) {
    const flow = (bot.flows || []).find((entry) => entry.id === pendingMessageAwait.flowId);
    if (flow) {
      if (!pendingMessageAwait.next) return;
      await executeFlow({
        bot,
        ws,
        flow,
        guild,
        member,
        channel,
        message,
        interaction: null,
        startBlock: pendingMessageAwait.next,
        vars: { ...(pendingMessageAwait.vars || {}), response: message.content, interaction: 'message' },
      });
      bumpFlow(ws, bot, flow, 'discord:await', message.author);
      return;
    }
  }

  if (!guild) {
    const dmGuard = (bot.automations || []).find(
      (entry) => entry.enabled && entry.type === 'autoMod' && entry.config?.blockDm,
    );
    if (dmGuard) {
      const notifyKey = `${bot.id}:${message.author.id}`;
      if (!dmBlockNotified.has(notifyKey)) {
        if (dmBlockNotified.size > 5000) dmBlockNotified.clear();
        dmBlockNotified.add(notifyKey);
        const reply = String(
          dmGuard.config?.dmReply || 'Les messages privés sont désactivés pour ce bot. Utilise le serveur ou ouvre un ticket.',
        ).slice(0, 500);
        await message.reply({ content: reply, allowedMentions: { parse: [] } }).catch(() => {});
      }
      return;
    }
    await runTriggeredFlows({ bot, ws, type: 'dm', guild: null, member: null, channel, message, interaction: null });
    return;
  }

  const prefix = String(bot.prefix || '!');
  if (message.content.startsWith(prefix)) {
    const [rawName] = message.content.slice(prefix.length).trim().split(/\s+/);
    const command = (bot.commands || []).find(
      (entry) =>
        entry.name === String(rawName || '').toLowerCase() &&
        entry.enabled !== false &&
        itemMatchesGuild(bot, entry, message.guildId),
    );
    if (command) {
      const remaining = cooldownRemaining(bot.id, message.author.id, command.name, command.cooldown);
      if (remaining > 0) {
        await message.reply({ content: `Patiente encore ${remaining}s avant de réutiliser ${prefix}${command.name}.` }).catch(() => {});
        return;
      }
      await replyMessageInChunks(
        message,
        commandPayload(command, { guild, member, interaction: null, client: runtime.client }),
      ).catch((error) => log(runtime, 'error', `Réponse commande : ${error.message}`));
      bumpCommand(ws, bot, command, 'discord:prefix', message.author);
      return;
    }
  }

  const autoMod = enabledAutomation(bot, 'autoMod', guild);
  if (autoMod && !memberHasAnyRole(member, autoMod.config?.exemptRoles)) {
    const reason = autoModViolation(autoMod.config || {}, message, bot.id);
    if (reason) {
      await applyAutoModAction({ bot, ws, guild, member, message, channel, config: autoMod.config || {}, reason });
      return;
    }
  }

  const botGuard = enabledAutomation(bot, 'botGuard', guild);
  if (botGuard && (await runBotGuard(bot, ws, guild, member, message, channel, botGuard.config || {}))) return;

  const antiSpam = (bot.automations || []).find(
    (entry) =>
      entry.enabled &&
      (entry.type === 'antiSpam' || (entry.type === 'moderation' && entry.config?.antiSpam)) &&
      itemMatchesGuild(bot, entry, guild.id),
  );
  if (antiSpam) {
    const key = `${bot.id}:${message.author.id}`;
    const now = Date.now();
    const bucket = (spamBuckets.get(key) || []).filter((time) => now - time < 10000);
    bucket.push(now);
    spamBuckets.set(key, bucket);
    const threshold = Math.max(2, Number(antiSpam.config?.threshold) || 5);
    if (bucket.length >= threshold) {
      spamBuckets.delete(key);
      await message.delete().catch(() => {});
      if (member?.moderatable) await member.timeout(60000, 'Spam détecté par KyllBot Studio').catch(() => {});
      await channel.send({ content: `${message.author}, le spam n’est pas autorisé.` }).catch(() => {});
      await sendLog(guild, bot, `Spam détecté pour ${message.author.tag}`);
      await runTriggeredFlows({ bot, ws, type: 'automation', guild, member, channel, message, interaction: null, match: 'antiSpam', vars: { automation: 'antiSpam' } });
      return;
    }
  }

  const responder = enabledAutomation(bot, 'autoResponder', guild);
  if (responder && (await handleAutoResponder(bot, responder, message, guild, channel, member, runtime))) return;

  trackLevelXp(bot, ws, guild, member, message);

  await runMessageScripts(botId, bot, message, { guild, channel, member });

  await runTriggeredFlows({ bot, ws, type: 'keyword', guild, member, channel, message, interaction: null });

  // « Mention ou réponse au bot » : on ne s'adresse à lui que dans ce cas.
  const botUserId = runtime.client?.user?.id || '';
  if (
    botUserId
    && (message.mentions?.users?.has?.(botUserId) || message.mentions?.repliedUser?.id === botUserId)
  ) {
    await runTriggeredFlows({ bot, ws, type: 'mention', guild, member, channel, message, interaction: null });
  }
}

async function handleMemberAdd(botId, member) {
  const context = getBotContext(botId);
  if (!context) return;
  const { ws, bot } = context;
  const guild = member.guild;
  const raided = await handleRaidJoin(botId, member);
  if (raided) return;
  const botGuard = enabledAutomation(bot, 'botGuard', guild);
  if (botGuard && (await runBotGuard(bot, ws, guild, member, null, guild.systemChannel, botGuard.config || {}))) return;
  const welcome = enabledAutomation(bot, 'welcome', guild);
  if (welcome) {
    const channel = resolveChannel(guild, welcome.config?.channel) || guild.systemChannel;
    if (channel) {
      const text = renderTemplate(welcome.config?.message || 'Bienvenue {user} sur **{server}** !', {
        guild,
        member,
        client: ensureRuntime(botId).client,
      });
      const cardMode = CARD_MODES.has(String(welcome.config?.avatar || '')) ? welcome.config.avatar : '';
      if (cardMode) {
        await channel
          .send({ embeds: [memberCard(text, member, cardMode)], allowedMentions: { parse: ['users'] } })
          .catch((error) => log(ensureRuntime(botId), 'error', `Message d’accueil : ${error.message}`));
      } else {
        await sendInChunks(
          (chunk) => channel.send(chunk),
          { content: text, allowedMentions: { parse: ['users'] } },
        ).catch((error) => log(ensureRuntime(botId), 'error', `Message d’accueil : ${error.message}`));
      }
      await runTriggeredFlows({ bot, ws, type: 'automation', guild, member, channel, message: null, interaction: null, match: 'welcome', vars: { automation: 'welcome' } });
    }
  }
  const autorole = enabledAutomation(bot, 'autorole', guild);
  if (autorole) {
    const configuredRoles = Array.isArray(autorole.config?.roles)
      ? autorole.config.roles
      : [autorole.config?.role];
    const roles = [...new Set(configuredRoles.map((entry) => String(entry || '').trim()).filter(Boolean))]
      .map((entry) => resolveRole(guild, entry))
      .filter(Boolean);
    if (roles.length) {
      await member.roles
        .add(roles, 'KyllBot Studio — autorole')
        .catch((error) => log(ensureRuntime(botId), 'error', `Autorole : ${error.message}`));
      const roleNames = roles.map((role) => role.name).join(', ');
      await runTriggeredFlows({ bot, ws, type: 'automation', guild, member, channel: guild.systemChannel, message: null, interaction: null, match: 'autorole', vars: { automation: 'autorole', role: roleNames, roles: roleNames } });
    }
  }
  const joinDm = enabledAutomation(bot, 'joinDm', guild);
  if (joinDm && !member.user?.bot) {
    const text = renderTemplate(joinDm.config?.message || 'Bienvenue sur {server} !', {
      guild,
      member,
      client: ensureRuntime(botId).client,
    });
    const dmCard = CARD_MODES.has(String(joinDm.config?.avatar || '')) ? joinDm.config.avatar : '';
    await (dmCard
      ? member.send({ embeds: [memberCard(text, member, dmCard)] })
      : member.send({ content: text.slice(0, 1900), allowedMentions: { parse: [] } })
    ).catch((error) => log(ensureRuntime(botId), 'warn', `MP de bienvenue : ${error.message}`));
    await runTriggeredFlows({ bot, ws, type: 'automation', guild, member, channel: guild.systemChannel, message: null, interaction: null, match: 'joinDm', vars: { automation: 'joinDm' } });
  }
  await runTriggeredFlows({
    bot,
    ws,
    type: member.user?.bot ? 'botJoin' : 'join',
    guild,
    member,
    channel: guild.systemChannel,
    message: null,
    interaction: null,
  });
}

async function handleMemberRemove(botId, member) {
  const context = getBotContext(botId);
  if (!context) return;
  const { ws, bot } = context;
  await runTriggeredFlows({
    bot,
    ws,
    type: 'leave',
    guild: member.guild,
    member,
    channel: member.guild.systemChannel,
    message: null,
    interaction: null,
  });
}

async function handleReaction(botId, reaction, user) {
  if (!reaction || user?.bot) return;
  const context = getBotContext(botId);
  if (!context) return;
  const { ws, bot } = context;
  if (reaction.partial) await reaction.fetch().catch(() => null);
  const message = reaction.message;
  if (!message?.guild) return;
  const member = message.guild.members.cache.get(user.id) || (await message.guild.members.fetch(user.id).catch(() => null));
  const pendingReactionAwait = takePendingAwait({
    botId: bot.id,
    userId: user.id,
    channelId: message.channel.id,
    messageId: message.id,
    kind: 'reaction',
  });
  if (pendingReactionAwait) {
    const flow = (bot.flows || []).find((entry) => entry.id === pendingReactionAwait.flowId);
    if (flow) {
      if (!pendingReactionAwait.next) return;
      await executeFlow({
        bot,
        ws,
        flow,
        guild: message.guild,
        member,
        channel: message.channel,
        message,
        interaction: null,
        startBlock: pendingReactionAwait.next,
        vars: {
          ...(pendingReactionAwait.vars || {}),
          reaction: reaction.emoji?.name || reaction.emoji?.toString() || '',
          interaction: 'reaction',
        },
      });
      bumpFlow(ws, bot, flow, 'discord:await', user);
      return;
    }
  }
  await runTriggeredFlows({
    bot,
    ws,
    type: 'reaction',
    guild: message.guild,
    member,
    channel: message.channel,
    message,
    interaction: null,
    match: reaction.emoji?.name || reaction.emoji?.toString(),
  });
}

/* Codage : exécution des scripts enregistrés dans le studio               */
/* ------------------------------------------------------------------ */

function scriptLog(runtime, name) {
  return (message) => log(runtime, 'info', `Script « ${name} » : ${message}`);
}

async function runSlashScript(botId, bot, script, interaction, { guild, channel, member }) {
  const runtime = ensureRuntime(botId);
  const label = script.name || 'script';
  try {
    await runScript({
      botId,
      bot,
      script,
      client: runtime.client,
      guild,
      channel,
      extra: { interaction, member },
      log: scriptLog(runtime, label),
    });
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: 'Script exécuté.', ephemeral: true }).catch(() => {});
    }
  } catch (error) {
    log(runtime, 'error', `Script « ${label} » : ${error.message}`);
    const payload = { content: `Erreur du script « ${label} » : ${error.message}`, ephemeral: true };
    if (interaction.deferred && !interaction.replied) await interaction.editReply(payload).catch(() => {});
    else if (!interaction.replied) await interaction.reply(payload).catch(() => {});
  }
}

async function runMessageScripts(botId, bot, message, { guild, channel, member }) {
  const scripts = findMessageScripts(bot, message.content);
  if (!scripts.length) return;
  const runtime = ensureRuntime(botId);
  for (const script of scripts) {
    const label = script.name || 'script';
    try {
      await runScript({
        botId,
        bot,
        script,
        client: runtime.client,
        guild,
        channel,
        extra: { message, member },
        log: scriptLog(runtime, label),
      });
    } catch (error) {
      log(runtime, 'error', `Script « ${label} » : ${error.message}`);
    }
  }
}

async function runEventScripts(botId, eventName, args) {
  const context = getBotContext(botId);
  if (!context) return;
  const scripts = findEventScripts(context.bot, eventName);
  if (!scripts.length) return;
  const runtime = ensureRuntime(botId);
  const [first, second] = args;
  let guild = null;
  let channel = null;
  let extra = {};
  if (eventName === 'guildMemberAdd' || eventName === 'guildMemberRemove') {
    guild = first?.guild || null;
    extra = { member: first };
  } else if (eventName === 'guildMemberUpdate') {
    guild = second?.guild || null;
    extra = { oldMember: first, member: second };
  } else if (eventName === 'messageDelete') {
    guild = first?.guild || null;
    channel = first?.channel || null;
    extra = { message: first };
  } else if (eventName === 'messageUpdate') {
    guild = second?.guild || null;
    channel = second?.channel || null;
    extra = { message: second, oldMessage: first };
  } else if (eventName === 'voiceStateUpdate') {
    guild = second?.guild || null;
    channel = second?.channel || null;
    extra = { oldState: first, newState: second };
  }
  for (const script of scripts) {
    const label = script.name || 'script';
    try {
      await runScript({
        botId,
        bot: context.bot,
        script,
        client: runtime.client,
        guild,
        channel,
        extra,
        log: scriptLog(runtime, label),
      });
    } catch (error) {
      log(runtime, 'error', `Script « ${label} » : ${error.message}`);
    }
  }
}

function stopScriptTasks(botId) {
  const runtime = runtimes.get(botId);
  if (!runtime) return;
  for (const timer of runtime.scriptTasks || []) clearInterval(timer);
  runtime.scriptTasks = [];
  clearScriptTimers(botId);
}

function startScriptTasks(botId, bot, client) {
  stopScriptTasks(botId);
  const runtime = ensureRuntime(botId);
  const messageScripts = (bot.scripts || []).filter((script) => script.mode === 'message' && script.enabled !== false);
  if (messageScripts.length && !(runtime.intents || []).includes('MessageContent')) {
    log(runtime, 'warn', 'Scripts de message : active l’intent « Message Content » sur le portail Discord, sinon le bot ne voit pas le texte des messages.');
  }
  const scripts = findTaskScripts(bot);
  if (!scripts.length) return;
  const guilds = [...client.guilds.cache.values()].slice(0, 20);
  for (const script of scripts) {
    const minutes = Math.max(1, Number(scriptMeta(script).every) || 30);
    for (const guild of guilds) {
      const timer = setInterval(async () => {
        const live = getBotContext(botId);
        if (!live) return;
        const fresh = (live.bot.scripts || []).find((entry) => entry.id === script.id);
        if (!fresh || fresh.enabled === false) return;
        const label = fresh.name || 'script';
        try {
          await runScript({
            botId,
            bot: live.bot,
            script: fresh,
            client,
            guild,
            channel: null,
            log: scriptLog(runtime, label),
          });
        } catch (error) {
          log(runtime, 'error', `Script « ${label} » : ${error.message}`);
        }
      }, minutes * 60000);
      timer.unref?.();
      runtime.scriptTasks.push(timer);
    }
  }
  log(runtime, 'info', `${scripts.length} tâche(s) de script démarrée(s) toutes les ${scripts.map((script) => scriptMeta(script).every).join(', ')} min.`);
}

// Appelé quand un script est ajouté, modifié ou supprimé : le bot en ligne
// reprend les tâches et republie ses commandes sans redémarrage.
export async function refreshScripts(botId) {
  const context = getBotContext(botId);
  if (!context) return;
  const runtime = ensureRuntime(botId);
  if (runtime.status !== 'online' || !runtime.client) return;
  startScriptTasks(botId, context.bot, runtime.client);
  try {
    await syncBotCommands(botId);
    log(runtime, 'info', 'Commandes des scripts republiées sur Discord.');
  } catch (error) {
    log(runtime, 'warn', `Commandes des scripts non republiées : ${error.message}`);
  }
}

function attachHandlers(client, botId) {
  const runtime = ensureRuntime(botId);
  const safe = (handler, label) => (...args) =>
    Promise.resolve(handler(...args)).catch((error) => {
      runtime.lastError = error.message;
      log(runtime, 'error', `${label} : ${error.message}`);
    });

  client.on(Events.ClientReady, async () => {
    const context = getBotContext(botId);
    if (!context) {
      await client.destroy().catch(() => {});
      return;
    }
    runtime.status = 'online';
    runtime.tag = client.user.tag;
    runtime.userId = client.user.id;
    runtime.startedAt = new Date().toISOString();
    uptimeStart(context.bot);
    if (runtime.uptimeTimer) clearInterval(runtime.uptimeTimer);
    runtime.uptimeTimer = setInterval(() => {
      const live = getBotContext(botId);
      if (!live) return;
      uptimeFlush(live.bot);
      uptimeStart(live.bot);
      persist();
    }, 60000);
    runtime.uptimeTimer.unref?.();
    runtime.lastError = null;
    runtime.guilds = client.guilds.cache.map((guild) => ({ id: guild.id, name: guild.name }));
    runtime.warning = null;
    reconnectState.delete(botId);
    if (context.bot.status !== 'online') {
      context.bot.status = 'online';
      persist();
    }
    setPresence(client, context.bot);
    log(runtime, 'info', `Connecté en tant que ${client.user.tag} (${client.guilds.cache.size} serveur(s)).`);
    try {
      const metadata = await syncDiscordMetadata(botId);
      log(
        runtime,
        'info',
        `${metadata.channels} salon(s), ${metadata.categories} catégorie(s) et ${metadata.roles} rôle(s) synchronisés depuis ${metadata.guildName || 'Discord'}.`,
      );
    } catch (error) {
      runtime.warning = `Connexion OK, mais synchronisation des salons/rôles impossible : ${error.message}`;
      log(runtime, 'warn', runtime.warning);
    }
    try {
      for (const guild of client.guilds.cache.values()) {
        for (const automation of context.bot.automations || []) {
          if (!automation.enabled || automation.type !== 'ticketPanel') continue;
          if (!itemMatchesGuild(context.bot, automation, guild.id)) continue;
          const key = `${guild.id}:${automation.id}`;
          if (runtime.ticketPanelsSent.has(key)) continue;
          if (await sendTicketPanel(context.bot, guild, automation)) runtime.ticketPanelsSent.add(key);
        }
      }
    } catch (error) {
      log(runtime, 'warn', `Panneau de tickets impossible : ${error.message}`);
    }
    try {
      await restoreServicePanels(botId, client);
    } catch (error) {
      log(runtime, 'warn', `Chrono en ligne non restauré : ${error.message}`);
    }
    try {
      await captureBotSnapshots(botId, client, { messages: Boolean(enabledAutomation(context.bot, 'repair')) });
    } catch (error) {
      log(runtime, 'warn', `Sauvegarde anti-raid impossible : ${error.message}`);
    }
    try {
      const result = await syncBotCommands(botId);
      log(
        runtime,
        'info',
        `${result.count} commande(s) synchronisée(s) sur ${result.servers?.length || 1} serveur(s).`,
      );
    } catch (error) {
      runtime.warning = `Connexion OK, mais synchronisation des commandes impossible : ${error.message}`;
      log(runtime, 'warn', runtime.warning);
    }
    startScriptTasks(botId, context.bot, client);
  });
  client.on(Events.ShardDisconnect, (event) => {
    const code = Number(event?.code) || 0;
    runtime.lastErrorAt = Date.now();
    runtime.lastDisconnect = { code, at: new Date().toISOString() };
    const live = getBotContext(botId);
    if (live) uptimeFlush(live.bot);
    if (runtime.uptimeTimer) {
      clearInterval(runtime.uptimeTimer);
      runtime.uptimeTimer = null;
    }
    if (FATAL_DISCONNECT_CODES.has(code)) {
      runtime.status = 'error';
      runtime.fatal = true;
      runtime.lastError = FATAL_DISCONNECT_MESSAGES[code] || `Connexion refusée par Discord (code ${code}).`;
      log(runtime, 'error', runtime.lastError);
      persist();
      return;
    }
    // Coupure réseau, redémarrage de Discord… : discord.js reprend la session seul.
    runtime.status = 'starting';
    runtime.warning = `Reconnexion à Discord (code ${code || 'réseau'})…`;
    log(runtime, 'warn', `Connexion coupée (code ${code || 'réseau'}), reconnexion automatique.`);
    persist();
  });
  client.on(Events.ShardReconnecting, () => {
    runtime.status = 'starting';
    runtime.warning = 'Reconnexion à Discord…';
  });
  client.on(Events.ShardResume, () => {
    runtime.status = 'online';
    runtime.warning = null;
    runtime.fatal = false;
    reconnectState.delete(botId);
    const live = getBotContext(botId);
    if (live && live.bot.status !== 'online') {
      live.bot.status = 'online';
      persist();
    }
    log(runtime, 'info', 'Connexion Discord rétablie.');
  });
  client.on(Events.Error, (error) => {
    runtime.lastErrorAt = Date.now();
    runtime.lastError = error.message;
    if (error?.code === 'TokenInvalid' || /invalid token|unauthorized/i.test(String(error?.message || ''))) {
      runtime.status = 'error';
      runtime.fatal = true;
      runtime.lastError = 'Token refusé par Discord : recolle un token valide dans les réglages du bot.';
    }
    log(runtime, 'error', runtime.lastError);
  });
  client.on(Events.Warn, (message) => log(runtime, 'warn', message));
  client.on(Events.ChannelDelete, (channel) => ticketMeta.delete(channel.id));
  client.on(Events.InteractionCreate, safe((interaction) => handleInteraction(botId, interaction), 'Interaction'));
  client.on(Events.MessageCreate, safe((message) => handleMessage(botId, message), 'Message'));
  client.on(Events.GuildMemberAdd, safe((member) => handleMemberAdd(botId, member), 'Arrivée membre'));
  client.on(Events.GuildMemberRemove, safe((member) => handleMemberRemove(botId, member), 'Départ membre'));
  client.on(Events.GuildMemberUpdate, safe((oldMember, newMember) => handleMemberUpdate(botId, oldMember, newMember), 'Membre modifié'));
  client.on(Events.ChannelDelete, safe((channel) => handleChannelDelete(botId, channel), 'Salon supprimé'));
  client.on(Events.GuildRoleDelete, safe((role) => handleRoleDelete(botId, role), 'Rôle supprimé'));
  client.on(Events.MessageReactionAdd, safe((reaction, user) => handleReaction(botId, reaction, user), 'Réaction'));
  client.on(Events.VoiceStateUpdate, safe((oldState, newState) => handleTempVoice(botId, oldState, newState), 'Vocal'));
  for (const eventName of SCRIPT_EVENT_NAMES) {
    client.on(eventName, safe((...args) => runEventScripts(botId, eventName, args), `Script ${eventName}`));
  }
}

export async function stopBot(botId) {
  const runtime = runtimes.get(botId);
  if (!runtime) return;
  runtime.status = 'stopping';
  if (runtime.uptimeTimer) {
    clearInterval(runtime.uptimeTimer);
    runtime.uptimeTimer = null;
  }
  const context = getBotContext(botId);
  if (context) {
    uptimeFlush(context.bot);
    persist();
  }
  if (runtime.client) {
    runtime.client.removeAllListeners();
    await runtime.client.destroy().catch(() => {});
  }
  runtime.client = null;
  stopScriptTasks(botId);
  runtime.status = 'offline';
  runtime.tag = null;
  runtime.userId = null;
  runtime.guilds = [];
  runtime.mode = null;
  runtime.intents = [];
  runtime.startedAt = null;
  for (const key of chronos.keys()) if (key.startsWith(`${botId}:`)) chronos.delete(key);
  for (const [key, panel] of servicePanels) {
    if (!key.startsWith(`${botId}:`)) continue;
    if (panel.timer) clearInterval(panel.timer);
    servicePanels.delete(key);
  }
  log(runtime, 'info', 'Bot déconnecté.');
}

// Un refus définitif (token, intents) ne se répare pas en réessayant.
function fatalLoginReason(error) {
  const message = String(error?.message || '');
  if (error?.code === 'TokenInvalid' || /invalid token|unauthorized/i.test(message)) {
    return 'Token refusé par Discord : recolle un token valide dans les réglages du bot.';
  }
  if (isDisallowedIntents(error)) {
    return 'Intents privilégiés refusés : active « Server Members » et « Message Content » sur le portail Discord.';
  }
  return '';
}

export async function startBot(botId, { force = false } = {}) {
  const context = getBotContext(botId);
  if (!context) return null;
  const { bot } = context;
  const runtime = ensureRuntime(botId);
  if (!bot.tokenEnc) {
    runtime.status = 'offline';
    runtime.lastError = 'Aucun token Discord enregistré.';
    return getBotRuntime(botId);
  }
  if (bot.desiredStatus !== undefined && bot.desiredStatus !== 'online' && !force) {
    runtime.status = 'offline';
    return getBotRuntime(botId);
  }
  if (!force && (runtime.status === 'online' || runtime.status === 'starting')) return getBotRuntime(botId);
  if (runtime.client) await stopBot(botId);

  let token;
  try {
    token = decryptSecret(bot.tokenEnc);
  } catch (error) {
    runtime.status = 'error';
    runtime.lastError = `Token illisible : ${error.message}. Réenregistre le token.`;
    log(runtime, 'error', runtime.lastError);
    return getBotRuntime(botId);
  }

  runtime.status = 'starting';
  runtime.lastError = null;
  runtime.warning = null;
  runtime.fatal = false;
  log(runtime, 'info', 'Connexion à Discord…');

  const preferred =
    bot.discord?.privilegedIntents === false || process.env.DISCORD_PRIVILEGED_INTENTS === '0' ? ['safe'] : ['full', 'safe'];
  for (const mode of preferred) {
    const client = new Client({
      intents: mode === 'full' ? fullIntents() : safeIntents(),
      partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.GuildMember, Partials.User],
      // Mémoire bornée : sur une petite instance, un cache non limité finit par
      // faire tuer le processus (donc déconnecter tous les bots).
      makeCache: Options.cacheWithLimits({
        ...Options.DefaultMakeCacheSettings,
        PresenceManager: 0,
      }),
      sweepers: {
        presences: { interval: 600, lifetime: 1800, filter: () => true },
        messages: { interval: 900, lifetime: 3600, filter: () => true },
      },
    });
    runtime.client = client;
    runtime.mode = mode;
    runtime.intents = intentNames(mode);
    attachHandlers(client, botId);
    try {
      await client.login(token);
      runtime.status = runtime.status === 'starting' ? 'online' : runtime.status;
      if (mode === 'safe' && preferred[0] === 'full') {
        runtime.warning =
          'Intents privilégiés non activés sur le portail Discord : les commandes fonctionnent, mais l’accueil et la lecture des messages peuvent être limités.';
      }
      return getBotRuntime(botId);
    } catch (error) {
      client.removeAllListeners();
      await client.destroy().catch(() => {});
      runtime.client = null;
      if (mode === 'full' && isDisallowedIntents(error)) {
        log(runtime, 'warn', 'Intents privilégiés refusés par Discord, nouvelle tentative en mode sûr.');
        continue;
      }
      const fatalReason = fatalLoginReason(error);
      runtime.status = 'error';
      runtime.fatal = Boolean(fatalReason);
      runtime.lastErrorAt = Date.now();
      runtime.lastError = fatalReason || error.message;
      log(runtime, 'error', `Connexion impossible : ${runtime.lastError}`);
      return getBotRuntime(botId);
    }
  }
  return getBotRuntime(botId);
}

export async function restartBot(botId) {
  await stopBot(botId);
  return startBot(botId, { force: true });
}

function normalizeCommandName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32);
}

const PING_COMMAND_OPTIONS = [
  { type: 8, name: 'role', description: 'Rôle à mentionner', required: false },
  { type: 5, name: 'tous', description: 'Mentionner tous les rôles', required: false },
];

function pingRolesMention(guild) {
  const roles = guild?.roles?.cache?.filter((role) => !role.managed && role.id !== guild.id);
  const mentions = roles ? [...roles.values()].slice(0, 20).map((role) => `<@&${role.id}>`) : [];
  return mentions.join(' ') || '@everyone';
}

// /ping role:@Membre → cette mention ; /ping tous:true → tous les rôles ;
// sinon on retombe sur le réglage du déclencheur (rôle, tous, @everyone, @here).
function pingMentionFor(trigger, interaction, guild) {
  const all = interaction?.options?.getBoolean?.('tous');
  const picked = interaction?.options?.getRole?.('role');
  if (all) return pingRolesMention(guild);
  if (picked) return `<@&${picked.id}>`;
  const target = trigger?.pingTarget || 'role';
  if (target === 'everyone') return '@everyone';
  if (target === 'here') return '@here';
  if (target === 'all') return pingRolesMention(guild);
  const wanted = String(trigger?.role || '').trim().toLowerCase();
  const found = wanted
    ? guild?.roles?.cache?.find((role) => String(role.id) === wanted || role.name.toLowerCase() === wanted)
    : null;
  return found ? `<@&${found.id}>` : '@everyone';
}

function flowHasPingToken(flow) {
  return (flow.blocks || []).some((block) =>
    ['text', 'description', 'title', 'message', 'question'].some((key) => String(block?.[key] || '').includes('{{ping}}')),
  );
}

// Un flux ping qui n'utilise pas {{ping}} reçoit quand même la mention en tête
// de son premier message : le déclencheur sert à quelque chose sans réglage.
function withPingMention(flow, mention) {
  if (!mention || flowHasPingToken(flow)) return flow;
  const blocks = (flow.blocks || []).map((block) => ({ ...block }));
  const target = blocks.find(
    (block) =>
      ['message', 'reply', 'embed', 'dm', 'thread', 'ai'].includes(block.type) &&
      (String(block.text || '') || String(block.description || '') || String(block.message || '')),
  );
  if (!target) return flow;
  for (const key of ['text', 'description', 'message']) {
    if (String(target[key] || '').trim()) {
      target[key] = `${mention} ${target[key]}`;
      break;
    }
  }
  return { ...flow, blocks };
}

function commandList(bot, serverId) {
  const commands = new Map();
  for (const command of bot.commands || []) {
    if (command.enabled === false || scopedServerId(bot, command) !== serverId) continue;
    const name = normalizeCommandName(command.name);
    if (!name) continue;
    commands.set(name, { name, description: String(command.description || 'Commande KyllBot').slice(0, 100) });
  }
  for (const flow of bot.flows || []) {
    const type = flow.trigger?.type;
    if (flow.enabled === false || (type !== 'slash' && type !== 'ping')) continue;
    if (scopedServerId(bot, flow) !== serverId) continue;
    const name = normalizeCommandName(flow.trigger?.command);
    if (!name || commands.has(name)) continue;
    const entry = { name, description: String(flow.description || flow.name || 'Flux KyllBot').slice(0, 100) };
    if (type === 'ping') entry.options = PING_COMMAND_OPTIONS;
    commands.set(name, entry);
  }
  for (const script of scriptCommands(bot)) {
    if (commands.has(script.name)) continue;
    commands.set(script.name, script);
  }
  return [...commands.values()];
}

export async function syncBotCommands(botId) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const { bot } = context;
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const token = decryptSecret(bot.tokenEnc);
  const appId = bot.discordAccount?.id || (await discordRequest(token, '/users/@me')).id;
  const configured = (bot.discord?.servers || []).filter((server) => /^\d{17,20}$/.test(String(server.guildId || '')));
  const fallbackGuildId = String(bot.discord?.guildId || '').trim();
  if (!configured.length && /^\d{17,20}$/.test(fallbackGuildId)) {
    configured.push({ id: fallbackGuildId, guildId: fallbackGuildId, name: bot.discord.guildName || 'Serveur Discord' });
  }
  if (!configured.length) {
    throw new Error('Aucun serveur Discord configuré. Choisis un serveur avant de synchroniser les commandes.');
  }

  const warnings = [];
  let globalCleared = false;
  try {
    await discordRequest(token, `/applications/${appId}/commands`, { method: 'PUT', body: [] });
    globalCleared = true;
  } catch (error) {
    warnings.push(`Anciennes commandes globales non supprimées : ${error.message}`);
  }

  const results = [];
  let total = 0;
  let firstError = null;
  for (const server of configured) {
    const commands = commandList(bot, server.id);
    try {
      const data = await discordRequest(token, `/applications/${appId}/guilds/${server.guildId}/commands`, {
        method: 'PUT',
        body: commands,
      });
      const count = Array.isArray(data) ? data.length : commands.length;
      total += count;
      results.push({
        id: server.id,
        guildId: server.guildId,
        name: server.guildName || server.name || 'Serveur Discord',
        count,
        ok: true,
      });
    } catch (error) {
      firstError ||= error;
      results.push({
        id: server.id,
        guildId: server.guildId,
        name: server.guildName || server.name || 'Serveur Discord',
        count: 0,
        ok: false,
        error: error.message,
      });
    }
  }

  const runtime = ensureRuntime(botId);
  runtime.lastSyncAt = new Date().toISOString();
  runtime.commandCount = total;
  runtime.commandsByServer = results;
  const failed = results.filter((entry) => !entry.ok);
  runtime.lastError = failed.length === results.length ? firstError?.message || 'Aucun serveur accessible.' : null;
  if (failed.length === results.length) {
    throw new Error(`Synchronisation impossible : ${firstError?.message || 'aucun serveur accessible'}.`);
  }
  for (const entry of failed) warnings.push(`${entry.name} : ${entry.error}`);
  if (warnings.length) runtime.warning = warnings.join(' ');
  else if (runtime.warning?.startsWith('Commandes enregistrées globalement') || runtime.warning?.startsWith('Anciennes commandes')) {
    runtime.warning = null;
  }
  return {
    ok: true,
    count: total,
    guildId: activeDiscordServer(bot.discord)?.guildId || configured[0].guildId,
    global: false,
    globalCleared,
    servers: results,
    warning: warnings.join(' ') || null,
  };
}

export async function testBotConnection(botId) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const { bot } = context;
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const token = decryptSecret(bot.tokenEnc);
  const account = await validateDiscordToken(token);
  bot.discordAccount = account;
  if (!bot.discord?.guildId && account.guilds.length) {
    bot.discord = { ...(bot.discord || {}), guildId: account.guilds[0].id, guildName: account.guilds[0].name };
  }
  persist();
  let metadata = null;
  try {
    metadata = await syncDiscordMetadata(botId);
  } catch (error) {
    ensureRuntime(botId).warning = `Connexion OK, mais synchronisation des salons/rôles impossible : ${error.message}`;
  }
  return { ok: true, account, guilds: account.guilds, metadata, runtime: getBotRuntime(botId) };
}

export async function sendTestMessage(botId, channelRef) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const { bot } = context;
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const guildId = String(bot.discord?.guildId || '').trim();
  if (!guildId) throw new Error('Renseigne d’abord l’ID du serveur Discord dans les paramètres du bot.');
  const token = decryptSecret(bot.tokenEnc);
  const channels = await discordRequest(token, `/guilds/${guildId}/channels`);
  const wanted = channelRefName(channelRef).toLowerCase();
  const channel = wanted
    ? channels.find((entry) => entry.id === wanted || entry.name?.toLowerCase() === wanted)
    : channels.find((entry) => entry.type === ChannelType.GuildText) || channels.find((entry) => entry.type === ChannelType.GuildAnnouncement);
  if (!channel) throw new Error('Aucun salon textuel accessible sur ce serveur.');
  const message = await discordRequest(token, `/channels/${channel.id}/messages`, {
    method: 'POST',
    body: { content: '✅ **KyllBot Studio** est bien connecté à Discord. Ceci est un message de test réel.' },
  });
  return { ok: true, channel: { id: channel.id, name: channel.name }, messageId: message?.id || null };
}

async function resolveTargetChannel(bot, target, token) {
  const idRef = String(target.channelId || '').trim();
  const nameRef = String(target.channelName || '').trim();
  const ref = /^\d{17,20}$/.test(idRef) ? idRef : nameRef || idRef;
  if (!ref) throw new Error('Aucun salon configuré pour ce message.');
  if (/^\d{17,20}$/.test(ref)) return { id: ref, name: target.channelName || ref };

  const server = resolveDiscordServer(bot.discord, target.serverId);
  const guildId = String(server?.guildId || bot.discord?.guildId || '').trim();
  if (!guildId) throw new Error('Renseigne l’ID du serveur Discord dans les paramètres du bot.');
  const wanted = channelRefName(ref).toLowerCase();
  const known = (server?.channels?.length ? server.channels : bot.discord?.channels || []).find(
    (channel) => channel.id === ref || String(channel.name || '').toLowerCase() === wanted,
  );
  if (known && /^\d{17,20}$/.test(known.id)) return { id: known.id, name: known.name };

  const channels = await discordRequest(token, `/guilds/${guildId}/channels`);
  const channel = channels.find(
    (entry) => entry.id === ref || String(entry.name || '').toLowerCase() === wanted,
  );
  if (!channel) throw new Error(`Salon Discord introuvable : ${ref}`);
  return { id: channel.id, name: channel.name };
}

async function sendDiscordRestContent(token, channelId, body) {
  const content = body?.content == null ? null : String(body.content);
  if (content == null || content.length <= DISCORD_CONTENT_LIMIT) {
    return discordRequest(token, `/channels/${channelId}/messages`, { method: 'POST', body });
  }
  const base = { ...body };
  delete base.content;
  const chunks = splitDiscordContent(content);
  let last = null;
  for (let index = 0; index < chunks.length; index += 1) {
    const next = { ...base, content: chunks[index] };
    if (index > 0) {
      delete next.embeds;
      delete next.components;
    }
    last = await discordRequest(token, `/channels/${channelId}/messages`, { method: 'POST', body: next });
  }
  return last;
}

async function sendScheduledMessage(bot, scheduled) {
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  if (!scheduled.content) throw new Error('Le message programmé est vide.');
  const token = decryptSecret(bot.tokenEnc);
  const channel = await resolveTargetChannel(bot, scheduled, token);
  const message = await sendDiscordRestContent(token, channel.id, {
    content: scheduled.content,
    allowed_mentions: { parse: [] },
  });
  return { channel, messageId: message?.id || null };
}

export async function sendScheduledMessageNow(botId, scheduledId) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const scheduled = (context.bot.scheduledMessages || []).find((entry) => entry.id === scheduledId);
  if (!scheduled) throw new Error('Message programmé introuvable.');
  const result = await sendScheduledMessage(context.bot, scheduled);
  const due = scheduledMessageDue(scheduled, new Date());
  scheduled.lastSentAt = new Date().toISOString();
  if (due) scheduled.lastSentKey = due.key;
  scheduled.lastError = null;
  persist();
  recordEvent(context.ws, 'scheduled.run', {
    botId,
    scheduledId: scheduled.id,
    channelId: result.channel.id,
  });
  log(ensureRuntime(botId), 'info', `Message programmé « ${scheduled.label} » envoyé manuellement dans #${result.channel.name}.`);
  return { ok: true, channel: result.channel, messageId: result.messageId };
}

function savedMessagePayload(saved) {
  const payload = { allowed_mentions: { parse: [] } };
  if (saved.content) payload.content = String(saved.content);
  if (savedMessageHasEmbed(saved)) payload.embeds = [toEmbed(saved.embed).toJSON()];
  const buttons = (saved.buttons || []).slice(0, 5);
  if (buttons.length) {
    const row = new ActionRowBuilder();
    buttons.forEach((entry, index) => {
      const button = new ButtonBuilder().setLabel(String(entry.label || 'Bouton').slice(0, 80));
      if (entry.emoji) button.setEmoji(entry.emoji);
      if (entry.url) {
        button.setStyle(ButtonStyle.Link).setURL(entry.url);
      } else {
        const style =
          entry.style === 'secondary'
            ? ButtonStyle.Secondary
            : entry.style === 'success'
              ? ButtonStyle.Success
              : entry.style === 'danger'
                ? ButtonStyle.Danger
                : ButtonStyle.Primary;
        button.setStyle(style).setCustomId(`km:${saved.id}:${index}`.slice(0, 100));
      }
      row.addComponents(button);
    });
    payload.components = [row.toJSON()];
  }
  if (!payload.content && !payload.embeds && !payload.components) {
    throw new Error('Ce message sauvegardé est vide.');
  }
  return payload;
}

async function sendSavedMessage(bot, saved) {
  if (!bot.tokenEnc) throw new Error('Aucun token Discord enregistré.');
  const token = decryptSecret(bot.tokenEnc);
  const channel = await resolveTargetChannel(bot, saved, token);
  const message = await sendDiscordRestContent(token, channel.id, savedMessagePayload(saved));
  return { channel, messageId: message?.id || null };
}

export async function sendSavedMessageNow(botId, messageId) {
  const context = getBotContext(botId);
  if (!context) throw new Error('Bot introuvable.');
  const saved = (context.bot.savedMessages || []).find((entry) => entry.id === messageId);
  if (!saved) throw new Error('Message sauvegardé introuvable.');
  const result = await sendSavedMessage(context.bot, saved);
  saved.lastSentAt = new Date().toISOString();
  persist();
  recordEvent(context.ws, 'message.sent', {
    botId,
    messageId: saved.id,
    channelId: result.channel.id,
  });
  log(ensureRuntime(botId), 'info', `Message « ${saved.name || 'sans nom'} » envoyé dans #${result.channel.name}.`);
  return { ok: true, channel: result.channel, messageId: result.messageId };
}

let scheduledTickRunning = false;

async function processScheduledMessages() {
  if (scheduledTickRunning) return;
  scheduledTickRunning = true;
  try {
    for (const [botId, runtime] of runtimes) {
      if (runtime.status !== 'online' || !runtime.client) continue;
      const context = getBotContext(botId);
      if (!context) continue;
      const { bot, ws } = context;
      for (const scheduled of bot.scheduledMessages || []) {
        const due = scheduledMessageDue(scheduled, new Date());
        if (!due) continue;
        const attemptAt = new Date().toISOString();
        if (
          scheduled.lastAttemptKey === due.key &&
          scheduled.lastAttemptAt &&
          Date.now() - new Date(scheduled.lastAttemptAt).getTime() < 120000
        ) {
          continue;
        }
        scheduled.lastAttemptKey = due.key;
        scheduled.lastAttemptAt = attemptAt;
        try {
          const result = await sendScheduledMessage(bot, scheduled);
          scheduled.lastSentKey = due.key;
          scheduled.lastSentAt = attemptAt;
          scheduled.lastError = null;
          persist();
          recordEvent(ws, 'scheduled.sent', {
            botId,
            scheduledId: scheduled.id,
            channelId: result.channel.id,
          });
          log(runtime, 'info', `Message programmé « ${scheduled.label} » envoyé dans #${result.channel.name}.`);
        } catch (error) {
          scheduled.lastError = String(error.message || error).slice(0, 240);
          persist();
          log(runtime, 'error', `Message programmé « ${scheduled.label} » : ${scheduled.lastError}`);
        }
      }
    }
  } finally {
    scheduledTickRunning = false;
  }
}

setInterval(() => {
  processScheduledMessages().catch((error) => console.error('[scheduler]', error.message));
  processAutomationReminders().catch((error) => console.error('[reminders]', error.message));
}, 20000).unref();

// Codes de fermeture Discord qui ne se réparent pas tout seuls.
const FATAL_DISCONNECT_CODES = new Set([4004, 4010, 4011, 4012, 4013, 4014]);
const FATAL_DISCONNECT_MESSAGES = {
  4004: 'Token refusé par Discord (code 4004) : recolle un token valide dans les réglages du bot.',
  4010: 'Shard invalide (code 4010) : recrée le bot sur le portail Discord.',
  4011: 'Sharding obligatoire (code 4011) : le bot est sur trop de serveurs.',
  4012: 'Version d’API du gateway invalide (code 4012).',
  4013: 'Intents invalides (code 4013) : vérifie les intents cochés sur le portail Discord.',
  4014: 'Intents privilégiés refusés (code 4014) : active « Server Members » et « Message Content » sur le portail Discord.',
};

const WATCHDOG_INTERVAL_MS = Math.max(15000, Number(process.env.BOT_WATCHDOG_MS || 60000));
const reconnectState = new Map();
let watchdogTimer = null;

// Un bot doit rester connecté s'il a un token et que l'utilisateur ne l'a pas
// arrêté volontairement (desiredStatus). Un ancien « offline » venu d'une
// coupure réseau ne bloque donc plus la reconnexion automatique.
function wantsBotOnline(bot) {
  if (!bot.tokenEnc) return false;
  if (bot.desiredStatus) return bot.desiredStatus === 'online';
  return bot.status !== 'offline';
}

function botsToKeepOnline() {
  const list = [];
  for (const ws of Object.values(db.workspaces || {})) {
    for (const bot of ws.bots || []) {
      if (wantsBotOnline(bot)) list.push(bot);
    }
  }
  return list;
}

const RECONNECT_GRACE_MS = Math.max(60000, Number(process.env.BOT_RECONNECT_GRACE_MS || 180000));

export async function runBotWatchdog() {
  const now = Date.now();
  for (const bot of botsToKeepOnline()) {
    const runtime = runtimes.get(bot.id);
    const client = runtime?.client;
    const state = reconnectState.get(bot.id) || { attempts: 0, nextAt: 0, lastAttemptAt: 0, misses: 0 };
    if (client && typeof client.isReady === 'function' && client.isReady()) {
      reconnectState.delete(bot.id);
      continue;
    }
    if (runtime?.fatal) {
      // Token ou intents refusés : inutile de marteler le gateway Discord.
      if (!state.notified) {
        state.notified = true;
        reconnectState.set(bot.id, state);
        log(runtime, 'warn', 'Reconnexion en pause : corrige le token ou les intents du bot.');
      }
      continue;
    }
    state.misses = (state.misses || 0) + 1;
    // Une connexion en cours a droit à un délai : on ne coupe jamais un démarrage.
    if (now - state.lastAttemptAt < RECONNECT_GRACE_MS) {
      reconnectState.set(bot.id, state);
      continue;
    }
    if (state.misses < 2) {
      reconnectState.set(bot.id, state);
      continue;
    }
    if (now < state.nextAt) continue;
    state.attempts += 1;
    state.misses = 0;
    state.lastAttemptAt = now;
    state.nextAt = now + Math.min(10 * 60 * 1000, 20000 * 2 ** Math.min(state.attempts - 1, 5));
    reconnectState.set(bot.id, state);
    try {
      if (client) await stopBot(bot.id);
      await startBot(bot.id, { force: true });
      const live = runtimes.get(bot.id);
      if (live) log(live, 'info', `Reconnexion automatique (tentative ${state.attempts}).`);
    } catch (error) {
      console.error(`[Discord ${bot.id.slice(0, 8)}] reconnexion impossible : ${error.message}`);
    }
  }
}

let hierarchyTimer = null;

export async function runHierarchyRefresh() {
  const now = Date.now();
  for (const bot of botsToKeepOnline()) {
    for (const board of bot.hierarchyBoards || []) {
      const every = Math.max(5, Number(board.refreshMinutes) || 30) * 60000;
      if (board.lastRefreshAt && now - board.lastRefreshAt < every) continue;
      await refreshHierarchyBoard(board).catch(() => {});
    }
  }
}

export function startHierarchyRefresher() {
  if (hierarchyTimer || process.env.HIERARCHY_REFRESH === '0') return;
  hierarchyTimer = setInterval(() => {
    runHierarchyRefresh().catch(() => {});
  }, 60000);
  hierarchyTimer.unref?.();
  console.log('  Discord : actualisation des blocs Hiérarchie active (toutes les 60 s).');
}

export function startBotWatchdog() {
  if (watchdogTimer || process.env.BOT_WATCHDOG === '0') return;
  watchdogTimer = setInterval(() => {
    runBotWatchdog().catch(() => {});
  }, WATCHDOG_INTERVAL_MS);
  watchdogTimer.unref?.();
  console.log(`  Discord : surveillance des connexions active (toutes les ${Math.round(WATCHDOG_INTERVAL_MS / 1000)} s).`);
}

export function autostartBots() {
  if (process.env.DISCORD_AUTOSTART === '0') return;
  const bots = [];
  for (const ws of Object.values(db.workspaces || {})) {
    for (const bot of ws.bots || []) {
      if (wantsBotOnline(bot)) bots.push(bot);
    }
  }
  for (const bot of bots) startBot(bot.id).catch((error) => console.error(`[Discord ${bot.id.slice(0, 8)}]`, error.message));
  if (bots.length) console.log(`  Discord : ${bots.length} bot(s) en cours de connexion.`);
}

export async function shutdownBots() {
  await Promise.allSettled([...runtimes.keys()].map((botId) => stopBot(botId)));
}

export { getBotContext };

export { advanceModalPage, buildModal, buildServicePenaltyModal, parseModalFields, executeFlow, modalVariableKeys };

export { commandList, pingMentionFor, withPingMention };
