// Frontend: a tiny hash router over the backend API.
const view = document.getElementById('view');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const api = p => fetch(p).then(r => r.ok ? r.json() : Promise.reject(r));

// Language: cz shows prices in CZK, en and de in EUR. Originals are priced in CZK (data/artworks.json),
// prints in EUR (data/site.json); the other currency uses site.json's fixed rate, rounded.
let lang = localStorage.getItem('lang') || (navigator.language.startsWith('cs') ? 'cz' : 'en');
const czk = () => lang === 'cz';
const fmt = (n, cur) => new Intl.NumberFormat(czk() ? 'cs' : lang === 'de' ? 'de' : 'en', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n);
const original = a => czk() ? fmt(a.price, 'CZK') : fmt(Math.round(a.price / site.czkPerEur / 50) * 50, 'EUR');
const money = cents => czk() ? fmt(Math.round(cents / 100 * site.czkPerEur / 50) * 50, 'CZK') : fmt(cents / 100, 'EUR');
// Prices appear only on a painting's own page, never in the gallery.
const caption = a => `<div class="caption"><b>${esc(a.title)}</b>${a.medium ? `<span>${esc(a.medium)}</span>` : ''}${a.size ? `<span>${esc(a.size)}</span>` : ''}</div>`;

const svg = (cls, vb) => `<svg class="${cls}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>`;

// The work is shown in named series; each has its own page with an intro and, when there is one, a process video.
const seriesTitle = s => lang === 'cz' ? s.title_cs : s.title;
// A series that is mostly landscape (vintage cars) gets wide frames; elsewhere a landscape sits inside the tall frame.
const tiles = list => `<div class="grid${list.filter(a => a.landscape).length > list.length / 2 ? ' wide' : ''}">${list.map(a => `<a class="tile" href="#/work/${encodeURIComponent(a.id)}"><div class="frame"><img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy" onload="this.classList.add('in')" onerror="this.parentNode.classList.add('empty')"></div>${caption(a)}</a>`).join('')}</div>`;

async function work() {
  const [list, groups] = await Promise.all([api('/api/artworks'), api('/api/series')]);
  view.innerHTML = `
    ${svg('sweep', '0 0 1600 360')}
    ${groups.map(s => { const w = list.filter(a => a.series === s.id); return w.length ? `
      <section class="series"><header><h2><a href="#/series/${encodeURIComponent(s.id)}">${esc(seriesTitle(s))}</a></h2>
        <a class="all" href="#/series/${encodeURIComponent(s.id)}">${w.length > 4 ? `all ${w.length} works` : `${w.length} ${w.length === 1 ? 'work' : 'works'}`}</a></header>
        ${tiles(w.slice(0, 4))}</section>` : ''; }).join('')}
    ${newsletter()}
    ${instagram()}`;
  brush(view.querySelector('.sweep'), MAIN, { max: 24, peaks: [[0.2, 0.1], [0.66, 0.12]] });
  bindNewsletter();
}

async function seriesPage(id) {
  const [groups, list] = await Promise.all([api('/api/series'), api(`/api/artworks?series=${encodeURIComponent(id)}`)]);
  const s = groups.find(s => s.id === id);
  if (!s) throw new Error('no series');
  view.innerHTML = `
    <div class="page series-intro"><p class="label">series · ${list.length} ${list.length === 1 ? 'work' : 'works'}</p><h1>${esc(seriesTitle(s))}</h1>${s.intro ? `<p>${esc(s.intro)}</p>` : ''}</div>
    ${s.video ? `<video class="process" src="${esc(s.video)}" controls muted playsinline preload="metadata"></video>` : ''}
    ${tiles(list)}
    ${newsletter()}`;
  bindNewsletter();
}

// First look: new series reach the list 48 hours before they go on the site.
const newsletter = () => `<form class="first-look"><p class="label">first look</p>
  <p>New series reach the list 48 hours before everyone else.</p>
  <div class="row"><input name="email" type="email" required placeholder="your email" aria-label="email" autocomplete="email"><button class="outline">join</button></div>
  <p class="note" role="status"></p></form>`;
function bindNewsletter() {
  const f = view.querySelector('.first-look');
  f.onsubmit = async e => {
    e.preventDefault();
    const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: f.email.value }) });
    f.querySelector('[role=status]').textContent = r.ok ? 'Thank you. You will see the next series first.' : (await r.json()).error;
    if (r.ok) f.reset();
  };
}

// The opening sweep: her single black line.
const MAIN = 'M-40 250C200 300 360 90 600 120S920 340 1120 230S1440 30 1660 70';

const SITE = api('/api/site');
let site;
const igUrl = () => site.instagram ? `https://www.instagram.com/${encodeURIComponent(site.instagram)}/` : 'https://www.instagram.com/';
const instagram = () => `<a class="ig" href="${igUrl()}" target="_blank" rel="noopener"><span class="label">instagram</span><span class="handle">@${esc(site.instagram || 'instagram-handle')}</span></a>`;

async function artwork(id) {
  const a = await api(`/api/artworks/${encodeURIComponent(id)}`);
  const left = Math.max(0, site.edition - (a.printsSold || 0));
  view.innerHTML = `
    <div class="work">
      <img src="${esc(a.image)}" alt="${esc(a.title)}">
      <div>
        ${caption(a)}
        ${svg('flourish', '0 0 600 140')}
        <section class="buy">
          <p class="label">the original</p>
          ${a.sold ? `<p class="price">sold</p>
          <p class="note">This original has found a home. Michaela can paint a similar piece for you.</p>` : `<p class="price">${original(a)}</p>
          <p class="note">One original${[a.medium, a.size].filter(Boolean).map(x => `, ${esc(x)}`).join('')}. Write to Michaela to reserve it or ask about availability.</p>`}
          <button class="outline" id="open-enquiry" aria-expanded="false" aria-controls="enquiry">${a.sold ? 'enquire about a similar piece' : 'enquire about the original'}</button>
          <div class="reveal" id="enquiry"><div>
            <form id="enquire">
              <label>name <input name="name" required autocomplete="name"></label>
              <label>email <input name="email" type="email" required autocomplete="email"></label>
              <label>message <textarea name="message" rows="4" required>${a.sold ? `I would love a piece similar to “${esc(a.title)}”.` : `I would like to know more about the original “${esc(a.title)}”.`}</textarea></label>
              <div class="actions"><button class="outline">send</button><button type="button" class="textlink" id="close-enquiry">close</button></div>
              <p class="note" id="status" role="status"></p>
            </form>
          </div></div>
        </section>
        <section class="buy print">
          <p class="label">or a signed print</p>
          <p class="note">Signed and numbered by hand, in an edition of ${site.edition}. ${left ? `${left} of ${site.edition} left.` : 'This edition is sold out.'}</p>
          <form id="print">
            <fieldset ${left ? '' : 'disabled'}>${site.prints.map((p, i) => `<label class="size"><input type="radio" name="printId" value="${esc(p.id)}" ${i ? '' : 'checked'}>
              <span>${esc(p.label)}</span><span>${money(p.price)}</span></label>`).join('')}</fieldset>
            ${left ? '<button class="textlink">buy print</button>' : ''}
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
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ artworkId: a.id, printId: buy.printId.value, currency: czk() ? 'czk' : 'eur' }) });
    const j = await r.json();
    if (r.ok) location.href = j.url; else status.textContent = j.error;
  };
  // The enquiry form stays folded away under its button and opens with a short slide.
  const panel = view.querySelector('#enquiry'), open = view.querySelector('#open-enquiry');
  const toggle = on => { panel.classList.toggle('open', on); open.setAttribute('aria-expanded', on); open.hidden = on; if (on) panel.querySelector('input').focus({ preventScroll: true }); };
  open.onclick = () => toggle(true);
  view.querySelector('#close-enquiry').onclick = () => toggle(false);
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
  about: () => `<h1>about</h1>${site.about[lang === 'cz' ? 'cs' : 'en'].map(p => `<p>${esc(p)}</p>`).join('')}
    <h2>where to see her work</h2><ul class="plain">${site.galleries.map(g => `<li>${g.url ? `<a class="link" href="${esc(g.url)}" target="_blank" rel="noopener">${esc(g[lang === 'cz' ? 'name_cs' : 'name_en'])}</a>` : esc(g[lang === 'cz' ? 'name_cs' : 'name_en'])}</li>`).join('')}</ul>
    <h2>press</h2><ul class="plain">${site.press.map(m => `<li><a class="link" href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.title)}</a></li>`).join('')}</ul>`,
  thanks: `<h1>thank you</h1><p>Your print is on its way to being made. You will receive a confirmation by email.</p>`,
  exhibitions: () => `<h1>exhibitions</h1><dl class="years">${site.exhibitions.map(e => `<dt>${esc(e.year)}</dt><dd>${e.link ? `<a class="link" href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e[lang === 'cz' ? 'title_cs' : 'title_en'])}</a>` : esc(e[lang === 'cz' ? 'title_cs' : 'title_en'])}</dd>`).join('')}</dl>`,
  contact: `<h1>contact</h1><p>For a work, a commission or an exhibition, write a few lines from any artwork page, or use the form below.</p>
    <form id="contact"><label>name <input name="name" required></label><label>email <input name="email" type="email" required></label>
    <label>message <textarea name="message" rows="5" required></textarea></label><button class="outline">send</button><p class="note" role="status"></p></form>`,
};

function page(name) {
  view.innerHTML = `<div class="page">${typeof PAGES[name] === 'function' ? PAGES[name]() : PAGES[name]}</div>${svg('sweep closing', '0 0 1600 300')}`;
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
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === (section === 'series' || !section ? 'work' : section)));
  window.scrollTo(0, 0);
  view.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
  const done = section === 'work' && id ? artwork(decodeURIComponent(id))
    : section === 'series' && id ? seriesPage(decodeURIComponent(id))
    : PAGES[section] ? page(section) : work();
  Promise.resolve(done).catch(() => { view.innerHTML = '<p class="page note">This page could not be found.</p>'; });
}
addEventListener('hashchange', route);
// A thin line down the left margin that draws as you scroll, like a quiet progress line.
brush(document.querySelector('.margin-line'), 'M22 -10C10 180 30 380 18 560S12 850 24 1010',
  { min: 0.6, max: 5, peaks: [[0.3, 0.12], [0.75, 0.1]], scroll: () => scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) });
function setLang(l) {
  lang = l;
  localStorage.setItem('lang', l);
  document.documentElement.lang = l === 'cz' ? 'cs' : l;
  document.querySelectorAll('[data-lang]').forEach(a => a.classList.toggle('on', a.dataset.lang === l));
}
document.querySelectorAll('[data-lang]').forEach(a => a.onclick = e => { e.preventDefault(); setLang(a.dataset.lang); route(); });
SITE.then(s => {
  site = s;
  setLang(lang);
  document.querySelector('[data-ig]').href = igUrl();
  route();
});
