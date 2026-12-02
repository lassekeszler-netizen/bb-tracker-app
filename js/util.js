// Kleine Helfer: Datum (lokale Tages-Keys "YYYY-MM-DD"), Zahlen, Escaping.

export const pad = (n) => String(n).padStart(2, '0');

export const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayKey = () => dateKey();

export function parseKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(k, n) {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);

/** Montag der Woche, in der `k` liegt. */
export function weekStart(k) {
  const d = parseKey(k);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dateKey(d);
}

export function isoWeek(k) {
  const d = parseKey(k);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const jan4 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
}

export const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

export function shortDate(k) {
  const d = parseKey(k);
  return `${d.getDate()}. ${MONTHS[d.getMonth()]}`;
}

export function dayLabel(k) {
  const t = todayKey();
  if (k === t) return 'Heute';
  if (k === addDays(t, -1)) return 'Gestern';
  if (k === addDays(t, 1)) return 'Morgen';
  return `${WEEKDAYS[parseKey(k).getDay()]}, ${shortDate(k)}`;
}

export function agoLabel(k) {
  const n = daysBetween(k, todayKey());
  if (n <= 0) return 'heute';
  if (n === 1) return 'gestern';
  if (n < 7) return `vor ${n} Tagen`;
  if (n < 14) return 'vor 1 Woche';
  return `vor ${Math.floor(n / 7)} Wochen`;
}

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Liest Eingaben wie "62,5" oder "62.5"; leer/ungültig → null. */
export function num(v) {
  if (v === '' || v == null) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

const fmts = {};
export function fmt(n, digits = 0) {
  if (n == null || !Number.isFinite(n)) return '–';
  fmts[digits] ??= new Intl.NumberFormat('de-DE', { maximumFractionDigits: digits });
  return fmts[digits].format(n);
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function fmtDuration(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function debounce(fn, ms) {
  let t = null;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => { t = null; fn(...a); }, ms); };
  /** Führt einen noch ausstehenden Aufruf sofort aus. */
  d.flush = () => { if (t) { clearTimeout(t); t = null; fn(); } };
  return d;
}

export const avg = (arr) => {
  const v = arr.filter((x) => x != null && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
