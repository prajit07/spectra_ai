import React, { useState } from 'react';
import { extra, parsePolicy } from './assessment.mjs';
import { definitions, categories } from './engine.mjs';
import { csv, sha } from './io.js';

export const archiveKey = 'spectra.synthetic.workspace.v2';
export function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(archiveKey));
    if (
      data?.cases?.length &&
      data?.rules?.weights &&
      Array.isArray(data.history)
    )
      return data;
  } catch {}
  return null;
}
export function saveWorkspace(value) {
  const stored = localStorage.getItem(archiveKey);
  if ((stored ? JSON.parse(stored)?.revision : undefined) !== value.revision)
    throw Error('Another tab changed the archive. Reload before saving.');
  if (!value.enabled) {
    localStorage.removeItem(archiveKey);
    return;
  }
  const revision = crypto.randomUUID();
  localStorage.setItem(archiveKey, JSON.stringify({ ...value, revision }));
  return revision;
}
export const metadata = {
  reference: 'Source reference',
  excerpt: 'Site-specific payment or page text',
  provider: 'Gateway provider',
  gateway: 'Gateway domain',
  beneficiary: 'Visible payee name (unverified)',
  visible: 'Printed payment ID',
  qr: 'Decoded QR payment ID',
  ip: 'IP',
  host: 'Hosting provider',
  asn: 'ASN',
  cdn: 'CDN',
  ns: 'Nameservers',
  mx: 'MX records',
  registrar: 'Registrar',
  created: 'Registration date',
  expiry: 'Registration expiry',
  contact: 'Abuse contact',
  legal: 'Legal contact',
  tls: 'TLS issuer',
  valid: 'Certificate validity',
  redirects: 'Redirect sequence',
  final: 'Final URL',
  status: 'HTTP status or access failure',
  forms: 'Visible form fields (names only)',
  elements: 'Payment elements',
  title: 'Page title',
  captureTime: 'Observation date and time',
  hash: 'Source file SHA-256',
  ledger: 'Authorised ledger reference',
};
export function History({
  c,
  history,
  enabled,
  toggle,
  save,
  error,
  rollback,
  rules,
}) {
  const [o, set] = useState(c.observation || {});
  const rows = history.filter(
    (r) => r.id === c.id || r.id === '*' || (c.scope && r.scope === c.scope),
  );
  const past = history.filter((r) => r.kind === 'Policy').at(-1);
  const [message, show] = useState('');
  return (
    <div className="stack">
      <div className="hint">
        {c.id} · {c.scope || c.domain || 'No site'}
        <br />
        Synthetic records only. Optional storage is readable by anyone using
        this browser profile. Never enter sensitive data.
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => toggle(e.target.checked)}
        />
        Remember training workspace on this device
      </label>
      <small>
        Includes imports, decisions, policy, recorded observations and replay
        state. Turn off to remove the saved copy. Images and draft letters stay
        out of storage.
      </small>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {Object.entries(o.changes || {}).map(([key, d]) => (
        <div key={key} style={{ overflowWrap: 'anywhere' }}>
          <strong>{metadata[key] || key}</strong> · {d.from} → {d.to}
        </div>
      ))}
      <h3>Site observations</h3>
      <p>
        Use a named training source. Saving new evidence reopens this
        assessment. Prior versions stay in the history below.
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!o.reference?.trim()) return show('Add a source reference.');
          save(o);
        }}
      >
        <label>
          Source reference
          <input
            required
            maxLength={110}
            value={o.reference || ''}
            onChange={(e) => set({ ...o, reference: e.target.value })}
          />
        </label>
        <label>
          Hash a synthetic capture locally
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const f = e.target.files[0];
              if (!f) return;
              if (f.size > 5242880) return show('Use a capture under 5 MiB.');
              try {
                const hash = await sha(f);
                set((old) => ({
                  ...old,
                  hash,
                  reference: f.name.slice(0, 110),
                }));
                show('SHA-256 · ' + hash);
              } catch {
                show('Could not hash the selected file.');
              }
            }}
          />
        </label>
        <label>
          Local intelligence status
          <select
            value={o.state || 'New'}
            onChange={(e) => set({ ...o, state: e.target.value })}
          >
            {[
              'New',
              'Reported',
              'Suspected',
              'Blacklisted',
              'Under monitoring',
              'Previously actioned',
              'Whitelisted',
              'Benign',
              'Unknown',
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Site-specific payment or page text
          <textarea
            rows={3}
            maxLength={1500}
            value={o.excerpt || ''}
            onChange={(e) => set({ ...o, excerpt: e.target.value })}
          />
        </label>
        <details>
          <summary>Payment, capture and domain details</summary>
          {Object.entries(metadata)
            .slice(2)
            .map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  maxLength={400}
                  value={o[k] || ''}
                  onChange={(e) => set({ ...o, [k]: e.target.value })}
                />
              </label>
            ))}
        </details>
        <details>
          <summary>Assess individual checks</summary>
          <p>
            Use Yes or No only when the referenced evidence supports the answer.
            Otherwise keep Auto.
          </p>
          {[
            ...extra.filter(([id]) => !['watchlist', 'conflict'].includes(id)),
            ['qr', 'Unverified QR beneficiary'],
          ].map(([k, label]) => (
            <label key={k}>
              {label}
              <select
                value={String(o.answers?.[k] ?? '')}
                onChange={(e) =>
                  set({
                    ...o,
                    answers: {
                      ...o.answers,
                      [k]:
                        e.target.value === ''
                          ? null
                          : e.target.value === 'true',
                    },
                  })
                }
              >
                <option value="">Auto / unknown</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>
          ))}
        </details>
        {message && <p role="alert">{message}</p>}
        <button className="btn main">Save observations</button>
      </form>
      <h3>Review history · Policy v{rules.version || 1}</h3>
      {past && (
        <button className="btn" onClick={() => rollback(past.before)}>
          Reapply previous policy
        </button>
      )}
      {history.length > 0 && (
        <button
          className="btn"
          onClick={() =>
            csv(
              history.map(({ at, id, kind, data, before }) => ({
                at,
                id,
                kind,
                record: JSON.stringify(data),
                previousPolicy: JSON.stringify(before) || '',
              })),
              'assessment-history',
            )
          }
        >
          Export all history
        </button>
      )}
      {rows.length === 0 && <p>No revisions for this site yet.</p>}
      {rows
        .slice()
        .reverse()
        .map((r, i) => (
          <details key={i}>
            <summary>
              {r.kind} · {r.at} · {r.id}
            </summary>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {JSON.stringify(r.data, null, 2)}
            </pre>
          </details>
        ))}
    </div>
  );
}
export function Policy({ settings, apply, w, limit }) {
  const [medium, M] = useState(settings.medium ?? 40),
    [critical, C] = useState(settings.critical ?? 95),
    [raw, R] = useState(settings.raw || '');
  let policy, error;
  try {
    policy = parsePolicy(raw);
    const names = [
      ...definitions.map((x) => x[1]),
      ...categories,
      ...policy.rules.map((x) => x.name),
      ...policy.categories.map((x) => x.name),
    ].map((x) => x.toLowerCase());
    if (new Set(names).size !== names.length)
      throw Error('Use distinct names for rules and categories.');
  } catch (e) {
    error = e.message;
  }
  return (
    <>
      <label>
        Medium threshold · {medium}%
        <input
          type="range"
          min="1"
          max="49"
          value={medium}
          onChange={(e) => M(+e.target.value)}
        />
      </label>
      <label>
        Critical threshold · {critical}%
        <input
          type="range"
          min="91"
          max="100"
          value={critical}
          onChange={(e) => C(+e.target.value)}
        />
      </label>
      <label>
        Local policy · version {settings.version || 1}
        <textarea
          rows={4}
          maxLength={2500}
          placeholder={
            'source|Training register|sample.test\ncategory|Refund fraud|refund fee\npayment|Advance demand|pay first|12\nwebsite|False claim|instant doubling|15'
          }
          value={raw}
          onChange={(e) => R(e.target.value)}
        />
      </label>
      <small>
        One entry per line. Use source|name|domain, category|name|phrase, or
        website / payment|name|phrase|weight. Text matches are case insensitive.
        Sources are local records only.
      </small>
      {error && <p role="alert">{error}</p>}
      <button
        className="btn main"
        disabled={
          !!error ||
          Object.values(w).some((v) => v < 1 || v > 50 || !Number.isInteger(v))
        }
        onClick={() =>
          apply({ ...policy, medium, critical, threshold: limit, weights: w })
        }
      >
        Save
      </button>
    </>
  );
}
