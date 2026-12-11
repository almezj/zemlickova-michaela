// Brush lines: a centreline turned into a filled stroke that swells and tapers like her ink,
// revealed along its length (on load, or tied to scroll).
const NS = 'http://www.w3.org/2000/svg';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let uid = 0;

// peaks: [[position 0..1, spread], ...] where the brush presses; min/max: stroke width in viewBox units.
function brush(svg, d, { min = 0.8, max = 14, peaks = [[0.5, 0.18]], color = 'var(--ink)', duration = 2400, delay = 0, scroll = false } = {}) {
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
    <path mask="url(#${id})" style="fill:${color}" d="M${left.join('L')}L${right.reverse().join('L')}Z"/>`);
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

// Watercolour roses and leaves in the manner of her poppy and rose paintings: layered petals
// that bloom open, a loose spiral at the heart, wet edges, a darker rim and paper grain.
// flowers: [[x, y, size], ...]; leaves: [[x, y, length, angle], ...]
function watercolour(svg, flowers, leaves) {
  const id = `wc-${++uid}`;
  svg.insertAdjacentHTML('beforeend', `
    <filter id="${id}" x="-40%" y="-40%" width="180%" height="180%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="${uid}" result="flow"/>
      <feDisplacementMap in="SourceGraphic" in2="flow" scale="18" xChannelSelector="R" yChannelSelector="G" result="wet"/>
      <feGaussianBlur in="wet" stdDeviation="0.9" result="soft"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${uid + 9}"/>
      <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -0.9 1.3" result="paper"/>
      <feComposite in="soft" in2="paper" operator="in"/>
    </filter>`);
  const wash = (shape, fill, a, rim) => `<g style="mix-blend-mode:multiply">${shape.replace('/>', ` fill="${fill}" fill-opacity="${a}" stroke="${rim}" stroke-opacity=".3" stroke-width="1.4"/>`)}</g>`;
  const items = [];
  const add = (x, y, inner, delay) => {
    const outer = document.createElementNS(NS, 'g');
    outer.setAttribute('filter', `url(#${id})`);
    outer.innerHTML = `<g transform="translate(${x} ${y}) scale(0)">${inner}</g>`;
    svg.appendChild(outer);
    items.push({ g: outer.firstChild, x, y, delay });
  };
  leaves.forEach(([x, y, L, deg], i) => add(x, y, `<g transform="rotate(${deg})">
      ${wash(`<path d="M0 0Q${L / 2} ${-L / 3} ${L} 0Q${L / 2} ${L / 3} 0 0Z"/>`, '#7F9A55', 0.5, '#4F6B33')}
      <path d="M2 0Q${L / 2} ${-L / 20} ${L - 4} 0" fill="none" stroke="#4F6B33" stroke-opacity=".5" stroke-width="1"/></g>`, 300 + i * 180));
  flowers.forEach(([x, y, s], i) => {
    let petals = '';
    for (let k = 0; k < 7; k++) {          // outer petals, then a tighter inner ring
      const a = k * 51 + i * 23, d = s * 0.32, r = k % 2 ? '#F6B3A8' : '#EE7F72';
      petals += `<g transform="rotate(${a}) translate(${d} 0)">${wash(`<ellipse rx="${s * 0.42}" ry="${s * 0.3}"/>`, r, 0.36, '#D45A4E')}</g>`;
    }
    for (let k = 0; k < 4; k++) petals += `<g transform="rotate(${k * 90 + 30}) translate(${s * 0.14} 0)">${wash(`<ellipse rx="${s * 0.24}" ry="${s * 0.17}"/>`, '#E2645B', 0.4, '#C04238')}</g>`;
    let sp = 'M0 0';
    for (let t = 0; t < 14; t += 0.35) sp += `L${(Math.cos(t) * t * s * 0.032).toFixed(1)} ${(Math.sin(t) * t * s * 0.026).toFixed(1)}`;
    add(x, y, `${petals}<path d="${sp}" fill="none" stroke="#C04238" stroke-opacity=".45" stroke-width="1.2"/>`, i * 220);
  });
  const set = (e, k) => e.g.setAttribute('transform', `translate(${e.x} ${e.y}) scale(${k.toFixed(3)})`);
  if (reduced) return items.forEach(e => set(e, 1));
  const start = performance.now();
  const tick = now => {
    let busy = false;
    for (const e of items) {
      const x = Math.min(1, Math.max(0, (now - start - e.delay) / 2600));
      set(e, 1 - (1 - x) ** 4);   // opens fast, then settles, like paint soaking into paper
      busy ||= x < 1;
    }
    if (busy && svg.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

