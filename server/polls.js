import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

export const POLL_MAX_OPTIONS = 10;
const POLL_RETENTION_MS = 30 * 864e5;
const POLL_MAX_STORED = 200;

export function pollBar(percent) {
  const filled = Math.max(0, Math.min(10, Math.round(percent / 10)));
  return `${'▰'.repeat(filled)}${'▱'.repeat(10 - filled)}`;
}

export function pollTallies(poll) {
  const options = Array.isArray(poll?.options) ? poll.options : [];
  const totals = options.map(() => 0);
  let voters = 0;
  for (const raw of Object.values(poll?.votes || {})) {
    const picks = [...new Set((Array.isArray(raw) ? raw : [raw]).map(Number))]
      .filter((index) => Number.isInteger(index) && index >= 0 && index < totals.length);
    if (!picks.length) continue;
    voters += 1;
    for (const index of picks) totals[index] += 1;
  }
  return { totals, voters };
}

export function pollExpired(poll, now = Date.now()) {
  return Boolean(poll?.endsAt) && now >= Number(poll.endsAt);
}

export function pollPayload(poll, { closed = false } = {}) {
  const { totals, voters } = pollTallies(poll);
  const lines = (poll.options || []).map((option, index) => {
    const count = totals[index];
    const percent = voters ? Math.round((count / voters) * 100) : 0;
    return `${pollBar(percent)} **${percent} %** · ${count} vote${count === 1 ? '' : 's'} — ${option}`;
  });
  const ended = closed || pollExpired(poll);
  const footer = ended
    ? `-# Sondage terminé · ${voters} votant${voters === 1 ? '' : 's'}`
    : `-# ${voters} votant${voters === 1 ? '' : 's'}${poll.multiple ? ' · plusieurs choix possibles' : ''} · clique sur un bouton pour voter`;
  const payload = { content: `**${poll.question}**\n\n${lines.join('\n')}\n${footer}`, components: [] };
  if (ended) return payload;
  for (let start = 0; start < (poll.options || []).length; start += 5) {
    const row = new ActionRowBuilder();
    poll.options.slice(start, start + 5).forEach((option, offset) => {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`kfpoll:${poll.flowId}:${poll.blockId}:${start + offset}`.slice(0, 100))
          .setLabel(String(option).slice(0, 80))
          .setStyle(ButtonStyle.Primary),
      );
    });
    payload.components.push(row);
  }
  return payload;
}

export function castPollVote(poll, userId, index) {
  if (!poll || !userId || !Number.isInteger(index) || !poll.options?.[index]) return null;
  poll.votes = poll.votes || {};
  const current = Array.isArray(poll.votes[userId]) ? [...poll.votes[userId]] : [];
  const picks = poll.multiple
    ? current.includes(index)
      ? current.filter((item) => item !== index)
      : [...current, index]
    : current.includes(index)
      ? []
      : [index];
  if (picks.length) poll.votes[userId] = picks;
  else delete poll.votes[userId];
  return picks;
}

export function prunePolls(bot, now = Date.now()) {
  if (!bot?.polls || typeof bot.polls !== 'object') return;
  for (const [messageId, poll] of Object.entries(bot.polls)) {
    if (!poll || now - (Number(poll.createdAt) || 0) > POLL_RETENTION_MS) delete bot.polls[messageId];
  }
  const entries = Object.entries(bot.polls).sort((a, b) => (Number(b[1]?.createdAt) || 0) - (Number(a[1]?.createdAt) || 0));
  for (const [messageId] of entries.slice(POLL_MAX_STORED)) delete bot.polls[messageId];
}
