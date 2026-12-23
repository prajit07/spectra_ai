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
import {
  noticeModel,
  initialNotice,
  ready,
  officerSample,
  recipientSample,
  asWord,
} from '../src/notice.mjs';
import { indexRows, trace, graph, sample, presets } from '../ledger/trail.mjs';
import { records, sha } from '../src/io.js';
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
    assert.throws(() =>
      noticeModel(
        first,
        { ...review, ...change },
        'sample',
        initialNotice(first, review),
      ),
    );
  }
  assert.equal(eligibleForDraft(first, review, null), false);
  assert.ok(
    noticeModel(
      first,
      review,
      'sample',
      initialNotice(first, review),
    ).complaint.includes(first.id),
  );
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
test('officer and recipient are separate, placeholders block export', async () => {
  const fields = initialNotice(first, review);
  assert.equal(ready(fields), false);
  Object.assign(fields, officerSample, recipientSample);
  assert.equal(ready(fields), true);
  for (const key of Object.keys(fields).filter((k) => k !== 'links'))
    assert.equal(ready({ ...fields, [key]: ' ' }), false, key);
  const model = noticeModel(first, review, 'testhash', fields);
  assert.match(model.sign[0], /Kavya/);
  assert.ok(model.head.join(' ').includes(fields.email));
  assert.ok(model.evidence[0].includes(review.reviewer));
  assert.ok((await asWord(model)).size > 1000);
  assert.equal(
    ready({ ...fields, links: [{ url: 'javascript:demo', remark: 'bad' }] }),
    false,
  );
});
test('reference demo has six deposits, three onward layers and distinct gross flow', () => {
  const book = indexRows(sample(), true);
  for (const [name] of presets) assert.ok(trace(book, name).hops_count);
  const trail = trace(book, 'ACC-2847');
  assert.equal(trail.total_flow_amount, 1196800);
  assert.equal(trail.layer_count, 3);
  assert.equal(trail.hops_count, 24);
  assert.equal(trail.unique_accounts_count, 10);
  assert.equal(trail.hops[2].time_elapsed_minutes, 8.2);
  assert.equal(trace(book, 'ACC-2847', 'INBOUND').total_flow_amount, 320000);
  assert.equal(trace(book, 'ACC-2847', 'BOTH', 1).hops_count, 12);
  assert.equal(trace(book, 'ACC-2847', 'OUTBOUND', 1, 76000).hops_count, 1);
  assert.equal(trace(book, 'ACC-3106').hops_count, 3);
  assert.equal(
    graph(trail, true).elements.filter((x) => x.data.type === 'Device').length,
    1,
  );
  assert.equal(
    graph(trail, false).elements.filter((x) => x.data.type === 'Device').length,
    0,
  );
});
test('exclude incomplete rows, prevent time reversal, validate currency and IDs', () => {
  const [a, b] = sample();
  assert.equal(
    trace(indexRows([a, { ...b, status: 'FAILED' }]), a.sender_account_id)
      .hops_count,
    1,
  );
  assert.equal(
    trace(
      indexRows([a, { ...b, timestamp: '2025-01-02T00:00:00Z' }]),
      a.sender_account_id,
    ).hops_count,
    1,
  );
  assert.throws(() => indexRows([a, a]));
  for (const bad of [
    { currency: 'USD' },
    { amount: '0.009' },
    { timestamp: '2026-01-01' },
  ])
    assert.throws(() => indexRows([{ ...a, ...bad }]));
});
test('transaction browser model indexes 100,000 rows and caps the graph', () => {
  const record = sample()[0];
  const many = Array.from({ length: 100000 }, (_, i) => ({
    ...record,
    transaction_id: 'T' + i,
    receiver_account_id: 'B' + i,
    amount: '0.01',
    complaint_id: '',
  }));
  const b = indexRows(many);
  const t = trace(b, record.sender_account_id);
  assert.equal(t.hops_count, 100000);
  assert.equal(t.total_flow_amount, 1000);
  assert.ok(graph(t, false).limited);
  assert.throws(() => indexRows([...many, record]));
});
