import { gibberishWord } from './text-quality.js';

// Un seul message (avis, idée ou sondage) toutes les 15 minutes par personne.
export const FEEDBACK_COOLDOWN_MS = 15 * 60 * 1000;

export function lastFeedbackAt(items, userId) {
  return (items || [])
    .filter((item) => item && item.authorId === userId)
    .reduce((latest, item) => Math.max(latest, new Date(item.createdAt).getTime() || 0), 0);
}

export function feedbackCooldown(items, userId, now = Date.now()) {
  const last = lastFeedbackAt(items, userId);
  if (!last) return { minutes: 15, nextAt: null, remainingMs: 0 };
  const until = last + FEEDBACK_COOLDOWN_MS;
  return {
    minutes: 15,
    nextAt: new Date(until).toISOString(),
    remainingMs: Math.max(0, until - now),
  };
}

export function pollNonsense(options) {
  if (!Array.isArray(options)) return null;
  for (const option of options) {
    const word = gibberishWord(option);
    if (word) return word;
  }
  return null;
}

export function nonsenseWord({ title, message, options } = {}) {
  return gibberishWord(title) || gibberishWord(message) || pollNonsense(options);
}
