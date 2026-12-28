import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  FileText,
  Download,
  Printer,
  Plus,
  Trash2,
  Eye,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { save } from './io.js';
import {
  initialNotice,
  officerSample,
  recipientSample,
  draftMark,
  letterhead,
  columns,
  ready,
  noticeModel,
  asWord,
} from './notice.mjs';
import './notice.css';

function LinkTable({ rows }) {
  return (
    <table>
      <thead>
        <tr>
          {columns.map((x) => (
            <th key={x}>{x}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((s, i) => (
              <td key={i}>{s}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Sheets({ d }) {
  return [1, 2].map((n) => (
    <div className="paperholder" key={n}>
      <article className="letterpage" data-sheet={n}>
        <div className="paperMark">
          {draftMark}
          <b>{n}</b>
        </div>
        <div className="lettercontent">
          {n === 1 ? (
            <>
              <div className="headings">
                <img
                  src={letterhead.src}
                  alt={letterhead.alt}
                  width={letterhead.size}
                  height={letterhead.size}
                />
                {d.head.map((t, i) => (
                  <div key={i}>{t}</div>
                ))}
              </div>
              <div className="refline">
                <b>Letter No. {d.letter}</b>
                <b>Date &nbsp;{d.date}</b>
              </div>
              <div className="paperTitle">{d.title}</div>
              <div className="party">
                <span>To,</span>
                <strong>{d.recipient}</strong>
              </div>
              <div className="party">
                <span />
                <strong>{d.attention}</strong>
              </div>
              <div className="party">
                <b>Subject</b>
                <div>{d.subject}</div>
              </div>
              <div className="complaintno">
                <b>Complaint Number</b> &nbsp; {d.complaint}
              </div>
              {d.text.map((t, i) => (
                <div className="letterpara" key={i}>
                  <b>{i + 1}.</b>
                  {t}
                </div>
              ))}
              <LinkTable rows={d.rows.slice(0, 2)} />
            </>
          ) : (
            <>
              {d.rows.length > 2 && <LinkTable rows={d.rows.slice(2)} />}
              {d.continuation.map((t, i) => (
                <div className="letterpara follow" key={i}>
                  {t}
                </div>
              ))}
              <div className="signature">
                {d.sign.map((t, i) => (
                  <div key={i}>{t}</div>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="paperfoot">{d.footer}</div>
      </article>
    </div>
  ));
}
export default function Notice({ c, review, evidence, log, drafts }) {
  const [f, set] = useState(
    () => drafts.get(review) || initialNotice(c, review),
  );
  const [panel, choose] = useState(0),
    [zoom, scale] = useState(1),
    [page, number] = useState(1),
    [full, toggle] = useState(false);
  const [failure, error] = useState(''),
    [pending, wait] = useState(false),
    [tooLong, overflow] = useState(false);
  const viewer = useRef(),
    sheet = useRef(),
    editor = useRef();
  const d = noticeModel(c, review, evidence.hash, f);
  const valid = ready(f) && !tooLong;
  const update = (patch) => {
    const next = { ...f, ...patch };
    drafts.set(review, next);
    set(next);
    error('');
    document.getElementById('printable')?.replaceChildren();
  };
  const go = (i) => {
    choose(i);
    editor.current.scrollTop = 0;
  };
  const jump = (n) => {
    number(n);
    const el = viewer.current;
    el.scrollTop = el.querySelectorAll('.paperholder')[n - 1].offsetTop - 16;
  };
  useLayoutEffect(() => {
    const el = viewer.current;
    const size = () => {
      const ratio = Math.min(1, (el.clientWidth - 36) / 794) * zoom;
      el.style.setProperty('--z', String(ratio));
    };
    const observer = new ResizeObserver(size);
    observer.observe(el);
    size();
    return () => observer.disconnect();
  }, [zoom, full]);
  useLayoutEffect(() => {
    let bad = false;
    for (const el of sheet.current.querySelectorAll('.letterpage')) {
      const content = el.querySelector('.lettercontent');
      let size = 17;
      el.style.fontSize = size + 'px';
      while (content.scrollHeight > 930 && size > 13) {
        size -= 0.5;
        el.style.fontSize = size + 'px';
      }
      if (content.scrollHeight > 930) bad = true;
    }
    overflow(bad);
  }, [f]);
  function field(k, name, placeholder = '', maxLength = 70, type = 'text') {
    const Tag = type === 'area' ? 'textarea' : 'input';
    return (
      <label key={k}>
        {name}
        <Tag
          value={f[k]}
          autoComplete="off"
          {...(type === 'area' ? { rows: k === 'to' ? 3 : 4 } : { type })}
          required
          placeholder={placeholder}
          maxLength={maxLength}
          onChange={(e) => update({ [k]: e.target.value })}
        />
      </label>
    );
  }
  const editRow = (index, patch) =>
    update({
      links: f.links.map((r, i) => (index === i ? { ...r, ...patch } : r)),
    });
  async function exportDraft(docx) {
    if (!valid || pending) return;
    wait(true);
    error('');
    try {
      if (docx) {
        const image = await fetch(letterhead.src);
        if (!image.ok) throw Error('Could not load the letterhead emblem.');
        const file = await asWord(d, await image.arrayBuffer());
        if (!viewer.current?.isConnected) return;
        save(file, 'draft-' + c.id + '.docx');
      } else {
        const output = document.getElementById('printable');
        output.replaceChildren(
          ...Array.from(sheet.current.querySelectorAll('.letterpage'), (node) =>
            node.cloneNode(true),
          ),
        );
        await output.querySelector('.headings img').decode();
        if (viewer.current?.isConnected && output.childElementCount)
          window.print();
      }
      log(
        'Training draft export requested · ' + (docx ? 'DOCX' : 'Print / PDF'),
      );
    } catch {
      error('Unable to prepare this draft. Check the fields and try again.');
    } finally {
      wait(false);
    }
  }
  const sections = ['Officer', 'Recipient', 'Notice'];
  const complete = [
    Object.keys(officerSample).every((k) => f[k].trim()) &&
      /^\S+@\S+\.\S+$/.test(f.email) &&
      f.phone.replace(/\D/g, '').length >= 7,
    Object.keys(recipientSample).every((k) => f[k].trim()),
    !!(
      f.letter.trim() &&
      f.subject.trim() &&
      f.date &&
      f.action.trim() &&
      f.grounds.trim() &&
      f.links.every((x) => x.url.trim() && x.remark.trim())
    ),
  ];
  const sectionsIcons = [BadgeCheck, Building2, FileText];
  const Icon = sectionsIcons[panel];
  return (
    <div className={'composer' + (full ? ' focuspaper' : '')}>
      <div className="noticeForm">
        <div className="steps">
          {sections.map((s, i) => (
            <button
              key={s}
              type="button"
              aria-pressed={panel === i}
              onClick={() => go(i)}
            >
              <span>{complete[i] ? '✓' : i + 1}</span>
              {s}
            </button>
          ))}
        </div>
        <div className="inputs" ref={editor}>
          <h3>
            <Icon />
            {
              ['Issuing officer', 'Intermediary details', 'Notice particulars'][
                panel
              ]
            }
          </h3>
          {panel === 0 && (
            <>
              <p>
                Use fictional details for this exercise. The issuing officer may
                differ from the reviewer.
              </p>
              <button
                className="textlink"
                onClick={() =>
                  update(
                    Object.fromEntries(
                      Object.entries({
                        ...officerSample,
                        ...recipientSample,
                      }).filter(([key]) => !f[key].trim()),
                    ),
                  )
                }
              >
                Fill demo officer and recipient <ChevronRight />
              </button>
              {field('name', 'Officer name', 'Full name', 55)}
              {field('rank', 'Rank or designation', 'Inspector of Police', 68)}
              {field('office', 'Department or unit', 'Cyber Crime Wing', 76)}
              {field(
                'address',
                'Office address and PIN code',
                'Street, district, state and PIN',
                135,
                'area',
              )}
              {field('phone', 'Office phone', '+91 00000 00000', 25, 'tel')}
              {field(
                'email',
                'Official email',
                'officer@training.example',
                72,
                'email',
              )}
            </>
          )}
          {panel === 1 && (
            <>
              <p>
                Specify the intermediary and the team responsible for reviewing
                this request.
              </p>
              {field(
                'recipient',
                'Recipient organisation',
                'Company or intermediary',
                72,
              )}
              {field(
                'to',
                'Postal address',
                'Team, street, city and postal code',
                160,
                'area',
              )}
              {field(
                'attention',
                'Attention',
                'Law enforcement response team',
                90,
              )}
            </>
          )}
          {panel === 2 && (
            <>
              <small>
                Complaint {c.id} · {review.category} · {f.template} · Source{' '}
                {f.evidenceRef}
              </small>
              {field('letter', 'Letter number', 'Reference', 55)}
              {field('date', 'Letter date', '', 10, 'date')}
              {field('subject', 'Subject', '', 220, 'area')}
              {field('grounds', 'Grounds for review', '', 600, 'area')}
              <h3>Reported links</h3>
              {f.links.map((r, i) => (
                <div className="urlpair" key={i}>
                  <label>
                    URL {i + 1}
                    <input
                      value={r.url}
                      required
                      maxLength={240}
                      onChange={(e) => editRow(i, { url: e.target.value })}
                    />
                  </label>
                  <label>
                    Remark {i + 1}
                    <input
                      value={r.remark}
                      required
                      maxLength={65}
                      onChange={(e) => editRow(i, { remark: e.target.value })}
                    />
                  </label>
                  {f.links.length > 1 && (
                    <button
                      className="icon"
                      aria-label={'Remove link ' + (i + 1)}
                      onClick={() =>
                        update({ links: f.links.filter((_, n) => n !== i) })
                      }
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              ))}
              {f.links.length < 5 && (
                <button
                  className="textlink"
                  onClick={() =>
                    update({
                      links: [
                        ...f.links,
                        { url: '', remark: 'Review reported content' },
                      ],
                    })
                  }
                >
                  <Plus />
                  Add link
                </button>
              )}
              {field('action', 'Requested action', '', 360, 'area')}
            </>
          )}
        </div>
        <div className="formEnd">
          {panel > 0 && (
            <button className="btn" onClick={() => go(panel - 1)}>
              <ChevronLeft />
              Back
            </button>
          )}
          <button
            className="btn main"
            onClick={() => (panel < 2 ? go(panel + 1) : toggle(true))}
          >
            {panel === 0
              ? 'Next · Recipient'
              : panel === 1
                ? 'Next · Notice'
                : 'Preview notice'}
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="previewPane">
        <div className="paperbar">
          <button className="textlink" onClick={() => toggle(!full)}>
            {full ? (
              <>
                <ChevronLeft />
                Edit details
              </>
            ) : (
              <>
                <Eye />
                Live preview
              </>
            )}
          </button>
          <div className="flex tight">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => jump(1)}
            >
              <ChevronLeft />
            </button>
            <b>{page} / 2</b>
            <button
              className="icon"
              aria-label="Next page"
              disabled={page === 2}
              onClick={() => jump(2)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="flex tight">
            <button
              aria-label="Reduce preview"
              className="icon"
              onClick={() => scale(Math.max(0.6, zoom - 0.2))}
            >
              <ZoomOut />
            </button>
            <button
              className="icon"
              aria-label="Enlarge preview"
              onClick={() => scale(Math.min(2, zoom + 0.2))}
            >
              <ZoomIn />
            </button>
          </div>
        </div>
        <div
          ref={viewer}
          className="paperscroll"
          onScroll={(e) => {
            const v = e.currentTarget;
            number(
              v.scrollTop + v.clientHeight * 0.45 >=
                v.querySelectorAll('.paperholder')[1].offsetTop
                ? 2
                : 1,
            );
          }}
        >
          <div ref={sheet}>
            <Sheets d={d} />
          </div>
        </div>
        <div className="exportBar">
          <small role="status">
            {failure ||
              (tooLong
                ? 'Shorten the text or link list to fit two pages.'
                : valid
                  ? 'Unsigned draft · No delivery'
                  : !complete[0]
                    ? 'Complete officer details'
                    : !complete[1]
                      ? 'Complete recipient details'
                      : 'Check the date, URLs and required fields.')}
          </small>
          <button
            disabled={!valid || pending}
            className="btn"
            onClick={() => exportDraft(true)}
          >
            <Download />
            DOCX
          </button>
          <button
            disabled={!valid || pending}
            className="btn main"
            onClick={() => exportDraft(false)}
          >
            <Printer />
            Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
}
