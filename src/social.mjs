import { hostOf } from './warnings.mjs';
import { extract } from './engine.mjs';

// Fictional comparison records only. No account lookup or ownership claims.
export const directory = {
  northstar: {
    name: 'Northstar Capital',
    handle: '@northstardesk',
    domain: 'northstar.test',
    upi: 'northstar@demo',
  },
  bluepeak: {
    name: 'Bluepeak Exchange',
    handle: '@bluepeak',
    domain: 'bluepeak.test',
    upi: 'bluepeak@demo',
  },
  hirelane: {
    name: 'Hirelane Careers',
    handle: '@hirelane',
    domain: 'hirelane.test',
    upi: '',
  },
  bookshop: {
    name: 'Bookshop',
    handle: '@bookshop',
    domain: 'bookshop.test',
    upi: '',
  },
};
const examples = {
  'northstar-yield.test': {
    reference: 'northstar',
    handle: '@northstar_desk',
    history: { created: 2026, claimedSince: 2019, renamesIn30Days: 3 },
    post: 'Guaranteed daily returns of 12%.',
    request: 'Pay INR 8,500 today to activate.',
  },
  'bluepeak.test': {
    reference: 'bluepeak',
    handle: '@bluepeak_help',
    history: { created: 2026, claimedSince: 2026, renamesIn30Days: 2 },
    post: 'Your withdrawal is pending.',
    request: 'Pay a deposit to withdraw today.',
  },
  'hirelane.test': {
    reference: 'hirelane',
    handle: '@hirelane_jobs',
    history: { created: 2026, claimedSince: 2022, renamesIn30Days: 1 },
    post: 'Your interview slot is reserved.',
    request: 'Pay the registration fee today.',
  },
  'www.bookshop.test': {
    reference: 'bookshop',
    handle: '@bookshop',
    history: { created: 2021, claimedSince: 2021, renamesIn30Days: 0 },
    post: 'Your order is confirmed.',
    request: 'Your receipt will arrive by email.',
  },
};
export function exampleFor(c) {
  const sample =
    c.source === 'Demo' && Object.hasOwn(examples, c.domain)
      ? examples[c.domain]
      : null;
  if (!sample) return null;
  return {
    ...sample,
    name: directory[sample.reference].name,
    domain: c.domain,
    upi: c.site?.upi || '',
  };
}
// The claimed year concerns this exact account, not the age of a business.
export function checkHistory(example, handle) {
  if (!example?.history || handle !== example.handle) return null;
  const { created, claimedSince, renamesIn30Days } = example.history;
  const flags = [];
  if (claimedSince < created)
    flags.push('The claimed start date predates account creation.');
  if (renamesIn30Days >= 2)
    flags.push('Two or more username changes in 30 days.');
  return { ...example.history, flags };
}
export function initialProfile(c) {
  const sample = exampleFor(c);
  return sample
    ? {
        name: sample.name,
        handle: sample.handle,
        domain: sample.domain,
        upi: sample.upi,
      }
    : {
        name: '',
        handle: c.fields.handles[0] || '',
        domain: c.fields.domains[0] || '',
        upi: c.fields.upi[0] || '',
      };
}
export const attributes = {
  name: 'Display name',
  handle: 'Handle',
  domain: 'Website',
  upi: 'UPI ID',
};
const normal = (s) => (s || '').normalize('NFKC').trim().toLowerCase();
const cleaners = {
  name: (s) => normal(s).replace(/\s+/g, ' '),
  handle: (s) => normal(s).replace(/^@/, ''),
  domain: (s) => {
    try {
      if (!s.trim()) return '';
      const url = new URL(
        /^https?:\/\//i.test(s.trim()) ? s.trim() : 'https://' + s.trim(),
      );
      return url.hostname.replace(/^www\./, '').replace(/\.$/, '');
    } catch {
      return '';
    }
  },
  upi: normal,
};
function similarHandle(a, b) {
  if (!a || !b || a === b || Math.min(a.length, b.length) < 5) return false;
  const fold = (s) =>
    s.replace(/[._-]/g, '').replace(/0/g, 'o').replace(/1/g, 'l');
  if (fold(a) === fold(b)) return true;
  // Allow a single insertion, deletion or substitution in a plausible username.
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return (
    a.slice(i + Number(a.length >= b.length)) ===
    b.slice(i + Number(b.length >= a.length))
  );
}
export function compareProfiles(profile, reference) {
  const checks = Object.entries(attributes).map(([key, label]) => {
    const read = cleaners[key],
      observed = read(profile[key] || ''),
      expected = read(reference?.[key] || '');
    const status =
      !observed || !expected
        ? 'Unknown'
        : observed === expected
          ? 'Match'
          : key === 'handle' && similarHandle(observed, expected)
            ? 'Look-alike'
            : 'Different';
    return { key, label, status };
  });
  const [name, handle, domain, upi] = checks.map((row) => row.status);
  const conflicts = checks.filter((row) =>
    ['Look-alike', 'Different'].includes(row.status),
  );
  const reasons = [];
  if (handle === 'Look-alike')
    reasons.push(
      'The handle closely resembles the reference but uses different characters.',
    );
  if (handle === 'Different')
    reasons.push('The account uses a different handle from the reference.');
  if (name === 'Match' && conflicts.length)
    reasons.push(
      'The same display name appears alongside conflicting details.',
    );
  if (name === 'Different')
    reasons.push('The display name differs from the reference.');
  if (domain === 'Different')
    reasons.push('The website points to another domain.');
  if (upi === 'Different')
    reasons.push('The payment ID differs from the reference.');
  const linkedIdentity = name === 'Match' || handle === 'Look-alike';
  const diverted = domain === 'Different' || upi === 'Different';
  const possible =
    linkedIdentity &&
    (diverted || (name === 'Match' && handle === 'Look-alike'));
  const status = possible
    ? 'Possible impersonation'
    : conflicts.length
      ? 'Review differences'
      : handle === 'Match' &&
          checks.filter((r) => r.status === 'Match').length >= 2
        ? 'No mismatch found'
        : 'Insufficient information';
  return { status, checks, reasons };
}
const postRules = [
  ['Guaranteed returns', /\bguaranteed\b.{0,40}\b(?:profit|returns?)\b/i],
  [
    'Upfront payment',
    /\b(?:registration fee|activation fee|deposit to withdraw|pay.{0,40}to activate)\b/i,
  ],
  [
    'Time pressure',
    /\b(?:immediately|pay.{0,40}(?:now|today)|limited time|within \d+ minutes?)\b/i,
  ],
  [
    'Request for credentials',
    /\b(?:send|share|enter|provide)\b.{0,32}\b(?:otp|password|pin)\b/i,
  ],
];
export function analyzePost(image) {
  const text = image.text.normalize('NFKC');
  const fields = extract(text);
  const qrDomain = /^https?:\/\//i.test(image.qr || '') ? hostOf(image.qr) : '';
  const qrId =
    image.pa && /^[\w.+-]+@[\w-]+$/.test(image.pa) ? normal(image.pa) : '';
  const flags = postRules
    .filter(([, re]) => re.test(text.replace(/\s+/g, ' ')))
    .map(([name]) => name);
  const qrCheck = !qrId
    ? ''
    : !fields.upi.length
      ? 'QR payment ID only'
      : fields.upi.includes(qrId)
        ? 'QR matches visible UPI'
        : 'QR and visible UPI differ';
  if (qrId && fields.upi.length && !fields.upi.includes(qrId))
    flags.push(qrCheck);
  return {
    handles: fields.handles,
    domains: fields.domains,
    qrDomain,
    urls: fields.urls,
    upi: fields.upi,
    phone: fields.phone,
    email: fields.email,
    qrId,
    qrCheck,
    flags,
  };
}
export function matchesFor(values, index) {
  const byCase = new Map();
  for (const v of new Set(values.filter(Boolean))) {
    for (const id of index.map.get(v) || []) {
      if (!byCase.has(id)) byCase.set(id, []);
      byCase.get(id).push(v);
    }
  }
  return [...byCase].map(([id, matched]) => ({ id, matched }));
}
