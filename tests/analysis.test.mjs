import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED,
  buildIndex,
  parseRows,
  extract,
  analyze,
  weights,
  predict,
  eligibleForDraft,
  investigate,
  similarDomains,
  caseAnswer,
} from '../src/engine.mjs';
import { noticeLines, records, sha } from '../src/io.js';
const index = buildIndex(SEED);
const first = analyze(SEED[0], index);
const review = {
  status: 'Confirmed',
  reviewer: 'Test',
  notes: 'Verified against source',
  flags: ['Reused payment ID'],
  category: 'Investment fraud',
};
const settings = { weights, threshold: 70 };
test('mixed script, defanged URL, email, phone, handles and inert payment link', () => {
  const f = extract(
    'லாபம் hxxps://a[.]test/one. @support 9999999999 upi://pay?pa=user%40demo help@contact.test',
  );
  assert.deepEqual(f.domains, ['a.test']);
  assert.deepEqual(f.upi, ['user@demo']);
  assert.deepEqual(f.handles, ['@support']);
  assert.deepEqual(f.phone, ['9999999999']);
  assert.deepEqual(f.email, ['help@contact.test']);
  assert.equal(predict('லாபம்').name, 'Investment fraud');
  assert.equal(predict('unfamiliar words').confidence, null);
});
test('preserve leading zeros, block duplicate IDs and respect input cap', () => {
  const row = {
    'Complaint ID': '0001',
    'Crime Additional Information': 'test',
    'Suspect 1': 'a@demo',
  };
  assert.equal(parseRows([row])[0].id, '0001');
  assert.equal(parseRows([row])[0].suspect, 'a@demo');
  assert.throws(() => parseRows([row, row]));
  assert.throws(() => parseRows(Array(2001).fill(row)));
  assert.throws(() => parseRows([{ ...row, 'Complaint ID': '__proto__' }]));
});
test('the three illustrated measures have different meanings', () => {
  assert.equal(first.risk.value, 90);
  assert.equal(first.risk.percent, 83);
  assert.equal(first.payment.value, 80);
  assert.equal(first.risk.hits.length, 5);
  assert.equal(first.age, 8);
  assert.equal(first.linked.length, 2);
  assert.equal(analyze(SEED[0], index, weights, 85).risk.value, 70);
  assert.equal(
    analyze(SEED[0], index, { ...weights, claims: 5 }).risk.value,
    88,
  );
});
test('missing capture stays incomplete, unseen payment data stays unknown', () => {
  const denied = analyze(SEED[4], index);
  assert.equal(denied.level, 'Incomplete');
  assert.equal(denied.payment.value, null);
  assert.equal(analyze(SEED[5], index).level, 'Low');
  assert.equal(analyze(SEED[1], index).final, 'https://bluepeak.test/activate');
});
test('a new row never inherits synthetic captures or register findings', () => {
  const row = { ...SEED[0], id: 'T1', source: 'Imported' };
  const result = analyze(row, buildIndex([row, ...SEED]));
  assert.equal(result.site, null);
  assert.equal(result.linked.length, 3);
  assert.deepEqual(similarDomains('bluepeakk.test'), ['bluepeak.test']);
  assert.deepEqual(similarDomains('bluepeak.example'), ['bluepeak.test']);
});
test('officer review, a supported flag, a classification and a capture are required', () => {
  for (const change of [
    { status: 'Rejected' },
    { status: 'Further examination' },
    { category: 'Benign' },
    { flags: [] },
    { notes: '' },
    { flags: ['Unknown'] },
  ]) {
    assert.throws(() => noticeLines(first, { ...review, ...change }, 'sample'));
  }
  assert.equal(eligibleForDraft(first, review, null), false);
  assert.ok(noticeLines(first, review, 'sample').join(' ').includes(first.id));
});
test('change report suppresses the prior draft action', () => {
  const row = records(
    [first],
    { [first.id]: review },
    { [first.id]: 'now' },
  )[0];
  assert.equal(row['Updated UPI'], 'orbit52@demo');
  assert.equal(row['Next action'], 'Collect updated evidence');
});
test('local analysis stops before OCR on denial or mismatched bytes', async () => {
  const noop = () => {};
  assert.match(
    await investigate(SEED[4], index, settings, null, {}, noop),
    /CAPTCHA/,
  );
  const input = { id: first.id, hash: 'wrong', blob: new Blob(['case']) };
  assert.match(
    await investigate(first, index, settings, input, { digest: sha }, noop),
    /integrity/,
  );
});
test('OCR disagreement routes to a human while a matching code allows scoring', async () => {
  const blob = new Blob(['case']),
    asset = { blob, hash: await sha(blob), id: first.id };
  const run = (matches) =>
    investigate(
      first,
      index,
      settings,
      asset,
      { digest: sha, read: async () => ({ pa: 'orbit47@demo', matches }) },
      () => {},
    );
  assert.match(await run(false), /could not be reconciled/);
  assert.match(await run(true), /Prioritize manual review/);
});
test('local case answers cite supporting IDs and abstain on unrelated questions', () => {
  assert.match(caseAnswer('What is shared?', first, index)[1], /NCRP-26038/);
  assert.match(caseAnswer('weather', first, index)[0], /I can explain/);
});
