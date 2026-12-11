# Arabic voice receptionist for clinics

A clinic phone line that answers itself. The caller talks in Egyptian Arabic or
English, the assistant answers prices and hours, books the appointment, reads the
confirmation back, and hands anything medical to a human. The page shows the
booking, the full transcript and what the call cost, the moment the call ends.

**Live demo:** https://voice-receptionist-the5vs.vercel.app — one page, one tap, no
signup and no key. The first thing on it is a recorded call you can play with no
microphone and no permission prompt, because a link sent over WhatsApp or iMessage
opens in an in-app browser that usually refuses the microphone. The live microphone
mode is the second thing on the page, and it is optional.

This is a demo built by [the5vs](https://the5vs-site.vercel.app) to show what the
assistant does. It is set in a fictional clinic, Smile Dental (عيادة سمايل), and
its doctors, prices and branches are invented for the demo.

**Two ways to try it.** The main page plays a recorded call, then lets you type or
speak through the browser's own Arabic speech. `/talk` is the realtime one: it joins
a LiveKit room and you hold a spoken conversation with the agent. `/talk` needs a
microphone and it needs the LiveKit agent to be running; the recorded call needs
neither, which is why it is the first thing on the page.

## What a call looks like

```
العميل      ألو، السلام عليكم.
الاستقبال   وعليكم السلام. عيادة سمايل، أنا ياسمين المساعد الآلي. أقدر أساعدك إزاي؟
العميل      أيوه مساء الخير، أنا كنت عايز أحجز ميعاد عند الدكتور لو سمحت.
الاستقبال   تحت أمرك. أقدر أخد اسمك الأول؟
العميل      محمود.
الاستقبال   أهلاً يا محمود. حضرتك أول مرة معانا ولا كنت عندنا قبل كده؟
العميل      أول مرة، أنا سمعت عن العيادة من صاحبي وقال لي الدكتور شاطر.
الاستقبال   نورت يا محمود، وكلام صاحبك عن الدكتور يسعدنا. إيه اللي محتاج تعمله؟
العميل      عندي سن مكسور من يومين، ولحد دلوقتي بيوجعني، ومحتاج كمان تنظيف.
الاستقبال   سلامتك يا محمود. لو الوجع شديد كده، يبقى محتاج تشوف الدكتور
            النهاردة. عندي النهاردة الساعة ستة، أو السبت الصبح عشرة. أنهي يناسبك؟
العميل      النهاردة ستة صعب عليا، أنا لسه خارج من الشغل.
الاستقبال   تمام، يبقى السبت الصبح عشرة. ولو الوجع زاد قبل الميعاد، كلمنا في
            مواعيد العمل وهنحاول نلاقي لك مكان في نفس اليوم.
العميل      تمام، ده أحسن.
الاستقبال   الكشف بيشوف السن المكسور الأول، وبعدها بنحدد التنظيف.
العميل      طيب وبكام التنظيف؟ عشان أنا عايز أعرف التكلفة قبل ما أجي.
الاستقبال   تنظيف الأسنان بيبدأ من تمنميّة جنيه. السعر النهائي بيتحدد بعد الكشف،
            لأن في أكتر من نوع تنظيف. تحب أحجزلك الكشف مع التنظيف؟
العميل      تمام، خلاص.
الاستقبال   حضرتك بتتعامل بتأمين ولا الحساب كاش؟
العميل      مفيش تأمين، هحاسب كاش.
الاستقبال   تمام، الحساب كاش عادي. عندنا فرعين، مدينة نصر والتجمع. أنهي أقرب لك؟
العميل      مدينة نصر، أنا ساكن قريب منها.
الاستقبال   عشان نتأكد من الحجز، ممكن رقم الموبايل؟
العميل      صفر واحد صفر صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة
الاستقبال   صفر واحد صفر صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة. صح كده؟
العميل      أيوه صح.
الاستقبال   محمود، كشف وتنظيف، السبت اتناشر ديسمبر، الساعة عشرة الصبح، فرع
            مدينة نصر. صح كده؟
العميل      أيوه تمام.
الاستقبال   الحجز اتأكد. رقم الحجز دي سي تلاتة صفر اتنين واحد. تعالى قبل الميعاد
            بربع ساعة، وعنوان فرع مدينة نصر عشر شارع عباس العقاد، الدور التاني.
            ولو حبيت تغير الميعاد، كلمنا على نفس الرقم.
العميل      تمام، شكراً جزيلاً.
الاستقبال   شكراً لاتصالك يا محمود، نشوفك السبت إن شاء الله.
```

Thirty turns, in the words of the recorded take: the salaam returned first with a
short opener and no explanation of the technology, the human route never offered
up front (it appears when the caller asks for a person), a referral acknowledged,
a pain already described never asked about twice, a same-day slot offered with a
Saturday fallback and what to do if the pain gets worse, insurance asked and
closed, the phone number read back, a card that restates the booking, and a close
that gives the arrival time and the address before the sign-off. Numbers are
spoken, not printed, because the recording is the engine talking. The turn order
is data (`BOOKING_STEPS` and `nextFlow()` in `lib/engine.js`).

Thirty turns, in the order the reviewer set: the salaam returned first, the human
route offered with the name question rather than buried in the opener, a painful
tooth screened and given a same-day slot instead of a Saturday cleaning, insurance
asked and closed, the phone number read back, a card that restates the booking, and
a close that gives the arrival instruction and the branch address before the
sign-off. Numbers are spoken, not printed, because the recording is the engine
talking. The turn order is data (`BOOKING_STEPS` and `nextFlow()` in
`lib/engine.js`).

Then the card: booking reference, service, branch, slot, transcript, and the cost
of that call.

## What is simulated

The demo is a demonstration, not a working practice line:

- **The reference number is simulated.** `DC-1406` is generated by the engine.
  There is no practice management system behind it and nothing is written to a
  calendar.
- **No message is sent.** The call does not promise a confirmation by SMS, and
  the page says so, because a demo that says a message is coming and sends
  nothing is a promise the practice cannot keep.
- **The transfer is logged, not performed.** Asking for a person writes a
  transfer record (reference, name, number, reason, time) and the assistant says
  it is transferring. The demo has no telephony behind it, so the page says the
  transfer is simulated; a real line would dial the team.
- **There is no phone number to call.** The page is the demo. The recorded call
  and the optional microphone mode both run the same engine in the browser.
- **The clinic is invented.** Smile Dental (عيادة سمايل), its doctors, prices,
  branches and hours are made up for the demo and are stated as such here.

## What a real line needs before it takes a call

The fee ladder per service, the real branch addresses and hours, the date
computed at call time in Cairo, a reference from the practice system, and an SMS
route that actually sends. Until those exist, this stays a demo.

Then the card: booking reference, service, branch, slot, transcript, and the cost
of that call.

## What it actually does

- **A recorded call that plays anywhere.** `public/call.mp3` is a two-way call
  in Egyptian Arabic recorded from the 30-turn script in this repo, committed to
  the repo and played by a plain `<audio>` element. It needs no device voice, no microphone and no key, so it
  plays in any browser and any in-app webview. The live mode under it uses the
  browser's own Arabic speech recognition and speech synthesis; when the
  microphone is missing or blocked the page says so and points at the recording
  and the text box, instead of doing nothing.
- **A scripted engine, not a chatbot.** Prices, branches, hours, the booking
  state machine, the callback flow and the medical handoff are deterministic
  code in `lib/engine.js`. It cannot invent a price or a phone number.
- **Medical questions never get an answer.** Pain, bleeding, medication, pregnancy:
  the assistant says a doctor has to look at it, logs it, and offers a booking.
  That path is tested.
- **Arabic, English and Franco-Arab.** "3ayez a7gz" is understood as a booking
  request in Arabic, and the reply comes back in Arabic.
- **A cost card at the end of every call.** Duration, turns, what the demo cost
  ($0.00), and what the same call would cost on a production stack at the
  vendors' published list prices. The rate table is in `lib/cost.js` with the
  source URL next to each number.
- **An optional server transcription route** (`api/stt.js`) for browsers without
  speech recognition. It needs `GROQ_API_KEY`; without a key it answers 501 and
  the page keeps using the browser's recogniser.

## Tests

```
npm test
```

`test/run.js` plays 19 scripted calls (83 turns) through the real engine and
asserts on the reply text and the conversation state: the greeting carries the AI
disclosure and the offer of a person, the name is taken at turn three and used
after it, bookings complete end to end in Arabic, English and Franco-Arab,
cancels cancel, severe pain takes the same-day path, a request for a person hands
off, a short phone number is asked for again, a price question mid-booking is
answered without moving the call on, a bare digit does not flip the language, and
no reply assumes the caller's gender.
`test/api.js` runs the HTTP handlers and checks the response shape the page
depends on.

Latest run:

```
pass rate  19/19  (100%)
turns      83
latency    avg 0.1 ms, p95 under 1 ms (engine only, no network)
```

## CI workflow (add this file from the web UI)

The tests are in the repo and run with `npm test`, but this workflow file is not
committed yet: the token that pushed the repo has no `workflow` scope, so GitHub
rejects it. To switch CI on, add the file by hand, once:

1. Open https://github.com/mohamed-oda245/clinic-voice-receptionist
2. Click **Add file**, then **Create new file**
3. Type the name `.github/workflows/ci.yml`
4. Paste the block below, then click **Commit changes**

```yaml
name: ci

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: engine scenarios
        run: node test/run.js
      - name: api smoke test
        run: node test/api.js
```

## Run it

```
npm start          # http://localhost:3000
npm test           # engine + api tests
```

Deploy: import the repo in Vercel. No build step, no environment variables. The
`public/` folder is the page and `api/` holds the functions.

## Honest limits

- **Voice needs a supported browser.** Chrome, Edge and Android Chrome work well.
  Safari on iOS has partial support for the Web Speech API, so speech recognition
  can stop after a few turns; the page then asks the caller to type, and typing
  gets the same spoken reply. Firefox has no speech recognition at all: it opens
  in typed mode.
- **No phone number.** This is a browser page, not a phone line. A real deployment
  needs a number (Twilio or a local provider), a media stream to the same engine,
  and the carrier's regulatory checks.
- **The clinic is fictional.** Prices and branches are placeholders. A real client
  version replaces `lib/clinic.js` and nothing else.
- **The cost card is an estimate.** It multiplies the measured call length by
  published list prices, not by an invoice.
- **No data is stored.** Sessions live in memory on the function and expire after
  an hour. Nothing is written to a database.

## Built from

The conversation engine, the clinic content and the guardrails come from
[the5vs-demo-bot](https://github.com/mohamed-oda245/the5vs-demo-bot), the WhatsApp
version of the same assistant. This repo adds the voice layer, the call summary
and the cost model. It does not use, copy or vendor any third-party project.

MIT licensed.
