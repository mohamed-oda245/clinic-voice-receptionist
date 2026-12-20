#!/usr/bin/env node
// Contract checks the scripted scenarios do not cover.
//
// The scenarios in scenarios.js walk 21 conversations, but they only assert the
// prices that were hard-coded into them. These checks read the clinic config and
// assert that what the engine says matches it, and that the caller's language is
// answered in the caller's language.
//
//   node test/contracts.js      # exit code 1 on any failure

const { handleMessage, newSession } = require('../lib/engine');
const { clinic } = require('../lib/clinic');

const ARABIC = /[\u0600-\u06FF]/;
let passed = 0;
const failures = [];

function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failures.push(`${name}${detail ? ` -> ${detail}` : ''}`);
    console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function ask(text, session = newSession()) {
  const { replies } = await handleMessage(session, text, null);
  return { replies, joined: (replies || []).join(' '), session };
}

async function main() {
  // Every configured price is the price the engine speaks, in English.
  for (const s of clinic.services) {
    const { joined } = await ask(`how much is the ${s.en}?`);
    const price = s.priceEn.replace(/^from\s+/i, '').trim();
    check(`the ${s.id} price comes from the config (${s.priceEn})`, joined.includes(price), joined.slice(0, 120));
  }

  // An Arabic question gets an Arabic answer, an English one does not.
  const ar = await ask('بكام التقويم؟');
  check('an Arabic question is answered in Arabic', ARABIC.test(ar.joined), ar.joined.slice(0, 120));
  check('an Arabic question is not answered with English prices', !/EGP\s?[\d,]/.test(ar.joined), ar.joined.slice(0, 120));

  const en = await ask('how much are braces?');
  check('an English question is answered in English', !ARABIC.test(en.joined), en.joined.slice(0, 120));

  // The language sticks for the rest of the call.
  const mixed = newSession();
  await ask('بكام الكشف؟', mixed);
  const after = await ask('and the cleaning?', mixed);
  check('a later English turn switches the answer to English', !ARABIC.test(after.joined), after.joined.slice(0, 120));

  // The clinic it loads is the clinic it names.
  const who = await ask('what clinic is this?');
  check(`the assistant names the configured clinic (${clinic.nameEn})`, who.joined.includes(clinic.nameEn.split(' ')[0]), who.joined.slice(0, 120));

  console.log(`\n${passed} contract checks passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nfailures:');
    for (const f of failures) console.log('  -', f);
  }
  process.exit(failures.length ? 1 : 0);
}

main();
