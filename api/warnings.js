// Fixed public feed only. Every browser receives the same data. No case queries.
import { createHash } from 'node:crypto';
import { domainToASCII } from 'node:url';

const SOURCE = 'https://hole.cert.pl/domains/v2/domains.json';
const TTL = 300_000;
const MAX_BYTES = 3_000_000;

function packageList(records) {
  if (!Array.isArray(records) || !records.length)
    throw Error('Invalid response');
  const chunks = [];
  let rows = [],
    size = 2,
    count = 0;
  const hash = createHash('sha256');
  for (const item of records) {
    if (item.DeleteDate) continue;
    const { DomainAddress, RegisterPositionId, InsertDate } = item;
    if (typeof DomainAddress !== 'string' || /[\s/@?#%:\\]/.test(DomainAddress))
      throw Error('Invalid domain');
    const host = domainToASCII(DomainAddress).toLowerCase().replace(/\.$/, '');
    const id = Number(RegisterPositionId),
      time = Date.parse(InsertDate);
    if (
      !host.includes('.') ||
      !/^[a-z0-9_.-]+$/.test(host) ||
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !Number.isFinite(time)
    )
      throw Error('Invalid listing');
    const row = JSON.stringify([host, id, time]);
    if (size + row.length + 1 > MAX_BYTES) {
      chunks.push('[' + rows.join(',') + ']');
      rows = [];
      size = 2;
    }
    rows.push(row);
    hash.update(row);
    size += row.length + 1;
    count++;
  }
  if (!count) throw Error('Empty feed');
  chunks.push('[' + rows.join(',') + ']');
  return {
    chunks,
    meta: {
      source: 'CERT Polska',
      count,
      parts: chunks.length,
      version: hash.digest('hex'),
      fetchedAt: Date.now(),
    },
  };
}

let cache, loading;
async function snapshot() {
  if (cache && Date.now() - cache.meta.fetchedAt < TTL) return cache;
  if (!loading)
    loading = (async () => {
      const response = await fetch(SOURCE, {
        redirect: 'error',
        signal: AbortSignal.timeout(18000),
      });
      if (!response.ok) throw Error('Upstream unavailable');
      cache = packageList(await response.json());
      return cache;
    })().finally(() => {
      loading = undefined;
    });
  return loading;
}

export default async function warnings(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status, error) => {
    res.statusCode = status;
    res.end(JSON.stringify({ error }));
  };
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return fail(405, 'GET only');
  }
  const query = new URL(req.url, 'http://localhost').searchParams;
  const part = query.get('part');
  if (query.size && (query.size !== 1 || !/^(0|[1-9]\d?)$/.test(part)))
    return fail(400, 'Expected a public part number');
  try {
    const { meta, chunks } = await snapshot();
    if (part !== null && !chunks[part]) return fail(404, 'No such part');
    res.setHeader('X-List-Version', meta.version);
    res.end(part === null ? JSON.stringify(meta) : chunks[part]);
  } catch (err) {
    console.warn(
      'Warning list unavailable',
      err.name,
      err.message.slice(0, 80),
    );
    fail(503, 'CERT Polska list temporarily unavailable');
  }
}
