// Reiter CHECK-IN: Morning-Daten der Woche, Wochenauswertung vs. Vorwoche,
// gespeicherte Check-ins zum Nachschauen.
import { METRICS, S, checkinFor, dayData, dayTotals, morningDone, save, weekStats } from '../store.js';
import { closeSheet, confirmDialog, openSheet, toast } from '../ui.js';
import { icon } from '../icons.js';
import { delta, label, pageHead, rateBadge } from '../components.js';
import { trendChart, weekBars } from '../charts.js';
import { addDays, dateKey, esc, fmt, isoWeek, parseKey, shortDate, todayKey, uid, WEEKDAYS, weekStart } from '../util.js';
import { go, rerender } from '../nav.js';
import { openMorning } from './morning.js';
import { openExcelExport } from './export.js';

let viewWeek = null;
const weekRange = (ws) => `${shortDate(ws)} – ${shortDate(addDays(ws, 6))}`;

function tile(lbl, v, prev, { unit = '', of = '', good = 'up', digits = 1 } = {}) {
  const meter = of === '/10' && v != null ? `<div class="meter"><i style="width:${v * 10}%"></i></div>` : '';
  return `<div class="tile">
    <small>${lbl}</small>
    <b>${v == null ? '–' : fmt(v, digits)}<em>${v == null ? '' : unit || of}</em></b>
    ${meter}
    ${delta(v, prev, { good })}
    <span class="prev">Vorwoche ${prev == null ? '–' : `${fmt(prev, digits)}${unit}`}</span>
  </div>`;
}

/** Wochenauswertung – für die laufende Woche und für gespeicherte Check-ins. */
export function statsBlock(st) {
  const p = st.prev;
  const kcalPct = st.kcal != null && st.goalKcal ? Math.round((st.kcal / st.goalKcal) * 100) : null;
  return `<section class="card stat-hero">
      <div class="kicker">GEWICHT Ø DIESE WOCHE</div>
      <div class="big-num">${fmt(st.weight, 1)}<small> kg</small></div>
      <div class="stat-rows">
        <div><span>vs. Vorwoche (${fmt(p.weight, 1)} kg)</span><span>${delta(st.weight, p.weight, { mode: 'abs', unit: ' kg' })} ${delta(st.weight, p.weight)}</span></div>
        <div><span>4-Wochen-Schnitt</span><b>${fmt(st.weight4w, 1)} kg</b></div>
        <div><span>Wiegungen</span><b>${st.weighIns}/7</b></div>
      </div>
    </section>
    <div class="tiles">
      ${tile('SCHLAF', st.sleepH, p.sleepH, { unit: ' h' })}
      ${METRICS.map((m) => tile(m.label.toUpperCase(), st[m.key], p[m.key], { of: '/10', good: m.good })).join('')}
    </div>
    <section class="card stat-sec">
      <div class="stat-sec-head">${icon('train')}<b>TRAINING</b><span class="big">${st.trainings}<em>/${st.goalTrainings}</em></span></div>
      <div class="stat-rows">
        <div><span>Ø Progress-Rate</span>${st.rate == null ? '<b>–</b>' : rateBadge(st.rate)}</div>
        <div><span>Volumen gesamt</span><span><b>${fmt(st.volume)} kg</b> ${delta(st.volume || null, p.volume || null, { good: 'up' })}</span></div>
      </div>
      ${st.sessions.length ? `<div class="sess-chips">${st.sessions.map((s) => `<span class="sess-chip c-${s.color}">${esc(s.name)} ${rateBadge(s.rate)}</span>`).join('')}</div>` : ''}
    </section>
    <section class="card stat-sec">
      <div class="stat-sec-head">${icon('food')}<b>ERNÄHRUNG</b><span class="big">${st.foodDays}<em>/7 Tage</em></span></div>
      <div class="stat-rows">
        <div><span>Ø Kalorien${kcalPct != null ? ` (${kcalPct}% vom Ziel)` : ''}</span><span><b>${fmt(st.kcal)} kcal</b> ${delta(st.kcal, p.kcal)}</span></div>
        <div><span>Ø Protein (Ziel ${fmt(st.goalProtein)} g)</span><span><b>${fmt(st.protein)} g</b> ${delta(st.protein, p.protein, { good: 'up' })}</span></div>
        <div><span>Ø Carbs / Fett</span><b>${fmt(st.carbs)} g / ${fmt(st.fat)} g</b></div>
      </div>
    </section>`;
}

function morningStrip(ws) {
  const t = todayKey();
  return `<div class="week-strip morning-strip">${Array.from({ length: 7 }, (_, i) => {
    const k = addDays(ws, i);
    const d = dayData(k);
    const future = k > t;
    return `<button class="wd ${k === t ? 'today' : ''} ${morningDone(k) ? 'has' : ''}" data-action="openDay" data-day="${k}" ${future ? 'disabled' : ''}>
      <small>${WEEKDAYS[parseKey(k).getDay()]}</small>
      <span class="wd-check">${morningDone(k) ? icon('check') : ''}</span>
      <em>${d.weight != null ? fmt(d.weight, 1) : ''}</em>
    </button>`;
  }).join('')}</div>`;
}

function todayCard() {
  const t = todayKey();
  if (!morningDone(t)) {
    return `<button class="sticker morning-cta" data-action="openDay" data-day="${t}">
      <span class="kicker">${icon('bell')} HEUTE NOCH OFFEN</span>
      <b class="tag tag-sm">MORNING CHECK</b>
      <span>Gewicht · Schlaf · Kater · Feeling · Stress – 30 Sekunden.</span>
    </button>`;
  }
  return '';
}

function openCheckinSheet(ws) {
  const existing = checkinFor(ws);
  const draft = { note: existing?.note || '', focus: existing?.focus || '' };
  openSheet({
    render: () => `<div class="sheet-head">
        <div><div class="kicker">KW ${isoWeek(ws)} · ${weekRange(ws)}</div><h3 class="sheet-title">WOCHEN-CHECK-IN</h3></div>
        <button class="icon-btn" data-action="close" aria-label="Schließen">${icon('x')}</button>
      </div>
      <label class="field"><span>Wie lief die Woche?</span><textarea rows="4" data-input="note" placeholder="Training, Ernährung, Alltag, was war besonders…">${esc(draft.note)}</textarea></label>
      <label class="field"><span>Fokus für nächste Woche</span><textarea rows="2" data-input="focus" placeholder="z.B. mehr Schlaf, Protein jeden Tag treffen">${esc(draft.focus)}</textarea></label>
      <p class="fine">Beim Speichern wird die Wochenauswertung eingefroren, damit du sie später genauso wiederfindest.</p>
      <button class="btn primary big wide" data-action="save">${icon('check')} CHECK-IN SPEICHERN</button>`,
    inputs: {
      note(el) { draft.note = el.value; },
      focus(el) { draft.focus = el.value; },
    },
    actions: {
      close: () => closeSheet(),
      save() {
        const stats = weekStats(ws);
        if (existing) Object.assign(existing, draft, { stats, updatedAt: Date.now() });
        else S.checkins.push({ id: uid(), week: ws, createdAt: Date.now(), ...draft, stats });
        save();
        closeSheet();
        rerender();
        toast(`Check-in KW ${isoWeek(ws)} gespeichert`, 'ok');
      },
    },
  });
}

export const checkinView = {
  render() {
    const t = todayKey();
    const cws = weekStart(t);
    const ws = viewWeek || cws;
    const we = addDays(ws, 6);
    const st = weekStats(ws);
    const saved = checkinFor(ws);
    const weights = Object.keys(S.days)
      .filter((k) => k >= addDays(we, -55) && k <= we && S.days[k].weight != null)
      .sort()
      .map((k) => ({ k, v: S.days[k].weight }));
    const kcalDays = Array.from({ length: 7 }, (_, i) => { const k = addDays(ws, i); return { k, v: dayTotals(k).kcal }; });
    const isCheckinDay = parseKey(t).getDay() === S.goals.checkinDay;

    const picker = `<div class="day-picker">
      <button class="icon-btn sm" data-action="prevWeek" aria-label="Woche zurück">${icon('left')}</button>
      <button class="day-label" data-action="thisWeek">KW ${isoWeek(ws)} · ${weekRange(ws)}</button>
      <button class="icon-btn sm" data-action="nextWeek" ${ws >= cws ? 'disabled' : ''} aria-label="Woche vor">${icon('right')}</button>
    </div>`;

    const history = [...S.checkins].sort((a, b) => (a.week < b.week ? 1 : -1)).map((c) => `<button class="hist-row" data-action="openCheckin" data-id="${c.id}">
        <span class="hist-dot r-green"></span>
        <div><b>KW ${isoWeek(c.week)}</b><small>${weekRange(c.week)} · Ø ${fmt(c.stats.weight, 1)} kg · Feeling ${fmt(c.stats.feeling, 1)}</small></div>
        ${delta(c.stats.weight, c.stats.prev.weight, { mode: 'abs', unit: ' kg' })}
      </button>`).join('');

    return `${pageHead({ title: 'CHECK-IN', color: 'var(--lime)', seed: 13, sub: picker })}
      ${ws === cws ? todayCard() : ''}
      ${label('MORNING CHECKS', `<small>${st.mornings}/7</small>`)}
      ${morningStrip(ws)}
      ${label('WOCHE VS. VORWOCHE')}
      ${statsBlock(st)}
      <section class="card">
        <div class="card-title">${icon('scale')} GEWICHTSVERLAUF <small>8 Wochen</small></div>
        <div class="chart-legend"><span><i class="dot-key"></i>Tageswert</span><span><i class="line-key"></i>7-Tage-Ø</span></div>
        ${trendChart({ data: weights, empty: 'Trag ein paar Tage dein Gewicht im Morning Check ein – dann siehst du hier deinen Verlauf.' })}
      </section>
      <section class="card">
        <div class="card-title">${icon('flame')} KALORIEN <small>diese Woche · Ziel gestrichelt</small></div>
        ${weekBars({ data: kcalDays, goal: st.goalKcal })}
      </section>
      ${saved
        ? `<section class="card saved-ci">
            <div class="card-title">${icon('check')} CHECK-IN GESPEICHERT <small>${shortDate(dateKey(new Date(saved.updatedAt || saved.createdAt)))}</small></div>
            ${saved.note ? `<p class="ci-note">${esc(saved.note)}</p>` : ''}
            ${saved.focus ? `<p class="ci-focus"><b>Fokus:</b> ${esc(saved.focus)}</p>` : ''}
            <button class="btn ghost wide" data-action="doCheckin">${icon('edit')} Check-in aktualisieren</button>
          </section>`
        : `<button class="btn primary big wide ${isCheckinDay && ws === cws ? 'pulse-glow' : ''}" data-action="doCheckin">${icon('checkin')} CHECK-IN ABSCHLIESSEN</button>`}
      <button class="btn blue wide" data-action="excel">${icon('table')} EXCEL · LETZTE 8 WOCHEN</button>
      ${label('VERLAUF')}
      ${history ? `<section class="card hist">${history}</section>` : '<div class="card empty-card"><p>Noch keine gespeicherten Check-ins. Einmal pro Woche abschließen – dann kannst du hier jede Woche nachschauen.</p></div>'}`;
  },

  actions: {
    prevWeek: () => { viewWeek = addDays(viewWeek || weekStart(todayKey()), -7); },
    nextWeek: () => {
      const n = addDays(viewWeek || weekStart(todayKey()), 7);
      viewWeek = n >= weekStart(todayKey()) ? null : n;
    },
    thisWeek: () => { viewWeek = null; },
    openDay: (el) => { openMorning(el.dataset.day); return false; },
    doCheckin: () => { openCheckinSheet(viewWeek || weekStart(todayKey())); return false; },
    excel: () => { openExcelExport(viewWeek || weekStart(todayKey())); return false; },
    openCheckin: (el) => { go(`ci/${el.dataset.id}`); return false; },
  },
};

export const checkinDetail = {
  render([id]) {
    const c = S.checkins.find((x) => x.id === id);
    if (!c) return '<p class="fine center">Check-in nicht gefunden.</p>';
    return `${pageHead({ title: `KW ${isoWeek(c.week)}`, color: 'var(--lime)', seed: 17, back: 'checkin', sub: weekRange(c.week) })}
      ${c.note || c.focus ? `<section class="card saved-ci">
        ${c.note ? `<p class="ci-note">${esc(c.note)}</p>` : ''}
        ${c.focus ? `<p class="ci-focus"><b>Fokus:</b> ${esc(c.focus)}</p>` : ''}
      </section>` : ''}
      ${statsBlock(c.stats)}
      <button class="btn danger ghost wide" data-action="remove">${icon('trash')} Check-in löschen</button>`;
  },
  actions: {
    async remove(el, [id]) {
      if (!(await confirmDialog('Diesen Check-in löschen? Die Tagesdaten bleiben erhalten.', { ok: 'Löschen', danger: true }))) return false;
      S.checkins = S.checkins.filter((c) => c.id !== id);
      save();
      go('checkin');
      return false;
    },
  },
};
