// Shared by the transaction workspace and the standalone local JSON viewer.
// The three source collections have different semantics. Never infer a transfer
// link from an account-only complaint or use a missing device as a shared ID.
function list(data, key, limit) {
  const values = data?.[key];
  if (!Array.isArray(values) || values.length > limit)
    throw Error(
      'Expected an array of up to ' +
        limit.toLocaleString('en-IN') +
        ' ' +
        key +
        '.',
    );
  return values;
}
function required(v, where) {
  if (typeof v !== 'string' || !v.trim() || v.length > 90)
    throw Error('Missing or invalid identifier at ' + where + '.');
  return v.trim();
}
function optional(v, where) {
  if (v == null || v === '') return '';
  if (typeof v !== 'string' || v.length > 250)
    throw Error('Invalid text at ' + where + '.');
  return v.trim();
}
function flag(v, where) {
  if (v == null) return null;
  if (typeof v !== 'boolean')
    throw Error('Expected true or false at ' + where + '.');
  return v;
}
function timestamp(s, where) {
  if (
    typeof s !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/i.test(
      s,
    ) ||
    !Number.isFinite(Date.parse(s))
  )
    throw Error('Provide an ISO timestamp with a time zone at ' + where + '.');
  return new Date(s).toISOString();
}
function append(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}
export function dataset(data) {
  const accounts = new Map(),
    devices = new Map(),
    complaints = new Map(),
    byAccount = new Map(),
    byTransfer = new Map(),
    transactions = new Map();
  const input = list(data, 'transactions', 100000);
  if (!input.length) throw Error('No transactions in this dataset.');
  for (const [i, a] of list(data, 'accounts', 200000).entries()) {
    const at = 'accounts[' + i + ']',
      id = required(a?.id, at);
    if (accounts.has(id)) throw Error('Duplicate account at ' + at + '.');
    const device = optional(a.device, at);
    accounts.set(id, { id, name: optional(a.name, at), device });
    if (device) append(devices, device, id);
  }
  let paise = 0,
    suspicious = 0,
    below = 0,
    unspecified = 0,
    linked = 0;
  const rows = [];
  for (const [i, t] of input.entries()) {
    const at = 'transactions[' + i + ']',
      id = required(t?.id, at);
    if (transactions.has(id))
      throw Error('Duplicate transaction at ' + at + '.');
    const from = required(t.sender, at),
      to = required(t.receiver, at);
    if (!accounts.has(from) || !accounts.has(to))
      throw Error('Unknown sender or recipient at ' + at + '.');
    if (!Number.isSafeInteger(t.amount_paise) || t.amount_paise <= 0)
      throw Error('Expected a positive integer amount_paise at ' + at + '.');
    if (t.currency != null && t.currency !== 'INR')
      throw Error('Expected INR at ' + at + '.');
    const status = optional(t.status, at).toUpperCase();
    const tx = {
      id,
      from,
      to,
      paise: t.amount_paise,
      status: status || 'UNSPECIFIED',
      channel: required(t.channel, at),
      type: optional(t.type, at),
      timestamp: timestamp(t.timestamp, at),
      suspicious: flag(t.is_suspicious, at),
      below: flag(t.just_below_threshold, at),
      stage: optional(t.layering_stage, at),
    };
    transactions.set(id, tx);
    if (status && status !== 'COMPLETED') continue;
    rows.push(tx);
    if (!status) unspecified++;
    if (tx.suspicious) suspicious++;
    if (tx.below) below++;
    paise += tx.paise;
    if (!Number.isSafeInteger(paise))
      throw Error('Combined amount exceeds the precise paise limit.');
  }
  if (!rows.length) throw Error('No eligible transactions in this dataset.');
  for (const [i, c] of list(data, 'complaints', 100000).entries()) {
    const at = 'complaints[' + i + ']',
      id = required(c?.id, at);
    if (complaints.has(id)) throw Error('Duplicate complaint at ' + at + '.');
    const account = required(c.account, at);
    if (!accounts.has(account))
      throw Error('Unknown complaint account at ' + at + '.');
    const transfer = c.transfer == null ? null : required(c.transfer, at);
    if (transfer) {
      const tx = transactions.get(transfer);
      if (!tx || !(tx.from === account || tx.to === account))
        throw Error('Check the complaint transfer and account at ' + at + '.');
      append(byTransfer, transfer, id);
      linked++;
    }
    if (
      c.amount_lost_inr != null &&
      (!Number.isFinite(c.amount_lost_inr) || c.amount_lost_inr < 0)
    )
      throw Error('Invalid INR loss at ' + at + '.');
    const complaint = {
      id,
      account,
      transfer,
      loss: c.amount_lost_inr ?? null,
      timestamp: c.timestamp ? timestamp(c.timestamp, at) : null,
    };
    for (const key of [
      'category',
      'platform',
      'investigating_agency',
      'victim_state',
      'status',
    ])
      complaint[key] = optional(c[key], at);
    complaints.set(id, complaint);
    append(byAccount, account, id);
  }
  const shared = [...devices.values()].filter((ids) => ids.length > 1).length;
  return {
    accounts,
    devices,
    complaints,
    byAccount,
    byTransfer,
    transactions,
    rows,
    excluded: input.length - rows.length,
    stats: { paise, suspicious, below, unspecified, linked, shared },
  };
}

// Produce the same graph contract consumed by the older read-only viewer.
export function datasetReport(input) {
  const source = dataset(input),
    elements = [],
    shared_indicators = [];
  const add = (data) => elements.push({ data });
  for (const id of source.accounts.keys())
    add({ id: 'account:' + id, type: 'account' });
  for (const t of source.rows)
    add({
      id: 'transfer:' + t.id,
      type: 'transfer',
      source: 'account:' + t.from,
      target: 'account:' + t.to,
      amount_minor: t.paise,
      currency: 'INR',
      timestamp: t.timestamp,
      source_ref:
        source.byTransfer.get(t.id)?.join(', ') ||
        [t.type, t.channel].filter(Boolean).join(' · '),
    });
  let n = 0;
  const associate = (id, target) =>
    add({
      id: 'link:' + n++,
      type: 'association',
      source: 'account:' + id,
      target,
    });
  for (const [device, ids] of source.devices) {
    add({ id: 'device:' + device, type: 'device' });
    if (ids.length > 1)
      shared_indicators.push({ kind: 'device', value: device, accounts: ids });
    for (const id of ids) associate(id, 'device:' + device);
  }
  for (const c of source.complaints.values()) {
    add({ id: 'complaint:' + c.id, type: 'complaint' });
    associate(c.account, 'complaint:' + c.id);
  }
  return {
    graph: {
      case_id: optional(input.name, 'dataset name') || 'Imported dataset',
      elements,
    },
    shared_indicators,
  };
}
