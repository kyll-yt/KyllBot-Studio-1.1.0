import vm from 'node:vm';

// Les scripts du studio tournent ici, dans le processus du bot, avec un
// contexte minimal : pas de require, pas de process, pas de fichiers.
const RUN_TIMEOUT_MS = 5000;
const EXECUTE_TIMEOUT_MS = 15000;
const TIMER_LIMIT_MS = 24 * 60 * 60 * 1000;
const MAX_TIMERS_PER_RUN = 20;

export const SCRIPT_EVENT_NAMES = [
  'guildMemberAdd',
  'guildMemberRemove',
  'guildMemberUpdate',
  'messageDelete',
  'messageUpdate',
  'voiceStateUpdate',
];

export function enabledScripts(bot) {
  return (Array.isArray(bot?.scripts) ? bot.scripts : []).filter(
    (script) => script && script.enabled !== false && String(script.code || '').trim(),
  );
}

// Les rappels (setTimeout) lancés par un script vivent après execute() :
// on les garde par bot pour pouvoir les couper à la déconnexion.
const activeTimers = new Map();

export function clearScriptTimers(botId) {
  const bucket = activeTimers.get(botId);
  if (!bucket) return;
  for (const timers of bucket) timers.clearAll();
  activeTimers.delete(botId);
}

function trackTimers(botId, timers) {
  if (!botId) return;
  let bucket = activeTimers.get(botId);
  if (!bucket) {
    bucket = new Set();
    activeTimers.set(botId, bucket);
  }
  bucket.add(timers);
  if (bucket.size > 100) bucket.delete(bucket.values().next().value);
}

function createTimers() {
  const pending = new Map();
  let sequence = 0;
  return {
    setTimeout(fn, ms, ...args) {
      if (typeof fn !== 'function' || pending.size >= MAX_TIMERS_PER_RUN) return 0;
      const id = ++sequence;
      const delay = Math.min(Math.max(Number(ms) || 0, 0), TIMER_LIMIT_MS);
      const timer = setTimeout(() => {
        pending.delete(id);
        try {
          fn(...args);
        } catch {
          // Un rappel qui échoue ne doit pas tuer le bot.
        }
      }, delay);
      timer.unref?.();
      pending.set(id, timer);
      return id;
    },
    clearTimeout(id) {
      const timer = pending.get(Number(id));
      if (!timer) return;
      clearTimeout(timer);
      pending.delete(Number(id));
    },
    clearAll() {
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    },
  };
}

function sandboxFor(timers) {
  const module = { exports: {} };
  return {
    module,
    exports: module.exports,
    console: { log() {}, info() {}, warn() {}, error() {}, debug() {} },
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
  };
}

function loadModule(code, timers) {
  const sandbox = sandboxFor(timers);
  const script = new vm.Script(String(code), { filename: 'script.js' });
  script.runInNewContext(sandbox, { timeout: RUN_TIMEOUT_MS });
  const exported = sandbox.module.exports;
  return exported && typeof exported === 'object' ? exported : null;
}

const META_CACHE = new Map();

// Les options du script (nom, mot-clé, événement, intervalle) sont lues dans le
// module exporté, avec un cache par version pour ne pas recharger à chaque message.
export function scriptMeta(script) {
  const key = `${script?.id || ''}:${script?.updatedAt || ''}:${String(script?.code || '').length}`;
  if (META_CACHE.has(key)) return META_CACHE.get(key);
  let meta = { name: '', description: '', match: '', event: '', every: 0, options: [] };
  try {
    const exported = loadModule(script.code, createTimers());
    const data = exported?.data || {};
    meta = {
      name: String(data.name || script?.trigger || '').trim().slice(0, 32),
      description: String(data.description || '').trim().slice(0, 100) || 'Commande KyllBot',
      match: String(exported?.match || script?.trigger || '').trim().slice(0, 80),
      event: String(exported?.event || '').trim(),
      every: Math.max(0, Number(exported?.every) || 0),
      options: Array.isArray(data.options) ? data.options : [],
    };
  } catch {
    meta.name = String(script?.trigger || '').trim().slice(0, 32);
    meta.match = String(script?.trigger || '').trim().slice(0, 80);
  }
  if (META_CACHE.size > 200) META_CACHE.clear();
  META_CACHE.set(key, meta);
  return meta;
}

export function normalizeScriptCommand(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32);
}

export function messageMatches(match, content) {
  const needle = String(match || '').trim().toLowerCase();
  if (!needle) return false;
  const text = String(content || '').toLowerCase();
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}($|[^\\p{L}\\p{N}_])`, 'u').test(text);
}

export function scriptCommands(bot) {
  const commands = [];
  const seen = new Set();
  for (const script of enabledScripts(bot)) {
    if (script.mode !== 'slash') continue;
    const meta = scriptMeta(script);
    const name = normalizeScriptCommand(meta.name);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const options = meta.options
      .filter((option) => option && option.name)
      .slice(0, 10)
      .map((option) => ({
        name: normalizeScriptCommand(option.name) || 'option',
        description: String(option.description || 'Option').slice(0, 100),
        type: Number(option.type) || 3,
        required: Boolean(option.required),
      }));
    commands.push({ name, description: meta.description, options });
  }
  return commands;
}

export function findScriptForCommand(bot, commandName) {
  const target = normalizeScriptCommand(commandName);
  return (
    enabledScripts(bot).find((script) => script.mode === 'slash' && normalizeScriptCommand(scriptMeta(script).name) === target) ||
    null
  );
}

export function findMessageScripts(bot, content) {
  return enabledScripts(bot).filter(
    (script) => script.mode === 'message' && messageMatches(scriptMeta(script).match, content),
  );
}

export function findEventScripts(bot, eventName) {
  return enabledScripts(bot).filter((script) => script.mode === 'event' && scriptMeta(script).event === eventName);
}

export function findTaskScripts(bot) {
  return enabledScripts(bot).filter((script) => script.mode === 'task' && scriptMeta(script).every > 0);
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} : délai dépassé (${ms} ms).`)), ms);
    timer.unref?.();
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function runScript({ botId, bot, script, client, guild = null, channel = null, extra = {}, log = () => {} }) {
  const timers = createTimers();
  let exported;
  try {
    exported = loadModule(script.code, timers);
  } catch (error) {
    throw new Error(`chargement impossible : ${error.message}`);
  }
  if (!exported || typeof exported.execute !== 'function') {
    throw new Error('le script n’a pas de fonction execute().');
  }
  const config = {
    serverName: guild?.name || '',
    serverId: guild?.id || '',
    botName: bot?.name || 'KyllBot',
  };
  const context = {
    client,
    guild,
    channel,
    config,
    log: (...args) => log(args.map((value) => (typeof value === 'string' ? value : JSON.stringify(value))).join(' ')),
    ...extra,
  };
  trackTimers(botId, timers);
  await withTimeout(Promise.resolve(exported.execute(context)), EXECUTE_TIMEOUT_MS, 'execute()');
}
