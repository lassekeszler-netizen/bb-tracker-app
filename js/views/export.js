// Sheet "Excel-Export": baut die 8-Wochen-Datei und bietet Teilen / Herunterladen an.
import { closeSheet, drawSheet, openSheet, toast } from '../ui.js';
import { icon } from '../icons.js';
import { addDays, esc, isoWeek, shortDate } from '../util.js';
import { WEEKS, buildWorkbook } from '../services/excel.js';

const SHEETS = [
  ['Übersicht', 'alle Kennzahlen Woche für Woche', 'blue'],
  ['Tage', 'Morning Check & Tagesbilanz', 'lime'],
  ['Training', 'jede Einheit vs. Vorwoche', 'pink'],
  ['Sätze', 'jeder Satz mit kg & Wdh', 'violet'],
  ['Ernährung', 'alles, was du gegessen hast', 'orange'],
  ['Check-ins', 'deine Wochennotizen', 'cyan'],
];

export function openExcelExport(endWeek) {
  const from = addDays(endWeek, -(WEEKS - 1) * 7);
  const st = { alive: true, busy: true, file: null, err: '' };

  async function build() {
    st.busy = true;
    st.err = '';
    drawSheet();
    try {
      const { blob, name } = await buildWorkbook(endWeek);
      st.file = new File([blob], name, { type: blob.type });
    } catch (e) {
      console.error(e);
      st.err = e.message || 'Excel konnte nicht erstellt werden.';
    }
    st.busy = false;
    if (st.alive) drawSheet();
  }

  const canShare = () => !!st.file && !!navigator.canShare?.({ files: [st.file] });

  openSheet({
    render: () => `<div class="sheet-head">
        <div><div class="kicker">KW ${isoWeek(from)} – KW ${isoWeek(endWeek)} · ${shortDate(from)} – ${shortDate(addDays(endWeek, 6))}</div><h3 class="sheet-title">EXCEL · ${WEEKS} WOCHEN</h3></div>
        <button class="icon-btn" data-action="close" aria-label="Schließen">${icon('x')}</button>
      </div>
      <div class="xl-sheets">${SHEETS.map(([n, d, c]) => `<div class="xl-sheet c-${c}"><b>${n}</b><small>${d}</small></div>`).join('')}</div>
      ${st.busy ? '<div class="loading"><span class="spinner"></span> Excel wird erstellt…</div>' : ''}
      ${st.err ? `<div class="note err">${esc(st.err)}</div><button class="btn ghost wide" data-action="retry">Nochmal versuchen</button>` : ''}
      ${st.file ? `<p class="fine">${icon('check')} <b>${esc(st.file.name)}</b> ist fertig.</p>
        ${canShare() ? `<button class="btn primary big wide" data-action="share">${icon('share')} TEILEN / SPEICHERN</button>` : ''}
        <button class="btn ${canShare() ? 'ghost' : 'primary big'} wide" data-action="download">${icon('download')} HERUNTERLADEN</button>
        <p class="fine">Tipp fürs iPhone: Bei „Teilen“ → „In Dateien sichern“ wählen. Dann liegt die Excel in der Dateien-App und lässt sich mit Excel oder Numbers öffnen.</p>` : ''}`,
    actions: {
      close: () => closeSheet(),
      retry: () => build(),
      async share() {
        try {
          await navigator.share({ files: [st.file], title: st.file.name });
        } catch (e) {
          if (e.name !== 'AbortError') toast('Teilen klappt hier nicht – nimm „Herunterladen“', 'err');
        }
      },
      download() {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(st.file);
        a.download = st.file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      },
    },
    onClose: () => { st.alive = false; },
  });
  build();
}
