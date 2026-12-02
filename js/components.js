// Wiederkehrende UI-Bausteine als HTML-Strings.
import { drips, icon } from './icons.js';
import { rateClass } from './progress.js';
import { esc, fmt } from './util.js';

export function pageHead({ title, sub = '', color = 'var(--pink)', seed = 1, back = '', right = '' }) {
  return `<header class="page-head">
    <div class="page-head-row">
      ${back ? `<a class="icon-btn" href="#/${back}" aria-label="Zurück">${icon('left')}</a>` : ''}
      <div class="page-head-title">
        <h1 class="tag">${esc(title)}</h1>
        ${drips(color, seed)}
      </div>
      ${right}
    </div>
    ${sub ? `<p class="page-sub">${sub}</p>` : ''}
  </header>`;
}

export const label = (text, extra = '') => `<h2 class="label"><span>${esc(text)}</span>${extra}</h2>`;

const RATE_ICON = { green: 'up', yellow: 'minus', red: 'down', none: 'star' };

export function rateBadge(rate, big = false) {
  const cls = rateClass(rate);
  const text = rate == null ? 'BASIS' : `${rate > 0 ? '+' : ''}${fmt(rate)}%`;
  return `<span class="rate r-${cls} ${big ? 'big' : ''}">${icon(RATE_ICON[cls])}${text}</span>`;
}

/**
 * Veränderung zur Vorwoche. good: 'up' | 'down' | 'neutral' bestimmt die Farbe.
 * mode 'pct' zeigt Prozent, 'abs' den absoluten Unterschied.
 */
export function delta(cur, prev, { good = 'neutral', mode = 'pct', digits = 1, unit = '' } = {}) {
  if (cur == null || prev == null) return '<span class="delta d-none">– zur Vorwoche</span>';
  const diff = cur - prev;
  const val = mode === 'pct' ? (prev ? (diff / prev) * 100 : 0) : diff;
  const flat = Math.abs(val) < (mode === 'pct' ? 0.5 : 10 ** -digits / 2);
  const dir = flat ? 'flat' : val > 0 ? 'up' : 'down';
  const tone = flat || good === 'neutral' ? 'flat' : dir === good ? 'good' : 'bad';
  const sign = val > 0 ? '+' : val < 0 ? '−' : '±';
  const txt = `${sign}${fmt(Math.abs(val), mode === 'pct' ? 1 : digits)}${mode === 'pct' ? '%' : unit}`;
  return `<span class="delta d-${tone}">${icon(dir === 'flat' ? 'minus' : dir)}${txt}</span>`;
}

export function macroBars(t, goals) {
  const row = (name, cls, v, g) => {
    const pct = g ? Math.min(100, (v / g) * 100) : 0;
    return `<div class="mbar ${cls}">
      <div class="mbar-top"><span>${name}</span><b>${fmt(v)}<small> / ${fmt(g)} g</small></b></div>
      <div class="mbar-track"><div class="mbar-fill" style="width:${pct}%"></div></div>
    </div>`;
  };
  return `<div class="mbars">
    ${row('Protein', 'm-p', t.p, goals.protein)}
    ${row('Carbs', 'm-c', t.c, goals.carbs)}
    ${row('Fett', 'm-f', t.f, goals.fat)}
  </div>`;
}

export const macroLine = (i) =>
  `<span class="macro-line"><b>${fmt(i.kcal)} kcal</b> · P ${fmt(i.p)} · C ${fmt(i.c)} · F ${fmt(i.f)}</span>`;

export function numInput({ value, name, action = '', placeholder = '', cls = '', attrs = '' }) {
  return `<input class="num ${cls}" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done"
    value="${value ?? ''}" placeholder="${esc(placeholder)}" data-input="${name}" ${action} ${attrs}>`;
}

export function stepper({ value, action, name, step = 1, display }) {
  return `<div class="stepper">
    <button class="icon-btn sm" data-action="${action}" data-name="${name}" data-step="${-step}" aria-label="weniger">${icon('minus')}</button>
    <span class="stepper-val">${display ?? fmt(value, 1)}</span>
    <button class="icon-btn sm" data-action="${action}" data-name="${name}" data-step="${step}" aria-label="mehr">${icon('plus')}</button>
  </div>`;
}
