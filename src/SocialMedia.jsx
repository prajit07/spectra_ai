import { WarningStrip } from './Warnings.jsx';
import { lookupDomains } from './warnings.mjs';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  AtSign,
  CheckCircle2,
  CopyCheck,
  Download,
  FileSearch,
  History,
  Image as ImageIcon,
  Link2,
  RotateCcw,
  ScanText,
  Search,
  Upload,
  UserRoundSearch,
  TriangleAlert,
} from 'lucide-react';
import { languages } from './locales.js';
import { readImage, save } from './io.js';
import {
  analyzePost,
  checkHistory,
  compareProfiles,
  directory,
  exampleFor,
  initialProfile,
  matchesFor,
} from './social.mjs';
import { samplePost } from './socialPost.js';
import './social.css';

function Connections({ matches, c, go, T }) {
  return (
    <section className="panel">
      <div className="panelHead">
        <h2>
          <Link2 />
          {T('Linked complaints')}
        </h2>
        <span className="pill">{matches.length}</span>
      </div>
      <div className="sm-pad">
        {matches.length ? (
          matches.slice(0, 8).map(({ id, matched }) => (
            <button
              key={id}
              className="sm-link"
              onClick={() => go(id, 'Indicators')}
            >
              <span>
                {id}{' '}
                {id === c.id && <small className="sm-current">Current</small>}
                <small>{matched.join(' · ')}</small>
              </span>
              <ArrowRight />
            </button>
          ))
        ) : (
          <p>No exact matches in this session.</p>
        )}
        {matches.length > 8 && (
          <small>First 8 shown. See the JSON export for all matches.</small>
        )}
      </div>
    </section>
  );
}
function HistoryCheck({ history, T }) {
  return (
    <section className="panel">
      <div className="panelHead">
        <h2>
          <History />
          {T('Fake profile check')}
        </h2>
        <small>Simulated history</small>
      </div>
      <div className="sm-pad">
        {history ? (
          <>
            <p>
              Bio claims this account has been active since{' '}
              <b>{history.claimedSince}</b>. The training record shows creation
              in <b>{history.created}</b> and <b>{history.renamesIn30Days}</b>{' '}
              username changes in 30 days.
            </p>
            {history.flags.length ? (
              <ul className="sm-reasons">
                {history.flags.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            ) : (
              <p className="sm-note">No history flags in this sample.</p>
            )}
          </>
        ) : (
          <p>
            Account history is unavailable for this input. A screenshot alone
            cannot establish account age.
          </p>
        )}
      </div>
    </section>
  );
}
function Indicators({ fields }) {
  const rows = [
    ['Handles', fields.handles],
    ['Domains', fields.domains],
    ['QR website', fields.qrDomain ? [fields.qrDomain] : []],
    ['Visible UPI', fields.upi],
    ['QR payment ID', fields.qrId ? [fields.qrId] : []],
    ['Phone', fields.phone],
    ['Email', fields.email],
  ];
  return (
    <>
      <div className="sm-values">
        {rows
          .filter(([, v]) => v.length)
          .map(([label, values]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{values.join(' · ')}</strong>
            </div>
          ))}
      </div>
      {!rows.some(([, v]) => v.length) && (
        <p>
          No identifiers detected. Inspect the original or try a clearer image.
        </p>
      )}
      {fields.qrCheck && !fields.flags.includes(fields.qrCheck) && (
        <p className="sm-note">{fields.qrCheck}</p>
      )}
      {!!fields.flags.length && (
        <div className="flex sm-flags">
          {fields.flags.map((f) => (
            <span className="pill pending" key={f}>
              {f}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
const only = (items) => (items.length === 1 ? items[0] : '');
const empty = { name: '', handle: '', domain: '', upi: '' };
export default function SocialMedia({
  attach,
  c,
  all,
  idx,
  go,
  selectCase,
  log,
  T,
  feed,
  refresh,
}) {
  const example = exampleFor(c);
  const [tab, switchTab] = useState('profiles'),
    [reference, choose] = useState(example?.reference || '');
  const [profile, edit] = useState(() => initialProfile(c)),
    [origin, setOrigin] = useState(
      example ? 'Training profile' : 'Complaint indicators',
    );
  const [linkedHash, setLinkedHash] = useState('');
  const [file, setFile] = useState(null),
    [source, setSource] = useState(''),
    [result, setResult] = useState(null);
  const [lang, language] = useState('eng'),
    [progress, update] = useState(null),
    [error, fail] = useState('');
  const input = useRef(),
    seq = useRef(0);
  const scanning = progress !== null;
  const guide = directory[reference];
  const assessment = compareProfiles(profile, guide);
  const history =
    origin === 'Training profile' || (origin === 'Screenshot' && file?.sample)
      ? checkHistory(example, profile.handle)
      : null;
  const fields = result?.fields;
  const reputation = lookupDomains(
    tab === 'profiles'
      ? [profile.domain]
      : fields
        ? [...fields.domains, fields.qrDomain]
        : [],
    feed,
  );
  const matches = matchesFor(
    tab === 'profiles'
      ? [
          profile.handle.trim(),
          profile.domain.trim().toLowerCase(),
          profile.upi.trim().toLowerCase(),
        ]
      : fields
        ? [
            ...fields.handles,
            ...fields.domains,
            ...fields.upi,
            fields.qrId,
            ...fields.phone,
            ...fields.email,
          ]
        : [],
    idx,
  );
  useEffect(() => {
    const job = ++seq.current;
    if (example)
      samplePost(example)
        .then((blob) => {
          if (job === seq.current)
            setFile({ blob, name: 'Training post', sample: true });
        })
        .catch(() => {
          if (job === seq.current)
            fail('Sample unavailable. Choose a local image.');
        });
    return () => {
      seq.current++;
    };
  }, []);
  useEffect(() => {
    if (!file) {
      setSource('');
      return;
    }
    const url = URL.createObjectURL(file.blob);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const reset = () => {
    setLinkedHash('');
    edit(initialProfile(c));
    choose(example?.reference || '');
    setOrigin(example ? 'Training profile' : 'Complaint indicators');
  };
  const replace = async (upload) => {
    const job = ++seq.current;
    setResult(null);
    fail('');
    setFile(null);
    update(null);
    setLinkedHash('');
    if (origin === 'Screenshot') {
      edit(empty);
      setOrigin('Manual entry');
    }
    try {
      if (
        upload &&
        (!['image/png', 'image/jpeg', 'image/webp'].includes(upload.type) ||
          upload.size > 8 * 1024 * 1024)
      )
        throw Error('Choose a PNG, JPG or WebP file up to 8 MiB.');
      const blob = upload || (await samplePost(example));
      const bitmap = await createImageBitmap(blob);
      const tooLarge = bitmap.width * bitmap.height > 16000000;
      bitmap.close();
      if (tooLarge) throw Error('Image exceeds 16 megapixels.');
      if (seq.current === job)
        setFile({
          blob,
          name: upload?.name || 'Training post',
          sample: !upload,
        });
    } catch (e) {
      if (seq.current === job)
        fail(
          e instanceof DOMException
            ? 'Image could not be decoded. Choose another file.'
            : e.message,
        );
    }
  };
  const scan = async () => {
    if (!file || scanning) return;
    const job = ++seq.current;
    fail('');
    setResult(null);
    update(0);
    try {
      const image = await readImage(file.blob, lang, (n) => {
        if (seq.current === job) update(n);
      });
      if (seq.current !== job) return;
      const fields = analyzePost(image);
      setResult({
        image,
        fields,
        language: lang,
        source: file.sample ? 'Training post' : 'Local image',
        analyzedAt: new Date().toISOString(),
      });
      log(
        'Social screenshot analyzed · ' +
          (file.sample ? 'training post' : 'local image') +
          ' · ' +
          fields.flags.length +
          ' signals for review',
      );
    } catch {
      if (seq.current === job)
        fail(
          'Could not read the image. Check the language pack and try a clearer image.',
        );
    } finally {
      if (seq.current === job) update(null);
    }
  };
  const useFields = () => {
    const lines = result.image.text.split(/\r?\n/).map((s) => s.trim());
    const name = only([
      ...new Set(
        lines.filter((line) =>
          Object.values(directory).some(
            (p) => p.name.toLowerCase() === line.toLowerCase(),
          ),
        ),
      ),
    ]);
    const ids = [...new Set([...fields.upi, fields.qrId].filter(Boolean))];
    edit({
      name,
      handle: only(fields.handles),
      domain: only(fields.domains),
      upi: only(ids),
    });
    setLinkedHash(result.image.hash);
    setOrigin('Screenshot');
    switchTab('profiles');
  };
  const exportFindings = () => {
    const data = {
      complaint: c.id,
      simulation: true,
      review: 'Human verification required',
      matches,
      publicWarningList: reputation,
      exportedAt: new Date().toISOString(),
      ...(tab === 'profiles'
        ? {
            origin,
            observed: profile,
            reference: guide || null,
            assessment,
            simulatedHistory: history,
            ...(origin === 'Screenshot' && linkedHash
              ? { imageHash: linkedHash }
              : {}),
          }
        : result),
    };
    save(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      'social-' + tab + '-' + c.id + '.json',
    );
    log(
      'Social media · ' +
        (tab === 'profiles' ? 'Profile comparison' : 'Screenshot analysis') +
        ' exported for review',
    );
  };
  const profileTab = tab === 'profiles';
  const warning = assessment.reasons.length > 0;
  return (
    <div className="sm-work">
      <div className="hero">
        <div>
          <h1>{T('Social media')}</h1>
          <p>
            Compare a reported account with a fictional reference or read a
            screenshot locally.
          </p>
        </div>
        <label className="sm-case">
          {T('Complaint')}
          <select
            value={c.id}
            onChange={(e) => selectCase(e.target.value)}
            disabled={scanning}
          >
            {all.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} · {v.domain || v.fields.handles[0] || 'No domain'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="sm-nav">
        <div className="tabs">
          <button
            aria-pressed={profileTab}
            className={profileTab ? 'chosen' : ''}
            onClick={() => switchTab('profiles')}
          >
            <UserRoundSearch />
            {T('Profile comparison')}
          </button>
          <button
            aria-pressed={!profileTab}
            className={profileTab ? '' : 'chosen'}
            onClick={() => switchTab('image')}
          >
            <ScanText />
            {T('Screenshot analysis')}
          </button>
        </div>
        <button
          className="textlink"
          disabled={!profileTab && !result}
          onClick={exportFindings}
        >
          <Download />
          {T('Export')} JSON
        </button>
      </div>
      <div className="sm-columns">
        <div className="sm-stack">
          {profileTab ? (
            <section className="panel">
              <div className="panelHead">
                <h2>
                  <AtSign />
                  {T('Profile comparison')}
                </h2>
                <button className="textlink" onClick={reset}>
                  <RotateCcw />
                  {T('Reset')}
                </button>
              </div>
              <div className="sm-pad">
                <div className="sm-reference">
                  <label>
                    {T('Reference profile')}
                    <select
                      value={reference}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">Choose a training record</option>
                      {Object.entries(directory).map(([key, r]) => (
                        <option value={key} key={key}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div>
                    <small>Observed details</small>
                    <b>{origin}</b>
                  </div>
                </div>
                <div className="sm-compare sm-title">
                  <span>Observed profile</span>
                  <span>Reference</span>
                  <span>Check</span>
                </div>
                {assessment.checks.map(({ label, key, status }) => (
                  <div className="sm-compare" key={key}>
                    <label>
                      {T(label)}
                      <input
                        aria-label={T(label)}
                        autoComplete="off"
                        spellCheck="false"
                        value={profile[key]}
                        maxLength={120}
                        placeholder="Not supplied"
                        onChange={(e) => {
                          edit({ ...profile, [key]: e.target.value });
                          setOrigin('Manual entry');
                        }}
                      />
                    </label>
                    <div className="sm-ref-value">
                      <small>Reference</small>
                      {guide?.[key] || '—'}
                    </div>
                    <span
                      className={
                        'pill ' +
                        (status === 'Match'
                          ? 'Low'
                          : status === 'Unknown'
                            ? ''
                            : 'Medium')
                      }
                    >
                      {T(status)}
                    </span>
                  </div>
                ))}
                <p className="sm-note">
                  {origin === 'Screenshot'
                    ? 'Check the extracted details. Missing or ambiguous fields stay blank. '
                    : ''}
                  Edit any observed field to update the checks. No platform is
                  contacted.
                </p>
              </div>
            </section>
          ) : (
            <section className="panel">
              <div className="panelHead">
                <h2>
                  <ImageIcon />
                  {file?.sample ? 'Training post' : 'Local screenshot'}
                </h2>
                <div className="flex">
                  {example && !file?.sample && (
                    <button
                      className="textlink"
                      disabled={scanning}
                      onClick={() => replace(null)}
                    >
                      Restore sample
                    </button>
                  )}
                  {file?.sample && (
                    <button
                      className="textlink"
                      onClick={() => save(file.blob, 'training-post.png')}
                    >
                      <Download />
                      PNG
                    </button>
                  )}
                  <input
                    ref={input}
                    hidden
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label="Social screenshot"
                    onChange={(e) => {
                      const f = e.target.files[0];
                      if (f) replace(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    className="btn"
                    disabled={scanning}
                    onClick={() => input.current.click()}
                  >
                    <Upload />
                    {T('Upload screenshot')}
                  </button>
                </div>
              </div>
              <div className="sm-pad">
                <div className="sm-image">
                  {file && source ? (
                    <img
                      alt={
                        file.sample
                          ? 'Synthetic example social post'
                          : 'Selected local screenshot'
                      }
                      src={source}
                    />
                  ) : (
                    <p>Choose a synthetic screenshot to begin.</p>
                  )}
                </div>
                <div className="sm-read">
                  <label>
                    {T('Language')}
                    <select
                      aria-label="Screenshot language"
                      disabled={scanning}
                      value={lang}
                      onChange={(e) => {
                        language(e.target.value);
                        setResult(null);
                      }}
                    >
                      {['eng', 'tam', 'hin', 'tel', 'mal'].map((v, i) => (
                        <option value={v} key={v}>
                          {Object.values(languages)[i]}
                          {i ? ' + EN' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="btn main"
                    disabled={!file || scanning}
                    onClick={scan}
                  >
                    <ScanText />
                    {scanning
                      ? 'Reading… ' + progress + '%'
                      : T('Analyze screenshot')}
                  </button>
                </div>
                {error && (
                  <p className="sm-error" role="alert">
                    {error}
                  </p>
                )}
                <p className="sm-note">
                  {file && !file.sample && file.name + ' · '}PNG, JPG or WebP ·
                  8 MiB · 16 MP. Use synthetic images only. Leaving this page
                  clears the image.
                </p>
              </div>
            </section>
          )}
        </div>
        <div className="sm-stack">
          {profileTab ? (
            <section className="panel">
              <div className="panelHead">
                <h2>
                  <FileSearch />
                  {T('Impersonation check')}
                </h2>
              </div>
              <div className="sm-pad" aria-live="polite">
                <div
                  className={'sm-outcome ' + (warning ? 'sm-attention' : '')}
                >
                  {warning ? (
                    <TriangleAlert />
                  ) : assessment.status === 'No mismatch found' ? (
                    <CheckCircle2 />
                  ) : (
                    <Search />
                  )}
                  <strong>{T(assessment.status)}</strong>
                </div>
                {warning ? (
                  <ul className="sm-reasons">
                    {assessment.reasons.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="sm-note">
                    {assessment.status === 'No mismatch found'
                      ? 'The available details agree with the selected record.'
                      : 'Choose a reference and enter a handle with at least one more comparable field.'}
                  </p>
                )}
                <p className="sm-note">
                  Verify ownership independently. This comparison cannot confirm
                  identity or fraud.
                </p>
                <button
                  className="textlink sm-next"
                  onClick={() => switchTab('image')}
                >
                  {T('Inspect screenshot')}
                  <ArrowRight />
                </button>
              </div>
            </section>
          ) : (
            <section className="panel">
              <div className="panelHead">
                <h2>
                  <ScanText />
                  {T('Screenshot findings')}
                </h2>
                {result && (
                  <span className="pill">OCR {result.image.confidence}%</span>
                )}
              </div>
              <div className="sm-pad" aria-live="polite">
                {scanning ? (
                  <>
                    <p>Reading text and checking for a QR code…</p>
                    <progress
                      value={progress}
                      max="100"
                      aria-label="OCR progress"
                    />
                  </>
                ) : !result ? (
                  <>
                    <p>
                      Run local analysis to extract handles, websites, payment
                      IDs and contact details.
                    </p>
                    <p className="sm-note">
                      Check the image against the extracted text. The reader can
                      misinterpret characters.
                    </p>
                  </>
                ) : (
                  <>
                    <Indicators fields={fields} />
                    <button
                      className="btn"
                      onClick={() =>
                        attach({
                          reference:
                            'Screenshot ' + result.image.hash.slice(0, 12),
                          hash: result.image.hash,
                          excerpt: result.image.text.slice(0, 1500),
                          visible: fields.upi.length === 1 ? fields.upi[0] : '',
                          qr: fields.qrId || '',
                        })
                      }
                    >
                      Attach findings to {c.scope || c.domain || c.id} and
                      reopen review
                    </button>
                    <details>
                      <summary>Extracted text and QR</summary>
                      <pre>{result.image.text || 'No readable text'}</pre>
                      {result.image.qr && (
                        <>
                          <b>QR payload</b>
                          <pre>{result.image.qr}</pre>
                        </>
                      )}
                      <small>SHA-256 · {result.image.hash}</small>
                    </details>
                    <button
                      className="btn sm-next"
                      onClick={useFields}
                      disabled={
                        !fields.handles.length &&
                        !fields.domains.length &&
                        !fields.upi.length &&
                        !fields.qrId
                      }
                    >
                      <CopyCheck />
                      {T('Compare extracted profile')}
                    </button>
                    <p className="sm-note">
                      Check the original before relying on any extracted value.
                      OCR confidence measures text recognition only.
                    </p>
                  </>
                )}
              </div>
            </section>
          )}
          {(profileTab || result) && (
            <WarningStrip result={reputation} {...{ T, feed, refresh }} />
          )}
          {profileTab && <HistoryCheck history={history} T={T} />}
          {(profileTab || result) && <Connections {...{ matches, c, go, T }} />}
          <button className="textlink" onClick={() => go(c.id)}>
            {T('Investigation')} · {c.id}
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}
