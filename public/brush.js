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

// Watercolour roses cut straight out of her painting (img/roses.jpg, 643 × 744), each revealed by a
// circle that opens from its heart like a wash spreading. Paper is lifted to pure white and multiplied,
// so only her pigment shows. pieces: [[cx, cy, r] in the painting]; place: [[piece, x, y, scale, flip], ...]
function watercolour(svg, src, pieces, place) {
  const id = `wc-${++uid}`;
  svg.insertAdjacentHTML('beforeend', `
    <filter id="${id}"><feComponentTransfer>
      <feFuncR type="linear" slope="1.1"/><feFuncG type="linear" slope="1.1"/><feFuncB type="linear" slope="1.1"/>
    </feComponentTransfer></filter>
    <radialGradient id="${id}-edge"><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`);
  const holes = place.map(([k, x, y, sc, flip], i) => {
    const [cx, cy, r] = pieces[k];
    svg.insertAdjacentHTML('beforeend', `
      <mask id="${id}-${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="643" height="744"><circle cx="${cx}" cy="${cy}" r="0" fill="url(#${id}-edge)"/></mask>
      <g transform="translate(${x} ${y}) scale(${flip ? -sc : sc} ${sc}) translate(${-cx} ${-cy})" style="mix-blend-mode:multiply">
        <image href="${src}" width="643" height="744" filter="url(#${id})" mask="url(#${id}-${i})"/>
      </g>`);
    return [svg.querySelector(`#${id}-${i} circle`), r, i * 220];
  });
  if (reduced) return holes.forEach(([c, r]) => c.setAttribute('r', r));
  const start = performance.now();
  const tick = now => {
    let busy = false;
    for (const [c, r, delay] of holes) {
      const x = Math.min(1, Math.max(0, (now - start - delay) / 1600));
      c.setAttribute('r', r * (1 - (1 - x) ** 3));
      busy ||= x < 1;
    }
    if (busy && svg.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
