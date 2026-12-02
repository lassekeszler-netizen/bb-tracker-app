// Open Food Facts (https://world.openfoodfacts.org): offene, kostenlose
// Lebensmitteldatenbank mit Millionen Barcodes – ohne Account oder API-Key.
// Werte werden auf 100 g normiert. Gesucht wird über search.openfoodfacts.org
// (die alte cgi/search.pl erlaubt keine Browser-Anfragen); Nährwerte fehlen
// dort teils und werden dann beim Antippen über den Barcode nachgeladen.

const BASE = 'https://world.openfoodfacts.org';
const SEARCH = 'https://search.openfoodfacts.org/search';
const FIELDS = 'code,product_name,product_name_de,brands,nutriments';

async function getJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Open Food Facts antwortet nicht (${res.status}).`);
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Open Food Facts braucht zu lange – später nochmal probieren.');
    if (e instanceof SyntaxError) throw new Error('Open Food Facts ist gerade überlastet – kurz warten.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

const n = (v) => (v == null || v === '' ? null : Number(v));

/** Marke aus "Ehrmann, Müller" oder ["xx:gutes-land"] → "Ehrmann" / "gutes land". */
function brandName(b) {
  const s = Array.isArray(b) ? b[0] : String(b || '').split(',')[0];
  return String(s || '').replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim();
}

/** Produkt → Lebensmittel; kcal ist null, wenn keine Nährwerte vorliegen. */
function parse(p) {
  const name = String(p.product_name_de || p.product_name || '').trim();
  if (!name) return null;
  const nu = p.nutriments || {};
  let kcal = n(nu['energy-kcal_100g']);
  if (kcal == null && nu.energy_100g != null) kcal = n(nu.energy_100g) / 4.184;
  if (kcal != null && Number.isNaN(kcal)) kcal = null;
  return {
    name,
    brand: brandName(p.brands),
    barcode: p.code || '',
    kcal,
    p: n(nu.proteins_100g) || 0,
    c: n(nu.carbohydrates_100g) || 0,
    f: n(nu.fat_100g) || 0,
  };
}

/** Produkt per Barcode; liefert auch Produkte ohne Nährwerte (kcal = null). */
export async function byBarcode(code) {
  const data = await getJson(`${BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  return data.status === 1 && data.product ? parse({ ...data.product, code }) : null;
}

export async function search(query) {
  // Sonderzeichen würden als Suchsyntax interpretiert.
  const clean = query.replace(/[:"()[\]{}^~*?\\/+!&|-]/g, ' ').trim();
  const url = (q) => `${SEARCH}?${new URLSearchParams({ q, page_size: '20', langs: 'de', fields: FIELDS })}`;
  // Erst alle Wörter (deutsche Produkte, dann weltweit), sonst irgendeins der Wörter.
  let hits = (await getJson(url(`${clean} countries:"en:germany"`))).hits || [];
  if (hits.length < 5) hits = hits.concat((await getJson(url(clean))).hits || []);
  const words = clean.split(/\s+/).filter(Boolean);
  if (hits.length < 5 && words.length > 1) {
    hits = hits.concat((await getJson(url(`(${words.join(' OR ')}) countries:"en:germany"`))).hits || []);
  }
  const seen = new Set();
  return hits.map(parse).filter((f) => f && f.barcode && !seen.has(f.barcode) && seen.add(f.barcode));
}
