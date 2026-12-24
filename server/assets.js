import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { brotliCompressSync, constants as zlibConstants, gzipSync } from 'node:zlib';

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

const BROTLI_OPTIONS = { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 6 } };

function acceptsGzip(req) {
  return /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
}

function acceptsBrotli(req) {
  return /\bbr\b/i.test(String(req.headers['accept-encoding'] || ''));
}

// Brotli d'abord (plus compact), gzip en repli. Les petits corps restent tels quels.
function pickEncoding(req, body, cache) {
  if (body.length < MIN_GZIP_BYTES) return null;
  if (acceptsBrotli(req)) {
    cache.brotli = cache.brotli || brotliCompressSync(body, BROTLI_OPTIONS);
    if (cache.brotli.length < body.length) return { encoding: 'br', payload: cache.brotli };
  }
  if (acceptsGzip(req)) {
    cache.gzip = cache.gzip || gzipSync(body, { level: 9 });
    if (cache.gzip.length < body.length) return { encoding: 'gzip', payload: cache.gzip };
  }
  return null;
}

function writeBody(req, res, status, type, body, { cacheControl, etag, cache } = {}) {
  res.status(status);
  res.setHeader('Content-Type', type);
  res.setHeader('Vary', 'Accept-Encoding');
  if (cacheControl) res.setHeader('Cache-Control', cacheControl);
  if (etag) res.setHeader('ETag', etag);
  let payload = body;
  if (COMPRESSIBLE_TYPE.test(type)) {
    const picked = pickEncoding(req, body, cache || {});
    if (picked) {
      payload = picked.payload;
      res.setHeader('Content-Encoding', picked.encoding);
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
    cache: entry,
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

// Compresse les réponses JSON/texte (API) : elles représentent le plus gros
// volume restant une fois les assets mis en cache par le navigateur.
export function compressResponses() {
  return (req, res, next) => {
    const send = res.send.bind(res);
    res.send = (body) => {
      if (body == null || body === '' || res.getHeader('Content-Encoding')) return send(body);
      if (Buffer.isBuffer(body) === false && typeof body !== 'string') return send(body);

      const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
      const type = String(res.getHeader('Content-Type') || 'application/octet-stream');
      if (!COMPRESSIBLE_TYPE.test(type) || buffer.length < MIN_GZIP_BYTES) return send(body);

      const picked = pickEncoding(req, buffer, {});
      if (!picked) return send(body);

      res.setHeader('Content-Encoding', picked.encoding);
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', picked.payload.length);
      res.removeHeader('ETag');
      return res.end(picked.payload);
    };
    next();
  };
}
