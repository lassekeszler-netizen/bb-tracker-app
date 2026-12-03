// Settings: Profil, Ziele, Mahlzeiten, Claude-Key, Daten sichern.
import { S, exportData, getApiKey, goalKcal, replaceAll, resetAll, save, setApiKey } from '../store.js';
import { confirmDialog, toast } from '../ui.js';
import { icon } from '../icons.js';
import { label, numInput, pageHead } from '../components.js';
import { esc, fmt, num, todayKey, uid, weekStart } from '../util.js';
import { go } from '../nav.js';
import { openExcelExport } from './export.js';

const DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

const goalField = (key, lbl, unit) =>
  `<label class="field"><span>${lbl}</span><div class="input-unit">${numInput({ value: S.goals[key], name: 'goal', attrs: `data-k="${key}"` })}<em>${unit}</em></div></label>`;

export const settingsView = {
  render() {
    const key = getApiKey();
    return `${pageHead({ title: 'SETTINGS', color: 'var(--violet)', seed: 19, back: 'home' })}
      ${label('PROFIL')}
      <section class="card">
        <label class="field"><span>Dein Name</span><input class="text" type="text" value="${esc(S.profile.name)}" data-input="name"></label>
      </section>

      ${label('MAKRO-ZIELE PRO TAG')}
      <section class="card">
        <div class="macro-inputs">
          <div class="m-p">${goalField('protein', 'Protein', 'g')}</div>
          <div class="m-c">${goalField('carbs', 'Carbs', 'g')}</div>
          <div class="m-f">${goalField('fat', 'Fett', 'g')}</div>
        </div>
        <div class="live"><div class="live-kcal" id="goal-kcal">${fmt(goalKcal())}<small>kcal</small></div><div class="formula">P×4 + C×4 + F×9</div></div>
        <label class="field"><span>${icon('drop')} Wasser-Ziel pro Tag</span><div class="input-unit">${numInput({ value: String((S.goals.waterMl || 4000) / 1000).replace('.', ','), name: 'waterGoal' })}<em>L</em></div></label>
      </section>

      ${label('TRAINING & CHECK-IN')}
      <section class="card">
        <div class="macro-inputs two">
          ${goalField('trainingsPerWeek', 'Trainings / Woche', 'x')}
          ${goalField('restSec', 'Pause', 'Sek')}
        </div>
        ${goalField('steps', 'Schritte-Ziel pro Tag', 'Schritte')}
        <label class="field"><span>Check-in-Tag</span>
          <select data-input="checkinDay">${DAYS.map((d, i) => `<option value="${i}" ${S.goals.checkinDay === i ? 'selected' : ''}>${d}</option>`).join('')}</select>
        </label>
      </section>

      ${label('MAHLZEITEN')}
      <section class="card">
        ${S.mealSlots.map((m) => `<div class="row gap slot-row">
            <input class="text grow" type="text" value="${esc(m.name)}" data-input="slot" data-id="${m.id}">
            <button class="icon-btn xs danger" data-action="delSlot" data-id="${m.id}" aria-label="Mahlzeit löschen">${icon('trash')}</button>
          </div>`).join('')}
        <button class="btn ghost wide" data-action="addSlot">${icon('plus')} Mahlzeit</button>
        <p class="fine">Das sind deine festen Mahlzeiten für jeden Tag und alle Pläne. Extra-Mahlzeiten fügst du im Food-Tab pro Tag hinzu.</p>
      </section>

      ${label('FOTO-SCHÄTZUNG (CLAUDE)')}
      <section class="card">
        <p class="fine">Für „Essen fotografieren → Makros“ nutzt die App Claude von Anthropic mit deinem eigenen API-Key
        (console.anthropic.com → API Keys). Der Key bleibt nur auf diesem Handy und ist nicht in Backups enthalten.</p>
        ${key
          ? `<div class="row gap"><span class="pill">${icon('key')} Key hinterlegt (…${esc(key.slice(-4))})</span><button class="btn ghost danger" data-action="delKey">Entfernen</button></div>`
          : `<label class="field"><span>API-Key</span><input class="text" type="password" autocomplete="off" placeholder="sk-ant-…" data-input="apikey"></label>
             <button class="btn blue" data-action="saveKey">${icon('check')} Speichern</button>`}
      </section>

      ${label('DATEN')}
      <section class="card">
        <p class="fine">Alles wird nur auf diesem Handy gespeichert. Mach ab und zu ein Backup – damit kannst du auch aufs neue Handy umziehen.</p>
        <button class="btn primary wide" data-action="excel">${icon('table')} Excel · letzte 8 Wochen</button>
        <div class="row gap wrap">
          <button class="btn blue" data-action="export">${icon('download')} Backup speichern</button>
          <label class="btn ghost">${icon('upload')} Backup laden<input type="file" accept="application/json,.json" data-input="import" hidden></label>
        </div>
        <button class="btn danger ghost wide" data-action="reset">${icon('trash')} Alle Daten löschen</button>
      </section>
      <p class="fine center">BB Tracker · Lebensmitteldaten von Open Food Facts (openfoodfacts.org)</p>`;
  },

  inputs: {
    name(el) { S.profile.name = el.value; save(); },
    goal(el) {
      const v = num(el.value);
      if (v == null) return;
      S.goals[el.dataset.k] = v;
      save();
      const k = document.getElementById('goal-kcal');
      if (k) k.innerHTML = `${fmt(goalKcal())}<small>kcal</small>`;
    },
    checkinDay(el) { S.goals.checkinDay = +el.value; save(); },
    waterGoal(el) {
      const l = num(el.value);
      if (l > 0 && l <= 10) { S.goals.waterMl = Math.round(l * 1000); save(); }
    },
    slot(el) { S.mealSlots.find((m) => m.id === el.dataset.id).name = el.value; save(); },
    apikey(el) { el.dataset.v = el.value; },
    async import(el) {
      const file = el.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!(await confirmDialog('Backup laden? Deine aktuellen Daten werden ersetzt.', { ok: 'Laden', danger: true }))) return;
        replaceAll(data);
        toast('Backup geladen', 'ok');
        location.reload();
      } catch (e) {
        toast(e.message || 'Datei konnte nicht gelesen werden', 'err');
      }
    },
  },

  actions: {
    addSlot() {
      S.mealSlots.push({ id: uid(), name: `Mahlzeit ${S.mealSlots.length + 1}` });
      save();
    },
    async delSlot(el) {
      if (S.mealSlots.length <= 1) return false;
      if (!(await confirmDialog('Mahlzeit entfernen? Einträge darin werden in Tagen und Plänen ausgeblendet.', { ok: 'Entfernen', danger: true }))) return false;
      S.mealSlots = S.mealSlots.filter((m) => m.id !== el.dataset.id);
      save();
    },
    saveKey() {
      const v = document.querySelector('[data-input="apikey"]')?.value.trim() || '';
      if (!v.startsWith('sk-')) { toast('Das sieht nicht nach einem API-Key aus (sk-ant-…)'); return false; }
      setApiKey(v);
      toast('API-Key gespeichert', 'ok');
    },
    delKey() { setApiKey(''); },
    excel() { openExcelExport(weekStart(todayKey())); return false; },
    export() {
      const blob = new Blob([exportData()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `bb-tracker-backup-${todayKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return false;
    },
    async reset() {
      if (!(await confirmDialog('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.', { ok: 'Alles löschen', danger: true }))) return false;
      resetAll();
      go('home');
      location.reload();
      return false;
    },
  },
};
