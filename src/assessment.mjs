import { hostOf } from './warnings.mjs';
const platforms = new Set([
  't.me',
  'telegram.me',
  'telegram.org',
  'instagram.com',
  'wa.me',
  'whatsapp.com',
  'facebook.com',
  'fb.com',
  'youtu.be',
  'youtube.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'threads.net',
  'tiktok.com',
  'discord.gg',
]);
export const sharedHost = (d) =>
  [...platforms].some((x) => d === x || d.endsWith('.' + x));
export function account(url) {
  try {
    const u = new URL(url.includes('://') ? url : 'https://' + url);
    let host = hostOf(url).replace(/^(www|m|mobile)\./, '');
    if (!sharedHost(host)) return '';
    const parts = u.pathname.split('/').filter(Boolean);
    let id = parts[0];
    if (host === 'telegram.me') host = 't.me';
    if (host === 't.me' && id === 's') id = parts[1];
    if (
      host === 'wa.me' ||
      ['api.whatsapp.com', 'web.whatsapp.com', 'whatsapp.com'].includes(host)
    ) {
      const number = (u.searchParams.get('phone') || id || '').replace(
        /^\+/,
        '',
      );
      return /^\d{8,15}$/.test(number) ? 'wa.me/' + number : '';
    }
    if (host === 'facebook.com' && id === 'profile.php')
      id = u.searchParams.get('id');
    if (
      !id ||
      /^(share|joinchat|send|watch|home|login|explore|intent|story.php|sharer.php|status|p|reel|reels|channel|c|groups|in|company|profile.php)$/i.test(
        id,
      )
    )
      return '';
    if (
      ![
        't.me',
        'instagram.com',
        'x.com',
        'twitter.com',
        'facebook.com',
        'fb.com',
      ].includes(host)
    )
      return u.hostname + u.pathname;
    return host + '/' + (id.startsWith('+') ? id : id.toLowerCase());
  } catch {
    return '';
  }
}
export function splitSites(rows, extract) {
  const result = [];
  for (const row of rows) {
    const f = extract(row.text + ' ' + row.suspect);
    const groups = new Map();
    for (const url of f.urls) {
      const d = hostOf(url);
      if (!d) continue;
      const key = sharedHost(d) ? account(url) || url : d;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(url);
    }
    if (groups.size > 40)
      throw Error(
        'Over 40 websites in ' + row.id + '. Split the training record.',
      );
    if (groups.size <= 1)
      result.push({ ...row, parent: row.id, scope: [...groups.keys()][0] });
    else
      for (const [key, urls] of groups) {
        const fields = extract(urls.join(' '));
        result.push({
          ...row,
          parent: row.id,
          id: row.id + ' / ' + key,
          scope: key,
          scoped: { ...fields, urls, domains: [hostOf(urls[0])] },
          multi: true,
        });
      }
    if (result.length > 5000)
      throw Error(
        'Split the file into smaller batches (5,000 assessments maximum).',
      );
  }
  if (new Set(result.map((c) => c.id)).size !== result.length)
    throw Error('Ambiguous assessment IDs. Rename the conflicting complaint.');
  return result;
}
export const checks = [
  ['anonymous', 'Anonymous payment requested', 25],
  ['personal', 'Personal account used for business', 20],
  ['unrelated', 'Unrelated third-party payee', 25],
  ['brand', 'UPI and business mismatch', 20],
  ['independent', 'Unrelated payment accounts', 15],
  ['redirect', 'Suspicious payment redirect', 15],
  ['unknownGateway', 'Unidentified payment gateway', 15],
  ['unauthorised', 'Unauthorised gateway confirmed by source', 25],
  ['gatewayMismatch', 'Gateway and provider domain mismatch', 15],
  ['hosting', 'Suspicious payment hosting', 15],
  ['voucher', 'Gift card or voucher requested', 25],
  ['business', 'Payment mode inconsistent with business', 15],
  ['changes', 'Repeated payment address changes', 20],
  ['embedded', 'Payment outside recognised interface', 10],
  ['conflict', 'Conflicting payment instructions', 25],
  ['obscured', 'Difficult-to-trace payment requested', 15],
];
export const webChecks = [
  ['identity', 'Misleading branding', 20],
  ['tlsIssue', 'Certificate warning', 15],
  ['changesWeb', 'Frequent infrastructure changes', 15],
  ['misdirection', 'Suspicious page redirect', 15],
  ['sensitive', 'Sensitive information requested', 20],
  ['watchlist', 'Local warning list match', 15],
];
export const extra = [...checks, ...webChecks];
export function signals(text, o, policy, domain) {
  const out = Object.fromEntries(extra.map(([id]) => [id, null]));
  const voucher = /\b(?:gift[ -]?(?:card|voucher)s?|vouchers?)\b/i;
  const request =
    /\b(?:pay|buy|send|transfer|demanded|requested|asked|redeem|purchase|share|using|payment)\b/i;
  if (
    text
      .replace(/upi:\/\/pay\?[^\s]+/gi, 'UPI link')
      .split(/\.(?=\s)|[!?;\n]/)
      .some(
        (s) =>
          voucher.test(s) &&
          request.test(s) &&
          !/\b(?:do not|don't|never|not|no)\b/i.test(s),
      )
  )
    out.voucher = true;
  if (/(?:anonymous(?:ly)? (?:payment|transfer)|pay anonymously)/i.test(text))
    out.anonymous = true;
  if (/\b(?:cvv|aadhaar number|card pin)\b/i.test(text)) out.sensitive = true;
  if (/\b(?:unidentified|unknown) (?:payment )?gateway\b/i.test(text))
    out.unknownGateway = true;
  for (const [k] of extra)
    if (typeof o.answers?.[k] === 'boolean') out[k] = o.answers[k];
  if (o.paymentChanges >= 2) out.changes = true;
  if (
    o.qr &&
    o.visible &&
    o.qr.trim().toLowerCase() !== o.visible.trim().toLowerCase()
  )
    out.conflict = true;
  if (policy.sources?.some((s) => s.domain === domain && !sharedHost(domain)))
    out.watchlist = true;
  return out;
}
export const purpose = (t) =>
  [
    [/investment|trading|portfolio/i, 'Investment portal'],
    [/job|vacancy|recruit/i, 'Recruitment portal'],
    [/store|order|shopping/i, 'Online shop'],
    [/loan|lender/i, 'Lending portal'],
    [/login|sign in/i, 'Sign-in page'],
  ].find(([r]) => r.test(t))?.[1] || 'Unknown';
export function parsePolicy(raw = '') {
  const rules = [],
    sources = [],
    categories = [];
  for (const line of raw
    .trim()
    .split('\n')
    .filter((s) => s.trim())) {
    const [kind, label, value, points, ...rest] = line
      .split('|')
      .map((s) => s.trim());
    if (
      !label ||
      !value ||
      label.length > 55 ||
      value.length > 100 ||
      rest.length
    )
      throw Error('Check the policy format.');
    if (kind === 'source' && hostOf(value) && !sharedHost(hostOf(value)))
      sources.push({ source: label, domain: hostOf(value) });
    else if (kind === 'category') categories.push({ name: label, term: value });
    else if (
      ['payment', 'website'].includes(kind) &&
      Number.isInteger(+points) &&
      +points >= 1 &&
      +points <= 50
    )
      rules.push({ kind, name: label, term: value, weight: +points });
    else throw Error('Invalid policy row or shared platform domain.');
  }
  if (
    new Set([...rules, ...categories].map((x) => x.name)).size !==
    rules.length + categories.length
  )
    throw Error('Use unique rule and category names.');
  return { rules, sources, categories, raw };
}

export function nextObservation(previous = {}, input, at) {
  const changes = {};
  for (const key of [
    'visible',
    'qr',
    'gateway',
    'provider',
    'ip',
    'host',
    'ns',
    'mx',
    'tls',
    'final',
    'redirects',
    'title',
    'status',
    'state',
    'hash',
    'excerpt',
  ]) {
    const from = previous[key]?.trim(),
      to = input[key]?.trim();
    if (from && to && from !== to) changes[key] = { from, to };
  }
  const lastPayment =
    input.visible?.trim().toLowerCase() ||
    input.qr?.trim().toLowerCase() ||
    previous.lastPayment;
  const paymentChanges =
    (previous.paymentChanges || 0) +
    Number(!!previous.lastPayment && lastPayment !== previous.lastPayment);
  return {
    ...input,
    at,
    state: input.state || 'New',
    changes,
    paymentChanges,
    lastPayment,
  };
}
