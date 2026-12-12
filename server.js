// Backend: serves the artworks API, takes enquiries, and serves the frontend in public/.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, 'public');
const DATA = path.join(__dirname, 'data');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const site = () => JSON.parse(fs.readFileSync(path.join(DATA, 'site.json'), 'utf8'));
const artworks = () => JSON.parse(fs.readFileSync(path.join(DATA, 'artworks.json'), 'utf8'));
const series = () => JSON.parse(fs.readFileSync(path.join(DATA, 'series.json'), 'utf8'));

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
    const t = url.searchParams.get('technique'), sr = url.searchParams.get('series');
    return send(res, 200, artworks().filter(a => (!t || t === 'all' || a.technique === t) && (!sr || a.series === sr)));
  }
  if (req.method === 'GET' && p.startsWith('/api/artworks/')) {
    const a = artworks().find(a => a.id === decodeURIComponent(p.slice(14)));
    return a ? send(res, 200, a) : send(res, 404, { error: 'not found' });
  }
  if (req.method === 'GET' && p === '/api/site') return send(res, 200, site());
  if (req.method === 'GET' && p === '/api/series') return send(res, 200, series());
  if (req.method === 'POST' && p === '/api/subscribe') {
    let e;
    try { e = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'invalid body' }); }
    const email = String(e.email || '').trim().slice(0, 200);
    if (!EMAIL.test(email)) return send(res, 400, { error: 'a valid email is needed' });
    // ponytail: the list is a local file; move it to a newsletter service when the site goes live.
    fs.appendFileSync(path.join(DATA, 'subscribers.jsonl'), JSON.stringify({ at: new Date().toISOString(), email }) + '\n');
    return send(res, 201, { ok: true });
  }
  if (req.method === 'POST' && p === '/api/checkout') {
    let b;
    try { b = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'invalid body' }); }
    const a = artworks().find(a => a.id === b.artworkId);
    const s = site(), print = s.prints.find(p => p.id === b.printId);
    if (!a || !print) return send(res, 400, { error: 'unknown artwork or print size' });
    // ponytail: printsSold is kept by hand in artworks.json; count it from a Stripe webhook once payments are live.
    if ((a.printsSold || 0) >= s.edition) return send(res, 409, { error: 'This edition is sold out.' });
    // Prices come from data/site.json, never from the browser. The Czech site pays in CZK:
    // the euro price at the site.json rate, rounded to 10 Kč (Stripe counts CZK in haléře).
    const czk = b.currency === 'czk';
    const amount = czk ? Math.round(print.price / 100 * s.czkPerEur / 10) * 1000 : print.price;
    if (!process.env.STRIPE_SECRET_KEY) return send(res, 503, { error: 'Online payment is not switched on yet. Please use the enquiry form.' });
    const origin = process.env.SITE_URL || `http://${req.headers.host}`;
    const form = new URLSearchParams({
      mode: 'payment',
      success_url: `${origin}/#/thanks`,
      cancel_url: `${origin}/#/work/${encodeURIComponent(a.id)}`,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': czk ? 'czk' : s.currency,
      'line_items[0][price_data][unit_amount]': String(amount),
      'line_items[0][price_data][product_data][name]': `${a.title}: fine art print, ${print.label}`,
      'shipping_address_collection[allowed_countries][0]': 'CZ',
      'shipping_address_collection[allowed_countries][1]': 'SK',
      'shipping_address_collection[allowed_countries][2]': 'DE',
      'shipping_address_collection[allowed_countries][3]': 'AT',
      'shipping_address_collection[allowed_countries][4]': 'CH',
      'metadata[artwork]': a.id,
      'metadata[print]': print.id,
    });
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST', body: form,
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
    });
    const j = await r.json();
    return r.ok ? send(res, 200, { url: j.url }) : send(res, 502, { error: 'Payment could not be started. Please try again.' });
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
