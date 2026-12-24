import test from 'node:test';
import { readFile } from 'node:fs/promises';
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
  letterhead,
  ready,
  officerSample,
  recipientSample,
  asWord,
} from '../src/notice.mjs';
import { datasetReport } from '../frontend/dataset.mjs';
import {
  analyzePost,
  checkHistory,
  compareProfiles,
  directory,
  exampleFor,
  initialProfile,
  matchesFor,
} from '../src/social.mjs';
import {
  indexDataset,
  indexRows,
  trace,
  graph,
  sample,
  presets,
} from '../ledger/trail.mjs';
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
  assert.equal('evidence' in model, false);
  const content = JSON.stringify(model);
  for (const item of [
    review.reviewer,
    first.site.time,
    'testhash',
    'Reviewed by',
    'SHA-256',
    'capture time',
  ])
    assert.ok(!content.includes(item));
  assert.ok(content.includes(fields.name));
  const emblem = await readFile(new URL(letterhead.src));
  assert.ok((await asWord(model, emblem)).size > emblem.length);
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

function syntheticImport() {
  return {
    name: 'Synthetic test',
    accounts: [
      { id: 'A', name: 'Demo A', device: 'D1' },
      { id: 'B', device: 'D1' },
      { id: 'C', device: null },
      { id: 'D', device: null },
    ],
    transactions: [
      {
        id: 't2',
        sender: 'B',
        receiver: 'C',
        amount_paise: 10000,
        timestamp: '2026-01-01T00:03:00Z',
        channel: 'UPI',
        type: 'P2P',
        layering_stage: 'Normal',
        is_suspicious: false,
      },
      {
        id: 't1',
        sender: 'A',
        receiver: 'B',
        amount_paise: 12345,
        timestamp: '2026-01-01T05:31:00+05:30',
        channel: 'UPI',
        type: 'P2P',
        layering_stage: 'Placement',
        is_suspicious: true,
        just_below_threshold: true,
      },
    ],
    complaints: [
      { id: 'c1', account: 'A', transfer: 't1', amount_lost_inr: 123 },
      { id: 'c2', account: 'B', transfer: 't1' },
      { id: 'c3', account: 'B', transfer: null },
    ],
  };
}
test('raw JSON keeps correct denominations, offsets, device groups and complaint cardinality', () => {
  const input = syntheticImport(),
    book = indexDataset(input),
    source = book.source;
  assert.deepEqual(source.stats, {
    paise: 22345,
    suspicious: 1,
    below: 1,
    unspecified: 2,
    linked: 2,
    shared: 1,
  });
  assert.equal(source.devices.size, 1);
  assert.equal(source.complaints.get('c1').loss, 123);
  assert.deepEqual(source.byAccount.get('B'), ['c2', 'c3']);
  assert.equal(source.byTransfer.size, 1);
  const trail = trace(book, 'A', 'OUTBOUND');
  assert.equal(trail.total_flow_amount, 223.45);
  assert.equal(trail.hops_count, 2);
  const [one, two] = trail.hops;
  assert.deepEqual(one.complaint_ids, ['c1', 'c2']);
  assert.equal(one.status, 'UNSPECIFIED');
  assert.equal(one.amount, 123.45);
  assert.equal(one.is_suspicious, true);
  assert.equal(one.layering_stage, 'Placement');
  assert.equal(two.time_elapsed_minutes, 2);
  assert.deepEqual(two.complaint_ids, []);
  const g = graph(trail, false, source);
  assert.equal(g.elements.filter((e) => e.classes === 'node-device').length, 1);
  assert.equal(
    g.elements.filter((e) => e.classes.includes('edge-suspicious')).length,
    1,
  );
  const report = datasetReport(input);
  assert.equal(report.shared_indicators.length, 1);
  assert.equal(
    report.graph.elements.find((e) => e.data.id === 'transfer:t1').data
      .amount_minor,
    12345,
  );
  assert.equal(
    report.graph.elements.filter((e) => e.data.type === 'complaint').length,
    3,
  );
});
test('raw JSON rejects malformed records and dangling references before import', () => {
  for (const edit of [
    (x) => x.transactions.push(x.transactions[0]),
    (x) => x.accounts.push(x.accounts[0]),
    (x) => x.complaints.push(x.complaints[0]),
    (x) => (x.transactions[0].amount_paise = 1.234),
    (x) => (x.transactions[0].timestamp = '2026-01-01T08:00:00'),
    (x) => (x.transactions[0].receiver = 'missing'),
    (x) => (x.transactions[0].currency = 'USD'),
    (x) => (x.transactions[0].is_suspicious = 'true'),
    (x) => (x.complaints[0].account = 'D'),
    (x) => (x.complaints[0].transfer = 'unknown'),
    (x) => (x.complaints[1].account = 'missing'),
    (x) => (x.complaints[0].amount_lost_inr = -1),
    (x) => (x.accounts = null),
  ]) {
    const input = syntheticImport();
    edit(input);
    assert.throws(() => indexDataset(input));
  }
  const input = syntheticImport();
  input.transactions[1].status = 'FAILED';
  const book = indexDataset(input);
  assert.equal(book.all.length, 1);
  assert.equal(book.excluded, 1);
  assert.equal(book.source.stats.paise, 10000);
  assert.equal(book.source.complaints.size, 3);
});
test('JSON tracker accepts 100,000 unique transfers, rejects the next record', () => {
  const input = syntheticImport();
  input.complaints = [];
  input.transactions = Array.from({ length: 100000 }, (_, i) => ({
    ...input.transactions[0],
    id: 'row-' + i,
  }));
  const book = indexDataset(input);
  assert.equal(book.all.length, 100000);
  assert.equal(book.source.stats.paise, 1000000000);
  input.transactions.push({ ...input.transactions[0], id: 'extra' });
  assert.throws(() => indexDataset(input), /transactions/);
});

test('profile comparison explains a look-alike and distinguishes the matching control', () => {
  const example = initialProfile(first);
  const suspect = compareProfiles(example, directory.northstar);
  assert.equal(suspect.status, 'Possible impersonation');
  assert.deepEqual(
    suspect.checks.map((f) => f.status),
    ['Match', 'Look-alike', 'Different', 'Different'],
  );
  const real = directory.bookshop;
  assert.equal(
    compareProfiles({ ...real, domain: 'https://www.bookshop.test/news' }, real)
      .status,
    'No mismatch found',
  );
  assert.equal(
    compareProfiles({ handle: '@booksh0p' }, real).status,
    'Review differences',
  );
  assert.equal(
    compareProfiles({ handle: '@bookshop' }, real).status,
    'Insufficient information',
  );
  assert.equal(
    compareProfiles({ name: real.name }, real).status,
    'Insufficient information',
  );
  assert.equal(
    compareProfiles(example, null).status,
    'Insufficient information',
  );
  assert.equal(
    compareProfiles({ ...real, domain: 'bookshop.test.example.test' }, real)
      .status,
    'Possible impersonation',
  );
});
test('imported complaints never inherit a training profile or post', () => {
  const copy = { ...first, source: 'Import' };
  assert.equal(exampleFor(copy), null);
  assert.equal(initialProfile(copy).name, '');
  assert.equal(initialProfile(copy).handle, '@northstar_desk');
});
test('social evidence keeps OCR, QR and complaint sources separate', () => {
  const post = analyzePost({
    text: '@northstar_desk Guaranteed daily returns. Pay now to activate. northstar-yield.test orbit47@demo',
    pa: 'orbit47@demo',
  });
  assert.deepEqual(post.handles, ['@northstar_desk']);
  assert.deepEqual(post.domains, ['northstar-yield.test']);
  assert.deepEqual(post.upi, ['orbit47@demo']);
  assert.equal(post.qrCheck, 'QR matches visible UPI');
  assert.deepEqual(post.flags, [
    'Guaranteed returns',
    'Upfront payment',
    'Time pressure',
  ]);
  const found = matchesFor(
    [...post.handles, ...post.domains, ...post.upi, post.qrId],
    index,
  );
  assert.equal(found.length, 3);
  assert.deepEqual(found.find((r) => r.id === 'NCRP-26038').matched, [
    'orbit47@demo',
  ]);
  assert.equal(found.find((r) => r.id === 'NCRP-26029').matched.length, 3);
  const other = analyzePost({
    text: 'Please share your OTP with @fake.team. Pay one@demo',
    pa: 'two@demo',
  });
  assert.deepEqual(other.handles, ['@fake.team']);
  assert.deepEqual(other.domains, []);
  assert.deepEqual(other.flags, [
    'Request for credentials',
    'QR and visible UPI differ',
  ]);
  assert.equal(
    analyzePost({ text: '', pa: 'one@demo' }).qrCheck,
    'QR payment ID only',
  );
  assert.deepEqual(analyzePost({ text: '' }).flags, []);
  assert.deepEqual(
    analyzePost({ text: 'help@example.test +91 9812345678' }).handles,
    [],
  );
});

test('history checks use only the matching training account', () => {
  const sample = exampleFor(first);
  assert.equal(checkHistory(sample, '@northstar_desk').flags.length, 2);
  assert.equal(checkHistory(sample, '@northstardesk'), null);
  assert.equal(checkHistory(null, '@northstar_desk'), null);
  const shop = exampleFor(analyze(SEED.at(-1), index));
  assert.deepEqual(checkHistory(shop, '@bookshop').flags, []);
});
