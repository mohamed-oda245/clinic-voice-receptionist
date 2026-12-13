// Scripted conversations for the voice receptionist.
//
// Every case is a caller talking to the same engine the page uses. A step can
// assert on the reply text, the conversation state, or both. The runner in
// run.js prints a pass rate, latency per turn and the cost of the call, which is
// the number the demo page shows a clinic owner.
//
// The order under test is the thirty-turn call the reviewer approved (v13):
// the salaam is returned first with the short opener and no explanation of the
// technology, the human route is never offered up front and appears only when the
// caller asks for a person or the call leaves the script, a referral is
// acknowledged before the transfer line, a pain already reported is never asked
// about again, a fallback slot is offered "في مواعيد العمل" with "هنحاول", and the
// call closes with the reference, the arrival time, the address, the change path
// and a sign-off the caller answers.

const NO_GENDERED_SECOND_PERSON = /قولي\b|حابب|عايز|تحبي|عايزة|بتعملي|خدي\b/;

module.exports = [
  {
    name: 'AR: the salaam is returned before the brand line, short opener, no tech explanation',
    steps: [
      {
        say: 'السلام عليكم',
        expectReply: /^وعليكم السلام[\s\S]*عيادة سمايل[\s\S]*أقدر أساعدك إزاي/,
        notReply: /ذكاء اصطناعي/,
        expectLang: 'ar',
      },
    ],
  },
  {
    name: 'EN: greeting answers in English, short opener, no tech explanation',
    steps: [
      { say: 'hello', expectReply: /Smile Dental[\s\S]*automated assistant[\s\S]*How can I help/, expectLang: 'en' },
    ],
  },
  {
    name: 'AR: the human route is never offered up front, only the name question',
    steps: [
      { say: 'السلام عليكم', notReply: /تحويلك|أحولك|حد من الفريق/ },
      { say: 'ممكن أحجز', expectFlow: 'name', expectReply: /اسمك الأول/, notReply: /أحولك|حد من الفريق/ },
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
    steps: [{ say: 'مواعيد العمل امتى؟', expectReply: /عشرة صباحاً[\s\S]*لحد عشرة مساءً/, notReply: /[٠-٩]/ }],
  },
  {
    name: 'AR: branches and address',
    steps: [{ say: 'الفرع فين؟', expectReply: /مدينة نصر[\s\S]*التجمع/ }],
  },
  {
    name: 'AR: the recorded v13 call, turn for turn',
    // the call was recorded on the morning of 10 December 2026; replay it on that clock
    now: '2026-12-10T09:00:00+02:00',
    steps: [
      { say: 'ألو، السلام عليكم.', expectReply: /^وعليكم السلام\. عيادة سمايل، أنا ياسمين المساعد الآلي\. أقدر أساعدك إزاي\؟/ },
      { say: 'أيوه مساء الخير، أنا كنت عايز أحجز ميعاد عند الدكتور لو سمحت.', expectFlow: 'name', expectReply: /تحت أمرك\. أقدر أخد اسمك الأول\؟/ },
      { say: 'محمود.', expectFlow: 'type', expectReply: /^أهلاً يا محمود\. حضرتك أول مرة/ },
      { say: 'أول مرة، أنا سمعت عن العيادة من صاحبي وقال لي الدكتور شاطر.', expectFlow: 'reason', expectReply: /نورت يا محمود، وكلام صاحبك عن الدكتور يسعدنا\. إيه اللي محتاج تعمله\؟/ },
      { say: 'عندي سن مكسور من يومين، ولحد دلوقتي بيوجعني، ومحتاج كمان تنظيف.', expectFlow: 'slot', expectReply: /سلامتك يا محمود\. لو الوجع شديد كده، يبقى محتاج تشوف الدكتور النهاردة\. عندي النهاردة الساعة ستة، أو السبت الصبح عشرة/ },
      { say: 'النهاردة ستة صعب عليا، أنا لسه خارج من الشغل.', expectFlow: 'post_slot', expectReply: /^تمام، يبقى السبت الصبح عشرة\. ولو الوجع زاد قبل الميعاد، كلمنا في مواعيد العمل/ },
      { say: 'تمام، ده أحسن.', expectFlow: 'post_slot', expectReply: /^الكشف بيشوف السن المكسور الأول، وبعدها بنحدد التنظيف\./ },
      { say: 'طيب وبكام التنظيف؟ عشان أنا عايز أعرف التكلفة قبل ما أجي.', expectFlow: 'post_slot', expectReply: /^تنظيف الأسنان بيبدأ من تمنميّة جنيه\. السعر النهائي بيتحدد بعد الكشف، لأن في أكتر من نوع تنظيف\. تحب أحجزلك الكشف مع التنظيف\؟/ },
      { say: 'تمام، خلاص.', expectFlow: 'insurance', expectReply: /حضرتك بتتعامل بتأمين ولا الحساب كاش\؟/ },
      { say: 'مفيش تأمين، هحاسب كاش.', expectFlow: 'branch', expectReply: /^تمام، الحساب كاش عادي\. عندنا فرعين، مدينة نصر والتجمع/ },
      { say: 'مدينة نصر، أنا ساكن قريب منها.', expectFlow: 'phone', expectReply: /^عشان نتأكد من الحجز، ممكن رقم الموبايل\؟/ },
      { say: 'صفر واحد صفر صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة', expectFlow: 'phone_confirm', expectReply: /^صفر واحد صفر صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة\. صح كده\؟/ },
      { say: 'أيوه صح.', expectFlow: 'confirm', expectReply: /^محمود، كشف وتنظيف، السبت اتناشر ديسمبر، الساعة عشرة الصبح، فرع مدينة نصر\. صح كده\؟/ },
      { say: 'أيوه تمام.', expectFlow: 'signoff', expectReply: /^الحجز اتأكد\. رقم الحجز دي سي[\s\S]*تعالى قبل الميعاد بربع ساعة، وعنوان فرع مدينة نصر عشر شارع عباس العقاد، الدور التاني[\s\S]*كلمنا على نفس الرقم/ },
      { say: 'تمام، شكراً جزيلاً.', expectReply: /^شكراً لاتصالك يا محمود، نشوفك السبت إن شاء الله\.$/, expectBooking: true },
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
      { say: '٠١٠٠١٢٣٤٥٦٧', expectReply: /وصلني طلبك[\s\S]*بحولك[\s\S]*هنكلمك/ },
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
  {
    name: 'AR: a day name is not a name, the name step asks again',
    steps: [
      { say: 'السلام عليكم' },
      { say: 'ممكن أحجز', expectFlow: 'name' },
      { say: 'الخميس', expectFlow: 'name', expectReply: /الاسم الأول/ },
    ],
  },
  {
    name: 'AR: a single letter is not a name',
    steps: [
      { say: 'السلام عليكم' },
      { say: 'ممكن أحجز', expectFlow: 'name' },
      { say: 'م', expectFlow: 'name', expectReply: /الاسم الأول/ },
    ],
  },
  {
    name: 'AR: digits are not a name',
    steps: [
      { say: 'السلام عليكم' },
      { say: 'ممكن أحجز', expectFlow: 'name' },
      { say: '1234', expectFlow: 'name', expectReply: /الاسم الأول/ },
    ],
  },
  {
    name: 'AR: a day name inside a longer name is still accepted',
    steps: [
      { say: 'السلام عليكم' },
      { say: 'ممكن أحجز', expectFlow: 'name' },
      { say: 'أحمد الخميس', expectFlow: 'type', expectReply: /أهلاً يا أحمد الخميس/ },
    ],
  },
  {
    name: 'EN: a day name in English is not a name',
    steps: [
      { say: 'hello' },
      { say: 'I want to book', expectFlow: 'name' },
      { say: 'thursday', expectFlow: 'name', expectReply: /first name/ },
    ],
  },
  {
    name: 'AR: a services question gets a short spoken answer, not a price list or a menu of guesses',
    steps: [
      {
        say: 'إيه الخدمات اللي عندكم؟',
        expectReply: /كشف وتنظيف وتبييض وتقويم[\s\S]*أحجزلك ميعاد/,
        notReply: /جرب تسألني|مش فاهم قصدك|جنيه|[٠-٩]/,
        expectLang: 'ar',
      },
    ],
  },
  {
    name: 'AR: nothing spoken carries emoji or list markers',
    steps: [
      { say: 'الفرع فين؟', expectReply: /مدينة نصر/, notReply: /[•*✅🙏😊]|[\u{1F300}-\u{1FAFF}]/u },
      { say: 'شكرا', notReply: /[•*✅🙏😊]|[\u{1F300}-\u{1FAFF}]/u },
    ],
  },
];
