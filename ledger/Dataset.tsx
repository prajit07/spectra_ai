import React, { useContext, useMemo, useState } from 'react';
import { Download, ArrowRight, Search } from 'lucide-react';
import { Selection } from './Navigation';

const count = (value: number) => value.toLocaleString('en-IN');
const rupee = (value: number | null) =>
  value == null
    ? '—'
    : '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const displayTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const stamp = (t: string) =>
  t ? displayTime.format(new Date(t)) + ' IST' : '—';

export function ImportStats({ source }) {
  const { stats, complaints, accounts, rows } = source;
  return (
    <section className="import-metrics" aria-label="Dataset summary">
      {[
        [
          'Gross transfers',
          rupee(stats.paise / 100),
          count(rows.length) + ' transfers',
        ],
        [
          'Accounts',
          count(accounts.size),
          count(stats.shared) + ' shared devices',
        ],
        [
          'Flagged in source',
          count(stats.suspicious),
          count(stats.below) + ' just below threshold',
        ],
        [
          'Complaints',
          count(complaints.size),
          count(stats.linked) +
            ' linked · ' +
            count(complaints.size - stats.linked) +
            ' account only',
        ],
      ].map(([label, value, info]) => (
        <div key={label}>
          <span>{label}</span>
          <b>{value}</b>
          <span>{info}</span>
        </div>
      ))}
    </section>
  );
}

function AccountLink({ id, source }) {
  const select = useContext(Selection);
  return (
    <div>
      <button className="record-link" onClick={() => select({ account: id })}>
        {id}
      </button>
      <small>{source.accounts.get(id)?.name}</small>
    </div>
  );
}
function Flags({ tx }) {
  return (
    <div className="tagline">
      {tx.stage && <span>{tx.stage}</span>}
      {tx.suspicious && <span className="warn">Flagged</span>}
      {tx.below && <span className="caution">Just below threshold</span>}
    </div>
  );
}
function LinkedComplaints({ ids }) {
  const select = useContext(Selection);
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <button
          key={id}
          className="record-link"
          onClick={() => select({ ids: [id] })}
        >
          {id}
        </button>
      ))}
    </div>
  );
}
export function AccountContext({ source, id }) {
  const { name, device } = source.accounts.get(id);
  const others = source.devices.get(device)?.filter((key) => key !== id) || [];
  const ids = source.byAccount.get(id) || [];
  const select = useContext(Selection);
  return (
    <>
      <div>
        <strong>{name}</strong>
        <p>Device · {device || 'Not supplied'}</p>
        {others.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            Also used by{' '}
            {others.map((key) => (
              <button
                className="record-link"
                key={key}
                onClick={() => select({ account: key })}
              >
                {key}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <p>{ids.length} complaints on this account</p>
        <LinkedComplaints ids={ids} />
      </div>
    </>
  );
}
export function TransferDetails({ source, tx, activate }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <strong>{rupee(tx.paise / 100)}</strong>
        <span>{stamp(tx.timestamp)}</span>
      </div>
      <div className="flex gap-4 items-center flex-wrap">
        <AccountLink id={tx.from} source={source} />
        <ArrowRight size={15} />
        <AccountLink id={tx.to} source={source} />
      </div>
      <p>{[tx.type, tx.channel, tx.status].filter(Boolean).join(' · ')}</p>
      <Flags tx={tx} />
      <p>Linked complaints · {tx.complaints?.length || 0}</p>
      <LinkedComplaints ids={tx.complaints || []} />
      <div className="flex gap-2 flex-wrap">
        {['COMPLETED', 'UNSPECIFIED'].includes(tx.status) && (
          <>
            <button className="action" onClick={() => activate(tx.from)}>
              Trace sender
            </button>
            <button className="tool" onClick={() => activate(tx.to)}>
              Trace recipient
            </button>
          </>
        )}
      </div>
    </section>
  );
}
export function ComplaintDetails({ source, ids, activate }) {
  const select = useContext(Selection);
  return ids.map((id) => {
    const c = source.complaints.get(id);
    return (
      <article key={id} className="space-y-3 border-t border-slate-700 pt-3">
        <div className="flex flex-wrap gap-2 justify-between">
          <strong>
            {id} · {c.category}
          </strong>
          <span>{c.status}</span>
        </div>
        <p>{stamp(c.timestamp)}</p>
        <AccountLink id={c.account} source={source} />
        <p>
          Reported loss · <strong>{rupee(c.loss)}</strong>
        </p>
        <p>
          {[c.victim_state, c.platform, c.investigating_agency]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {c.transfer ? (
          <p>
            Transfer ·{' '}
            <button
              className="record-link"
              onClick={() => select({ transfer: c.transfer })}
            >
              {c.transfer}
            </button>
          </p>
        ) : (
          <p>Account only · No transfer reference supplied.</p>
        )}
        <button className="action" onClick={() => activate(c.account)}>
          Trace this account <ArrowRight size={15} />
        </button>
      </article>
    );
  });
}

export function DatasetTable({ source, complaints, download }) {
  const select = useContext(Selection);
  const [search, setSearch] = useState(''),
    [group, setGroup] = useState(''),
    [page, setPage] = useState(0);
  const collection = useMemo(
    () =>
      [...(complaints ? source.complaints.values() : source.rows)].sort(
        (a, b) =>
          (b.timestamp || '').localeCompare(a.timestamp || '') ||
          a.id.localeCompare(b.id),
      ),
    [source, complaints],
  );
  const label = complaints ? 'complaints' : 'transfers';
  const options = complaints
    ? { linked: 'Linked to a transfer', account: 'Account only' }
    : {
        suspicious: 'Flagged in source',
        below: 'Just below threshold',
        linked: 'Linked to a complaint',
      };
  const results = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const party = (id) => {
      const a = source.accounts.get(id);
      return [id, a.name, a.device];
    };
    return collection.filter((r) => {
      if (group === 'account' && r.transfer) return false;
      if (
        group === 'linked' &&
        !(complaints ? r.transfer : r.complaints.length)
      )
        return false;
      if ((group === 'suspicious' || group === 'below') && !r[group])
        return false;
      if (!needle) return true;
      const fields = complaints
        ? [
            r.id,
            ...party(r.account),
            r.transfer,
            r.category,
            r.status,
            r.platform,
            r.investigating_agency,
            r.victim_state,
          ]
        : [
            r.id,
            ...party(r.from),
            ...party(r.to),
            r.type,
            r.channel,
            r.stage,
            ...r.complaints,
          ];
      return fields.some((s) => s && s.toLowerCase().includes(needle));
    });
  }, [search, group, source, collection, complaints]);
  const exportResults = () =>
    download(
      results.map((r) =>
        complaints
          ? {
              id: r.id,
              account: r.account,
              transfer: r.transfer,
              category: r.category,
              amount_lost_inr: r.loss,
              timestamp: r.timestamp,
              platform: r.platform,
              victim_state: r.victim_state,
              investigating_agency: r.investigating_agency,
              status: r.status,
            }
          : {
              transaction_id: r.id,
              sender_account_id: r.from,
              receiver_account_id: r.to,
              amount: r.paise / 100,
              amount_paise: r.paise,
              currency: 'INR',
              timestamp: r.timestamp,
              type: r.type,
              channel: r.channel,
              status: r.status,
              layering_stage: r.stage,
              is_suspicious: r.suspicious,
              just_below_threshold: r.below,
              complaint_ids: r.complaints.join(' '),
            },
      ),
      label,
    );
  const headers = complaints
    ? ['Complaint', 'Account', 'Transfer', 'Reported loss', 'Status']
    : [
        'Transfer',
        'Sender',
        'Recipient',
        'Amount',
        'Source labels',
        'Complaints',
      ];
  const go = (to) => {
    setPage(to);
    document.querySelector('.tabsbar')?.scrollIntoView();
  };
  return (
    <section aria-label={'Imported ' + label} className="space-y-3">
      <div className="dataset-filters">
        <label className="flex items-center gap-2 grow">
          <Search size={16} />
          <input
            type="search"
            className="field"
            aria-label={'Search ' + label}
            value={search}
            placeholder={
              complaints
                ? 'Search by ID, account, category or status'
                : 'Search ID, account, device, type, channel or stage'
            }
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <select
          className="field"
          aria-label={'Filter ' + label}
          value={group}
          onChange={(e) => {
            setGroup(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All {label}</option>
          {Object.entries(options).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
        <span role="status">
          {count(results.length)} of {count(collection.length)}
        </span>
        <button
          className="tool"
          disabled={!results.length}
          onClick={exportResults}
        >
          <Download size={14} />
          Export results
        </button>
      </div>
      <table className="dataset-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {results.slice(page * 20, page * 20 + 20).map((r) => (
            <tr key={r.id}>
              <td data-field={headers[0]}>
                <div>
                  <button
                    className="record-link"
                    onClick={() =>
                      select(complaints ? { ids: [r.id] } : { transfer: r.id })
                    }
                  >
                    {r.id}
                  </button>
                  <small>{stamp(r.timestamp)}</small>
                  <small>
                    {complaints
                      ? r.category
                      : [r.type, r.channel].filter(Boolean).join(' · ')}
                  </small>
                </div>
              </td>
              <td data-field={headers[1]}>
                <AccountLink
                  id={complaints ? r.account : r.from}
                  source={source}
                />
              </td>
              {complaints ? (
                <>
                  <td data-field={headers[2]}>
                    {r.transfer ? (
                      <button
                        className="record-link"
                        onClick={() => select({ transfer: r.transfer })}
                      >
                        {r.transfer}
                      </button>
                    ) : (
                      'Account only'
                    )}
                  </td>
                  <td data-field={headers[3]}>{rupee(r.loss)}</td>
                  <td data-field={headers[4]}>{r.status || '—'}</td>
                </>
              ) : (
                <>
                  <td data-field={headers[2]}>
                    <AccountLink id={r.to} source={source} />
                  </td>
                  <td data-field={headers[3]}>
                    <strong>{rupee(r.paise / 100)}</strong>
                  </td>
                  <td data-field={headers[4]}>
                    <Flags tx={r} />
                  </td>
                  <td data-field={headers[5]}>
                    {r.complaints.length ? (
                      <LinkedComplaints ids={r.complaints} />
                    ) : (
                      '—'
                    )}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!results.length && <p>No {label} match these filters.</p>}
      {results.length > 20 && (
        <div className="rowline">
          <button disabled={!page} onClick={() => go(page - 1)}>
            Previous
          </button>
          Page {page + 1} of {Math.ceil(results.length / 20)}
          <button
            disabled={(page + 1) * 20 >= results.length}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
