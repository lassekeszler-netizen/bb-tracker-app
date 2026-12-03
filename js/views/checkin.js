// Reiter CHECK-IN: Morning Checks der Woche, Start des Wochen-Check-ins
// (einmal pro Woche, Standard Sonntag) und gespeicherte Check-ins zum Nachschauen.
import { S, checkinFor, dayData, lastCheckinBefore, morningDone, save } from '../store.js';
import { confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { delta, label, pageHead } from '../components.js';
import { addDays, esc, fmt, isoWeek, parseKey, shortDate, todayKey, WEEKDAYS, weekStart } from '../util.js';
import { go } from '../nav.js';
import { openMorning } from './morning.js';
import { openExcelExport } from './export.js';
import { answers, answersCard, dueCheckinWeek, openWeeklyCheckin, reportSections, upcomingCheckin, weekRange } from './weekly.js';
import { stepsActions, stepsStrip } from './steps.js';

const LONG_DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

function morningStrip(ws) {
  const t = todayKey();
  return `<div class="week-strip morning-strip">${Array.from({ length: 7 }, (_, i) => {
    const k = addDays(ws, i);
    const d = dayData(k);
    return `<button class="wd ${k === t ? 'today' : ''} ${morningDone(k) ? 'has' : ''}" data-action="openDay" data-day="${k}" ${k > t ? 'disabled' : ''}>
      <small>${WEEKDAYS[parseKey(k).getDay()]}</small>
      <span class="wd-check">${morningDone(k) ? icon('check') : ''}</span>
      <em>${d.weight != null ? fmt(d.weight, 1) : ''}</em>
    </button>`;
  }).join('')}</div>`;
}

function checkinCard() {
  const due = dueCheckinWeek();
  if (due) {
    return `<section class="sticker checkin-due">
      <span class="kicker">${icon('checkin')} ${due === weekStart(todayKey()) ? 'HEUTE IST CHECK-IN-TAG' : `KW ${isoWeek(due)} NOCH OFFEN`}</span>
      <b class="tag">CHECK-IN</b>
      <span>Dein Wochen-Rückblick: alle Zahlen im Vergleich, dann deine 3 Fragen. Dauert ca. 3 Minuten.</span>
      <button class="btn dark big" data-action="start" data-week="${due}">${icon('play')} CHECK-IN STARTEN</button>
    </section>`;
  }
  const up = upcomingCheckin();
  const done = checkinFor(up.week);
  if (done) {
    return `<section class="card ci-done">
      <div class="card-title">${icon('check')} CHECK-IN KW ${isoWeek(up.week)} ERLEDIGT</div>
      <div class="row gap wrap">
        <button class="btn blue" data-action="openCheckin" data-id="${done.id}">${icon('list')} Ansehen</button>
        <button class="btn ghost" data-action="start" data-week="${up.week}">${icon('edit')} Nochmal machen</button>
      </div>
    </section>`;
  }
  const when = up.until === 0 ? 'heute' : up.until === 1 ? 'morgen' : `in ${up.until} Tagen`;
  return `<section class="card ci-next">
    <div class="kicker">${icon('checkin')} NÄCHSTER CHECK-IN</div>
    <div class="ci-next-day">${LONG_DAYS[parseKey(up.day).getDay()]}, ${shortDate(up.day)}</div>
    <p class="fine">${when} · Rückblick auf KW ${isoWeek(up.week)}</p>
    <button class="link-btn" data-action="start" data-week="${up.week}">${icon('play')} Jetzt schon starten</button>
  </section>`;
}

export const checkinView = {
  render() {
    const t = todayKey();
    const cws = weekStart(t);
    const week = Array.from({ length: 7 }, (_, i) => addDays(cws, i));
    const mornings = week.filter(morningDone).length;
    const stepDays = week.filter((k) => dayData(k).steps != null).length;
    const latest = lastCheckinBefore(addDays(cws, 7));
    const plan = latest && answers(latest).plan;
    const history = [...S.checkins].sort((a, b) => (a.week < b.week ? 1 : -1)).map((c) => `<button class="hist-row" data-action="openCheckin" data-id="${c.id}">
        <span class="hist-dot r-green"></span>
        <div><b>KW ${isoWeek(c.week)}</b><small>${weekRange(c.week)} · Ø ${fmt(c.stats.weight, 1)} kg · Feeling ${fmt(c.stats.feeling, 1)}</small></div>
        ${delta(c.stats.weight, c.stats.prev?.weight, { mode: 'abs', unit: ' kg' })}
      </button>`).join('');

    return `${pageHead({ title: 'CHECK-IN', color: 'var(--lime)', seed: 13, sub: `KW ${isoWeek(t)} · ${weekRange(cws)}` })}
      ${checkinCard()}
      ${plan ? `<section class="card last-plan"><small>${icon('bolt')} DEIN VORHABEN AUS KW ${isoWeek(latest.week)}</small><p>${esc(plan)}</p></section>` : ''}
      ${morningDone(t) ? '' : `<button class="sticker morning-cta" data-action="openDay" data-day="${t}">
          <span class="kicker">${icon('bell')} HEUTE NOCH OFFEN</span>
          <b class="tag tag-sm">MORNING CHECK</b>
          <span>Gewicht · Schlaf · Kater · Feeling · Stress – 30 Sekunden.</span>
        </button>`}
      ${label('MORNING CHECKS', `<small>${mornings}/7 diese Woche</small>`)}
      ${morningStrip(cws)}
      ${label('SCHRITTE', `<small>${stepDays}/7 eingetragen</small>`)}
      ${stepsStrip(cws)}
      <p class="fine">Tipp auf einen Tag, um ihn nachzutragen oder zu ändern.</p>
      ${label('VERLAUF')}
      ${history ? `<section class="card hist">${history}</section>` : '<div class="card empty-card"><p>Noch keine Check-ins. Am Check-in-Tag startest du hier deinen ersten Wochen-Rückblick.</p></div>'}
      <button class="btn blue wide" data-action="excel">${icon('table')} EXCEL · LETZTE 8 WOCHEN</button>`;
  },

  actions: {
    ...stepsActions,
    start: (el) => { openWeeklyCheckin(el.dataset.week); return false; },
    openDay: (el) => { openMorning(el.dataset.day); return false; },
    excel: () => { openExcelExport(weekStart(todayKey())); return false; },
    openCheckin: (el) => { go(`ci/${el.dataset.id}`); return false; },
  },
};

export const checkinDetail = {
  render([id]) {
    const c = S.checkins.find((x) => x.id === id);
    if (!c) return '<p class="fine center">Check-in nicht gefunden.</p>';
    return `${pageHead({ title: `KW ${isoWeek(c.week)}`, color: 'var(--lime)', seed: 17, back: 'checkin', sub: weekRange(c.week) })}
      ${answersCard(c)}
      ${reportSections(c.stats, c.week)}
      <div class="row gap wrap">
        <button class="btn ghost" data-action="redo" data-week="${c.week}">${icon('edit')} Bearbeiten</button>
        <button class="btn danger ghost" data-action="remove">${icon('trash')} Löschen</button>
      </div>`;
  },
  actions: {
    redo: (el) => { openWeeklyCheckin(el.dataset.week); return false; },
    async remove(el, [id]) {
      if (!(await confirmDialog('Diesen Check-in löschen? Die Tagesdaten bleiben erhalten.', { ok: 'Löschen', danger: true }))) return false;
      S.checkins = S.checkins.filter((c) => c.id !== id);
      save();
      go('checkin');
      return false;
    },
  },
};
