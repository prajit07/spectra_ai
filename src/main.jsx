import {
  History,
  Policy,
  restore,
  saveWorkspace,
  metadata,
} from './History.jsx';
import { nextObservation } from './assessment.mjs';
import { siteRows } from './engine.mjs';
import { DatabaseCheck, WarningStrip, useWarningList } from './Warnings.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  UserRoundSearch,
  MessageSquareText,
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  Download,
  Eye,
  FileCheck2,
  FileSearch,
  FileText,
  FolderOpen,
  Globe2,
  Inbox,
  Info,
  Link2,
  LockKeyhole,
  Menu,
  Moon,
  Network,
  Play,
  Plus,
  RefreshCw,
  ScanText,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Upload,
  X,
  Accessibility,
  Landmark,
} from 'lucide-react';
import '@fontsource-variable/inter/index.css';
import '@fontsource-variable/manrope/index.css';
import './style.css';
import {
  weights,
  SEED,
  analyze,
  buildIndex,
  categories,
  definitions,
  investigate,
  eligibleForDraft,
  similarDomains,
  caseAnswer,
  questions,
} from './engine.mjs';
import {
  save,
  csv,
  workbook,
  records,
  importCases,
  capture,
  readImage,
  sha,
} from './io.js';
import Notice from './Notice.jsx';
import SocialMedia from './SocialMedia.jsx';
import NetworkView from './Network.jsx';
import { translate, languages } from './locales.js';

const defaults = {
  lang: 'en',
  theme: 'System',
  scale: 100,
  lens: false,
  zoom: 200,
  contrast: false,
  focus: false,
  motion: false,
  spacing: false,
};
const startPrefs = () => {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem('spectra-jury-v1') || '{}'),
    };
  } catch {
    return defaults;
  }
};
const now = () => new Date().toISOString();
const pill = (text, kind = '') => (
  <span className={'pill ' + kind}>{text}</span>
);
const show = (v) => (v === null || v === undefined ? '—' : v);
const iconByPage = {
  Investigation: Network,
  'Complaint inbox': Inbox,
  'Social media': UserRoundSearch,
  'Evidence vault': FolderOpen,
  Notices: FileCheck2,
  Monitoring: Activity,
  Transactions: Landmark,
};
const tabs = [
  'Complaint',
  'Indicators',
  'Payment',
  'Infrastructure',
  'Activity',
];
function Pair({ label, value }) {
  return (
    <div className="pair">
      <span>{label}</span>
      <b>{show(value)}</b>
    </div>
  );
}
function Dialog({ title, close, children, T }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="dialog-head">
          <h2 id="dialog-heading">{title}</h2>
          <button className="icon" aria-label={T('Close')} onClick={close}>
            <X />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
      </div>
    </dialog>
  );
}
function Risk({ c, T, open }) {
  const r = c.risk,
    p = c.payment;
  return (
    <section className="panel risk">
      <div className="panelHead">
        <h2>
          <ShieldCheck />
          {T('Risk assessment')}
        </h2>
        <button
          className="icon"
          aria-label={T('Risk settings')}
          onClick={() => open('Risk settings')}
        >
          <SlidersHorizontal />
        </button>
      </div>
      <div className="riskbody">
        <div className="riskrow">
          <div
            className={'ring ' + c.level}
            style={{ '--v': (r.value || 0) + '%' }}
          >
            <div>
              <strong>{show(r.value)}</strong>
              <small>/ 100</small>
            </div>
          </div>
          <div>
            <h3>{T('Website risk')}</h3>
            <div className={'priority ' + c.level}>
              {c.level} {c.level === 'Incomplete' ? 'coverage' : 'risk'}
            </div>
            <small>
              {r.rules.length - r.available} unavailable · {r.hits.length} of{' '}
              {r.available} checks flagged
            </small>
          </div>
        </div>
        <div>
          <div className="between">
            <h3>{T('Payment risk')}</h3>
            <b>{p.value === null ? 'Unknown' : p.value + ' / 100'}</b>
          </div>
          <div className="bar">
            <i style={{ width: (p.value || 0) + '%' }} />
          </div>
        </div>
        <small>
          {p.available}/{p.rules.length} payment checks assessed · {r.available}
          /{r.rules.length} website checks assessed
        </small>
        <div className="signals">
          {[...p.hits, ...r.hits].slice(0, 3).map((h) => (
            <div key={h.id}>
              <CircleAlert />
              {h.name}
            </div>
          ))}
          {!r.hits.length && !p.hits.length && (
            <p>Review the evidence coverage before deciding.</p>
          )}
        </div>
        <button
          className="textlink between"
          onClick={() => open('Risk breakdown')}
        >
          {T('Risk breakdown')} <ArrowRight />
        </button>
      </div>
    </section>
  );
}
function CaseTabs({ c, all, T, tab, select, go, open, review, events }) {
  const s = c.site;
  return (
    <section className="panel details">
      <div className="tabs">
        {tabs.map((t) => (
          <button
            className={tab === t ? 'chosen' : ''}
            aria-pressed={tab === t}
            key={t}
            onClick={() => select(t)}
          >
            {T(t)}
            {t === 'Indicators' && (
              <small>{Object.values(c.fields).flat().length}</small>
            )}
          </button>
        ))}
      </div>
      <div className="details-inner">
        {tab === 'Complaint' && (
          <div className="cols">
            <div>
              <div className="between">
                <h3>{T('Original complaint')}</h3>
                <small>{c.date} IST</small>
              </div>
              <p className="narrative">{c.text}</p>
              <button
                className="textlink"
                onClick={() => open('Open evidence')}
              >
                <FileSearch />
                {T('Open evidence')}
                <ArrowUpRight />
              </button>
            </div>
            <div>
              <h3>
                {T('Linked complaints')} · {c.linked.length}
              </h3>
              {c.linked.slice(0, 5).map((id) => {
                const match = all.find((k) => k.id === id);
                return (
                  <button key={id} className="linkitem" onClick={() => go(id)}>
                    <FileText />
                    <span>
                      {id}
                      <small>
                        {match.domain || match.ids[0] || 'Shared identifier'}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                );
              })}
              {!c.linked.length && (
                <p>No other complaint matched this session.</p>
              )}
              {c.linked.length > 5 && (
                <small>Showing the first 5 matches.</small>
              )}
            </div>
          </div>
        )}
        {tab === 'Indicators' && (
          <>
            <div className="pairs">
              {Object.entries(c.fields).map(([key, values], n) => (
                <Pair
                  key={key}
                  label={
                    [
                      'URLs',
                      'Domains',
                      'UPI candidates',
                      'Email',
                      'Phone',
                      'Social handles',
                      'Payment links',
                      'Platform accounts',
                    ][n]
                  }
                  value={values.join(' · ') || '—'}
                />
              ))}
            </div>
            {similarDomains(c.domain).length > 0 && (
              <div className="hint">
                Similar name in training register ·{' '}
                {similarDomains(c.domain).join(', ')}. No ownership inferred.
              </div>
            )}
            <p>
              Detected in the original narrative and suspect fields. Defanged
              URLs are normalized for comparison. This view covers the selected
              website only. No suspect page is opened.
              {c.multi &&
                ' Other complaint-level details are unassigned. Record verified site details under Site history.'}
            </p>
          </>
        )}
        {tab === 'Payment' && (
          <>
            <div className="pairs">
              <Pair
                label="Payment mode"
                value={c.modes.join(' · ') || 'Unknown'}
              />
              <Pair
                label="Payment identifiers"
                value={c.ids.join(', ') || '—'}
              />
              <Pair
                label="Gateway destination"
                value={c.observation?.gateway || s?.target}
              />
              <Pair
                label="Gateway provider"
                value={c.observation?.provider || 'Unknown'}
              />
              <Pair
                label="Beneficiary"
                value={
                  c.observation?.beneficiary
                    ? c.observation.beneficiary + ' · unverified'
                    : 'Requires verification'
                }
              />
              <Pair
                label="Gateway authorization"
                value={
                  c.observation?.answers?.unauthorised === true
                    ? 'Reported unauthorised'
                    : 'Requires verification'
                }
              />
              <Pair label="Anonymous transfer" value={c.anonymous} />
              <Pair
                label="Payment verification"
                value={review?.paymentStatus || 'Pending'}
              />
              <Pair label="Suspicious payment" value={c.suspicious} />
            </div>
            <button className="textlink" onClick={() => open('Open evidence')}>
              <ScanText /> Inspect payment evidence
            </button>
          </>
        )}
        {tab === 'Infrastructure' && (
          <>
            <div className="pairs">
              <Pair label="Source URL" value={c.url} />
              <Pair label="Final URL" value={c.observation?.final || c.final} />
              <Pair
                label="IP · ASN"
                value={
                  [c.observation?.ip || s?.ip, c.observation?.asn || s?.asn]
                    .filter(Boolean)
                    .join(' · ') || 'Unknown'
                }
              />
              <Pair label="Hosting" value={c.observation?.host || s?.host} />
              <Pair
                label="Registrar"
                value={c.observation?.registrar || s?.registrar}
              />
              <Pair
                label="Similar training names"
                value={similarDomains(c.domain).join(', ') || '—'}
              />
              <Pair
                label="Registration date"
                value={c.observation?.created || s?.created}
              />
              <Pair
                label="Age at capture"
                value={c.age === null ? null : c.age + ' days'}
              />
              <Pair label="TLS issuer" value={c.observation?.tls || s?.tls} />
              {[
                'expiry',
                'contact',
                'legal',
                'ns',
                'mx',
                'cdn',
                'valid',
                'redirects',
                'status',
                'title',
                'captureTime',
                'forms',
                'elements',
                'hash',
                'ledger',
              ].map((key) => (
                <Pair
                  key={key}
                  label={metadata[key]}
                  value={c.observation?.[key] || 'Unknown'}
                />
              ))}
              <Pair label="Training register" value={s?.status || 'Unknown'} />
            </div>
            <p>
              {s
                ? 'Synthetic register · ' +
                  s.time +
                  ' · ' +
                  (s.why || 'No further details available.')
                : 'No matching training data.'}{' '}
              {c.reputation.source} · {c.reputation.status}.{' '}
              {c.reputation.reason} Shared hosting alone is insufficient to
              attribute ownership.
            </p>
          </>
        )}
        {tab === 'Activity' && (
          <>
            <ol className="timeline">
              {c.trace.map(([name, detail]) => (
                <li key={name}>
                  <b>{name}</b>
                  {detail}
                </li>
              ))}
              {events.map((evt, i) => (
                <li key={i}>
                  <b>{evt.at}</b>
                  {evt.text}
                </li>
              ))}
            </ol>
            <p>
              Classification uses an illustrative local Naive Bayes model.
              Matched terms · {c.model.matched.join(', ') || 'None'}. The model
              score is uncalibrated.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
function Review({ c, review, submit, T }) {
  const [status, setStatus] = useState(review?.status || 'Confirmed'),
    [category, setCategory] = useState(review?.category || c.model.name);
  const [paymentStatus, decide] = useState(review?.paymentStatus || 'Pending');
  const [flags, setFlags] = useState(review?.flags || []),
    [name, setName] = useState(review?.reviewer || 'Demo officer'),
    [notes, setNotes] = useState(review?.notes || '');
  const all = [...c.risk.hits, ...c.payment.hits];
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        submit({
          status,
          category,
          flags,
          paymentStatus,
          policyVersion: c.policyVersion,
          reviewer: name.trim(),
          notes: notes.trim(),
          time: now(),
        });
      }}
    >
      <div className="hint">
        {c.id} · {c.model.name} · model score {show(c.model.confidence)}
        {c.model.confidence !== null ? '%' : ''}
        <br />
        The officer owns the final decision. Use Site history to retain training
        decisions.
      </div>
      <label>
        Classification
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {[...categories, ...c.extraCategories].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Decision
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {['Confirmed', 'Further examination', 'Rejected'].map((t) => (
            <option value={t} key={t}>
              {T(t)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Payment verification
        <select value={paymentStatus} onChange={(e) => decide(e.target.value)}>
          {['Pending', 'Confirmed', 'Rejected'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {all.length > 0 && (
        <fieldset>
          <legend>Confirm observed flags individually</legend>
          {all.map((rule) => (
            <label key={rule.id} className="check">
              <input
                type="checkbox"
                checked={flags.includes(rule.name)}
                onChange={(e) =>
                  setFlags(
                    e.target.checked
                      ? [...flags, rule.name]
                      : flags.filter((t) => t !== rule.name),
                  )
                }
              />
              {rule.name}
            </label>
          ))}
        </fieldset>
      )}
      <label>
        {T('Reviewer')}
        <input
          value={name}
          maxLength="60"
          required
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        {T('Remarks')}
        <textarea
          rows="3"
          maxLength="600"
          value={notes}
          placeholder="What does the evidence support?"
          required
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      <button
        className="btn main"
        disabled={
          !notes.trim() ||
          !name.trim() ||
          (status === 'Confirmed' && all.length > 0 && !flags.length)
        }
      >
        <Check />
        {T('Save decision')}
      </button>
    </form>
  );
}
function Evidence({ c, asset, log, T }) {
  const [lang, L] = useState('eng'),
    [result, set] = useState(null),
    [progress, P] = useState(null),
    [msg, M] = useState(''),
    [custom, F] = useState(null);
  const input = useRef();
  const scan = async () => {
    P(0);
    M('');
    set(null);
    try {
      const r = await readImage(custom || asset.blob, lang, P);
      set(r);
      log('Image read · SHA-256 ' + r.hash);
    } catch {
      M('Unable to read this image. Try a smaller, clear PNG or JPEG.');
    } finally {
      P(null);
    }
  };
  return (
    <div className="stack">
      {asset ? (
        <>
          <img
            alt="Simulated website capture"
            className="shot"
            src={asset.src}
          />
          <div className="pairs">
            <Pair label="Capture result" value="HTTP 200 · simulated" />
            <Pair label="Capture timestamp" value={c.site.time} />
            <Pair label="Reported URL" value={c.url} />
            <Pair label="Final URL" value={c.observation?.final || c.final} />
          </div>
          <div className="hash">
            <b>SHA-256</b>
            <code>{asset.hash}</code>
          </div>
          <div className="flex">
            <button
              className="btn"
              onClick={async () => {
                const ok = asset.hash === (await sha(asset.blob));
                M(
                  ok
                    ? 'Current PNG matches the session digest.'
                    : 'Digest mismatch.',
                );
                log(ok ? 'Verified session PNG' : 'Digest mismatch');
              }}
            >
              <ShieldCheck />
              {T('Verify integrity')}
            </button>
            <button
              className="btn"
              onClick={() => save(asset.blob, asset.name)}
            >
              <Download />
              PNG
            </button>
            <button
              className="btn"
              onClick={() =>
                save(
                  new Blob([
                    JSON.stringify(
                      {
                        id: c.id,
                        source: c.url,
                        final: c.final,
                        hash: asset.hash,
                        capture: c.site.time,
                        synthetic: true,
                      },
                      null,
                      2,
                    ),
                  ]),
                  'manifest.json',
                )
              }
            >
              Manifest
            </button>
          </div>
        </>
      ) : (
        <p className="hint">
          {c.site?.denied
            ? 'Capture stopped at CAPTCHA. No retry or bypass.'
            : 'No website snapshot on file.'}{' '}
          You can still test OCR on a synthetic image.
        </p>
      )}
      <div className="between">
        <h3>Local OCR & QR</h3>
        <small>Tesseract.js · jsQR</small>
      </div>
      <div className="flex">
        <select
          aria-label="Recognition language"
          value={lang}
          onChange={(e) => L(e.target.value)}
        >
          {['eng', 'tam', 'hin', 'tel', 'mal'].map((v, i) => (
            <option value={v} key={v}>
              {Object.values(languages)[i]}
              {i ? ' + EN' : ''}
            </option>
          ))}
        </select>
        <input
          ref={input}
          hidden
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) => {
            const f = e.target.files[0];
            if (!f) return;
            if (f.size > 8 * 1024 * 1024) {
              M('Maximum image size is 8 MiB.');
              return;
            }
            F(f);
            set(null);
            M('');
          }}
        />
        <button
          disabled={progress !== null}
          className="btn"
          onClick={() => input.current.click()}
        >
          Choose image
        </button>
        <button
          disabled={(!custom && !asset) || progress !== null}
          className="btn main"
          onClick={scan}
        >
          <ScanText />
          {progress === null ? T('Read image') : progress + '%'}
        </button>
      </div>
      <small>
        {custom?.name || asset?.name || 'Choose PNG or JPEG'} · Demo images
        only. QR content stays inert.
      </small>
      {msg && (
        <div className="hint" role="status">
          {msg}
        </div>
      )}
      {result && (
        <div className="hint">
          {result.pa && (
            <p>
              <b>QR payment ID · {result.pa}</b>
              <br />
              {result.matches
                ? 'Exact match in OCR text.'
                : 'No exact OCR match. Inspect the original image.'}{' '}
              Beneficiary unverified.
            </p>
          )}
          <b>OCR confidence · {result.confidence}%</b>
          <pre>{result.text || 'No text recognized'}</pre>
          <b>Decoded QR</b>
          <pre>{result.qr || 'No code detected'}</pre>
          <small>Image SHA-256 · {result.hash}</small>
        </div>
      )}
    </div>
  );
}
function Settings({ settings, apply, T }) {
  const [resetKey, Reset] = useState(0);
  const [w, W] = useState(settings.weights),
    [limit, L] = useState(settings.threshold);
  return (
    <div className="stack">
      <p>
        Set weights from 1 to 50. Scores use only assessed criteria. Changes
        apply to all open cases and clear previous review decisions.
      </p>
      <label>
        High risk threshold · {limit}%
        <input
          type="range"
          min="50"
          max="90"
          value={limit}
          onChange={(e) => L(+e.target.value)}
        />
      </label>
      {definitions.map(([key, label], i) => (
        <React.Fragment key={key}>
          {[0, 6, 12, 28].includes(i) && (
            <h3>{[0, 12].includes(i) ? 'Payment' : 'Website'}</h3>
          )}
          <label className="between">
            {label}
            <input
              type="number"
              value={w[key]}
              min="1"
              max="50"
              onChange={(e) => W({ ...w, [key]: +e.target.value })}
            />
          </label>
        </React.Fragment>
      ))}
      <div className="flex">
        <button
          className="btn"
          onClick={() => {
            W(weights);
            L(70);
            Reset((v) => v + 1);
          }}
        >
          {T('Reset')}
        </button>
      </div>
      <Policy
        key={resetKey}
        settings={resetKey ? {} : settings}
        {...{ apply, w, limit }}
      />
    </div>
  );
}
function Breakdown({ c }) {
  return (
    <div className="stack">
      <p>
        Each score divides triggered weight by total assessed weight.
        Unavailable evidence is excluded. Higher scores raise review priority.
      </p>
      {[
        ['Website', c.risk],
        ['Payment', c.payment],
      ].map(([name, r]) => (
        <div key={name}>
          <h3>
            {name} ·{' '}
            {r.value !== null && r.max
              ? r.points + ' / ' + r.max + ' → ' + r.value + '%'
              : 'Unavailable'}
          </h3>
          <p>
            {r.rules.length - r.available} unavailable · {r.hits.length} of{' '}
            {r.available} checks flagged · unweighted{' '}
            {r.percent === null ? '—' : r.percent + '%'}
          </p>
          {r.rules.map((rule) => (
            <div key={rule.id} className="line">
              <div>
                <b>{rule.name}</b>
                <small>
                  {rule.hit == null ? 'Insufficient evidence' : rule.reason}
                </small>
              </div>
              {pill(
                rule.hit === null
                  ? 'Unknown'
                  : rule.hit
                    ? '+' + rule.weight
                    : '0 / ' + rule.weight,
                rule.hit ? 'High' : '',
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
function Brief({ c, idx, review, changed }) {
  const [query, edit] = useState(''),
    [question, ask] = useState(questions[0]);
  const [answer, detail, source] = caseAnswer(
    question,
    c,
    idx,
    review,
    changed,
  );
  return (
    <div className="stack">
      <h3>
        {c.id} · {c.domain || 'No website'}
      </h3>
      <div className="hint stack" aria-live="polite">
        <b>{question}</b>
        <p>{answer}</p>
        <p>{detail}</p>
        <small>Source · {source}</small>
      </div>
      <div className="flex">
        {questions.map((q) => (
          <button
            key={q}
            className="btn"
            onClick={() => {
              ask(q);
              edit('');
            }}
          >
            {q}
          </button>
        ))}
      </div>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          ask(query);
          edit('');
        }}
      >
        <label>
          Ask about this case
          <input
            autoComplete="off"
            placeholder="Which records are linked?"
            value={query}
            maxLength="200"
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        <button disabled={!query.trim()} className="btn main">
          Find answer <ArrowRight />
        </button>
      </form>
      <small>
        Local keyword search over this case and its links. Questions stay in
        this dialog. Answers use recorded fields.
      </small>
    </div>
  );
}
function App() {
  const [saved] = useState(restore);
  const revision = useRef(saved?.revision);
  const unchanged = useRef(saved);
  const [enabled, toggle] = useState(!!saved),
    [archiveError, reportError] = useState(''),
    [history, remember] = useState(saved?.history || []);
  const [shown, more] = useState(80);
  const record = (id, kind, data, before) =>
    remember((old) => [
      ...old,
      {
        id,
        kind,
        data,
        before,
        scope: id === '*' ? undefined : cases.find((v) => v.id === id)?.scope,
        at: now(),
      },
    ]);

  const [prefs, setPrefs] = useState(startPrefs),
    [os, S] = useState(matchMedia('(prefers-color-scheme: dark)').matches);
  const [page, Page] = useState(() =>
      window.location.hash === '#social-media'
        ? 'Social media'
        : 'Investigation',
    ),
    [id, Id] = useState(saved?.id || SEED[0].id),
    [cases, Cases] = useState(saved?.cases || SEED),
    [rules, Rules] = useState(saved?.rules || { weights, threshold: 70 });
  useEffect(() => {
    const path = window.location.pathname + window.location.search;
    if (page === 'Social media')
      window.history.replaceState(null, '', path + '#social-media');
    else if (window.location.hash === '#social-media')
      window.history.replaceState(null, '', path);
  }, [page]);
  const drafts = useRef(new WeakMap());
  const [reviews, Reviews] = useState(saved?.reviews || {}),
    [events, Events] = useState(saved?.events || {}),
    [monitor, Mon] = useState(saved?.monitor || {}),
    [panel, Panel] = useState(
      window.location.hash === '#database' ? 'Database check' : '',
    ),
    [tab, Tab] = useState('Complaint'),
    [point, Point] = useState(null),
    [query, Q] = useState('');
  const [run, Run] = useState(false),
    [entry, Entry] = useState([]),
    generation = useRef(0),
    [timed, Timed] = useState(saved?.timed || false),
    [asset, A] = useState(null),
    [error, Err] = useState(''),
    [nav, N] = useState(false),
    [magnified, Mag] = useState('');
  const [tour, Tour] = useState(-1),
    [busy, Busy] = useState(false);
  const T = translate(prefs.lang),
    dark = prefs.theme === 'Dark' || (prefs.theme === 'System' && os);
  const update = (patch) => setPrefs({ ...prefs, ...patch });
  const changeLang = (lang) => {
    update({ lang });
    Mag('');
  };
  const { feed, refresh, current } = useWarningList();
  useEffect(() => {
    if (!enabled && !revision.current) return;
    const state = {
      enabled,
      id,
      cases,
      rules,
      history,
      monitor,
      reviews,
      events,
      timed,
    };
    if (Object.keys(state).every((k) => unchanged.current?.[k] === state[k]))
      return;
    try {
      revision.current = saveWorkspace({
        revision: revision.current,
        ...state,
      });
      unchanged.current = state;
      reportError('');
    } catch {
      reportError(
        'Workspace not saved. Check browser storage or reload if another tab saved changes.',
      );
    }
  }, [enabled, id, cases, rules, history, monitor, reviews, events, timed]);
  const applyPolicy = (r) => {
    const updated = { ...r, version: (rules.version || 1) + 1 };
    record('*', 'Policy', updated, rules);
    Rules(updated);
    Reviews({});
    log('Scoring policy changed · prior reviews cleared');
    close();
  };
  const idx = useMemo(() => buildIndex(cases), [cases]);
  const all = useMemo(
    () =>
      cases.map((k) =>
        analyze(k, idx, rules.weights, rules.threshold, feed, rules),
      ),
    [cases, rules, idx, feed],
  );
  const c = all.find((item) => item.id === id) || all[0],
    review = reviews[c.id];
  const evidence = asset?.id === c.id ? asset : null;
  const log = (text, key = c.id) =>
    Events((prev) => ({
      ...prev,
      [key]: [...(prev[key] || []), { at: now(), text }],
    }));
  const open = (p) => {
    document.getElementById('printable')?.replaceChildren();
    Err('');
    if (p !== 'Database check' && window.location.hash === '#database')
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      );
    Panel(p);
    N(false);
    Mag('');
  };
  const close = () => open('');
  const go = (next, sub = 'Complaint') => {
    Id(next);
    Page('Investigation');
    Tab(sub);
    close();
    window.scrollTo(0, 0);
  };
  const visit = (name) => {
    Q('');
    Page(name);
    N(false);
    close();
    window.scrollTo(0, 0);
  };
  const report = useMemo(
    () => (panel === 'Export' ? records(all, reviews, monitor) : []),
    [panel, all, reviews, monitor],
  );
  const canDraft = (v) =>
    !monitor[v.id] && eligibleForDraft(v, reviews[v.id], !!v.site?.page);
  const draftEnabled =
    !monitor[c.id] && eligibleForDraft(c, review, evidence?.hash);
  const demoSteps = [
    [
      'Start with the complaint',
      'The report contains a defanged URL, a UPI address and a social handle. Read the original and inspect the extracted values.',
    ],
    [
      'Explain the relationship',
      'The payment ID connects two different domains. Click the orange node to inspect the source. A common host alone is weak evidence.',
    ],
    [
      'Show the math',
      'The website score and the payment score use different weights. Open the breakdown to show the exact reasons.',
    ],
    [
      'Verify the image',
      'Verify the PNG digest, then choose Read image. Compare the QR payload and OCR result with the visible payment ID.',
    ],
    [
      'Make a decision',
      'Select Review case, check an observed flag and record your reasoning. Confirm to unlock the draft. No enforcement happens here.',
    ],
    [
      'Show what changed',
      'Replay a monitoring check to compare payment IDs. The case goes back to review and its previous draft is locked.',
    ],
  ];
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)'),
      f = (e) => S(e.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  useEffect(() => {
    document.documentElement.lang = prefs.lang;
    document.documentElement.dataset.mode = dark ? 'dark' : 'light';
    document.documentElement.style.fontSize = prefs.scale + '%';
    for (const key of ['contrast', 'focus', 'motion', 'spacing', 'lens'])
      document.documentElement.dataset[key] = String(prefs[key]);
    try {
      localStorage.setItem('spectra-jury-v1', JSON.stringify(prefs));
    } catch {}
  }, [prefs, dark]);
  useEffect(() => {
    if (!prefs.lens) return;
    const listen = (e) => {
      if (!(e.target instanceof Element) || e.target.closest('.lens')) return;
      const n = e.target.closest(
        'p,button,h1,h2,h3,label,span,b,td,small,li,code,a',
      );
      if (n?.textContent.trim()) Mag(n.textContent.trim().slice(0, 350));
    };
    const selection = () => {
      if (window.getSelection()?.toString().trim())
        Mag(window.getSelection().toString().trim().slice(0, 350));
    };
    document.addEventListener('pointerover', listen);
    document.addEventListener('focusin', listen);
    document.addEventListener('selectionchange', selection);
    return () => {
      document.removeEventListener('pointerover', listen);
      document.removeEventListener('focusin', listen);
      document.removeEventListener('selectionchange', selection);
    };
  }, [prefs.lens]);
  useEffect(() => {
    let active = true;
    A(null);
    if (c.site?.page)
      capture(c)
        .then((a) => {
          if (active) A({ ...a, id: c.id });
        })
        .catch(() => Err('Capture unavailable. Use HTTPS or localhost.'));
    return () => {
      active = false;
    };
  }, [c.id, c.site]);
  const replay = async () => {
    const token = ++generation.current;
    Run(true);
    Entry([]);
    open('Local analysis');
    try {
      const snapshot = await current();
      if (token !== generation.current) return;
      const detail = await investigate(
        c,
        idx,
        { ...rules, feed: snapshot },
        evidence,
        { digest: sha, read: (blob) => readImage(blob, 'eng', () => {}) },
        (item) => {
          if (token === generation.current) Entry((prev) => [...prev, item]);
        },
      );
      if (token === generation.current) log(detail);
    } catch {
      if (token === generation.current) {
        Entry((prev) => [
          ...prev,
          [
            'Officer review',
            'Image check could not finish. Inspect the source manually.',
          ],
        ]);
        log('Local analysis stopped at the image check.');
      }
    } finally {
      if (token === generation.current) Run(false);
    }
  };
  const saveObservation = (o) => {
    const observation = nextObservation(c.observation, o, now());
    record(c.id, 'Observation', observation);
    const updated = cases.map((r) =>
      r.id === c.id ? { ...r, observation } : r,
    );
    const newIndex = buildIndex(updated);
    const affected = new Set([
      c.id,
      ...c.linked,
      ...analyze(
        updated.find((r) => r.id === c.id),
        newIndex,
      ).linked,
    ]);
    Cases(updated);
    Reviews((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([key]) => !affected.has(key)),
      ),
    );
    log('Site evidence updated · previous approval cleared');
    go(c.id, 'Payment');
  };
  const watch = (key) => {
    const rec = all.find((k) => k.id === key);
    if (!rec.site?.changed || monitor[key]) return;
    if (key === c.id && ['Review case', 'Draft notice'].includes(panel))
      close();
    record(key, 'Payment change', {
      from: rec.site.upi,
      to: rec.site.changed,
      priorDecision: reviews[key],
      baseline: rec.site.time,
    });
    Mon((old) => ({ ...old, [key]: now() }));
    Reviews((old) => {
      const copy = { ...old };
      delete copy[key];
      return copy;
    });
    log(
      'Simulated payment change · ' +
        rec.site.upi +
        ' → ' +
        rec.site.changed +
        ' · prior decision cleared. Baseline preserved.',
      key,
    );
  };
  useEffect(() => {
    if (!timed) return;
    const timer = setInterval(() => {
      for (const item of all)
        if (item.site?.changed && !monitor[item.id]) watch(item.id);
    }, 30000);
    return () => clearInterval(timer);
  }, [timed, all, monitor, c.id, panel]);
  const load = async (file) => {
    if (!file) return;
    Busy(true);
    Err('');
    try {
      const input = await importCases(file, cases);
      const fileHash = await sha(file);
      const rows = siteRows(
        input.map((c) => ({
          ...c,
          fileName: file.name,
          fileHash,
          importedAt: now(),
        })),
      );
      if (
        new Set([...rows, ...cases].map((r) => r.id)).size !==
        rows.length + cases.length
      )
        throw Error('Duplicate site assessment ID.');
      if (
        input.length + new Set(cases.map((r) => r.parent || r.id)).size >
          2006 ||
        rows.length + cases.length > 5006
      )
        throw Error('The demo supports 2,000 imported complaints per session.');
      record('*', 'Import', {
        file: file.name,
        fileHash,
        complaints: input.length,
        sites: rows.length,
      });
      Cases([...rows, ...cases]);
      Reviews({});
      go(rows[0].id, 'Indicators');
      log(
        'Extracted indicators from ' + rows.length + ' local input rows',
        rows[0].id,
      );
    } catch (e) {
      record('*', 'Rejected import', { file: file.name, reason: e.message });
      Err(e.message || 'Import failed. Check your file.');
    } finally {
      Busy(false);
    }
  };
  const startGuide = (n) => {
    Tour(n);
    go(SEED[0].id, n === 0 ? 'Complaint' : 'Indicators');
    if (n === 2) open('Risk breakdown');
    if (n === 3) open('Open evidence');
    if (n === 5) visit('Monitoring');
  };
  const reset = () => {
    generation.current++;
    Run(false);
    Timed(false);
    Q('');
    Cases(SEED);
    remember([]);
    toggle(false);
    Mon({});
    Events({});
    Reviews({});
    Rules({ weights, threshold: 70 });
    Tour(-1);
    go(SEED[0].id);
  };
  const badge = review?.status || 'Pending review';
  const prefButtons = {
    spacing: 'Reading spacing',
    contrast: 'High contrast',
    motion: 'Reduce motion',
    focus: 'Focus outlines',
    lens: 'Reading magnifier',
  };
  const langControl = (
    <label className="lang">
      <Globe2 />
      <select
        aria-label={T('Language')}
        value={prefs.lang}
        onChange={(e) => changeLang(e.target.value)}
      >
        {Object.entries(languages).map(([k, v]) => (
          <option key={k} value={k} lang={k}>
            {v}
          </option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
  const relevant = all.filter((v) =>
    (v.id + ' ' + v.text + ' ' + v.domain + ' ' + v.suspect)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const lens = prefs.lens ? (
    <div className="lens">
      <button
        className="icon"
        aria-label={T('Close')}
        onClick={() => update({ lens: false })}
      >
        <X />
      </button>
      <div style={{ fontSize: prefs.zoom + '%' }}>
        {magnified || T('Reading magnifier')}
      </div>
    </div>
  ) : null;
  return (
    <>
      <a href="#content" className="skip">
        Skip to case
      </a>
      {nav && (
        <button
          className="veil"
          aria-label="Close menu"
          onClick={() => N(false)}
        />
      )}
      <aside className={nav ? 'show' : ''}>
        <div className="brand">
          <img src="/mark.svg" alt="" />
          <b>
            SPECTRA<span> AI</span>
          </b>
        </div>
        <div className="navlabel">{T('Workspace')}</div>
        <nav>
          {Object.entries(iconByPage).map(([name, Icon]) =>
            name === 'Transactions' ? (
              <a href="/ledger/" target="_blank" rel="noopener" key={name}>
                <Icon />
                {T(name)}
                <ArrowUpRight className="push" />
              </a>
            ) : (
              <button
                key={name}
                className={page === name ? 'active' : ''}
                onClick={() => visit(name)}
              >
                <Icon />
                {T(name)}
                {name === 'Complaint inbox' && (
                  <small aria-hidden="true" className="push">
                    {all.length}
                  </small>
                )}
                {name === 'Monitoring' && Object.keys(monitor).length > 0 && (
                  <i className="alertdot push" />
                )}
              </button>
            ),
          )}
        </nav>
        <div className="navlabel">{T('Tools')}</div>
        <nav>
          <button onClick={() => open('Ask SPECTRA')}>
            <MessageSquareText />
            {T('Ask SPECTRA')}
          </button>
          <button onClick={() => open('Import complaints')}>
            <Upload />
            {T('Import complaints')}
          </button>
          <button onClick={() => open('Risk settings')}>
            <SlidersHorizontal />
            {T('Risk settings')}
          </button>
          <button onClick={() => open('Accessibility')}>
            <Accessibility />
            {T('Accessibility')}
          </button>
        </nav>
        <div className="sidefoot">
          <nav>
            <button onClick={() => startGuide(0)}>
              <BookOpen />
              {T('Demo guide')}
            </button>
            <button onClick={() => open('Reset demo')}>
              <RefreshCw />
              {T('Reset demo')}
            </button>
          </nav>
          <div className="profile">
            <div className="avatar">DO</div>
            <div>
              <b>Demo officer</b>
              <small>{T('Investigator')}</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="flex">
            <button
              className="icon mobile"
              onClick={() => N(!nav)}
              aria-label="Menu"
            >
              <Menu />
            </button>
            <span className="crumb">{T('Investigations')}</span>
            <ChevronRight className="crumb" />
            <button
              className="switch"
              onClick={() => {
                Q('');
                open('Complaint inbox');
              }}
            >
              {page === 'Investigation' ? c.id : T(page)}
              <ChevronDown />
            </button>
          </div>
          <div className="flex top-actions">
            <span className="demo">
              <i />
              {T('Synthetic demo')}
            </span>
            {langControl}
            <button
              className="icon"
              title={T('Theme')}
              aria-label={T('Theme')}
              onClick={() => update({ theme: dark ? 'Light' : 'Dark' })}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="icon"
              aria-label={T('Accessibility')}
              onClick={() => open('Accessibility')}
            >
              <Accessibility />
            </button>
          </div>
        </header>
        <main id="content" tabIndex="-1">
          {tour >= 0 && (
            <div className="tour">
              <div>
                <b>
                  {tour + 1} / 6 · {demoSteps[tour][0]}
                </b>
                <p>{demoSteps[tour][1]}</p>
              </div>
              <div className="flex">
                <button
                  className="icon"
                  disabled={!tour}
                  aria-label="Previous step"
                  onClick={() => startGuide(tour - 1)}
                >
                  <ArrowLeft />
                </button>
                <button
                  className="btn main"
                  onClick={() => (tour === 5 ? Tour(-1) : startGuide(tour + 1))}
                >
                  {tour === 5 ? 'Finish' : 'Next'}
                  <ArrowRight />
                </button>
                <button
                  className="icon"
                  aria-label="End tour"
                  onClick={() => Tour(-1)}
                >
                  <X />
                </button>
              </div>
            </div>
          )}
          {page === 'Social media' ? (
            <SocialMedia
              attach={(value) =>
                saveObservation({ ...c.observation, ...value })
              }
              key={c.id}
              {...{ c, all, idx, go, log, T, feed, refresh }}
              selectCase={Id}
            />
          ) : page === 'Investigation' ? (
            <>
              <div className="hero">
                <div>
                  <div className="heading">
                    <h1>{c.domain || c.id}</h1>
                    {pill(T(badge), review?.status || 'pending')}
                  </div>
                  <div className="meta">
                    <span>
                      <FileSearch />
                      {c.model.name}
                    </span>
                    <i />
                    <span>
                      <Link2 />
                      {c.linked.length} {T('Linked complaints').toLowerCase()}
                    </span>
                    <i />
                    <span>
                      <Clock3 />
                      {c.date}
                    </span>
                  </div>
                </div>
                <div className="flex actions">
                  <button className="btn" onClick={() => open('Site history')}>
                    Site history
                  </button>
                  {draftEnabled ? (
                    <button
                      className="btn"
                      onClick={() => open('Draft notice')}
                    >
                      <FileCheck2 />
                      {T('Draft notice')}
                    </button>
                  ) : (
                    <button
                      className="btn"
                      disabled={run || !!(c.site?.page && !evidence)}
                      onClick={replay}
                    >
                      <Play />
                      {T('Run analysis')}
                    </button>
                  )}
                  <button
                    className="btn main"
                    onClick={() => open('Review case')}
                  >
                    <ShieldCheck />
                    {T('Review case')}
                  </button>
                </div>
              </div>
              {archiveError && (
                <p role="alert" className="error">
                  {archiveError}
                </p>
              )}
              {c.parent && (
                <div className="hint">
                  Complaint {c.parent} · {c.scope || 'No website'} ·{' '}
                  {c.websiteType} · {c.observation?.state || 'New'}{' '}
                  {c.multi && (
                    <label>
                      {' '}
                      Website assessment
                      <select
                        aria-label="Website assessment"
                        value={c.id}
                        onChange={(e) => go(e.target.value)}
                      >
                        {all
                          .filter((v) => v.parent === c.parent)
                          .map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.scope}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                </div>
              )}
              {c.unassignedVoucher && (
                <div className="hint">
                  Gift card request in the complaint. Verify which website
                  requested it before assigning the finding.
                </div>
              )}
              {c.localSources.length > 0 && (
                <div className="hint">
                  Local list match · {c.localSources.join(', ')}
                </div>
              )}
              {Object.keys(c.observation?.changes || {}).length > 0 && (
                <div className="hint">
                  Changed since previous observation ·{' '}
                  {Object.keys(c.observation.changes).join(', ')} · Check Site
                  history
                </div>
              )}
              {c.observation && (
                <div className="hint">
                  Evidence · {c.observation.reference} · {c.observation.at} ·
                  Check the latest source before confirming.
                </div>
              )}
              {monitor[id] && (
                <div className="hint">
                  Monitoring detected a new payment ID · {c.site.changed}. This
                  view retains the original capture. Verify new evidence before
                  a fresh decision.
                </div>
              )}
              {review && (
                <div className="hint">
                  {review.reviewer} · {T(review.status)} · {review.category} ·{' '}
                  {review.notes}
                </div>
              )}
              <WarningStrip
                result={c.reputation}
                training={c.site?.why}
                feed={feed}
                showCheck={() => open('Database check')}
                refresh={refresh}
                T={T}
              />
              <div className="grid">
                <NetworkView
                  key={c.id}
                  item={c}
                  all={all}
                  T={T}
                  inspect={(p) => {
                    Point(p);
                    open('Indicator details');
                  }}
                />
                <Risk c={c} T={T} open={open} />
              </div>
              <CaseTabs
                {...{ c, all, T, go, tab, open, review }}
                select={Tab}
                events={events[c.id] || []}
              />
            </>
          ) : (
            <>
              <div className="hero">
                <div>
                  <h1>{T(page)}</h1>
                  <p>
                    {
                      {
                        'Complaint inbox':
                          'Review the daily intake and open any complaint to investigate.',
                        'Evidence vault':
                          'Inspect simulated website captures, hashes and access outcomes.',
                        Notices:
                          'Confirm a supported observation and reviewer remarks before preparing a draft. Officer details remain in this tab.',
                        Monitoring:
                          'Replay a second snapshot and send changed cases back for review.',
                      }[page]
                    }
                  </p>
                </div>
                {page === 'Complaint inbox' && (
                  <div className="flex">
                    <button className="btn" onClick={() => open('Export')}>
                      <Download />
                      {T('Export')}
                    </button>
                    <button
                      className="btn main"
                      onClick={() => open('Import complaints')}
                    >
                      <Plus />
                      {T('Import complaints')}
                    </button>
                  </div>
                )}
              </div>
              {page === 'Monitoring' && (
                <div className="tour">
                  <div>
                    <b>Scheduled simulation</b>
                    <p>
                      Compare the two supplied snapshots every 30 seconds while
                      this tab stays open. Each change is recorded once.
                    </p>
                  </div>
                  <button className="btn" onClick={() => Timed(!timed)}>
                    <Clock3 />
                    {timed ? 'Pause checks' : 'Start checks'}
                  </button>
                </div>
              )}
              <div className="panel list">
                <div className="panelHead">
                  <h2>
                    {relevant.length} {T('Investigations').toLowerCase()}
                  </h2>
                  <label className="search">
                    <Search />
                    <input
                      aria-label={T('Search')}
                      value={query}
                      onChange={(e) => Q(e.target.value)}
                      placeholder={T('Search')}
                    />
                  </label>
                </div>
                {relevant.slice(0, shown).map((v) => (
                  <div className="listrow" key={v.id}>
                    <div>
                      <button className="textlink" onClick={() => go(v.id)}>
                        {v.domain || v.id}
                      </button>
                      <small>
                        {v.id} · {v.date}
                      </small>
                    </div>
                    {page === 'Complaint inbox' ? (
                      <>
                        <div>
                          {v.model.name}
                          {!!v.reputation.matches.length && (
                            <small className="wl-flag">
                              CERT Polska · {T('Listed')}
                            </small>
                          )}
                          <small>
                            {T(reviews[v.id]?.status || 'Pending review')}
                          </small>
                        </div>
                        {pill(v.level + ' · ' + show(v.risk.value), v.level)}
                        <button className="btn" onClick={() => go(v.id)}>
                          Open <ChevronRight />
                        </button>
                      </>
                    ) : page === 'Notices' ? (
                      <>
                        <div>
                          {T(reviews[v.id]?.status || 'Pending review')}
                          <small>
                            {monitor[v.id]
                              ? 'Changed evidence · new capture required'
                              : !v.site?.page
                                ? 'No capture available'
                                : canDraft(v)
                                  ? drafts.current.has(reviews[v.id])
                                    ? 'Saved in this session'
                                    : 'Ready for officer details'
                                  : 'Review and verify supporting flags'}
                          </small>
                        </div>
                        {canDraft(v) ? (
                          <button
                            className="btn main"
                            onClick={() => {
                              Id(v.id);
                              open('Draft notice');
                            }}
                          >
                            <FileCheck2 />
                            {T('Draft notice')}
                          </button>
                        ) : (
                          <button
                            className="btn"
                            onClick={() => {
                              if (!v.site?.page || monitor[v.id]) go(v.id);
                              else {
                                Id(v.id);
                                open('Review case');
                              }
                            }}
                          >
                            {!v.site?.page || monitor[v.id]
                              ? 'View case'
                              : T('Review case')}
                            <ChevronRight />
                          </button>
                        )}
                      </>
                    ) : page === 'Evidence vault' ? (
                      <>
                        <div>
                          {v.site?.page
                            ? 'PNG · simulated'
                            : v.site?.denied || 'No snapshot'}
                          <small>{v.site?.time || 'No external access'}</small>
                        </div>
                        <button
                          className="btn"
                          onClick={() => {
                            Id(v.id);
                            open('Open evidence');
                          }}
                        >
                          <Eye />
                          {T('Open evidence')}
                        </button>
                      </>
                    ) : (
                      <>
                        <div>
                          {monitor[v.id]
                            ? v.site.upi + ' → ' + v.site.changed
                            : v.site?.upi || '—'}
                          <small>
                            {monitor[v.id]
                              ? 'Changed · ' + monitor[v.id]
                              : v.site?.changed
                                ? 'Baseline · UPI'
                                : 'No second snapshot'}
                          </small>
                        </div>
                        {v.site?.changed ? (
                          <button
                            className="btn"
                            disabled={!!monitor[v.id]}
                            onClick={() => watch(v.id)}
                          >
                            <Activity />
                            {monitor[v.id] ? 'Change recorded' : 'Replay check'}
                          </button>
                        ) : (
                          <button
                            className="btn"
                            onClick={() => go(v.id, 'Infrastructure')}
                          >
                            Details
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ))}
                {relevant.length > shown && (
                  <p>
                    <button className="btn" onClick={() => more(shown + 80)}>
                      Show more assessments
                    </button>
                  </p>
                )}
                {!relevant.length && <p>No matching complaints</p>}
              </div>
            </>
          )}
          <footer>
            <span>
              <LockKeyhole /> {enabled ? 'Local archive' : 'Session only'} ·
              Synthetic records
            </span>
            <button
              className="textlink"
              onClick={() => open('About this build')}
            >
              How it works <Info />
            </button>
          </footer>
        </main>
      </div>
      {panel && (
        <Dialog key={panel} title={T(panel)} close={close} T={T}>
          {panel === 'Site history' && (
            <History
              {...{ c, history, enabled, toggle, rules }}
              error={archiveError}
              save={saveObservation}
              rollback={applyPolicy}
            />
          )}
          {panel === 'Database check' && (
            <DatabaseCheck
              {...{ feed, refresh, T }}
              domains={c.fields.domains}
            />
          )}
          {panel === 'Ask SPECTRA' && (
            <Brief c={c} idx={idx} review={review} changed={monitor[c.id]} />
          )}
          {panel === 'Complaint inbox' && (
            <div className="stack">
              <input
                placeholder={T('Search')}
                aria-label={T('Search')}
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              {relevant.slice(0, 50).map((v) => (
                <button
                  className="linkitem"
                  key={v.id}
                  onClick={() => {
                    Q('');
                    go(v.id);
                  }}
                >
                  <FileText />
                  <span>
                    {v.domain || v.id}
                    <small>
                      {v.id} · {v.model.name}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              <button className="btn" onClick={() => visit('Complaint inbox')}>
                All complaints
              </button>
            </div>
          )}
          {panel === 'Indicator details' && point && (
            <div className="stack">
              <h3>{point.label}</h3>
              <p>{point.info}</p>
              <div className="hint">{point.src}</div>
              <p>Inspect the source before assigning ownership.</p>
              {[...(idx.map.get(point.label) || [])].slice(0, 15).map((k) => (
                <button key={k} className="linkitem" onClick={() => go(k)}>
                  {k}
                  <ChevronRight />
                </button>
              ))}
              {point.kind === 'social' && (
                <button
                  className="btn main"
                  onClick={() => visit('Social media')}
                >
                  <UserRoundSearch />
                  {T('Profile comparison')}
                </button>
              )}
              {point.kind === 'payment' && (
                <button
                  className="btn main"
                  onClick={() => open('Open evidence')}
                >
                  {T('Open evidence')}
                </button>
              )}
            </div>
          )}
          {panel === 'Risk breakdown' && (
            <>
              <Breakdown c={c} />
              <button className="btn" onClick={() => open('Risk settings')}>
                {T('Risk settings')}
              </button>
            </>
          )}
          {panel === 'Review case' && (
            <Review
              {...{ c, review, T }}
              submit={(d) => {
                record(c.id, 'Decision', {
                  ...d,
                  domain: c.domain,
                  source: c.observation?.reference,
                  hash: evidence?.hash,
                  website: c.risk.value,
                  payment: c.payment.value,
                });
                Reviews({ ...reviews, [c.id]: d });
                log(
                  d.status +
                    ' · ' +
                    d.category +
                    ' · ' +
                    d.reviewer +
                    ' · ' +
                    d.notes,
                );
                Tab('Activity');
                close();
              }}
            />
          )}
          {panel === 'Draft notice' && !draftEnabled && (
            <p role="status">Preparing the case image and digest…</p>
          )}
          {panel === 'Draft notice' && draftEnabled && (
            <Notice
              key={c.id}
              c={c}
              review={review}
              evidence={evidence}
              log={log}
              drafts={drafts.current}
            />
          )}
          {panel === 'Open evidence' && (
            <Evidence key={id} c={c} asset={evidence} log={log} T={T} />
          )}
          {panel === 'Accessibility' && (
            <div className="stack">
              <div className="between">
                {T('Language')}
                {langControl}
              </div>
              <label className="between">
                {T('Theme')}
                <select
                  value={prefs.theme}
                  onChange={(e) => update({ theme: e.target.value })}
                >
                  {['System', 'Light', 'Dark'].map((v) => (
                    <option value={v} key={v}>
                      {T(v)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {T('Text size')} · {prefs.scale}%
                <input
                  type="range"
                  min="100"
                  max="200"
                  step="25"
                  onChange={(e) => update({ scale: +e.target.value })}
                  value={prefs.scale}
                />
              </label>
              {Object.entries(prefButtons).map(([k, label]) => (
                <label className="check" key={k}>
                  <input
                    type="checkbox"
                    checked={prefs[k]}
                    onChange={(e) => update({ [k]: e.target.checked })}
                  />
                  {T(label)}
                </label>
              ))}
              {prefs.lens && (
                <label>
                  {T('Reading magnifier')} · {prefs.zoom}%
                  <input
                    type="range"
                    min="150"
                    max="300"
                    step="50"
                    value={prefs.zoom}
                    onChange={(e) => update({ zoom: +e.target.value })}
                  />
                </label>
              )}
              <button className="btn" onClick={() => setPrefs(defaults)}>
                {T('Reset')}
              </button>
              <p>
                Preferences stay on this browser. Source text and technical
                findings keep their original language.
              </p>
            </div>
          )}
          {panel === 'Import complaints' && (
            <div className="stack">
              <div className="hint">
                Use synthetic data only. Imports are temporary unless you enable
                storage in Site history. Recalculating links clears existing
                decisions.
              </div>
              <p>
                CSV or XLSX · up to 2,000 rows and 5 MiB. Include Complaint ID,
                Crime Additional Information and optionally Suspect Details and
                Date.
              </p>
              <button
                className="btn"
                onClick={() =>
                  csv(
                    [
                      {
                        'Complaint ID': 'NCRP-26055',
                        'Crime Additional Information':
                          'I was asked for a trading deposit at hxxps://summit[.]test using orbit47@demo.',
                        'Suspect Details': 'orbit47@demo',
                        Date: '2026-12-18 12:04',
                      },
                    ],
                    'training-complaint',
                  )
                }
              >
                <Download />
                Download sample CSV
              </button>
              <label>
                Choose a file
                <input
                  disabled={busy}
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={(e) => {
                    load(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {busy && <p>Reading records…</p>}
            </div>
          )}
          {panel === 'Risk settings' && (
            <Settings settings={rules} apply={applyPolicy} T={T} />
          )}
          {panel === 'Export' && (
            <div className="stack">
              <p>
                Export all {all.length} consolidated records with scoring,
                decisions and remarks.
              </p>
              <button
                className="btn"
                onClick={() => csv(report, 'spectra-cases')}
              >
                CSV
              </button>
              <button
                className="btn"
                onClick={() =>
                  workbook(report, 'spectra-cases').catch(() =>
                    Err('XLSX export failed.'),
                  )
                }
              >
                XLSX
              </button>
            </div>
          )}
          {panel === 'Local analysis' && (
            <div className="stack">
              <p>
                The browser checks domains against CERT Polska and shows
                training data separately. An officer must verify any match.
              </p>
              <ol className="timeline">
                {entry.map(([n, d]) => (
                  <li key={n}>
                    <b>{n}</b>
                    {d}
                  </li>
                ))}
              </ol>
              <button
                className="btn main"
                disabled={run}
                onClick={() => {
                  Tab('Activity');
                  close();
                }}
              >
                {run ? 'Checking evidence…' : 'View activity'}
              </button>
            </div>
          )}
          {panel === 'Reset demo' && (
            <div className="stack">
              <p>
                Discard all imported complaints, decisions, rule changes and
                simulated monitoring events and the saved training workspace on
                this device?
              </p>
              <button className="btn main" onClick={reset}>
                Restore sample cases
              </button>
            </div>
          )}
          {panel === 'About this build' && (
            <div className="stack">
              <h3>Running in your browser</h3>
              <p>
                Complaint parsing, a small local classifier trained on synthetic
                terms, exact indicator matches, weighted risk, PNG hashing, OCR,
                QR decoding, review and exports.
              </p>
              <h3>Demonstration data</h3>
              <p>
                The CERT Polska Warning List is a real public domain feed. All
                case data stays in the browser. Website captures, training
                reports, registration records and monitoring are simulated. No
                bank or NCRP database is connected. The graph shows selected
                relationships. The transaction tracker uses separate synthetic
                data.
              </p>
              <h3>Operational deployment</h3>
              <p>
                Requires authorized local capture, a validated local language
                model, persistent evidence custody, authentication and signed
                review records.
              </p>
            </div>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {prefs.lens && (
            <div style={{ fontSize: prefs.zoom + '%' }} className="smalllens">
              {magnified || T('Reading magnifier')}
            </div>
          )}
        </Dialog>
      )}
      {!panel && lens}
      <div id="printable" />
    </>
  );
}
createRoot(document.getElementById('root')).render(<App />);
