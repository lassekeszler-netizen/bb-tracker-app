// Laufendes Training: Sätze loggen, Live-Vergleich zur letzten Einheit, Pausen-Timer.
import { activeSession, discardSession, finishSession, previousSession, save, sessionSetCount, sessionVolume, workout } from '../store.js';
import { confirmDialog, splash, toast } from '../ui.js';
import { icon } from '../icons.js';
import { delta } from '../components.js';
import { dayLabel, esc, fmt, num } from '../util.js';
import { go } from '../nav.js';
import { outcome, rateClass } from '../progress.js';
import { startRest } from '../rest.js';

const repRange = (e) => (e.repLow ? `${e.repLow}–${e.repHigh}` : '?');
const de = (v) => (v == null ? '' : String(v).replace('.', ','));

export function outcomeBadge(o, hasPrev = true) {
  if (!o) return hasPrev ? '' : '<span class="out new">NEU</span>';
  if (o.result === 'up') return `<span class="out up">${icon('up')}+${fmt(o.diff)} kg</span>`;
  if (o.result === 'down') return `<span class="out down">${icon('down')}−${fmt(-o.diff)} kg</span>`;
  return `<span class="out same">${icon('minus')}gleich</span>`;
}

/**
 * Live-Vergleich während des Trainings: nur die schon geloggten Sätze gegen
 * dieselben Sätze vom letzten Mal – sonst stünde mitten in der Übung immer Minus.
 * Die endgültige Progress-Rate beim Finish vergleicht das komplette Volumen.
 */
function matched(sets = [], ps = []) {
  let cur = 0;
  let prev = 0;
  sets.forEach((x, i) => {
    if (!(x.r > 0)) return;
    cur += (x.w || 0) * x.r;
    if (ps[i]?.r > 0) prev += (ps[i].w || 0) * ps[i].r;
  });
  return { cur, prev };
}

function liveOutcome(sets, ps) {
  if (!ps || !sets.some((x) => x.r > 0)) return null;
  const { cur, prev } = matched(sets, ps);
  return { result: outcome(cur, prev), diff: cur - prev };
}

function summary(s, prev) {
  const vol = sessionVolume(s);
  const done = sessionSetCount(s);
  const total = Object.values(s.sets).reduce((t, a) => t + a.length, 0);
  const m = Object.entries(s.sets).reduce((t, [id, sets]) => {
    const r = matched(sets, prev?.sets?.[id]);
    return { cur: t.cur + r.cur, prev: t.prev + r.prev };
  }, { cur: 0, prev: 0 });
  return `<div class="sum-grid">
      <div><small>VOLUMEN</small><b>${fmt(vol)}<em> kg</em></b>${prev && m.prev > 0 ? delta(m.cur, m.prev, { good: 'up' }) : ''}</div>
      <div><small>SÄTZE</small><b>${done}<em>/${total}</em></b></div>
      <div><small>ZEIT</small><b data-clock="${s.startedAt}">0:00</b></div>
    </div>
    <div class="progress"><div style="width:${total ? (done / total) * 100 : 0}%"></div></div>`;
}

function exCard(s, e, prev, idx) {
  const sets = s.sets[e.id] || [];
  const ps = prev?.sets?.[e.id];
  const rows = sets.map((st, i) => {
    const p = ps?.[i];
    return `<div class="set-row ${st.done ? 'done' : ''}">
      <span class="set-no">${i + 1}</span>
      <span class="set-prev">${p?.r ? `${de(p.w ?? 0)}×${p.r}` : '–'}</span>
      <input class="num set-in" type="text" inputmode="decimal" autocomplete="off" data-input="setW" data-ex="${e.id}" data-i="${i}" value="${de(st.w)}" placeholder="${p?.w != null ? de(p.w) : 'kg'}">
      <input class="num set-in" type="text" inputmode="numeric" autocomplete="off" data-input="setR" data-ex="${e.id}" data-i="${i}" value="${st.r ?? ''}" placeholder="${p?.r ?? repRange(e)}">
      <button class="set-check" data-action="toggleSet" data-ex="${e.id}" data-i="${i}" aria-label="Satz abhaken">${icon('check')}</button>
    </div>`;
  }).join('');
  return `<article class="ex card c-${s.color}">
    <header class="ex-head">
      <span class="ex-num">${idx + 1}</span>
      <div class="ex-title"><h3>${esc(e.name)}</h3><p>${e.sets} × ${repRange(e)} Wdh</p></div>
      <span id="out-${e.id}">${outcomeBadge(liveOutcome(sets, ps), !!prev)}</span>
    </header>
    <label class="ex-note">
      ${icon('note')}
      <textarea class="autogrow" rows="1" data-input="exNote" data-ex="${e.id}" placeholder="Notiz zur Übung, z.B. Sitz Stufe 4 – bleibt fürs nächste Mal">${esc(e.note)}</textarea>
    </label>
    <div class="set-table">
      <div class="set-row head"><span>#</span><span>LETZTES</span><span>KG</span><span>WDH</span><span></span></div>
      ${rows}
    </div>
    <footer class="ex-foot">
      <button class="btn xs ghost" data-action="addSet" data-ex="${e.id}">${icon('plus')} Satz</button>
      ${sets.length > 1 ? `<button class="btn xs ghost" data-action="removeSet" data-ex="${e.id}">${icon('minus')} Satz</button>` : ''}
      <button class="btn xs ghost" data-action="restStart">${icon('timer')} Pause</button>
    </footer>
  </article>`;
}

function liveUpdate(s, exId) {
  const prev = previousSession(s);
  const out = document.getElementById(`out-${exId}`);
  if (out) out.innerHTML = outcomeBadge(liveOutcome(s.sets[exId], prev?.sets?.[exId]), !!prev);
  const sum = document.getElementById('sess-sum');
  if (sum) sum.innerHTML = summary(s, prev);
}

const VERDICT = {
  green: ['BEAST MODE!', 'Fettes Progress-Training. Weiter so!'],
  yellow: ['SOLIDE!', 'Stabil geblieben – nächste Woche geht mehr.'],
  red: ['KOPF HOCH!', 'Nicht jeder Tag ist Bestform. Schlaf & Essen checken.'],
  none: ['BASIS STEHT!', 'Erste Einheit – ab jetzt wird Woche für Woche verglichen.'],
};

export const sessionView = {
  render() {
    const s = activeSession();
    if (!s) return '<div class="card empty-card"><p>Gerade läuft kein Training.</p><a class="btn primary" href="#/train">ZUM TRAINING</a></div>';
    const prev = previousSession(s);
    return `<header class="session-head">
        <a class="icon-btn" href="#/train" aria-label="Zurück">${icon('left')}</a>
        <div class="session-title">
          <h1 class="tag">${esc(s.workoutName)}</h1>
          <p>${prev ? `Vergleich mit ${dayLabel(prev.date)}` : 'Erste Einheit – Basis wird gesetzt'}</p>
        </div>
      </header>
      <section class="card sess-sum" id="sess-sum">${summary(s, prev)}</section>
      ${s.exercises.map((e, i) => exCard(s, e, prev, i)).join('')}
      <div class="session-foot">
        <button class="btn ghost" data-action="discard">${icon('trash')} Verwerfen</button>
        <button class="btn primary big grow" data-action="finish">${icon('flame')} FINISH</button>
      </div>`;
  },

  inputs: {
    setW(el) {
      const s = activeSession();
      s.sets[el.dataset.ex][+el.dataset.i].w = num(el.value);
      save();
      liveUpdate(s, el.dataset.ex);
    },
    setR(el) {
      const s = activeSession();
      const r = num(el.value);
      s.sets[el.dataset.ex][+el.dataset.i].r = r == null ? null : Math.round(r);
      save();
      liveUpdate(s, el.dataset.ex);
    },
    // Notiz gilt für diese Einheit und landet im Workout – das nächste Training startet damit.
    exNote(el) {
      const s = activeSession();
      const { ex } = el.dataset;
      const note = el.value;
      const snap = s.exercises.find((e) => e.id === ex);
      if (snap) snap.note = note;
      const def = workout(s.workoutId)?.exercises.find((e) => e.id === ex);
      if (def) def.note = note;
      save();
      const box = el.closest('.ex-note');
      box.classList.add('saved');
      clearTimeout(box.savedTimer);
      box.savedTimer = setTimeout(() => box.classList.remove('saved'), 900);
    },
  },

  actions: {
    toggleSet(el) {
      const s = activeSession();
      const { ex } = el.dataset;
      const i = +el.dataset.i;
      const set = s.sets[ex][i];
      if (set.done) {
        set.done = false;
        save();
        return;
      }
      // Leere Felder übernehmen die Werte vom letzten Mal (bzw. vom Satz davor).
      const p = previousSession(s)?.sets?.[ex]?.[i];
      const before = s.sets[ex][i - 1];
      set.w ??= p?.w ?? before?.w ?? null;
      set.r ??= p?.r ?? before?.r ?? null;
      if (!(set.r > 0)) {
        toast('Trag die Wiederholungen ein');
        return false;
      }
      set.done = true;
      save();
      startRest();
    },
    addSet(el) {
      const s = activeSession();
      const sets = s.sets[el.dataset.ex];
      sets.push({ w: sets.at(-1)?.w ?? null, r: null, done: false });
      save();
    },
    removeSet(el) {
      const s = activeSession();
      s.sets[el.dataset.ex].pop();
      save();
    },
    async finish() {
      const s = activeSession();
      if (!sessionSetCount(s) && !(await confirmDialog('Noch keine Sätze geloggt. Trotzdem beenden?', { ok: 'Beenden' }))) return false;
      finishSession(s);
      const cls = rateClass(s.rate);
      splash({
        kicker: s.workoutName.toUpperCase(),
        title: VERDICT[cls][0],
        big: s.rate == null ? '' : `${s.rate > 0 ? '+' : ''}${fmt(s.rate)}%`,
        sub: VERDICT[cls][1],
        tone: cls,
      });
      go(`compare/${s.id}`);
      return false;
    },
    async discard() {
      const s = activeSession();
      if (!(await confirmDialog('Training verwerfen? Alle Sätze dieser Einheit gehen verloren.', { ok: 'Verwerfen', danger: true }))) return false;
      discardSession(s);
      go('train');
      return false;
    },
  },
};
