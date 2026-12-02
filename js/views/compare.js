// Training mit Training vergleichen: diese Einheit vs. die letzte desselben Workouts.
import { S, previousSession, save, session, sessionSetCount, sessionVolume } from '../store.js';
import { confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { delta, pageHead, rateBadge } from '../components.js';
import { dayLabel, esc, fmt, fmtDuration } from '../util.js';
import { go } from '../nav.js';
import { exerciseOutcome, loggedSets } from '../progress.js';
import { outcomeBadge } from './session.js';

const setList = (sets) => {
  const l = loggedSets(sets);
  return l.length ? l.map((x) => `<span>${fmt(x.w ?? 0, 2)}×${x.r}</span>`).join('') : '<span class="muted">–</span>';
};

const minutes = (s) => (s.completedAt ? (s.completedAt - s.startedAt) / 1000 : null);

export const compareView = {
  render([id]) {
    const s = session(id);
    if (!s) return '<p class="fine center">Training nicht gefunden.</p>';
    const prev = previousSession(s);
    const outcomes = s.exercises.map((e) => exerciseOutcome(s.sets[e.id], prev?.sets?.[e.id]));
    const count = (r) => outcomes.filter((o) => o?.result === r).length;

    const rows = [
      ['Volumen', `${fmt(sessionVolume(s))} kg`, prev && `${fmt(sessionVolume(prev))} kg`, prev && delta(sessionVolume(s), sessionVolume(prev), { good: 'up' })],
      ['Sätze', sessionSetCount(s), prev && sessionSetCount(prev), prev && delta(sessionSetCount(s), sessionSetCount(prev), { good: 'up', mode: 'abs', digits: 0 })],
      ['Dauer', fmtDuration(minutes(s)), prev && fmtDuration(minutes(prev)), ''],
    ];

    const exercises = s.exercises.map((e, i) => `<article class="card cmp-ex">
        <header class="ex-head">
          <span class="ex-num">${i + 1}</span>
          <div class="ex-title"><h3>${esc(e.name)}</h3></div>
          ${outcomeBadge(outcomes[i], !!prev)}
        </header>
        <div class="cmp-cols">
          <div><small>${prev ? dayLabel(prev.date).toUpperCase() : 'LETZTES MAL'}</small><div class="sets">${prev ? setList(prev.sets[e.id]) : '<span class="muted">–</span>'}</div></div>
          <div class="now"><small>DIESES MAL</small><div class="sets">${setList(s.sets[e.id])}</div></div>
        </div>
      </article>`).join('');

    return `${pageHead({ title: s.workoutName, color: `var(--${s.color})`, seed: 9, back: 'train', sub: `${dayLabel(s.date)}${s.completed ? '' : ' · läuft noch'}` })}
      <section class="card cmp-hero">
        <div class="cmp-rate">${rateBadge(s.rate, true)}<small>Progress-Rate</small></div>
        <div class="cmp-counts">
          <span class="out up">${icon('up')}${count('up')} besser</span>
          <span class="out same">${icon('minus')}${count('same')} gleich</span>
          <span class="out down">${icon('down')}${count('down')} schlechter</span>
        </div>
        ${prev ? '' : '<p class="fine">Erste Einheit dieses Workouts – beim nächsten Mal wird verglichen.</p>'}
      </section>
      <section class="card">
        <table class="cmp-table">
          <thead><tr><th></th><th>${prev ? esc(dayLabel(prev.date)) : '–'}</th><th>Dieses Mal</th><th></th></tr></thead>
          <tbody>${rows.map(([l, a, b, d]) => `<tr><th>${l}</th><td>${b ?? '–'}</td><td><b>${a}</b></td><td>${d || ''}</td></tr>`).join('')}</tbody>
        </table>
      </section>
      ${exercises}
      <button class="btn danger ghost wide" data-action="remove">${icon('trash')} Training löschen</button>`;
  },

  actions: {
    async remove(el, [id]) {
      if (!(await confirmDialog('Dieses Training endgültig löschen?', { ok: 'Löschen', danger: true }))) return false;
      S.sessions = S.sessions.filter((s) => s.id !== id);
      if (S.activeSessionId === id) S.activeSessionId = null;
      save();
      go('train');
      return false;
    },
  },
};
