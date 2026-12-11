// Brush lines: a centreline turned into a filled stroke that swells and tapers like her ink,
// revealed along its length (on load, or tied to scroll).
const NS = 'http://www.w3.org/2000/svg';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let uid = 0;

// peaks: [[position 0..1, spread], ...] where the brush presses; min/max: stroke width in viewBox units.
function brush(svg, d, { min = 0.8, max = 14, peaks = [[0.5, 0.18]], color = 'var(--ink)', duration = 2400, delay = 0, scroll = false, grain = false } = {}) {
  const guide = document.createElementNS(NS, 'path');
  guide.setAttribute('d', d);
  svg.appendChild(guide);
  const len = guide.getTotalLength();
  const N = 240, left = [], right = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = guide.getPointAtLength(t * len), q = guide.getPointAtLength(Math.min(len, t * len + 0.5));
    const a = Math.atan2(q.y - p.y, q.x - p.x) || 0;
    const press = Math.max(...peaks.map(([c, s]) => Math.exp(-(((t - c) / s) ** 2))));
    const w = (min + (max - min) * press) * Math.sin(Math.PI * Math.min(1, Math.max(0.02, t))) ** 0.25 / 2;
    left.push(`${(p.x - Math.sin(a) * w).toFixed(1)} ${(p.y + Math.cos(a) * w).toFixed(1)}`);
    right.push(`${(p.x + Math.sin(a) * w).toFixed(1)} ${(p.y - Math.cos(a) * w).toFixed(1)}`);
  }
  guide.remove();

  const id = `brush-${++uid}`, vb = svg.viewBox.baseVal;
  svg.insertAdjacentHTML('beforeend', `
    <mask id="${id}" maskUnits="userSpaceOnUse" x="${vb.x - 50}" y="${vb.y - 50}" width="${vb.width + 100}" height="${vb.height + 100}">
      <path d="${d}" fill="none" stroke="#fff" stroke-width="${max * 2}" stroke-linecap="round" stroke-dasharray="${len} ${len}" stroke-dashoffset="${len}"/>
    </mask>
    ${grain ? `<filter id="${id}-g"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="${uid}"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 2.1"/><feComposite in="SourceGraphic" operator="in"/></filter>` : ''}
    <path mask="url(#${id})" ${grain ? `filter="url(#${id}-g)"` : ''} style="fill:${color}" d="M${left.join('L')}L${right.reverse().join('L')}Z"/>`);
  const reveal = svg.querySelector(`#${id} path`);
  const set = f => reveal.setAttribute('stroke-dashoffset', len * (1 - f));

  if (reduced) return set(1);
  if (!scroll) {
    const start = performance.now() + delay;
    const ease = x => 1 - (1 - x) ** 3;
    const tick = now => { const x = Math.min(1, Math.max(0, (now - start) / duration)); set(ease(x)); if (x < 1) requestAnimationFrame(tick); };
    return requestAnimationFrame(tick);
  }
  const update = () => {
    if (!svg.isConnected) return removeEventListener('scroll', update);
    const r = svg.getBoundingClientRect();
    set(Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.5))));
  };
  addEventListener('scroll', update, { passive: true });
  update();
}

// Watercolour: pigment blooms that spread out like wet paint, with ragged edges, a darker
// rim where the pigment dries, and paper grain. blooms: [[x, y, radius, colour], ...]
function watercolour(svg, blooms) {
  const id = `wc-${++uid}`;
  svg.insertAdjacentHTML('beforeend', `
    <filter id="${id}" x="-60%" y="-60%" width="220%" height="220%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="${uid}" result="flow"/>
      <feDisplacementMap in="SourceGraphic" in2="flow" scale="90" xChannelSelector="R" yChannelSelector="G" result="wet"/>
      <feGaussianBlur in="wet" stdDeviation="2.5" result="soft"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${uid + 9}"/>
      <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.1 1.35" result="paper"/>
      <feComposite in="soft" in2="paper" operator="in"/>
    </filter>`);
  const els = blooms.map(([x, y, r, c], i) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('filter', `url(#${id})`);
    g.style.mixBlendMode = 'multiply';
    g.innerHTML = `<ellipse cx="${x}" cy="${y}" fill="${c}" fill-opacity=".32"/>
      <ellipse cx="${x}" cy="${y}" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="5"/>
      <ellipse cx="${x - r * 0.15}" cy="${y + r * 0.1}" fill="${c}" fill-opacity=".22"/>`;
    svg.appendChild(g);
    return { g, r, delay: i * 260 };
  });
  const grow = (k, e) => e.g.querySelectorAll('ellipse').forEach((el, j) => {
    const r = e.r * k * (j === 2 ? 0.55 : 1);
    el.setAttribute('rx', r * 1.25); el.setAttribute('ry', r * 0.8);
  });
  if (reduced) return els.forEach(e => grow(1, e));
  const start = performance.now();
  const tick = now => {
    let busy = false;
    for (const e of els) {
      const x = Math.min(1, Math.max(0, (now - start - e.delay) / 3200));
      grow(1 - (1 - x) ** 4, e);   // fast at first, then creeping, like paint soaking into paper
      busy ||= x < 1;
    }
    if (busy && svg.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
