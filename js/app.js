// Einstieg: Routing (#/name/param), Event-Delegation, Navigation, Morning-Popup.
import { S, load, morningDone, save } from './store.js';
import { setRenderer } from './nav.js';
import { hydrateCharts } from './charts.js';
import { closeSheet, currentSheet, initDialog } from './ui.js';
import { restActions } from './rest.js';
import { icon } from './icons.js';
import { fmtDuration, todayKey } from './util.js';
import { home } from './views/home.js';
import { food } from './views/food.js';
import { planView } from './views/plan.js';
import { train } from './views/train.js';
import { sessionView } from './views/session.js';
import { compareView } from './views/compare.js';
import { workoutView } from './views/workout.js';
import { checkinDetail, checkinView } from './views/checkin.js';
import { settingsView } from './views/settings.js';
import { openMorning } from './views/morning.js';
import { openSteps } from './views/steps.js';

const views = {
  home, food, plan: planView, train, session: sessionView, compare: compareView,
  workout: workoutView, checkin: checkinView, ci: checkinDetail, me: settingsView,
};
const TAB_OF = {
  home: 'home', me: 'home', food: 'food', plan: 'food',
  train: 'train', session: 'train', compare: 'train', workout: 'train', checkin: 'checkin', ci: 'checkin',
};
const NAV = [
  ['home', 'HEUTE', 'home', 'blue'],
  ['food', 'FOOD', 'food', 'orange'],
  ['train', 'TRAIN', 'train', 'pink'],
  ['checkin', 'CHECK-IN', 'checkin', 'lime'],
];

const globalActions = {
  ...restActions,
  closeSheet: () => { closeSheet(); return false; },
};

const $view = document.getElementById('view');
let route = parse();
let lastDay = todayKey();

function parse() {
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: views[name] ? name : 'home', params: params.map(decodeURIComponent) };
}

function tickClocks() {
  for (const el of document.querySelectorAll('[data-clock]')) {
    el.textContent = fmtDuration((Date.now() - +el.dataset.clock) / 1000);
  }
}

function render(resetScroll = false) {
  const y = window.scrollY;
  $view.innerHTML = views[route.name].render(route.params);
  hydrateCharts($view);
  tickClocks();
  for (const a of document.querySelectorAll('.nav a')) a.classList.toggle('on', a.dataset.tab === TAB_OF[route.name]);
  document.body.dataset.route = route.name;
  $view.querySelectorAll('textarea.autogrow').forEach(autosize);
  window.scrollTo(0, resetScroll ? 0 : y);
}

/** Notizfelder wachsen mit dem Text mit. */
function autosize(t) {
  t.style.height = 'auto';
  t.style.height = `${t.scrollHeight}px`;
}

/** Morgens der Morning Check, ab 19 Uhr der Abend-Check mit den Schritten – je einmal pro Tag. */
function maybeMorning() {
  const t = todayKey();
  if (currentSheet() || route.name === 'session') return;
  if (!morningDone(t) && S.ui.morningSkipped !== t) {
    openMorning(t, { auto: true });
  } else if (new Date().getHours() >= 19 && S.days[t]?.steps == null && S.ui.stepsSkipped !== t) {
    openSteps(t, { auto: true });
  }
}

// ---------- Events ----------

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const name = el.dataset.action;
  const sheet = el.closest('#sheet') ? currentSheet() : null;
  // Sheet-Aktionen zeichnen sich selbst neu; View-Aktionen lösen ein Rendern aus.
  const fn = sheet ? sheet.actions?.[name] || globalActions[name] : views[route.name].actions?.[name] || globalActions[name];
  if (!fn) return;
  ev.preventDefault();
  Promise.resolve(fn(el, route.params, ev)).then((r) => {
    if (!sheet && r !== false) render();
  }).catch((e) => console.error(e));
});

function dispatchInput(ev, isChange) {
  const el = ev.target.closest?.('[data-input]');
  if (!el || (el.type === 'file') !== isChange) return;
  const sheet = el.closest('#sheet') ? currentSheet() : null;
  const fn = sheet ? sheet.inputs?.[el.dataset.input] : views[route.name].inputs?.[el.dataset.input];
  fn?.(el, route.params, ev);
}
document.addEventListener('input', (ev) => {
  if (ev.target.matches?.('textarea.autogrow')) autosize(ev.target);
  dispatchInput(ev, false);
});
document.addEventListener('change', (ev) => dispatchInput(ev, true));

// Enter schließt die Zahlentastatur – oder löst den Button aus, den das Feld mit data-enter nennt.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || !ev.target.matches('input.num')) return;
  if (ev.target.dataset.enter) {
    ev.preventDefault();
    document.getElementById(ev.target.dataset.enter)?.click();
    return;
  }
  ev.target.blur();
});

window.addEventListener('hashchange', () => {
  route = parse();
  closeSheet();
  render(true);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save.flush();
    return;
  }
  if (todayKey() !== lastDay) {
    lastDay = todayKey();
    render();
  }
  maybeMorning();
});
window.addEventListener('pagehide', () => save.flush());

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (!currentSheet()) render(); }, 200);
});

// ---------- Start ----------

load();
setRenderer(() => render());
initDialog();
document.getElementById('nav').innerHTML = NAV.map(([tab, lbl, ic, color]) =>
  `<a href="#/${tab}" data-tab="${tab}" style="--tc:var(--${color})"><span class="nav-ic">${icon(ic)}</span><span>${lbl}</span></a>`).join('');
render(true);
setInterval(tickClocks, 1000);
setTimeout(maybeMorning, 400);

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
