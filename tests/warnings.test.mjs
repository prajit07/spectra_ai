import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupDomains, readList, hostOf } from '../src/warnings.mjs';
import {
  analyze,
  extract,
  buildIndex,
  investigate,
  weights,
  caseAnswer,
  SEED,
  eligibleForDraft,
} from '../src/engine.mjs';
import { records } from '../src/io.js';

import { analyzePost } from '../src/social.mjs';
import handler from '../api/warnings.js';

async function get(url = '/api/warnings', method = 'GET') {
  const res = {
    headers: {},
    statusCode: 200,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(v) {
      this.body = JSON.parse(v);
    },
  };
  await handler({ url, method }, res);
  return res;
}

test('fixed public feed rejects case queries and caches active records only', async (t) => {
  const record = {
    DomainAddress: 'Listed.Example',
    RegisterPositionId: 52,
    InsertDate: '2026-12-01T01:00:00Z',
    DeleteDate: null,
  };
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://hole.cert.pl/domains/v2/domains.json');
    return Response.json([
      record,
      { ...record, DeleteDate: '2026-12-02T01:00:00Z' },
    ]);
  });
  assert.equal((await get('/api/warnings?domain=example.org')).statusCode, 400);
  assert.equal((await get('/api/warnings', 'POST')).statusCode, 405);
  assert.equal(fetch.mock.callCount(), 0);
  fetch.mock.mockImplementationOnce(async () => Response.json([]));
  assert.equal((await get()).statusCode, 503);
  const [a, b] = await Promise.all([get(), get('/api/warnings?part=0')]);
  assert.equal(a.body.count, 1);
  assert.equal(a.body.version, b.headers['X-List-Version']);
  assert.deepEqual(b.body, [
    ['listed.example', 52, Date.parse(record.InsertDate)],
  ]);
  assert.equal((await get('/api/warnings?part=5')).statusCode, 404);
  assert.equal(fetch.mock.callCount(), 2);
});

const version = 'a'.repeat(64);
const stamp = Date.parse('2026-12-19T12:30:00Z');
const meta = {
  source: 'CERT Polska',
  count: 2,
  version,
  fetchedAt: stamp,
  parts: 2,
};
const feed = {
  ...meta,
  status: 'Ready',
  entries: new Map([
    ['listed.example', { id: 71, time: stamp }],
    ['other.example', { id: 72, time: stamp }],
  ]),
};

test('local domain matching uses complete labels and the nearest active record', () => {
  const r = lookupDomains(
    [
      'hxxps://LISTED[.]example./start',
      'listed.example',
      'pay.listed.example',
      'notlisted.example',
      'listed.example.unrelated.org',
      'unrelated.example',
    ],
    feed,
  );
  assert.deepEqual(
    r.matches.map((m) => [m.kind, m.recordId]),
    [
      ['Exact domain', 71],
      ['Subdomain', 71],
    ],
  );
  assert.equal(r.matches[1].listedDomain, 'listed.example');
  assert.match(r.reason, /pay\[\.\]listed\[\.\]example is a subdomain/);
  assert.match(r.reason, /2026-12-19/);
  assert.equal(hostOf('https://BÜCHER.example/path'), 'xn--bcher-kva.example');
  assert.equal(
    lookupDomains(
      ['@listed.example', 'me@listed.example', 'upi://pay?pa=abc@demo'],
      feed,
    ).status,
    'No domain',
  );
  assert.equal(lookupDomains(['other.org'], feed).status, 'No match');
  assert.equal(lookupDomains(['other.org']).status, 'Unavailable');
  assert.equal(
    lookupDomains(['other.org'], { status: 'Checking' }).status,
    'Checking',
  );
});

test('only metadata and numbered parts leave the browser and partial snapshots fail closed', async (t) => {
  let sentVersion = version,
    expectedCount = 2;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.credentials, 'omit');
    requests.push(url);
    if (!url.includes('?'))
      return Response.json({ ...meta, count: expectedCount });
    const i = Number(url.at(-1));
    return Response.json([[[...feed.entries.keys()][i], 71 + i, stamp]], {
      headers: { 'X-List-Version': sentVersion },
    });
  });
  const loaded = await readList();
  const again = await readList(loaded);
  assert.equal(loaded.entries, again.entries);
  assert.deepEqual(loaded.entries, feed.entries);
  assert.deepEqual(requests, [
    '/api/warnings',
    '/api/warnings?part=0',
    '/api/warnings?part=1',
    '/api/warnings',
  ]);
  sentVersion = 'b'.repeat(64);
  await assert.rejects(readList(), /changed/);
  sentVersion = version;
  expectedCount = 3;
  await assert.rejects(readList(), /Incomplete/);
});

test('public evidence reaches the score, activity, case answers and export even without a capture', async () => {
  const row = {
    id: 'A',
    source: 'Imported',
    text: 'Visit ordinary.example and pay.listed.example',
    suspect: 'other.example',
  };
  const index = buildIndex([row]);
  const c = analyze(row, index, weights, 70, feed);
  assert.equal(c.reputation.matches.length, 2);
  assert.equal(c.risk.points, weights.listed);
  assert.equal(c.risk.hits.length, 1);
  assert.match(c.risk.hits[0].reason, /CERT Polska.*#71.*#72/);
  assert.match(caseAnswer('Which database flagged this?', c, index)[0], /#71/);
  const [exported] = records([c], {});
  assert.equal(exported['Public list status'], 'Listed');
  assert.match(exported['Public list matches'], /#72/);
  assert.equal(exported['Training source'], 'Unavailable');
  const events = [];
  await investigate(
    row,
    index,
    { feed, weights, threshold: 70 },
    null,
    {},
    (event) => events.push(event),
  );
  assert.ok(
    events.some(
      ([title, text]) => title.includes('CERT Polska') && text.includes('#71'),
    ),
  );
  assert.match(events.at(-1)[1], /verified capture/);
  assert.equal(eligibleForDraft(c, {}, false), false);
  assert.equal(analyze(row, index).risk.points, 0);
  const first = analyze(SEED[0], buildIndex(SEED), weights, 70, feed);
  assert.equal(first.reputation.status, 'No match');
  assert.equal(first.risk.value, 90);
  assert.ok(first.risk.hits.some((h) => h.name === 'Training register'));
});

test('complaint and screenshot checks use URL hosts, never a URL parameter or payment QR', () => {
  const hosts = extract(
    'https://BÜCHER.example:443/path https://ordinary.example?url=listed.example @listed.example',
  ).domains;
  assert.deepEqual(hosts, ['xn--bcher-kva.example', 'ordinary.example']);
  const post = analyzePost({
    text: 'ordinary.example',
    qr: 'https://pay.listed.example/offer',
  });
  assert.equal(post.qrDomain, 'pay.listed.example');
  assert.equal(
    analyzePost({ text: '', qr: 'upi://pay?pa=abc@demo' }).qrDomain,
    '',
  );
});
