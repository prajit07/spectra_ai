import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRows,
  siteRows,
  analyze,
  buildIndex,
  weights,
} from '../src/engine.mjs';
import { parsePolicy, nextObservation, checks } from '../src/assessment.mjs';
import { records } from '../src/io.js';
import { templateFor } from '../src/notice.mjs';
const run = (texts, policy = {}, o) => {
  const rows = siteRows(
    parseRows(texts.map((narrative, i) => ({ id: String(i + 1), narrative }))),
  );
  if (o) rows[0].observation = o;
  const index = buildIndex(rows);
  return rows.map((r) => analyze(r, index, weights, 70, null, policy));
};
test('mixed-language complaint splits by host and preserves unassigned evidence', () => {
  const narrative =
    'மோசடி hxxps://alpha[.]test/offer then https://beta.test/pay or https://alpha.test/2. Pay via upi://pay?pa=store%40demo and gift card.';
  const rows = run([narrative]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].fields.urls.length, 2);
  for (const r of rows) {
    assert.equal(r.unassignedVoucher, true);
    assert.equal(r.text, narrative);
    assert.deepEqual(r.ids, []);
    assert.deepEqual(r.linked, []);
  }
  assert.throws(() => parseRows([{ id: '1', narrative }], rows));
  assert.deepEqual(
    records(rows, {}).map((r) => r['Complaint ID']),
    ['1', '1'],
  );
});
test('shared platform alone cannot link unrelated channels', () => {
  const [a, b, c] = run([
    'https://t.me/alpha_1',
    'https://t.me/beta_2',
    'https://t.me/s/alpha_1/20',
  ]);
  assert.deepEqual(b.linked, []);
  assert.deepEqual(a.linked, [c.id]);
  assert.equal(b.risk.rules.find((r) => r.id === 'reports').hit, false);
});
test('payment evidence stays distinct from unverified identity and low coverage', () => {
  const [a, b] = run([
    'At alpha.test send a gift card via unknown gateway',
    'Never send gift cards to beta.test',
  ]);
  assert.equal(checks.length, 16);
  assert.deepEqual(a.payment.hits.map((r) => r.id).sort(), [
    'unknownGateway',
    'voucher',
  ]);
  assert.equal(a.anonymous, 'Unknown');
  assert.equal(b.payment.value, null);
  assert.equal(b.level, 'Incomplete');
  assert.equal(records([a], {})[0]['Payment gateway'], 'Unknown');
});
test('dated observations track repeated changes and QR conflicts', () => {
  const a = nextObservation(undefined, { visible: 'a@demo' }, '2026-01-01');
  const b = nextObservation(a, { visible: 'b@demo' }, '2026-01-02');
  const c = nextObservation(
    b,
    { visible: 'c@demo', qr: 'd@demo' },
    '2026-01-03',
  );
  assert.equal(b.paymentChanges, 1);
  assert.equal(c.changes.visible.from, 'b@demo');
  const [r] = run(['training.test'], {}, c);
  assert.ok(
    ['changes', 'conflict'].every((id) =>
      r.payment.hits.some((h) => h.id === id),
    ),
  );
});
test('named local sources and policy changes affect evaluation and export', () => {
  const policy = parsePolicy(
    'source|Training register|sample.test\ncategory|Refund scam|refund fee\npayment|First fee|pay first|12',
  );
  const [r] = run(['sample.test refund fee pay first'], policy);
  assert.equal(r.model.name, 'Refund scam');
  assert.equal(r.payment.hits[0].weight, 12);
  assert.match(records([r], {})[0]['Website reasons'], /Training register/);
  assert.throws(() => parsePolicy('source|Training|t.me'));
  assert.notEqual(
    templateFor('Loan fraud').text,
    templateFor('Recruitment fraud').text,
  );
});
