// Workout bearbeiten: Name, Farbe, Übungen (Sätze, Wdh-Bereich, Notiz, Reihenfolge).
import { S, save, workout } from '../store.js';
import { confirmDialog } from '../ui.js';
import { icon } from '../icons.js';
import { pageHead, stepper } from '../components.js';
import { esc, num, uid } from '../util.js';
import { go } from '../nav.js';
import { COLORS } from '../seed.js';

const exOf = (w, id) => w.exercises.find((e) => e.id === id);

export const workoutView = {
  render([id]) {
    const w = workout(id);
    if (!w) return '<p class="fine center">Workout nicht gefunden.</p>';
    const exercises = w.exercises.map((e, i) => `<article class="card ex-edit c-${w.color}">
        <div class="row gap">
          <span class="ex-num">${i + 1}</span>
          <input class="text grow" type="text" value="${esc(e.name)}" placeholder="Übung" data-input="exName" data-id="${e.id}">
          <button class="icon-btn xs" data-action="move" data-id="${e.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">${icon('up')}</button>
          <button class="icon-btn xs" data-action="move" data-id="${e.id}" data-dir="1" ${i === w.exercises.length - 1 ? 'disabled' : ''} aria-label="Nach unten">${icon('down')}</button>
        </div>
        <div class="ex-edit-grid">
          <div class="field"><span>Sätze</span>${stepper({ value: e.sets, action: 'sets', name: e.id, display: e.sets })}</div>
          <label class="field"><span>Wdh von</span><input class="num" type="text" inputmode="numeric" value="${e.repLow ?? ''}" data-input="exLow" data-id="${e.id}"></label>
          <label class="field"><span>bis</span><input class="num" type="text" inputmode="numeric" value="${e.repHigh ?? ''}" data-input="exHigh" data-id="${e.id}"></label>
        </div>
        <div class="row gap">
          <input class="text grow" type="text" value="${esc(e.note)}" placeholder="Notiz (Technik, Einstellung…)" data-input="exNote" data-id="${e.id}">
          <button class="icon-btn xs danger" data-action="delEx" data-id="${e.id}" aria-label="Übung löschen">${icon('trash')}</button>
        </div>
      </article>`).join('');

    return `${pageHead({ title: 'WORKOUT', color: `var(--${w.color})`, seed: 11, back: 'train' })}
      <label class="field"><span>Name</span><input class="text big" type="text" value="${esc(w.name)}" data-input="name"></label>
      <div class="field"><span>Farbe</span><div class="swatches">${COLORS.map((c) =>
        `<button class="swatch c-${c} ${w.color === c ? 'on' : ''}" data-action="color" data-c="${c}" aria-label="${c}"></button>`).join('')}</div></div>
      <button class="toggle ${w.active ? 'on' : ''}" data-action="toggleActive"><span class="knob"></span>In der Rotation (wird als nächstes Training vorgeschlagen)</button>
      <p class="fine">Änderungen gelten ab dem nächsten Training – alte Einheiten bleiben, wie sie waren.</p>
      ${exercises}
      <button class="btn blue wide" data-action="addEx">${icon('plus')} ÜBUNG HINZUFÜGEN</button>
      <button class="btn danger ghost wide" data-action="remove">${icon('trash')} Workout löschen</button>`;
  },

  inputs: {
    name(el, [id]) { workout(id).name = el.value; save(); },
    exName(el, [id]) { exOf(workout(id), el.dataset.id).name = el.value; save(); },
    exNote(el, [id]) { exOf(workout(id), el.dataset.id).note = el.value; save(); },
    exLow(el, [id]) { exOf(workout(id), el.dataset.id).repLow = num(el.value); save(); },
    exHigh(el, [id]) { exOf(workout(id), el.dataset.id).repHigh = num(el.value); save(); },
  },

  actions: {
    color(el, [id]) { workout(id).color = el.dataset.c; save(); },
    toggleActive(el, [id]) { const w = workout(id); w.active = !w.active; save(); },
    sets(el, [id]) {
      const e = exOf(workout(id), el.dataset.name);
      e.sets = Math.max(1, Math.min(10, e.sets + +el.dataset.step));
      save();
    },
    move(el, [id]) {
      const list = workout(id).exercises;
      const i = list.findIndex((e) => e.id === el.dataset.id);
      const j = i + +el.dataset.dir;
      if (j < 0 || j >= list.length) return false;
      [list[i], list[j]] = [list[j], list[i]];
      save();
    },
    addEx(el, [id]) {
      workout(id).exercises.push({ id: uid(), name: '', sets: 2, repLow: 8, repHigh: 12, note: '' });
      save();
    },
    async delEx(el, [id]) {
      if (!(await confirmDialog('Übung aus dem Workout entfernen?', { ok: 'Entfernen', danger: true }))) return false;
      const w = workout(id);
      w.exercises = w.exercises.filter((e) => e.id !== el.dataset.id);
      save();
    },
    async remove(el, [id]) {
      if (!(await confirmDialog('Workout löschen? Bereits geloggte Trainings bleiben im Verlauf.', { ok: 'Löschen', danger: true }))) return false;
      S.workouts = S.workouts.filter((w) => w.id !== id);
      save();
      go('train');
      return false;
    },
  },
};
