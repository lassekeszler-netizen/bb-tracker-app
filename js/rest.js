// Pausen-Timer: schwebende Pille über der Navigation, piept & vibriert am Ende.
import { S } from './store.js';
import { icon } from './icons.js';
import { fmtDuration } from './util.js';

let rest = null; // { end, total }
let audio = null;
let doneUntil = 0;

function unlockAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* kein Audio */ }
}

function beep() {
  if (!audio) return;
  [0, 0.22, 0.44].forEach((t, i) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = i === 2 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, audio.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18);
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + t);
    o.stop(audio.currentTime + t + 0.2);
  });
}

export function startRest(sec = S.goals.restSec) {
  unlockAudio();
  rest = { end: Date.now() + sec * 1000, total: sec };
  doneUntil = 0;
  draw();
}

export const restActions = {
  restAdd: () => { if (rest) { rest.end += 15000; rest.total += 15; draw(); } return false; },
  restSub: () => { if (rest) { rest.end -= 15000; draw(); } return false; },
  restStop: () => { rest = null; doneUntil = 0; draw(); return false; },
  restStart: () => { startRest(); return false; },
};

let mode = 'off';

function draw() {
  const el = document.getElementById('rest');
  const now = Date.now();
  if (rest && now >= rest.end) {
    rest = null;
    doneUntil = now + 2500;
    beep();
    navigator.vibrate?.([200, 100, 200]);
  }
  const next = rest ? 'run' : now < doneUntil ? 'done' : 'off';
  if (next !== mode) {
    // Nur beim Moduswechsel neu aufbauen, damit Buttons beim Tippen stehen bleiben.
    mode = next;
    el.hidden = mode === 'off';
    el.className = `rest ${mode}`;
    el.innerHTML = mode === 'run'
      ? `<div class="rest-ring">${icon('timer')}</div>
        <div class="rest-time"><small>PAUSE</small><b></b></div>
        <button class="rest-btn" data-action="restSub" aria-label="15 Sekunden weniger">−15</button>
        <button class="rest-btn" data-action="restAdd" aria-label="15 Sekunden mehr">+15</button>
        <button class="rest-btn x" data-action="restStop" aria-label="Pause beenden">${icon('x')}</button>`
      : mode === 'done' ? `<span class="rest-go">GO! ${icon('bolt')}</span>` : '';
  }
  if (rest) {
    const left = (rest.end - now) / 1000;
    el.querySelector('.rest-time b').textContent = fmtDuration(left);
    el.querySelector('.rest-ring').style.setProperty('--p', Math.max(0, Math.min(1, left / rest.total)));
  }
}

setInterval(() => { if (rest || doneUntil) draw(); }, 250);
