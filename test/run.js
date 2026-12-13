#!/usr/bin/env node
// Runs every scripted conversation through the real engine and prints what
// passed, what failed, how fast each turn answered, and how long the replies
// are (a phone answer has to stay short).
//
//   node test/run.js            # all scenarios
//   node test/run.js --json     # machine-readable report
//
// Exit code is 1 if anything fails, so CI can gate on it.

const scenarios = require('./scenarios');
const { handleMessage, newSession, summary } = require('../lib/engine');

const MAX_REPLY_CHARS = 600;

async function runOne(sc) {
  const session = newSession(sc.now);
  const failures = [];
  const timings = [];
  let lastSummary = null;

  for (const step of sc.steps) {
    const t0 = process.hrtime.bigint();
    const { replies } = await handleMessage(session, step.say, null);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    timings.push({ say: step.say, ms, replies });
    lastSummary = summary(session);

    const joined = (replies || []).join('\n');

    if (step.expectNoReplies) {
      if (replies.length !== 0) failures.push(`"${step.say}": expected no reply, got ${replies.length}`);
    } else if (replies.length === 0) {
      failures.push(`"${step.say}": no reply at all`);
    }

    if (step.expectReply && !step.expectReply.test(joined)) {
      failures.push(`"${step.say}": reply did not match ${step.expectReply} -> ${joined.slice(0, 120)}`);
    }
    if (step.expectNot && step.expectNot.test(joined)) {
      failures.push(`"${step.say}": reply matched a forbidden pattern ${step.expectNot} -> ${joined.slice(0, 120)}`);
    }
    if ('expectFlow' in step && session.flow !== step.expectFlow) {
      failures.push(`"${step.say}": flow was ${session.flow}, expected ${step.expectFlow}`);
    }
    if ('expectLang' in step && session.lang !== step.expectLang) {
      failures.push(`"${step.say}": lang was ${session.lang}, expected ${step.expectLang}`);
    }
    if ('expectBooking' in step) {
      const has = Boolean(session.lastBooking);
      if (has !== step.expectBooking) failures.push(`"${step.say}": booking=${has}, expected ${step.expectBooking}`);
    }
    if ('expectCallback' in step) {
      const has = Boolean(session.lastCallback);
      if (has !== step.expectCallback) failures.push(`"${step.say}": callback=${has}, expected ${step.expectCallback}`);
    }
    if ('expectHandoff' in step && Boolean(session.handedOff) !== step.expectHandoff) {
      failures.push(`"${step.say}": handedOff=${session.handedOff}, expected ${step.expectHandoff}`);
    }
    for (const r of replies || []) {
      if (r.length > MAX_REPLY_CHARS) {
        failures.push(`"${step.say}": reply is ${r.length} chars, over the ${MAX_REPLY_CHARS} a phone answer allows`);
      }
    }
  }

  const avgMs = timings.reduce((a, t) => a + t.ms, 0) / Math.max(1, timings.length);
  return { name: sc.name, steps: sc.steps.length, ok: failures.length === 0, failures, avgMs, timings, summary: lastSummary };
}

(async () => {
  const wantJson = process.argv.includes('--json');
  const results = [];
  for (const sc of scenarios) results.push(await runOne(sc));

  const passed = results.filter((r) => r.ok).length;
  const total = results.length;
  const allTimings = results.flatMap((r) => r.timings.map((t) => t.ms));
  const avg = allTimings.reduce((a, b) => a + b, 0) / Math.max(1, allTimings.length);
  const p95 = (() => {
    const sorted = allTimings.slice().sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || 0;
  })();

  const report = {
    passed,
    total,
    passRate: Math.round((passed / total) * 1000) / 10,
    turns: allTimings.length,
    avgMs: Math.round(avg * 100) / 100,
    p95Ms: Math.round(p95 * 100) / 100,
    results,
  };

  if (wantJson) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    for (const r of results) {
      const mark = r.ok ? 'PASS' : 'FAIL';
      process.stdout.write(`${mark}  ${r.name}  (${r.steps} turns, ${Math.round(r.avgMs * 100) / 100} ms/turn)\n`);
      for (const f of r.failures) process.stdout.write(`      - ${f}\n`);
    }
    process.stdout.write('\n');
    process.stdout.write(`pass rate  ${passed}/${total}  (${report.passRate}%)\n`);
    process.stdout.write(`turns      ${report.turns}\n`);
    process.stdout.write(`latency    avg ${report.avgMs} ms, p95 ${report.p95Ms} ms (engine only, no network)\n`);
  }

  process.exit(passed === total ? 0 : 1);
})();
