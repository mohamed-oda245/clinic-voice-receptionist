// Smoke test for the HTTP layer: the same two calls the page makes.
// Runs the real handlers with a fake request/response, so a broken response
// shape fails here instead of on a clinic owner's phone.

const assert = require('assert');
const replyHandler = require('../api/reply');
const ratesHandler = require('../api/rates');
const { productionCost } = require('../lib/cost');

function fakeRes() {
  return {
    statusCode: 0,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(obj) {
      this.body = obj;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
  };
}

async function post(body) {
  const res = fakeRes();
  await replyHandler({ method: 'POST', body }, res);
  return res;
}

(async () => {
  const failures = [];
  const check = (name, fn) => {
    try {
      fn();
      console.log('PASS  ' + name);
    } catch (e) {
      failures.push(name + ': ' + e.message);
      console.log('FAIL  ' + name + '  ' + e.message);
    }
  };

  // a full booking over HTTP, the same path the page takes
  const sessionId = 'test-' + Date.now();
  const script = ['عايز احجز', 'نورا', 'أول مرة', 'تنظيف', 'لا', 'أربعة', 'تمام', 'كاش', 'مدينة نصر', '٠١٠٠١٢٣٤٥٦٧', 'أيوه', 'أيوه'];
  let last = null;
  for (const text of script) last = await post({ sessionId, text });

  check('POST /api/reply returns replies for every turn', () => {
    assert(last.statusCode === 200, 'status ' + last.statusCode);
    assert(Array.isArray(last.body.replies) && last.body.replies.length > 0, 'no replies');
  });
  check('a finished booking comes back on the response', () => {
    assert(last.body.booking && /^DC-\d{4}$/.test(last.body.booking.ref), 'no booking ref: ' + JSON.stringify(last.body.booking));
    assert(last.body.booking.service, 'booking has no service');
    assert(last.body.booking.branch, 'booking has no branch');
    assert(last.body.booking.day && last.body.booking.time, 'booking has no slot');
  });
  check('the response carries the turn count the page shows', () => {
    assert(last.body.turns === 12, 'turns ' + last.body.turns);
  });
  check('a non-POST call is refused', async () => {
    const res = fakeRes();
    await replyHandler({ method: 'GET' }, res);
    assert(res.statusCode === 405, 'status ' + res.statusCode);
  });

  const ratesRes = fakeRes();
  ratesHandler({ method: 'GET' }, ratesRes);
  check('GET /api/rates returns the rate table', () => {
    assert(ratesRes.body && ratesRes.body.voiceAgentPerMinute > 0, 'no rates');
  });
  check('a two minute call is priced at the listed rates', () => {
    const c = productionCost({ seconds: 120 });
    assert(Math.abs(c.call - 0.167) < 0.001, 'call cost ' + c.call);
    assert(c.perMinute === 0.0835, 'per minute ' + c.perMinute);
  });

  console.log('');
  if (failures.length) {
    console.log(failures.length + ' failure(s)');
    process.exit(1);
  }
  console.log('api smoke test passed');
})();
