// Bottom-Sheet "Essen eintragen": Suche (Bibliothek + Open Food Facts),
// Barcode-Scan, Foto-Schätzung per Claude und schnelle Makros.
import { S, foodDay, getApiKey, itemFromFood, kcalFromMacros, plan, quickItem, recentFoods, rememberFood, save, setApiKey } from '../store.js';
import { closeSheet, drawSheet, openSheet, toast } from '../ui.js';
import { icon } from '../icons.js';
import { numInput } from '../components.js';
import { esc, fmt, num } from '../util.js';
import { rerender } from '../nav.js';
import * as off from '../services/off.js';
import { startScanner, stopScanner } from '../services/scanner.js';
import { estimateMeal } from '../services/vision.js';

const TABS = [
  ['search', 'SUCHE', 'search'],
  ['scan', 'SCAN', 'barcode'],
  ['photo', 'FOTO', 'camera'],
  ['quick', 'MAKROS', 'macro'],
];

const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10;

function slotName(target) {
  const extras = target.kind === 'day' ? S.food[target.day]?.extras || [] : [];
  return [...S.mealSlots, ...extras].find((m) => m.id === target.slotId)?.name || 'Mahlzeit';
}

export function openAddFood(target, tab = 'search') {
  const st = {
    alive: true,
    tab,
    q: '',
    online: null,
    onlineErr: '',
    loading: false,
    food: null,
    grams: 100,
    newFood: null,
    code: '',
    scanMsg: '',
    photo: null,
    photoUrl: '',
    hint: '',
    photoBusy: false,
    photoErr: '',
    keyDraft: '',
    quick: { name: '', p: null, c: null, f: null, note: '', src: 'quick' },
  };
  const redraw = () => { if (st.alive) drawSheet(); };
  const part = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };

  function commit(items) {
    if (target.kind === 'day') {
      const d = foodDay(target.day);
      for (const it of items) d.log.push({ ...it, slotId: target.slotId });
    } else {
      const p = plan(target.planId);
      (p.items[target.slotId] ??= []).push(...items);
    }
    save();
    closeSheet();
    rerender();
    toast(`${items[0].name} eingetragen`, 'ok');
  }

  async function searchOnline() {
    if (st.q.trim().length < 2) return;
    st.loading = true;
    st.onlineErr = '';
    part('online-block', onlineBlock(st));
    try {
      st.online = await off.search(st.q.trim());
    } catch (e) {
      st.onlineErr = e.message;
    }
    st.loading = false;
    part('online-block', onlineBlock(st));
  }

  /** Barcode nachschlagen: Bibliothek → Open Food Facts → selbst anlegen. */
  async function lookup(code, fallback = {}) {
    code = String(code).replace(/\D/g, '');
    if (code.length < 8) return toast('Barcode zu kurz');
    st.scanMsg = `Barcode ${code} – suche…`;
    part('scan-msg', esc(st.scanMsg));
    const local = S.foods.find((f) => f.barcode === code);
    if (local) {
      st.food = local;
      st.grams = 100;
      return redraw();
    }
    try {
      const found = await off.byBarcode(code);
      if (!st.alive) return;
      if (found?.kcal != null) {
        st.food = rememberFood(found);
        st.grams = 100;
      } else {
        const known = found || fallback;
        st.newFood = { name: known.name || '', brand: known.brand || '', barcode: code, kcal: '', p: '', c: '', f: '' };
        toast(found || fallback.name ? 'Keine Nährwerte hinterlegt – trag sie von der Packung ein' : 'Nicht in der Datenbank – leg es kurz selbst an');
      }
    } catch (e) {
      st.scanMsg = e.message;
      if (st.tab !== 'scan') toast(e.message, 'err');
    }
    redraw();
  }

  openSheet({
    render: () => render(st, target),
    onClose: () => {
      st.alive = false;
      stopScanner();
      if (st.photoUrl) URL.revokeObjectURL(st.photoUrl);
    },
    after(body) {
      body.querySelector('[data-input="q"]')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); searchOnline(); }
      });
      const video = body.querySelector('#scan-video');
      if (video) {
        startScanner(video, lookup).catch((e) => {
          st.scanMsg = e.name === 'NotAllowedError'
            ? 'Kein Kamera-Zugriff – erlaub ihn in den Einstellungen oder tipp den Barcode ein.'
            : `Kamera nicht verfügbar (${e.message}). Tipp den Barcode ein.`;
          part('scan-msg', esc(st.scanMsg));
        });
      }
    },
    actions: {
      close: () => closeSheet(),
      tab(el) {
        stopScanner();
        st.tab = el.dataset.tab;
        st.food = null;
        st.newFood = null;
        redraw();
      },
      pickFood(el) {
        st.food = S.foods.find((f) => f.id === el.dataset.id);
        st.grams = 100;
        redraw();
      },
      pickOnline(el) {
        const hit = st.online[+el.dataset.i];
        if (hit.kcal == null) {
          el.querySelector('.fr-macros').innerHTML = '<span class="spinner"></span>';
          return lookup(hit.barcode, hit);
        }
        st.food = rememberFood(hit);
        st.grams = 100;
        redraw();
      },
      searchOnline,
      backFromAmount() {
        st.food = null;
        redraw();
      },
      setGrams(el) {
        st.grams = +el.dataset.g;
        redraw();
      },
      addFood() {
        if (!(st.grams > 0)) return toast('Menge eintragen');
        commit([itemFromFood(st.food, st.grams, st.tab === 'scan' ? 'scan' : 'db')]);
      },
      newFood() {
        st.newFood = { name: st.q, brand: '', barcode: '', kcal: '', p: '', c: '', f: '' };
        redraw();
      },
      cancelNewFood() {
        st.newFood = null;
        redraw();
      },
      saveNewFood() {
        const n = st.newFood;
        const p = num(n.p) ?? 0;
        const c = num(n.c) ?? 0;
        const f = num(n.f) ?? 0;
        if (!n.name.trim()) return toast('Name fehlt');
        const kcal = num(n.kcal) ?? kcalFromMacros(p, c, f);
        st.food = rememberFood({ name: n.name.trim(), brand: n.brand.trim(), barcode: n.barcode, kcal, p, c, f });
        st.newFood = null;
        st.grams = 100;
        redraw();
      },
      lookupCode: () => lookup(st.code),
      saveKey() {
        if (!st.keyDraft.trim().startsWith('sk-')) return toast('Das sieht nicht nach einem API-Key aus (sk-ant-…)');
        setApiKey(st.keyDraft);
        toast('API-Key gespeichert', 'ok');
        redraw();
      },
      async estimate() {
        if (!st.photo || st.photoBusy) return;
        st.photoBusy = true;
        st.photoErr = '';
        redraw();
        try {
          const r = await estimateMeal(st.photo, st.hint);
          st.quick = {
            name: r.name,
            p: r1(r.protein_g),
            c: r1(r.carbs_g),
            f: r1(r.fat_g),
            note: `${r.notes} (Sicherheit: ${r.confidence})`,
            src: 'photo',
          };
          st.tab = 'quick';
        } catch (e) {
          st.photoErr = e.message;
        }
        st.photoBusy = false;
        redraw();
      },
      addQuick() {
        const q = st.quick;
        if (!(q.p > 0 || q.c > 0 || q.f > 0)) return toast('Trag mindestens einen Makro ein');
        commit([quickItem(q.name.trim(), q.p, q.c, q.f, q.src)]);
      },
    },
    inputs: {
      q(el) {
        st.q = el.value;
        st.online = null;
        st.onlineErr = '';
        part('local-results', localResults(st));
        part('online-block', onlineBlock(st));
      },
      grams(el) {
        st.grams = num(el.value) || 0;
        part('amount-live', amountLive(st));
        document.querySelectorAll('[data-action="setGrams"]').forEach((b) => b.classList.toggle('on', +b.dataset.g === st.grams));
      },
      nf(el) {
        st.newFood[el.dataset.f] = el.value;
        part('nf-hint', newFoodHint(st.newFood));
      },
      code(el) { st.code = el.value; },
      hint(el) { st.hint = el.value; },
      apikey(el) { st.keyDraft = el.value; },
      photo(el) {
        const file = el.files?.[0];
        if (!file) return;
        if (st.photoUrl) URL.revokeObjectURL(st.photoUrl);
        st.photo = file;
        st.photoUrl = URL.createObjectURL(file);
        st.photoErr = '';
        redraw();
      },
      quick(el) {
        const k = el.dataset.f;
        st.quick[k] = k === 'name' ? el.value : num(el.value);
        part('quick-kcal', quickKcal(st.quick));
      },
    },
  });
}

function render(st, target) {
  const title = target.kind === 'plan' ? 'ZUM PLAN' : 'ESSEN EINTRAGEN';
  const head = `<div class="sheet-head">
      <div><div class="kicker">${esc(slotName(target))}</div><h3 class="sheet-title">${title}</h3></div>
      <button class="icon-btn" data-action="close" aria-label="Schließen">${icon('x')}</button>
    </div>`;
  if (st.food) return head + amountView(st);
  if (st.newFood) return head + newFoodView(st);
  const tabs = `<div class="tabs">${TABS.map(([id, lbl, ic]) =>
    `<button class="tab ${st.tab === id ? 'on' : ''}" data-action="tab" data-tab="${id}">${icon(ic)}<span>${lbl}</span></button>`).join('')}</div>`;
  const body = { search: searchView, scan: scanView, photo: photoView, quick: quickView }[st.tab](st);
  return head + tabs + body;
}

// ---------- Suche ----------

const foodRow = (f, action, attr) => `<button class="food-row" data-action="${action}" ${attr}>
    <span class="fr-name"><b>${esc(f.name)}</b>${f.brand ? `<small>${esc(f.brand)}</small>` : ''}</span>
    <span class="fr-macros">${f.kcal == null
      ? '<small>Nährwerte<br>antippen</small>'
      : `<b>${fmt(f.kcal)} kcal</b><small>P ${fmt(f.p)} · C ${fmt(f.c)} · F ${fmt(f.f)}</small>`}</span>
  </button>`;

function searchView(st) {
  return `<div class="search-box">${icon('search')}<input type="search" placeholder="Lebensmittel suchen…" value="${esc(st.q)}" data-input="q" enterkeyhint="search" autocomplete="off"></div>
    <div id="local-results">${localResults(st)}</div>
    <div id="online-block">${onlineBlock(st)}</div>
    <button class="btn ghost wide" data-action="newFood">${icon('plus')} Eigenes Lebensmittel anlegen</button>`;
}

function localResults(st) {
  const q = st.q.trim().toLowerCase();
  let list;
  let title;
  if (q) {
    list = S.foods.filter((f) => `${f.name} ${f.brand || ''}`.toLowerCase().includes(q)).slice(0, 30);
    title = 'Deine Bibliothek';
  } else {
    list = recentFoods(8);
    title = 'Zuletzt gegessen';
    if (!list.length) { list = S.foods.slice(0, 12); title = 'Basics'; }
  }
  if (!list.length) return '<p class="fine">Nicht in deiner Bibliothek.</p>';
  return `<div class="list-title">${title} <small>pro 100 g</small></div>${list.map((f) => foodRow(f, 'pickFood', `data-id="${f.id}"`)).join('')}`;
}

function onlineBlock(st) {
  if (st.loading) return '<div class="loading"><span class="spinner"></span> Suche in Open Food Facts…</div>';
  if (st.onlineErr) return `<div class="note err">${esc(st.onlineErr)}</div>`;
  if (st.online) {
    if (!st.online.length) return '<p class="fine">Online nichts gefunden – leg es einfach selbst an.</p>';
    return `<div class="list-title">Open Food Facts <small>pro 100 g</small></div>${st.online.map((f, i) => foodRow(f, 'pickOnline', `data-i="${i}"`)).join('')}`;
  }
  if (st.q.trim().length >= 2) {
    return `<button class="btn blue wide" data-action="searchOnline">${icon('search')} „${esc(st.q.trim())}“ online suchen</button>`;
  }
  return '';
}

// ---------- Menge ----------

function amountView(st) {
  const f = st.food;
  return `<button class="link-btn" data-action="backFromAmount">${icon('left')} zurück</button>
    <div class="amount-food">
      <b>${esc(f.name)}</b>${f.brand ? `<small>${esc(f.brand)}</small>` : ''}
      <span class="per100">pro 100 g: ${fmt(f.kcal)} kcal · P ${fmt(f.p, 1)} · C ${fmt(f.c, 1)} · F ${fmt(f.f, 1)}</span>
    </div>
    <label class="field"><span>Menge</span><div class="input-unit">${numInput({ value: st.grams, name: 'grams', cls: 'xl' })}<em>g</em></div></label>
    <div class="chips">${[25, 50, 100, 150, 200, 250, 300].map((g) =>
      `<button class="chip ${st.grams === g ? 'on' : ''}" data-action="setGrams" data-g="${g}">${g} g</button>`).join('')}</div>
    <div class="live" id="amount-live">${amountLive(st)}</div>
    <button class="btn primary big wide" data-action="addFood">${icon('plus')} HINZUFÜGEN</button>`;
}

function amountLive(st) {
  const it = itemFromFood(st.food, st.grams || 0);
  return `<div class="live-kcal">${fmt(it.kcal)}<small>kcal</small></div>
    <div class="live-macros"><span class="m-p">P ${fmt(it.p, 1)} g</span><span class="m-c">C ${fmt(it.c, 1)} g</span><span class="m-f">F ${fmt(it.f, 1)} g</span></div>`;
}

// ---------- Eigenes Lebensmittel ----------

function newFoodHint(n) {
  const k = kcalFromMacros(num(n.p), num(n.c), num(n.f));
  return num(n.kcal) == null ? `Ohne kcal-Angabe rechne ich aus den Makros: <b>${fmt(k)} kcal</b>` : '';
}

function newFoodView(st) {
  const n = st.newFood;
  const field = (f, lbl, ph, cls = '', mode = 'decimal') =>
    `<label class="field ${cls}"><span>${lbl}</span><input class="${mode === 'text' ? 'text' : 'num'}" type="text" inputmode="${mode}" value="${esc(n[f])}" placeholder="${ph}" data-input="nf" data-f="${f}"></label>`;
  return `<button class="link-btn" data-action="cancelNewFood">${icon('left')} zurück</button>
    <h4 class="sub-title">Neues Lebensmittel <small>Werte pro 100 g (steht auf der Packung)</small></h4>
    ${n.barcode ? `<p class="fine">Barcode ${esc(n.barcode)} – wird mitgespeichert, beim nächsten Scan ist es sofort da.</p>` : ''}
    ${field('name', 'Name', 'z.B. Proteinpudding', '', 'text')}
    ${field('brand', 'Marke (optional)', 'z.B. Ehrmann', '', 'text')}
    <div class="macro-inputs four">
      ${field('kcal', 'kcal', 'auto')}
      ${field('p', 'Protein', 'g', 'm-p')}
      ${field('c', 'Carbs', 'g', 'm-c')}
      ${field('f', 'Fett', 'g', 'm-f')}
    </div>
    <p class="fine" id="nf-hint">${newFoodHint(n)}</p>
    <button class="btn primary big wide" data-action="saveNewFood">${icon('check')} SPEICHERN & WEITER</button>`;
}

// ---------- Scan ----------

function scanView(st) {
  return `<div class="scan-box">
      <video id="scan-video" playsinline muted autoplay></video>
      <div class="scan-frame"><i></i></div>
    </div>
    <p class="note" id="scan-msg">${esc(st.scanMsg || 'Halte den Barcode in den Rahmen.')}</p>
    <div class="row gap">
      <input class="num grow" type="text" inputmode="numeric" placeholder="Barcode eintippen" value="${esc(st.code)}" data-input="code">
      <button class="btn blue" data-action="lookupCode">Suchen</button>
    </div>
    <p class="fine">Produktdaten von Open Food Facts – der freien Lebensmitteldatenbank.</p>`;
}

// ---------- Foto ----------

function photoView(st) {
  if (!getApiKey()) {
    return `<div class="note">
        ${icon('key')}
        <div>Für die Foto-Schätzung nutzt die App <b>Claude</b> von Anthropic. Dafür brauchst du einen eigenen API-Key:
        <b>console.anthropic.com</b> → „API Keys“ → „Create Key“. Kostet grob 1–4 Cent pro Foto. Der Key bleibt nur auf deinem Handy.</div>
      </div>
      <label class="field"><span>API-Key</span><input class="text" type="password" autocomplete="off" placeholder="sk-ant-…" data-input="apikey"></label>
      <button class="btn primary wide" data-action="saveKey">${icon('check')} KEY SPEICHERN</button>`;
  }
  return `<label class="photo-drop ${st.photoUrl ? 'has' : ''}">
      <input type="file" accept="image/*" data-input="photo" hidden>
      ${st.photoUrl ? `<img src="${st.photoUrl}" alt="Dein Essensfoto">` : `${icon('camera')}<b>FOTO MACHEN</b><small>oder aus der Galerie wählen</small>`}
    </label>
    <label class="field"><span>Hinweis (optional)</span><input class="text" type="text" placeholder="z.B. 200 g Reis, 1 Hähnchenbrust" value="${esc(st.hint)}" data-input="hint"></label>
    ${st.photoErr ? `<div class="note err">${esc(st.photoErr)}</div>` : ''}
    <button class="btn primary big wide" data-action="estimate" ${!st.photo || st.photoBusy ? 'disabled' : ''}>
      ${st.photoBusy ? '<span class="spinner"></span> CLAUDE SCHÄTZT…' : `${icon('sparkle')} MAKROS SCHÄTZEN`}
    </button>
    <p class="fine">Die Schätzung landet im Makro-Formular – dort kannst du sie vor dem Eintragen anpassen.</p>`;
}

// ---------- Schnelle Makros ----------

function quickKcal(q) {
  return `<div class="live-kcal">${fmt(kcalFromMacros(q.p, q.c, q.f))}<small>kcal</small></div>
    <div class="formula">P ${fmt(q.p || 0, 1)}×4 + C ${fmt(q.c || 0, 1)}×4 + F ${fmt(q.f || 0, 1)}×9</div>`;
}

function quickView(st) {
  const q = st.quick;
  const m = (f, lbl, cls) => `<label class="field ${cls}"><span>${lbl}</span><div class="input-unit">${numInput({ value: q[f], name: 'quick', attrs: `data-f="${f}"` })}<em>g</em></div></label>`;
  return `${q.note ? `<div class="note ai">${icon('sparkle')}<span>${esc(q.note)}</span></div>` : ''}
    <label class="field"><span>Name (optional)</span><input class="text" type="text" placeholder="z.B. Döner, Restaurant…" value="${esc(q.name)}" data-input="quick" data-f="name"></label>
    <div class="macro-inputs">${m('p', 'Protein', 'm-p')}${m('c', 'Carbs', 'm-c')}${m('f', 'Fett', 'm-f')}</div>
    <div class="live" id="quick-kcal">${quickKcal(q)}</div>
    <button class="btn primary big wide" data-action="addQuick">${icon('plus')} EINTRAGEN</button>`;
}
