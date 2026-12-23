// Browser port of the directed, breadth-first money trail in Prasanna-ETH/alphacoders.
// Trace eligible chronological transfers. A transfer is counted at most once.
import { dataset } from '../frontend/dataset.mjs';
export const presets = [
  ['ACC-2847', 'Pass-through • Flagship'],
  ['ACC-7721', 'Layering • Layer 1'],
  ['ACC-1029', 'Funnel • Layer 2'],
  ['ACC-3106', 'Circular flow'],
  ['ACC-3107', 'Distribution'],
  ['ACC-3103', 'Dormant activation'],
];
export function sample() {
  const rows = [];
  const add = (
    transaction_id,
    sender_account_id,
    receiver_account_id,
    amount,
    channel,
    seconds,
    complaint_id = '',
  ) =>
    rows.push({
      transaction_id,
      sender_account_id,
      receiver_account_id,
      amount: String(amount),
      currency: 'INR',
      channel,
      timestamp: new Date(
        Date.parse('2026-12-18T09:00:00+05:30') + seconds * 1000,
      ).toISOString(),
      status: 'COMPLETED',
      complaint_id,
    });
  [80000, 75000, 65000, 42000, 38000, 20000].forEach((value, i) => {
    const n = i + 1,
      t = 1500 * i,
      t1 = t + [324, 366, 277, 420, 330, 360][i],
      t2 = t1 + [492, 540, 480, 420, 600, 540][i];
    add(
      'TXN-VIC-' + n + '-TO-2847',
      'ACC-VIC-' + n,
      'ACC-2847',
      value,
      'UPI',
      t,
      'CMP-2026-MUM-' + (1042 + i),
    );
    add(
      'TXN-2847-TO-7721-HOP1-' + n,
      'ACC-2847',
      'ACC-7721',
      (value * 95) / 100,
      'IMPS',
      t1,
    );
    add(
      'TXN-7721-TO-1029-HOP2-' + n,
      'ACC-7721',
      'ACC-1029',
      (value * 91) / 100,
      'RTGS',
      t2,
    );
    add(
      'TXN-1029-TO-9904-HOP3-' + n,
      'ACC-1029',
      'ACC-9904',
      (value * 88) / 100,
      'NEFT',
      t2 + 1200,
    );
  });
  add('RING-1', 'ACC-3106', 'ACC-3101', 150000, 'IMPS', 60);
  add('RING-2', 'ACC-3101', 'ACC-3102', 148500, 'IMPS', 420);
  add('RING-3', 'ACC-3102', 'ACC-3106', 147000, 'IMPS', 840);
  for (let n = 1; n <= 10; n++)
    add(
      'FAN-' + n,
      'ACC-3107',
      'WALLET-' + n,
      [4900, 9500, 12000][n % 3],
      'UPI',
      n * 90,
    );
  for (let n = 1; n <= 8; n++)
    add(
      'BURST-' + n,
      'ACC-SRC-' + n,
      'ACC-3103',
      45000 + 3500 * n,
      'RTGS',
      n * 110,
    );
  return rows;
}
const push = (m, k, v) => {
  if (!m.has(k)) m.set(k, []);
  m.get(k).push(v);
};
function orderTransfers(inc, out) {
  for (const a of out.values()) a.sort((a, b) => a.time - b.time);
  for (const a of inc.values()) a.sort((a, b) => b.time - a.time);
}
export function indexDataset(data) {
  const source = dataset(data),
    out = new Map(),
    inc = new Map();
  for (const t of source.rows) {
    t.time = Date.parse(t.timestamp);
    t.complaints = source.byTransfer.get(t.id) || [];
    push(out, t.from, t);
    push(inc, t.to, t);
  }
  orderTransfers(inc, out);
  return {
    demo: false,
    all: source.rows,
    inc,
    out,
    accounts: [...source.accounts.keys()],
    excluded: source.excluded,
    source,
  };
}
export function indexRows(rows, demo = false) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 100000)
    throw Error('Provide 1 to 100,000 rows.');
  const out = new Map(),
    inc = new Map(),
    ids = new Set(),
    accounts = new Set(),
    all = [];
  let total = 0;
  for (const [i, r] of rows.entries()) {
    const val = (k) => String(r[k] ?? '').trim();
    const id = val('transaction_id'),
      from = val('sender_account_id'),
      to = val('receiver_account_id');
    const amount = val('amount'),
      stamp = val('timestamp'),
      time = Date.parse(stamp),
      channel = val('channel'),
      complaint = val('complaint_id');
    const fail = (message) => {
      throw Error('Row ' + (i + 2) + ' · ' + message);
    };
    if (
      !id ||
      !from ||
      !to ||
      !channel ||
      !val('status') ||
      [id, from, to, channel, complaint].some((x) => x.length > 90)
    )
      fail('Check IDs, channel and status.');
    if (ids.has(id)) fail('Duplicate transaction ID.');
    ids.add(id);
    if (val('currency') && val('currency').toUpperCase() !== 'INR')
      fail('This view accepts INR only.');
    if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0)
      fail('Use a positive INR amount with up to two decimals.');
    if (
      !Number.isFinite(time) ||
      !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(stamp)
    )
      fail('Provide an ISO timestamp with a time zone.');
    if (val('status').toUpperCase() !== 'COMPLETED') continue;
    const paise = Math.round(Number(amount) * 100);
    total += paise;
    if (!Number.isSafeInteger(total)) fail('Value outside safe amount range.');
    const tx = { id, from, to, paise, time, channel, complaint };
    accounts.add(from);
    accounts.add(to);
    all.push(tx);
    push(out, from, tx);
    push(inc, to, tx);
  }
  if (!all.length) throw Error('No completed transfers in this file.');
  orderTransfers(inc, out);
  return {
    demo,
    all,
    inc,
    out,
    accounts: [...accounts],
    excluded: rows.length - all.length,
  };
}
const minutes = (ms) => Math.round(ms / 6000) / 10;
function nearestBefore(list, time, reverse) {
  let a = 0,
    b = list.length;
  while (a < b) {
    const m = (a + b) >>> 1;
    if (reverse ? list[m].time >= time : list[m].time <= time) a = m + 1;
    else b = m;
  }
  return list[a - 1];
}
export function trace(book, root, direction = 'BOTH', depth = 4, min = 0) {
  if (
    !['BOTH', 'INBOUND', 'OUTBOUND'].includes(direction) ||
    !Number.isInteger(depth) ||
    depth < 1 ||
    depth > 5 ||
    !Number.isFinite(min) ||
    min < 0
  )
    throw Error('Check trace controls.');
  const hops = [],
    accounts = new Set([root]),
    seen = new Set();
  let first = Infinity,
    last = -Infinity,
    total = 0,
    layers = 0;
  for (const reverse of [false, true]) {
    if (
      (reverse && direction === 'OUTBOUND') ||
      (!reverse && direction === 'INBOUND')
    )
      continue;
    let wave = new Map([[root, []]]);
    const edges = reverse ? book.inc : book.out,
      expanded = new Set();
    for (let layer = 1; layer <= depth && wave.size; layer++) {
      const next = new Map();
      for (const [account, parents] of wave) {
        if (expanded.has(account)) continue;
        expanded.add(account);
        parents.sort((a, b) => (reverse ? b.time - a.time : a.time - b.time));
        for (const tx of edges.get(account) || []) {
          if (tx.paise < Math.round(min * 100)) continue;
          const prev = nearestBefore(parents, tx.time, reverse);
          if (layer > 1 && !prev) continue;
          const other = reverse ? tx.from : tx.to;
          if (!expanded.has(other)) push(next, other, tx);
          if (seen.has(tx.id)) continue;
          seen.add(tx.id);
          accounts.add(other);
          accounts.add(account);
          first = Math.min(first, tx.time);
          last = Math.max(last, tx.time);
          total += tx.paise;
          layers = Math.max(layers, layer);
          hops.push({
            transaction_id: tx.id,
            hop_number: layer,
            source_account_id: tx.from,
            source_account_number: tx.from,
            target_account_id: tx.to,
            target_account_number: tx.to,
            amount: tx.paise / 100,
            channel: tx.channel,
            timestamp: new Date(tx.time).toISOString(),
            time_elapsed_minutes: prev
              ? minutes(Math.abs(tx.time - prev.time))
              : null,
            cumulative_amount: total / 100,
            type: tx.type,
            layering_stage: tx.stage,
            is_suspicious: tx.suspicious,
            just_below_threshold: tx.below,
            status: tx.status || 'COMPLETED',
            is_complaint_linked: Boolean(tx.complaints?.length || tx.complaint),
            complaint_ids:
              tx.complaints ?? (tx.complaint ? [tx.complaint] : []),
          });
        }
      }
      wave = next;
    }
  }
  hops.sort(
    (a, b) =>
      a.timestamp.localeCompare(b.timestamp) ||
      a.transaction_id.localeCompare(b.transaction_id),
  );
  // Return cumulative amounts in the order in which the investigator sees them.
  let visiblePaise = 0;
  for (const hop of hops) {
    visiblePaise += Math.round(hop.amount * 100);
    hop.cumulative_amount = visiblePaise / 100;
  }
  return {
    root_account_id: root,
    direction,
    max_depth: depth,
    hops_count: hops.length,
    layer_count: layers,
    total_flow_amount: total / 100,
    unique_accounts_count: hops.length ? accounts.size : 0,
    total_duration_minutes: hops.length ? minutes(last - first) : 0,
    hops,
  };
}
export function graph(trail, demo, source = null) {
  const nodes = new Map(),
    pairs = new Map(),
    elements = [];
  const levels = new Map([[trail.root_account_id, 0]]);
  const ordered = [...trail.hops].sort((a, b) => a.hop_number - b.hop_number);
  for (const hop of ordered) {
    const a = hop.source_account_id,
      b = hop.target_account_id;
    if (levels.has(a) && !levels.has(b)) levels.set(b, levels.get(a) + 1);
    else if (levels.has(b) && !levels.has(a)) levels.set(a, levels.get(b) - 1);
  }
  // Keep the target and its nearest neighbours in view on dense traces.
  if (ordered.length) nodes.set(trail.root_account_id, 'a0');
  for (const hop of ordered) {
    const from = hop.source_account_id,
      to = hop.target_account_id;
    if (
      nodes.size +
        Number(!nodes.has(from)) +
        Number(from !== to && !nodes.has(to)) >
      45
    )
      continue;
    if (pairs.size >= 85 && (!nodes.has(from) || !nodes.has(to))) continue;
    if (!nodes.has(from)) nodes.set(from, 'a' + nodes.size);
    if (!nodes.has(to)) nodes.set(to, 'a' + nodes.size);
    const key = nodes.get(from) + '-' + nodes.get(to);
    if (!pairs.has(key) && pairs.size >= 85) continue;
    if (!pairs.has(key))
      pairs.set(key, {
        source: nodes.get(from),
        target: nodes.get(to),
        paise: 0,
        count: 0,
      });
    const v = pairs.get(key);
    v.count++;
    if (hop.is_suspicious) v.flagged = true;
    v.paise += Math.round(hop.amount * 100);
  }
  for (const [label, id] of nodes) {
    elements.push({
      classes:
        'node-account' +
        (label === trail.root_account_id ? ' risk-critical' : ''),
      data: {
        id,
        type: 'Account',
        layer: levels.get(label),
        label,
        details: {
          account_id: label,
          ...(source
            ? {
                name: source.accounts.get(label)?.name || '—',
                device: source.accounts.get(label)?.device || '—',
                complaints: source.byAccount.get(label)?.length || 0,
              }
            : {}),
          role:
            label === trail.root_account_id ? 'Trace origin' : 'Counterparty',
        },
      },
    });
  }
  for (const [id, { source, target, paise, count, flagged }] of pairs)
    elements.push({
      classes: flagged ? 'edge-transfer edge-suspicious' : 'edge-transfer',
      data: {
        id,
        source,
        target,
        label: '₹' + (paise / 100).toLocaleString('en-IN') + ' · ' + count,
        amount: paise / 100,
      },
    });
  if (source) {
    let serial = 0;
    for (const [device, ids] of source.devices) {
      const visible = ids.filter((id) => nodes.has(id));
      if (visible.length < 2) continue;
      const id = 'hardware' + serial++;
      elements.push({
        classes: 'node-device',
        data: {
          id,
          type: 'Device',
          label: device,
          layer: 0.5,
          details: { device, accounts: ids.join(', ') },
        },
      });
      for (const account of visible)
        elements.push({
          classes: 'edge-shares_device',
          data: {
            id: id + '-' + nodes.get(account),
            source: nodes.get(account),
            target: id,
            label: '',
          },
        });
    }
  }
  if (demo && nodes.has('ACC-2847') && nodes.has('ACC-7721')) {
    elements.push({
      classes: 'node-device',
      data: {
        id: 'device',
        label: 'Shared device',
        type: 'Device',
        details: {
          fingerprint: 'FP-MUM-AND-8891-X17',
          source: 'Synthetic device record',
        },
      },
    });
    for (const acc of ['ACC-2847', 'ACC-7721'])
      elements.push({
        classes: 'edge-shares_device',
        data: {
          id: 'd' + acc,
          source: nodes.get(acc),
          target: 'device',
          label: '',
        },
      });
  }
  return {
    elements,
    limited: nodes.size < trail.unique_accounts_count || pairs.size >= 85,
  };
}
