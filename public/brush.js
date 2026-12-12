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

// One watercolour wash laid in after the line, the way she paints: flat transparent pigment with a hard,
// irregular wet edge where the colour pools darker, no blur. It spreads from its centre while wet.
function wash(svg, { cx, cy, rx, ry, rot = 0, light, color, rim, delay = 0, duration = 1800 }) {
  const id = `wash-${++uid}`;
  svg.insertAdjacentHTML('beforeend', `
    <filter id="${id}" x="-25%" y="-50%" width="150%" height="200%">
      <feTurbulence type="fractalNoise" baseFrequency="0.006 0.012" numOctaves="3" seed="7"/>
      <feDisplacementMap in="SourceGraphic" scale="70" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <linearGradient id="${id}-g" x1="0" y1="0" x2=".6" y2="1">
      <stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${color}"/><stop offset="1" stop-color="${rim}" stop-opacity=".45"/>
    </linearGradient>
    <g filter="url(#${id})" style="mix-blend-mode:multiply">
      <g id="${id}-s" transform="translate(${cx} ${cy}) rotate(${rot}) scale(0)">
        <ellipse rx="${rx}" ry="${ry}" fill="url(#${id}-g)" stroke="${rim}" stroke-opacity=".7" stroke-width="2"/>
      </g>
    </g>`);
  const g = svg.querySelector(`#${id}-s`);
  const set = k => g.setAttribute('transform', `translate(${cx} ${cy}) rotate(${rot}) scale(${k})`);
  if (reduced) return set(1);
  const start = performance.now() + delay;
  const tick = now => { const x = Math.min(1, Math.max(0, (now - start) / duration)); set(1 - (1 - x) ** 4); if (x < 1 && svg.isConnected) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
