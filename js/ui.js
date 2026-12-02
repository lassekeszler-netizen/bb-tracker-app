// Overlays: Bottom-Sheet, Bestätigungsdialog, Toast, Splash.
import { blob, icon } from './icons.js';
import { esc } from './util.js';

const $ = (s) => document.querySelector(s);

// ---------- Bottom-Sheet ----------
// cfg: { render(): html, actions: {name(el, ev)}, inputs: {name(el, ev)}, after(body), onClose(), full }
let sheet = null;

export const currentSheet = () => sheet;

export function openSheet(cfg) {
  sheet = cfg;
  const el = $('#sheet');
  el.classList.toggle('full', !!cfg.full);
  el.hidden = false;
  document.body.classList.add('no-scroll');
  drawSheet();
  requestAnimationFrame(() => el.classList.add('open'));
}

export function drawSheet() {
  if (!sheet) return;
  const body = $('#sheet-body');
  body.innerHTML = sheet.render();
  sheet.after?.(body);
}

export function closeSheet() {
  if (!sheet) return;
  const cfg = sheet;
  sheet = null;
  const el = $('#sheet');
  el.classList.remove('open');
  document.body.classList.remove('no-scroll');
  setTimeout(() => { if (!sheet) { el.hidden = true; $('#sheet-body').innerHTML = ''; } }, 220);
  cfg.onClose?.();
}

// ---------- Bestätigung ----------
let dialogResolve = null;

export function confirmDialog(text, { ok = 'OK', danger = false, cancel = 'Abbrechen' } = {}) {
  const el = $('#dialog');
  el.innerHTML = `<div class="dialog-card">
      <p>${esc(text)}</p>
      <div class="row gap">
        <button class="btn ghost" data-dialog="0">${esc(cancel)}</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-dialog="1">${esc(ok)}</button>
      </div>
    </div>`;
  el.hidden = false;
  return new Promise((res) => { dialogResolve = res; });
}

export function initDialog() {
  $('#dialog').addEventListener('click', (e) => {
    const b = e.target.closest('[data-dialog]');
    if (!b && e.target.id !== 'dialog') return;
    $('#dialog').hidden = true;
    dialogResolve?.(b?.dataset.dialog === '1');
    dialogResolve = null;
  });
}

// ---------- Toast ----------
let toastTimer;
export function toast(msg, kind = '') {
  const el = $('#toast');
  el.className = `toast show ${kind}`;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
}

// ---------- Splash nach dem Training ----------
const SPLAT_COLORS = ['var(--blue)', 'var(--orange)', 'var(--pink)', 'var(--cyan)', 'var(--yellow)', 'var(--lime)'];

export function splash({ kicker, title, big, sub, tone = 'blue' }) {
  const el = $('#splash');
  const splats = Array.from({ length: 14 }, (_, i) => {
    const s = 40 + ((i * 37) % 70);
    return `<div class="splat" style="left:${(i * 53) % 92}%;top:${(i * 31) % 88}%;width:${s}px;height:${s}px;animation-delay:${i * 40}ms">${blob(i + 3, SPLAT_COLORS[i % SPLAT_COLORS.length], '')}</div>`;
  }).join('');
  el.innerHTML = `${splats}
    <div class="splash-card tone-${tone}">
      <div class="kicker">${esc(kicker)}</div>
      <div class="tag tag-xl">${esc(title)}</div>
      ${big ? `<div class="splash-big">${esc(big)}</div>` : ''}
      ${sub ? `<p>${esc(sub)}</p>` : ''}
      <button class="btn primary big">WEITER ${icon('right')}</button>
    </div>`;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('open'));
  const close = () => {
    el.classList.remove('open');
    setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 250);
  };
  el.onclick = (e) => { if (e.target.closest('button') || e.target === el) close(); };
}

// ---------- Kleine Bausteine ----------

/** 1–10-Skala als Button-Raster. */
export function scale10({ name, value, action = 'setScale', low = '', high = '', good = 'up' }) {
  const btns = Array.from({ length: 10 }, (_, i) => {
    const v = i + 1;
    return `<button class="scale-btn s${good === 'up' ? v : 11 - v} ${value === v ? 'on' : ''}" data-action="${action}" data-name="${name}" data-v="${v}">${v}</button>`;
  }).join('');
  return `<div class="scale10">${btns}</div><div class="scale-ends"><span>1 = ${esc(low)}</span><span>10 = ${esc(high)}</span></div>`;
}

export function ring({ value, goal, color, size = 120, stroke = 12, label = '', inner = '' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = goal ? Math.min(value / goal, 1) : 0;
  const over = goal && value > goal * 1.05;
  return `<div class="ring" style="--size:${size}px">
    <svg viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-track" stroke-width="${stroke}"/>
      ${pct > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-val ${over ? 'over' : ''}" stroke="${color}" stroke-width="${stroke}"
        stroke-dasharray="${(pct * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}
    </svg>
    <div class="ring-inner">${inner}${label ? `<small>${esc(label)}</small>` : ''}</div>
  </div>`;
}
