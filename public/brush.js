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

// Watercolour flowers the way she paints them: loose wet washes that spread into the paper and
// merge into a bloom, pigment pooling darker at the edges, paper grain, then a thin coloured line
// drawn loosely over the wash. flowers: [[x, y, size], ...]; leaves: [[x, y, length, angle], ...]
function watercolour(svg, flowers, leaves) {
  const id = `wc-${++uid}`;
  svg.insertAdjacentHTML('beforeend', `
    <filter id="${id}" x="-60%" y="-60%" width="220%" height="220%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="4" seed="${uid}" result="flow"/>
      <feDisplacementMap in="SourceGraphic" in2="flow" scale="55" xChannelSelector="R" yChannelSelector="G" result="wet"/>
      <feGaussianBlur in="wet" stdDeviation="1.8" result="soft"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${uid + 9}"/>
      <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1 1.35" result="paper"/>
      <feComposite in="soft" in2="paper" operator="in"/>
    </filter>`);
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blobs = [];   // every wash grows from 0 to its radius: [element, rx, ry, start]
  const wash = (x, y, rx, ry, rot, fill, a, rim, start) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('filter', `url(#${id})`);
    g.style.mixBlendMode = 'multiply';
    g.innerHTML = `<ellipse transform="translate(${x} ${y}) rotate(${rot})" fill="${fill}" fill-opacity="${a}"/>
      <ellipse transform="translate(${x} ${y}) rotate(${rot})" fill="none" stroke="${rim}" stroke-opacity=".45" stroke-width="3.5"/>`;
    svg.appendChild(g);
    blobs.push([g, rx, ry, start]);
  };
  leaves.forEach(([x, y, L, deg], i) => {
    const r = deg * Math.PI / 180;
    wash(x + Math.cos(r) * L / 2, y + Math.sin(r) * L / 2, L / 2, L / 5, deg, '#8FA463', 0.42, '#5E7A3C', 500 + i * 200);
  });
  const lines = [];
  flowers.forEach(([x, y, s], i) => {
    const t0 = i * 260;
    for (let k = 0; k < 5; k++) {             // loose petals around the heart, merging while wet
      const a = k * 72 + rnd() * 40, d = s * (0.3 + rnd() * 0.15);
      wash(x + Math.cos(a * Math.PI / 180) * d, y + Math.sin(a * Math.PI / 180) * d * 0.8, s * (0.45 + rnd() * 0.15), s * (0.36 + rnd() * 0.1), a,
        k % 2 ? '#F2B2A6' : '#EC8E82', 0.38, '#D8574B', t0 + k * 120);
    }
    wash(x, y, s * 0.3, s * 0.24, rnd() * 90, '#DF6A5E', 0.5, '#B8392F', t0 + 500);   // pigment pooled in the heart
    let d = `M${x} ${y}`;                      // her loose line: a spiral heart opening into a petal curve
    for (let t = 0.4; t < 10; t += 0.25) { const r = s * 0.0042 * t * t; d += `L${(x + Math.cos(t + i) * r).toFixed(1)} ${(y + Math.sin(t + i) * r * 0.8).toFixed(1)}`; }
    lines.push([d, t0 + 1500]);
  });

  const grow = (b, k) => b[0].querySelectorAll('ellipse').forEach(e => { e.setAttribute('rx', b[1] * k); e.setAttribute('ry', b[2] * k); });
  lines.forEach(([d, delay]) => brush(svg, d, { min: 0.4, max: 2.2, peaks: [[0.6, 0.25]], color: '#C0473C', delay, duration: 1400 }));
  if (reduced) return blobs.forEach(b => grow(b, 1));
  const start = performance.now();
  const tick = now => {
    let busy = false;
    for (const b of blobs) {
      const x = Math.min(1, Math.max(0, (now - start - b[3]) / 3200));
      grow(b, 1 - (1 - x) ** 4);   // spreads fast while wet, then creeps to a stop
      busy ||= x < 1;
    }
    if (busy && svg.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
