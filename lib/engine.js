// Conversation engine for the the5vs clinic demo bot.
// Shared by the web prototype (api/chat.js) and the WhatsApp adapter (api/whatsapp.js).
// Pure logic, no I/O: handleMessage(session, text) -> { session, replies: string[] }

const { clinic } = require('./clinic');

// The booking conversation is data, not prose buried in the flow. The order of
// turns lives in BOOKING_STEPS, so changing the shape of the call (asking for a
// phone number before offering a slot, confirming identity first, and so on) is
// a change to this list plus the ask function for that step, not a rewrite of
// handleFlow. Every step name here must have a matching ask function.
//
// Gender rule: never assume the caller's gender. Every reply must read correctly
// for any caller, so no masculine or feminine second-person forms, no "بيك",
// no "قولي", no "حابب", no "عايز", and no guessing from a voice. Past-tense and
// nominal forms that are written the same for both are the safe default, and a
// name the caller gives is the only thing that may change how they are addressed.
const BOOKING_STEPS = ['service', 'branch', 'day', 'time', 'name', 'confirm'];

function nextFlow(step) {
  const i = BOOKING_STEPS.indexOf(step);
  return i === -1 ? null : BOOKING_STEPS[i + 1] || null;
}

const AR_RE = /[\u0600-\u06FF]/;

function isArabic(text) {
  return false;  // deliberate break: the engine answers English to Arabic callers, for the CI red check
}

function norm(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

// A name field takes names. Relative-time words and questions are not names: ask once,
// then take what arrives so nobody gets stuck. Whole tokens only, so a name that contains
// one of these words is still accepted.
const NOT_NAME_WORDS = ['امبارح', 'امس', 'بعد', 'قبل', 'يوم', 'اسبوع', 'شهر', 'سنه', 'ساعه', 'دقيقه',
  'yesterday', 'today', 'tomorrow', 'tonight', 'ago', 'since', 'week', 'month', 'year', 'hour', 'minute'];
// Day names are the answer to the day step, never a name: "الخميس" was taken as a
// name and the call went out as "أهلاً يا الخميس". A day name on its own is rejected
// outright; inside a longer name ("أحمد الخميس") it is left alone, because that is a
// real surname.
const DAY_WORDS = ['السبت', 'الاحد', 'الأحد', 'الاثنين', 'الاتنين', 'الثلاثاء', 'الاربع', 'الأربع',
  'الاربعاء', 'الأربعاء', 'الخميس', 'الجمعة', 'saturday', 'sunday', 'monday', 'tuesday', 'wednesday',
  'thursday', 'friday', 'sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
function nameTokens(s) {
  return norm(s).split(/[^a-z0-9\u0600-\u06FF]+/).filter(Boolean);
}
function looksLikeName(s) {
  const t = String(s || '').trim();
  if (t.length < 2 || t.length > 40) return false;
  if (/[0-9\u0660-\u0669]/.test(t)) return false;
  // A single letter is a typo or a keypress, not a name.
  if (t.replace(/\s+/g, '').length < 2) return false;
  if (DAY_WORDS.some((w) => norm(w) === norm(t))) return false;
  if (questionish(t)) return false;
  if (!/[\u0600-\u06FFA-Za-z]/.test(t)) return false;
  const toks = nameTokens(t);
  if (toks.length > 4) return false;
  if (NOT_NAME_WORDS.some((w) => toks.indexOf(norm(w)) >= 0)) return false;
  if (/^(لا|لأ|ايوه|اه|آه|تمام|ماشي|طيب|ok|okay|yes|no|sure|yep|yeah)$/i.test(t)) return false;
  return true;
}

function hasAny(text, words) {
  const n = norm(text);
  return words.some((w) => n.includes(norm(w)));
}

const INTENTS = {
  greeting: ['اهلا', 'مرحبا', 'هاي', 'ازيك', 'صباح', 'مساء', 'hello', 'hi', 'hey', 'salam', 'السلام'],
  thanks: ['شكرا', 'متشكر', 'thanks', 'thank you', 'thx'],
  hours: ['مواعيد العمل', 'مواعيد', 'ساعات', 'بتفتحوا', 'بتقفلوا', 'شغالين', 'hours', 'open', 'opening', 'working'],
  location: ['فين', 'عنوان', 'مكان', 'فرع', 'فروع', 'location', 'address', 'branch', 'branches', 'where'],
  price: ['سعر', 'اسعار', 'بكام', 'تكلفه', 'تكلفة', 'فلوس', 'price', 'prices', 'cost', 'how much', 'fee', 'fees', 'bekam', 'bkam'],
  services: ['خدمات', 'خدمه', 'خدمة', 'بتقدموا', 'بتعملوا', 'ايه الخدمات', 'إيه الخدمات', 'services', 'service', 'treatments', 'what do you offer'],
  booking: ['احجز', 'حجز', 'ميعاد', 'موعد', 'book', 'booking', 'appointment', 'reserve', 'schedule', 'a7gz', 'ahgz', '7agz', '7gz'],
  payment: [
    'دفع', 'ادفع', 'يدفع', 'عربون', 'مقدم', 'تقسيط', 'اقساط', 'قسط', 'كاش', 'نقدي', 'فيزا', 'ماستر', 'كارت', 'كارد', 'بطاقه',
    'انستاباي', 'فوري', 'محفظه', 'تامين', 'pay', 'payment', 'cash', 'card', 'visa', 'mastercard', 'installment', 'deposit',
    'fawry', 'instapay', 'wallet', 'insurance',
  ],
  methodWords: ['طريقه', 'طرق', 'وسيله', 'وسائل', 'ازاي', 'كيف', 'method', 'methods', 'how do', 'how to', 'how can'],
  human: [
    'دكتور', 'انسان', 'بني ادم', 'حد يرد', 'اكلم', 'اتكلم', 'يكلم', 'تكلم', 'اتصل', 'يتصل', 'كلموني', 'موظف', 'ريسبشن', 'استقبال', 'تلفون', 'تليفون', 'رقم',
    'akalem', 'akallim', 'aklm', 'etsele',
    'human', 'agent', 'person', 'someone', 'somebody', 'real', 'call me', 'speak', 'talk', 'doctor', 'staff', 'reception', 'phone',
  ],
  medical: [
    // note: short words like 'الم' (pain) are deliberately avoided - they substring-match innocent words like 'الموضوع'
    'وجع', 'بيوجع', 'بتوجع', 'توجع', 'موجوع', 'متالم', 'الام', 'ورم', 'منتفخ', 'نزيف', 'بيضرب', 'حامل', 'مضاد',
    'pain', 'hurts', 'hurt', 'swelling', 'swollen', 'bleeding', 'pregnant', 'antibiotic', 'infection', 'emergency',
  ],
};

function pick(arr, seed) {
  return arr[Math.abs(seed || 0) % arr.length];
}

function refCode() {
  return clinic.bookingRefPrefix + '-' + Math.floor(1000 + Math.random() * 9000);
}

// A session can be given a fixed "now", so a scripted call that was recorded on a
// particular day still replays that day. Without it every date assertion would
// expire the day after it was written, which is how a green suite goes red for a
// reason that has nothing to do with the engine.
function nowDate(session) {
  return session && session.now ? new Date(session.now) : new Date();
}

function newSession(now) {
  return {
    lang: null, // 'ar' | 'en', sticks after first message
    flow: null, // null | 'service' | 'branch' | 'day' | 'time' | 'name' | 'confirm' | 'cb_name' | 'cb_phone'
    booking: {}, // { serviceId, branchId, day, time, name }
    callback: {}, // { name, phone } for the human callback flow
    flowFails: 0, // consecutive unhandled messages inside a flow; 2 strikes exits the flow
    turns: 0,
    now: now || null, // fixed clock for a recorded replay
    handedOff: false,
    transfers: [], // logged transfer requests: the promise of a transfer has a record behind it
  };
}

function SEVERE_PAIN(text) {
  return hasAny(text, ['شديد', 'شديدة', 'مش قادر', 'مش قادرة', 'مش نايم', 'مش نايمة', 'ورم',
    'سخونية', 'تنميل', 'نزيف', 'severe', 'unbearable', 'swelling', 'bleeding']);
}

const YES_WORDS = ['ايوه', 'أيوه', 'ايوا', 'اه', 'آه', 'نعم', 'تمام', 'ماشي', 'صح', 'اكيد', 'أكيد',
  'موافق', 'yes', 'yeah', 'yep', 'ok', 'okay', 'sure', 'correct', 'aywa', 'aiwa', 'tamam', 'ma3lesh'];
const NO_WORDS = ['لا', 'لأ', 'لاء', 'مش', 'غلط', 'no', 'nope', 'wrong', 'cancel', 'la2', 'mesh', 'ghalat'];

function L(session, ar, en) {
  return session.lang === 'en' ? en : ar;
}

function servicesListAr() {
  return clinic.services.map((s) => `• ${s.ar}: ${s.priceAr}`).join('\n');
}
function servicesListEn() {
  return clinic.services.map((s) => `• ${cap(s.en)}: ${s.priceEn}`).join('\n');
}
function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Everything the engine returns is spoken aloud through the voice fallback, so
// formatting is noise: a caller hears the emoji or the bullet read out. Strip
// emoji, keycap marks and list markers at the one place replies leave the engine,
// so no reply path can leak them into a phone call.
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2705}\u{274C}\u{2764}\u{FE0F}\u{FE0E}\u{20E3}\u{200D}]/gu;
function stripSpoken(text) {
  return String(text || '')
    .replace(EMOJI_RE, '')
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[•\-*–—]+|\d+[.)])\s*/, '').replace(/[ \t]{2,}/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function branchListAr() {
  return clinic.branches.map((b, i) => `${i + 1}️⃣ ${b.ar}`).join('\n');
}
function branchListEn() {
  return clinic.branches.map((b, i) => `${i + 1}️⃣ ${b.en}`).join('\n');
}

function matchService(text) {
  const n = norm(text);
  return clinic.services.find((s) => s.keywords.some((k) => n.includes(norm(k))));
}

function matchBranch(text) {
  const n = norm(text);
  const byKeyword = clinic.branches.find((b) => b.keywords.some((k) => n.includes(norm(k))));
  if (byKeyword) return byKeyword;
  // also accept "1" / "2" / "١" / "٢"
  const digits = { '١': 1, '٢': 2, '1': 1, '2': 2 };
  const d = digits[text.trim()];
  return d ? clinic.branches[d - 1] : null;
}

function handoffReply(session) {
  session.handedOff = true;
  return pick(
    [
      L(
        session,
        `ده سؤال يستاهل رأي طبي، ومش هينفع أفتي فيه. حولت رسالتك لفريق ${clinic.nameAr} وهيكلموك في أقرب وقت خلال مواعيد العمل. ولو تحب تحجز كشف بدل ما تستنى، كلمة "احجز" كافية.`,
        `That one deserves a doctor's answer, and I won't guess on medical questions. I've passed your message to the ${clinic.nameEn} team and they'll reach out during working hours. If a visit would help, just say "book".`
      ),
      L(
        session,
        `دي حاجة لازم دكتور يشوفها بنفسه، ومش صح أخمن فيها. وصلت رسالتك للفريق الطبي وهيردوا عليك في أقرب وقت. ولو محتاج كشف، أقدر أحجزلك ميعاد دلوقتي، وكلمة "احجز" كافية.`,
        `This needs a doctor to look at it properly, and I shouldn't guess. Your message reached our medical team and they'll get back to you shortly. If it needs a visit, I can book you right now, just say "book".`
      ),
    ],
    session.turns
  );
}

// ---- human callback flow ----
// Asking for a person is a buying signal: collect name + number and promise a team call back.

function logTransfer(session, name, phone, reason) {
  const ref = 'TR-' + Math.floor(1000 + Math.random() * 9000);
  if (!Array.isArray(session.transfers)) session.transfers = [];
  session.transfers.push({
    ref,
    name: name || '',
    phone: phone || '',
    reason: reason || '',
    at: new Date().toISOString(),
  });
  session.lastTransfer = session.transfers[session.transfers.length - 1];
  session.handedOff = true;
  return ref;
}

function transferLine(session, name, phone) {
  return L(
    session,
    `تمام${name ? ' يا ' + name : ''}، وصلني طلبك إنك عايز تكلم حد من الفريق، وبحولك دلوقتي. لو الخط فصل، هنكلمك على ${phone || 'نفس الرقم'}.`,
    `Right${name ? ', ' + name : ''}, I am transferring you to a person from the team now. If the line drops, we will call you on ${phone || 'the same number'}.`
  );
}

function startCallback(session) {
  session.callback = {};
  const b = session.booking || {};
  if (b.name && b.phone) {
    session.flow = null;
    logTransfer(session, b.name, b.phone, b.reason);
    return transferLine(session, b.name, b.phone);
  }
  // a name already given earlier in the call is not asked for twice
  if (b.name) {
    session.callback.name = session.booking.name;
    session.flow = 'cb_phone';
    return L(session,
      `تحت أمرك يا ${session.booking.name}! حد من فريقنا هيكلمك بنفسه. ممكن رقم الموبايل؟`,
      `Of course, ${session.booking.name}! Someone from our team will call you. What is the best mobile number?`);
  }
  session.flow = 'cb_name';
  return pick(
    [
      L(
        session,
        'أكيد! هظبطلك مكالمة من فريق العيادة. الأول، اسمك الكريم؟',
        'Of course! I will arrange a call from the clinic team. First, may I have your name?'
      ),
      L(
        session,
        'تحت أمرك! حد من فريقنا هيكلمك بنفسه. ممكن اسمك الأول؟',
        'Absolutely! Someone from our team will call you personally. May I start with your name?'
      ),
    ],
    session.turns
  );
}

function askCbPhone(session) {
  session.flow = 'cb_phone';
  return pick(
    [
      L(session, 'تمام يا ' + (session.callback.name || '') + '! ورقم موبايلك عشان الفريق يكلمك عليه؟',
        'Thanks ' + (session.callback.name || '') + '! And your mobile number so the team can reach you?'),
      L(session, 'تشرفنا يا ' + (session.callback.name || '') + '. رقم التليفون يكفي والفريق هيتصل.',
        'Nice to meet you, ' + (session.callback.name || '') + '. Send me your phone number and the team will call you.'),
    ],
    session.turns
  );
}

function cbDone(session) {
  const c = session.callback;
  session.flow = null;
  const ref = logTransfer(session, c.name, c.phone, session.booking && session.booking.reason);
  session.lastCallback = { ref, name: c.name, phone: c.phone };
  session.callback = {};
  return transferLine(session, c.name, c.phone);
}

const ASSISTANT_AR = 'ياسمين';
const ASSISTANT_EN = 'Yasmine';

// A spoken date, not a weekday: "السبت ١٢ ديسمبر". Computed at call time so the
// date in the call is always the date the caller will actually attend.
function arDate(d) {
  const days = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
}

function enDate(d) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
}

function slotDate(session) {
  if (!session.slotDate) {
    const d = nowDate(session);
    d.setDate(d.getDate() + 2);
    session.slotDate = d;
  }
  return session.slotDate;
}

function nameOf(session) {
  return (session.booking && session.booking.name) || '';
}

const AR_UNITS = ['', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة',
  'عشرة', 'حداشر', 'اتناشر', 'تلتاشر', 'أربعتاشر', 'خمستاشر', 'ستاشر', 'سبعتاشر', 'تمنتاشر', 'تسعتاشر'];
const AR_TENS = { 2: 'عشرين', 3: 'تلاتين', 4: 'أربعين', 5: 'خمسين', 6: 'ستين', 7: 'سبعين', 8: 'تمانين', 9: 'تسعين' };
const AR_HUND = { 1: 'مية', 2: 'ميتين', 3: 'تلتمية', 4: 'ربعمية', 5: 'خمسمية', 6: 'ستمية', 7: 'سبعمية', 8: 'تمنمية', 9: 'تسعمية' };
const AR_THOUSANDS = { 1: 'ألف', 2: 'ألفين', 3: 'تلات آلاف', 4: 'أربع آلاف', 5: 'خمس آلاف', 6: 'ست آلاف', 7: 'سبع آلاف', 8: 'تمان آلاف', 9: 'تسع آلاف', 10: 'عشرة آلاف' };

// Numbers are spoken, not printed: the recording is the engine talking, so the
// engine writes what a receptionist would say out loud ("تمنمية جنيه", not ٨٠٠).
function arWords(n) {
  n = Math.round(Number(n) || 0);
  if (n === 0) return 'صفر';
  if (n < 20) return AR_UNITS[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    return u ? `${AR_UNITS[u]} و${AR_TENS[t]}` : AR_TENS[t];
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return r ? `${AR_HUND[h]} و${arWords(r)}` : AR_HUND[h];
  }
  if (n < 1000000) {
    const th = Math.floor(n / 1000);
    const r = n % 1000;
    const thWord = AR_THOUSANDS[th] || `${arWords(th)} ألف`;
    return r ? `${thWord} و${arWords(r)}` : thWord;
  }
  return String(n);
}

const AR_DIGITS = ['صفر', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة'];

// Anything the engine says out loud gets its numbers as words: a voice reading
// "١٠" can land on the wrong reading, and a digit in a sentence sounds like a
// form being read down the phone.
function spokenDigits(text) {
  return String(text || '').replace(/[٠-٩]+/g, (m) =>
    arWords(Number(m.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))))
  );
}

function arDigitsWords(text) {
  const map = { '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
    '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };
  const out = [];
  for (const ch of String(text)) if (ch in map) out.push(AR_DIGITS[map[ch]]);
  return out.join(' ');
}

function arClockWords(text) {
  const digits = String(text).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const m = digits.match(/\d{1,2}/);
  if (!m) return String(text).trim();
  const n = Number(m[0]);
  return n ? arWords(n) : String(text).trim();
}

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const AR_WEEKDAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

function arDateWords(d, prefix) {
  const head = prefix ? `${prefix} ` : '';
  return `${head}${AR_WEEKDAYS[d.getDay()]} ${arWords(d.getDate())} ${AR_MONTHS[d.getMonth()]}`;
}

function refWords(ref) {
  const digits = String(ref).replace(/[^0-9]/g, '');
  return `${clinic.bookingRefPrefix === 'DC' ? 'دي سي' : clinic.bookingRefPrefix} ${arDigitsWords(digits)}`;
}

function greetingReply(session, firstText) {
  const salaam = /سلام|صباح|مساء|أهلا|اهلا/.test(firstText || '');
  const ar = salaam
    ? `وعليكم السلام. عيادة سمايل، أنا ${ASSISTANT_AR} المساعد الآلي. أقدر أساعدك إزاي؟`
    : `عيادة سمايل، أنا ${ASSISTANT_AR} المساعد الآلي. أقدر أساعدك إزاي؟`;
  const en = salaam
    ? `And peace be upon you. Smile Dental, I am ${ASSISTANT_EN}, the automated assistant. How can I help?`
    : `Smile Dental, I am ${ASSISTANT_EN}, the automated assistant. How can I help?`;
  return L(session, ar, en);
}

function defAr(word) {
  const w = String(word || '').trim();
  if (!w) return '';
  return w.startsWith('ال') ? w : 'ال' + w;
}

// "What services do you have?" is a question a receptionist answers with the
// list, not with a menu of guesses about what the caller might have meant.
function servicesReply(session) {
  // Spoken, not read out: four services and a question, the way a receptionist
  // answers the phone. The full list with prices stays in the clinic data for the
  // model to use when it answers properly.
  return L(
    session,
    'عندنا كشف وتنظيف وتبييض وتقويم. أحجزلك ميعاد؟',
    'We do checkups, cleaning, whitening and braces. Shall I book you a slot?'
  );
}

function priceReply(session, service) {
  const svc = service || clinic.services.find((x) => x.id === 'consult');
  if (session.lang === 'en') {
    return `${cap(svc.en)} starts at ${svc.priceEn}. The final price is set after the examination, because there is more than one kind of ${svc.en}. Shall I book the examination together with it?`;
  }
  const price = arWords(priceOf(svc));
  const short = svc.ar.split(' ')[0];
  return `${svc.ar} بيبدأ من ${price === "تمنمية" ? "تمنميّة" : price} جنيه. السعر النهائي بيتحدد بعد الكشف، لأن في أكتر من نوع ${short}. تحب أحجزلك الكشف مع ${defAr(short)}؟`;
}

function priceOf(svc) {
  const m = String(svc.priceAr).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/[\d,]+/);
  return m ? Number(m[0].replace(/,/g, '')) : 0;
}

function startBooking(session, service) {
  session.booking = {};
  session.slotDate = null;
  if (service) session.booking.serviceId = service.id;
  return askName(session);
}

function askName(session) {
  session.flow = 'name';
  return L(
    session,
    'تحت أمرك. أقدر أخد اسمك الأول؟',
    'Of course. May I take your first name?'
  );
}

function askType(session) {
  session.flow = 'type';
  const n = nameOf(session);
  return L(
    session,
    `أهلاً يا ${n}. حضرتك أول مرة معانا ولا كنت عندنا قبل كده؟`,
    `Welcome, ${n}. Is this your first visit, or have you been with us before?`
  );
}

function askReason(session) {
  session.flow = 'reason';
  const n = nameOf(session);
  const referred = /صاحب|صاحبي|صديق|سمعت عن|قال لي|رشح|recommend|friend|told me/i.test(session.booking.patientType || '');
  if (referred) {
    return L(
      session,
      `نورت يا ${n}، وكلام صاحبك عن الدكتور يسعدنا. إيه اللي محتاج تعمله؟`,
      `Good to have you, ${n}, and I am glad your friend speaks well of the doctor. What do you need done?`
    );
  }
  return L(session, 'نورت. إيه اللي محتاج تعمله؟', 'Good to have you. What do you need done?');
}

function painReply(session) {
  if (session.booking && session.booking.painReported) return urgentOffer(session);
  session.flow = 'pain';
  const n = nameOf(session);
  const reason = (session.booking && session.booking.reason) || '';
  const broken = /سن مكسور|ضرس مكسور|سنة مكسورة/.test(reason);
  const tooth = /سن|ضرس|سنة|tooth|teeth/i.test(reason);
  const thing = broken ? 'السن المكسور' : tooth ? 'السن' : 'الحاجة';
  return L(
    session,
    tooth
      ? `سلامتك يا ${n}. ${thing} ده بيوجعك دلوقتي؟`
      : `سلامتك يا ${n}. الحاجة دي بتوجعك دلوقتي؟`,
    tooth
      ? `Sorry to hear that, ${n}. Is the tooth hurting you now?`
      : `Sorry to hear that, ${n}. Is it hurting you now?`
  );
}

function urgentSlots(session) {
  return urgentOffer(session);
}

// The same-day offer, in the words of the recorded take (turn 10).
function urgentOffer(session) {
  session.flow = 'slot';
  session.booking.urgent = true;
  session.slotDate = nowDate(session);
  const n = nameOf(session);
  return L(
    session,
    `سلامتك يا ${n}. لو الوجع شديد كده، يبقى محتاج تشوف الدكتور النهاردة. عندي النهاردة الساعة ستة، أو السبت الصبح عشرة. أنهي يناسبك؟`,
    `Sorry to hear that, ${n}. If the pain is that bad, the doctor needs to see you today. I have today at six, or Saturday morning at ten. Which suits you?`
  );
}

// Turning down the same-day slot is not a dead end: Saturday morning stands, and
// the caller is told what to do if the pain gets worse (turn 12).
function urgentFallback(session) {
  const d = nowDate(session);
  d.setDate(d.getDate() + 2);
  session.slotDate = d;
  session.booking.timeWords = 'عشرة الصبح';
  session.booking.time = 'عشرة الصبح';
  session.booking.dayPrefix = '';
  session.flow = 'post_slot';
  return L(
    session,
    'تمام، يبقى السبت الصبح عشرة. ولو الوجع زاد قبل الميعاد، كلمنا في مواعيد العمل وهنحاول نلاقي لك مكان في نفس اليوم.',
    'Fine, then Saturday morning at ten. If the pain gets worse before then, call us during working hours and we will try to find you a place the same day.'
  );
}

function conditionPhrase(reason) {
  const r = String(reason || '');
  if (/سن مكسور|ضرس مكسور|سنة مكسورة/.test(r)) return 'السن المكسور';
  if (/سن|ضرس|سنة|tooth|teeth/i.test(r)) return 'السن';
  return 'المشكلة';
}

function afterSlotReply(session) {
  session.flow = 'post_slot';
  session.booking.explained = true;
  const svc = clinic.services.find((x) => x.id === session.booking.serviceId);
  const name = svc ? svc.ar.split(' ')[0] : 'الكشف';
  return L(
    session,
    `الكشف بيشوف ${conditionPhrase(session.booking.reason)} الأول، وبعدها بنحدد ${defAr(name)}.`,
    `Good. The examination looks at the problem first, and then we settle the ${svc ? svc.en : 'treatment'}.`
  );
}

function askInsurance(session) {
  session.flow = 'insurance';
  return L(
    session,
    'حضرتك بتتعامل بتأمين ولا الحساب كاش؟',
    'Is this covered by insurance, or will the bill be cash?'
  );
}

function insuranceDoneReply(session) {
  session.flow = 'branch';
  return L(
    session,
    'تمام، الحساب كاش عادي. عندنا فرعين، مدينة نصر والتجمع. أنهي أقرب لك؟',
    'Understood, cash is fine. We have two branches, Nasr City and New Cairo. Which is closer?'
  );
}

function askService(session) {
  session.flow = 'service';
  return L(session, 'تحب أحجزلك أنهي خدمة؟', 'Which service would you like to book?');
}

function askBranch(session) {
  session.flow = 'branch';
  return L(
    session,
    'عندنا فرعين، مدينة نصر والتجمع. أنهي أقرب لك؟',
    'We have two branches, Nasr City and New Cairo. Which is closer?'
  );
}

function askSlot(session) {
  session.flow = 'slot';
  return L(
    session,
    `${arDateWords(slotDate(session), '')} في مواعيد العمل عندي اتنين ونص أو أربعة، ولو مش مناسبين هنحاول نظبط وقت تاني يناسبك. أنهي يناسبك أكتر؟`,
    `During working hours on ${enDate(slotDate(session))} I have 2:30 or 4, and if neither works we will try to find another time for you. Which suits you better?`
  );
}

function askPhone(session) {
  session.flow = 'phone';
  return L(
    session,
    'عشان نتأكد من الحجز، ممكن رقم الموبايل؟',
    'So we can confirm the booking, may I have your mobile number?'
  );
}

function readBack(session) {
  session.flow = 'phone_confirm';
  const said = session.booking.phoneWords || arDigitsWords(session.booking.phone || '');
  return L(session, `${said}. صح كده؟`, `${session.booking.phone}. Is that right?`);
}

function confirmCard(session) {
  session.flow = 'confirm';
  const b = session.booking;
  const svc = clinic.services.find((x) => x.id === b.serviceId);
  const br = clinic.branches.find((x) => x.id === b.branchId);
  const when = arDateWords(slotDate(session), b.dayPrefix || '');
  const consult = clinic.services.find((x) => x.id === 'consult');
  const svcShort = svc ? defAr(svc.ar.split(' ')[0]) : defAr(consult.ar);
  const svcAr = b.withExam && svc && svc.id !== 'consult' ? `${consult.ar} و${svc.ar.split(' ')[0]}` : svc ? svc.ar : consult.ar;
  return L(
    session,
    `${nameOf(session)}، ${svcAr}، ${when}، الساعة ${b.timeWords || b.time}، فرع ${br ? br.ar.split(' - ')[0] : ''}. صح كده؟`,
    `${nameOf(session)}, ${svc ? cap(svc.en) : 'consultation'}, ${enDate(slotDate(session))} at ${b.time}, ${br ? br.en.split(' - ')[0] : ''} branch. Is that right?`
  );
}

function doneReply(session) {
  session.flow = 'signoff';
  const b = session.booking;
  const br = clinic.branches.find((x) => x.id === b.branchId);
  const addr = br ? br.ar.split(' - ')[1] || '' : '';
  const ref = b.ref || (b.ref = refCode());
  b.day = arDateWords(slotDate(session), b.dayPrefix || '');
  session.lastBooking = { ...b };
  return L(
    session,
    `الحجز اتأكد. رقم الحجز ${refWords(ref)}. تعالى قبل الميعاد بربع ساعة، وعنوان فرع ${br ? br.ar.split(' - ')[0] : ''} ${addr}. ولو حبيت تغير الميعاد، كلمنا على نفس الرقم.`,
    `The booking is confirmed. Reference ${ref}. Please come fifteen minutes before your appointment; the ${br ? br.en.split(' - ')[0] : ''} branch is at ${br ? br.en.split(' - ')[1] || '' : ''}. If you need to change it, call us on the same number.`
  );
}

function signoffReply(session) {
  session.flow = null;
  const b = session.booking || {};
  const d = slotDate(session);
  const when = b.dayPrefix === 'بكرة' ? 'بكرة' : b.dayPrefix === 'النهاردة' ? 'النهاردة' : AR_WEEKDAYS[d.getDay()];
  return L(
    session,
    `شكراً لاتصالك يا ${b.name || ''}، نشوفك ${when} إن شاء الله.`,
    `Thank you for calling, ${b.name || ''}. See you ${b.dayPrefix === 'بكرة' ? 'tomorrow' : b.dayPrefix === 'النهاردة' ? 'today' : 'on ' + AR_WEEKDAYS[d.getDay()]}.`
  );
}

function humanHandoff(session) {
  session.handedOff = true;
  return L(
    session,
    'السؤال ده مش عندي إجابته، هحولك لحد من الفريق حالاً. استنى لحظة من فضلك.',
    'I do not have the answer to that, so I am putting you through to a person from the team now. One moment please.'
  );
}

function paymentReply(session) {
  return pick(
    [
      L(
        session,
        `الحجز مجاني ومن غير أي دفع مقدم. بتحجز ميعادك من هنا، وبتدفع في العيادة بعد ما تخلص، كاش أو كارت. ولو بتسأل عن التقسيط أو التأمين، فريقنا بيأكدلك التفاصيل على التليفون. تحب أحجزلك ميعاد دلوقتي؟`,
        `Booking is free, no prepayment needed. You book your slot here, and pay at the clinic after your visit, cash or card. For installments or insurance coverage, our team confirms the details by phone. Want me to book you now?`
      ),
      L(
        session,
        `مفيش دفع قبل الميعاد خالص. الحجز بيتم هنا مجاناً، والحساب في العيادة بعد الزيارة، كاش أو فيزا زي ما يريحك. التقسيط والتأمين بيتأكدوا تليفونياً من فريقنا. ولو حبيت تظبط ميعاد، كلمة "احجز" كافية.`,
        `No payment before the appointment at all. Booking happens here for free, and you settle at the clinic after the visit, cash or visa, whatever suits you. Installments and insurance get confirmed by phone from our team. Say "book" if you'd like to set a time.`
      ),
    ],
    session.turns
  );
}

// a payment/policy question is never a booking start, even when it mentions booking
function isPaymentQuestion(text) {
  if (hasAny(text, INTENTS.payment)) return true;
  return hasAny(text, INTENTS.booking) && hasAny(text, INTENTS.methodWords);
}

// informational questions that get answered even mid-flow, then the flow resumes
function infoQuestion(text) {
  if (isPaymentQuestion(text)) return 'payment';
  if (hasAny(text, INTENTS.price)) return 'price';
  if (hasAny(text, INTENTS.hours)) return 'hours';
  if (hasAny(text, INTENTS.location)) return 'location';
  return null;
}

function questionish(text) {
  return (
    /[؟?]/.test(text) ||
    hasAny(text, ['بكام', 'ازاي', 'امتى', 'فين', 'ليه', 'عايز اعرف', 'how', 'what', 'where', 'when', 'why', 'can i', 'do you', 'is there', 'could'])
  );
}

function hoursReply(session) {
  return L(session, `بنفتح ${spokenDigits(clinic.hoursAr).replace(/ لـ /g, ' لحد ')}. أحجزلك ميعاد؟`,
    `We're open ${clinic.hoursEn}. Shall I book you a slot?`);
}

function locationReply(session) {
  // Said, not listed: a numbered list with addresses is a page, not a phone call.
  const arBranches = clinic.branches.map((b) => String(b.ar).replace(/\s+-\s+/, ' في '));
  const enBranches = clinic.branches.map((b) => String(b.en).replace(/\s+-\s+/, ' on '));
  const arJoin = arBranches.length === 2 ? 'عندنا فرعين' : 'عندنا فروع';
  return L(
    session,
    `${arJoin}: ${arBranches.slice(0, -1).join('، و')}${arBranches.length > 1 ? '، و' : ''}${arBranches.slice(-1)}. أنهي أقرب لك؟`,
    `We have ${enBranches.length === 2 ? 'two branches' : 'branches'}: ${enBranches.slice(0, -1).join(', and ')}${enBranches.length > 1 ? ', and ' : ''}${enBranches.slice(-1)}. Which is closer?`
  );
}

function infoReply(session, q, text) {
  if (q === 'payment') return paymentReply(session);
  if (q === 'price') return priceReply(session, matchService(text));
  if (q === 'hours') return hoursReply(session);
  return locationReply(session);
}

// ---- booking flow state machine ----

// re-ask the current flow step after answering an interrupting question
function reAsk(session) {
  switch (session.flow) {
    case 'name': return askName(session);
    case 'type': return askType(session);
    case 'reason': return askReason(session);
    case 'pain': return painReply(session);
    case 'slot': return askSlot(session);
    case 'post_slot': return askInsurance(session);
    case 'insurance': return askInsurance(session);
    case 'service': return askService(session);
    case 'branch': return askBranch(session);
    case 'phone': return askPhone(session);
    case 'phone_confirm': return readBack(session);
    case 'confirm': return confirmCard(session);
    case 'signoff': return signoffReply(session);
    case 'cb_name': return startCallback(session);
    case 'cb_phone': return askCbPhone(session);
    default: return null;
  }
}

function handleFlow(session, text) {
  const f = session.flow;
  if (f === 'cb_name') {
    const name = text.trim();
    if (name.length < 2) return startCallback(session);
    if (!looksLikeName(name)) {
      session.cbNameFails = (session.cbNameFails || 0) + 1;
      if (session.cbNameFails < 2)
        return L(session, 'معلش، محتاج اسمك بس (زي: أحمد فتحي).', 'Sorry, I just need your name (e.g. Ahmed Fathy).');
    }
    session.cbNameFails = 0;
    session.callback.name = name;
    return askCbPhone(session);
  }
  if (f === 'cb_phone') {
    const digits = (text.match(/[0-9٠-٩]/g) || []).length;
    if (digits < 8) {
      return pick(
        [
          L(session, 'الرقم ده مش واضح، ممكن تكتب رقم الموبايل بالأرقام؟ (مثال: 01001234567)',
            'That number does not look complete, could you type the mobile number in digits? (e.g. 01001234567)'),
          L(session, 'محتاج رقم موبايل صحيح عشان الفريق يقدر يكلمك. ابعته بالأرقام لو سمحت (مثال: 01001234567)',
            'I need a valid mobile number so the team can call you. Please send it in digits (e.g. 01001234567)'),
        ],
        session.turns
      );
    }
    session.callback.phone = text.trim();
    return cbDone(session);
  }
  if (f === 'name') {
    const name = text.trim().replace(/^[\s.،,!?؟]+/, '').replace(/[\s.،,!?؟]+$/, '');
    if (name.length < 2 || !looksLikeName(name)) {
      session.nameFails = (session.nameFails || 0) + 1;
      if (session.nameFails < 2)
        return L(session, 'معلش، محتاج الاسم الأول بس.', 'Sorry, I just need the first name.');
    }
    session.nameFails = 0;
    session.booking.name = name;
    return askType(session);
  }
  if (f === 'type') {
    session.booking.patientType = text.trim();
    if (session.booking.reason) return urgentSlots(session);
    return askReason(session);
  }
  if (f === 'reason') {
    session.booking.reason = text.trim();
    if (hasAny(text, ['وجع', 'بيوجع', 'بتوجع', 'مش قادر', 'مش قادرة', 'ألم', 'الم', 'مورم', 'نزيف'])) {
      session.booking.painReported = true;
    }
    const svc = matchService(text);
    if (svc) session.booking.serviceId = svc.id;
    return painReply(session);
  }
  if (f === 'pain') {
    if (hasAny(text, YES_WORDS)) return urgentSlots(session);
    return askSlot(session);
  }
  if (f === 'slot') {
    const t = text.trim();
    const b = session.booking;
    if (b.urgent) {
      if (/صعب|مش هقدر|مش هينفع|مش مناسب|لا\b|مش فاضي|hard|can't|cannot|no\b/i.test(t) &&
          !/عشرة|١٠|10|السبت|saturday/i.test(t)) {
        return urgentFallback(session);
      }
      const saturday = /عشرة|١٠|10|السبت|saturday/i.test(t);
      const six = /ستة|٦|6/.test(t);
      if (saturday) {
        b.timeWords = 'عشرة الصبح';
        b.dayPrefix = '';
        const d = nowDate(session);
        d.setDate(d.getDate() + 2);
        session.slotDate = d;
      } else if (six) {
        b.timeWords = 'ستة';
        b.dayPrefix = 'النهاردة';
        session.slotDate = nowDate(session);
      } else {
        return urgentSlots(session);
      }
      b.time = b.timeWords;
      return afterSlotReply(session);
    }
    const half = /اتنين ونص|٢:٣٠|2:30|اتنين|٢/.test(t);
    const four = /أربعة|اربعة|٤|4/.test(t);
    if (!half && !four) return askSlot(session);
    b.timeWords = four ? 'أربعة' : 'اتنين ونص';
    b.time = b.timeWords;
    b.dayPrefix = '';
    return afterSlotReply(session);
  }
  if (f === 'post_slot') {
    if (hasAny(text, YES_WORDS)) {
      // the fallback slot is accepted first, then explained, then confirmed; the
      // explanation is the one thing the caller has not heard yet
      if (!session.booking.explained) return afterSlotReply(session);
      if (session.booking.serviceId && session.booking.serviceId !== 'consult') session.booking.withExam = true;
      return askInsurance(session);
    }
    if (/تأمين|كاش|مفيش|insurance|cash/i.test(text)) {
      session.booking.insurance = text.trim();
      return insuranceDoneReply(session);
    }
    return askInsurance(session);
  }
  if (f === 'insurance') {
    session.booking.insurance = text.trim();
    return insuranceDoneReply(session);
  }
  if (f === 'service') {
    const svc = matchService(text);
    if (!svc) {
      session.flowFails = (session.flowFails || 0) + 1;
      if (session.flowFails >= 2) {
        session.flowFails = 0;
        return L(session, 'معلش، مش لاقي الخدمة دي. ممكن نحجز كشف والدكتور يحدد المطلوب؟',
          'Sorry, I cannot find that service. We can book an examination and the doctor will work out what is needed.');
      }
      return askService(session);
    }
    session.flowFails = 0;
    session.booking.serviceId = svc.id;
    return askBranch(session);
  }
  if (f === 'branch') {
    const br = matchBranch(text);
    if (!br) return askBranch(session);
    session.booking.branchId = br.id;
    return askPhone(session);
  }
  if (f === 'phone') {
    const digits = (text.match(/[0-9٠-٩]/g) || []).length;
    const saidDigits = /صفر|واحد|اتنين|تلاتة|أربعة|خمسة|ستة|سبعة|تمانية|تسعة/.test(text);
    if (digits < 8 && !saidDigits) {
      return L(session, 'الرقم ناقص شكله. ممكن رقم الموبايل بالأرقام؟ (مثال: ٠١٠٠١٢٣٤٥٦٧)',
        'That number looks incomplete. Could you say the mobile number in digits? (e.g. 01001234567)');
    }
    session.booking.phone = text.trim();
    session.booking.phoneWords = saidDigits ? text.trim() : arDigitsWords(text);
    return readBack(session);
  }
  if (f === 'phone_confirm') {
    if (hasAny(text, YES_WORDS)) return confirmCard(session);
    return askPhone(session);
  }
  if (f === 'confirm') {
    if (hasAny(text, YES_WORDS)) return doneReply(session);
    if (hasAny(text, NO_WORDS)) {
      session.flow = null;
      session.booking = {};
      return L(session, 'مفيش مشكلة، الحجز اتلغى. لو حبيت تبدأ من الأول، كلمة "احجز" كافية.',
        'No problem, booking cancelled. Say "book" whenever you want to start over.');
    }
    return L(session, 'التأكيد بـ "أيوه"، والإلغاء بـ "لا".', 'Confirm with "yes" or cancel with "no".');
  }
  if (f === 'signoff') {
    return signoffReply(session);
  }
  session.flow = null;
  return null;
}

// ---- main entry ----

async function handleMessage(session, rawText, llm) {
  const text = (rawText || '').trim();
  if (!text) return { session, replies: [] };

  // lock language on first real message; switch if user clearly switches.
  // pure digits/symbols (a phone number, a "1"/"2" menu reply) never flip the language.
  // Franco-Arab (Arabic typed in Latin letters with 2/3/5/7, like "3ayez a7gz") counts as Arabic.
  const hasAr = isArabic(text);
  const hasEn = /[a-zA-Z]/.test(text);
  const francoWords = ['bekam', 'bkam', '3ayez', '3awez', 'momken', '3eyada', 'mo3ad', 'senan', 'asnan', 'akalem', 'akallim', 'etsele', '7aga', 'a7gz'];
  const franco =
    !hasAr &&
    hasEn &&
    ((/([a-zA-Z]+[2357][a-zA-Z]+|[2357][a-zA-Z]{2,})/.test(text) && !/\b\d{1,2}\s?(am|pm)\b/i.test(text)) ||
      hasAny(text, francoWords));
  const wantsAr = hasAr || franco;
  // an Arabic-first clinic line: a message with no letters at all (emoji, a digit,
  // a photo caption) keeps the language already in play, and opens in Arabic.
  if (!session.lang) session.lang = wantsAr || !hasEn ? 'ar' : 'en';
  else if (wantsAr && session.lang !== 'ar') session.lang = 'ar';
  // inside a flow, short latin tokens ("xyz", "ok") are answers, not a language switch
  // a single short latin token ("ok", a garbled transcript) is an answer, not a
  // language switch; real English sentences carry a space or a bit of length
  else if (hasEn && !wantsAr && session.lang !== 'en' && (!session.flow ? /\s/.test(text) || text.length >= 12 : text.length >= 15)) session.lang = 'en';

  session.turns += 1;
  const replies = [];
  const push = (r) => r && replies.push(stripSpoken(r));

  // in a flow, the state machine owns the message
  if (session.flow) {
    // allow medical emergencies to interrupt the flow (the reason step routes
    // ordinary pain to the same-day branch itself, so it is left alone)
    if (session.flow !== 'reason' && session.flow !== 'pain' && hasAny(text, INTENTS.medical)) {
      session.flow = null;
      session.booking = {};
      session.callback = {};
      session.flowFails = 0;
      push(handoffReply(session));
      return { session, replies };
    }
    // informational questions mid-flow get an answer, then the flow resumes its question
    const q = infoQuestion(text);
    if (q) {
      const isRealAnswerForStep =
        (session.flow === 'branch' && matchBranch(text)) ||
        (session.flow === 'service' && matchService(text) && q !== 'price') ||
        (session.flow === 'insurance' && !questionish(text)) ||
        ((session.flow === 'name' || session.flow === 'type' || session.flow === 'reason' ||
          session.flow === 'confirm' || session.flow === 'slot' || session.flow === 'phone') &&
          !questionish(text) && q !== 'payment');
      if (!isRealAnswerForStep) {
        if (session.flow === 'service' && matchService(text) && q === 'price') {
          // "how much is whitening?" at the service step: answer, then continue with that service
          push(priceReply(session, matchService(text)));
          session.booking.serviceId = matchService(text).id;
          push(askBranch(session));
          return { session, replies };
        }
        push(infoReply(session, q, text));
        // the step's own question was just asked; a price answer does not move the
        // call on, so asking it again would make the assistant repeat itself
        if (q !== 'price') push(reAsk(session));
        return { session, replies };
      }
    }
    // asking for a person mid-flow switches to the callback flow
    const wantsHuman =
      /حد من الفريق|موظف|ريسبشن|بني ادم|إنسان|(أكلم|اتكلم|يكلم|تكلم)\s+(حد|واحد|موظف)|(speak|talk)\s+to\s+(a\s+)?(person|someone|human|agent)|real person|human being/i.test(text);
    if (session.flow !== 'cb_name' && session.flow !== 'cb_phone' && wantsHuman) {
      const keptName = session.booking && session.booking.name;
      session.booking = {};
      if (keptName) session.booking.name = keptName;
      session.flowFails = 0;
      push(startCallback(session));
      return { session, replies };
    }
    push(handleFlow(session, text));
    return { session, replies };
  }

  const svc = matchService(text);

  if (SEVERE_PAIN(text)) {
    session.booking = { reason: text.trim() };
    push(askName(session));
  } else if (hasAny(text, INTENTS.medical)) {
    push(handoffReply(session));
  } else if (isPaymentQuestion(text)) {
    push(paymentReply(session));
  } else if (questionish(text) && hasAny(text, INTENTS.price)) {
    // "how much is a checkup, I want to book" is a price question first
    push(priceReply(session, svc));
  } else if (hasAny(text, INTENTS.booking)) {
    push(startBooking(session, svc));
  } else if (hasAny(text, INTENTS.price)) {
    push(priceReply(session, svc));
  } else if (svc && (svc.id !== 'consult' || hasAny(text, INTENTS.price))) {
    // mentions a service without an explicit intent: give its price, offer booking
    push(priceReply(session, svc));
  } else if (hasAny(text, INTENTS.location)) {
    push(locationReply(session));
  } else if (hasAny(text, INTENTS.hours)) {
    push(hoursReply(session));
  } else if (hasAny(text, INTENTS.human)) {
    push(startCallback(session));
  } else if (hasAny(text, INTENTS.greeting) && session.turns <= 1) {
    push(greetingReply(session, text));
  } else if (hasAny(text, INTENTS.thanks)) {
    push(L(session, 'العفو! أي حاجة تانية تحتاجها أنا هنا 🙏', 'Anytime! Anything else you need, I am here 🙏'));
  } else if (hasAny(text, INTENTS.services)) {
    push(servicesReply(session));
  } else if (llm) {
    try {
      const out = await llm(session, text);
      push(out);
    } catch (e) {
      push(fallbackReply(session));
    }
  } else {
    push(fallbackReply(session));
  }

  return { session, replies };
}

function fallbackReply(session) {
  return L(
    session,
    'معلش، مش فهمت. نعيد تاني؟',
    'Sorry, I did not catch that. Shall we try again?'
  );
}

function summary(session) {
  const b = session.lastBooking;
  const cb = session.lastCallback;
  const svc = b && clinic.services.find((s) => s.id === b.serviceId);
  const br = b && clinic.branches.find((x) => x.id === b.branchId);
  return {
    lang: session.lang,
    turns: session.turns,
    booking: b
      ? {
          ref: b.ref,
          service: svc ? (session.lang === 'en' ? cap(svc.en) : svc.ar) : b.serviceId,
          branch: br ? (session.lang === 'en' ? br.en : br.ar) : b.branchId,
          day: b.day || b.dayPrefix || '',
          time: b.time,
          name: b.name,
        }
      : null,
    callback: cb || null,
    transfers: session.transfers || [],
  };
}

module.exports = { handleMessage, newSession, summary };
