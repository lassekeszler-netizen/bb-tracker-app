// Barcode-Scanner über die Handykamera. Android/Chrome hat einen eingebauten
// BarcodeDetector; iPhone/Safari nicht – dort wird ZXing nachgeladen.

const ZXING_URL = 'https://unpkg.com/@zxing/library@0.23.0/umd/index.min.js';
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

let stream = null;
let reader = null;
let timer = null;
let running = false;
let generation = 0; // verhindert, dass ein alter Start nach stopScanner() noch die Kamera öffnet

function loadZxing() {
  if (window.ZXing) return Promise.resolve(window.ZXing);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = ZXING_URL;
    s.onload = () => resolve(window.ZXing);
    s.onerror = () => reject(new Error('Scanner konnte nicht geladen werden (offline?).'));
    document.head.appendChild(s);
  });
}

async function nativeDetector() {
  if (!('BarcodeDetector' in window)) return null;
  try {
    const supported = await window.BarcodeDetector.getSupportedFormats();
    return supported.includes('ean_13') ? new window.BarcodeDetector({ formats: FORMATS.filter((f) => supported.includes(f)) }) : null;
  } catch {
    return null;
  }
}

/** Startet die Kamera im <video> und ruft onCode(code) beim ersten Treffer auf. */
export async function startScanner(video, onCode) {
  stopScanner();
  const gen = ++generation;
  running = true;
  const stale = () => gen !== generation || !running;
  const hit = (code) => {
    if (stale()) return;
    stopScanner();
    navigator.vibrate?.(60);
    onCode(code);
  };

  const detector = await nativeDetector();
  if (stale()) return;
  if (detector) {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (stale()) { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
    video.srcObject = stream;
    await video.play();
    const loop = async () => {
      if (stale()) return;
      try {
        const codes = await detector.detect(video);
        if (codes.length) return hit(codes[0].rawValue);
      } catch { /* Frame noch nicht bereit */ }
      timer = setTimeout(loop, 120);
    };
    loop();
    return;
  }

  const ZXing = await loadZxing();
  if (stale()) return;
  const hints = new Map();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [
    ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E,
  ]);
  reader = new ZXing.BrowserMultiFormatReader(hints, 150);
  await reader.decodeFromConstraints({ video: { facingMode: 'environment' }, audio: false }, video, (result) => {
    if (result) hit(result.getText());
  });
}

export function stopScanner() {
  running = false;
  generation++;
  clearTimeout(timer);
  try { reader?.reset(); } catch { /* schon gestoppt */ }
  reader = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}
