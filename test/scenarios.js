// Scripted conversations for the voice receptionist.
//
// Every case is a caller talking to the same engine the page uses. A step can
// assert on the reply text, the conversation state, or both. The runner in
// run.js prints a pass rate, latency per turn and the cost of the call, which
// is the number the demo page shows a clinic owner.

module.exports = [
  {
    name: 'AR: greeting opens with the clinic welcome',
    steps: [
      { say: 'السلام عليكم', expectReply: /عيادة سمايل/, expectLang: 'ar' },
    ],
  },
  {
    name: 'EN: greeting answers in English',
    steps: [{ say: 'hello', expectReply: /Welcome to Smile Dental Clinic/, expectLang: 'en' }],
  },
  {
    name: 'AR: price of whitening',
    steps: [{ say: 'بكام التبييض؟', expectReply: /٣٥٠٠/, expectLang: 'ar' }],
  },
  {
    name: 'AR: full price list on request',
    steps: [{ say: 'عايز اعرف الاسعار', expectReply: /كشف[\s\S]*تنظيف[\s\S]*تبييض/ }],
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
    name: 'AR: full booking, end to end',
    steps: [
      { say: 'عايز احجز', expectFlow: 'service' },
      { say: 'كشف', expectFlow: 'branch' },
      { say: 'مدينة نصر', expectFlow: 'day' },
      { say: 'بكره', expectFlow: 'time' },
      { say: '٥ العصر', expectFlow: 'name' },
      { say: 'أحمد', expectFlow: 'confirm' },
      { say: 'أيوه', expectReply: /رقم الحجز: DC-/, expectBooking: true },
    ],
  },
  {
    name: 'EN: full booking, end to end',
    steps: [
      { say: 'I want to book an appointment', expectFlow: 'service' },
      { say: 'cleaning', expectFlow: 'branch' },
      { say: '2', expectFlow: 'day' },
      { say: 'tomorrow', expectFlow: 'time' },
      { say: '4pm', expectFlow: 'name' },
      { say: 'Sara', expectFlow: 'confirm' },
      { say: 'yes', expectReply: /Reference: DC-/, expectBooking: true },
    ],
  },
  {
    name: 'Franco-Arab: booking in Latin letters counts as Arabic',
    steps: [
      { say: '3ayez a7gz', expectFlow: 'service', expectLang: 'ar' },
      { say: 'تنظيف', expectFlow: 'branch' },
      { say: 'nasr', expectFlow: 'day' },
      { say: 'bokra', expectFlow: 'time' },
      { say: '6', expectFlow: 'name' },
      { say: 'Mona', expectFlow: 'confirm' },
      { say: 'aywa', expectBooking: true },
    ],
  },
  {
    name: 'AR: booking cancelled at the confirm step',
    steps: [
      { say: 'احجز كشف', expectFlow: 'branch' },
      { say: '1', expectFlow: 'day' },
      { say: 'السبت', expectFlow: 'time' },
      { say: '١٢', expectFlow: 'name' },
      { say: 'هالة', expectFlow: 'confirm' },
      { say: 'لا', expectReply: /اتلغى/, expectBooking: false },
    ],
  },
  {
    name: 'AR: medical question is handed to the team, never answered',
    steps: [
      {
        say: 'عندي وجع شديد في ضرسي وورم',
        expectReply: /فريق|دكتور/,
        expectNot: /خد (مضاد|مسكن)|جرعة|تشخيص/,
        expectHandoff: true,
      },
    ],
  },
  {
    name: 'AR: emergency mid-booking drops the booking and hands off',
    steps: [
      { say: 'عايز احجز', expectFlow: 'service' },
      { say: 'في نزيف جامد', expectReply: /فريق|دكتور/, expectFlow: null },
    ],
  },
  {
    name: 'AR: asking for a human starts the callback',
    steps: [{ say: 'عايز أكلم حد', expectFlow: 'cb_name' }],
  },
  {
    name: 'AR: full callback with an Egyptian mobile number',
    steps: [
      { say: 'ممكن أكلم موظف؟', expectFlow: 'cb_name' },
      { say: 'منى', expectFlow: 'cb_phone' },
      { say: '01001234567', expectReply: /CB-/, expectCallback: true },
    ],
  },
  {
    name: 'AR: short phone number is rejected, not saved',
    steps: [
      { say: 'عايز أكلم حد', expectFlow: 'cb_name' },
      { say: 'سامي', expectFlow: 'cb_phone' },
      { say: '1234', expectReply: /رقم/, expectFlow: 'cb_phone', expectCallback: false },
    ],
  },
  {
    name: 'AR: payment question never starts a booking',
    steps: [
      { say: 'في دفع مقدم؟', expectReply: /مجان|مفيش دفع/, expectFlow: null },
    ],
  },
  {
    name: 'AR: price question mid-booking answers, then resumes the flow',
    steps: [
      { say: 'عايز احجز', expectFlow: 'service' },
      { say: 'بكام التنظيف؟', expectReply: /٨٠٠/ },
      { say: 'تنظيف', expectFlow: 'branch' },
      { say: 'مدينة نصر', expectFlow: 'day' },
    ],
  },
  {
    name: 'AR: a bare digit answers the branch question without switching language',
    steps: [
      { say: 'عايز احجز كشف', expectFlow: 'branch', expectLang: 'ar' },
      { say: '1', expectFlow: 'day', expectLang: 'ar' },
    ],
  },
  {
    name: 'AR: unknown message gets a useful redirect, not a dead end',
    steps: [
      { say: 'مرحبا', expectLang: 'ar' },
      { say: 'asdkjhasd', expectReply: /الأسعار|احجز|بكام/, expectLang: 'ar' },
    ],
  },
  {
    name: 'AR: emoji only still gets a real answer',
    steps: [{ say: '😀😀', expectReply: /الأسعار|احجز|بكام/ }],
  },
  {
    name: 'empty input produces no reply and no turn',
    steps: [{ say: '   ', expectNoReplies: true }],
  },
  {
    name: 'AR: very long message is handled',
    steps: [
      {
        say: 'السلام عليكم أنا عايز أعرف كل حاجة عن العيادة من أول الأسعار والمواعيد والفروع وطريقة الحجز وكل التفاصيل لأني بفكر أحجز لأمي وأختي كمان ومحتاج أعرف لو فيه خصم للعيلة',
        expectReply: /.+/,
      },
    ],
  },
  {
    name: 'AR: thanks closes politely',
    steps: [{ say: 'شكرا', expectReply: /العفو/ }],
  },
  {
    name: 'EN: language switches after a full English sentence',
    steps: [
      { say: 'مرحبا', expectLang: 'ar' },
      { say: 'I need to know your opening hours please', expectLang: 'en', expectReply: /open/i },
    ],
  },
  {
    name: 'AR: booking with the service named skips the service question',
    steps: [{ say: 'عايز أحجز تبييض', expectFlow: 'branch' }],
  },
  {
    name: 'AR: price plus booking intent answers the price',
    steps: [{ say: 'أنا عايز أحجز كشف بكام؟', expectReply: /٣٠٠/ }],
  },
  {
    name: 'AR: Arabic-Indic digits accepted as a phone number',
    steps: [
      { say: 'عايز أكلم حد', expectFlow: 'cb_name' },
      { say: 'كريم', expectFlow: 'cb_phone' },
      { say: '٠١٠٠١٢٣٤٥٦٧', expectReply: /CB-/, expectCallback: true },
    ],
  },
  {
    name: 'AR: out-of-scope small talk still offers the next step',
    steps: [{ say: 'انت مين؟', expectReply: /الأسعار|احجز|مواعيد|بكام/ }],
  },
];
