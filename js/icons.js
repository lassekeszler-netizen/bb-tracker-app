// Strich-Icons im Marker-Look (24×24) und grafische Graffiti-Elemente.

const P = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h4.5v-6h4v6h4.5V10"/>',
  train: '<path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11"/>',
  food: '<path d="M7 3v18M4.5 3v5.5a2.5 2.5 0 0 0 5 0V3"/><path d="M17.5 21V3c-2.2 1.2-3.5 3.7-3.5 7v4h3.5"/>',
  checkin: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 2.5v3M15 2.5v3M8 13l2.8 2.8L16 10.5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3 5.5 5.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
  flame: '<path d="M12 21c4 0 7-2.8 7-6.8 0-3.6-2.4-5.6-4-8.2-.6 2.2-1.6 3.4-3 4C12.6 7 11 4.6 8.6 3c.3 3.4-3.6 6-3.6 11.2C5 18.2 8 21 12 21z"/>',
  scale: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 10a4 4 0 0 1 8 0"/><path d="m12 10 1.6-2.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.8 4.8M16 6h3.5c0 3-1.5 4.5-3.8 4.8M12 13v4M8 20h8M9.5 17h5"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>',
  upload: '<path d="M12 16V5M7 9.5l5-5 5 5M4.5 20h15"/>',
  chart: '<path d="M4 4v16h16"/><path d="m7.5 14 3.5-4 3 2.5 5-6"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"/><path d="M3.5 4v4.5H8M12 8v4l3 2"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  barcode: '<path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M17 6v12M20 6v12"/>',
  camera: '<path d="M4 8h3l1.8-2.5h6.4L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.5"/>',
  macro: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 6"/><path d="M12 12H3.5"/>',
  sparkle: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
  key: '<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 8.3-8.3M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4M7 11H5.5v9.5h13V11H17"/>',
  steps: '<path d="M8.5 3c2 0 3 2.2 3 4.8S10.4 12 8.5 12 5.5 10.3 5.5 7.8 6.5 3 8.5 3zM6 14.5h5V17a2.5 2.5 0 0 1-5 0zM15.5 7c2 0 3 2.2 3 4.8S17.4 16 15.5 16s-3-1.7-3-4.2S13.5 7 15.5 7zM13 18.5h5v.5a2.5 2.5 0 0 1-5 0z"/>',
  drop: '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>',
  note: '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M8.5 9h7M8.5 12.5h4"/>',
};

export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

/** Farbspritzer-Tropfen unter Überschriften. */
export function drips(color = 'var(--pink)', seed = 1) {
  const W = 260;
  const r = rnd(seed);
  const list = Array.from({ length: 6 }, (_, i) => [18 + i * 42 + r() * 20, 6 + r() * 20, 5 + r() * 4]);
  let d = `M2 4 Q${W / 3} 0 ${W / 2} 3 T${W - 2} 2 L${W - 2} 9`;
  for (const [x, len, w] of list.sort((a, b) => b[0] - a[0])) {
    d += ` L${(x + w / 2).toFixed(1)} 9 V${(9 + len).toFixed(1)} a${w / 2} ${w / 2} 0 0 1 ${-w} 0 V9`;
  }
  d += ' L2 9Z';
  return `<svg class="drips" viewBox="0 0 ${W} 40" aria-hidden="true"><path fill="${color}" d="${d}"/></svg>`;
}

/** Organischer Farbklecks (für Hintergründe von Zahlen/Icons). */
export function blob(seed = 1, color = 'var(--blue)', cls = 'blob') {
  const r = rnd(seed);
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const rad = 38 + r() * 12;
    return [50 + Math.cos(a) * rad, 50 + Math.sin(a) * rad];
  });
  let d = '';
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    const mid = [(x1 + x2) / 2, (y1 + y2) / 2];
    d += i === 0 ? `M${mid[0].toFixed(1)} ${mid[1].toFixed(1)}` : '';
    const [nx, ny] = pts[(i + 1) % n];
    const nm = [(nx + pts[(i + 2) % n][0]) / 2, (ny + pts[(i + 2) % n][1]) / 2];
    d += ` Q${nx.toFixed(1)} ${ny.toFixed(1)} ${nm[0].toFixed(1)} ${nm[1].toFixed(1)}`;
  }
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><path fill="${color}" d="${d}Z"/></svg>`;
}

function rnd(seed) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
