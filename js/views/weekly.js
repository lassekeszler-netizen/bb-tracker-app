// Wochen-Check-in: einmal pro Woche (Standard Sonntag) als geführter Rückblick –
// erst die Zahlen (Vorwoche & 4 Wochen vs. 4 Wochen davor), dann die Fragen.
import { METRICS, S, checkinFor, checkinPlan, dayTotals, lastCheckinBefore, save, weekStats } from '../store.js';
import { closeSheet, drawSheet, openSheet } from '../ui.js';
import { drips, icon } from '../icons.js';
import { delta, rateBadge } from '../components.js';
import { hydrateCharts, trendChart, weekBars } from '../charts.js';
import { addDays, esc, fmt, isoWeek, parseKey, shortDate, todayKey, uid, WEEKDAYS, weekStart } from '../util.js';
import { rerender } from '../nav.js';
import { openExcelExport } from './export.js';

export const weekRange = (ws) => `${shortDate(ws)} – ${shortDate(addDays(ws, 6))}`;

// Check-in am Fr/Sa/So blickt auf die laufende Woche, Mo–Do auf die vergangene.
const reviewWeek = (day) => ([5, 6, 0].includes(S.goals.checkinDay) ? weekStart(day) : addDays(weekStart(day), -7));

/** Die Woche, deren Check-in gerade dran ist – am Check-in-Tag und bis zu 2 Tage danach. */
export function dueCheckinWeek() {
  const t = todayKey();
  const since = (parseKey(t).getDay() - S.goals.checkinDay + 7) % 7;
  if (since > 2) return null;
  const ws = reviewWeek(addDays(t, -since));
  return checkinFor(ws) ? null : ws;
}

/** Nächster Check-in-Termin und die Woche, um die es dann geht. */
export function upcomingCheckin() {
  const t = todayKey();
  const until = (S.goals.checkinDay - parseKey(t).getDay() + 7) % 7;
  const day = addDays(t, until);
  return { until, day, week: reviewWeek(day) };
}

// ---------- Auswertung ----------

/**
 * Eine Kennzahl: Wert der Woche, Veränderung zur Vorwoche und – falls vorhanden –
 * die letzten 4 Wochen im Schnitt gegen die 4 Wochen davor.
 * diff: 'pct' (Prozent), 'abs' (Unterschied) oder 'both'.
 */
function metric(label, { cur, prev, b4, b4prev, unit = '', of = '', digits = 1, good = 'neutral', diff = 'pct', b4label = '4 Wo. Ø' }) {
  const show = (v) => (v == null ? '–' : `${fmt(v, digits)}${unit}`);
  const change = (a, b) => [
    diff !== 'pct' ? delta(a, b, { mode: 'abs', unit, digits, good }) : '',
    diff !== 'abs' ? delta(a, b, { good }) : '',
  ].join(' ');
  return `<div class="metric">
    <div class="metric-head"><span>${label}</span><b>${cur == null ? '–' : fmt(cur, digits)}<em>${cur == null ? '' : unit || of}</em></b></div>
    <div class="metric-row"><span>Vorwoche <i>${show(prev)}</i></span><span>${change(cur, prev)}</span></div>
    ${b4 !== undefined ? `<div class="metric-row"><span>${b4label} <i>${show(b4)}</i> vs. davor <i>${show(b4prev)}</i></span><span>${change(b4, b4prev)}</span></div>` : ''}
  </div>`;
}

const L = (v) => (v == null ? v : v / 1000);

function weightData(ws) {
  const we = addDays(ws, 6);
  return Object.keys(S.days)
    .filter((k) => k >= addDays(we, -55) && k <= we && S.days[k].weight != null)
    .sort()
    .map((k) => ({ k, v: S.days[k].weight }));
}

export const SECTIONS = [
  ['body', 'KÖRPER', 'scale', 'var(--blue)', (st, ws) => `
    ${metric('Gewicht Ø', { cur: st.weight, prev: st.prev.weight, b4: st.block?.weight, b4prev: st.blockPrev?.weight, unit: ' kg', diff: 'both' })}
    ${metric('Ø Schritte pro Tag', { cur: st.steps, prev: st.prev.steps, b4: st.block ? st.block.steps : undefined, b4prev: st.blockPrev?.steps, digits: 0, good: 'up' })}
    <p class="fine">${st.weighIns}/7 Tage gewogen · ${st.stepDays ?? 0}/7 Tage Schritte · ${st.mornings}/7 Morning Checks${st.goalSteps ? ` · Schritte-Ziel ${fmt(st.goalSteps)}` : ''}</p>
    <div class="chart-legend"><span><i class="dot-key"></i>Tageswert</span><span><i class="line-key"></i>7-Tage-Ø</span></div>
    ${trendChart({ data: weightData(ws), empty: 'Noch zu wenig Gewichtsdaten für eine Kurve.' })}`],
  ['well', 'WELLBEING', 'moon', 'var(--violet)', (st) => `
    ${metric('Schlaf Ø', { cur: st.sleepH, prev: st.prev.sleepH, b4: st.block?.sleepH, b4prev: st.blockPrev?.sleepH, unit: ' h', good: 'up' })}
    ${METRICS.map((m) => metric(`${m.label} Ø`, { cur: st[m.key], prev: st.prev[m.key], b4: st.block?.[m.key], b4prev: st.blockPrev?.[m.key], of: '/10', good: m.good })).join('')}`],
  ['train', 'TRAINING', 'train', 'var(--pink)', (st) => `
    ${metric('Trainings', { cur: st.trainings, prev: st.prev.trainings, b4: st.block?.trainingsPerWeek, b4prev: st.blockPrev?.trainingsPerWeek, of: ` von ${st.goalTrainings}`, good: 'up', diff: 'abs', b4label: '4 Wo. Ø/Woche' })}
    ${metric('Ø Progress-Rate', { cur: st.rate, prev: st.prev.rate, b4: st.block?.rate, b4prev: st.blockPrev?.rate, unit: '%', digits: 0, good: 'up', diff: 'abs' })}
    ${metric('Volumen', { cur: st.volume || null, prev: st.prev.volume || null, b4: st.block ? st.block.volumePerWeek || null : undefined, b4prev: st.blockPrev?.volumePerWeek || null, unit: ' kg', digits: 0, good: 'up', b4label: '4 Wo. Ø/Woche' })}
    ${st.sessions.length ? `<div class="sess-chips">${st.sessions.map((s) => `<span class="sess-chip c-${s.color}">${WEEKDAYS[parseKey(s.date).getDay()]} · ${esc(s.name)} ${rateBadge(s.rate)}</span>`).join('')}</div>` : '<p class="fine">Diese Woche kein Training geloggt.</p>'}`],
  ['food', 'ERNÄHRUNG', 'food', 'var(--orange)', (st, ws) => `
    ${metric('Ø Kalorien', { cur: st.kcal, prev: st.prev.kcal, b4: st.block?.kcal, b4prev: st.blockPrev?.kcal, unit: ' kcal', digits: 0 })}
    ${metric('Ø Protein', { cur: st.protein, prev: st.prev.protein, b4: st.block?.protein, b4prev: st.blockPrev?.protein, unit: ' g', digits: 0, good: 'up' })}
    ${metric('Ø Carbs', { cur: st.carbs, prev: st.prev.carbs, b4: st.block?.carbs, b4prev: st.blockPrev?.carbs, unit: ' g', digits: 0 })}
    ${metric('Ø Fett', { cur: st.fat, prev: st.prev.fat, b4: st.block?.fat, b4prev: st.blockPrev?.fat, unit: ' g', digits: 0 })}
    ${metric('Ø Wasser', { cur: L(st.water), prev: L(st.prev.water), b4: st.block ? L(st.block.water) : undefined, b4prev: L(st.blockPrev?.water), unit: ' L', good: 'up' })}
    <p class="fine">${st.foodDays}/7 Tage getrackt · Ziel ${fmt(st.goalKcal)} kcal, ${fmt(st.goalProtein)} g Protein</p>
    ${weekBars({ data: Array.from({ length: 7 }, (_, i) => { const k = addDays(ws, i); return { k, v: dayTotals(k).kcal }; }), goal: st.goalKcal })}`],
];

const sectionCard = ([, title, ic, color, body], st, ws) => `<section class="card ci-sec" style="--sc:${color}">
    <div class="card-title">${icon(ic)} ${title}</div>
    ${body(st, ws)}
  </section>`;

/** Alle vier Bereiche als Karten – für gespeicherte Check-ins. */
export const reportSections = (st, ws) => SECTIONS.map((s) => sectionCard(s, st, ws)).join('');

const RATING = { full: ['Voll umgesetzt', 'good'], part: ['Teilweise', 'warn'], none: ['Nicht geschafft', 'bad'] };

/** Die drei Antworten eines Check-ins (ältere hatten nur Notiz/Fokus). */
export function answers(c) {
  return { good: c?.good ?? c?.note ?? '', bad: c?.bad ?? '', plan: checkinPlan(c) };
}

export function answersCard(c) {
  const a = answers(c);
  const qa = (cls, lbl, text) => (text ? `<div class="qa ${cls}"><small>${lbl}</small><p>${esc(text)}</p></div>` : '');
  const r = c.review;
  return `<section class="card ci-answers">
    ${r ? `<div class="qa review"><small>UMSETZUNG VON LETZTER WOCHE</small>
        ${r.plan ? `<p class="muted">Vorhaben: ${esc(r.plan)}</p>` : ''}
        ${r.rating ? `<span class="pill r-${RATING[r.rating][1]}">${RATING[r.rating][0]}</span>` : ''}
        ${r.text ? `<p>${esc(r.text)}</p>` : ''}</div>` : ''}
    ${qa('good', 'LIEF GUT', a.good)}${qa('bad', 'LIEF SCHLECHT', a.bad)}${qa('plan', 'WIRD GEMACHT', a.plan)}
    ${!r && !a.good && !a.bad && !a.plan ? '<p class="fine">Keine Antworten gespeichert.</p>' : ''}
  </section>`;
}

// ---------- Geführter Check-in ----------

export function openWeeklyCheckin(ws) {
  const existing = checkinFor(ws);
  const last = lastCheckinBefore(ws);
  const lastA = answers(last);
  const hasReview = !!(last && (lastA.good || lastA.bad || lastA.plan));
  const ex = answers(existing);
  const draft = {
    good: ex.good, bad: ex.bad, plan: ex.plan,
    rating: existing?.review?.rating || null, reviewText: existing?.review?.text || '',
  };
  const steps = ['intro', ...SECTIONS.map((s) => s[0]), ...(hasReview ? ['review'] : []), 'good', 'bad', 'plan', 'done'];
  let step = 0;
  let st = weekStats(ws);

  const goStep = (n) => {
    step = Math.max(0, Math.min(steps.length - 1, n));
    drawSheet();
    document.querySelector('.sheet-panel')?.scrollTo(0, 0);
  };

  function persist() {
    st = weekStats(ws);
    const entry = {
      good: draft.good.trim(),
      bad: draft.bad.trim(),
      plan: draft.plan.trim(),
      review: hasReview ? { week: last.week, ...lastA, rating: draft.rating, text: draft.reviewText.trim() } : null,
      stats: st,
      updatedAt: Date.now(),
    };
    const cur = checkinFor(ws);
    if (cur) {
      Object.assign(cur, entry);
      delete cur.note;
      delete cur.focus;
    } else {
      S.checkins.push({ id: uid(), week: ws, createdAt: Date.now(), ...entry });
    }
    save();
  }

  const question = (key, title, q, ph, color, seed) => `<h2 class="tag tag-lg">${title}</h2>${drips(color, seed)}
    <p class="q">${q}</p>
    <textarea class="autogrow ci-text" rows="4" data-input="answer" data-k="${key}" placeholder="${ph}">${esc(draft[key])}</textarea>`;

  function body() {
    const s = steps[step];
    const section = SECTIONS.find((x) => x[0] === s);
    if (section) {
      const [, title, ic, color, render] = section;
      return `<div class="ci-step-head" style="--sc:${color}">${icon(ic)}<h2 class="tag tag-lg">${title}</h2></div>${drips(color, 30 + step)}
        <p class="legend-line"><span>Vorwoche</span> = KW ${isoWeek(addDays(ws, -7))} · <span>4 Wo. Ø</span> = letzte 4 Wochen vs. die 4 davor</p>
        <section class="card ci-sec" style="--sc:${color}">${render(st, ws)}</section>`;
    }
    if (s === 'intro') {
      return `<h2 class="tag tag-lg">RÜCKBLICK</h2>${drips('var(--lime)', 40)}
        <p class="q">KW ${isoWeek(ws)} · ${weekRange(ws)}</p>
        <div class="ci-flow">
          ${['Körper & Schritte', 'Wellbeing', 'Training', 'Ernährung'].map((n, i) => `<span class="c-${['blue', 'violet', 'pink', 'orange'][i]}">${n}</span>`).join('')}
          ${hasReview ? '<span class="c-cyan">Umsetzung</span>' : ''}<span class="c-lime">3 Fragen</span>
        </div>
        <p class="fine">Jede Zahl im Vergleich zur Vorwoche und die letzten 4 Wochen gegen die 4 Wochen davor. Am Ende: Was lief gut, was lief schlecht, was wird gemacht?</p>
        ${hasReview && lastA.plan ? `<section class="card last-plan"><small>DEIN VORHABEN AUS KW ${isoWeek(last.week)}</small><p>${esc(lastA.plan)}</p></section>` : ''}`;
    }
    if (s === 'review') {
      const qa = (cls, lbl, text) => (text ? `<div class="qa ${cls}"><small>${lbl}</small><p>${esc(text)}</p></div>` : '');
      return `<h2 class="tag tag-lg">LETZTE WOCHE</h2>${drips('var(--cyan)', 41)}
        <p class="q">Das hattest du im Check-in KW ${isoWeek(last.week)} festgehalten:</p>
        <section class="card ci-answers">${qa('good', 'LIEF GUT', lastA.good)}${qa('bad', 'LIEF SCHLECHT', lastA.bad)}${qa('plan', 'WOLLTEST DU MACHEN', lastA.plan)}</section>
        <p class="q">Wie hast du das umgesetzt?</p>
        <div class="chips rating">${Object.entries(RATING).map(([k, [lbl, tone]]) =>
          `<button class="chip r-${tone} ${draft.rating === k ? 'on' : ''}" data-action="rate" data-v="${k}">${lbl}</button>`).join('')}</div>
        <textarea class="autogrow ci-text" rows="3" data-input="answer" data-k="reviewText" placeholder="Was hat geklappt, was nicht – und warum?">${esc(draft.reviewText)}</textarea>`;
    }
    if (s === 'good') return question('good', 'LIEF GUT', 'Was lief diese Woche gut?', 'z.B. alle 4 Trainings geschafft, Protein jeden Tag getroffen', 'var(--lime)', 42);
    if (s === 'bad') return question('bad', 'LIEF SCHLECHT', 'Was lief diese Woche schlecht?', 'z.B. zu wenig geschlafen, am Wochenende über den Kalorien', 'var(--pink)', 43);
    if (s === 'plan') return question('plan', 'WIRD GEMACHT', 'Was machst du nächste Woche anders oder besser?', 'z.B. jeden Abend um 23 Uhr ins Bett, Sonntag Meal Prep', 'var(--orange)', 44);
    return `<h2 class="tag tag-xl">STARK!</h2>${drips('var(--lime)', 45)}
      <p class="q">Check-in KW ${isoWeek(ws)} ist gespeichert. Beim nächsten Check-in schauen wir, wie du dein Vorhaben umgesetzt hast.</p>
      ${answersCard(checkinFor(ws))}
      <button class="btn blue wide" data-action="excel">${icon('table')} EXCEL · LETZTE 8 WOCHEN</button>`;
  }

  openSheet({
    full: true,
    render() {
      const s = steps[step];
      const dots = steps.slice(0, -1).map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'on' : ''}"></i>`).join('');
      const next = s === 'intro' ? `CHECK-IN STARTEN ${icon('right')}` : s === 'plan' ? `${icon('check')} SPEICHERN` : `WEITER ${icon('right')}`;
      return `<div class="morning weekly">
        <div class="morning-top">
          <span class="kicker">${icon('checkin')} WOCHEN-CHECK-IN · KW ${isoWeek(ws)}</span>
          <button class="link-btn" data-action="close">${s === 'done' ? 'Fertig' : 'Später'}</button>
        </div>
        <div class="step-dots">${dots}</div>
        <div class="morning-body">${body()}</div>
        <div class="morning-foot">
          ${s === 'done'
            ? `<button class="btn primary big grow" data-action="close">${icon('check')} FERTIG</button>`
            : `${step > 0 ? `<button class="btn ghost" data-action="back" aria-label="Zurück">${icon('left')}</button>` : ''}
               <button class="btn primary big grow" data-action="next">${next}</button>`}
        </div>
      </div>`;
    },
    after(body) {
      hydrateCharts(body);
      body.querySelectorAll('textarea.autogrow').forEach((t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; });
    },
    actions: {
      next() {
        if (steps[step] === 'plan') persist();
        goStep(step + 1);
      },
      back: () => goStep(step - 1),
      close: () => closeSheet(),
      rate(el) {
        draft.rating = draft.rating === el.dataset.v ? null : el.dataset.v;
        document.querySelectorAll('.chips.rating .chip').forEach((b) => b.classList.toggle('on', b.dataset.v === draft.rating));
      },
      excel: () => openExcelExport(ws),
    },
    inputs: {
      answer(el) { draft[el.dataset.k] = el.value; },
    },
    onClose: () => rerender(),
  });
}
