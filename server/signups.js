import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

export const SIGNUP_MAX_OPTIONS = 8;
export const SIGNUP_MAX_SLOTS = 10;
const SIGNUP_MAX_ROWS = 5;
const SIGNUP_RETENTION_MS = 30 * 864e5;
const SIGNUP_MAX_STORED = 200;

export function parseSignupOptions(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, SIGNUP_MAX_OPTIONS)
    .map((line) => {
      const [rawLabel, rawPlaces] = line.split('|');
      const places = Math.min(Math.max(Number.parseInt(String(rawPlaces || '1').trim(), 10) || 1, 1), SIGNUP_MAX_SLOTS);
      return { label: rawLabel.trim().slice(0, 80) || 'Option', places };
    })
    .filter((option) => option.label);
}

export function signupTotals(signup) {
  let taken = 0;
  let total = 0;
  for (const option of Array.isArray(signup?.options) ? signup.options : []) {
    const slots = Array.isArray(option.slots) ? option.slots : [];
    total += slots.length;
    taken += slots.filter(Boolean).length;
  }
  return { taken, total };
}

export function signupPayload(signup) {
  const options = Array.isArray(signup?.options) ? signup.options : [];
  const lines = options.map((option, index) => {
    const slots = Array.isArray(option.slots) ? option.slots : [];
    const names = slots.filter(Boolean).map((slot) => `\`${String(slot.name || 'Membre').slice(0, 24)}\``);
    const head = `**${index + 1}. ${option.label}** — ${slots.filter(Boolean).length}/${slots.length}`;
    return `${head}\n${names.length ? names.join(' · ') : '-# aucune inscription'}`;
  });

  const { taken, total } = signupTotals(signup);
  const header = [String(signup?.ping || '').trim(), `**${signup?.title || 'Inscription'}**`].filter(Boolean).join('\n');
  const body = signup?.description ? `${header}\n${signup.description}` : header;
  const sentAt = Math.floor((Number(signup?.createdAt) || Date.now()) / 1000);
  const footer = `-# Envoyé <t:${sentAt}:R> · ${taken}/${total} place(s) prise(s)`;

  const components = [];
  let truncated = false;
  for (const [index, option] of options.entries()) {
    const slots = Array.isArray(option.slots) ? option.slots : [];
    const columns = Math.min(5, Math.max(1, Math.ceil(Math.sqrt(slots.length))));
    for (let start = 0; start < slots.length; start += columns) {
      if (components.length >= SIGNUP_MAX_ROWS) {
        truncated = true;
        break;
      }
      const row = new ActionRowBuilder();
      slots.slice(start, start + columns).forEach((slot, offset) => {
        const position = start + offset;
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`kfsign:${signup.flowId}:${signup.blockId}:${index}x${position}`.slice(0, 100))
            .setLabel(slot ? `✅ ${String(slot.name || 'Membre').slice(0, 60)}` : `⬜ ${position + 1}`)
            .setStyle(slot ? ButtonStyle.Success : ButtonStyle.Secondary),
        );
      });
      components.push(row);
    }
    if (truncated) break;
  }

  const note = truncated ? '\n-# Certaines places ne sont pas affichées (limite de 5 rangées Discord).' : '';
  return { content: `${body}\n\n${lines.join('\n')}\n${footer}${note}`.slice(0, 2000), components };
}

export function claimSignupSlot(signup, { optionIndex, slotIndex, userId, userName }) {
  const option = signup?.options?.[optionIndex];
  const slots = Array.isArray(option?.slots) ? option.slots : null;
  if (!slots || !Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= slots.length) return null;

  const current = slots[slotIndex];
  if (current) {
    if (current.id !== userId) return { error: 'taken' };
    slots[slotIndex] = null;
    return { action: 'released', option: option.label, position: slotIndex + 1 };
  }
  if (slots.some((slot) => slot && slot.id === userId)) return { error: 'already' };

  slots[slotIndex] = { id: userId, name: String(userName || 'Membre').slice(0, 40), at: Date.now() };
  return { action: 'claimed', option: option.label, position: slotIndex + 1 };
}

export function pruneSignups(bot, now = Date.now()) {
  if (!bot?.signups || typeof bot.signups !== 'object') return;
  for (const [messageId, signup] of Object.entries(bot.signups)) {
    if (!signup || now - (Number(signup.createdAt) || 0) > SIGNUP_RETENTION_MS) delete bot.signups[messageId];
  }
  const entries = Object.entries(bot.signups).sort((a, b) => (Number(b[1]?.createdAt) || 0) - (Number(a[1]?.createdAt) || 0));
  for (const [messageId] of entries.slice(SIGNUP_MAX_STORED)) delete bot.signups[messageId];
}
