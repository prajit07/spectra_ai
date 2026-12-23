// Money-trail controls adapted from Prasanna-ETH/alphacoders (fc0153c).
import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  useRef,
} from 'react';
import { createRoot } from 'react-dom/client';
import Papa from 'papaparse';
import {
  GitFork,
  ArrowLeft,
  Workflow,
  Network,
  FileText,
  Upload,
  Download,
  RotateCcw,
  X,
  Sun,
  Moon,
  ArrowRight,
  ArrowUpRight,
  Wallet,
  Search,
} from 'lucide-react';
import { MoneyTrailViewer } from './MoneyTrailViewer';
import { Selection } from './Navigation';
import { presets, sample, indexRows, trace, graph } from './trail.mjs';
import '@fontsource-variable/inter/index.css';
import './theme.css';
const NetworkCanvas = lazy(() =>
  import('./CytoscapeGraph').then((mod) => ({ default: mod.CytoscapeGraph })),
);
const money = (n) =>
  '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
function download(rows, name) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', Papa.unparse(rows, { escapeFormulae: true })], {
      type: 'text/csv',
    }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const initial = indexRows(sample(), true);
const views = ['Money trail', 'Network graph', 'Accounts', 'Complaints'];
const viewIcons = [Workflow, Network, Wallet, FileText];
function Inspector({ item, onClose, book, activate }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const id = item.account,
    rows = item.ids
      ? book.all.filter((r) => item.ids.includes(r.complaint))
      : [...(book.inc.get(id) || []), ...(book.out.get(id) || [])];
  const total = (arr) =>
    money((arr || []).reduce((s, x) => s + x.paise, 0) / 100);
  return (
    <dialog
      className="inspector"
      ref={ref}
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <b className="text-cyan-400 font-mono text-lg">
            {id || item.ids.join(', ')}
          </b>
          <button onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {id ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                Incoming<b className="block">{total(book.inc.get(id))}</b>
              </div>
              <div>
                Outgoing<b className="block">{total(book.out.get(id))}</b>
              </div>
            </div>
            <p>
              {new Set(book.inc.get(id)?.map((r) => r.from)).size} unique
              senders · {new Set(book.out.get(id)?.map((r) => r.to)).size}{' '}
              recipients
            </p>
          </>
        ) : (
          <p>
            Complaint reference from this dataset. A match is a lead for review.
          </p>
        )}
        <h2 className="text-slate-400">
          {rows.length} transfers {rows.length > 15 ? '· first 15 shown' : ''}
        </h2>
        {rows.slice(0, 15).map((r, i) => (
          <div className="rowline" key={i}>
            <div>
              {r.from} → {r.to}
              <small>
                {r.id} · {r.channel} · {r.complaint || 'No complaint ID'}
              </small>
            </div>
            <b>{money(r.paise / 100)}</b>
          </div>
        ))}
        <button className="action" onClick={() => activate(id || rows[0].to)}>
          Trace this account <ArrowRight size={15} />
        </button>
      </div>
    </dialog>
  );
}
function Ledger() {
  const [book, setBook] = useState(initial),
    [targetAccount, setTargetAccount] = useState('ACC-2847'),
    [root, focus] = useState('ACC-2847');
  const [direction, setDirection] = useState('BOTH'),
    [depth, setDepth] = useState(4),
    [min, minimum] = useState(''),
    [view, tab] = useState(0);
  const [page, move] = useState(0),
    [selected, select] = useState(null),
    [error, fail] = useState(''),
    [q, filter] = useState(''),
    [busy, reading] = useState(false);
  const [light, theme] = useState(() => {
      try {
        return localStorage.getItem('spectra-ledger-theme') === 'light';
      } catch {
        return false;
      }
    }),
    [file, setfile] = useState('Training dataset');
  const input = useRef<HTMLInputElement>(null);
  const trail = useMemo(
    () => trace(book, root, direction, depth, Number(min) || 0),
    [book, root, direction, depth, min],
  );
  const net = useMemo(
    () => (view === 1 ? graph(trail, book.demo) : null),
    [trail, book, view],
  );
  const isValid = book.accounts.includes(targetAccount);
  const order = useMemo(
    () =>
      book.demo
        ? [
            ...presets.map((x) => x[0]),
            ...book.accounts.filter((id) => !presets.some((p) => p[0] === id)),
          ]
        : book.accounts,
    [book],
  );
  const names = useMemo(
    () => order.filter((id) => id.toLowerCase().includes(q.toLowerCase())),
    [order, q],
  );
  const incoming = useMemo(
    () =>
      trail.hops.reduce(
        (sum, x) =>
          sum + (x.target_account_id === root ? Math.round(x.amount * 100) : 0),
        0,
      ) / 100,
    [trail],
  );
  const complaints = useMemo(
    () => trail.hops.filter((x) => x.is_complaint_linked),
    [trail],
  );
  const jump = (id, v = 0) => {
    focus(id);
    setTargetAccount(id);
    select(null);
    filter('');
    move(0);
    tab(v);
    window.scrollTo(0, 0);
  };
  const install = (next, file) => {
    setBook(next);
    setfile(file);
    minimum('');
    setDirection('BOTH');
    setDepth(4);
    jump(next.demo ? 'ACC-2847' : next.accounts[0]);
    fail('');
  };
  const parse = async (file) => {
    if (!file) return;
    reading(true);
    fail('');
    try {
      if (file.size > 32 * 1024 * 1024)
        throw Error('Maximum CSV size is 32 MiB.');
      const r = Papa.parse(await file.text(), {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: (k) => k.trim().toLowerCase(),
      });
      if (r.errors.length)
        throw Error('Check the header and number of CSV fields.');
      install(indexRows(r.data), file.name);
    } catch (e) {
      fail(e.message);
    } finally {
      reading(false);
    }
  };
  const rows = view === 2 ? names : view === 3 ? complaints : trail.hops;
  const part = rows.slice(page * 20, page * 20 + 20);
  useEffect(() => move(0), [trail, view, q]);
  useEffect(() => {
    document.documentElement.classList.toggle('light', light);
    try {
      localStorage.setItem('spectra-ledger-theme', light ? 'light' : 'dark');
    } catch {}
  }, [light]);
  const switchView = (i) => {
    tab(i);
    move(0);
    filter('');
    if (i === 1)
      requestAnimationFrame(() =>
        document.querySelector('.tabsbar')?.scrollIntoView({ block: 'start' }),
      );
  };
  const nav = (
    <nav>
      {views.map((v, i) => {
        const Icon = viewIcons[i];
        return (
          <button
            aria-pressed={i === view}
            className={i === view ? 'selected' : ''}
            key={v}
            onClick={() => switchView(i)}
          >
            <Icon size={17} />
            {v}
          </button>
        );
      })}
    </nav>
  );
  return (
    <Selection.Provider value={select}>
      <header>
        <a className="brand" href="/">
          <img src="/mark.svg" alt="" width="30" />
          SPECTRA <em>AI</em>
        </a>
        <a className="return" href="/">
          <ArrowLeft size={16} />
          Investigations
        </a>
        <div className="grow" />
        <span className="status">
          {book.demo ? 'Synthetic demo' : 'Session import'}
        </span>
        <button
          className="tool"
          onClick={() => theme(!light)}
          aria-label="Change theme"
        >
          {light ? <Moon size={16} /> : <Sun size={16} />}
        </button>
      </header>
      <main className="mx-auto max-w-7xl px-5 md:px-8 py-6 space-y-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold font-mono uppercase tracking-wider text-slate-100 flex items-center gap-2.5">
              <GitFork className="w-5 h-5 text-cyan-400 shrink-0" />
              Money Trail Reconstruction Engine
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Follow transfers across accounts, compare turnaround times and
              inspect complaint links.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={input}
              type="file"
              accept=".csv"
              aria-label="Transaction CSV"
              hidden
              onChange={(e) => {
                parse(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              className="tool"
              onClick={() => download(sample(), 'sample-transfers')}
            >
              <Download size={14} />
              Sample CSV
            </button>
            <button
              className="tool"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <Upload size={14} />
              {busy ? 'Reading…' : 'Import CSV'}
            </button>
            {!book.demo && (
              <button
                className="tool"
                onClick={() => install(initial, 'Training dataset')}
              >
                <RotateCcw size={14} />
                Reset
              </button>
            )}
          </div>
        </div>
        {error && (
          <p className="text-sm text-red-300" role="alert">
            {error} Current dataset unchanged.
          </p>
        )}
        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isValid) jump(targetAccount);
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div>
              <label
                className="text-[10px] font-mono uppercase text-slate-400 block mb-1"
                htmlFor="target"
              >
                Target Account
              </label>
              {order.length <= 300 ? (
                <select
                  id="target"
                  className="field"
                  value={targetAccount}
                  onChange={(e) => jump(e.target.value, view === 1 ? 1 : 0)}
                >
                  {order.map((id) => (
                    <option key={id} value={id}>
                      {id}
                      {presets.find((p) => p[0] === id) && book.demo
                        ? ' · ' + presets.find((p) => p[0] === id)[1]
                        : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    id="target"
                    className="field"
                    list="matches"
                    autoComplete="off"
                    value={targetAccount}
                    onChange={(e) => setTargetAccount(e.target.value)}
                  />
                  <datalist id="matches">
                    {order
                      .filter((x) =>
                        x.toLowerCase().includes(targetAccount.toLowerCase()),
                      )
                      .slice(0, 40)
                      .map((id) => (
                        <option key={id} value={id} />
                      ))}
                  </datalist>
                </>
              )}
            </div>
            {/* Direction */}
            <div>
              <label className="text-[10px] font-mono uppercase text-slate-400 block mb-1">
                Flow Direction
              </label>
              <select
                aria-label="Flow direction"
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none font-mono"
              >
                <option value="BOTH">Bidirectional (IN + OUT)</option>
                <option value="OUTBOUND">Dispersal Outbound Only</option>
                <option value="INBOUND">Inflow Origin Sources Only</option>
              </select>
            </div>

            {/* Depth Slider */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[10px] font-mono uppercase text-slate-400">
                  Reconstruction Depth
                </label>
                <span className="text-xs font-mono font-bold text-cyan-400">
                  {depth} Layers
                </span>
              </div>
              <input
                aria-label="Reconstruction depth"
                type="range"
                min={1}
                max={5}
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            {/* Execute button */}
            <div className="flex items-end">
              <button
                type="submit"
                disabled={!isValid}
                className="w-full py-2 bg-cyan-400 hover:bg-cyan-500 text-slate-950 font-bold text-xs rounded-lg transition font-mono"
              >
                Reconstruct Trail
              </button>
            </div>
          </form>

          <div className="data-info">
            <span>
              {file} · {book.all.length.toLocaleString('en-IN')} completed ·{' '}
              {book.excluded} excluded · INR
            </span>
            <label>
              Minimum ₹{' '}
              <input
                className="field"
                type="number"
                aria-label="Minimum amount"
                step=".01"
                min="0"
                placeholder="0"
                value={min}
                onChange={(e) =>
                  minimum(
                    e.target.value && Number.isFinite(Number(e.target.value))
                      ? String(Math.max(0, Number(e.target.value)))
                      : '',
                  )
                }
              />
            </label>
          </div>
        </div>
        <div className="tabsbar">
          {nav}
          <button
            className="tool"
            disabled={!trail.hops.length}
            onClick={() =>
              download(
                trail.hops.map((t) => ({
                  transaction_id: t.transaction_id,
                  sender_account_id: t.source_account_id,
                  receiver_account_id: t.target_account_id,
                  amount: t.amount,
                  channel: t.channel,
                  status: 'COMPLETED',
                  currency: 'INR',
                  timestamp: t.timestamp,
                  complaint_id: t.complaint_ids.join(' '),
                  layer: t.hop_number,
                  elapsed_min: t.time_elapsed_minutes,
                })),
                'money-trail',
              )
            }
          >
            <Download size={15} />
            Export trail
          </button>
        </div>
        <div className="subhead">
          <span>
            <b>{root}</b> · {trail.hops_count} transfers · {depth} layer limit
            {view === 0
              ? ' · ' +
                money(incoming) +
                ' incoming to target · Gross flow counts each transfer once across layers.'
              : ''}
          </span>
          <a href="/reports/" target="_blank" rel="noopener">
            Analysis JSON viewer <ArrowUpRight size={13} />
          </a>
        </div>
        {view === 0 && <MoneyTrailViewer trail={{ ...trail, hops: part }} />}
        {view === 1 &&
          net &&
          (net.elements.length ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                {net.limited
                  ? 'Partial graph · up to 45 accounts and 85 transfer pairs. Export for the full trail. '
                  : ''}
                Select a node for details. Arrows group transfers between the
                same accounts. Dotted lines show shared indicators.
              </p>
              <Suspense fallback={<p>Preparing graph…</p>}>
                <NetworkCanvas elements={net.elements} height="500px" />
              </Suspense>
            </div>
          ) : (
            <p>No connections for these filters.</p>
          ))}
        {view === 2 && (
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <Search size={16} />
              <input
                className="field"
                placeholder="Search all accounts"
                value={q}
                onChange={(e) => filter(e.target.value)}
              />
            </label>
            {part.map((id) => (
              <div className="rowline" key={id}>
                <button onClick={() => select({ account: id })}>{id}</button>
                <span>
                  {book.inc.get(id)?.length || 0} in ·{' '}
                  {book.out.get(id)?.length || 0} out
                </span>
                <button onClick={() => jump(id)}>
                  Trace <ArrowRight size={14} />
                </button>
              </div>
            ))}
            {!part.length && <p>No accounts match your search.</p>}
          </div>
        )}
        {view === 3 && (
          <div>
            {part.map((h) => (
              <div className="rowline" key={h.transaction_id}>
                <button onClick={() => select({ ids: h.complaint_ids })}>
                  {h.complaint_ids.join(', ')}
                </button>
                <span>
                  {h.source_account_id} → {h.target_account_id}
                </span>
                <b>{money(h.amount)}</b>
              </div>
            ))}
            {!part.length && <p>No complaints on this trail.</p>}
          </div>
        )}
        {view !== 1 && rows.length > 20 && (
          <div className="rowline">
            <button
              disabled={page === 0}
              onClick={() => {
                move(page - 1);
                document.querySelector('.tabsbar')?.scrollIntoView();
              }}
            >
              Previous
            </button>
            Page {page + 1} of {Math.ceil(rows.length / 20)}
            <button
              disabled={(page + 1) * 20 >= rows.length}
              onClick={() => {
                move(page + 1);
                document.querySelector('.tabsbar')?.scrollIntoView();
              }}
            >
              Next
            </button>
          </div>
        )}
        <p className="text-xs text-slate-400 pb-6">
          Synthetic data only · Up to 100,000 rows per CSV. Elapsed times
          compare adjacent candidate transfers. Links require independent
          verification.
        </p>
      </main>
      {selected && (
        <Inspector
          item={selected}
          book={book}
          activate={jump}
          onClose={() => select(null)}
        />
      )}
    </Selection.Provider>
  );
}
createRoot(document.querySelector('#ledger')!).render(<Ledger />);
