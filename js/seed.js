// Startdaten – Trainingsprogramm übernommen aus "Lasse Programm.xlsx"
// (wie in der Flutter-App, lib/data/seed/training_seed.dart).
import { uid } from './util.js';

export const COLORS = ['blue', 'orange', 'pink', 'cyan', 'yellow', 'lime', 'violet'];

const ex = (name, sets, repLow, repHigh, note = '') => ({ name, sets, repLow, repHigh, note });

const PROGRAM = [
  ['Torso A', 'blue', [
    ex('Seitenheben', 3, 8, 12),
    ex('Rear Fly', 2, 8, 12),
    ex('Horizontal Press', 2, 6, 10),
    ex('Upper Back Row', 2, 6, 10, 'breiter Griff'),
    ex('Incline Press', 2, 6, 10, '45 bis 60 Grad schräge'),
    ex('Pulldown', 2, 6, 10, 'breiter Griff'),
  ]],
  ['Limbs A', 'orange', [
    ex('Überkopf Trizeps', 3, 8, 12, 'Kabelzug'),
    ex('Preacher Curl DB', 2, 8, 12, 'Bank auf ca. 60 Grad schräge'),
    ex('Leg Curl', 2, 6, 10, 'Sitzend mit Seatbelt'),
    ex('Squat', 2, 5, 8, 'Hacksquat; Füße nach unten auf dem Pad, 1–2 Sek unten halten'),
    ex('BSS', 2, 6, 10, 'DB; aufrecht; Fuß nah am Körper'),
    ex('Waden', 2, 8, 12, '2 Sek Dehnung'),
  ]],
  ['Torso B', 'pink', [
    ex('Seitenheben', 3, 8, 12),
    ex('Rear Fly', 2, 8, 12),
    ex('Inc. Press', 2, 6, 10, 'Bank auf 45 bis 60 Grad schräge'),
    ex('Upper Back Row', 2, 6, 10, 'breiter Griff'),
    ex('Fly', 2, 6, 10, 'Butterfly-Maschine'),
    ex('Pulldown', 2, 6, 10, 'Arme eng am Körper vorbei'),
  ]],
  ['Limbs B', 'cyan', [
    ex('RDL', 2, 6, 10, 'unten 1 Sek halten'),
    ex('Leg Press', 2, 6, 10, 'Full ROM'),
    ex('Leg Extension', 2, 6, 10, 'oben 1 Sek halten für Standardisierung'),
    ex('Waden', 2, 8, 12, '2 Sek Dehnung'),
    ex('Uni Pushdown', 2, 8, 12, 'Kabel auf Kopfhöhe'),
    ex('Hammer Curl Bank', 3, 8, 12, 'Bank auf 45 bis 60 Grad schräge'),
  ]],
];

export const seedWorkouts = () =>
  PROGRAM.map(([name, color, exercises]) => ({
    id: uid(),
    name,
    color,
    active: true,
    exercises: exercises.map((e) => ({ id: uid(), ...e })),
  }));

// Werte pro 100 g, roh gewogen (wie in der Flutter-App).
const FOODS = [
  ['Banane (roh)', 89, 1.1, 22.8, 0.3],
  ['Apfel (roh)', 52, 0.3, 13.8, 0.2],
  ['Reis (roh)', 365, 7.1, 80.0, 0.7],
  ['Haferflocken', 372, 13.5, 59.3, 7.0],
  ['Hähnchenbrust (roh)', 120, 22.5, 0.0, 2.6],
  ['Ei (roh)', 143, 12.6, 0.7, 9.5],
  ['Vollmilch 3,5%', 64, 3.3, 4.8, 3.6],
  ['Magerquark', 67, 12.0, 4.0, 0.2],
  ['Skyr', 63, 11.0, 4.0, 0.2],
  ['Griechischer Joghurt 10%', 133, 6.0, 4.0, 10.0],
  ['Hüttenkäse', 98, 12.4, 2.6, 4.3],
  ['Vollkornbrot', 247, 8.5, 41.0, 3.3],
  ['Reiswaffeln', 387, 8.0, 81.0, 2.8],
  ['Kartoffeln (roh)', 77, 2.0, 17.5, 0.1],
  ['Nudeln (roh)', 371, 13.0, 74.7, 1.5],
  ['Lachs (roh)', 208, 20.4, 0.0, 13.4],
  ['Thunfisch (Dose, Wasser)', 116, 26.0, 0.0, 1.0],
  ['Rindfleisch, mager (roh)', 158, 21.4, 0.0, 7.6],
  ['Rinderhack 5% (roh)', 121, 21.0, 0.0, 5.0],
  ['Linsen (roh)', 353, 25.8, 60.1, 1.1],
  ['Brokkoli (roh)', 34, 2.8, 6.6, 0.4],
  ['Avocado', 160, 2.0, 8.5, 14.7],
  ['Olivenöl', 884, 0.0, 0.0, 100.0],
  ['Erdnussbutter', 588, 25.1, 20.0, 50.4],
  ['Mandeln (roh)', 579, 21.2, 21.6, 49.9],
  ['Whey Protein (Pulver)', 380, 75.0, 8.0, 6.0],
  ['Banane-Protein-Shake (Whey, Wasser)', 109, 21.0, 3.5, 1.5],
];

export const seedFoods = () =>
  FOODS.map(([name, kcal, p, c, f]) => ({ id: uid(), name, kcal, p, c, f }));

export const DEFAULT_GOALS = {
  protein: 180,
  carbs: 320,
  fat: 85,
  waterMl: 4000,
  steps: 10000,
  trainingsPerWeek: 4,
  restSec: 120,
  checkinDay: 0, // Sonntag
};
