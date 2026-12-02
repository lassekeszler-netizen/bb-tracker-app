// Kleine SVG-Charts mit Tipp-/Hover-Tooltip. Einheitliche Regeln: dünne
// Linien, ruhiges Raster, Werte in Textfarbe – die Farbe trägt nur die Serie.
import { addDays, avg, daysBetween, esc, fmt, shortDate, WEEKDAYS, parseKey } from './util.js';

const registry = new Map();
let seq = 0;

/** Breite des Chart-Bereichs: Seitenbreite minus Seiten- und Kartenabstand. */
const chartWidth = () => Math.round(Math.min(window.innerWidth, 560) - 32 - 36);

function niceTicks(lo, hi, count) {
  const step0 = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

function register(points, W, H) {
  const id = `c${++seq}`;
  registry.set(id, { points, W, H });
  return id;
}

/**
 * Tageswerte als Punkte + gleitender 7-Tage-Schnitt als Linie.
 * data: [{k: 'YYYY-MM-DD', v: number}] aufsteigend sortiert.
 */
export function trendChart({ data, unit = 'kg', digits = 1, height = 190, empty = 'Noch zu wenig Daten.' }) {
  if (data.length < 2) return `<div class="chart-empty">${esc(empty)}</div>`;
  const W = chartWidth();
  const H = height;
  const pad = { l: 38, r: 8, t: 14, b: 24 };
  const first = data[0].k;
  const span = Math.max(1, daysBetween(first, data[data.length - 1].k));
  const x = (k) => pad.l + (daysBetween(first, k) / span) * (W - pad.l - pad.r);
  const smooth = data.map((d) => ({
    k: d.k,
    v: avg(data.filter((o) => o.k <= d.k && o.k > addDays(d.k, -7)).map((o) => o.v)),
  }));
  const vals = data.map((d) => d.v);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < 1) { lo -= 0.5; hi += 0.5; }
  const pv = (hi - lo) * 0.12;
  lo -= pv;
  hi += pv;
  const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);

  const grid = niceTicks(lo, hi, 4)
    .map((t) => `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${fmt(t, digits)}</text>`)
    .join('');
  const labelKeys = [data[0].k, data[Math.floor(data.length / 2)].k, data[data.length - 1].k];
  const xl = [...new Set(labelKeys)]
    .map((k, i, a) => `<text class="axis" x="${x(k)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === a.length - 1 ? 'end' : 'middle'}">${shortDate(k)}</text>`)
    .join('');
  const line = smooth.map((d, i) => `${i ? 'L' : 'M'}${x(d.k).toFixed(1)} ${y(d.v).toFixed(1)}`).join(' ');
  const dots = data.map((d) => `<circle class="dot" cx="${x(d.k).toFixed(1)}" cy="${y(d.v).toFixed(1)}" r="4"/>`).join('');

  const id = register(
    data.map((d, i) => ({
      x: x(d.k),
      y: y(smooth[i].v),
      html: `<b>${shortDate(d.k)}</b><span><i class="key dot-key"></i>Tag ${fmt(d.v, digits)} ${unit}</span><span><i class="key line-key"></i>7-Tage-Ø ${fmt(smooth[i].v, digits)} ${unit}</span>`,
    })),
    W, H,
  );
  return `<div class="chart" data-chart="${id}">
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Verlauf ${unit}">
      ${grid}${xl}
      <g class="series-dots">${dots}</g>
      <path class="series-line" d="${line}"/>
      <line class="cross" x1="0" x2="0" y1="${pad.t}" y2="${H - pad.b}" visibility="hidden"/>
      <circle class="cross-dot" r="5.5" cx="0" cy="0" visibility="hidden"/>
    </svg>
    <div class="chart-tip" hidden></div>
  </div>`;
}

/** Balken pro Wochentag mit gestrichelter Ziel-Linie. data: [{k, v}] für 7 Tage. */
export function weekBars({ data, goal, unit = 'kcal', height = 150 }) {
  const W = chartWidth();
  const H = height;
  const pad = { l: 38, r: 4, t: 12, b: 22 };
  const max = Math.max(goal || 0, ...data.map((d) => d.v || 0)) * 1.1 || 1;
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const slot = (W - pad.l - pad.r) / data.length;
  const bw = Math.min(30, slot - 8);
  const base = H - pad.b;
  const bars = data.map((d, i) => {
    const cx = pad.l + slot * i + slot / 2;
    const label = `<text class="axis" x="${cx}" y="${H - 6}" text-anchor="middle">${WEEKDAYS[parseKey(d.k).getDay()]}</text>`;
    if (!d.v) return label;
    const top = y(d.v);
    const h = base - top;
    const r = Math.min(4, h / 2, bw / 2);
    const path = `M${cx - bw / 2} ${base} V${top + r} q0 ${-r} ${r} ${-r} H${cx + bw / 2 - r} q${r} 0 ${r} ${r} V${base}Z`;
    return `<path class="bar" d="${path}"/>${label}`;
  }).join('');
  const ticks = niceTicks(0, max, 3)
    .map((t) => `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${pad.l - 6}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}</text>`)
    .join('');
  const goalLine = goal ? `<line class="goal" x1="${pad.l}" x2="${W - pad.r}" y1="${y(goal)}" y2="${y(goal)}"/>` : '';
  const id = register(
    data.map((d, i) => ({
      x: pad.l + slot * i + slot / 2,
      y: d.v ? y(d.v) : base,
      html: `<b>${WEEKDAYS[parseKey(d.k).getDay()]}, ${shortDate(d.k)}</b><span>${d.v ? `${fmt(d.v)} ${unit}` : 'nichts getrackt'}</span>${goal ? `<span class="muted">Ziel ${fmt(goal)} ${unit}</span>` : ''}`,
    })),
    W, H,
  );
  return `<div class="chart" data-chart="${id}">
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${unit} pro Tag">
      ${ticks}${goalLine}${bars}
      <line class="cross" x1="0" x2="0" y1="${pad.t}" y2="${base}" visibility="hidden"/>
    </svg>
    <div class="chart-tip" hidden></div>
  </div>`;
}

/** Tooltips an alle Charts im Container hängen (nach jedem Rendern). */
export function hydrateCharts(root) {
  for (const el of root.querySelectorAll('.chart[data-chart]')) {
    const meta = registry.get(el.dataset.chart);
    if (!meta) continue;
    const svg = el.querySelector('svg');
    const tip = el.querySelector('.chart-tip');
    const cross = svg.querySelector('.cross');
    const dot = svg.querySelector('.cross-dot');
    const show = (ev) => {
      const r = svg.getBoundingClientRect();
      const scale = r.width / meta.W;
      const px = (ev.clientX - r.left) / scale;
      let best = meta.points[0];
      for (const p of meta.points) if (Math.abs(p.x - px) < Math.abs(best.x - px)) best = p;
      cross.setAttribute('x1', best.x);
      cross.setAttribute('x2', best.x);
      cross.setAttribute('visibility', 'visible');
      if (dot) {
        dot.setAttribute('cx', best.x);
        dot.setAttribute('cy', best.y);
        dot.setAttribute('visibility', 'visible');
      }
      tip.innerHTML = best.html;
      tip.hidden = false;
      const left = Math.min(Math.max(best.x * scale - tip.offsetWidth / 2, 0), r.width - tip.offsetWidth);
      tip.style.left = `${left}px`;
      tip.style.top = `${Math.max(0, best.y * scale - tip.offsetHeight - 14)}px`;
    };
    const hide = () => {
      tip.hidden = true;
      cross.setAttribute('visibility', 'hidden');
      dot?.setAttribute('visibility', 'hidden');
    };
    svg.addEventListener('pointermove', show);
    svg.addEventListener('pointerdown', show);
    svg.addEventListener('pointerleave', hide);
  }
}
