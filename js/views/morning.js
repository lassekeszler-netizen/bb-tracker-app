// Morning Check: ploppt morgens auf – Gewicht, Schlaf + Qualität, Muskelkater, Feeling, Stress.
import { METRICS, S, dayData, editDay, lastWeight, save } from '../store.js';
import { closeSheet, drawSheet, openSheet, scale10, toast } from '../ui.js';
import { drips, icon } from '../icons.js';
import { numInput } from '../components.js';
import { clamp, dayLabel, esc, fmt, num, todayKey } from '../util.js';
import { rerender } from '../nav.js';

const STEPS = ['weight', 'sleep', 'soreness', 'feeling', 'stress', 'done'];
const metric = (key) => METRICS.find((m) => m.key === key);
const r1 = (v) => Math.round(v * 10) / 10;

export function openMorning(k = todayKey(), { auto = false } = {}) {
  const draft = { ...dayData(k) };
  let step = 0;
  let advance = null;

  const persist = () => {
    const d = editDay(k);
    Object.assign(d, draft);
    d.at ??= Date.now();
    save();
  };
  const goStep = (n) => {
    clearTimeout(advance);
    step = clamp(n, 0, STEPS.length - 1);
    drawSheet();
  };

  function body() {
    const s = STEPS[step];
    if (s === 'weight') {
      const last = lastWeight(k);
      return `<h2 class="tag tag-lg">GEWICHT</h2>${drips('var(--blue)', 21)}
        <p class="q">Direkt nach dem Aufstehen, nüchtern.</p>
        <div class="big-input">
          <button class="icon-btn lg" data-action="wStep" data-step="-0.1" aria-label="weniger">${icon('minus')}</button>
          <div class="input-unit">${numInput({ value: draft.weight != null ? String(draft.weight).replace('.', ',') : '', name: 'weight', cls: 'huge', placeholder: last != null ? fmt(last, 1) : '80,0' })}<em>kg</em></div>
          <button class="icon-btn lg" data-action="wStep" data-step="0.1" aria-label="mehr">${icon('plus')}</button>
        </div>
        ${last != null ? `<p class="fine center">Zuletzt: ${fmt(last, 1)} kg</p>` : ''}`;
    }
    if (s === 'sleep') {
      return `<h2 class="tag tag-lg">SCHLAF</h2>${drips('var(--violet)', 22)}
        <p class="q">Wie viele Stunden hast du geschlafen?</p>
        <div class="big-input">
          <button class="icon-btn lg" data-action="hStep" data-step="-0.5" aria-label="weniger">${icon('minus')}</button>
          <div class="huge-val">${draft.sleepH != null ? fmt(draft.sleepH, 1) : '–'}<em>h</em></div>
          <button class="icon-btn lg" data-action="hStep" data-step="0.5" aria-label="mehr">${icon('plus')}</button>
        </div>
        <p class="q">Schlafqualität</p>
        ${scale10({ name: 'sleepQ', value: draft.sleepQ, ...metric('sleepQ') })}`;
    }
    if (s === 'done') {
      const chip = (lbl, v, unit = '') => `<div class="sum-chip"><small>${lbl}</small><b>${v == null ? '–' : `${fmt(v, 1)}${unit}`}</b></div>`;
      return `<h2 class="tag tag-xl">STARK!</h2>${drips('var(--lime)', 23)}
        <p class="q">Morning Check für ${esc(dayLabel(k))} gespeichert.</p>
        <div class="sum-chips">
          ${chip('Gewicht', draft.weight, ' kg')}${chip('Schlaf', draft.sleepH, ' h')}${chip('Schlaf-Q', draft.sleepQ)}
          ${chip('Kater', draft.soreness)}${chip('Feeling', draft.feeling)}${chip('Stress', draft.stress)}
        </div>`;
    }
    const m = metric(s);
    return `<h2 class="tag tag-lg">${esc(m.label.toUpperCase())}</h2>${drips(m.good === 'up' ? 'var(--cyan)' : 'var(--pink)', 24 + step)}
      <p class="q">Wie ist dein ${esc(m.label)} heute? (1–10)</p>
      ${scale10({ name: m.key, value: draft[m.key], ...m })}`;
  }

  openSheet({
    full: true,
    render() {
      const last = step === STEPS.length - 1;
      return `<div class="morning">
        <div class="morning-top">
          <span class="kicker">${icon('bell')} MORNING CHECK · ${esc(dayLabel(k))}</span>
          <button class="link-btn" data-action="later">${auto && step === 0 ? 'Später' : 'Schließen'}</button>
        </div>
        <div class="step-dots">${STEPS.slice(0, -1).map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'on' : ''}"></i>`).join('')}</div>
        <div class="morning-body">${body()}</div>
        <div class="morning-foot">
          ${last
            ? `<button class="btn primary big grow" data-action="finish">${icon('check')} FERTIG</button>`
            : `${step > 0 ? `<button class="btn ghost" data-action="back">${icon('left')}</button>` : ''}
               <button class="btn ghost" data-action="skip">Überspringen</button>
               <button class="btn primary big grow" data-action="next">WEITER ${icon('right')}</button>`}
        </div>
      </div>`;
    },
    actions: {
      next() {
        if (STEPS[step] === 'weight' && draft.weight != null && (draft.weight < 25 || draft.weight > 350)) {
          toast('Das Gewicht sieht komisch aus – bitte prüfen');
          return;
        }
        persist();
        goStep(step + 1);
      },
      back() { goStep(step - 1); },
      skip() { goStep(step + 1); },
      later() {
        if (auto) { S.ui.morningSkipped = todayKey(); save(); }
        closeSheet();
      },
      finish() { persist(); closeSheet(); },
      wStep(el) {
        const base = draft.weight ?? lastWeight(k) ?? 80;
        draft.weight = r1(base + +el.dataset.step);
        drawSheet();
      },
      hStep(el) {
        draft.sleepH = clamp((draft.sleepH ?? 7) + +el.dataset.step, 0, 14);
        drawSheet();
      },
      setScale(el) {
        draft[el.dataset.name] = +el.dataset.v;
        drawSheet();
        // Bei reinen 1–10-Fragen automatisch weiter.
        if (step >= 2) advance = setTimeout(() => { persist(); goStep(step + 1); }, 320);
      },
    },
    inputs: {
      weight(el) { draft.weight = num(el.value); },
    },
    onClose: () => { clearTimeout(advance); rerender(); },
  });
}
