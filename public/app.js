// Frontend: a tiny hash router over the backend API.
const view = document.getElementById('view');
const FILTERS = [['all', 'all'], ['ink-white', 'ink on white'], ['ink-black', 'ink on black'], ['gold', 'gold'], ['watercolour', 'watercolour']];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const api = p => fetch(p).then(r => r.ok ? r.json() : Promise.reject(r));

const caption = a => `<div class="caption"><b>${esc(a.title)}</b><span>${esc(a.medium)}</span><span>${esc(a.size)}</span></div>`;

const svg = (cls, vb) => `<svg class="${cls}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>`;

async function work() {
  view.innerHTML = `
    ${svg('sweep', '0 0 1600 360')}
    <div class="filters" role="group" aria-label="Technique">${FILTERS.map(([k, l]) =>
      `<button data-t="${k}" aria-pressed="${k === 'all'}">${l}</button>`).join('')}</div>
    <div class="grid"></div>
    ${instagram()}`;
  stage('all');
  await grid('all');
  view.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    view.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b));
    stage(b.dataset.t);
    grid(b.dataset.t);
  });
}

// The opening sweep follows the technique being looked at.
const MAIN = 'M-40 250C200 300 360 90 600 120S920 340 1120 230S1440 30 1660 70';
const ECHO = 'M-40 285C240 330 420 150 640 170S960 360 1160 270S1470 90 1660 110';
const SECOND = 'M-40 140C280 90 520 270 800 235S1280 80 1660 190';
const GOLD = new URLSearchParams(location.search).get('gold') || 'a';
function stage(t) {
  const top = view.querySelector('.sweep');
  top.innerHTML = '';
  document.body.classList.toggle('night', t === 'ink-black');
  const ink = { max: 24, peaks: [[0.2, 0.1], [0.66, 0.12]] };
  // Black paper as a broad brushstroke of black ink, not a box: the light line is drawn inside it.
  const sheet = () => brush(top, MAIN, { min: 4, max: 120, peaks: [[0.3, 0.22], [0.72, 0.22]], color: '#151515', duration: 1800 });
  const onSheet = { ...ink, max: 14, delay: 1300 };
  if (t === 'watercolour') {
    // Her own roses and leaves from "Among poppies", strung along the line.
    watercolour(top, '/img/roses.jpg',
      [[118, 403, 43], [401, 382, 36], [550, 434, 42], [103, 578, 46], [327, 432, 28], [475, 403, 18], [218, 547, 22], [134, 518, 17]],
      [[0, 170, 215, 1.5], [7, 255, 285, 1.5], [4, 330, 150, 1.4, 1], [2, 560, 235, 1.6], [5, 650, 290, 1.5],
       [3, 820, 160, 1.4, 1], [6, 940, 245, 1.5], [1, 1050, 270, 1.6], [4, 1160, 170, 1.5], [0, 1330, 120, 1.4, 1],
       [7, 1420, 200, 1.5, 1], [2, 1510, 110, 1.4, 1]]);
    brush(top, MAIN, { ...ink, max: 14, delay: 1800 });
  } else if (t === 'gold') {
    // Variants while choosing: ?gold=a (second stroke in gold), b (the one line in gold), c (gold line inside a broad black stroke).
    const v = GOLD;
    if (v === 'c') { sheet(); brush(top, MAIN, { ...onSheet, color: '#E0BE4E' }); }
    else if (v === 'b') brush(top, MAIN, { ...ink, color: 'var(--leaf)' });
    else {
      brush(top, MAIN, ink);
      brush(top, SECOND, { min: 0.6, max: 12, peaks: [[0.4, 0.12]], color: 'var(--leaf)', delay: 600, duration: 2600 });
    }
  } else if (t === 'ink-black') {
    brush(top, MAIN, { ...ink, delay: 600 });
    brush(top, ECHO, { min: 0.6, max: 2.2, color: 'var(--silver)', delay: 1300, duration: 2600 });
  } else {
    brush(top, MAIN, ink);
    if (t === 'all') brush(top, ECHO, { min: 0.6, max: 2.2, color: 'var(--gold)', delay: 700, duration: 2600 });
  }
}

async function grid(technique) {
  const list = await api(`/api/artworks?technique=${encodeURIComponent(technique)}`);
  view.querySelector('.grid').innerHTML = `
    ${technique === 'all' ? `<figure class="tile"><div class="frame"><span class="line" role="img" aria-label="Reclining figure, a single ink line"></span></div>
      <div class="caption"><b>Reclining figure</b><span>ink on paper</span><span>50 × 70 cm</span></div></figure>` : ''}
    ${list.map(a => `<a class="tile" href="#/work/${encodeURIComponent(a.id)}"><div class="frame"><img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy" onload="this.classList.add('in')"></div>${caption(a)}</a>`).join('')}`;
}

const SITE = api('/api/site');
let site;
const money = c => new Intl.NumberFormat('en', { style: 'currency', currency: site.currency.toUpperCase(), maximumFractionDigits: 0 }).format(c / 100);
const igUrl = () => site.instagram ? `https://www.instagram.com/${encodeURIComponent(site.instagram)}/` : 'https://www.instagram.com/';
const instagram = () => `<a class="ig" href="${igUrl()}" target="_blank" rel="noopener"><span class="label">instagram</span><span class="handle">@${esc(site.instagram || 'instagram-handle')}</span></a>`;

async function artwork(id) {
  const a = await api(`/api/artworks/${encodeURIComponent(id)}`);
  view.innerHTML = `
    <div class="work">
      <img src="${esc(a.image)}" alt="${esc(a.title)}">
      <div>
        ${caption(a)}
        ${svg('flourish', '0 0 600 140')}
        <section class="buy">
          <p class="label">the original</p>
          <p class="note">One original, ${esc(a.medium)}, ${esc(a.size)}. Write to Michaela about price and availability.</p>
          <form id="enquire">
            <label>name <input name="name" required autocomplete="name"></label>
            <label>email <input name="email" type="email" required autocomplete="email"></label>
            <label>message <textarea name="message" rows="4" required>I would like to know more about the original “${esc(a.title)}”.</textarea></label>
            <button class="outline">enquire about the original</button>
            <p class="note" id="status" role="status"></p>
          </form>
        </section>
        <section class="buy print">
          <p class="label">or a fine art print</p>
          <form id="print">
            <fieldset>${site.prints.map((p, i) => `<label class="size"><input type="radio" name="printId" value="${esc(p.id)}" ${i ? '' : 'checked'}>
              <span>${esc(p.label)}</span><span>${money(p.price)}</span></label>`).join('')}</fieldset>
            <button class="textlink">buy print</button>
            <p class="note" role="status"></p>
          </form>
        </section>
      </div>
    </div>`;
  brush(view.querySelector('.flourish'), 'M-10 110C120 130 200 30 320 50S500 120 610 20', { max: 9, peaks: [[0.35, 0.12]], duration: 1800 });
  const buy = view.querySelector('#print');
  buy.onsubmit = async e => {
    e.preventDefault();
    const status = buy.querySelector('[role=status]');
    status.textContent = '';
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ artworkId: a.id, printId: buy.printId.value }) });
    const j = await r.json();
    if (r.ok) location.href = j.url; else status.textContent = j.error;
  };
  const form = view.querySelector('#enquire');
  form.onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    const r = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, artworkId: a.id }) });
    form.querySelector('#status').textContent = r.ok ? 'Thank you. Michaela will reply soon.' : (await r.json()).error;
    if (r.ok) form.reset();
  };
}

const PAGES = {
  about: `<h1>about</h1><p>Michaela Zemlickova draws the female figure, musicians, dancers, couples and vintage cars with one confident, calligraphic line of ink: thick where the brush presses, hairline where it lifts.</p><p>Most works are black ink on white paper; a second family is white ink on black paper, with accents of gold leaf, pearlescent ink and loose watercolour.</p>`,
  thanks: `<h1>thank you</h1><p>Your print is on its way to being made. You will receive a confirmation by email.</p>`,
  exhibitions: `<h1>exhibitions</h1><p class="note">Exhibition dates will be listed here.</p>`,
  contact: `<h1>contact</h1><p>For a work, a commission or an exhibition, write a few lines from any artwork page, or use the form below.</p>
    <form id="contact"><label>name <input name="name" required></label><label>email <input name="email" type="email" required></label>
    <label>message <textarea name="message" rows="5" required></textarea></label><button class="outline">send</button><p class="note" role="status"></p></form>`,
};

function page(name) {
  view.innerHTML = `<div class="page">${PAGES[name]}</div>${svg('sweep closing', '0 0 1600 300')}`;
  brush(view.querySelector('svg'), 'M-40 200C300 260 600 40 900 90S1400 260 1660 120', { max: 14, peaks: [[0.3, 0.12], [0.8, 0.08]], duration: 2200 });
  const form = view.querySelector('form');
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const r = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    form.querySelector('[role=status]').textContent = r.ok ? 'Thank you. Michaela will reply soon.' : (await r.json()).error;
    if (r.ok) form.reset();
  };
}

function route() {
  const [, section = '', id] = location.hash.split('/');
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === (section || 'work')));
  document.body.classList.remove('night');
  window.scrollTo(0, 0);
  view.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
  const done = section === 'work' && id ? artwork(decodeURIComponent(id)) : PAGES[section] ? page(section) : work();
  Promise.resolve(done).catch(() => { view.innerHTML = '<p class="page note">This page could not be found.</p>'; });
}
addEventListener('hashchange', route);
SITE.then(s => {
  site = s;
  document.querySelector('[data-ig]').href = igUrl();
  route();
});
