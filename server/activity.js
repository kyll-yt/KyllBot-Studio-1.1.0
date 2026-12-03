import { newId } from './db.js';

const ACTIVITY_LIMIT = 20;
const EVENT_LIMIT = 800;
const EVENT_MAX_AGE_MS = 14 * 864e5;
const EVENT_FIELD_MAX = 2000;

function trimEventData(data) {
  const clean = {};
  for (const [key, value] of Object.entries(data || {})) {
    clean[key] = typeof value === 'string' && value.length > EVENT_FIELD_MAX
      ? `${value.slice(0, EVENT_FIELD_MAX)}…`
      : value;
  }
  return clean;
}

export function pushActivity(ws, type, message) {
  if (!Array.isArray(ws.activity)) ws.activity = [];
  ws.activity.unshift({ id: newId(), type, message, at: new Date().toISOString() });
  ws.activity = ws.activity.slice(0, ACTIVITY_LIMIT);
}

export function recordEvent(ws, type, data = {}) {
  if (!Array.isArray(ws.events)) ws.events = [];
  ws.events.unshift({ id: newId(), type, at: new Date().toISOString(), ...trimEventData(data) });
  const cutoff = Date.now() - EVENT_MAX_AGE_MS;
  ws.events = ws.events
    .filter((event, index) => index < EVENT_LIMIT && (Date.parse(event.at) || 0) >= cutoff);
}
