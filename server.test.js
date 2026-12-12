const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const server = require('./server');

test('api', async () => {
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const log = path.join(__dirname, 'data', 'enquiries.jsonl');
  const before = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : null;
  const subs = path.join(__dirname, 'data', 'subscribers.jsonl');
  const subsBefore = fs.existsSync(subs) ? fs.readFileSync(subs, 'utf8') : null;
  try {
    const all = await (await fetch(`${base}/api/artworks`)).json();
    assert.ok(all.length > 0);
    const gold = await (await fetch(`${base}/api/artworks?technique=gold`)).json();
    assert.ok(gold.length > 0 && gold.every(a => a.technique === 'gold'));
    assert.strictEqual((await fetch(`${base}/api/artworks/nope`)).status, 404);
    assert.notStrictEqual((await fetch(`${base}/..%2Fserver.js`)).status, 200);
    assert.notStrictEqual((await fetch(`${base}/%2E%2E/server.js`)).status, 200);
    const checkout = b => fetch(`${base}/api/checkout`, { method: 'POST', body: JSON.stringify(b) });
    assert.strictEqual((await checkout({ artworkId: all[0].id, printId: 'nope' })).status, 400);
    if (!process.env.STRIPE_SECRET_KEY) assert.strictEqual((await checkout({ artworkId: all[0].id, printId: 'a3' })).status, 503);
    const soldOut = all.find(a => a.printsSold >= 30);
    if (soldOut) assert.strictEqual((await checkout({ artworkId: soldOut.id, printId: 'a3' })).status, 409);
    const music = await (await fetch(`${base}/api/artworks?series=musicians`)).json();
    assert.ok(music.length > 0 && music.every(a => a.series === 'musicians'));
    assert.ok((await (await fetch(`${base}/api/series`)).json()).length > 0);
    const sub = b => fetch(`${base}/api/subscribe`, { method: 'POST', body: JSON.stringify(b) });
    assert.strictEqual((await sub({ email: 'nope' })).status, 400);
    assert.strictEqual((await sub({ email: 'a@b.cz' })).status, 201);
    const post = b => fetch(`${base}/api/enquiries`, { method: 'POST', body: JSON.stringify(b) });
    assert.strictEqual((await post({ name: 'A', email: 'bad', message: 'hi' })).status, 400);
    assert.strictEqual((await post({ name: 'A', email: 'a@b.cz', message: 'hi', artworkId: all[0].id })).status, 201);
  } finally {
    before === null ? fs.rmSync(log, { force: true }) : fs.writeFileSync(log, before);
    subsBefore === null ? fs.rmSync(subs, { force: true }) : fs.writeFileSync(subs, subsBefore);
    server.close();
  }
});
