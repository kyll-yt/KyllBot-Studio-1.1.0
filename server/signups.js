import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder } from 'discord.js';

export const SIGNUP_MAX_OPTIONS = 25;
const SIGNUP_MAX_ENTRIES = 25;
const SIGNUP_RETENTION_MS = 30 * 864e5;
const SIGNUP_MAX_STORED = 200;

export function parseSignupOptions(text) {
  const seen = new Set();
  const options = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const label = line.trim().slice(0, 100);
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    options.push(label);
    if (options.length >= SIGNUP_MAX_OPTIONS) break;
  }
  return options;
}

function signupOptions(signup) {
  return (Array.isArray(signup?.options) ? signup.options : [])
    .map((option) => String(typeof option === 'string' ? option : option?.label || '').trim())
    .filter(Boolean);
}

export function signupPayload(signup) {
  const options = signupOptions(signup);
  const entries = Object.entries(signup?.entries && typeof signup.entries === 'object' ? signup.entries : {})
    .map(([id, entry]) => ({ id, ...entry }));
  const sentAt = Math.floor((Number(signup?.createdAt) || Date.now()) / 1000);
  const header = [String(signup?.ping || '').trim(), `**${signup?.title || 'Inscription'}**`, String(signup?.description || '').trim()]
    .filter(Boolean)
    .join('\n');
  const content = `${header}\n-# Envoyé <t:${sentAt}:R> · ${entries.length} réponse(s) enregistrée(s)`;

  const embed = new EmbedBuilder().setColor(0x7c5cff);
  if (!entries.length) {
    const possible = options.length ? `\n\n**Réponses possibles** : ${options.join(' · ')}` : '';
    embed.setDescription(
      `Aucune réponse enregistrée. Choisis une ou plusieurs réponses dans le menu, puis clique sur **Enregistrer**.${possible}`.slice(0, 2048),
    );
  } else {
    embed.setTitle('Réponses');
    for (const entry of entries.slice(0, SIGNUP_MAX_ENTRIES)) {
      const picks = (Array.isArray(entry.picks) ? entry.picks : [])
        .map((index) => options[Number(index)])
        .filter(Boolean);
      embed.addFields({
        name: String(entry.name || 'Membre').slice(0, 256),
        value: (picks.length ? picks.map((label) => `✅ ${label}`).join('\n') : '—').slice(0, 1024),
      });
    }
    if (entries.length > SIGNUP_MAX_ENTRIES) {
      embed.setFooter({ text: `+ ${entries.length - SIGNUP_MAX_ENTRIES} autre(s) réponse(s)` });
    }
  }

  const components = [];
  if (options.length) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(`kfpick:${signup.flowId}:${signup.blockId}`)
      .setPlaceholder('Choisis une ou plusieurs réponses…')
      .setMinValues(0)
      .setMaxValues(Math.min(options.length, SIGNUP_MAX_OPTIONS))
      .addOptions(options.map((label, index) => ({ label: label.slice(0, 100), value: String(index) })));
    const save = new ButtonBuilder()
      .setCustomId(`kfsave:${signup.flowId}:${signup.blockId}`)
      .setLabel('Enregistrer')
      .setEmoji('💾')
      .setStyle(ButtonStyle.Success);
    const info = new ButtonBuilder()
      .setCustomId(`kfinfo:${signup.flowId}:${signup.blockId}`)
      .setLabel('Voir les réponses')
      .setEmoji('📋')
      .setStyle(ButtonStyle.Secondary);
    components.push(
      new ActionRowBuilder().addComponents(select),
      new ActionRowBuilder().addComponents(save, info),
    );
  }

  return { content: content.slice(0, 2000), embeds: [embed], components };
}

export function signupInfoPayload(signup, userId) {
  const options = signupOptions(signup);
  const mine = signup?.entries?.[userId];
  const picks = (Array.isArray(mine?.picks) ? mine.picks : []).map((index) => options[Number(index)]).filter(Boolean);
  const list = options.map((label, index) => `**${index + 1}.** ${label}`).join('\n') || 'Aucune réponse configurée.';
  const description = [
    String(signup?.description || '').trim(),
    list,
  ].filter(Boolean).join('\n\n').slice(0, 4096);
  const embed = new EmbedBuilder()
    .setColor(0x7c5cff)
    .setTitle(`Configuration · ${String(signup?.title || 'Inscription').slice(0, 200)}`)
    .setDescription(description)
    .addFields({
      name: 'Tes réponses',
      value: (picks.length ? picks.map((label) => `✅ ${label}`).join('\n') : 'Aucune réponse enregistrée').slice(0, 1024),
    })
    .setFooter({ text: 'Lecture seule : utilise le menu puis Enregistrer pour modifier' });
  return { embeds: [embed] };
}

export function draftSignup(signup, { userId, userName, picks }) {
  if (!signup || !userId) return null;
  const options = signupOptions(signup);
  const clean = [...new Set(
    (Array.isArray(picks) ? picks : [])
      .map((value) => Number(value))
      .filter((index) => Number.isInteger(index) && index >= 0 && index < options.length),
  )].sort((a, b) => a - b);
  if (!signup.drafts || typeof signup.drafts !== 'object') signup.drafts = {};
  signup.drafts[userId] = { name: String(userName || 'Membre').slice(0, 80), picks: clean, at: Date.now() };
  return { picks: clean, labels: clean.map((index) => options[index]) };
}

export function saveSignup(signup, { userId, userName }) {
  if (!signup || !userId) return null;
  const options = signupOptions(signup);
  if (!signup.entries || typeof signup.entries !== 'object') signup.entries = {};
  const draft = signup.drafts?.[userId];
  const previous = signup.entries[userId];
  const picks = [...(draft?.picks || previous?.picks || [])];
  const name = String(userName || draft?.name || previous?.name || 'Membre').slice(0, 80);
  if (draft) delete signup.drafts[userId];
  signup.entries[userId] = { name, picks, at: Date.now() };
  return { picks, labels: picks.map((index) => options[index]).filter(Boolean) };
}

export function pruneSignups(bot, now = Date.now()) {
  if (!bot?.signups || typeof bot.signups !== 'object') return;
  for (const [messageId, signup] of Object.entries(bot.signups)) {
    if (!signup || now - (Number(signup.createdAt) || 0) > SIGNUP_RETENTION_MS) delete bot.signups[messageId];
  }
  const entries = Object.entries(bot.signups).sort((a, b) => (Number(b[1]?.createdAt) || 0) - (Number(a[1]?.createdAt) || 0));
  for (const [messageId] of entries.slice(SIGNUP_MAX_STORED)) delete bot.signups[messageId];
}
