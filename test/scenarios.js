// Scripted conversations for the voice receptionist.
//
// Every case is a caller talking to the same engine the page uses. A step can
// assert on the reply text, the conversation state, or both. The runner in
// run.js prints a pass rate, latency per turn and the cost of the call, which is
// the number the demo page shows a clinic owner.
//
// The order under test is the thirty-turn call the reviewer approved (v9):
// the salaam is returned first, the human route is offered with the name
// question rather than buried in the opener, a painful tooth gets a same-day
// slot, insurance is asked and closed, the phone number is read back, the card
// restates the booking, and the call ends with an arrival instruction and a
// sign-off.

const NO_GENDERED_SECOND_PERSON = /قولي\b|حابب|عايز|تحبي|عايزة|بتعملي|خدي\b/;

module.exports = [
  {
    name: 'AR: the salaam is returned before the brand line, with the AI disclosure',
    steps: [
      {
        say: 'السلام عليكم',
        expectReply: /^وعليكم السلام[\s\S]*عيادة سمايل[\s\S]*ذكاء الاصطناعي/,
        expectLang: 'ar',
      },
    ],
  },
  {
    name: 'EN: greeting answers in English with the same disclosure',
    steps: [
      { say: 'hello', expectReply: /Smile Dental Clinic[\s\S]*automated assistant[\s\S]*AI/, expectLang: 'en' },
    ],
  },
  {
    name: 'AR: the human route is offered with the name question, not inside the opener',
    steps: [
      { say: 'السلام عليكم', notReply: /تحويلك|أحولك/ },
      { say: 'ممكن أحجز', expectFlow: 'name', expectReply: /أحولك[\s\S]*اسمك الأول/ },
    ],
  },
  {
    name: 'AR: whitening price is a starting figure tied to the examination',
    steps: [{ say: 'بكام التبييض؟', expectReply: /٣٥٠٠|تلات آلاف وخمسمية[\s\S]*الكشف/, expectLang: 'ar' }],
  },
  {
    name: 'EN: veneers price',
    steps: [{ say: 'how much are veneers?', expectReply: /EGP 4,500/ }],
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
    name: 'AR: full call, thirty turns, painful tooth gets a same-day slot',
    steps: [
      { say: 'السلام عليكم', expectReply: /^وعليكم السلام/ },
      { say: 'ممكن أحجز', expectFlow: 'name' },
      { say: 'محمود', expectFlow: 'type', expectReply: /محمود/ },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'عندي سن مكسور، ومحتاج تنظيف', expectFlow: 'pain', expectReply: /السن المكسور ده بيوجعك/ },
      { say: 'أيوه، بيوجعني', expectFlow: 'slot', expectReply: /النهاردة الساعة ستة[\s\S]*حداشر/ },
      { say: 'النهاردة ستة', expectFlow: 'post_slot', expectReply: /وبعدها بنحدد التنظيف/ },
      { say: 'وبكام التنظيف؟', expectFlow: 'post_slot', expectReply: /تمنمية[\s\S]*أكتر من نوع تنظيف[\s\S]*الكشف مع التنظيف/ },
      { say: 'تمام', expectFlow: 'insurance' },
      { say: 'مفيش تأمين', expectFlow: 'branch', expectReply: /الحساب كاش عادي/ },
      { say: 'مدينة نصر', expectFlow: 'phone' },
      { say: 'صفر واحد صفر صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة', expectFlow: 'phone_confirm', expectReply: /صفر واحد صفر صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة\. صح كده/ },
      { say: 'أيوه', expectFlow: 'confirm', expectReply: /محمود، كشف وتنظيف، النهاردة الخميس[\s\S]*الساعة ستة[\s\S]*مدينة نصر/ },
      { say: 'أيوه', expectFlow: 'signoff', expectReply: /الحجز اتأكد[\s\S]*بربع ساعة[\s\S]*عباس العقاد/ },
      { say: 'تمام، شكراً', expectReply: /شكراً لاتصالك يا محمود[\s\S]*نشوفك النهاردة/, expectBooking: true },
    ],
  },
  {
    name: 'AR: no pain takes the ordinary slot, not the same-day one',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'منى', expectFlow: 'type' },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'تنظيف بس', expectFlow: 'pain', expectReply: /بيوجعك دلوقتي|بتوجعك دلوقتي/ },
      { say: 'لا', expectFlow: 'slot', expectReply: /اتنين ونص أو أربعة/ },
    ],
  },
  {
    name: 'EN: full call, end to end',
    steps: [
      { say: 'hello', expectLang: 'en' },
      { say: 'I want to book', expectFlow: 'name' },
      { say: 'Sara', expectFlow: 'type' },
      { say: 'first time', expectFlow: 'reason' },
      { say: 'cleaning', expectFlow: 'pain' },
      { say: 'no', expectFlow: 'slot' },
      { say: '4', expectFlow: 'post_slot' },
      { say: 'yes', expectFlow: 'insurance' },
      { say: 'cash', expectFlow: 'branch' },
      { say: 'Nasr City', expectFlow: 'phone' },
      { say: '01001234567', expectFlow: 'phone_confirm' },
      { say: 'yes', expectFlow: 'confirm' },
      { say: 'yes', expectFlow: 'signoff', expectReply: /booking is confirmed/i },
      { say: 'thanks', expectBooking: true },
    ],
  },
  {
    name: 'AR: asking for a person before a booking records a transfer',
    steps: [
      { say: 'السلام عليكم', expectFlow: null },
      { say: 'عايز أكلم حد من الفريق', expectFlow: 'cb_name' },
      { say: 'منى', expectFlow: 'cb_phone' },
      { say: '٠١٠٠١٢٣٤٥٦٧', expectReply: /بحولك على حد من الفريق[\s\S]*هنكلمك/ },
    ],
  },
  {
    name: 'AR: asking for a person mid-booking transfers without asking again',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'منى', expectFlow: 'type' },
      { say: 'عايز أكلم حد من الفريق', expectFlow: 'cb_phone', expectReply: /هيكلمك بنفسه[\s\S]*رقم الموبايل/ },
    ],
  },
  {
    name: 'AR: a short phone number is asked for again, not accepted',
    steps: [
      { say: 'احجز', expectFlow: 'name' },
      { say: 'منى', expectFlow: 'type' },
      { say: 'أول مرة', expectFlow: 'reason' },
      { say: 'تنظيف', expectFlow: 'pain' },
      { say: 'لا', expectFlow: 'slot' },
      { say: 'أربعة', expectFlow: 'post_slot' },
      { say: 'تمام', expectFlow: 'insurance' },
      { say: 'كاش', expectFlow: 'branch' },
      { say: 'التجمع', expectFlow: 'phone' },
      { say: '٠١٢٣', expectFlow: 'phone', expectReply: /ناقص/ },
    ],
  },
  {
    name: 'AR: no reply ever assumes the caller gender',
    steps: [
      { say: 'السلام عليكم', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'احجز', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'منى', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'أول مرة', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'تنظيف', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'لا', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'تمام', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'كاش', notReply: NO_GENDERED_SECOND_PERSON },
      { say: 'بكام التبييض؟', notReply: NO_GENDERED_SECOND_PERSON },
    ],
  },
];
