import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const PUBLIC_DIR = path.join(process.cwd(), 'public');
const KINDS = {
  js: { dir: 'js', ext: '.js', type: 'application/javascript; charset=utf-8' },
  css: { dir: 'css', ext: '.css', type: 'text/css; charset=utf-8' },
};
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
const MIN_GZIP_BYTES = 512;
const COMPRESSIBLE_TYPE = /^(?:text\/|application\/(?:javascript|json|manifest\+json|xml)|image\/svg\+xml)/i;

// kind -> Map<file, { body, hash, etag, gzip }>. Loaded once: the files are static.
const manifest = new Map();

function loadKind(kind) {
  const spec = KINDS[kind];
  const dir = path.join(PUBLIC_DIR, spec.dir);
  const files = new Map();
  if (fs.existsSync(dir)) {
    for (const name of fs.readdirSync(dir).sort()) {
      if (!name.endsWith(spec.ext)) continue;
      const body = fs.readFileSync(path.join(dir, name));
      const hash = crypto.createHash('sha1').update(body).digest('hex');
      files.set(name, { body, hash, etag: `"${hash}"`, gzip: null });
    }
  }
  manifest.set(kind, files);
}

for (const kind of Object.keys(KINDS)) loadKind(kind);

function acceptsGzip(req) {
  return /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
}

function gzipFor(entry) {
  if (!entry.gzip) entry.gzip = gzipSync(entry.body, { level: 9 });
  return entry.gzip;
}

function writeBody(req, res, status, type, body, { cacheControl, etag, gzip } = {}) {
  res.status(status);
  res.setHeader('Content-Type', type);
  res.setHeader('Vary', 'Accept-Encoding');
  if (cacheControl) res.setHeader('Cache-Control', cacheControl);
  if (etag) res.setHeader('ETag', etag);
  let payload = body;
  if (acceptsGzip(req) && COMPRESSIBLE_TYPE.test(type) && body.length >= MIN_GZIP_BYTES) {
    const compressed = gzip || gzipSync(body, { level: 9 });
    if (compressed.length < body.length) {
      payload = compressed;
      res.setHeader('Content-Encoding', 'gzip');
    }
  }
  res.setHeader('Content-Length', payload.length);
  res.end(payload);
}

export function assetHash(kind, file) {
  return manifest.get(kind)?.get(file)?.hash || '';
}

export function hashedAssetUrl(kind, file) {
  const hash = assetHash(kind, file);
  return hash ? `/${kind}/${hash}/${file}` : `/${kind}/${file}`;
}

// Rewrites /js/vNN/file.js and /css/vNN/file.css (and any already-hashed URL) to the
// current content hash. Unknown files are left untouched.
export function rewriteAssetUrls(text) {
  return String(text).replace(
    /\/(js|css)\/(?:v\d+|[0-9a-f]{40})\/([\w.-]+\.(?:js|css))/g,
    (match, kind, file) => (manifest.get(kind)?.has(file) ? hashedAssetUrl(kind, file) : match),
  );
}

// Serves a JS/CSS asset. When `immutable` is true the URL must carry the content hash,
// so the response can be cached forever. Returns false when the file is unknown.
export function serveAsset(req, res, kind, file, { immutable = true } = {}) {
  const entry = manifest.get(kind)?.get(file);
  if (!entry) return false;
  const cacheControl = immutable ? IMMUTABLE_CACHE : 'no-store';
  if (immutable) {
    const inm = String(req.headers['if-none-match'] || '');
    if (inm.split(/\s*,\s*/).includes(entry.etag)) {
      res.status(304);
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('ETag', entry.etag);
      res.end();
      return true;
    }
  }
  writeBody(req, res, 200, KINDS[kind].type, entry.body, {
    cacheControl,
    etag: immutable ? entry.etag : undefined,
    gzip: acceptsGzip(req) ? gzipFor(entry) : null,
  });
  return true;
}

export function sendText(req, res, body, type, { cacheControl = 'no-store' } = {}) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
  writeBody(req, res, 200, type, buffer, { cacheControl });
}

export function sendHtml(req, res, html, { cacheControl = 'no-store' } = {}) {
  sendText(req, res, rewriteAssetUrls(html), 'text/html; charset=utf-8', { cacheControl });
}
