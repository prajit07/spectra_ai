import React, { useState } from 'react';
import {
  Globe2,
  AtSign,
  FileText,
  Server,
  Wallet,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  Scan,
  Waypoints,
} from 'lucide-react';
export default function Network({ item, all, inspect, T }) {
  const [zoom, scale] = useState(1),
    [full, expand] = useState(false);
  const { site, domain, linked, ids, id, fields } = item;
  const siblings = linked
    .map((k) => all.find((c) => c.id === k))
    .filter(Boolean);
  const related = siblings.find((c) => c.domain && c.domain !== domain);
  const account = ids[0];
  const social =
    fields.accounts[0] ||
    fields.handles[0] ||
    fields.phone[0] ||
    fields.email[0];
  const points = [],
    edges = [];
  function point(key, label, x, y, icon, kind, info, src) {
    if (!label) return;
    points.push({ key, label, x, y, icon, kind, info, src });
  }
  const add = (a, b) => {
    if (points.some((p) => p.key === a) && points.some((p) => p.key === b))
      edges.push([
        points.find((p) => p.key === a),
        points.find((p) => p.key === b),
      ]);
  };
  point(
    'domain',
    domain || id,
    48,
    46,
    Globe2,
    'domain',
    domain ? 'Reported domain' : 'Complaint record',
    item.text,
  );
  if (domain)
    point('case', id, 16, 22, FileText, 'record', 'Complaint', item.text);
  point(
    'handle',
    social,
    15,
    70,
    AtSign,
    'social',
    'Contact indicator',
    item.text + ' ' + item.suspect,
  );
  point(
    'payment',
    account,
    78,
    24,
    Wallet,
    'payment',
    'Payment identifier',
    ids.join(' · ') +
      ' — ' +
      (site?.upi ? 'Synthetic payment page' : 'Complaint text'),
  );
  point(
    'host',
    site?.ip,
    48,
    81,
    Server,
    'server',
    'Hosting address',
    [site?.host, site?.asn].filter(Boolean).join(' · '),
  );
  if (related)
    point(
      'mirror',
      related.domain,
      83,
      72,
      Globe2,
      'domain',
      'Related domain',
      related.id + ' · ' + related.text,
    );
  else if (site?.target)
    point(
      'mirror',
      site.target,
      83,
      72,
      Globe2,
      'domain',
      'Payment destination',
      site.page,
    );
  if (siblings.length && !related && account)
    point(
      'extra',
      siblings[0].id,
      50,
      12,
      FileText,
      'record',
      'Related complaint',
      siblings[0].text,
    );
  add('case', 'domain');
  add('handle', 'domain');
  add('domain', 'host');
  add('domain', 'payment');
  if (related?.site?.ip && related.site.ip === site?.ip) add('mirror', 'host');
  if (!related || related.ids.includes(account)) add('payment', 'mirror');
  add('extra', 'payment');
  return (
    <section
      className={'panel graph ' + (full ? 'expanded' : '')}
      onKeyDown={(e) => e.key === 'Escape' && expand(false)}
    >
      <div className="panelHead">
        <h2>
          <Waypoints />
          {T('Relationship graph')}
        </h2>
        <div className="flex tight">
          <button
            aria-label={T('Zoom out')}
            className="icon"
            onClick={() => scale(Math.max(0.7, zoom - 0.15))}
          >
            <Minus />
          </button>
          <button
            aria-label={T('Reset zoom')}
            className="icon"
            onClick={() => scale(1)}
          >
            <Scan />
          </button>
          <button
            aria-label={T('Zoom in')}
            className="icon"
            onClick={() => scale(Math.min(1.7, zoom + 0.15))}
          >
            <Plus />
          </button>
          <button
            aria-label={T('Full screen')}
            className="icon"
            onClick={() => expand(!full)}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      </div>
      <div className="net-window">
        <div
          className="network"
          style={{
            width: Math.max(100, 100 * zoom) + '%',
            height: Math.max(100, 100 * zoom) + '%',
            transform: zoom < 1 ? 'scale(' + zoom + ')' : 'none',
          }}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {edges.map(([a, b], i) => {
              const mid = (a.x + b.x) / 2;
              return (
                <path
                  key={i}
                  vectorEffect="non-scaling-stroke"
                  d={
                    'M' +
                    a.x +
                    ' ' +
                    a.y +
                    ' C' +
                    mid +
                    ' ' +
                    a.y +
                    ' ' +
                    mid +
                    ' ' +
                    b.y +
                    ' ' +
                    b.x +
                    ' ' +
                    b.y
                  }
                  className={
                    [a.key, b.key].includes('payment')
                      ? 'money'
                      : a.key === 'mirror'
                        ? 'shared'
                        : ''
                  }
                />
              );
            })}
          </svg>
          {points.map(({ key, label, x, y, icon: Icon, kind, info, src }) => (
            <button
              key={key}
              style={{ left: x + '%', top: y + '%' }}
              className={
                'node ' + kind + (key === 'domain' ? ' primary-node' : '')
              }
              title={label}
              onClick={() =>
                inspect({
                  label,
                  info,
                  src,
                  kind,
                  other: key === 'mirror' ? related : null,
                })
              }
            >
              <span>
                <Icon />
              </span>
              <b>{label}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        {[
          ['domain', 'Domain'],
          ['record', 'Complaint'],
          ['payment', 'Payment'],
          ['server', 'Hosting'],
          ['social', 'Contact'],
        ].map(
          ([kind, word]) =>
            points.some((p) => p.kind === kind) && (
              <span key={kind}>
                <i className={kind} />
                {T(word)}
              </span>
            ),
        )}
      </div>
    </section>
  );
}
