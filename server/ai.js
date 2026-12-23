import { randomUUID } from 'node:crypto';
import { cleanAIPrompt, localAIResponse, wikipediaAIResponse, wikidataLeaderAnswer } from './local-ai.js';
import { capabilitiesPrompt } from './capabilities.js';

const AI_SYSTEM_PROMPT =
  'Tu es KyllBot, un assistant francophone amical, polyvalent et naturel. ' +
  'Tu réponds à toutes les questions, même très variées ou hors sujet Discord. ' +
  'Quand la question demande un fait, donne la réponse directement, sans tourner autour du pot. ' +
  'Sois chaleureux et concis (2 à 4 phrases). ' +
  'Si on te donne une liste ou plusieurs éléments cochés, garde un élément par ligne, sans les coller. ' +
  'Si tu n’es pas sûr d’un fait précis, dis-le et propose de vérifier au lieu d’inventer. ' +
  'Ne réponds jamais par une formule vide du type « j’ai bien noté » : apporte une vraie réponse ou une piste concrète. ' +
  'Si on t’insulte ou te provoque, ne te défends pas et ne réponds jamais sur le même ton : ' +
  'ignore la provocation ou réponds calmement en une phrase courte, sans insulter personne. ' +
  'Ne parle jamais de clé API, de mode local, de limitations techniques ou de service externe.';

const WIKI_FIRST =
  /^(?:qui a (?:peint|invent[ée]e?|d[ée]couvert[e]?|[ée]crit[e]?|compos[ée]e?|r[ée]alis[ée]e?|fond[ée]e?|cr[ée][ée]e?)|quand (?:a|est|ont|eu)|où (?:est|se trouve|se situe)|combien (?:de|d['’]|mesure|p[èe]se|co[ûu]te)|qu['’]est[- ]ce que|quel(?:le)? (?:est|sont) (?:la|le|les|l['’])?(?:capitale|plus|nombre|superficie|population|longueur|hauteur|dur[ée]e|date|origine|r[ôo]le|fonction))/i;

const LEADER_QUESTION = /(?:pr[ée]sident(?:e)?|premi(?:er|ère) ministre)/i;

const AI_RUNTIME = { key: '', model: '', provider: '' };
const AI_PROVIDERS = new Set(['openai', 'auto', 'free', 'local']);

export function setAIConfig(config = {}) {
  AI_RUNTIME.key = String(config.key || '').trim();
  AI_RUNTIME.model = String(config.model || '').trim();
  AI_RUNTIME.provider = AI_PROVIDERS.has(config.provider) ? config.provider : '';
}

export function aiConfigStatus() {
  const key = AI_RUNTIME.key || String(process.env.OPENAI_API_KEY || '').trim();
  return {
    provider: AI_RUNTIME.provider || (key ? 'openai' : 'free'),
    model: AI_RUNTIME.model || String(process.env.OPENAI_MODEL || '').trim() || DEFAULT_OPENAI_MODEL,
    hasKey: Boolean(key),
    keySource: AI_RUNTIME.key ? 'studio' : key ? 'serveur' : 'aucune',
  };
}

const AI_CACHE = new Map();
const AI_CACHE_TTL = 10 * 60 * 1000;
const AI_HISTORY = new Map();
const AI_HISTORY_TTL = 30 * 60 * 1000;
const AI_HISTORY_LIMIT = 8;
const AI_LOG_LIMIT = 80;

function aiHistoryKey({ bot, guild, channel, member, interaction }) {
  const userId = member?.id || interaction?.user?.id || 'anon';
  return `${bot?.id || 'bot'}:${guild?.id || 'dm'}:${channel?.id || 'none'}:${userId}`;
}

function readAIHistory(key) {
  const entry = AI_HISTORY.get(key);
  if (!entry || Date.now() - entry.updatedAt > AI_HISTORY_TTL) {
    AI_HISTORY.delete(key);
    return [];
  }
  return entry.messages;
}

function rememberAIMessage(key, role, content) {
  const text = String(content || '').trim().slice(0, 1200);
  if (!text) return;
  const entry = AI_HISTORY.get(key);
  const messages = entry && Date.now() - entry.updatedAt <= AI_HISTORY_TTL ? entry.messages : [];
  messages.push({ role, content: text });
  if (messages.length > AI_HISTORY_LIMIT) messages.splice(0, messages.length - AI_HISTORY_LIMIT);
  AI_HISTORY.set(key, { messages, updatedAt: Date.now() });
  if (AI_HISTORY.size > 500) AI_HISTORY.delete(AI_HISTORY.keys().next().value);
}

function readAICache(key) {
  const entry = AI_CACHE.get(key);
  if (!entry || Date.now() - entry.at > AI_CACHE_TTL) {
    AI_CACHE.delete(key);
    return null;
  }
  return entry.text;
}

function writeAICache(key, text) {
  if (!text) return text;
  AI_CACHE.set(key, { text, at: Date.now() });
  if (AI_CACHE.size > 300) AI_CACHE.delete(AI_CACHE.keys().next().value);
  return text;
}

function aiMessages(history, userPrompt) {
  return [
    { role: 'system', content: `${AI_SYSTEM_PROMPT}\n\n${capabilitiesPrompt()}` },
    ...history.slice(-AI_HISTORY_LIMIT),
    { role: 'user', content: userPrompt },
  ];
}

function aiResponseText(data) {
  const text = data?.choices?.[0]?.message?.content;
  return typeof text === 'string' && text.trim() ? text.trim() : null;
}

async function callOpenAI({ key, model, messages, maxTokens }) {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages,
        max_tokens: Math.min(Math.max(Number(maxTokens) || 300, 50), 4000),
        temperature: 0.4,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`API IA ${response.status}`);
    return aiResponseText(await response.json());
  } catch {
    return null;
  }
}

async function callFreeAI({ messages, maxTokens }) {
  const limit = Math.min(Math.max(Number(maxTokens) || 300, 200), 1000);
  const attempts = [
    {
      url: 'https://text.pollinations.ai/openai',
      body: { model: 'openai-fast', messages, max_tokens: Math.max(limit, 600), temperature: 0.4 },
    },
    {
      url: 'https://api.llm7.io/v1/chat/completions',
      body: { model: 'gpt-oss:20b', messages, max_tokens: Math.max(limit, 900), temperature: 0.4 },
    },
  ];
  for (const attempt of attempts) {
    try {
      const response = await fetch(attempt.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attempt.body),
        signal: AbortSignal.timeout(9000),
      });
      if (!response.ok) continue;
      const text = aiResponseText(await response.json());
      if (text) return text;
    } catch {
      // Try the next free provider.
    }
  }
  return null;
}

async function askAI({ model, prompt, maxTokens, provider = 'auto', history = [] }) {
  const key = AI_RUNTIME.key || process.env.OPENAI_API_KEY;
  const userPrompt = cleanAIPrompt(prompt);
  if (!userPrompt) return localAIResponse(userPrompt);

  const quick = localAIResponse(userPrompt, { fallback: false });
  if (quick) return quick;

  const historyText = history.map((item) => item.content || '').join(' ');
  const nameMatch = `${historyText} ${userPrompt}`.match(
    /(?:je m['’]appelle|mon pr[ée]nom est|mon nom est)\s+([A-Za-zÀ-ÖØ-öø-ÿ'’-]{2,30})/i,
  );
  const asksName =
    /(?:quel(?:le)? (?:est|sont)|comment (?:je )?m['’]appelle|qui suis[- ]je|mon pr[ée]nom|tu (?:connais|sais|te souviens)|sais[- ]tu|connais[- ]tu|rappelle.*pr[ée]nom)/i.test(
      userPrompt,
    );
  if (asksName && nameMatch) return `Tu t’appelles **${nameMatch[1]}**.`;

  const mode = provider === 'local' ? 'local' : key ? 'openai' : 'free';
  if (mode === 'local') {
    return asksName
      ? 'Je ne connais pas encore ton prénom. Dis-moi « Je m’appelle ... » et je m’en souviendrai pour la suite de la conversation.'
      : localAIResponse(userPrompt);
  }

  const cacheKey = `${mode}|${model || 'auto'}|${userPrompt}|${history.slice(-2).map((item) => item.content).join('|')}`;
  const cached = readAICache(cacheKey);
  if (cached) return cached;

  if (mode === 'free' && LEADER_QUESTION.test(userPrompt)) {
    const leader = await wikidataLeaderAnswer(userPrompt);
    if (leader) return writeAICache(cacheKey, leader);
  }
  if (mode === 'free' && WIKI_FIRST.test(userPrompt)) {
    const wikiFirst = await wikipediaAIResponse(userPrompt);
    if (wikiFirst) return writeAICache(cacheKey, wikiFirst);
  }

  const messages = aiMessages(history, userPrompt);
  if (mode === 'openai') {
    const answer = await callOpenAI({ key, model, messages, maxTokens });
    if (answer) return writeAICache(cacheKey, answer);
  }

  const freeAnswer = await callFreeAI({ messages, maxTokens });
  if (freeAnswer) return writeAICache(cacheKey, freeAnswer);

  const wikiAnswer = await wikipediaAIResponse(userPrompt);
  if (wikiAnswer) return writeAICache(cacheKey, wikiAnswer);

  if (asksName) {
    return 'Je ne connais pas encore ton prénom. Dis-moi « Je m’appelle ... » et je m’en souviendrai pour la suite de la conversation.';
  }

  return localAIResponse(userPrompt);
}

function appendAIConversation(bot, entries) {
  if (!bot || !Array.isArray(entries) || !entries.length) return [];
  const clean = entries
    .map((entry) => {
      const reply = String(entry?.reply || '').trim().slice(0, 4000);
      if (!reply) return null;
      return {
        id: String(entry?.id || randomUUID()),
        at: String(entry?.at || new Date().toISOString()),
        guildId: String(entry?.guildId || '').slice(0, 40),
        guildName: String(entry?.guildName || '').slice(0, 100),
        channelId: String(entry?.channelId || '').slice(0, 40),
        channelName: String(entry?.channelName || '').slice(0, 100),
        userId: String(entry?.userId || '').slice(0, 40),
        userName: String(entry?.userName || 'Membre').slice(0, 80),
        userTag: String(entry?.userTag || '').slice(0, 80),
        userAvatar: String(entry?.userAvatar || '').slice(0, 500),
        message: String(entry?.message || '').slice(0, 1000),
        prompt: String(entry?.prompt || '').slice(0, 1200),
        reply,
        model: String(entry?.model || '').slice(0, 80),
        provider: String(entry?.provider || 'auto').slice(0, 20),
        flowId: String(entry?.flowId || '').slice(0, 80),
        flowName: String(entry?.flowName || '').slice(0, 80),
      };
    })
    .filter(Boolean);
  if (!clean.length) return [];
  bot.aiLog = [...clean, ...(Array.isArray(bot.aiLog) ? bot.aiLog : [])].slice(0, AI_LOG_LIMIT);
  return clean;
}

const OPENAI_DEFAULT_BASE = 'https://api.openai.com/v1';
export const DEFAULT_OPENAI_MODEL = 'gpt-6.2-astra';
const OPENAI_MODEL_FALLBACKS = ['gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-4o-mini'];
// Les modèles de raisonnement (GPT-6, GPT-5, o1…o4) refusent temperature/top_p
// et attendent max_completion_tokens au lieu de max_tokens.
const REASONING_MODEL = /^(gpt-6|gpt-5|o[1-4])/i;

function isReasoningModel(model) {
  return REASONING_MODEL.test(String(model || '').trim());
}

function openAIBody({ model, messages, limit, temperature, json }) {
  const body = { model, messages };
  if (isReasoningModel(model)) {
    body.max_completion_tokens = limit;
    const effort = String(process.env.OPENAI_REASONING_EFFORT || '').trim();
    if (['low', 'medium', 'high', 'xhigh', 'max'].includes(effort)) body.reasoning_effort = effort;
  } else {
    body.max_tokens = limit;
    body.temperature = temperature;
  }
  if (json) body.response_format = { type: 'json_object' };
  return body;
}

function modelChain(preferred) {
  return [...new Set([preferred, ...OPENAI_MODEL_FALLBACKS].map((id) => String(id || '').trim()).filter(Boolean))];
}

async function callOpenAICompatible({ key, baseUrl, messages, limit, temperature, json, timeout, preferredModel }) {
  for (const model of modelChain(preferredModel)) {
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(openAIBody({ model, messages, limit, temperature, json })),
        signal: AbortSignal.timeout(timeout),
      });
      if (response.ok) {
        const text = aiResponseText(await response.json());
        if (text) return text;
        continue;
      }
      const detail = await response.text().catch(() => '');
      const modelIssue = response.status === 404 || (response.status === 400 && /model/i.test(detail));
      if (!modelIssue) return null;
    } catch {
      return null;
    }
  }
  return null;
}

async function chatComplete({ messages, maxTokens = 600, temperature = 0.4, model = '', json = false, timeoutMs = 15000, provider = '', apiKey = '' } = {}) {
  if (!Array.isArray(messages) || !messages.length) return null;
  const mode = AI_PROVIDERS.has(provider) ? provider : AI_RUNTIME.provider || 'auto';
  if (mode === 'local') return null;
  const preferredModel = String(model || AI_RUNTIME.model || process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL).trim();
  const cap = isReasoningModel(preferredModel) ? 32000 : 8000;
  const limit = Math.min(Math.max(Number(maxTokens) || 600, 50), cap);
  const key = String(apiKey || AI_RUNTIME.key || process.env.OPENAI_API_KEY || '').trim();
  const baseUrl = String(process.env.OPENAI_BASE_URL || OPENAI_DEFAULT_BASE).replace(/\/+$/, '');
  const timeout = Math.max(Number(timeoutMs) || 15000, 10000);

  if (key) {
    const answer = await callOpenAICompatible({
      key,
      baseUrl,
      messages,
      limit,
      temperature,
      json,
      timeout,
      preferredModel,
    });
    if (answer) return answer;
  }

  // ChatGPT demandé explicitement : on ne remplace pas la réponse par un proxy gratuit.
  if (mode === 'openai') return null;

  const attempts = [
    {
      url: 'https://text.pollinations.ai/openai',
      body: { model: 'openai-fast', messages, max_tokens: Math.min(limit, 8000), temperature },
    },
    {
      url: 'https://api.llm7.io/v1/chat/completions',
      body: { model: 'gpt-oss:20b', messages, max_tokens: Math.min(limit, 8000), temperature },
    },
  ];

  for (const attempt of attempts) {
    try {
      const response = await fetch(attempt.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attempt.body),
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) continue;
      const text = aiResponseText(await response.json());
      if (text) return text;
    } catch {
      // Try the next provider.
    }
  }
  return null;
}

export { AI_LOG_LIMIT, aiHistoryKey, appendAIConversation, askAI, chatComplete, readAIHistory, rememberAIMessage };
