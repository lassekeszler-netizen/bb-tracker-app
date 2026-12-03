// Reiter ERNÄHRUNG: Tagesansicht mit Plan, Mahlzeiten und Makro-Bilanz.
import { S, addWater, dayMeals, dayPlan, dayTotals, foodDay, goalKcal, planTotals, save, sumItems, undoWater, waterOf } from '../store.js';
import { confirmDialog, ring, toast } from '../ui.js';
import { icon } from '../icons.js';
import { label, macroBars, pageHead } from '../components.js';
import { addDays, dayLabel, esc, fmt, todayKey, uid } from '../util.js';
import { go } from '../nav.js';
import { openAddFood } from './addfood.js';
import { createPlan } from './plan.js';

let viewDay = null;
const day = () => viewDay || todayKey();
const MEAL_COLORS = ['blue', 'orange', 'pink', 'cyan', 'yellow', 'lime', 'violet'];
const SRC = { plan: 'aus Plan', photo: 'Foto-Schätzung', quick: 'Makros', scan: 'Barcode', db: '' };

export function dayPicker(k, prefix = '') {
  return `<div class="day-picker">
    <button class="icon-btn sm" data-action="${prefix}prevDay" aria-label="Tag zurück">${icon('left')}</button>
    <button class="day-label" data-action="${prefix}today">${dayLabel(k)}</button>
    <button class="icon-btn sm" data-action="${prefix}nextDay" aria-label="Tag vor">${icon('right')}</button>
  </div>`;
}

const BOTTLE = 'M24 12h12v8c0 6 14 10 14 22v62a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10V42c0-12 14-16 14-22z';

/** Trinkflasche, die sich mit dem Tagesfortschritt füllt (Welle animiert). */
function bottle(pct, id) {
  const top = 114 - Math.min(pct, 1) * 94;
  return `<svg class="bottle" viewBox="0 0 60 120" aria-hidden="true">
    <defs>
      <clipPath id="${id}"><path d="${BOTTLE}"/></clipPath>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#19d3ff"/><stop offset="1" stop-color="#2f7bff"/></linearGradient>
    </defs>
    <g clip-path="url(#${id})">
      <rect width="60" height="120" fill="rgba(255,255,255,.06)"/>
      ${pct > 0 ? `<g transform="translate(0 ${top.toFixed(1)})"><path class="wave" d="M-60 3q7.5-6 15 0t15 0t15 0t15 0t15 0t15 0t15 0t15 0V130H-60z" fill="url(#${id}g)"/></g>` : ''}
    </g>
    <path d="M17 50v44" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round"/>
    <path d="${BOTTLE}" fill="none" stroke="#04061a" stroke-width="4" stroke-linejoin="round"/>
    <rect x="21" y="3" width="18" height="10" rx="3" fill="var(--pink)" stroke="#04061a" stroke-width="3"/>
  </svg>`;
}

/** Wasserzähler für einen Tag – im Food-Tab und auf HEUTE. */
export function waterCard(k) {
  const ml = waterOf(k);
  const last = S.days[k]?.waterLast;
  const goal = S.goals.waterMl || 4000;
  const left = goal - ml;
  return `<section class="card water-card">
    ${bottle(goal ? ml / goal : 0, `bottle-${k}`)}
    <div class="water-main">
      <div class="kicker">${icon('drop')} WASSER</div>
      <div class="water-num">${fmt(ml / 1000, 2)}<small> / ${fmt(goal / 1000, 1)} L</small></div>
      <div class="water-sub ${left <= 0 ? 'done' : ''}">${left > 0 ? `noch ${fmt(left / 1000, 2)} L bis zum Ziel` : 'Ziel geschafft – stark!'}</div>
      <div class="water-add">
        <div class="input-unit">
          <input class="num" type="text" inputmode="numeric" autocomplete="off" placeholder="z.B. 330" data-enter="water-add-${k}">
          <em>ml</em>
        </div>
        <button class="btn sm blue" id="water-add-${k}" data-action="waterAdd" data-day="${k}">${icon('plus')} DAZU</button>
      </div>
    </div>
    <button class="icon-btn xs water-undo" data-action="waterUndo" data-day="${k}" ${last ? `aria-label="Letzte Eingabe (${fmt(last)} ml) zurücknehmen"` : 'aria-label="Nichts zum Zurücknehmen" disabled'}>${icon('history')}</button>
  </section>`;
}

export const waterActions = {
  waterAdd(el) {
    const input = el.closest('.water-add').querySelector('input');
    const ml = parseInt(String(input.value).replace(/\D/g, ''), 10);
    if (!(ml > 0 && ml <= 5000)) {
      toast('Trag ein, wie viel du getrunken hast – in ml, z.B. 330');
      input.focus();
      return false;
    }
    addWater(el.dataset.day, ml);
    navigator.vibrate?.(15);
    toast(`+${fmt(ml)} ml Wasser`, 'ok');
  },
  waterUndo(el) {
    const ml = undoWater(el.dataset.day);
    if (ml) toast(`${fmt(ml)} ml zurückgenommen`);
  },
};

function itemRow(i) {
  const meta = [i.grams ? `${fmt(i.grams)} g` : '', SRC[i.src] || ''].filter(Boolean).join(' · ');
  return `<div class="item-row">
    <div class="item-main"><b>${esc(i.name)}</b>${meta ? `<small>${meta}</small>` : ''}</div>
    <div class="item-macros"><b>${fmt(i.kcal)}</b> kcal<small>P ${fmt(i.p)} · C ${fmt(i.c)} · F ${fmt(i.f)}</small></div>
    <button class="icon-btn xs" data-action="delItem" data-id="${i.id}" aria-label="Löschen">${icon('x')}</button>
  </div>`;
}

function mealCard(k, m, idx, p, log) {
  const items = log.filter((i) => i.slotId === m.id);
  const eaten = new Set(items.map((i) => i.planItemId).filter(Boolean));
  const open = (p?.items?.[m.id] || []).filter((pi) => !eaten.has(pi.id));
  const sub = sumItems(items);
  return `<article class="meal card c-${MEAL_COLORS[idx % MEAL_COLORS.length]}">
    <header class="meal-head">
      <div><h3>${esc(m.name)}</h3><span class="meal-sub">${items.length ? `${fmt(sub.kcal)} kcal · P ${fmt(sub.p)} g` : 'noch leer'}</span></div>
      ${m.extra ? `<button class="icon-btn sm" data-action="removeExtra" data-id="${m.id}" aria-label="Extra-Mahlzeit löschen">${icon('trash')}</button>` : ''}
    </header>
    ${open.length ? `<div class="planned">
      ${open.map((pi) => `<button class="plan-item" data-action="eatPlanned" data-slot="${m.id}" data-id="${pi.id}">
          <span class="tick">${icon('check')}</span>
          <span class="pi-name">${pi.grams ? `${fmt(pi.grams)} g ` : ''}${esc(pi.name)}</span>
          <span class="pi-kcal">${fmt(pi.kcal)} kcal</span>
        </button>`).join('')}
    </div>` : ''}
    ${items.map(itemRow).join('')}
    <footer class="meal-foot">
      <button class="btn sm blue" data-action="addFood" data-slot="${m.id}">${icon('plus')} ESSEN</button>
      ${open.length > 1 ? `<button class="btn sm ghost" data-action="eatAllPlanned" data-slot="${m.id}">${icon('check')} Alles aus Plan</button>` : ''}
    </footer>
  </article>`;
}

export const food = {
  render() {
    const k = day();
    const p = dayPlan(k);
    const t = dayTotals(k);
    const gk = goalKcal();
    const left = gk - t.kcal;
    const log = S.food[k]?.log || [];
    const pt = p ? planTotals(p) : null;

    const planChips = `<div class="chips scroll">
      <button class="chip ${!p ? 'on' : ''}" data-action="setDayPlan" data-id="">Kein Plan</button>
      ${S.plans.map((pl) => `<button class="chip ${p?.id === pl.id ? 'on' : ''}" data-action="setDayPlan" data-id="${pl.id}">${pl.id === S.defaultPlanId ? '★ ' : ''}${esc(pl.name)}</button>`).join('')}
      <button class="chip add" data-action="newPlan">${icon('plus')} Plan</button>
    </div>`;

    const plansList = S.plans.length
      ? S.plans.map((pl) => {
        const tt = planTotals(pl);
        return `<button class="plan-card card" data-action="editPlan" data-id="${pl.id}">
            <div><b>${pl.id === S.defaultPlanId ? '★ ' : ''}${esc(pl.name)}</b><small>${fmt(tt.kcal)} kcal · P ${fmt(tt.p)} · C ${fmt(tt.c)} · F ${fmt(tt.f)}</small></div>
            ${icon('edit')}
          </button>`;
      }).join('')
      : `<div class="card empty-card">${icon('list')}<p>Leg dir Ernährungspläne an – z.B. <b>Trainingstag</b> und <b>Ruhetag</b> – mit deinen 4 Mahlzeiten + Snack. Dann hakst du einfach ab, was du gegessen hast.</p></div>`;

    return `${pageHead({ title: 'FOOD', color: 'var(--orange)', seed: 3, sub: dayPicker(k) })}
      ${planChips}
      <section class="card macro-card">
        <div class="macro-hero">
          ${ring({ value: t.kcal, goal: gk, color: 'var(--blue)', size: 128, stroke: 13, inner: `<b>${fmt(t.kcal)}</b>`, label: `von ${fmt(gk)}` })}
          <div class="macro-left">
            <div class="kicker">${left >= 0 ? 'NOCH ÜBRIG' : 'DRÜBER'}</div>
            <div class="big-num ${left < 0 ? 'neg' : ''}">${fmt(Math.abs(left))}</div>
            <small>kcal</small>
            ${pt ? `<div class="plan-hint">${icon('list')} ${esc(p.name)}: ${fmt(pt.kcal)} kcal</div>` : ''}
          </div>
        </div>
        ${macroBars(t, S.goals)}
      </section>
      ${waterCard(k)}
      ${dayMeals(k).map((m, i) => mealCard(k, m, i, p, log)).join('')}
      <button class="btn ghost wide dashed" data-action="addExtra">${icon('plus')} EXTRA-MAHLZEIT</button>
      ${label('MEINE PLÄNE')}
      ${plansList}
      <button class="btn blue wide" data-action="newPlan">${icon('plus')} NEUER PLAN</button>
      <p class="fine center">Lebensmitteldaten: Open Food Facts · openfoodfacts.org</p>`;
  },

  actions: {
    ...waterActions,
    prevDay: () => { viewDay = addDays(day(), -1); },
    nextDay: () => { viewDay = addDays(day(), 1); },
    today: () => { viewDay = null; },
    setDayPlan(el) {
      foodDay(day()).planId = el.dataset.id || null;
      save();
    },
    newPlan() {
      go(`plan/${createPlan().id}`);
      return false;
    },
    editPlan: (el) => { go(`plan/${el.dataset.id}`); return false; },
    addFood(el) {
      openAddFood({ kind: 'day', day: day(), slotId: el.dataset.slot });
      return false;
    },
    eatPlanned(el) {
      const p = dayPlan(day());
      const pi = p?.items?.[el.dataset.slot]?.find((x) => x.id === el.dataset.id);
      if (!pi) return;
      foodDay(day()).log.push({ ...pi, id: uid(), planItemId: pi.id, slotId: el.dataset.slot, src: 'plan' });
      save();
    },
    eatAllPlanned(el) {
      const slot = el.dataset.slot;
      const d = foodDay(day());
      const eaten = new Set(d.log.filter((i) => i.slotId === slot).map((i) => i.planItemId));
      for (const pi of dayPlan(day())?.items?.[slot] || []) {
        if (!eaten.has(pi.id)) d.log.push({ ...pi, id: uid(), planItemId: pi.id, slotId: slot, src: 'plan' });
      }
      save();
    },
    delItem(el) {
      const d = foodDay(day());
      d.log = d.log.filter((i) => i.id !== el.dataset.id);
      save();
    },
    addExtra() {
      const d = foodDay(day());
      d.extras.push({ id: uid(), name: `Extra-Mahlzeit ${d.extras.length + 1}` });
      save();
    },
    async removeExtra(el) {
      const d = foodDay(day());
      const has = d.log.some((i) => i.slotId === el.dataset.id);
      if (has && !(await confirmDialog('Extra-Mahlzeit mit allen Einträgen löschen?', { ok: 'Löschen', danger: true }))) return false;
      d.extras = d.extras.filter((x) => x.id !== el.dataset.id);
      d.log = d.log.filter((i) => i.slotId !== el.dataset.id);
      save();
    },
  },
};
