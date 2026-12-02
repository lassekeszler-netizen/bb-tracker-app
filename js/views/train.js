// Reiter TRAINING: Split, Woche-vs-Woche-Vergleich und Verlauf.
import { S, activeSession, completedSessions, previousSession, save, sessionVolume, sessionsBetween, startSession } from '../store.js';
import { confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { delta, label, pageHead, rateBadge } from '../components.js';
import { addDays, agoLabel, dayLabel, esc, fmt, isoWeek, parseKey, todayKey, uid, WEEKDAYS, weekStart } from '../util.js';
import { go } from '../nav.js';
import { rateClass } from '../progress.js';

export const liveBanner = (s) => `<a class="live-banner" href="#/session">
    <span class="pulse"></span>
    <div><small>LÄUFT GERADE</small><b>${esc(s.workoutName)}</b></div>
    <span class="clock" data-clock="${s.startedAt}"></span>${icon('right')}
  </a>`;

function weekStrip(ws, sessions) {
  const t = todayKey();
  return `<div class="week-strip">${Array.from({ length: 7 }, (_, i) => {
    const k = addDays(ws, i);
    const day = sessions.filter((s) => s.date === k);
    return `<div class="wd ${k === t ? 'today' : ''} ${day.length ? 'has' : ''}">
      <small>${WEEKDAYS[parseKey(k).getDay()]}</small>
      <span class="wd-dot">${day.map((s) => `<i class="c-${s.color}" title="${esc(s.workoutName)}"></i>`).join('')}</span>
    </div>`;
  }).join('')}</div>`;
}

function vsRow(w, thisWeek) {
  const cur = thisWeek.find((s) => s.workoutId === w.id);
  if (!cur) {
    const last = completedSessions().find((s) => s.workoutId === w.id);
    return `<div class="vs-row open c-${w.color}">
      <span class="vs-bar"></span>
      <div class="vs-name"><b>${esc(w.name)}</b><small>${last ? `diese Woche offen · zuletzt ${agoLabel(last.date)}` : 'noch nie trainiert'}</small></div>
      <button class="btn xs blue" data-action="start" data-id="${w.id}">${icon('play')} START</button>
    </div>`;
  }
  const prev = previousSession(cur);
  return `<button class="vs-row c-${w.color}" data-action="compare" data-id="${cur.id}">
    <span class="vs-bar"></span>
    <div class="vs-name"><b>${esc(w.name)}</b><small>${dayLabel(cur.date)}${prev ? ` vs. ${dayLabel(prev.date)}` : ' · erste Einheit'}</small></div>
    <div class="vs-stats">${prev ? delta(sessionVolume(cur), sessionVolume(prev), { good: 'up' }) : ''}${rateBadge(cur.rate)}</div>
  </button>`;
}

export const train = {
  render() {
    const t = todayKey();
    const ws = weekStart(t);
    const thisWeek = sessionsBetween(ws, addDays(ws, 6));
    const act = activeSession();
    const done = completedSessions();

    const split = S.workouts.map((w) => {
      const last = done.find((s) => s.workoutId === w.id);
      const sets = w.exercises.reduce((n, e) => n + e.sets, 0);
      return `<article class="wo-card c-${w.color} ${w.active ? '' : 'inactive'}">
        <span class="tape"></span>
        <h3 class="tag tag-sm">${esc(w.name)}</h3>
        <p>${w.exercises.length} Übungen · ${sets} Sätze</p>
        <p class="wo-last">${last ? `zuletzt ${agoLabel(last.date)} ${rateBadge(last.rate)}` : 'noch nie trainiert'}</p>
        <div class="wo-actions">
          <button class="btn sm primary" data-action="start" data-id="${w.id}">${icon('play')} START</button>
          <button class="icon-btn sm" data-action="edit" data-id="${w.id}" aria-label="Bearbeiten">${icon('edit')}</button>
        </div>
      </article>`;
    }).join('');

    const history = done.slice(0, 20).map((s) => `<button class="hist-row" data-action="compare" data-id="${s.id}">
        <span class="hist-dot r-${rateClass(s.rate)}"></span>
        <div><b>${esc(s.workoutName)}</b><small>${dayLabel(s.date)} · ${fmt(sessionVolume(s))} kg Volumen</small></div>
        ${rateBadge(s.rate)}
      </button>`).join('');

    return `${pageHead({ title: 'TRAINING', color: 'var(--blue)', seed: 5, sub: `KW ${isoWeek(t)} · <b>${thisWeek.length}/${S.goals.trainingsPerWeek}</b> Trainings diese Woche` })}
      ${act ? liveBanner(act) : ''}
      ${weekStrip(ws, thisWeek)}
      ${label('WOCHE VS. WOCHE')}
      <section class="card vs-card">
        <p class="fine">Jedes Training wird mit derselben Einheit der Vorwoche verglichen – Übung für Übung nach Volumen (kg × Wdh).</p>
        ${S.workouts.filter((w) => w.active).map((w) => vsRow(w, thisWeek)).join('') || '<p class="fine">Kein aktives Workout.</p>'}
      </section>
      ${label('DEIN SPLIT')}
      <div class="wo-grid">${split}</div>
      <button class="btn ghost wide dashed" data-action="newWorkout">${icon('plus')} NEUES WORKOUT</button>
      ${label('VERLAUF')}
      ${history ? `<section class="card hist">${history}</section>` : '<div class="card empty-card"><p>Noch keine Trainings – starte dein erstes Workout!</p></div>'}
      <div class="legend"><span><i class="r-green"></i>≥ 50% Progress</span><span><i class="r-yellow"></i>0–50%</span><span><i class="r-red"></i>Rückschritt</span></div>`;
  },

  actions: {
    async start(el) {
      const act = activeSession();
      if (act) {
        if (act.workoutId === el.dataset.id) { go('session'); return false; }
        const ok = await confirmDialog(`„${act.workoutName}“ läuft noch. Verwerfen und neues Training starten?`, { ok: 'Neu starten', danger: true });
        if (!ok) return false;
        S.sessions = S.sessions.filter((s) => s.id !== act.id);
      }
      startSession(el.dataset.id);
      go('session');
      return false;
    },
    edit: (el) => { go(`workout/${el.dataset.id}`); return false; },
    compare: (el) => { go(`compare/${el.dataset.id}`); return false; },
    newWorkout() {
      const used = new Set(S.workouts.map((w) => w.color));
      const color = ['violet', 'lime', 'yellow', 'blue', 'orange', 'pink', 'cyan'].find((c) => !used.has(c)) || 'violet';
      const w = { id: uid(), name: 'Neues Workout', color, active: true, exercises: [] };
      S.workouts.push(w);
      save();
      go(`workout/${w.id}`);
      return false;
    },
  },
};
