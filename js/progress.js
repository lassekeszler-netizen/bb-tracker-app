// Progress-Rate wie in der Flutter-App (lib/core/progress_rate.dart):
// Pro Übung wird das Gesamtvolumen (kg × Wdh über alle Sätze) mit derselben
// Übung in der letzten abgeschlossenen Einheit desselben Workouts verglichen.
// Rate = (Progress-Übungen − Regress-Übungen) / vergleichbare Übungen × 100.

/** Sätze, die wirklich gemacht wurden (Wiederholungen eingetragen). */
export const loggedSets = (sets = []) => sets.filter((s) => s.r > 0);

export const volume = (sets = []) =>
  loggedSets(sets).reduce((t, s) => t + (s.w || 0) * s.r, 0);

export function outcome(cur, prev) {
  if (cur > prev) return 'up';
  if (cur < prev) return 'down';
  return 'same';
}

/** Vergleich einer einzelnen Übung; null wenn keine Vergleichsbasis. */
export function exerciseOutcome(curSets, prevSets) {
  if (!loggedSets(curSets).length || !prevSets || !loggedSets(prevSets).length) return null;
  const cur = volume(curSets);
  const prev = volume(prevSets);
  return { result: outcome(cur, prev), cur, prev, diff: cur - prev };
}

export function progressRate(session, prev) {
  if (!prev) return null;
  let up = 0;
  let down = 0;
  let comparable = 0;
  for (const [exId, sets] of Object.entries(session.sets)) {
    const o = exerciseOutcome(sets, prev.sets[exId]);
    if (!o) continue;
    comparable++;
    if (o.result === 'up') up++;
    if (o.result === 'down') down++;
  }
  return comparable ? ((up - down) / comparable) * 100 : null;
}

/** Farbklasse für die Timeline: ≥50 grün, 0–50 gelb, <0 rot. */
export function rateClass(rate) {
  if (rate == null) return 'none';
  if (rate < 0) return 'red';
  if (rate < 50) return 'yellow';
  return 'green';
}

/** Geschätztes 1RM (Epley). */
export const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + r / 30) : 0);
