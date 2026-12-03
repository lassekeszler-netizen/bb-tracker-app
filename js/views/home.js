// Reiter HEUTE: Begrüßung, Morning Check, Essen & Training auf einen Blick.
import { S, activeSession, dayData, dayPlan, dayTotals, goalKcal, morningDone, nextWorkout, sessionsBetween, startSession } from '../store.js';
import { ring } from '../ui.js';
import { drips, icon } from '../icons.js';
import { macroBars } from '../components.js';
import { addDays, esc, fmt, isoWeek, todayKey, weekStart } from '../util.js';
import { go } from '../nav.js';
import { liveBanner } from './train.js';
import { openMorning } from './morning.js';
import { waterActions, waterCard } from './food.js';
import { dueCheckinWeek, openWeeklyCheckin } from './weekly.js';
import { stepsActions, stepsCard } from './steps.js';

const LONG_DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function morningCard(t) {
  if (!morningDone(t)) {
    return `<button class="sticker morning-cta" data-action="morning">
      <span class="kicker">${icon('bell')} GUTEN START</span>
      <b class="tag tag-sm">MORNING CHECK</b>
      <span>Gewicht · Schlaf · Kater · Feeling · Stress – 30 Sekunden.</span>
    </button>`;
  }
  const d = dayData(t);
  const chip = (lbl, v, unit = '') => `<div class="sum-chip"><small>${lbl}</small><b>${v == null ? '–' : `${fmt(v, 1)}${unit}`}</b></div>`;
  return `<section class="card">
    <div class="card-title">${icon('check')} MORNING CHECK <button class="link-btn" data-action="morning">${icon('edit')} ändern</button></div>
    <div class="sum-chips">
      ${chip('Gewicht', d.weight, ' kg')}${chip('Schlaf', d.sleepH, ' h')}${chip('Schlaf-Q', d.sleepQ)}
      ${chip('Kater', d.soreness)}${chip('Feeling', d.feeling)}${chip('Stress', d.stress)}
    </div>
  </section>`;
}

export const home = {
  render() {
    const t = todayKey();
    const now = new Date();
    const h = now.getHours();
    const greet = h < 11 ? 'GUTEN MORGEN' : h < 17 ? 'WHAT’S UP' : 'GUTEN ABEND';
    const ws = weekStart(t);
    const weekCount = sessionsBetween(ws, addDays(ws, 6)).length;
    const tot = dayTotals(t);
    const gk = goalKcal();
    const p = dayPlan(t);
    const act = activeSession();
    const next = nextWorkout();
    const dueWeek = dueCheckinWeek();

    const trainCard = act
      ? liveBanner(act)
      : next
        ? `<section class="sticker next c-${next.color}">
            <span class="kicker">${icon('bolt')} NEXT UP</span>
            <b class="tag">${esc(next.name)}</b>
            <span class="next-ex">${next.exercises.slice(0, 4).map((e) => esc(e.name)).join(' · ')}${next.exercises.length > 4 ? ' …' : ''}</span>
            <button class="btn dark" data-action="startNext" data-id="${next.id}">${icon('play')} LET’S GO</button>
          </section>`
        : '';

    const dots = Array.from({ length: S.goals.trainingsPerWeek }, (_, i) => `<i class="${i < weekCount ? 'on' : ''}"></i>`).join('');

    return `<header class="topbar">
        <div class="logo"><span class="logo-bb">BB</span><span class="logo-sub">TRACKER</span></div>
        <a class="icon-btn" href="#/me" aria-label="Settings">${icon('gear')}</a>
      </header>
      <section class="hero">
        <div class="kicker">${greet}</div>
        <h1 class="tag tag-xl">${esc(S.profile.name || 'Champ')}!</h1>
        ${drips('var(--pink)', 2)}
        <p class="hero-date">${LONG_DAYS[now.getDay()]}, ${now.getDate()}. ${MONTHS[now.getMonth()]} · KW ${isoWeek(t)}</p>
      </section>
      ${morningCard(t)}
      ${dueWeek ? `<button class="sticker checkin-due" data-action="startCheckin" data-week="${dueWeek}">
          <span class="kicker">${icon('checkin')} ${dueWeek === ws ? 'HEUTE IST' : `KW ${isoWeek(dueWeek)} FEHLT NOCH`}</span>
          <b class="tag tag-sm">CHECK-IN DAY!</b>
          <span>Tippen und deinen Wochen-Rückblick starten.</span>
        </button>` : ''}
      <section class="card home-food" data-action="toFood">
        <div class="card-title">${icon('food')} ERNÄHRUNG HEUTE ${p ? `<small>${esc(p.name)}</small>` : ''}</div>
        <div class="macro-hero compact">
          ${ring({ value: tot.kcal, goal: gk, color: 'var(--blue)', size: 104, stroke: 11, inner: `<b>${fmt(tot.kcal)}</b>`, label: `/ ${fmt(gk)}` })}
          ${macroBars(tot, S.goals)}
        </div>
      </section>
      ${waterCard(t)}
      ${stepsCard(t)}
      ${trainCard}
      <section class="card week-card">
        <div class="card-title">${icon('train')} DIESE WOCHE <small>${weekCount}/${S.goals.trainingsPerWeek} Trainings</small></div>
        <div class="week-dots">${dots}</div>
      </section>`;
  },

  actions: {
    ...waterActions,
    ...stepsActions,
    morning: () => { openMorning(todayKey()); return false; },
    startCheckin: (el) => { openWeeklyCheckin(el.dataset.week); return false; },
    toFood: () => { go('food'); return false; },
    startNext(el) {
      startSession(el.dataset.id);
      go('session');
      return false;
    },
  },
};
