// Call cost model.
//
// The demo itself bills nothing: speech in and out run in the browser, and the
// conversation is the scripted engine in lib/engine.js. The rates below only
// label a finished call with what the same call would cost on a production
// stack, so a clinic owner can see the number before he asks for it.
//
// Rates are list prices read from the vendors' own pages on 2026-12-06:
//   Deepgram Voice Agent API, standard pay-as-you-go  $0.075 / min
//     (speech-to-text, the LLM turn and text-to-speech in one stream)
//     https://deepgram.com/pricing
//   Twilio Programmable Voice, inbound call           $0.0085 / min
//     https://www.twilio.com/en-us/voice/pricing
//   Twilio US local phone number                      $1.15 / month
//     https://www.twilio.com/en-us/phone-numbers
//
// These are published list prices, not a quote. Change the numbers here and
// every page and test picks them up.

const RATES = {
  voiceAgentPerMinute: 0.075,
  telephonyInboundPerMinute: 0.0085,
  numberPerMonth: 1.15,
};

function productionCost({ seconds = 0, numberMonths = 0 } = {}) {
  const minutes = Math.max(0, Number(seconds) || 0) / 60;
  const perMinute = RATES.voiceAgentPerMinute + RATES.telephonyInboundPerMinute;
  const call = minutes * perMinute;
  const rental = Math.max(0, Number(Number(numberMonths)) || 0) * RATES.numberPerMonth;
  return {
    minutes: round(minutes, 2),
    perMinute: round(perMinute, 4),
    call: round(call, 4),
    rental: round(rental, 2),
    total: round(call + rental, 4),
  };
}

function round(n, d) {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}

module.exports = { RATES, productionCost };
