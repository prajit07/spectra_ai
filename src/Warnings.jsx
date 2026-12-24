import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Database, RefreshCw, TriangleAlert } from 'lucide-react';
import {
  listName,
  listUrl,
  defang,
  listScope,
  lookupDomains,
  readList,
} from './warnings.mjs';

const interval = 300_000;
export function useWarningList() {
  const [feed, setFeed] = useState({ status: 'Checking' });
  const last = useRef(),
    flight = useRef();
  const refresh = useCallback(() => {
    if (flight.current) return flight.current;
    setFeed({ status: 'Checking' });
    flight.current = readList(last.current, AbortSignal.timeout(32000))
      .catch(() => ({ status: 'Unavailable' }))
      .then((result) => {
        last.current = { ...result, refreshed: Date.now() };
        setFeed(last.current);
        flight.current = null;
        return last.current;
      });
    return flight.current;
  }, []);
  const current = useCallback(() => {
    if (flight.current) return flight.current;
    if (
      last.current?.status === 'Ready' &&
      Date.now() - last.current.refreshed < interval
    )
      return last.current;
    return refresh();
  }, [refresh]);
  useEffect(() => {
    refresh();
    const tick = () => {
      if (!document.hidden) current();
    };
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, interval);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('online', tick);
    };
  }, [current, refresh]);
  return { feed, refresh, current };
}

function listDetails(feed) {
  if (feed.status !== 'Ready') return '';
  return (
    feed.count.toLocaleString('en-IN') +
    ' records · Fetched ' +
    new Date(feed.fetchedAt).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) +
    ' IST'
  );
}

function Finding({ result, T }) {
  return (
    <div className="wl-finding" role="status">
      <strong>{listName}</strong>{' '}
      <span className="wl-status">{T(result.status)}</span>
      <p>{T(result.reason)}</p>
    </div>
  );
}

export function WarningStrip({
  result,
  feed,
  showCheck,
  refresh,
  T,
  training,
}) {
  const hit = !!result.matches.length;
  return (
    <section
      className={'panel wl' + (hit ? ' wl-hit' : '')}
      aria-label={listName}
    >
      {hit ? <TriangleAlert /> : <Database />}
      <div className="wl-body">
        <Finding result={result} T={T} />
        {feed.status === 'Ready' && <small>{listDetails(feed)}</small>}
        {training && (
          <small className="wl-training">
            <b>{T('Training register')}</b> · {training}
          </small>
        )}
      </div>
      {feed.status === 'Unavailable' && (
        <button className="textlink" onClick={refresh}>
          <RefreshCw />
          {T('Retry')}
        </button>
      )}
      {showCheck && (
        <button className="btn" onClick={showCheck}>
          {T('Database check')}
        </button>
      )}
    </section>
  );
}

export function DatabaseCheck({ feed, refresh, domains, T }) {
  const [value, change] = useState(defang(domains[0] || ''));
  const [sample, choose] = useState(false);
  const result = lookupDomains([value], feed);
  const loadExample = () => {
    change(defang(feed.entries.keys().next().value));
    choose(true);
  };
  return (
    <div className="stack">
      <div>
        <a className="textlink" href={listUrl} target="_blank" rel="noreferrer">
          {listName} ↗
        </a>
        <small>{listDetails(feed) || T(feed.status)}</small>
      </div>
      <label>
        {T('Domain or URL')}
        <input
          value={value}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={2048}
          placeholder="example[.]org"
          onChange={(e) => {
            change(e.target.value);
            choose(false);
          }}
        />
      </label>
      <div className="flex">
        <button
          className="btn"
          disabled={feed.status !== 'Ready'}
          onClick={loadExample}
        >
          {T('Show a listed example')}
        </button>
        <button
          className="textlink"
          disabled={feed.status === 'Checking'}
          onClick={refresh}
        >
          <RefreshCw />
          {T('Refresh list')}
        </button>
      </div>
      {sample && (
        <small>
          Public example only. Your complaint and its score are unchanged.
        </small>
      )}
      <section
        className={'panel wl' + (result.matches.length ? ' wl-hit' : '')}
      >
        <div className="wl-body">
          {value && !result.domains.length ? (
            <p role="alert">Enter one valid website domain or URL.</p>
          ) : (
            <Finding result={result} T={T} />
          )}
          {result.matches.map((m) => (
            <small key={m.observed}>
              {T(m.kind)} · #{m.recordId} · {m.listedAt}
            </small>
          ))}
        </div>
      </section>
      {!result.matches.length && <p>{listScope}</p>}
      <small>
        The browser checks the domain as you type. It never opens the site or
        submits the domain. This source cannot confirm a social account, UPI
        owner or Indian complaint history.
      </small>
    </div>
  );
}
