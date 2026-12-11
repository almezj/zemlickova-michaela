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
    <div class="grid"></div>`;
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
const RIBBON = 'M-40 170C240 120 470 290 720 260C880 240 930 130 870 105C800 80 760 190 850 235C1000 310 1260 110 1660 160';
function stage(t) {
  const top = view.querySelector('.sweep');
  top.innerHTML = `<defs><linearGradient id="leaf" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1600" y2="120">
    <stop offset="0" stop-color="#8A6A35"/><stop offset=".22" stop-color="#E9CF93"/><stop offset=".4" stop-color="#A9844B"/>
    <stop offset=".58" stop-color="#F2DDA4"/><stop offset=".78" stop-color="#9C7A42"/><stop offset="1" stop-color="#D8B878"/></linearGradient></defs>`;
  document.body.classList.toggle('night', t === 'ink-black');
  const ink = { max: 24, peaks: [[0.2, 0.1], [0.66, 0.12]] };
  if (t === 'watercolour') {
    watercolour(top,
      [[170, 260, 80], [330, 300, 55], [560, 285, 95], [800, 205, 60], [1020, 300, 85], [1270, 170, 65], [1460, 250, 80]],
      [[230, 300, 100, 20], [400, 255, 85, -40], [640, 215, 105, -70], [860, 245, 85, 30], [1100, 255, 100, -30], [1330, 205, 85, 40], [1520, 300, 95, -20]]);
    brush(top, MAIN, { ...ink, max: 14, delay: 1600 });
  } else if (t === 'gold') {
    // Like the Gold ribbon painting: a gilded ribbon loops around the black line.
    brush(top, MAIN, ink);
    brush(top, RIBBON, { min: 0.8, max: 7, peaks: [[0.3, 0.12], [0.62, 0.1], [0.85, 0.08]], color: 'url(#leaf)', delay: 600, duration: 3000 });
  } else if (t === 'ink-black') {
    brush(top, MAIN, ink);
    brush(top, ECHO, { min: 0.6, max: 2.2, color: 'var(--silver)', delay: 700, duration: 2600 });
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

async function artwork(id) {
  const a = await api(`/api/artworks/${encodeURIComponent(id)}`);
  view.innerHTML = `
    <div class="work">
      <img src="${esc(a.image)}" alt="${esc(a.title)}">
      <div>
        ${caption(a)}
        ${svg('flourish', '0 0 600 140')}
        <p><a class="link" href="#enquire" id="open">enquire about this work</a></p>
        <form id="enquire" hidden>
          <label>name <input name="name" required autocomplete="name"></label>
          <label>email <input name="email" type="email" required autocomplete="email"></label>
          <label>message <textarea name="message" rows="4" required>I would like to know more about “${esc(a.title)}”.</textarea></label>
          <button class="outline">send</button>
          <p class="note" id="status" role="status"></p>
        </form>
      </div>
    </div>`;
  brush(view.querySelector('.flourish'), 'M-10 110C120 130 200 30 320 50S500 120 610 20', { max: 9, peaks: [[0.35, 0.12]], duration: 1800 });
  const form = view.querySelector('form');
  view.querySelector('#open').onclick = e => { e.preventDefault(); form.hidden = false; form.name.focus(); };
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
route();
