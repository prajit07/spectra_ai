import test from 'node:test';
import assert from 'node:assert/strict';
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
