// Schrittzähler: abends die Schritte des Tages eintragen (Wert aus der Health-App).
import { S, dayData, editDay, save } from '../store.js';
import { closeSheet, drawSheet, openSheet, toast } from '../ui.js';
import { icon } from '../icons.js';
import { addDays, dayLabel, esc, fmt, parseKey, todayKey, WEEKDAYS } from '../util.js';
import { rerender } from '../nav.js';

const goal = () => S.goals.steps || 10000;
/** "8.240" oder "8240" → 8240; leer → null. */
const parseSteps = (v) => {
  const d = String(v).replace(/\D/g, '');
  return d ? Math.min(100000, parseInt(d, 10)) : null;
};
const short = (v) => (v >= 1000 ? `${fmt(v / 1000, 1)}k` : fmt(v));

const bar = (v) => `<div class="mbar-track steps-track"><div class="mbar-fill" style="width:${v ? Math.min(100, (v / goal()) * 100) : 0}%"></div></div>`;

/** Schritte eines Tages – Karte auf HEUTE. */
export function stepsCard(k) {
  const v = dayData(k).steps;
  const left = goal() - (v || 0);
  const evening = k === todayKey() && v == null && new Date().getHours() >= 17;
  const sub = v == null
    ? (evening ? 'Abend-Check: Wie viele Schritte heute?' : 'Am Abend eintragen')
    : left > 0 ? `noch ${fmt(left)} bis zum Ziel` : 'Ziel geschafft – stark!';
  return `<section class="card steps-card ${evening ? 'due' : ''}">
    <div class="steps-ic">${icon('steps')}</div>
    <div class="steps-main">
      <div class="kicker">SCHRITTE · ${esc(dayLabel(k).toUpperCase())}</div>
      <div class="steps-num">${v == null ? '–' : fmt(v)}<small> / ${fmt(goal())}</small></div>
      ${bar(v)}
      <div class="steps-foot">
        <span class="water-sub ${v != null && left <= 0 ? 'done' : ''}">${sub}</span>
        <button class="btn xs ${v == null ? 'primary' : 'ghost'}" data-action="steps" data-day="${k}">${v == null ? 'EINTRAGEN' : 'ÄNDERN'}</button>
      </div>
    </div>
  </section>`;
}

/** Wochenleiste im Check-in-Tab: Schritte pro Tag, antippen zum Nachtragen. */
export function stepsStrip(ws) {
  const t = todayKey();
  return `<div class="week-strip steps-strip">${Array.from({ length: 7 }, (_, i) => {
    const k = addDays(ws, i);
    const v = dayData(k).steps;
    return `<button class="wd ${k === t ? 'today' : ''} ${v != null ? 'has' : ''} ${v >= goal() ? 'goal' : ''}" data-action="steps" data-day="${k}" ${k > t ? 'disabled' : ''}>
      <small>${WEEKDAYS[parseKey(k).getDay()]}</small>
      <span class="steps-val">${v == null ? '+' : short(v)}</span>
    </button>`;
  }).join('')}</div>`;
}

export const stepsActions = {
  steps(el) {
    openSteps(el.dataset.day);
    return false;
  },
};

export function openSteps(k = todayKey(), { auto = false } = {}) {
  let draft = dayData(k).steps ?? null;
  const today = k === todayKey();
  const goalLine = () => `${bar(draft)}<p class="fine center">${draft ? `${Math.round((draft / goal()) * 100)} % von ${fmt(goal())} Schritten` : `Ziel: ${fmt(goal())} Schritte`}</p>`;

  openSheet({
    render: () => `<div class="sheet-head">
        <div><div class="kicker">${icon('steps')} ${today ? 'ABEND-CHECK' : 'NACHTRAGEN'} · ${esc(dayLabel(k))}</div><h3 class="sheet-title">SCHRITTE</h3></div>
        <button class="icon-btn" data-action="close" aria-label="Schließen">${icon('x')}</button>
      </div>
      <p class="q">Wie viele Schritte hast du ${today ? 'heute' : 'an dem Tag'} gemacht?</p>
      <div class="big-input">
        <button class="icon-btn lg" data-action="step" data-v="-1000" aria-label="1.000 weniger">${icon('minus')}</button>
        <input class="num huge steps-in" type="text" inputmode="numeric" autocomplete="off" value="${draft ?? ''}" placeholder="0" data-input="steps">
        <button class="icon-btn lg" data-action="step" data-v="1000" aria-label="1.000 mehr">${icon('plus')}</button>
      </div>
      <div id="steps-goal">${goalLine()}</div>
      <p class="fine">Die Zahl findest du in der Health-App deines Handys.</p>
      <button class="btn primary big wide" data-action="save">${icon('check')} SPEICHERN</button>
      ${auto ? '<button class="btn ghost wide" data-action="later">Später</button>' : ''}`,
    actions: {
      close: () => closeSheet(),
      later() {
        S.ui.stepsSkipped = todayKey();
        save();
        closeSheet();
      },
      step(el) {
        draft = Math.max(0, (draft || 0) + +el.dataset.v);
        drawSheet();
      },
      save() {
        const d = editDay(k);
        if (draft == null) delete d.steps;
        else d.steps = draft;
        save();
        closeSheet();
        toast(draft == null ? 'Schritte entfernt' : `${fmt(draft)} Schritte gespeichert`, 'ok');
      },
    },
    inputs: {
      steps(el) {
        draft = parseSteps(el.value);
        document.getElementById('steps-goal').innerHTML = goalLine();
      },
    },
    onClose: () => rerender(),
  });
}
