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

## What a call looks like

```
العميل      عايز أحجز
الاستقبال   تمام! تحجز إيه؟ اختار من خدماتنا: كشف ٣٠٠ جنيه، تنظيف ٨٠٠...
العميل      كشف
الاستقبال   عندنا فرعين، أنهي واحد أقربلك؟
العميل      مدينة نصر
الاستقبال   ممتاز. أنهي يوم يناسبك؟
العميل      بكره
الاستقبال   وأنهي وقت؟ إحنا فاتحين يومياً من ١٠ صباحاً لـ ١٠ مساءً
العميل      ٦
الاستقبال   آخر خطوة: اسمك الكريم؟
العميل      نورا
الاستقبال   أكدلي الحجز: نورا، كشف، مدينة نصر، بكره الساعة ٦. صح كده؟
العميل      أيوه
الاستقبال   اتحجز. رقم الحجز: DC-4821
```

Then the card: booking reference, service, branch, slot, transcript, and the
cost of that call.

## What it actually does

- **A recorded call that plays anywhere.** `public/call.mp3` is a real 89-second
  two-way call in Egyptian Arabic, committed to the repo and played by a plain
  `<audio>` element. It needs no device voice, no microphone and no key, so it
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

`test/run.js` plays 30 scripted calls (66 turns) through the real engine and
asserts on the reply text and the conversation state: bookings complete, cancels
cancel, medical questions hand off, a short phone number is rejected, a garbled
message gets a useful redirect, a bare digit does not flip the language, and no
reply is longer than 600 characters (a phone answer has to stay short).
`test/api.js` runs the HTTP handlers and checks the response shape the page
depends on.

Latest run:

```
pass rate  30/30  (100%)
turns      66
latency    avg 0.2 ms, p95 under 1 ms (engine only, no network)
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
