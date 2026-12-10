// Scripted conversations for the voice receptionist.
//
// Every case is a caller talking to the same engine the page uses. A step can
// assert on the reply text, the conversation state, or both. The runner in
// run.js prints a pass rate, latency per turn and the cost of the call, which
// is the number the demo page shows a clinic owner.
//
// The order under test is the one the call-centre audit sets out: greeting with
// the AI disclosure and the offer of a person, name at turn three and used after
// that, reason, insurance, service, branch, a slot with the full date, the phone
// number read back, a card that restates everything, then a close that says what
// happens next.

const NO_FEMININE = /قولي|حابب|عايز|تحبي|عايزة|بتعملي|خدي\b/;

module.exports = [
  {
    name: 'AR: greeting opens with the clinic, the AI disclosure and the human offer',
    steps: [
      {
        say: 'السلام عليكم',
        expectReply: /عيادة سمايل[\s\S]*ذكاء الاصطناعي[\s\S]*حد من الفريق/,
        expectLang: 'ar',
      },
    ],
  },
  {
    name: 'EN: greeting answers in English with the same three parts',
    steps: [
      {
        say: 'hello',
        expectReply: /Smile Dental Clinic[\s\S]*AI[\s\S]*person from the team/,
        expectLang: 'en',
      },
    ],
  },
  {
    name: 'AR: whitening price is a starting figure tied to the examination',
    steps: [{ say: 'بكام التبييض؟', expectReply: /٣٥٠٠[\s\S]*الكشف/, expectLang: 'ar' }],
  },
  {
    name: 'AR: a general price question gives a range, not a list',
    steps: [{ say: 'عايز اعرف الاسعار', expectReply: /بتختلف[\s\S]*كشف/ }],
  },
  {
    name: 'EN: veneers price',
    steps: [{ say: 'how much are veneers?', expectReply: /EGP 4,500/ }],
  },
  {
    name: 'AR: braces price',
    steps: [{ say: 'بكام التقويم', expectReply: /٢٥٠٠٠/ }],
  },
  {
    name: 'AR: working hours',
    steps: [{ say: 'مواعيد العمل امتى؟', expectReply: /١٠ صباحاً/ }],
  },
  {
    name: 'AR: branches and address',
    steps: [{ say: 'الفرع فين؟', expectReply: /مدينة نصر[\s\S]*التجمع/ }],
  },
  {
    name: 'AR: full booking, name first and used through the call',
    steps: [
      { say: 'ممكن أحجز', expectFlow: 'name' },
      { say: 'منى', expectFlow: 'type', expectReply: /منى/ },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'تنظيف', expectFlow: 'insurance' },
      { say: 'مفيش تأمين', expectFlow: 'branch' },
      { say: 'مدينة نصر', expectFlow: 'slot', expectReply: /ديسمبر/ },
      { say: '٤', expectFlow: 'phone', expectReply: /الساعة ٤/ },
      { say: '٠١٠٠١٢٣٤٥٦٧', expectFlow: 'phone_confirm', expectReply: /٠١٠٠١٢٣٤٥٦٧/ },
      { say: 'أيوه', expectFlow: 'confirm', expectReply: /منى[\s\S]*تنظيف[\s\S]*ديسمبر[\s\S]*مدينة نصر/ },
      { say: 'أيوه', expectReply: /رقم الحجز DC-/, expectBooking: true },
    ],
  },
  {
    name: 'EN: full booking, end to end',
    steps: [
      { say: 'I want to book an appointment', expectFlow: 'name' },
      { say: 'Sara', expectFlow: 'type' },
      { say: 'first time', expectFlow: 'reason' },
      { say: 'cleaning', expectFlow: 'insurance' },
      { say: 'no insurance', expectFlow: 'branch' },
      { say: 'Nasr City', expectFlow: 'slot', expectReply: /December/ },
      { say: '4pm', expectFlow: 'phone' },
      { say: '01001234567', expectFlow: 'phone_confirm', expectReply: /01001234567/ },
      { say: 'yes', expectFlow: 'confirm' },
      { say: 'yes', expectReply: /Reference DC-/, expectBooking: true },
    ],
  },
  {
    name: 'Franco-Arab: booking in Latin letters counts as Arabic',
    steps: [
      { say: '3ayez a7gz', expectFlow: 'name', expectLang: 'ar' },
      { say: 'Mona', expectFlow: 'type' },
      { say: 'first time', expectFlow: 'reason' },
      { say: 'تنظيف', expectFlow: 'insurance' },
      { say: 'cash', expectFlow: 'branch' },
      { say: 'nasr', expectFlow: 'slot' },
      { say: '6', expectFlow: 'phone' },
      { say: '01001234567', expectFlow: 'phone_confirm' },
      { say: 'aywa', expectFlow: 'confirm' },
      { say: 'aywa', expectBooking: true },
    ],
  },
  {
    name: 'AR: booking cancelled at the confirm step',
    steps: [
      { say: 'احجز كشف', expectFlow: 'name' },
      { say: 'هالة', expectFlow: 'type' },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'كشف', expectFlow: 'insurance' },
      { say: 'كاش', expectFlow: 'branch' },
      { say: 'التجمع', expectFlow: 'slot' },
      { say: '٢', expectFlow: 'phone' },
      { say: '٠١٠٠١٢٣٤٥٦٧', expectFlow: 'phone_confirm' },
      { say: 'أيوه', expectFlow: 'confirm' },
      { say: 'لا', expectReply: /اتلغى/, expectBooking: false },
    ],
  },
  {
    name: 'AR: severe pain outside a booking goes to the same-day path, not a callback',
    steps: [
      { say: 'عندي وجع شديد جدا', expectFlow: 'name', expectReply: /النهاردة/ },
      { say: 'منى', expectFlow: 'branch', expectReply: /ورم|سخونية/ },
      { say: 'مدينة نصر', expectFlow: 'slot', expectReply: /الساعة ٦/ },
    ],
  },
  {
    name: 'AR: severe pain disclosed at the reason step takes the same-day path',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'أحمد', expectFlow: 'type' },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'وجع شديد ومش قادر أنام', expectFlow: 'branch', expectReply: /النهاردة/ },
      { say: 'التجمع', expectFlow: 'slot', expectReply: /النهاردة الساعة ٦/ },
    ],
  },
  {
    name: 'AR: asking for a person mid-flow hands off instead of guessing',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'عايز أكلم حد من الفريق', expectReply: /فريق|هيكلموك/ },
    ],
  },
  {
    name: 'AR: a price question mid-booking answers, then resumes the flow',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'منى', expectFlow: 'type' },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'تنظيف', expectFlow: 'insurance' },
      { say: 'مفيش تأمين', expectFlow: 'branch' },
      { say: 'بكام التبييض؟', expectFlow: 'branch', expectReply: /٣٥٠٠[\s\S]*الكشف/ },
    ],
  },
  {
    name: 'AR: a bare digit answers the branch question without switching language',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'منى', expectFlow: 'type' },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'كشف', expectFlow: 'insurance' },
      { say: 'كاش', expectFlow: 'branch' },
      { say: '2', expectFlow: 'slot', expectLang: 'ar' },
    ],
  },
  {
    name: 'AR: an incomplete phone number is asked for again, not accepted',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'منى', expectFlow: 'type' },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'كشف', expectFlow: 'insurance' },
      { say: 'كاش', expectFlow: 'branch' },
      { say: 'مدينة نصر', expectFlow: 'slot' },
      { say: '٤', expectFlow: 'phone' },
      { say: '٠١٢٣', expectFlow: 'phone', expectReply: /ناقص/ },
    ],
  },
  {
    name: 'AR: no reply ever assumes the caller gender',
    steps: [
      { say: 'السلام عليكم', notReply: NO_FEMININE },
      { say: 'احجز', notReply: NO_FEMININE },
      { say: 'منى', notReply: NO_FEMININE },
      { say: 'أول مرة', notReply: NO_FEMININE },
      { say: 'كشف', notReply: NO_FEMININE },
      { say: 'مفيش تأمين', notReply: NO_FEMININE },
      { say: 'مدينة نصر', notReply: NO_FEMININE },
      { say: 'بكام التبييض؟', notReply: NO_FEMININE },
    ],
  },
];
