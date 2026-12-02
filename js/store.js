// Zustand der App: alles liegt als ein JSON-Objekt im localStorage des Handys.
import { DEFAULT_GOALS, seedFoods, seedWorkouts } from './seed.js';
import { addDays, avg, debounce, todayKey, uid, weekStart } from './util.js';
import { loggedSets, progressRate, volume } from './progress.js';

const KEY = 'bbtracker.v1';
const API_KEY = 'bbtracker.anthropicKey';

export let S;

const defaultSlots = () =>
  ['Mahlzeit 1', 'Mahlzeit 2', 'Mahlzeit 3', 'Mahlzeit 4', 'Snack'].map((name) => ({ id: uid(), name }));

function fresh() {
  return {
    v: 1,
    profile: { name: 'Lasse' },
    goals: { ...DEFAULT_GOALS },
    workouts: seedWorkouts(),
    sessions: [],
    activeSessionId: null,
    foods: seedFoods(),
    mealSlots: defaultSlots(),
    plans: [],
    defaultPlanId: null,
    food: {},
    days: {},
    checkins: [],
    ui: {},
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    S = raw ? { ...fresh(), ...JSON.parse(raw) } : fresh();
  } catch {
    S = fresh();
  }
  S.goals = { ...DEFAULT_GOALS, ...S.goals };
  navigator.storage?.persist?.().catch(() => {});
  return S;
}

const write = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    console.error('Speichern fehlgeschlagen', e);
  }
};
export const save = debounce(write, 250);

export function replaceAll(data) {
  if (!data || !Array.isArray(data.workouts) || !Array.isArray(data.sessions)) {
    throw new Error('Das ist keine BB-Tracker-Sicherung.');
  }
  S = { ...fresh(), ...data };
  S.goals = { ...DEFAULT_GOALS, ...S.goals };
  write();
}

export function resetAll() {
  S = fresh();
  write();
}

export const exportData = () => JSON.stringify({ ...S, exportedAt: new Date().toISOString() }, null, 1);

export const getApiKey = () => localStorage.getItem(API_KEY) || '';
export const setApiKey = (k) => (k ? localStorage.setItem(API_KEY, k.trim()) : localStorage.removeItem(API_KEY));

// ---------- Ziele ----------

/** Kalorien aus Makros: 4 kcal/g Protein & Kohlenhydrate, 9 kcal/g Fett. */
export const kcalFromMacros = (p, c, f) => 4 * (p || 0) + 4 * (c || 0) + 9 * (f || 0);
export const goalKcal = () => kcalFromMacros(S.goals.protein, S.goals.carbs, S.goals.fat);

// ---------- Training ----------

export const workout = (id) => S.workouts.find((w) => w.id === id);
export const session = (id) => S.sessions.find((s) => s.id === id);
export const activeSession = () => (S.activeSessionId ? session(S.activeSessionId) : null);

export const completedSessions = () =>
  S.sessions.filter((s) => s.completed).sort((a, b) => b.completedAt - a.completedAt);

/** Die letzte abgeschlossene Einheit desselben Workouts vor `s`. */
export function previousSession(s) {
  const before = s.completed ? s.completedAt : Infinity;
  return completedSessions().find((x) => x.workoutId === s.workoutId && x.id !== s.id && x.completedAt < before) || null;
}

export function nextWorkout() {
  const active = S.workouts.filter((w) => w.active);
  if (!active.length) return null;
  const last = completedSessions().find((s) => active.some((w) => w.id === s.workoutId));
  if (!last) return active[0];
  return active[(active.findIndex((w) => w.id === last.workoutId) + 1) % active.length];
}

export function startSession(workoutId) {
  const w = workout(workoutId);
  const s = {
    id: uid(),
    workoutId,
    workoutName: w.name,
    color: w.color,
    date: todayKey(),
    startedAt: Date.now(),
    completed: false,
    completedAt: null,
    rate: null,
    exercises: w.exercises.map((e) => ({ ...e })),
    sets: Object.fromEntries(w.exercises.map((e) => [e.id, Array.from({ length: e.sets }, () => ({ w: null, r: null, done: false }))])),
  };
  S.sessions.push(s);
  S.activeSessionId = s.id;
  save();
  return s;
}

export function finishSession(s) {
  s.completed = true;
  s.completedAt = Date.now();
  s.rate = progressRate(s, previousSession(s));
  S.activeSessionId = null;
  save();
  return s;
}

export function discardSession(s) {
  S.sessions = S.sessions.filter((x) => x.id !== s.id);
  if (S.activeSessionId === s.id) S.activeSessionId = null;
  save();
}

export const sessionVolume = (s) => Object.values(s.sets).reduce((t, sets) => t + volume(sets), 0);
export const sessionSetCount = (s) => Object.values(s.sets).reduce((t, sets) => t + loggedSets(sets).length, 0);

export const sessionsBetween = (from, to) =>
  completedSessions().filter((s) => s.date >= from && s.date <= to);

// ---------- Ernährung ----------

export function foodDay(k) {
  return (S.food[k] ??= { log: [], extras: [] });
}

export const plan = (id) => S.plans.find((p) => p.id === id);

/** Der Plan des Tages: explizit gewählt, sonst Standardplan. */
export function dayPlan(k) {
  const d = S.food[k];
  if (d && 'planId' in d) return d.planId ? plan(d.planId) : null;
  return S.defaultPlanId ? plan(S.defaultPlanId) : null;
}

export function dayMeals(k) {
  return [...S.mealSlots, ...(S.food[k]?.extras || []).map((e) => ({ ...e, extra: true }))];
}

export function sumItems(items) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const i of items) {
    t.kcal += i.kcal || 0;
    t.p += i.p || 0;
    t.c += i.c || 0;
    t.f += i.f || 0;
  }
  return t;
}

export const dayTotals = (k) => sumItems(S.food[k]?.log || []);

export function planTotals(p) {
  return sumItems(Object.values(p.items || {}).flat());
}

/** Eintrag aus einem Lebensmittel (Werte pro 100 g) und einer Menge. */
export function itemFromFood(food, grams, src = 'db') {
  const k = grams / 100;
  return {
    id: uid(),
    name: food.brand ? `${food.name} (${food.brand})` : food.name,
    grams,
    kcal: food.kcal * k,
    p: food.p * k,
    c: food.c * k,
    f: food.f * k,
    foodId: food.id,
    src,
  };
}

export function quickItem(name, p, c, f, src = 'quick') {
  return { id: uid(), name: name || 'Schnelle Makros', kcal: kcalFromMacros(p, c, f), p: p || 0, c: c || 0, f: f || 0, src };
}

export function rememberFood(food) {
  const known = (food.barcode && S.foods.find((x) => x.barcode === food.barcode)) || S.foods.find((x) => x.name === food.name && x.brand === food.brand);
  if (known) return known;
  const f = { id: uid(), ...food };
  S.foods.push(f);
  save();
  return f;
}

export function recentFoods(limit = 8) {
  const seen = new Set();
  const out = [];
  const keys = Object.keys(S.food).sort().reverse();
  for (const k of keys) {
    for (const i of [...S.food[k].log].reverse()) {
      if (!i.foodId || seen.has(i.foodId)) continue;
      const f = S.foods.find((x) => x.id === i.foodId);
      if (f) { seen.add(f.id); out.push(f); }
      if (out.length >= limit) return out;
    }
  }
  return out;
}

// ---------- Check-in ----------

export const METRICS = [
  { key: 'sleepQ', label: 'Schlafqualität', short: 'Schlaf-Q', low: 'mies', high: 'perfekt', good: 'up' },
  { key: 'soreness', label: 'Muskelkater', short: 'Kater', low: 'keiner', high: 'extrem', good: 'down' },
  { key: 'feeling', label: 'Feeling', short: 'Feeling', low: 'schlecht', high: 'top', good: 'up' },
  { key: 'stress', label: 'Stress', short: 'Stress', low: 'entspannt', high: 'extrem', good: 'down' },
];

export const dayData = (k) => S.days[k] || {};
export const editDay = (k) => (S.days[k] ??= {});
export const morningDone = (k) => S.days[k]?.weight != null || S.days[k]?.at != null;

export function lastWeight(before = todayKey()) {
  const k = Object.keys(S.days).filter((d) => d < before && S.days[d].weight != null).sort().pop();
  return k ? S.days[k].weight : null;
}

const weekKeys = (ws) => Array.from({ length: 7 }, (_, i) => addDays(ws, i));

function rawWeek(ws) {
  const keys = weekKeys(ws);
  const field = (f) => avg(keys.map((k) => S.days[k]?.[f]));
  const we = keys[6];
  const sessions = sessionsBetween(ws, we);
  const foodDays = keys.filter((k) => S.food[k]?.log?.length);
  const tot = foodDays.map(dayTotals);
  return {
    week: ws,
    weighIns: keys.filter((k) => S.days[k]?.weight != null).length,
    mornings: keys.filter(morningDone).length,
    weight: field('weight'),
    sleepH: field('sleepH'),
    sleepQ: field('sleepQ'),
    soreness: field('soreness'),
    feeling: field('feeling'),
    stress: field('stress'),
    trainings: sessions.length,
    rate: avg(sessions.map((s) => s.rate)),
    volume: sessions.reduce((t, s) => t + sessionVolume(s), 0),
    sessions: sessions.map((s) => ({ id: s.id, name: s.workoutName, color: s.color, date: s.date, rate: s.rate })),
    foodDays: foodDays.length,
    kcal: avg(tot.map((t) => t.kcal)),
    protein: avg(tot.map((t) => t.p)),
    carbs: avg(tot.map((t) => t.c)),
    fat: avg(tot.map((t) => t.f)),
  };
}

/** Wochenauswertung inkl. Vergleich zur Vorwoche und 4-Wochen-Schnitt beim Gewicht. */
export function weekStats(ws = weekStart(todayKey())) {
  const cur = rawWeek(ws);
  const prev = rawWeek(addDays(ws, -7));
  const fourWeekKeys = Array.from({ length: 28 }, (_, i) => addDays(ws, i - 21));
  return {
    ...cur,
    prev,
    weight4w: avg(fourWeekKeys.map((k) => S.days[k]?.weight)),
    goalTrainings: S.goals.trainingsPerWeek,
    goalKcal: goalKcal(),
    goalProtein: S.goals.protein,
  };
}

export const checkinFor = (ws) => S.checkins.find((c) => c.week === ws);
