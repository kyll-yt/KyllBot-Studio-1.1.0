import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder } from 'discord.js';

// 4 menus (un par option) + 1 rangée de boutons = 5 rangées, le maximum Discord.
export const SIGNUP_MAX_OPTIONS = 4;
export const SIGNUP_MAX_VARIANTS = 25;
const SIGNUP_MAX_MEMBERS = 25;
const SIGNUP_RETENTION_MS = 30 * 864e5;
const SIGNUP_MAX_STORED = 200;

export function parseSignupOptions(text, max = SIGNUP_MAX_VARIANTS) {
  const seen = new Set();
  const items = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const label = line.trim().slice(0, 100);
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    items.push(label);
    if (items.length >= max) break;
  }
  return items;
}

const readList = (value, max) => (Array.isArray(value) ? value : [])
  .map((entry) => String(typeof entry === 'string' ? entry : entry?.label || '').trim())
  .filter(Boolean)
  .slice(0, max);

const readOptions = (signup) => readList(signup?.options, SIGNUP_MAX_OPTIONS);
const readVariants = (signup) => readList(signup?.variants, SIGNUP_MAX_VARIANTS);

function stamp(ms) {
  return Math.floor((Number(ms) || Date.now()) / 1000);
}

function answersOf(signup) {
  return Object.entries(signup?.answers && typeof signup.answers === 'object' ? signup.answers : {})
    .map(([id, entry]) => ({ id, ...entry }));
}

export function signupPayload(signup) {
  const options = readOptions(signup);
  const variants = readVariants(signup);
  const members = answersOf(signup);
  const closed = Boolean(signup?.closed);
  const header = [String(signup?.ping || '').trim(), `**${signup?.title || 'Inscription'}**`, String(signup?.description || '').trim()]
    .filter(Boolean)
    .join('\n');
  const status = closed
    ? `🔒 Résultats terminés <t:${stamp(signup?.closedAt)}:R>`
    : `⏱️ Ouvert <t:${stamp(signup?.createdAt)}:R>`;
  const content = `${header}\n-# ${status} · ${members.length} réponse(s)`;

  const embed = new EmbedBuilder().setColor(closed ? 0x94a3b8 : 0x7c5cff);
  if (!members.length) {
    embed.setDescription(
      'Aucune réponse pour le moment. Choisis dans les menus, puis utilise ✍️ pour écrire un message libre.',
    );
  } else {
    embed.setTitle(closed ? 'Résultats' : 'Réponses');
    for (const member of members.slice(0, SIGNUP_MAX_MEMBERS)) {
      const lines = options
        .map((label, index) => {
          const variant = variants[Number(member.picks?.[index])];
          return variant ? `**${label}** : ${variant}` : null;
        })
        .filter(Boolean);
      if (member.note) lines.push(`✍️ « ${member.note} »`);
      embed.addFields({
        name: String(member.name || 'Membre').slice(0, 256),
        value: (lines.join('\n') || '—').slice(0, 1024),
      });
    }
    if (members.length > SIGNUP_MAX_MEMBERS) {
      embed.setFooter({ text: `+ ${members.length - SIGNUP_MAX_MEMBERS} autre(s) réponse(s)` });
    }
  }

  const components = [];
  if (!closed && options.length && variants.length) {
    options.forEach((label, index) => {
      const select = new StringSelectMenuBuilder()
        .setCustomId(`kfans:${signup.flowId}:${signup.blockId}:${index}`)
        .setPlaceholder(`${index + 1}. ${label}`.slice(0, 150))
        .setMinValues(1)
        .setMaxValues(1)
        .addOptions(variants.map((variant, variantIndex) => ({
          label: variant.slice(0, 100),
          value: String(variantIndex),
        })));
      components.push(new ActionRowBuilder().addComponents(select));
    });
  }

  const buttons = [
    new ButtonBuilder()
      .setCustomId(`kfinfo:${signup.flowId}:${signup.blockId}`)
      .setLabel('Info')
      .setEmoji('📋')
      .setStyle(ButtonStyle.Secondary),
  ];
  if (!closed) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`kfnote:${signup.flowId}:${signup.blockId}`)
        .setLabel('Écrire')
        .setEmoji('✍️')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`kfclose:${signup.flowId}:${signup.blockId}`)
        .setLabel('Fin des résultats')
        .setEmoji('🔒')
        .setStyle(ButtonStyle.Danger),
    );
  }
  components.push(new ActionRowBuilder().addComponents(...buttons));

  return { content: content.slice(0, 2000), embeds: [embed], components };
}

export function signupInfoPayload(signup, userId) {
  const options = readOptions(signup);
  const variants = readVariants(signup);
  const mine = signup?.answers?.[userId];
  const embed = new EmbedBuilder()
    .setColor(0x7c5cff)
    .setTitle(`Configuration · ${String(signup?.title || 'Inscription').slice(0, 200)}`)
    .setDescription(
      [
        String(signup?.description || '').trim(),
        options.length ? options.map((label, index) => `**${index + 1}.** ${label}`).join('\n') : 'Aucune option configurée.',
      ].filter(Boolean).join('\n\n').slice(0, 4096),
    )
    .addFields(
      {
        name: 'Variantes du menu',
        value: variants.length ? variants.map((variant) => `• ${variant}`).join('\n').slice(0, 1024) : 'Aucune variante',
      },
      {
        name: 'Durée',
        value: signup?.closed
          ? `Résultats terminés <t:${stamp(signup?.closedAt)}:R>`
          : `Ouvert <t:${stamp(signup?.createdAt)}:R>`,
      },
      {
        name: 'Tes réponses',
        value: (() => {
          const lines = options
            .map((label, index) => {
              const variant = variants[Number(mine?.picks?.[index])];
              return variant ? `**${label}** : ${variant}` : null;
            })
            .filter(Boolean);
          if (mine?.note) lines.push(`✍️ « ${mine.note} »`);
          return lines.length ? lines.join('\n').slice(0, 1024) : 'Aucune réponse enregistrée';
        })(),
      },
    )
    .setFooter({ text: 'Lecture seule : utilise les menus et ✍️ pour répondre' });
  return { embeds: [embed] };
}

export function setSignupAnswer(signup, { userId, userName, optionIndex, variantIndex }) {
  if (!signup || !userId || signup.closed) return null;
  const options = readOptions(signup);
  const variants = readVariants(signup);
  const option = Number(optionIndex);
  const variant = Number(variantIndex);
  if (!Number.isInteger(option) || option < 0 || option >= options.length) return null;
  if (!Number.isInteger(variant) || variant < 0 || variant >= variants.length) return null;
  if (!signup.answers || typeof signup.answers !== 'object') signup.answers = {};
  const previous = signup.answers[userId] || {};
  signup.answers[userId] = {
    name: String(userName || previous.name || 'Membre').slice(0, 80),
    picks: { ...(previous.picks || {}), [option]: variant },
    note: previous.note || '',
    at: Date.now(),
  };
  return { option: options[option], variant: variants[variant] };
}

export function setSignupNote(signup, { userId, userName, note }) {
  if (!signup || !userId || signup.closed) return null;
  if (!signup.answers || typeof signup.answers !== 'object') signup.answers = {};
  const previous = signup.answers[userId] || {};
  signup.answers[userId] = {
    name: String(userName || previous.name || 'Membre').slice(0, 80),
    picks: previous.picks || {},
    note: String(note || '').trim().slice(0, 1000),
    at: Date.now(),
  };
  return { note: signup.answers[userId].note };
}

export function closeSignup(signup) {
  if (!signup || signup.closed) return false;
  signup.closed = true;
  signup.closedAt = Date.now();
  return true;
}

export function pruneSignups(bot, now = Date.now()) {
  if (!bot?.signups || typeof bot.signups !== 'object') return;
  for (const [messageId, signup] of Object.entries(bot.signups)) {
    if (!signup || now - (Number(signup.createdAt) || 0) > SIGNUP_RETENTION_MS) delete bot.signups[messageId];
  }
  const entries = Object.entries(bot.signups).sort((a, b) => (Number(b[1]?.createdAt) || 0) - (Number(a[1]?.createdAt) || 0));
  for (const [messageId] of entries.slice(SIGNUP_MAX_STORED)) delete bot.signups[messageId];
}
