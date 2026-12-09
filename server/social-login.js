import { normalizeEmail } from './auth.js';

/* Connexions sociales (Discord, GitHub). Google reste géré dans auth.js. */

const isLocalHostname = (hostname) =>
  ['localhost', '127.0.0.1', '::1'].includes(hostname) || hostname.endsWith('.local');

function baseUrl(req) {
  const requestBase = `${req.protocol}://${req.get('host')}`;
  try {
    const configured = new URL(String(process.env.PUBLIC_URL || '').trim());
    if (!isLocalHostname(configured.hostname)) return configured.origin.replace(/\/$/, '');
  } catch {
    /* PUBLIC_URL absent ou invalide : on garde l'origine de la requête */
  }
  return requestBase.replace(/\/$/, '');
}

function redirectUri(req, provider, envName) {
  const explicit = String(process.env[envName] || '').trim();
  if (explicit) return explicit;
  return `${baseUrl(req)}/api/auth/${provider}/callback`;
}

function noEmail(provider) {
  return Object.assign(new Error(`${provider} n’a pas partagé d’adresse email vérifiée.`), { code: 'noemail' });
}

/* ---------------- Discord ---------------- */

export const discordLoginConfigured = Boolean(
  process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET,
);

export function discordLoginRedirectUri(req) {
  return redirectUri(req, 'discord', 'DISCORD_REDIRECT_URI');
}

export function discordLoginAuthUrl(req, state) {
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: discordLoginRedirectUri(req),
    scope: 'identify email',
    state,
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

export async function exchangeDiscordLoginCode(req, code) {
  const response = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: discordLoginRedirectUri(req),
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
    }),
  });
  if (!response.ok) throw new Error('Échange du code Discord impossible.');
  const tokens = await response.json();
  const profileResponse = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileResponse.ok) throw new Error('Profil Discord indisponible.');
  const profile = await profileResponse.json();
  if (!profile.email) throw noEmail('Discord');
  const avatar = profile.avatar
    ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.${profile.avatar.startsWith('a_') ? 'gif' : 'png'}?size=128`
    : '';
  return {
    email: normalizeEmail(profile.email),
    name: profile.global_name || profile.username,
    avatar,
    discordId: String(profile.id),
  };
}

/* ---------------- GitHub ---------------- */

export const githubLoginConfigured = Boolean(
  process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET,
);

export function githubLoginRedirectUri(req) {
  return redirectUri(req, 'github', 'GITHUB_REDIRECT_URI');
}

export function githubLoginAuthUrl(req, state) {
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: githubLoginRedirectUri(req),
    scope: 'read:user user:email',
    state,
  });
  return `https://github.com/login/oauth/authorize?${params}`;
}

const GITHUB_HEADERS = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'KyllBot-Studio',
};

export async function exchangeGithubLoginCode(req, code) {
  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: githubLoginRedirectUri(req),
    }),
  });
  if (!tokenResponse.ok) throw new Error('Échange du code GitHub impossible.');
  const tokens = await tokenResponse.json();
  if (!tokens.access_token) throw new Error(tokens.error_description || 'Code GitHub refusé.');
  const auth = { ...GITHUB_HEADERS, Authorization: `Bearer ${tokens.access_token}` };
  const profileResponse = await fetch('https://api.github.com/user', { headers: auth });
  if (!profileResponse.ok) throw new Error('Profil GitHub indisponible.');
  const profile = await profileResponse.json();
  let email = String(profile.email || '').trim();
  if (!email) {
    const emailsResponse = await fetch('https://api.github.com/user/emails', { headers: auth });
    const emails = await emailsResponse.json().catch(() => []);
    const primary = Array.isArray(emails)
      ? emails.find((entry) => entry.primary && entry.verified) || emails.find((entry) => entry.verified)
      : null;
    email = String(primary?.email || '').trim();
  }
  if (!email) throw noEmail('GitHub');
  return {
    email: normalizeEmail(email),
    name: profile.name || profile.login,
    avatar: profile.avatar_url || '',
    githubId: String(profile.id),
  };
}

/* ---------------- liste pour l’interface ---------------- */

export function socialProviders() {
  return {
    discord: discordLoginConfigured,
    github: githubLoginConfigured,
  };
}
