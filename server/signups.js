import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder } from 'discord.js';

// Discord n'autorise que 5 rangées par message : 4 menus + la rangée de boutons.
// Au-delà de 4 options, le bot envoie des messages supplémentaires (4 menus par message).
export const SIGNUP_MAX_OPTIONS = 25;
export const SIGNUP_OPTIONS_PER_MESSAGE = 4;
// Une page sans la rangée de boutons accepte 5 menus (limite Discord : 5 rangées).
export const SIGNUP_OPTIONS_PER_FOLLOWUP = 5;

function signupSlices(signup) {
  const options = readOptions(signup);
  const slices = [];
  let index = 0;
  while (index < options.length) {
    const size = slices.length === 0 ? (signup?.compact ? 5 : SIGNUP_OPTIONS_PER_MESSAGE) : SIGNUP_OPTIONS_PER_FOLLOWUP;
    slices.push({ start: index, items: options.slice(index, index + size) });
    index += size;
  }
  return slices.length ? slices : [{ start: 0, items: [] }];
}

export function signupPageOf(signup, optionIndex) {
  const index = Number(optionIndex);
  const found = signupSlices(signup).findIndex(
    (slice) => index >= slice.start && index < slice.start + slice.items.length,
  );
  return found < 0 ? 0 : found;
}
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

export function signupPages(signup) {
  return signupSlices(signup).length;
}

export function findSignup(bot, { messageId, flowId, blockId } = {}) {
  const direct = messageId ? bot?.signups?.[messageId] : null;
  if (direct) return direct;
  const all = Object.values(bot?.signups || {}).filter(Boolean);
  if (messageId) {
    const owner = all.find((entry) => Object.values(entry.posts || {}).some((post) => post?.messageId === messageId));
    if (owner) return owner;
    const page = all.find((entry) => Array.isArray(entry.messages) && entry.messages.includes(messageId));
    if (page) return page;
  }
  return all
    .filter((entry) => entry.flowId === flowId && entry.blockId === blockId)
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0] || null;
}

export function signupRecap(signup, userId) {
  const answer = signup?.answers?.[userId];
  const options = readOptions(signup);
  const variants = readVariants(signup);
  const lines = options
    .map((label, index) => {
      const variant = variants[Number(answer?.picks?.[index])];
      return variant ? `• **${label}** : ${variant}` : null;
    })
    .filter(Boolean);
  if (answer?.note) lines.push(`• ✍️ « ${answer.note} »`);
  return lines.length ? lines.join('\n') : '• Aucune réponse pour le moment.';
}

export function signupPostTitle(signup, userName, template = '', extra = {}) {
  const vars = {
    membre: userName || 'Membre',
    titre: String(signup?.title || 'Inscription'),
    option: '',
    variante: '',
    texte_libre: '',
    ...extra,
  };
  const raw = String(template || '').trim() || '{{membre}} · {{titre}}';
  const filled = raw
    .replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key) => String(vars[key] ?? vars[key.toLowerCase()] ?? ''))
    .replace(/\s*\r?\n\s*/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
  return (filled || 'Nouveau post').slice(0, 100);
}

export function signupPostPayload(signup, userId, userName) {
  const content = [
    `**${String(signup?.title || 'Inscription')}** · ${userName || 'Membre'}`,
    signupRecap(signup, userId),
  ].join('\n').slice(0, 2000);
  const buttons = [
    new ButtonBuilder()
      .setCustomId(`kfnote:${signup.flowId}:${signup.blockId}`)
      .setLabel('Écrire')
      .setEmoji('✍️')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`kfinfo:${signup.flowId}:${signup.blockId}`)
      .setLabel('Info')
      .setEmoji('📋')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`kfclose:${signup.flowId}:${signup.blockId}`)
      .setLabel('Fin des résultats')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
  ];
  return {
    content,
    components: [new ActionRowBuilder().addComponents(...buttons)],
    allowedMentions: { parse: [] },
  };
}

export function signupPostOwner(signup, messageId) {
  if (!messageId || !signup?.posts) return null;
  for (const [userId, post] of Object.entries(signup.posts)) {
    if (post?.messageId === messageId) return userId;
  }
  return null;
}
const readVariants = (signup) => readList(signup?.variants, SIGNUP_MAX_VARIANTS);

function stamp(ms) {
  return Math.floor((Number(ms) || Date.now()) / 1000);
}

function answersOf(signup) {
  return Object.entries(signup?.answers && typeof signup.answers === 'object' ? signup.answers : {})
    .map(([id, entry]) => ({ id, ...entry }));
}

export function signupPayload(signup, page = 0) {
  const options = readOptions(signup);
  const variants = readVariants(signup);
  const members = answersOf(signup);
  const closed = Boolean(signup?.closed);
  const slices = signupSlices(signup);
  const index = Math.min(Math.max(0, Number(page) || 0), slices.length - 1);
  const start = slices[index].start;
  const slice = slices[index].items;
  const status = closed
    ? `🔒 Résultats terminés <t:${stamp(signup?.closedAt)}:R>`
    : `⏱️ Ouvert <t:${stamp(signup?.createdAt)}:R>`;
  const title = String(signup?.title || 'Inscription');
  const header = index === 0
    ? [String(signup?.ping || '').trim(), `**${title}**`, String(signup?.description || '').trim()].filter(Boolean).join('\n')
    : `-# **${title}** · options ${start + 1} à ${start + slice.length} sur ${options.length}`;
  const content = `${header}\n-# ${status} · ${members.length} réponse(s)`;

  const embeds = [];
  if (index === 0) {
    const embed = new EmbedBuilder().setColor(closed ? 0x94a3b8 : 0x7c5cff);
    if (!members.length) {
      embed.setDescription('Aucune réponse pour le moment. Choisis dans les menus, puis utilise ✍️ pour écrire un message libre.');
    } else {
      embed.setTitle(closed ? 'Résultats' : 'Réponses');
      for (const member of members.slice(0, SIGNUP_MAX_MEMBERS)) {
        const lines = options
          .map((label, optionIndex) => {
            const variant = variants[Number(member.picks?.[optionIndex])];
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
    embeds.push(embed);
  }

  const components = [];
  if (!closed && variants.length) {
    slice.forEach((label, offset) => {
      const optionIndex = start + offset;
      const select = new StringSelectMenuBuilder()
        .setCustomId(`kfans:${signup.flowId}:${signup.blockId}:${optionIndex}`)
        .setPlaceholder(`${optionIndex + 1}. ${label}`.slice(0, 150))
        .setMinValues(1)
        .setMaxValues(1)
        .addOptions(variants.map((variant, variantIndex) => ({
          label: variant.slice(0, 100),
          value: String(variantIndex),
        })));
      components.push(new ActionRowBuilder().addComponents(select));
    });
  }

  if (index === 0 && components.length < 5) {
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
  }

  return { content: content.slice(0, 2000), embeds, components };
}

export function signupInfoPayload(signup, userId) {
  const options = readOptions(signup);
  const variants = readVariants(signup);
  const members = answersOf(signup);
  const mine = signup?.answers?.[userId];
  const results = options
    .map((label, optionIndex) => {
      const counts = new Map();
      for (const member of members) {
        const variant = variants[Number(member.picks?.[optionIndex])];
        if (variant) counts.set(variant, (counts.get(variant) || 0) + 1);
      }
      const parts = [...counts.entries()].map(([variant, count]) => `${variant} : ${count}`);
      return `**${label}** — ${parts.length ? parts.join(' · ') : 'aucune réponse'}`;
    })
    .join('\n');
  const embed = new EmbedBuilder()
    .setColor(0x7c5cff)
    .setTitle(`Informations · ${String(signup?.title || 'Inscription').slice(0, 200)}`)
    .setDescription(
      (String(signup?.info || signup?.description || '').trim() || 'Aucune information écrite dans la configuration.').slice(0, 4096),
    )
    .addFields(
      {
        name: 'Options',
        value: options.length ? options.map((label, index) => `**${index + 1}.** ${label}`).join('\n').slice(0, 1024) : 'Aucune option',
      },
      {
        name: 'Variantes',
        value: variants.length ? variants.map((variant) => `• ${variant}`).join('\n').slice(0, 1024) : 'Aucune variante',
      },
      {
        name: 'Résultats par variante',
        value: (results || 'Aucune option').slice(0, 1024),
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

// Une variante qui commence par ✍️ publie le texte libre du membre dans le salon.
export function isFreeTextVariant(label) {
  return /^\s*✍️/u.test(String(label || ''));
}

export function signupFreeTextPick(signup, userId) {
  const answer = signup?.answers?.[userId];
  if (!answer) return null;
  const options = readOptions(signup);
  const variants = readVariants(signup);
  for (const [rawIndex, rawVariant] of Object.entries(answer.picks || {})) {
    const variant = variants[Number(rawVariant)];
    if (!isFreeTextVariant(variant)) continue;
    return {
      option: options[Number(rawIndex)] || '',
      variant,
      note: String(answer.note || ''),
    };
  }
  return null;
}

// Variables exposées aux blocs suivants : {{texte_libre}}, {{note}}, {{membre}}, {{reponses}}…
export function signupVars(signup, userId, userName, last = {}) {
  const answer = signup?.answers?.[userId];
  const options = readOptions(signup);
  const variants = readVariants(signup);
  const picks = answer?.picks || {};
  const lines = options
    .map((label, index) => {
      const variant = variants[Number(picks[index])];
      return variant ? `${label} : ${variant}` : null;
    })
    .filter(Boolean);
  const note = String(answer?.note || '');
  const picked = options
    .map((label, index) => ({ option: label, variant: variants[Number(picks[index])] }))
    .filter((entry) => entry.variant);
  const pick = last.variant
    ? { option: last.option || '', variant: last.variant }
    : picked[picked.length - 1] || signupFreeTextPick(signup, userId);
  const many = picked.length > 1;
  return {
    texte_libre: note,
    note,
    membre: String(userName || answer?.name || ''),
    membre_id: String(userId || ''),
    mention: userId ? `<@${userId}>` : '',
    option: many ? picked.map((entry) => entry.option).join('\n') : (pick?.option || ''),
    variante: many ? picked.map((entry) => entry.variant).join('\n') : (pick?.variant || ''),
    derniere_option: pick?.option || '',
    derniere_variante: pick?.variant || '',
    reponses: lines.join('\n'),
    reponse: lines.join('\n'),
    premiere_reponse: lines[0] || '',
  };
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
  return {
    option: options[option],
    variant: variants[variant],
    variantIndex: variant,
    note: signup.answers[userId].note,
  };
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
