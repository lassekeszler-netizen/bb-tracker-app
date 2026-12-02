// Foto → Makros: schickt das Essensfoto an Claude (Anthropic API) und bekommt
// eine Schätzung als JSON zurück. Der API-Key liegt nur lokal auf dem Handy.
import { getApiKey } from '../store.js';

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.16.0/+esm';

const SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Kurze deutsche Bezeichnung der Mahlzeit' },
    protein_g: { type: 'number' },
    carbs_g: { type: 'number' },
    fat_g: { type: 'number' },
    confidence: { type: 'string', enum: ['niedrig', 'mittel', 'hoch'] },
    notes: { type: 'string', description: 'Welche Komponenten und Mengen angenommen wurden, max. 1 Satz' },
  },
  required: ['name', 'protein_g', 'carbs_g', 'fat_g', 'confidence', 'notes'],
  additionalProperties: false,
};

const PROMPT =
  'Du bist Ernährungsexperte für Bodybuilder. Schätze anhand des Fotos die Makronährstoffe ' +
  '(Protein, Kohlenhydrate, Fett in Gramm) für die komplette sichtbare Portion. Schätze die ' +
  'Mengen realistisch anhand von Teller-, Besteck- und Verpackungsgrößen.';

async function toJpegBase64(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82).split(',')[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function estimateMeal(file, hint = '') {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Hinterleg zuerst deinen Anthropic API-Key.');
  const { default: Anthropic } = await import(SDK_URL);
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const data = await toJpegBase64(file);

  let res;
  try {
    res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
          { type: 'text', text: hint ? `${PROMPT}\nHinweis vom Nutzer: ${hint}` : PROMPT },
        ],
      }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('API-Key ungültig – prüf ihn in den Settings.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Zu viele Anfragen – kurz warten und nochmal.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Keine Verbindung zu Claude – bist du online?');
    if (e instanceof Anthropic.APIError) throw new Error(`Claude-Fehler (${e.status ?? '?'}): ${e.message}`);
    throw e;
  }

  if (res.stop_reason === 'refusal') throw new Error('Claude konnte dieses Foto nicht auswerten.');
  const text = res.content.find((b) => b.type === 'text')?.text;
  if (!text) throw new Error('Keine Schätzung erhalten – nochmal probieren.');
  return JSON.parse(text);
}
