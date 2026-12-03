// Excel-Export: alle Daten der letzten 8 Wochen als .xlsx im BB-Tracker-Look.
// ExcelJS (~1 MB) wird erst beim ersten Export geladen und danach offline gecacht.
import { METRICS, S, checkinFor, checkinPlan, dayData, dayPlan, dayTotals, previousSession, sessionSetCount, sessionVolume, sessionsBetween, weekStats } from '../store.js';
import { exerciseOutcome, loggedSets } from '../progress.js';
import { addDays, avg, isoWeek, parseKey, shortDate, todayKey, WEEKDAYS } from '../util.js';

const EXCELJS_URL = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
export const WEEKS = 8;

const C = {
  navy: '090D27', blue: '2F7BFF', cyan: '19D3FF', orange: 'FF7A1A', pink: 'FF2E93',
  yellow: 'FFD93D', lime: '8CFF5A', violet: 'A066FF', zebra: 'EEF1FF', sub: 'DCE4FF', muted: '7B86BD', ink: '04061A', white: 'FFFFFF',
};
const DARK_TEXT = new Set([C.cyan, C.orange, C.yellow, C.lime]);
const FMT = {
  kg: '0.0', one: '0.0', int: '#,##0', date: 'dd.mm.yyyy',
  dkg: '+0.0;-0.0;0.0', pct: '+0.0"%";-0.0"%";0.0"%"', rate: '+0"%";-0"%";0"%"',
};
const SRC = { plan: 'Plan', db: 'Bibliothek', scan: 'Barcode', photo: 'Foto (Claude)', quick: 'Schnelle Makros' };
const OUTCOME = { up: 'besser', same: 'gleich', down: 'schlechter' };

const argb = (hex) => ({ argb: `FF${hex}` });
const fill = (hex) => ({ type: 'pattern', pattern: 'solid', fgColor: argb(hex) });
const textOn = (hex) => argb(DARK_TEXT.has(hex) ? C.ink : C.white);
// ExcelJS rechnet Datumswerte in UTC – sonst rutscht jeder Tag um einen nach hinten.
const xDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const xDateTime = (ts) => new Date(ts - new Date(ts).getTimezoneOffset() * 60000);
const pct = (cur, prev) => (cur != null && prev ? ((cur - prev) / prev) * 100 : null);
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

function loadExcelJS() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = EXCELJS_URL;
    s.onload = () => resolve(window.ExcelJS);
    s.onerror = () => reject(new Error('Excel-Modul konnte nicht geladen werden – beim ersten Mal brauchst du Internet.'));
    document.head.appendChild(s);
  });
}

function titleRows(ws, title, sub, span, accent) {
  ws.mergeCells(1, 1, 1, span);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { name: 'Arial Black', size: 16, color: argb(C.white) };
  t.fill = fill(C.navy);
  t.alignment = { vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 32;
  ws.mergeCells(2, 1, 2, span);
  const s = ws.getCell(2, 1);
  s.value = sub;
  s.font = { bold: true, color: argb(accent) };
  s.fill = fill(C.navy);
  s.alignment = { vertical: 'middle', indent: 1 };
  ws.getRow(2).height = 20;
}

function headerRow(ws, rowNo, labels, color) {
  const row = ws.getRow(rowNo);
  labels.forEach((l, i) => {
    const c = row.getCell(i + 1);
    c.value = l;
    c.font = { bold: true, color: textOn(color) };
    c.fill = fill(color);
    c.alignment = { vertical: 'middle', horizontal: i ? 'center' : 'left', wrapText: true };
    c.border = { bottom: { style: 'medium', color: argb(C.ink) } };
  });
  row.height = 34;
}

/** Klassische Tabelle: Titel, Untertitel, Kopfzeile, Zeilen mit Filter und Zebra-Streifen. */
function tableSheet(wb, { name, color, title, sub, cols, rows }) {
  const ws = wb.addWorksheet(name, {
    properties: { tabColor: argb(color) },
    views: [{ state: 'frozen', ySplit: 3 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  cols.forEach((c, i) => { ws.getColumn(i + 1).width = c.w; });
  titleRows(ws, title, sub, cols.length, color);
  headerRow(ws, 3, cols.map((c) => c.h), color);
  rows.forEach((r, ri) => {
    const row = ws.getRow(4 + ri);
    cols.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      cell.value = r[c.k] ?? null;
      if (c.f) cell.numFmt = c.f;
      cell.alignment = { vertical: 'top', wrapText: !!c.wrap, horizontal: c.f ? 'right' : 'left' };
      if (ri % 2) cell.fill = fill(C.zebra);
    });
  });
  if (rows.length) {
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + rows.length, column: cols.length } };
  } else {
    ws.getCell(4, 1).value = 'Keine Einträge in diesem Zeitraum.';
    ws.getCell(4, 1).font = { italic: true, color: argb(C.muted) };
  }
  return ws;
}

// ---------- Blatt 1: Wochenübersicht (Kennzahlen × Wochen) ----------

function overviewSheet(wb, weeks, sub) {
  const stats = weeks.map((w) => weekStats(w));
  const span = weeks.length + 3;
  const ws = wb.addWorksheet('Übersicht', {
    properties: { tabColor: argb(C.blue) },
    views: [{ state: 'frozen', xSplit: 1, ySplit: 4 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.getColumn(1).width = 32;
  for (let i = 2; i <= span; i++) ws.getColumn(i).width = i > weeks.length + 1 ? 14 : 12;
  titleRows(ws, 'BB TRACKER · 8-WOCHEN-REPORT', sub, span, C.orange);
  headerRow(ws, 3, ['Woche', ...weeks.map((w) => `KW ${isoWeek(w)}`), '8-Wochen-Ø', 'Veränderung'], C.blue);
  const dates = ws.getRow(4);
  ['', ...weeks.map((w) => `${shortDate(w)} – ${shortDate(addDays(w, 6))}`), 'Schnitt', 'erste → letzte'].forEach((v, i) => {
    const c = dates.getCell(i + 1);
    c.value = v;
    c.font = { italic: true, size: 9, color: argb(C.muted) };
    c.fill = fill(C.sub);
    c.alignment = { horizontal: i ? 'center' : 'left' };
  });

  const scale = (good) => ({ good });
  const sections = [
    ['KÖRPER', C.blue, [
      ['Gewicht Ø (kg)', (s) => r1(s.weight), FMT.kg, true],
      ['Δ Gewicht zur Vorwoche', (s) => r1(pct(s.weight, s.prev.weight)), FMT.pct, false],
      ['4-Wochen-Schnitt Gewicht (kg)', (s) => r1(s.weight4w), FMT.kg, true],
      ['Wiegungen (von 7)', (s) => s.weighIns, FMT.int, true],
      ['Ø Schritte pro Tag', (s) => (s.steps == null ? null : Math.round(s.steps)), FMT.int, true],
    ]],
    ['WELLBEING · MORNING CHECK', C.violet, [
      ['Schlaf Ø (Stunden)', (s) => r1(s.sleepH), FMT.one, true],
      ...METRICS.map((m) => [`${m.label} Ø (1–10)`, (s) => r1(s[m.key]), FMT.one, true, scale(m.good)]),
      ['Morning Checks (von 7)', (s) => s.mornings, FMT.int, true],
    ]],
    ['TRAINING', C.pink, [
      ['Trainings', (s) => s.trainings, FMT.int, true],
      ['Ø Progress-Rate', (s) => (s.rate == null ? null : Math.round(s.rate)), FMT.rate, true],
      ['Volumen gesamt (kg)', (s) => s.volume || null, FMT.int, true],
      ['Δ Volumen zur Vorwoche', (s) => r1(pct(s.volume, s.prev.volume)), FMT.pct, false],
    ]],
    ['ERNÄHRUNG', C.orange, [
      ['Getrackte Tage (von 7)', (s) => s.foodDays, FMT.int, true],
      ['Ø Kalorien (kcal)', (s) => (s.kcal == null ? null : Math.round(s.kcal)), FMT.int, true],
      ['Ø Protein (g)', (s) => (s.protein == null ? null : Math.round(s.protein)), FMT.int, true],
      ['Ø Carbs (g)', (s) => (s.carbs == null ? null : Math.round(s.carbs)), FMT.int, true],
      ['Ø Fett (g)', (s) => (s.fat == null ? null : Math.round(s.fat)), FMT.int, true],
      ['Ø Wasser (L)', (s) => (s.water == null ? null : r1(s.water / 1000)), FMT.one, true],
    ]],
    ['CHECK-IN', C.lime, [
      ['Wochen-Check-in gespeichert', (s) => (checkinFor(s.week) ? '✓' : '–'), null, false],
    ]],
  ];

  let r = 5;
  const firstCol = ws.getColumn(2).letter;
  const lastCol = ws.getColumn(weeks.length + 1).letter;
  for (const [name, color, rows] of sections) {
    ws.mergeCells(r, 1, r, span);
    const head = ws.getCell(r, 1);
    head.value = name;
    head.font = { bold: true, color: textOn(color) };
    head.fill = fill(color);
    head.alignment = { indent: 1 };
    ws.getRow(r).height = 20;
    r++;
    rows.forEach(([label, get, numFmt, summary, sc], i) => {
      const row = ws.getRow(r);
      const values = stats.map(get);
      row.getCell(1).value = label;
      row.getCell(1).font = { bold: true };
      values.forEach((v, wi) => {
        const c = row.getCell(wi + 2);
        c.value = v;
        if (numFmt) c.numFmt = numFmt;
        c.alignment = { horizontal: 'center' };
      });
      const nums = values.filter((v) => typeof v === 'number');
      if (summary && numFmt) {
        const a = row.getCell(weeks.length + 2);
        a.value = { formula: `IFERROR(AVERAGE(${firstCol}${r}:${lastCol}${r}),"")`, result: nums.length ? avg(nums) : '' };
        a.numFmt = numFmt;
        a.font = { bold: true };
        a.alignment = { horizontal: 'center' };
        if (nums.length > 1) {
          const d = row.getCell(weeks.length + 3);
          d.value = r1(nums[nums.length - 1] - nums[0]);
          d.numFmt = numFmt === FMT.rate ? FMT.rate : '+#,##0.0;-#,##0.0;0.0';
          d.alignment = { horizontal: 'center' };
        }
      }
      for (let ci = 1; ci <= span; ci++) {
        if (i % 2) row.getCell(ci).fill = fill(C.zebra);
        row.getCell(ci).border = { bottom: { style: 'hair', color: argb(C.sub) } };
      }
      if (sc) {
        // Ampel für 1–10-Werte: grün = gut (bei Muskelkater & Stress also niedrig).
        const colors = sc.good === 'up' ? ['F8696B', 'FFEB84', '63BE7B'] : ['63BE7B', 'FFEB84', 'F8696B'];
        ws.addConditionalFormatting({
          ref: `${firstCol}${r}:${lastCol}${r}`,
          rules: [{
            type: 'colorScale',
            priority: r,
            cfvo: [{ type: 'num', value: 1 }, { type: 'num', value: 5.5 }, { type: 'num', value: 10 }],
            color: colors.map(argb),
          }],
        });
      }
      r++;
    });
  }
  r++;
  ws.getCell(r, 1).value = 'Ziele: ' + [
    `${S.goals.protein} g Protein`, `${S.goals.carbs} g Carbs`, `${S.goals.fat} g Fett`, `${S.goals.trainingsPerWeek} Trainings/Woche`,
  ].join(' · ');
  ws.getCell(r, 1).font = { italic: true, color: argb(C.muted) };
}

// ---------- Datenblätter ----------

function slotName(k, slotId) {
  return [...S.mealSlots, ...(S.food[k]?.extras || [])].find((m) => m.id === slotId)?.name || '–';
}

function daysSheet(wb, days, sub) {
  const sessionsByDay = {};
  for (const s of sessionsBetween(days[0], days.at(-1))) (sessionsByDay[s.date] ??= []).push(s);
  const rows = days.map((k) => {
    const d = dayData(k);
    const t = S.food[k]?.log?.length ? dayTotals(k) : null;
    const sess = sessionsByDay[k] || [];
    return {
      date: xDate(k), wd: WEEKDAYS[parseKey(k).getDay()], kw: isoWeek(k),
      weight: d.weight, sleepH: d.sleepH, sleepQ: d.sleepQ, soreness: d.soreness, feeling: d.feeling, stress: d.stress,
      kcal: t && Math.round(t.kcal), p: t && Math.round(t.p), c: t && Math.round(t.c), f: t && Math.round(t.f),
      water: d.waterMl ? d.waterMl / 1000 : null,
      steps: d.steps ?? null,
      plan: t ? dayPlan(k)?.name : null,
      training: sess.map((s) => s.workoutName).join(', ') || null,
      rate: sess.length && sess[0].rate != null ? Math.round(sess[0].rate) : null,
    };
  });
  tableSheet(wb, {
    name: 'Tage', color: C.lime, title: 'TAGE · MORNING CHECK & BILANZ', sub, rows,
    cols: [
      { h: 'Datum', k: 'date', w: 12, f: FMT.date }, { h: 'Tag', k: 'wd', w: 6 }, { h: 'KW', k: 'kw', w: 6, f: FMT.int },
      { h: 'Gewicht (kg)', k: 'weight', w: 11, f: FMT.kg }, { h: 'Schlaf (h)', k: 'sleepH', w: 10, f: FMT.one },
      { h: 'Schlaf-qualität', k: 'sleepQ', w: 10, f: FMT.int }, { h: 'Muskel-kater', k: 'soreness', w: 10, f: FMT.int },
      { h: 'Feeling', k: 'feeling', w: 9, f: FMT.int }, { h: 'Stress', k: 'stress', w: 9, f: FMT.int },
      { h: 'kcal', k: 'kcal', w: 9, f: FMT.int }, { h: 'Protein (g)', k: 'p', w: 10, f: FMT.int },
      { h: 'Carbs (g)', k: 'c', w: 10, f: FMT.int }, { h: 'Fett (g)', k: 'f', w: 9, f: FMT.int },
      { h: 'Wasser (L)', k: 'water', w: 9, f: '0.0#' }, { h: 'Schritte', k: 'steps', w: 10, f: FMT.int },
      { h: 'Ernährungsplan', k: 'plan', w: 18 }, { h: 'Training', k: 'training', w: 16 },
      { h: 'Progress-Rate', k: 'rate', w: 11, f: FMT.rate },
    ],
  });
}

function trainingSheets(wb, from, to, sub) {
  const sessions = sessionsBetween(from, to).reverse();
  const sessRows = [];
  const setRows = [];
  for (const s of sessions) {
    const prev = previousSession(s);
    const outcomes = s.exercises.map((e) => exerciseOutcome(s.sets[e.id], prev?.sets?.[e.id]));
    const count = (res) => outcomes.filter((o) => o?.result === res).length;
    sessRows.push({
      date: xDate(s.date), kw: isoWeek(s.date), name: s.workoutName,
      min: s.completedAt ? Math.round((s.completedAt - s.startedAt) / 60000) : null,
      sets: sessionSetCount(s), vol: Math.round(sessionVolume(s)),
      prevDate: prev ? xDate(prev.date) : null, prevVol: prev ? Math.round(sessionVolume(prev)) : null,
      dvol: prev ? r1(pct(sessionVolume(s), sessionVolume(prev))) : null,
      rate: s.rate == null ? null : Math.round(s.rate),
      up: prev ? count('up') : null, same: prev ? count('same') : null, down: prev ? count('down') : null,
    });
    s.exercises.forEach((e, ei) => {
      const prevSets = loggedSets(prev?.sets?.[e.id]);
      loggedSets(s.sets[e.id]).forEach((x, i) => {
        const p = prevSets[i];
        setRows.push({
          date: xDate(s.date), kw: isoWeek(s.date), name: s.workoutName, ex: e.name, no: i + 1,
          w: x.w ?? 0, r: x.r, vol: (x.w || 0) * x.r,
          prev: p ? `${String(p.w ?? 0).replace('.', ',')} × ${p.r}` : null,
          out: i === 0 && outcomes[ei] ? OUTCOME[outcomes[ei].result] : null,
        });
      });
    });
  }
  tableSheet(wb, {
    name: 'Training', color: C.pink, title: 'TRAINING · EINHEIT VS. VORWOCHE', sub, rows: sessRows,
    cols: [
      { h: 'Datum', k: 'date', w: 12, f: FMT.date }, { h: 'KW', k: 'kw', w: 6, f: FMT.int }, { h: 'Workout', k: 'name', w: 16 },
      { h: 'Dauer (min)', k: 'min', w: 10, f: FMT.int }, { h: 'Sätze', k: 'sets', w: 8, f: FMT.int },
      { h: 'Volumen (kg)', k: 'vol', w: 12, f: FMT.int }, { h: 'Verglichen mit', k: 'prevDate', w: 13, f: FMT.date },
      { h: 'Volumen vorher (kg)', k: 'prevVol', w: 13, f: FMT.int }, { h: 'Δ Volumen', k: 'dvol', w: 11, f: FMT.pct },
      { h: 'Progress-Rate', k: 'rate', w: 11, f: FMT.rate }, { h: 'Übungen besser', k: 'up', w: 10, f: FMT.int },
      { h: 'gleich', k: 'same', w: 8, f: FMT.int }, { h: 'schlechter', k: 'down', w: 10, f: FMT.int },
    ],
  });
  tableSheet(wb, {
    name: 'Sätze', color: C.violet, title: 'ALLE SÄTZE', sub, rows: setRows,
    cols: [
      { h: 'Datum', k: 'date', w: 12, f: FMT.date }, { h: 'KW', k: 'kw', w: 6, f: FMT.int }, { h: 'Workout', k: 'name', w: 14 },
      { h: 'Übung', k: 'ex', w: 22 }, { h: 'Satz', k: 'no', w: 6, f: FMT.int }, { h: 'kg', k: 'w', w: 8, f: '0.0#' },
      { h: 'Wdh', k: 'r', w: 7, f: FMT.int }, { h: 'Volumen (kg)', k: 'vol', w: 12, f: '#,##0.#' },
      { h: 'Letztes Mal', k: 'prev', w: 12 }, { h: 'Übung vs. letztes Mal', k: 'out', w: 14 },
    ],
  });
}

function foodSheet(wb, days, sub) {
  const rows = [];
  for (const k of days) {
    const log = S.food[k]?.log || [];
    const plan = log.length ? dayPlan(k)?.name : null;
    const order = [...S.mealSlots, ...(S.food[k]?.extras || [])].map((m) => m.id);
    [...log].sort((a, b) => order.indexOf(a.slotId) - order.indexOf(b.slotId)).forEach((i) => rows.push({
      date: xDate(k), kw: isoWeek(k), plan, meal: slotName(k, i.slotId), name: i.name,
      g: i.grams ? Math.round(i.grams) : null, kcal: Math.round(i.kcal || 0),
      p: r1(i.p), c: r1(i.c), f: r1(i.f), src: SRC[i.src] || '',
    }));
  }
  tableSheet(wb, {
    name: 'Ernährung', color: C.orange, title: 'ERNÄHRUNG · ALLES GEGESSENE', sub, rows,
    cols: [
      { h: 'Datum', k: 'date', w: 12, f: FMT.date }, { h: 'KW', k: 'kw', w: 6, f: FMT.int }, { h: 'Plan', k: 'plan', w: 14 },
      { h: 'Mahlzeit', k: 'meal', w: 16 }, { h: 'Lebensmittel', k: 'name', w: 32, wrap: true }, { h: 'Menge (g)', k: 'g', w: 10, f: FMT.int },
      { h: 'kcal', k: 'kcal', w: 8, f: FMT.int }, { h: 'Protein (g)', k: 'p', w: 10, f: FMT.one },
      { h: 'Carbs (g)', k: 'c', w: 10, f: FMT.one }, { h: 'Fett (g)', k: 'f', w: 9, f: FMT.one }, { h: 'Quelle', k: 'src', w: 15 },
    ],
  });
}

const RATING = { full: 'Voll umgesetzt', part: 'Teilweise', none: 'Nicht geschafft' };

function checkinSheet(wb, weeks, sub) {
  const rows = weeks.map((w) => checkinFor(w)).filter(Boolean).map((c) => ({
    kw: isoWeek(c.week), from: xDate(c.week), to: xDate(addDays(c.week, 6)),
    saved: xDateTime(c.updatedAt || c.createdAt),
    weight: r1(c.stats.weight), dkg: c.stats.prev?.weight != null && c.stats.weight != null ? r1(c.stats.weight - c.stats.prev.weight) : null,
    feeling: r1(c.stats.feeling), stress: r1(c.stats.stress),
    rating: c.review?.rating ? RATING[c.review.rating] : null, reviewText: c.review?.text || null,
    good: (c.good ?? c.note) || null, bad: c.bad || null, plan: checkinPlan(c) || null,
  }));
  tableSheet(wb, {
    name: 'Check-ins', color: C.cyan, title: 'WOCHEN-CHECK-INS', sub, rows,
    cols: [
      { h: 'KW', k: 'kw', w: 6, f: FMT.int }, { h: 'Von', k: 'from', w: 12, f: FMT.date }, { h: 'Bis', k: 'to', w: 12, f: FMT.date },
      { h: 'Gespeichert', k: 'saved', w: 16, f: 'dd.mm.yyyy hh:mm' }, { h: 'Gewicht Ø (kg)', k: 'weight', w: 11, f: FMT.kg },
      { h: 'Δ kg', k: 'dkg', w: 8, f: FMT.dkg }, { h: 'Feeling Ø', k: 'feeling', w: 9, f: FMT.one },
      { h: 'Stress Ø', k: 'stress', w: 9, f: FMT.one },
      { h: 'Vorhaben letzte Woche umgesetzt?', k: 'rating', w: 16, wrap: true }, { h: 'Umsetzung – Kommentar', k: 'reviewText', w: 32, wrap: true },
      { h: 'Was lief gut?', k: 'good', w: 36, wrap: true }, { h: 'Was lief schlecht?', k: 'bad', w: 36, wrap: true },
      { h: 'Was wird gemacht?', k: 'plan', w: 36, wrap: true },
    ],
  });
}

/** Baut die Excel-Datei für die 8 Wochen bis einschließlich der Woche ab `endWeek` (Montag). */
export async function buildWorkbook(endWeek) {
  const ExcelJS = await loadExcelJS();
  const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(endWeek, (i - WEEKS + 1) * 7));
  const from = weeks[0];
  const end = addDays(endWeek, 6);
  const to = end < todayKey() ? end : todayKey();
  const days = [];
  for (let k = from; k <= to; k = addDays(k, 1)) days.push(k);
  const sub = `KW ${isoWeek(from)} – KW ${isoWeek(endWeek)} · ${shortDate(from)} – ${shortDate(end)} ${parseKey(end).getFullYear()} · erstellt am ${new Date().toLocaleDateString('de-DE')}`;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'BB Tracker';
  wb.created = new Date();
  overviewSheet(wb, weeks, sub);
  daysSheet(wb, days, sub);
  trainingSheets(wb, from, to, sub);
  foodSheet(wb, days, sub);
  checkinSheet(wb, weeks, sub);

  const buf = await wb.xlsx.writeBuffer();
  return {
    blob: new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    name: `BB-Tracker_KW${isoWeek(from)}-KW${isoWeek(endWeek)}_${parseKey(end).getFullYear()}.xlsx`,
  };
}
