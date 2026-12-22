// Birthday site gate: lock page is public, real content is served
// only after the server verifies the code. No dependencies.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3210;
const CODE_HASH = process.env.UNLOCK_CODE_HASH; // sha256 hex of the code
const SECRET = process.env.GATE_SECRET; // random string for signing cookies
const PRIVATE_DIR = process.env.PRIVATE_DIR || path.join(__dirname, 'private');
const LOCK_PAGE = process.env.LOCK_PAGE || path.join(__dirname, 'lock.html');
const WISH_FILE = process.env.WISH_FILE || path.join(__dirname, 'wishes.jsonl');
if (!CODE_HASH || !SECRET) { console.error('missing UNLOCK_CODE_HASH or GATE_SECRET'); process.exit(1); }

const attempts = new Map(); // ip -> {count, until}
function rateLimited(ip) {
  const now = Date.now();
  for (const [key, a] of attempts) if (now >= a.until) attempts.delete(key);
  return (attempts.get(ip)?.count || 0) >= 5;
}
function recordFail(ip) {
  const a = attempts.get(ip) || { count: 0, until: Date.now() + 600000 };
  a.count += 1;
  if (a.count >= 5) { a.until = Date.now() + 10 * 60 * 1000;  }
  attempts.set(ip, a);
}
function sign(v) { return crypto.createHmac('sha256', SECRET).update(v).digest('hex'); }
function makeCookie() {
  // Session cookie only: no Max-Age, so closing the browser means
  // entering the code again next visit. Server-side expiry 1 hour.
  const exp = String(Date.now() + 3600 * 1000);
  return `gate=${exp}.${sign(exp)}; HttpOnly; Secure; SameSite=Lax; Path=/`;
}
function authed(req) {
  const m = /(?:^|;\s*)gate=(\d+)\.([0-9a-f]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  const expected = sign(m[1]);
  return Number(m[1]) > Date.now() &&
    m[2].length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(m[2]), Buffer.from(expected));
}

const MIME = { '.glb':'model/gltf-binary', '.html': 'text/html; charset=utf-8', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

http.createServer((req, res) => {
  // Trust only X-Real-IP, which nginx overwrites with the real client IP.
  // X-Forwarded-For can be spoofed by the client to dodge the rate limit.
  const ip = req.headers['x-real-ip'] || req.socket.remoteAddress;
  let url, pathname;
  try {
    url = new URL(req.url, 'http://x');
    pathname = decodeURIComponent(url.pathname);
    if (pathname.includes('\0')) throw Error();
  } catch { res.writeHead(400); return res.end(); }
  const landing = new Set(['/style.css','/media/gate.webp','/media/phone.webp','/fonts/NotoSerifSC.woff2','/fonts/CormorantGaramond.woff2','/fonts/ZhiMangXing.woff2','/vendor/three.module.js']);
  if (req.method === 'POST' && req.headers['sec-fetch-site'] === 'cross-site') {
    res.writeHead(403); return res.end();
  }

  if (req.method === 'POST' && url.pathname === '/api/unlock') {
    if (rateLimited(ip)) { res.writeHead(429); return res.end('too many tries'); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1024) req.destroy(); });
    req.on('end', () => {
      let code = '';
      try { code = String(JSON.parse(body).code || ''); } catch {}
      const hash = crypto.createHash('sha256').update(code).digest('hex');
      if (crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(CODE_HASH))) {
        attempts.delete(ip);
        console.log(new Date().toISOString(), 'unlock ok', ip, req.headers['user-agent'] || '');
        if (req.headers['x-gate-enter'] === '1') {
          const doc = fs.readFileSync(path.join(PRIVATE_DIR, 'index.html'));
          res.writeHead(200, { 'Set-Cookie': makeCookie(), 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
          return res.end(doc);
        }
        res.writeHead(200, { 'Set-Cookie': makeCookie(), 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
      } else {
        recordFail(ip);
        console.log(new Date().toISOString(), 'unlock FAIL', ip, req.headers['user-agent'] || '');
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end('{"ok":false}');
      }
    });
    return;
  }

  // Every open/refresh of the document requires the code again:
  // a top-level navigation to / always gets the lock page and clears
  // any previous credential. The lock page's seamless entry fetch
  // (X-Gate-Enter: 1, right after a successful unlock) is the only
  // way to receive index.html; assets and /api/wish then work with
  // the session cookie until the next refresh.
  const isDocument = req.method === 'GET' &&
    (url.pathname === '/' || url.pathname === '/index.html') &&
    req.headers['x-gate-enter'] !== '1';
  if (!landing.has(url.pathname) && (isDocument || !authed(req))) {
    if (!isDocument && url.pathname !== '/' && url.pathname !== '/index.html') {
      res.writeHead(401, {'Cache-Control':'no-store'}); return res.end();
    }
    const headers = { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' };
    if (isDocument) headers['Set-Cookie'] = 'gate=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0';
    res.writeHead(200, headers);
    return res.end(fs.readFileSync(LOCK_PAGE));
  }

  if (url.pathname === '/api/wish') {
    if (req.method === 'GET') {
      let wish = null;
      try {
        const lines = fs.readFileSync(WISH_FILE, 'utf8').trim().split('\n').filter(Boolean);
        if (lines.length) { const w = JSON.parse(lines[lines.length - 1]); wish = { text: w.text, at: w.at }; }
      } catch {}
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({ ok: true, wish }));
    }
    if (req.method === 'POST') {
      if (rateLimited(ip)) { res.writeHead(429); return res.end('too many tries'); }
      let body = '';
      req.on('data', c => { body += c; if (body.length > 8192) req.destroy(); });
      req.on('end', () => {
        let text = '';
        try { text = String(JSON.parse(body).text || '').trim(); } catch {}
        if (!text || text.length > 500) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end('{"ok":false,"error":"wish must be 1-500 chars"}');
        }
        const wish = { text, at: new Date().toISOString(), ip };
        fs.mkdirSync(path.dirname(WISH_FILE), { recursive: true });
        fs.appendFileSync(WISH_FILE, JSON.stringify(wish) + '\n', { mode: 0o600 });
        console.log(new Date().toISOString(), 'wish saved', ip, text.length, 'chars');
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, wish: { text: wish.text, at: wish.at } }));
      });
      return;
    }
    res.writeHead(405); return res.end('method not allowed');
  }

  const name = url.pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = path.resolve(PRIVATE_DIR, name);
  if (!authed(req) && !landing.has(url.pathname)) {res.writeHead(401);return res.end()}
  if (!file.startsWith(path.resolve(PRIVATE_DIR) + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('not found');
  }
  const stat = fs.statSync(file);
  const etag = `"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
  const headers = {
    'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': path.extname(file) === '.html' ? 'no-store' : /^\/(vendor\/|fonts\/|media\/|assets\/|js\/\d+-lib-)/.test(url.pathname) ? 'private, max-age=1800' : 'private, no-cache',
    'ETag': etag,
    'Accept-Ranges': 'bytes',
  };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  // Range support: iOS Safari needs it for audio/video playback and seeking.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
    let end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
    if (start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end();
    }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, 'Content-Length': stat.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('gate listening on', PORT));
