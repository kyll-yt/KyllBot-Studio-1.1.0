import crypto from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { db, persist } from './db.js';

export const CHECKLIST_MAX_ROWS = 25;
const MAX_PER_BOT = 120;
const TTL_MS = 14 * 864e5;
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

export function parseChecklistRows(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, CHECKLIST_MAX_ROWS)
    .map((line) => {
      const parts = line.split('|');
      const rawRef = (parts.length > 1 ? parts.slice(1).join('|') : parts[0]).trim();
      const rawName = parts.length > 1 ? parts[0].trim() : '';
      const ref = rawRef.replace(/[<>]/g, '').replace(/^@/, '').trim();
      return { name: rawName || ref, ref };
    })
    .filter((row) => row.ref);
}

export function createChecklist(bot, data) {
  if (!bot.checklists || typeof bot.checklists !== 'object' || Array.isArray(bot.checklists)) bot.checklists = {};
  const now = Date.now();
  const token = crypto.randomBytes(18).toString('base64url');
  const rows = (Array.isArray(data.rows) ? data.rows : [])
    .slice(0, CHECKLIST_MAX_ROWS)
    .map((row, index) => ({
      id: `r${index + 1}`,
      name: String(row.name || 'Membre').slice(0, 80),
      memberId: /^\d{17,20}$/.test(String(row.memberId || '')) ? String(row.memberId) : '',
      state: null,
      updatedAt: null,
    }));
  const checklist = {
    token,
    flowId: String(data.flowId || '').slice(0, 60),
    blockId: String(data.blockId || '').slice(0, 60),
    guildId: String(data.guildId || '').slice(0, 40),
    channelId: String(data.channelId || '').slice(0, 40),
    title: String(data.title || 'Validation').slice(0, 80),
    intro: String(data.intro || '').slice(0, 400),
    rows,
    accept: normalizeAction(data.accept),
    deny: normalizeAction(data.deny),
    createdAt: now,
    updatedAt: now,
  };
  bot.checklists[token] = checklist;
  pruneChecklists(bot, now);
  persist();
  return checklist;
}

function normalizeAction(action) {
  const source = action && typeof action === 'object' ? action : {};
  return {
    text: String(source.text || '').slice(0, 900),
    linkLabel: String(source.linkLabel || '').slice(0, 80),
    linkUrl: /^https?:\/\//i.test(String(source.linkUrl || '')) ? String(source.linkUrl).slice(0, 400) : '',
  };
}

export function pruneChecklists(bot, now = Date.now()) {
  if (!bot.checklists || typeof bot.checklists !== 'object') return;
  const entries = Object.entries(bot.checklists);
  for (const [token, checklist] of entries) {
    if (!checklist || now - Number(checklist.createdAt || 0) > TTL_MS) delete bot.checklists[token];
  }
  const remaining = Object.entries(bot.checklists);
  if (remaining.length > MAX_PER_BOT) {
    remaining
      .sort((a, b) => Number(a[1]?.createdAt || 0) - Number(b[1]?.createdAt || 0))
      .slice(0, remaining.length - MAX_PER_BOT)
      .forEach(([token]) => delete bot.checklists[token]);
  }
}

export function findChecklist(token) {
  const clean = String(token || '').trim();
  if (!TOKEN_PATTERN.test(clean)) return null;
  for (const ws of Object.values(db.workspaces || {})) {
    for (const bot of ws.bots || []) {
      const checklist = bot.checklists?.[clean];
      if (checklist) return { ws, bot, checklist };
    }
  }
  return null;
}

export async function markChecklist(token, rowId, action, sendDm) {
  const found = findChecklist(token);
  if (!found) return { ok: false, status: 404, error: 'Page introuvable ou expirée.' };
  const { bot, checklist } = found;
  const row = (checklist.rows || []).find((entry) => entry.id === String(rowId || ''));
  if (!row) return { ok: false, status: 404, error: 'Ligne introuvable.' };
  const state = action === 'no' ? 'no' : action === 'ok' ? 'ok' : null;
  if (!state) return { ok: false, status: 400, error: 'Action inconnue.' };

  row.state = state;
  row.updatedAt = Date.now();
  checklist.updatedAt = row.updatedAt;
  persist();

  const config = state === 'ok' ? checklist.accept : checklist.deny;
  let delivered = { ok: false, reason: 'Aucun message configuré.' };
  if ((config.text || config.linkUrl) && typeof sendDm === 'function') {
    if (!row.memberId) {
      delivered = { ok: false, reason: 'Aucun compte Discord associé à cette personne.' };
    } else {
      delivered = await sendDm({
        botId: bot.id,
        guildId: checklist.guildId,
        memberId: row.memberId,
        payload: buildDmPayload(config, checklist, row),
      });
    }
  }
  return { ok: true, row, delivered, checklist };
}

function applyTokens(text, checklist, row) {
  return String(text || '')
    .replace(/{{\s*name\s*}}/g, row.name)
    .replace(/{{\s*member\s*}}/g, row.memberId ? `<@${row.memberId}>` : row.name)
    .replace(/{{\s*title\s*}}/g, checklist.title);
}

function buildDmPayload(config, checklist, row) {
  const content = applyTokens(config.text, checklist, row).slice(0, 1900);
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
button svg{display:block}
button[disabled]{opacity:.45;cursor:default}
.note{margin-top:8px;font-size:12px;color:#8f89a8;min-height:16px}
footer{margin-top:28px;font-size:12px;color:#6d6885;text-align:center}
`;



export function renderChecklistPage(checklist) {
  const rows = (checklist.rows || [])
    .map(
      (row) => `<div class="item" data-row="${esc(row.id)}">
        <div class="row${row.state === 'ok' ? ' ok' : row.state === 'no' ? ' no' : ''}">
          <div class="name">${esc(row.name)}${row.memberId ? '' : '<span class="sub">compte Discord inconnu</span>'}</div>
          <div class="actions">
            <button type="button" data-action="ok" aria-label="Valider" title="Valider"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 10.5 8 14.5l8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <button type="button" data-action="no" aria-label="Refuser" title="Refuser"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
          </div>
        </div>
        <div class="note"></div>
      </div>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(checklist.title)}</title>
<style>${PAGE_CSS}</style>
</head>
<body data-token="${esc(checklist.token)}">
  <div class="wrap">
    <header>
      <h1>${esc(checklist.title)}</h1>
      ${checklist.intro ? `<p class="intro">${esc(checklist.intro)}</p>` : ''}
    </header>
    <div class="list">${rows || '<p class="intro">Aucune personne à valider.</p>'}</div>
    <footer>Lien privé — ne le partage pas.</footer>
  </div>
  <script src="/js/checklist.js?v=1.1.6" defer></script>
</body>
</html>`;
}

export function renderChecklistNotFound() {
  return `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page introuvable</title>
<style>${PAGE_CSS}</style></head>
<body><div class="wrap"><header><h1>Page introuvable</h1><p class="intro">Ce lien a expiré ou n’existe plus.</p></header></div></body>
</html>`;
}
