import crypto from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { db, persist } from './db.js';

export const CHECKLIST_MAX_ENTRIES = 200;
const MAX_LISTS_PER_BOT = 60;
const TTL_MS = 30 * 864e5;
const TOKEN_PATTERN = /^[\w-]{10,64}$/;

export function publicBaseUrl() {
  const explicit = String(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').trim();
  if (explicit) {
    try {
      return new URL(explicit).origin;
    } catch {
      /* valeur invalide : on ignore */
    }
  }
  return '';
}

export function listKey(guildId, name) {
  const slug = String(name || 'principale')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${String(guildId || 'dm')}:${slug || 'principale'}`;
}

function normalizeAction(action) {
  const source = action && typeof action === 'object' ? action : {};
  return {
    text: String(source.text || '').slice(0, 900),
    linkLabel: String(source.linkLabel || '').slice(0, 80),
    linkUrl: /^https?:\/\//i.test(String(source.linkUrl || '')) ? String(source.linkUrl).slice(0, 400) : '',
  };
}

export function panelConfig(list, panel) {
  const panels = list.panels && typeof list.panels === 'object' ? list.panels : {};
  const config = panels[panel] && typeof panels[panel] === 'object' ? panels[panel] : {};
  return {
    title: String(config.title || list.title || 'Validation').slice(0, 80),
    intro: String(config.intro ?? list.intro ?? '').slice(0, 400),
    message: String(config.message || '').slice(0, 900),
    buttonLabel: String(config.buttonLabel || 'Ouvrir la page').slice(0, 80),
    accept: normalizeAction(config.accept || list.accept),
    deny: normalizeAction(config.deny || list.deny),
  };
}

export function ensureChecklistList(bot, data) {
  if (!bot.checklistLists || typeof bot.checklistLists !== 'object' || Array.isArray(bot.checklistLists)) {
    bot.checklistLists = {};
  }
  if (bot.checklists) delete bot.checklists;

  const key = listKey(data.guildId, data.list);
  const now = Date.now();
  let list = bot.checklistLists[key];
  if (!list || typeof list !== 'object' || Array.isArray(list)) {
    list = {
      key,
      name: String(data.list || 'principale').slice(0, 40),
      guildId: String(data.guildId || 'dm'),
      flowId: String(data.flowId || '').slice(0, 60),
      blockId: String(data.blockId || '').slice(0, 60),
      title: 'Validation',
      intro: '',
      entries: [],
      panels: {},
      checkToken: crypto.randomBytes(12).toString('base64url'),
      createdAt: now,
      updatedAt: now,
    };
    bot.checklistLists[key] = list;
  }
  if (!Array.isArray(list.entries)) list.entries = [];
  if (!list.panels || typeof list.panels !== 'object') list.panels = {};
  if (!list.checkToken) list.checkToken = crypto.randomBytes(12).toString('base64url');
  const panel = data.panel === 'check' ? 'check' : 'register';
  const previous = list.panels[panel] && typeof list.panels[panel] === 'object' ? list.panels[panel] : {};
  const incomingAccept = data.accept && (data.accept.text || data.accept.linkUrl) ? data.accept : null;
  const incomingDeny = data.deny && (data.deny.text || data.deny.linkUrl) ? data.deny : null;
  list.panels[panel] = {
    title: String(data.title || previous.title || 'Validation').slice(0, 80),
    intro: String(data.intro || previous.intro || '').slice(0, 400),
    message: String(data.message || previous.message || '').slice(0, 900),
    buttonLabel: String(data.buttonLabel || previous.buttonLabel || 'Ouvrir la page').slice(0, 80),
    accept: normalizeAction(incomingAccept || previous.accept),
    deny: normalizeAction(incomingDeny || previous.deny),
  };
  if (data.flowId) list.flowId = String(data.flowId).slice(0, 60);
  if (data.blockId) list.blockId = String(data.blockId).slice(0, 60);
  list.updatedAt = now;
  pruneChecklistLists(bot, now);
  return list;
}

export function pruneChecklistLists(bot, now = Date.now()) {
  if (!bot.checklistLists || typeof bot.checklistLists !== 'object') return;
  for (const [key, list] of Object.entries(bot.checklistLists)) {
    if (!list || typeof list !== 'object' || now - Number(list.updatedAt || list.createdAt || 0) > TTL_MS) {
      delete bot.checklistLists[key];
    }
  }
  const remaining = Object.entries(bot.checklistLists);
  if (remaining.length > MAX_LISTS_PER_BOT) {
    remaining
      .sort((a, b) => Number(a[1]?.updatedAt || 0) - Number(b[1]?.updatedAt || 0))
      .slice(0, remaining.length - MAX_LISTS_PER_BOT)
      .forEach(([key]) => delete bot.checklistLists[key]);
  }
}

export function addChecklistEntry(list, { memberId, name }) {
  const id = String(memberId || '').trim();
  const now = Date.now();
  let entry = id ? (list.entries || []).find((item) => item.memberId === id) : null;
  if (!entry) {
    entry = {
      id: `e${(list.entries || []).length + 1}-${crypto.randomBytes(3).toString('hex')}`,
      memberId: /^\d{17,20}$/.test(id) ? id : '',
      name: String(name || 'Membre').slice(0, 80),
      active: true,
      state: null,
      token: crypto.randomBytes(12).toString('base64url'),
      joinedAt: now,
      updatedAt: now,
    };
    list.entries.push(entry);
    if (list.entries.length > CHECKLIST_MAX_ENTRIES) {
      list.entries.splice(0, list.entries.length - CHECKLIST_MAX_ENTRIES);
    }
  } else {
    entry.name = String(name || entry.name).slice(0, 80);
    entry.active = true;
    entry.updatedAt = now;
  }
  list.updatedAt = now;
  persist();
  return entry;
}

export function activeEntries(list) {
  return (list.entries || []).filter((entry) => entry.active !== false);
}

export function findByToken(token) {
  const clean = String(token || '').trim();
  if (!TOKEN_PATTERN.test(clean)) return null;
  for (const ws of Object.values(db.workspaces || {})) {
    for (const bot of ws.bots || []) {
      for (const list of Object.values(bot.checklistLists || {})) {
        if (!list || typeof list !== 'object') continue;
        if (list.checkToken === clean) return { ws, bot, list, kind: 'check' };
        const entry = (list.entries || []).find((item) => item.token === clean);
        if (entry) return { ws, bot, list, entry, kind: 'register' };
      }
    }
  }
  return null;
}

export function setEntryActive(list, entry, active) {
  entry.active = Boolean(active);
  entry.updatedAt = Date.now();
  list.updatedAt = entry.updatedAt;
  persist();
  return entry;
}

export async function markEntry(list, entry, action, { bot, sendDm }) {
  const state = action === 'no' ? 'no' : action === 'ok' ? 'ok' : null;
  if (!state) return { ok: false, status: 400, error: 'Action inconnue.' };

  entry.state = state;
  entry.updatedAt = Date.now();
  list.updatedAt = entry.updatedAt;
  persist();

  const check = panelConfig(list, 'check');
  const config = state === 'ok' ? check.accept : check.deny;
  let delivered = { ok: false, reason: 'Aucun message configuré.' };
  if ((config.text || config.linkUrl) && typeof sendDm === 'function') {
    if (!entry.memberId) {
      delivered = { ok: false, reason: 'Aucun compte Discord associé à cette personne.' };
    } else {
      delivered = await sendDm({
        botId: bot.id,
        guildId: list.guildId,
        memberId: entry.memberId,
        payload: buildDmPayload(config, list, entry),
      });
    }
  }
  return { ok: true, entry, delivered };
}

function applyTokens(text, list, entry) {
  return String(text || '')
    .replace(/{{\s*name\s*}}/g, entry.name)
    .replace(/{{\s*member\s*}}/g, entry.memberId ? `<@${entry.memberId}>` : entry.name)
    .replace(/{{\s*title\s*}}/g, panelConfig(list, 'check').title);
}

function buildDmPayload(config, list, entry) {
  const content = applyTokens(config.text, list, entry).slice(0, 1900);
  const payload = {};
  if (content) payload.content = content;
  if (config.linkUrl) {
    const button = new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setURL(config.linkUrl)
      .setLabel(String(config.linkLabel || 'Ouvrir').slice(0, 80));
    payload.components = [new ActionRowBuilder().addComponents(button)];
  }
  return payload;
}

const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const PAGE_CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:#0c0b12;color:#eceaf6;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px 16px 48px}
.wrap{max-width:640px;margin:0 auto}
header{margin-bottom:20px}
h1{margin:0 0 8px;font-size:22px;line-height:1.3}
.intro{margin:0;color:#a9a3c2;font-size:14px;line-height:1.6;white-space:pre-wrap}
.list{display:flex;flex-direction:column;gap:10px;margin-top:20px}
.item{display:flex;flex-direction:column;gap:4px}
.row{display:flex;align-items:center;gap:12px;justify-content:space-between;background:#16141f;border:1px solid #241f33;border-radius:14px;padding:12px 14px}
.row.ok{border-color:#2f6b46;background:#12241a}
.row.no{border-color:#6b2f39;background:#241216}
.name{font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis}
.sub{display:block;font-weight:400;font-size:12px;color:#8f89a8;margin-top:2px}
.actions{display:flex;gap:8px;flex-shrink:0}
button{font:inherit;font-size:14px;border-radius:10px;border:1px solid #2f2942;background:#1f1b2c;color:#eceaf6;padding:9px 13px;cursor:pointer;min-width:44px;transition:transform .08s ease,background .15s ease}
button:active{transform:scale(.96)}
button[data-action="ok"]{border-color:#2f6b46;background:#152c1f;color:#5fd39a}
button[data-action="no"]{border-color:#6b2f39;background:#2c1519;color:#ff8a9a}
button.wide{width:100%;padding:12px 16px;font-weight:600}
button svg{display:block}
button[disabled]{opacity:.45;cursor:default}
.card{background:#16141f;border:1px solid #241f33;border-radius:16px;padding:16px;margin-top:20px}
.card.ok{border-color:#2f6b46;background:#12241a}
.card.off{opacity:.7}
.note{margin-top:8px;font-size:12px;color:#8f89a8;min-height:16px}
.badge{display:inline-block;font-size:11px;padding:2px 8px;border-radius:999px;background:#241f33;color:#a9a3c2;margin-left:8px;vertical-align:middle}
.badge.ok{background:#1c3b28;color:#7fe0aa}
footer{margin-top:28px;font-size:12px;color:#6d6885;text-align:center}
`;

const shell = (title, body, { mode = '', token = '' } = {}) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)}</title>
<style>${PAGE_CSS}</style>
</head>
<body data-mode="${esc(mode)}" data-token="${esc(token)}">
  <div class="wrap">
${body}
    <footer>Lien privé — ne le partage pas.</footer>
  </div>
  <script src="/js/checklist.js?v=1.1.6" defer></script>
</body>
</html>`;

export function renderRegisterPage(list, entry) {
  const active = entry.active !== false;
  const panel = panelConfig(list, 'register');
  const body = `    <header>
      <h1>${esc(panel.title)}</h1>
      ${panel.intro ? `<p class="intro">${esc(panel.intro)}</p>` : ''}
    </header>
    <div class="card${active ? ' ok' : ' off'}" data-entry="${esc(entry.id)}">
      <div class="name">${esc(entry.name)}<span class="badge${active ? ' ok' : ''}">${active ? 'inscrit' : 'désinscrit'}</span></div>
      <div class="actions" style="margin-top:12px">
        <button type="button" class="wide" data-action="${active ? 'out' : 'in'}">${active ? 'Me désinscrire' : 'Je m’inscris'}</button>
      </div>
      <div class="note"></div>
    </div>`;
  return shell(panel.title, body, { mode: 'register', token: entry.token });
}

export function renderCheckPage(list) {
  const entries = activeEntries(list);
  const panel = panelConfig(list, 'check');
  const rows = entries
    .map(
      (entry) => `<div class="item" data-row="${esc(entry.id)}">
        <div class="row${entry.state === 'ok' ? ' ok' : entry.state === 'no' ? ' no' : ''}">
          <div class="name">${esc(entry.name)}${entry.memberId ? '' : '<span class="sub">compte Discord inconnu</span>'}</div>
          <div class="actions">
            <button type="button" data-action="ok" aria-label="Valider" title="Valider"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 10.5 8 14.5l8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <button type="button" data-action="no" aria-label="Refuser" title="Refuser"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
          </div>
        </div>
        <div class="note"></div>
      </div>`,
    )
    .join('\n');
  const body = `    <header>
      <h1>${esc(panel.title)}</h1>
      ${panel.intro ? `<p class="intro">${esc(panel.intro)}</p>` : ''}
      <p class="intro">${entries.length} personne(s) inscrite(s).</p>
    </header>
    <div class="list">${rows || '<p class="intro">Personne n’est encore inscrit.</p>'}</div>`;
  return shell(panel.title, body, { mode: 'check', token: list.checkToken });
}

export function renderChecklistNotFound() {
  return shell(
    'Page introuvable',
    `    <header><h1>Page introuvable</h1><p class="intro">Ce lien a expiré ou n’existe plus.</p></header>`,
  );
}
