// Backend: serves the artworks API, takes enquiries, and serves the frontend in public/.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, 'public');
const DATA = path.join(__dirname, 'data');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const artworks = () => JSON.parse(fs.readFileSync(path.join(DATA, 'artworks.json'), 'utf8'));

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e5) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => resolve(data));
  });
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (req.method === 'GET' && p === '/api/artworks') {
    const t = url.searchParams.get('technique');
    return send(res, 200, artworks().filter(a => !t || t === 'all' || a.technique === t));
  }
  if (req.method === 'GET' && p.startsWith('/api/artworks/')) {
    const a = artworks().find(a => a.id === decodeURIComponent(p.slice(14)));
    return a ? send(res, 200, a) : send(res, 404, { error: 'not found' });
  }
  if (req.method === 'POST' && p === '/api/enquiries') {
    let e;
    try { e = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'invalid body' }); }
    const name = String(e.name || '').trim().slice(0, 200);
    const email = String(e.email || '').trim().slice(0, 200);
    const message = String(e.message || '').trim().slice(0, 5000);
    const artworkId = String(e.artworkId || '');
    if (!name || !EMAIL.test(email) || !message) return send(res, 400, { error: 'name, a valid email and a message are needed' });
    if (artworkId && !artworks().some(a => a.id === artworkId)) return send(res, 400, { error: 'unknown artwork' });
    // ponytail: enquiries go to a local file; wire up email delivery when the site goes live.
    fs.appendFileSync(path.join(DATA, 'enquiries.jsonl'), JSON.stringify({ at: new Date().toISOString(), artworkId, name, email, message }) + '\n');
    return send(res, 201, { ok: true });
  }

  if (req.method !== 'GET') return send(res, 405, { error: 'method not allowed' });
  const file = path.join(PUBLIC, p === '/' ? 'index.html' : path.normalize(decodeURIComponent(p)));
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}

const server = http.createServer((req, res) => handle(req, res).catch(() => send(res, 500, { error: 'server error' })));
if (require.main === module) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`http://localhost:${port}`));
}
module.exports = server;
