// Ernährungsplan bearbeiten: Mahlzeiten mit festen Lebensmitteln.
import { S, goalKcal, plan, planTotals, save, sumItems } from '../store.js';
import { confirmDialog, toast } from '../ui.js';
import { icon } from '../icons.js';
import { macroBars, pageHead } from '../components.js';
import { esc, fmt, uid } from '../util.js';
import { go } from '../nav.js';
import { openAddFood } from './addfood.js';

export function createPlan(name = `Plan ${S.plans.length + 1}`) {
  const p = { id: uid(), name, items: {} };
  S.plans.push(p);
  if (!S.defaultPlanId) S.defaultPlanId = p.id;
  save();
  return p;
}

export const planView = {
  render([id]) {
    const p = plan(id);
    if (!p) return '<p class="fine center">Plan nicht gefunden.</p>';
    const t = planTotals(p);
    const gk = goalKcal();
    const slots = S.mealSlots.map((m) => {
      const items = p.items[m.id] || [];
      const sub = sumItems(items);
      return `<article class="meal card">
        <header class="meal-head"><div><h3>${esc(m.name)}</h3><span class="meal-sub">${items.length ? `${fmt(sub.kcal)} kcal · P ${fmt(sub.p)} g` : 'leer'}</span></div></header>
        ${items.map((i) => `<div class="item-row">
            <div class="item-main"><b>${esc(i.name)}</b>${i.grams ? `<small>${fmt(i.grams)} g</small>` : ''}</div>
            <div class="item-macros"><b>${fmt(i.kcal)}</b> kcal<small>P ${fmt(i.p)} · C ${fmt(i.c)} · F ${fmt(i.f)}</small></div>
            <button class="icon-btn xs" data-action="delItem" data-slot="${m.id}" data-id="${i.id}" aria-label="Entfernen">${icon('x')}</button>
          </div>`).join('')}
        <footer class="meal-foot"><button class="btn sm blue" data-action="add" data-slot="${m.id}">${icon('plus')} LEBENSMITTEL</button></footer>
      </article>`;
    }).join('');

    return `${pageHead({ title: 'PLAN', color: 'var(--yellow)', seed: 7, back: 'food' })}
      <label class="field"><span>Name des Plans</span><input class="text big" type="text" value="${esc(p.name)}" data-input="name"></label>
      <section class="card">
        <div class="plan-total"><b>${fmt(t.kcal)}</b> kcal <small>Ziel ${fmt(gk)} kcal</small></div>
        ${macroBars(t, S.goals)}
      </section>
      ${slots}
      <div class="row gap wrap">
        ${S.defaultPlanId === p.id
          ? `<span class="pill">${icon('star')} Standardplan</span>`
          : `<button class="btn ghost" data-action="makeDefault">${icon('star')} Als Standard</button>`}
        <button class="btn ghost" data-action="duplicate">${icon('copy')} Duplizieren</button>
        <button class="btn danger ghost" data-action="remove">${icon('trash')} Löschen</button>
      </div>
      <p class="fine">Der Standardplan wird jeden Tag automatisch vorgeschlagen. Mahlzeiten umbenennen kannst du in den Settings.</p>`;
  },

  inputs: {
    name(el, [id]) {
      plan(id).name = el.value;
      save();
    },
  },

  actions: {
    add(el, [id]) {
      openAddFood({ kind: 'plan', planId: id, slotId: el.dataset.slot });
      return false;
    },
    delItem(el, [id]) {
      const p = plan(id);
      p.items[el.dataset.slot] = p.items[el.dataset.slot].filter((i) => i.id !== el.dataset.id);
      save();
    },
    makeDefault(el, [id]) {
      S.defaultPlanId = id;
      save();
    },
    duplicate(el, [id]) {
      const p = plan(id);
      const copy = createPlan(`${p.name} (Kopie)`);
      copy.items = Object.fromEntries(Object.entries(p.items).map(([k, v]) => [k, v.map((i) => ({ ...i, id: uid() }))]));
      save();
      toast('Plan dupliziert', 'ok');
      go(`plan/${copy.id}`);
      return false;
    },
    async remove(el, [id]) {
      if (!(await confirmDialog('Plan wirklich löschen? Schon getrackte Tage bleiben erhalten.', { ok: 'Löschen', danger: true }))) return false;
      S.plans = S.plans.filter((p) => p.id !== id);
      if (S.defaultPlanId === id) S.defaultPlanId = S.plans[0]?.id || null;
      for (const d of Object.values(S.food)) if (d.planId === id) d.planId = null;
      save();
      go('food');
      return false;
    },
  },
};
