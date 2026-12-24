export const listName = 'CERT Polska Warning List';
export const listUrl = 'https://cert.pl/lista-ostrzezen/';
export const defang = (domain) => domain.replaceAll('.', '[.]');
export const listScope =
  'CERT Polska lists domains linked to phishing and financial deception. The feed gives no individual incident narrative.';

// Only request numbered public files. Searches stay in the browser.
export async function readList(previous, signal) {
  const get = async (suffix = '') => {
    const response = await fetch('/api/warnings' + suffix, {
      cache: 'no-store',
      credentials: 'omit',
      signal,
    });
    if (!response.ok) throw Error('Feed unavailable');
    return response;
  };
  const meta = await (await get()).json();
  const { version, parts, count, fetchedAt } = meta;
  if (
    meta.source !== 'CERT Polska' ||
    !/^[a-f0-9]{64}$/.test(version) ||
    !Number.isSafeInteger(parts) ||
    parts < 1 ||
    parts > 100 ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    !Number.isSafeInteger(fetchedAt)
  )
    throw Error('Bad list metadata');
  const ready = { status: 'Ready', version, count, fetchedAt };
  if (
    previous?.version === version &&
    previous.entries &&
    previous.count === count
  )
    return { ...ready, entries: previous.entries };
  const entries = new Map();
  let loaded = 0;
  await Promise.all(
    Array.from({ length: parts }, async (_, i) => {
      const response = await get('?part=' + i);
      if (response.headers.get('X-List-Version') !== version)
        throw Error('List changed');
      const rows = await response.json();
      if (!Array.isArray(rows) || !rows.length)
        throw Error('Missing list part');
      for (const [domain, id, time] of rows) {
        if (
          typeof domain !== 'string' ||
          !/^[a-z0-9_.-]+\.[a-z0-9-]+$/.test(domain) ||
          !Number.isSafeInteger(id) ||
          !Number.isSafeInteger(time)
        )
          throw Error('Bad list row');
        if (!entries.has(domain) || entries.get(domain).time < time)
          entries.set(domain, { id, time });
        loaded++;
      }
    }),
  );
  if (loaded !== count) throw Error('Incomplete list');
  return { ...ready, entries };
}

export function hostOf(value) {
  const clean = value
    .trim()
    .replace(/\s*\[\.\]\s*/g, '.')
    .replace(/^hxxp/i, 'http');
  if (
    !clean ||
    clean.startsWith('@') ||
    /\s/.test(clean) ||
    /^(?!https?:)[a-z]+:\/\//i.test(clean)
  )
    return '';
  try {
    const url = new URL(
      /^https?:\/\//i.test(clean) ? clean : 'https://' + clean,
    );
    const host = url.hostname.replace(/\.$/, '');
    if (
      url.username ||
      url.password ||
      host.length > 253 ||
      !/^(?:[a-z0-9_-]{1,63}\.)+[a-z][a-z0-9-]{1,62}$/.test(host)
    )
      return '';
    return host;
  } catch {
    return '';
  }
}

export function lookupDomains(values, feed) {
  const domains = [...new Set(values.map(hostOf).filter(Boolean))];
  const matches = [];
  const ready = feed?.status === 'Ready';
  const base = {
    source: listName,
    sourceUrl: listUrl,
    domains,
    matches,
    fetchedAt: ready ? new Date(feed.fetchedAt).toISOString() : null,
  };
  if (!domains.length)
    return {
      ...base,
      status: 'No domain',
      reason:
        'No website domain to check. Handles and payment IDs are outside this list.',
    };
  if (!ready)
    return feed?.status === 'Checking'
      ? {
          ...base,
          status: 'Checking',
          reason: 'Loading the public list for a local comparison.',
        }
      : {
          ...base,
          status: 'Unavailable',
          reason:
            'The public list could not be checked. Domain status is unknown.',
        };
  for (const observed of domains) {
    // Closest listed ancestor wins. Never match a sibling or a partial label.
    let name = observed;
    while (name.includes('.')) {
      const record = feed.entries.get(name);
      if (record) {
        matches.push({
          observed,
          listedDomain: name,
          recordId: record.id,
          listedAt: new Date(record.time).toISOString(),
          kind: name === observed ? 'Exact domain' : 'Subdomain',
        });
        break;
      }
      name = name.slice(name.indexOf('.') + 1);
    }
  }
  if (!matches.length)
    return {
      ...base,
      status: 'No match',
      reason: 'No listed domain or parent found. Safety remains unverified.',
    };
  const reasons = matches.map(
    (m) =>
      defang(m.observed) +
      (m.kind === 'Exact domain'
        ? ' matches the listed domain'
        : ' is a subdomain of ' + defang(m.listedDomain)) +
      ' (record #' +
      m.recordId +
      ', listed ' +
      m.listedAt.slice(0, 10) +
      ').',
  );
  return {
    ...base,
    status: 'Listed',
    reason: reasons.join(' ') + ' ' + listScope,
  };
}
