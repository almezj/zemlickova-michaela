// Frontend: a tiny hash router over the backend API.
const view = document.getElementById('view');
const FILTERS = [['all', 'all'], ['ink-white', 'ink on white'], ['ink-black', 'ink on black'], ['gold', 'gold'], ['watercolour', 'watercolour']];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const api = p => fetch(p).then(r => r.ok ? r.json() : Promise.reject(r));

const caption = a => `<div class="caption"><b>${esc(a.title)}</b><span>${esc(a.medium)}</span><span>${esc(a.size)}</span></div>`;

async function work(technique = 'all') {
  const list = await api(`/api/artworks?technique=${encodeURIComponent(technique)}`);
  view.innerHTML = `
    <div class="filters" role="group" aria-label="Technique">${FILTERS.map(([k, l]) =>
      `<button data-t="${k}" aria-pressed="${k === technique}">${l}</button>`).join('')}</div>
    <div class="grid">
      ${technique === 'all' ? `<figure class="tile"><div class="frame"><span class="line" role="img" aria-label="Reclining figure, a single ink line"></span></div>
        <div class="caption"><b>Reclining figure</b><span>ink on paper</span><span>50 × 70 cm</span></div></figure>` : ''}
      ${list.map(a => `<a class="tile" href="#/work/${encodeURIComponent(a.id)}"><div class="frame"><img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy"></div>${caption(a)}</a>`).join('')}
    </div>`;
  view.querySelectorAll('[data-t]').forEach(b => b.onclick = () => work(b.dataset.t));
}

async function artwork(id) {
  const a = await api(`/api/artworks/${encodeURIComponent(id)}`);
  view.innerHTML = `
    <div class="work">
      <img src="${esc(a.image)}" alt="${esc(a.title)}">
      <div>
        ${caption(a)}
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
  view.innerHTML = `<div class="page">${PAGES[name]}</div>`;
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
  window.scrollTo(0, 0);
  const done = section === 'work' && id ? artwork(decodeURIComponent(id)) : PAGES[section] ? page(section) : work();
  Promise.resolve(done).catch(() => { view.innerHTML = '<p class="page note">This page could not be found.</p>'; });
}
addEventListener('hashchange', route);
route();
