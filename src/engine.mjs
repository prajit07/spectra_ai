import {
  sharedHost,
  account,
  splitSites,
  signals,
  extra,
  checks,
  webChecks,
  purpose,
} from './assessment.mjs';
export const siteRows = (rows) => splitSites(rows, extract);
import { hostOf, lookupDomains, listName } from './warnings.mjs';

// Fictional, deterministic fixtures. Reserved DNS suffixes and documentation addresses only.
export const SEED = [
  [
    '26041',
    'The site hxxps://northstar-yield[.]test/join promised guaranteed daily returns. They asked me to send ₹8,500 to orbit47@demo through a QR code and contact @northstar_desk.',
    'orbit47@demo',
    '2026-12-18 09:42',
  ],
  [
    '26038',
    'I paid a deposit at https://bluepeak.test/start for a trading account. Now they want more money before withdrawal.',
    'orbit47@demo',
    '2026-12-17 13:12',
  ],
  [
    '26029',
    'தினமும் லாபம் என்று கூறி பணம் கேட்டனர். northstar-yield.test asked me to pay a trading fee to orbit47@demo.',
    '@northstar_desk',
    '2026-12-16 10:15',
  ],
  [
    '26022',
    'An offer for a data entry job at hirelane.test asked for a registration fee before the interview.',
    'workdesk@demo',
    '2026-12-15 11:23',
  ],
  [
    '26015',
    'The message at secure-login.test asks me to verify my password and OTP.',
    'help@secure-login.test',
    '2026-12-14 09:35',
  ],
  [
    '26008',
    'Please check whether the www.bookshop.test order confirmation belongs to the store.',
    '',
    '2026-12-12 17:18',
  ],
].map(([id, text, suspect, date]) => ({
  id: 'NCRP-' + id,
  text,
  suspect,
  date,
  source: 'Demo',
}));
export const sites = {
  'northstar-yield.test': {
    title: 'Northstar Yield',
    kind: 'Investment portal',
    ip: '192.0.2.41',
    asn: 'AS64496',
    registrar: 'Example Registry',
    created: '2026-12-10',
    tls: 'Example CA',
    status: 'Reported',
    why: 'Two earlier complaints reported this domain',
    host: 'Edge One',
    page: 'Guaranteed daily returns of 12%. Pay a refundable activation fee now to unlock your portfolio.',
    upi: 'orbit47@demo',
    target: 'pay-orbit.test',
    type: 'Investment fraud',
    time: '2026-12-18T09:46:00+05:30',
    qr: true,
    beneficiaryUnknown: true,
    changed: 'orbit52@demo',
  },
  'bluepeak.test': {
    title: 'Bluepeak Exchange',
    kind: 'Trading portal',
    redirect: 'https://bluepeak.test/activate',
    ip: '192.0.2.41',
    asn: 'AS64496',
    registrar: 'Demo Domains',
    created: '2026-11-01',
    tls: 'Example CA',
    status: 'Confirmed blacklisted',
    why: 'The training report describes impersonation',
    host: 'Edge One',
    page: 'Guaranteed profit. Deposit now to withdraw your trading balance.',
    upi: 'orbit47@demo',
    type: 'Investment fraud',
    time: '2026-12-17T13:17:00+05:30',
    qr: true,
    beneficiaryUnknown: true,
  },
  'hirelane.test': {
    title: 'Hirelane',
    kind: 'Job portal',
    ip: '198.51.100.12',
    host: 'Demo Hosting',
    asn: 'AS64497',
    registrar: 'Demo Domains',
    created: '2026-12-09',
    status: 'Not found',
    tls: 'Training CA',
    page: 'Job interview confirmed. Pay a registration fee today to claim your offer.',
    upi: 'workdesk@demo',
    type: 'Recruitment fraud',
    time: '2026-12-15T11:30:00+05:30',
    changed: 'placement@demo',
  },
  'secure-login.test': {
    title: 'Secure Login',
    kind: 'Unavailable',
    denied: 'CAPTCHA',
    status: 'Unknown',
    time: '2026-12-14T09:39:00+05:30',
  },
  'www.bookshop.test': {
    title: 'Bookshop',
    kind: 'Online store',
    ip: '203.0.113.21',
    host: 'Demo Hosting',
    asn: 'AS64498',
    registrar: 'Example Registry',
    created: '2021-11-08',
    tls: 'Training CA',
    status: 'Whitelisted',
    page: 'Order confirmed. Our team will email your receipt.',
    type: 'Benign',
    time: '2026-12-12T17:25:00+05:30',
  },
};
export const weights = {
  repeat: 25,
  external: 20,
  qr: 15,
  urgency: 20,
  multiple: 10,
  crypto: 10,
  claims: 25,
  reports: 20,
  young: 10,
  listed: 15,
  payment: 20,
  credentials: 10,
};
export const definitions = [
  [
    'repeat',
    'Reused payment ID',
    'Payment ID appears in more than one complaint.',
  ],
  [
    'external',
    'Different payment domain',
    'The payment destination differs from the reported domain.',
  ],
  [
    'qr',
    'Unverified QR beneficiary',
    'The QR payload has no independently verified recipient.',
  ],
  [
    'urgency',
    'Urgent payment request',
    'The captured text presses the user to pay immediately.',
  ],
  [
    'multiple',
    'Multiple payment IDs',
    'More than one distinct UPI-like address appears.',
  ],
  ['crypto', 'Crypto-only payment', 'The page asks for cryptocurrency only.'],
  [
    'claims',
    'Guaranteed returns',
    'The capture advertises guaranteed profit or returns.',
  ],
  [
    'reports',
    'Related complaints',
    'Another complaint shares an extracted identifier.',
  ],
  [
    'young',
    'Recently registered',
    'The domain was less than 30 days old at capture.',
  ],
  [
    'listed',
    'Intelligence match',
    'An active public warning or a labelled training report matches this case.',
  ],
  [
    'payment',
    'Elevated payment risk',
    'Payment score reaches the configured high-risk threshold.',
  ],
  [
    'credentials',
    'Credential request',
    'An OTP or password is requested in the text.',
  ],
];
for (const [key, name, w] of extra) {
  weights[key] = w;
  definitions.push([key, name, name]);
}
const training = {
  'Loan fraud': [
    'loan lender credit lending processing disbursal கடன் ऋण రుణం വായ്പ',
  ],
  'Shopping fraud': [
    'shopping seller order undelivered product parcel missing ecommerce purchase refund goods',
  ],
  Impersonation: [
    'impersonation pretending clone lookalike imitation posing impersonating போலி',
  ],

  'Investment fraud': [
    'trading returns profit portfolio investment deposit withdrawal guaranteed stock trading activation returns',
    'லாபம் முதலீடு लाभ निवेश లాభం നിക്ഷേപം',
  ],
  'Recruitment fraud': [
    'job salary registration recruiter hiring interview placement work offer vacancy application training job',
    'வேலை नौकरी ఉద్యోగం ജോലി',
  ],
  Phishing: [
    'login password otp bank verify details reset account banking link password verification credential',
    'கடவுச்சொல் पासवर्ड పాస్వర్డ్ പാസ്‌വേഡ്',
  ],
  Benign: [
    'store order delivery confirmation receipt shipped parcel bookshop customer support regular order confirmed',
  ],
};
export const categories = [...Object.keys(training), 'Other / undetermined'];
const tokens = (s) => s.toLowerCase().match(/[\p{Letter}\p{Mark}]+/gu) || [];
const corpus = Object.entries(training).map(([name, docs]) => [
  name,
  tokens(docs.join(' ')),
]);
const vocab = new Set(corpus.flatMap((x) => x[1]));
// Local multinomial Naive Bayes trained on the tiny illustrative corpus above.
export function predict(text) {
  const words = tokens(text).filter((w) => vocab.has(w));
  if (!words.length)
    return { name: categories.at(-1), confidence: null, matched: [] };
  const scores = corpus
    .map(([name, doc]) => ({
      name,
      ll: words.reduce(
        (s, w) =>
          s +
          Math.log(
            (1 + doc.filter((x) => x === w).length) / (doc.length + vocab.size),
          ),
        0,
      ),
    }))
    .sort((a, b) => b.ll - a.ll);
  return {
    name: scores[0].name,
    confidence: Math.round(
      100 / scores.reduce((s, x) => s + Math.exp(x.ll - scores[0].ll), 0),
    ),
    matched: [...new Set(words)],
  };
}
const unique = (list) => [...new Set(list)];
export function extract(text) {
  const normalized = text
    .replace(/hxxps?/gi, (m) => (m.length === 5 ? 'https' : 'http'))
    .replace(/\s*\[\.\]\s*/g, '.');
  const payLinks = unique(normalized.match(/upi:\/\/pay\?[^\s<>"']+/gi) || []);
  const linkedIds = payLinks
    .map((link) =>
      new URLSearchParams(link.slice(link.indexOf('?') + 1)).get('pa'),
    )
    .filter((v) => v && /^[\w.+-]+@[\w-]+$/.test(v));
  // Remove complete mentions before URL detection so a dotted handle cannot become a site.
  const mention = /(?:^|[\s(])(@[a-z0-9_][a-z0-9._]{0,63})(?![a-z0-9._])/gi;
  const handles = unique(
    [...normalized.matchAll(mention)].map((m) => m[1].replace(/\.+$/, '')),
  );
  const plain = normalized
    .replace(mention, ' ')
    .replace(/upi:\/\/pay\?[^\s<>"']+/gi, ' ')
    .replace(/[\w.+-]+@[\w.-]*[\w]/g, ' ');
  const urls = unique(
    (
      plain.match(
        /(?<![@\p{L}\p{N}_.-])(?:https?:\/\/)?(?:[\p{L}\p{N}\p{M}_-]{1,63}\.)+[\p{L}][\p{L}\p{M}\p{N}-]{1,62}(?![\p{L}\p{N}_-])(?::\d+)?(?:[/?#][^\s<>"']*)?/giu,
      ) || []
    ).map((v) => v.replace(/[.,;!)]+$/, '')),
  );
  const domains = unique(urls.map(hostOf).filter(Boolean));
  const addresses = normalized.match(/[\w.+-]+@[\w.-]*[\w]/g) || [];
  const email = unique(addresses.filter((v) => v.split('@')[1].includes('.')));
  const upi = unique(
    [...addresses.filter((v) => !email.includes(v)), ...linkedIds].map((v) =>
      v.toLowerCase(),
    ),
  );
  const phone = unique(normalized.match(/(?:\+91[ -]?)?\b[6-9]\d{9}\b/g) || []);
  const accounts = unique(urls.map(account).filter(Boolean));
  return { urls, domains, upi, email, phone, handles, payLinks, accounts };
}
export function parseRows(rows, prior = []) {
  if (!rows.length || rows.length > 2000)
    throw Error('Use 1–2,000 synthetic complaint rows per import.');
  const seen = new Set(prior.flatMap((c) => [c.id, c.parent]));
  return rows.map((row, i) => {
    const fields = Object.entries(row).map(([k, v]) => [
      k.toLowerCase().replace(/[^a-z0-9]/g, ''),
      String(v ?? '').trim(),
    ]);
    const pick = (...names) => fields.find(([k]) => names.includes(k))?.[1];
    const id = pick(
      'complaintid',
      'id',
      'acknowledgementno',
      'acknowledgmentno',
      'acknowledgementnumber',
    );
    const text = pick(
      'crimeadditionalinformation',
      'additionalinformation',
      'narrative',
      'complainttext',
    );
    const suspect = fields
      .filter(([k]) => k.startsWith('suspect'))
      .map((v) => v[1])
      .join(' ');
    if (
      !id ||
      !text ||
      id.length > 90 ||
      text.length + suspect.length > 10000 ||
      seen.has(id) ||
      id in Object.prototype
    )
      throw Error(
        'Row ' +
          (i + 2) +
          ' needs a unique Complaint ID and valid Crime Additional Information.',
      );
    seen.add(id);
    return {
      id,
      text,
      suspect,
      date: pick('date', 'reporteddate') || '—',
      source: 'Imported',
    };
  });
}
export function buildIndex(cases) {
  const map = new Map(),
    facts = new Map();
  for (const c of cases) {
    const base = c.scoped || extract(c.text + ' ' + c.suspect);
    const fields = {
      ...base,
      upi: unique([
        ...base.upi,
        ...extract(
          [
            c.observation?.excerpt,
            c.observation?.visible,
            c.observation?.qr,
          ].join(' '),
        ).upi,
      ]),
    };
    facts.set(c.id, fields);
    for (const key of [
      ...fields.domains.filter((d) => !sharedHost(d)),
      ...fields.accounts,
      ...fields.upi,
      ...fields.phone,
      ...fields.handles,
      ...fields.email,
    ]) {
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(c.id);
    }
  }
  return {
    map,
    facts,
    parents: new Map(cases.map((c) => [c.id, c.parent || c.id])),
  };
}
function score(flags, start, end, config, additions) {
  const rules = definitions
    .slice(start, end)
    .concat(additions)
    .map(([id, name, reason]) => ({
      id,
      name,
      reason,
      hit: flags[id],
      weight: config[id] ?? weights[id],
    }));
  const available = rules.filter((r) => typeof r.hit === 'boolean');
  const hits = available.filter((r) => r.hit);
  const points = hits.reduce((s, r) => s + r.weight, 0),
    max = available.reduce((s, r) => s + r.weight, 0);
  return {
    rules,
    hits,
    available: available.length,
    percent: available.length
      ? Math.round((100 * hits.length) / available.length)
      : null,
    value: max ? Math.round((100 * points) / max) : null,
    points,
    max,
  };
}
export function analyze(
  c,
  index,
  config = weights,
  threshold = 70,
  feed,
  policy = {},
) {
  const fields = index.facts.get(c.id),
    domain = fields.domains[0];
  const site =
    c.source === 'Demo' && Object.hasOwn(sites, domain) ? sites[domain] : null;
  const o = c.observation || {};
  const html = site?.page,
    pay = !!site?.upi;
  const ids = unique([...fields.upi, ...(pay ? [site.upi] : [])]);
  const linked = unique(
    [
      ...fields.domains.filter((d) => !sharedHost(d)),
      ...fields.accounts,
      ...ids,
      ...fields.handles,
      ...fields.phone,
      ...fields.email,
    ].flatMap((k) => [...(index.map.get(k) || [])]),
  ).filter((v) => v !== c.id && index.parents.get(v) !== (c.parent || c.id));
  const area = [
    c.multi ? '' : c.text + ' ' + (c.suspect || ''),
    html,
    o.excerpt,
  ]
    .filter(Boolean)
    .join(' ');
  const policyHits = (policy.rules || []).map((r, i) => ({
    ...r,
    key: 'user' + i,
  }));
  const config2 = { ...config };
  const more = (kind, arr) => [
    ...arr.map(([k, n]) => [
      k,
      n,
      o.answers?.[k] != null ? 'Analyst observation · ' + o.reference : n,
    ]),
    ...policyHits
      .filter((r) => r.kind === kind)
      .map((r) => [r.key, r.name, 'Text contains “' + r.term + '”']),
  ];

  const modes = unique([...(ids.length ? ['UPI'] : []), ...paymentModes(area)]);
  const age = site?.created
    ? Math.floor((Date.parse(site.time) - Date.parse(site.created)) / 86400000)
    : null;
  const reputation = lookupDomains(fields.domains, feed);
  const publicHit = reputation.status === 'Listed';
  const flags = {
    repeat: ids.length
      ? ids.some((v) =>
          [...(index.map.get(v) || [])].some(
            (id) => index.parents.get(id) !== (c.parent || c.id),
          ),
        )
      : null,
    ...signals(area, o, policy, domain),
    external: pay ? !!site.target : null,
    qr: o.answers?.qr ?? (pay ? (site.beneficiaryUnknown ?? false) : null),
    urgency: pay ? /\b(now|today)\b/i.test(html) : null,
    multiple: pay ? ids.length > 1 : null,
    crypto:
      /(?:crypto(?:currency)?|bitcoin|usdt)[ -]only|only (?:crypto(?:currency)?|bitcoin|usdt)\b/i.test(
        area,
      )
        ? true
        : pay
          ? false
          : null,
    claims: /guaranteed.*(?:profit|returns)/i.test(area)
      ? true
      : html
        ? false
        : null,
    reports: linked.length > 0,
    young: age === null ? null : age < 30,
    listed: publicHit
      ? true
      : site && site.status !== 'Unknown'
        ? ['Reported', 'Confirmed blacklisted'].includes(site.status)
        : null,
    credentials: area ? /\b(otp|password)\b/i.test(area) : null,
  };
  for (const r of policyHits) {
    config2[r.key] = r.weight;
    flags[r.key] = area
      ? area.toLowerCase().includes(r.term.toLowerCase())
      : null;
  }
  const payment = score(flags, 0, 6, config2, more('payment', checks));
  if (!html && payment.available < 3 && !payment.hits.length)
    payment.value = null;

  flags.payment =
    pay && payment.value !== null ? payment.value >= threshold : null;
  const risk = score(flags, 6, 12, config2, more('website', webChecks));
  if (!html && risk.available < 3 && !risk.hits.length) risk.value = null;
  const localSources =
    policy.sources?.filter((v) => v.domain === domain).map((v) => v.source) ||
    [];
  if (localSources.length)
    risk.rules.find((r) => r.id === 'watchlist').reason =
      'Listed by ' + localSources.join(', ');
  const rule = risk.rules.find((r) => r.id === 'listed');
  if (publicHit) {
    rule.name = 'CERT Polska domain match';
    rule.reason = listName + ' · ' + reputation.reason;
  } else if (flags.listed !== null) {
    rule.name = 'Training register';
    rule.reason = 'Simulation · ' + (site.why || site.status) + '.';
  } else {
    rule.name = listName;
    rule.reason = reputation.reason;
  }
  const match = policy.categories?.find((r) =>
    area.toLowerCase().includes(r.term.toLowerCase()),
  );
  const model = match
    ? { name: match.name, matched: [match.term], confidence: null }
    : predict(area);
  if (model.confidence !== null && model.confidence < 50)
    model.name = 'Other / undetermined';

  const level =
    risk.value === null || risk.available < 3 || !html
      ? 'Incomplete'
      : risk.value >= (policy.critical ?? 95)
        ? 'Critical'
        : risk.value >= threshold
          ? 'High'
          : risk.value >= (policy.medium ?? 40)
            ? 'Medium'
            : 'Low';
  const url = fields.urls[0] || '—',
    final = html
      ? site.redirect || (url.startsWith('http') ? url : 'https://' + url)
      : '—';
  const trace = [
    ['Intake', c.source + ' · ' + c.id],
    ...(c.observation
      ? [['Evidence', c.observation.reference + ' · ' + c.observation.at]]
      : []),
    ...(c.multi
      ? [
          [
            'Scope',
            'Individual site. Unassigned narrative details are excluded from scoring.',
          ],
        ]
      : []),
    [
      'Extraction',
      Object.values(fields).flat().length +
        ' observations from narrative and suspect fields',
    ],
    [
      'Correlation',
      linked.length + ' additional records matched in this session',
    ],
    [
      'Capture',
      html
        ? 'Loaded simulated snapshot · HTTP 200'
        : site?.denied
          ? 'Stopped · ' + site.denied
          : 'Skipped · no authorized snapshot',
    ],
    [listName, reputation.reason],
    ...(site?.why ? [['Training register (simulation)', site.why]] : []),
    ['Payment', ids.length ? ids.join(' · ') : 'No captured payment details'],
    [
      'Classification',
      model.name +
        ' · ' +
        (model.confidence === null
          ? match
            ? 'local policy · ' + match.term
            : 'no matching terms'
          : model.confidence + '% model score'),
    ],
    ['Review', 'Officer decision required'],
  ];
  return {
    ...c,
    domain,
    anonymous:
      flags.anonymous == null ? 'Unknown' : flags.anonymous ? 'Yes' : 'No',
    suspicious: payment.hits.length
      ? 'Yes'
      : payment.available === payment.rules.length
        ? 'No'
        : 'Unknown',
    websiteType: site?.kind || purpose(area),
    policyVersion: policy.version || 1,
    localSources,
    unassignedVoucher: !!(
      c.multi && signals(c.text + ' ' + c.suspect, {}, {}, '').voucher
    ),
    extraCategories: policy.categories?.map((v) => v.name) || [],
    fields,
    reputation,
    site,
    linked,
    ids,
    risk,
    payment,
    model,
    level,
    url,
    final,
    trace,
    age,
    modes,
  };
}

// A bounded policy for local evidence. No input can introduce a new tool or URL.
export async function investigate(row, index, settings, asset, tools, emit) {
  const c = analyze(
    row,
    index,
    settings.weights,
    settings.threshold,
    settings.feed,
    settings,
  );
  const record = (name, detail) => emit([name, detail]);
  const done = (detail) => {
    record('Officer review', detail);
    return detail;
  };
  for (const line of c.trace) {
    if (line[0] === 'Payment') break;
    emit(line);
  }
  record(
    'Suggested type',
    c.model.name +
      ' · ' +
      (c.model.matched.slice(0, 5).join(', ') || 'insufficient context'),
  );
  if (c.site?.denied)
    return done(
      'Access stopped at ' +
        c.site.denied +
        '. Seek an authorized alternative source. No retry.',
    );
  if (!asset || !c.site?.page)
    return done(
      c.reputation.matches.length
        ? 'Prioritize review of the public warning. Obtain a verified capture and check the listing before drawing conclusions.'
        : 'No capture for this record. Request supporting evidence before assessing the website.',
    );
  if (asset.id !== row.id || (await tools.digest(asset.blob)) !== asset.hash)
    return done(
      'Image integrity check failed. Isolate the record for manual review.',
    );
  record('Evidence check', 'PNG matches its session SHA-256 digest.');
  if (c.site.qr) {
    record(
      'Payment inspection',
      'QR present. Comparing the decoded ID with visible text and complaint records.',
    );
    const image = await tools.read(asset.blob);
    if (
      !image.pa ||
      !image.matches ||
      !c.fields.upi.includes(image.pa.toLowerCase())
    ) {
      return done(
        'The QR, OCR and complaint could not be reconciled. Inspect the original. No ownership inferred.',
      );
    }
    record(
      'Cross-check',
      image.pa +
        ' appears in the QR, pixels and complaint. Ownership remains unverified.',
    );
  }
  record(
    'Scoring',
    'Website ' +
      (c.risk.value ?? 'unknown') +
      ' · payment ' +
      (c.payment.value ?? 'unknown') +
      ' · ' +
      c.risk.hits.length +
      ' website flags',
  );
  if (c.risk.available < 3)
    return done('Too few checks. Request more context.');
  if (c.risk.value >= settings.threshold)
    return done(
      'Prioritize manual review of ' +
        (
          c.payment.hits[0]?.name ||
          c.risk.hits[0]?.name ||
          'the available facts'
        ).toLowerCase() +
        '. Check the supporting evidence before confirming.',
    );
  return done(
    'Standard queue. Review the original claims and any gaps before closing.',
  );
}

export function eligibleForDraft(c, review, hash) {
  return Boolean(
    c.site?.page &&
    hash &&
    review?.status === 'Confirmed' &&
    review.reviewer?.trim() &&
    review.notes?.trim() &&
    !['Benign', 'Other / undetermined'].includes(review.category) &&
    [...categories, ...(c.extraCategories || [])].includes(review.category) &&
    review.flags?.length &&
    review.flags.every((name) =>
      [...c.risk.hits, ...c.payment.hits].some((h) => h.name === name),
    ),
  );
}

export function paymentModes(text) {
  return [
    ['UPI', /\bupi\b/i],
    ['QR', /\bqr\b/i],
    ['Card', /\b(?:credit|debit) card\b/i],
    ['Bank transfer', /\b(?:bank transfer|imps|neft|rtgs)\b/i],
    ['Net banking', /net ?banking/i],
    ['Wallet', /\bwallet\b/i],
    ['Virtual assets', /\b(?:crypto(?:currency)?|bitcoin|usdt)\b/i],
    ['Gift card', /gift[ -]?cards?|vouchers?/i],
  ]
    .filter(([, pattern]) => pattern.test(text))
    .map(([label]) => label);
}

// Compare only the supplied training register. Never initiate a network lookup.
export function similarDomains(domain) {
  if (!domain) return [];
  const stem = (d) => d.toLowerCase().split('.').at(-2) || '';
  const a = stem(domain);
  if (a.length < 5) return [];
  return Object.keys(sites).filter((candidate) => {
    if (candidate === domain) return false;
    const b = stem(candidate);
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0,
      j = 0,
      edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      if (++edits > 1) return false;
      if (a.length >= b.length) i++;
      if (b.length >= a.length) j++;
    }
    return edits + a.length - i + b.length - j <= 1;
  });
}

export const questions = [
  'Why this score?',
  'Which database flagged this?',
  'Which complaints overlap?',
  'Who receives the payment?',
  'What should I verify next?',
];
export function caseAnswer(input, c, index, review, changed) {
  const q = input.trim().toLowerCase();
  if (/database|listed|warning list|blacklist|cert polska|register/.test(q)) {
    return [
      listName + ' · ' + c.reputation.status + '. ' + c.reputation.reason,
      c.site?.why
        ? 'Training register (simulated) · ' + c.site.why + '.'
        : 'No separate training report.',
      'Infrastructure · ' + c.id,
    ];
  }
  if (/who|beneficiary|payment|upi|recipient|payee/.test(q)) {
    const ids = c.ids.join(', ');
    return [
      ids
        ? 'The recorded payment candidate is ' +
          ids +
          '. A visible payment ID cannot establish ownership.'
        : 'No payment ID was identified.',
      changed
        ? 'The second training snapshot shows ' +
          c.site.changed +
          '. Check it against fresh evidence.'
        : 'The beneficiary is unverified.',
      'Payment details · ' + c.id,
    ];
  }
  if (/link|overlap|relat|share|other|connect|common/.test(q)) {
    const shared = [
      ...new Set([
        ...c.ids,
        ...c.fields.domains.filter((d) => !sharedHost(d)),
        ...c.fields.accounts,
        ...c.fields.handles,
        ...c.fields.email,
        ...c.fields.phone,
      ]),
    ]
      .map((v) => [
        v,
        [...(index.map.get(v) || [])].filter((id) => id !== c.id),
      ])
      .filter(([, list]) => list.length);
    return [
      c.linked.length + ' other complaint(s) share an indicator.',
      shared
        .map(([v, list]) => v + ' → ' + list.slice(0, 4).join(', '))
        .join(' · ') || 'No exact matches in this session.',
      'Complaint and suspect fields · current session',
    ];
  }
  if (/why|risk|score|flag|high|low/.test(q)) {
    return [
      c.level +
        ' priority · ' +
        c.risk.points +
        ' of ' +
        c.risk.max +
        ' assessed website points. ' +
        (c.risk.rules.length - c.risk.available) +
        ' unavailable checks.',
      c.risk.hits.map((h) => h.name + ' (+' + h.weight + ')').join(' · ') ||
        'No assessed website flags. Check coverage before deciding.',
      'Risk breakdown · current settings',
    ];
  }
  if (/next|verify|review|action|evidence/.test(q)) {
    return [
      changed
        ? 'Obtain a new capture. The payment ID has changed.'
        : c.site?.denied
          ? 'Access stopped at ' +
            c.site.denied +
            '. Request an authorized source.'
          : c.site?.page
            ? 'Compare the original complaint with the image. Verify its digest and confirm only supported findings.'
            : 'Ask for supporting evidence. No snapshot is available.',
      'Officer decision · ' +
        (review?.status || 'Pending review') +
        '. No action has been sent.',
      'Evidence vault and review record · ' + c.id,
    ];
  }
  return [
    'I can explain the case score, shared identifiers, payment evidence or next review step.',
    'Choose a question below to inspect the supporting records.',
    'Local case search',
  ];
}
