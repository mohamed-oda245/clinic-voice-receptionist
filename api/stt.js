// POST /api/stt  (audio body, ?lang=ar)  ->  { text }
//
// Optional server-side transcription for browsers without the Web Speech API
// (Firefox, and some Android WebViews). It needs GROQ_API_KEY in the
// environment; with no key the route answers 501 and the page keeps using the
// browser's own speech recognition instead. The page works without this route.

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3';

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 8 * 1024 * 1024) {
        reject(new Error('audio too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    res.status(501).json({ error: 'no_stt_key', hint: 'set GROQ_API_KEY to enable server transcription' });
    return;
  }
  try {
    const buf = await readBody(req);
    if (!buf || buf.length < 1200) {
      res.status(200).json({ text: '' });
      return;
    }
    const type = String(req.headers['content-type'] || 'audio/webm').split(';')[0];
    const ext = type.includes('wav') ? 'wav' : type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'mp4' : 'webm';
    const lang = String((req.query && req.query.lang) || 'ar').slice(0, 5);
    const form = new FormData();
    form.append('file', new Blob([buf], { type }), 'speech.' + ext);
    form.append('model', MODEL);
    form.append('language', lang.slice(0, 2));
    form.append('response_format', 'json');
    const r = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key },
      body: form,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      res.status(200).json({ text: '', error: (data && data.error && data.error.message) || 'stt failed' });
      return;
    }
    res.status(200).json({ text: String(data.text || '').trim() });
  } catch (e) {
    res.status(200).json({ text: '', error: String(e.message || e) });
  }
};
