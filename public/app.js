// Voice front end for the clinic receptionist engine.
//
// Speech in: the browser's own recogniser (Chrome, Edge, Android, Safari 14.1+).
// Speech out: the browser's own Arabic voice. No API keys, no per-minute bill.
// The conversation itself is the scripted engine behind /api/reply, so the
// guardrails that pass the test suite are the same ones this page talks to.

const $ = (id) => document.getElementById(id);
const statusEl = $('status');
const callBtn = $('callBtn');
const hangBtn = $('hangBtn');
const liveEl = $('live');
const summaryEl = $('summary');
const summaryBody = $('summaryBody');
const inputEl = $('textInput');
const sendBtn = $('sendBtn');
const hintEl = $('hint');
const againBtn = $('againBtn');

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis || null;

// Mirrors lib/cost.js; refreshed from /api/rates on load.
let rates = { voiceAgentPerMinute: 0.075, telephonyInboundPerMinute: 0.0085, numberPerMonth: 1.15 };

let sessionId = null;
let inCall = false;
let listening = false;
let speaking = false;
let rec = null;
let startedAt = 0;
let turns = 0;
let transcript = [];
let lastBooking = null;
let lastCallback = null;
let lastTransfer = null;
let voice = null;
let busy = false;

fetch('/api/rates')
  .then((r) => r.json())
  .then((d) => {
    if (d && typeof d.voiceAgentPerMinute === 'number') rates = d;
  })
  .catch(() => {});

function setStatus(text) {
  statusEl.textContent = text;
}

function pickVoice() {
  if (!synth) return null;
  const vs = synth.getVoices() || [];
  const ar = vs.filter((v) => /^ar/i.test(v.lang));
  return (
    ar.find((v) => /ar[-_]EG/i.test(v.lang)) ||
    ar.find((v) => /ar[-_]SA/i.test(v.lang)) ||
    ar[0] ||
    null
  );
}

if (synth) {
  voice = pickVoice();
  synth.addEventListener('voiceschanged', () => {
    voice = pickVoice();
  });
}

function cleanForSpeech(text) {
  return String(text)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
    .replace(/[•✅👤🦷📍📅🙏😊]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function speak(text) {
  return new Promise((resolve) => {
    const clean = cleanForSpeech(text);
    if (!synth || !clean) {
      resolve();
      return;
    }
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = voice ? voice.lang : 'ar-EG';
    if (voice) u.voice = voice;
    u.rate = 1;
    u.pitch = 1;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      speaking = false;
      resolve();
    };
    u.onend = finish;
    u.onerror = finish;
    speaking = true;
    synth.speak(u);
    // Some mobile browsers never fire onend for long strings.
    setTimeout(finish, Math.min(30000, 2500 + clean.length * 90));
  });
}

async function sayAll(replies) {
  for (const r of replies || []) {
    if (!inCall) return;
    addBubble(r, 'bot');
    await speak(r);
  }
}

function addBubble(text, who) {
  const div = document.createElement('div');
  div.className = 'bubble ' + (who === 'me' ? 'me' : 'bot');
  div.textContent = text;
  liveEl.appendChild(div);
  liveEl.scrollTop = liveEl.scrollHeight;
  transcript.push({ who, text });
}

async function send(text, opts = {}) {
  const clean = String(text || '').trim();
  if (!clean || busy) return;
  busy = true;
  if (!opts.silent) addBubble(clean, 'me');
  setStatus('بسمعك... لحظة');
  try {
    const r = await fetch('/api/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, text: clean }),
    });
    const data = await r.json();
    if (data.booking) lastBooking = data.booking;
    if (data.callback) lastCallback = data.callback;
    if (Array.isArray(data.transfers) && data.transfers.length) {
      lastTransfer = data.transfers[data.transfers.length - 1];
    }
    if (typeof data.turns === 'number') turns = data.turns;
    busy = false;
    await sayAll(data.replies);
    if (inCall) {
      setStatus('اتفضل، أنا سامعك');
      listen();
    } else {
      setStatus('دوس على الزرار واتكلم مع الاستقبال');
    }
  } catch (e) {
    busy = false;
    addBubble('معلش، النت قطع لحظة. جرب تاني.', 'bot');
    if (inCall) listen();
  }
}

function stopRec() {
  listening = false;
  if (rec) {
    try {
      rec.onend = null;
      rec.stop();
    } catch (e) {}
    rec = null;
  }
}

function listen() {
  if (!inCall || listening || speaking || busy || !SR) return;
  const r = new SR();
  r.lang = 'ar-EG';
  r.continuous = false;
  r.interimResults = true;
  r.maxAlternatives = 1;
  rec = r;
  listening = true;
  r.onresult = (e) => {
    let finalText = '';
    let interim = '';
    for (let i = 0; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) finalText += res[0].transcript;
      else interim += res[0].transcript;
    }
    if (interim) setStatus('بسمعك: ' + interim);
    if (finalText.trim()) {
      listening = false;
      try {
        r.stop();
      } catch (e) {}
      send(finalText.trim());
    }
  };
  r.onerror = (e) => {
    listening = false;
    const err = e && e.error;
    if (err === 'not-allowed' || err === 'service-not-allowed') {
      setStatus('المتصفح مش سامح بالميكروفون. اسمح بالميك من إعدادات الموقع، أو اكتب رسالتك تحت.');
      hintEl.textContent = 'الميكروفون مقفول. اكتب رسالتك في الخانة فوق وهيتم الرد عليها صوتياً.';
    } else if (err === 'no-speech' || err === 'aborted') {
      setStatus('مش سامع. اتكلم أقرب شوية من الميك.');
    } else {
      setStatus('حصلت مشكلة في الصوت. جرب تاني أو اكتب رسالتك.');
    }
  };
  r.onend = () => {
    listening = false;
    if (inCall && !speaking && !busy) setTimeout(() => listen(), 260);
  };
  try {
    r.start();
    setStatus('اتفضل، أنا سامعك');
  } catch (e) {
    listening = false;
  }
}

function startCall() {
  if (inCall) return;
  sessionId = (crypto && crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random();
  inCall = true;
  startedAt = Date.now();
  turns = 0;
  transcript = [];
  lastBooking = null;
  lastCallback = null;
  lastTransfer = null;
  liveEl.textContent = '';
  summaryEl.hidden = true;
  callBtn.classList.add('on');
  callBtn.hidden = true;
  hangBtn.hidden = false;
  if (!SR) {
    setStatus('المتصفح ده مش بيدعم التعرف على الكلام. اكتب رسالتك تحت وهيتم الرد عليها صوتياً.');
    hintEl.textContent = 'متصفحك مش بيدعم الصوت. اكتب رسالتك في الخانة فوق.';
  } else {
    setStatus('بسمعك...');
  }
  send('مرحبا', { silent: true });
}

function hangUp() {
  if (!inCall) return;
  inCall = false;
  stopRec();
  if (synth) synth.cancel();
  speaking = false;
  busy = false;
  callBtn.classList.remove('on');
  callBtn.hidden = false;
  hangBtn.hidden = true;
  setStatus('انتهت المكالمة. تحت ملخص المكالمة.');
  showSummary();
}

function showSummary() {
  summaryBody.textContent = '';
  const seconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

  if (lastBooking) {
    const card = document.createElement('div');
    card.className = 'card';
    const ref = document.createElement('div');
    ref.className = 'ref';
    ref.textContent = 'رقم الحجز: ' + lastBooking.ref;
    card.appendChild(ref);
    [
      ['الخدمة', lastBooking.service],
      ['الفرع', lastBooking.branch],
      ['اليوم', lastBooking.day],
      ['الساعة', lastBooking.time],
      ['الاسم', lastBooking.name],
    ].forEach(([k, v]) => {
      if (!v) return;
      const row = document.createElement('div');
      row.className = 'row';
      const a = document.createElement('span');
      a.textContent = k;
      const b = document.createElement('span');
      b.textContent = String(v);
      row.appendChild(a);
      row.appendChild(b);
      card.appendChild(row);
    });
    summaryBody.appendChild(card);
  } else if (lastCallback) {
    const card = document.createElement('div');
    card.className = 'card';
    const ref = document.createElement('div');
    ref.className = 'ref';
    ref.textContent = 'طلب مكالمة: ' + lastCallback.ref;
    card.appendChild(ref);
    const row = document.createElement('div');
    row.className = 'row';
    row.textContent = 'الفريق هيكلم ' + (lastCallback.name || '') + ' على ' + (lastCallback.phone || '');
    card.appendChild(row);
    summaryBody.appendChild(card);
  }

  if (lastTransfer) {
    const card = document.createElement('div');
    card.className = 'card';
    const ref = document.createElement('div');
    ref.className = 'ref';
    ref.textContent = 'طلب تحويل: ' + lastTransfer.ref;
    card.appendChild(ref);
    [
      ['الاسم', lastTransfer.name],
      ['الموبايل', lastTransfer.phone],
      ['السبب', lastTransfer.reason],
      ['الوقت', lastTransfer.at ? new Date(lastTransfer.at).toLocaleString('ar-EG') : ''],
    ].forEach(([k, v]) => {
      if (!v) return;
      const row = document.createElement('div');
      row.className = 'row';
      const a = document.createElement('span');
      a.textContent = k;
      const b = document.createElement('span');
      b.textContent = String(v);
      row.appendChild(a);
      row.appendChild(b);
      card.appendChild(row);
    });
    const note = document.createElement('div');
    note.className = 'row';
    note.textContent = 'التحويل متسجل هنا؛ العرض التجريبي مش بيحوّل على خط حقيقي.';
    card.appendChild(note);
    summaryBody.appendChild(card);
  }

  const minutes = seconds / 60;
  const perMinute = rates.voiceAgentPerMinute + rates.telephonyInboundPerMinute;
  const estimate = minutes * perMinute;

  const cost = document.createElement('div');
  cost.className = 'cost';
  const lines = [
    ['مدة المكالمة', seconds + ' ثانية'],
    ['عدد الردود', String(turns)],
    ['تكلفة العرض التجريبي', '$0.00 (صوت المتصفح والمحرك المكتوب، من غير أي مفتاح API)'],
    [
      'نفس المكالمة على ستاك التشغيل',
      '$' + estimate.toFixed(3) + ' (‏$' + perMinute.toFixed(3) + ' للدقيقة × ' + minutes.toFixed(2) + ' دقيقة)',
    ],
    ['مصدر السعر', 'Deepgram Voice Agent $0.075/دقيقة + Twilio inbound $0.0085/دقيقة، أسعار قوائم يوم 6 ديسمبر 2026'],
  ];
  lines.forEach(([k, v]) => {
    const p = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = k + ': ';
    p.appendChild(b);
    p.appendChild(document.createTextNode(v));
    cost.appendChild(p);
  });
  summaryBody.appendChild(cost);

  if (transcript.length) {
    const t = document.createElement('div');
    t.className = 'transcript';
    transcript.forEach((line) => {
      const s = document.createElement('span');
      s.className = 't';
      const b = document.createElement('b');
      b.textContent = (line.who === 'me' ? 'العميل: ' : 'الاستقبال: ');
      s.appendChild(b);
      s.appendChild(document.createTextNode(line.text));
      t.appendChild(s);
    });
    summaryBody.appendChild(t);
  }

  summaryEl.hidden = false;
  summaryEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

callBtn.addEventListener('click', startCall);
hangBtn.addEventListener('click', hangUp);
againBtn.addEventListener('click', () => {
  summaryEl.hidden = true;
  startCall();
});
sendBtn.addEventListener('click', () => {
  const v = inputEl.value;
  inputEl.value = '';
  if (!v.trim()) return;
  if (!sessionId) {
    sessionId = (crypto && crypto.randomUUID && crypto.randomUUID()) || String(Date.now());
    inCall = true;
    startedAt = Date.now();
  }
  send(v.trim());
});
inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendBtn.click();
});
window.addEventListener('beforeunload', () => {
  if (synth) synth.cancel();
});
