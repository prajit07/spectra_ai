import Papa from 'papaparse';
import QR from 'qrcode';
import { parseRows, eligibleForDraft } from './engine.mjs';
export function save(blob, name) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
const escapeFormula = (s) =>
  typeof s === 'string' && /^[\s]*[=+@-]/.test(s) ? "'" + s : s;
export function csv(rows, name) {
  const safe = rows.map((item) =>
    Object.fromEntries(
      Object.entries(item).map(([k, v]) => [k, escapeFormula(v)]),
    ),
  );
  save(
    new Blob(['\ufeff', Papa.unparse(safe)], {
      type: 'text/csv;charset=utf-8',
    }),
    name + '.csv',
  );
}
export async function importCases(file, existing) {
  if (!file || file.size > 5 * 1024 * 1024)
    throw Error('Choose a CSV or XLSX under 5 MiB.');
  let rows = [];
  if (/\.xlsx$/i.test(file.name)) {
    const { default: Excel } = await import('exceljs');
    const book = new Excel.Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    const sheet = book.worksheets[0];
    if (!sheet || sheet.rowCount > 2001 || sheet.columnCount > 80)
      throw Error('Check the worksheet size.');
    const keys = sheet.getRow(1).values;
    sheet.eachRow((row, i) => {
      if (i > 1)
        rows.push(
          Object.fromEntries(
            keys.slice(1).map((k, j) => [String(k), row.getCell(j + 1).text]),
          ),
        );
    });
  } else {
    const parsed = Papa.parse(await file.text(), {
      header: true,
      skipEmptyLines: 'greedy',
    });
    if (parsed.errors.length)
      throw Error('Check separators, quotes and column counts.');
    rows = parsed.data;
  }
  return parseRows(rows, existing);
}
export async function workbook(rows, name) {
  const { default: Excel } = await import('exceljs');
  const book = new Excel.Workbook(),
    sheet = book.addWorksheet('Investigations');
  sheet.columns = Object.keys(rows[0]).map((key) => ({
    header: key,
    key,
    width: 25,
  }));
  rows.forEach((row) => sheet.addRow(row));
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  save(new Blob([await book.xlsx.writeBuffer()]), name + '.xlsx');
}
export function records(cases, reviews, monitor = {}) {
  return cases.map((c) => {
    const d = reviews[c.id];
    return {
      'Complaint ID': c.id,
      URL: c.url,
      'Final URL': c.final,
      Domain: c.domain || '—',
      'Website type': c.site?.kind || 'Unknown',
      'Website name': c.site?.title || 'Unknown',
      'AI fraud type': c.model.name,
      'Domain age in days': c.age ?? 'Unknown',
      'Related complaints': c.linked.join(', '),
      'Reported URLs': c.fields.urls.join(' '),
      'All domains': c.fields.domains.join(' '),
      'Capture status':
        c.site?.denied || (c.site?.page ? 'Simulated HTTP 200' : 'No snapshot'),
      'Original UPI': c.site?.upi || '',
      'Updated UPI': monitor[c.id] ? c.site?.changed : '',
      'Change detected': monitor[c.id] || '',
      'Payment flag count': c.payment.hits.length,
      'Website flag count': c.risk.hits.length,
      'Reviewed type': d?.category || '—',
      'Model score': c.model.confidence ?? '—',
      'List status': c.site?.status || 'Unknown',
      'List source': c.site ? 'Training register' : 'Unavailable',
      'Registration date': c.site?.created || '—',
      Hosting: c.site?.host || '—',
      IP: c.site?.ip || '—',
      'Payment mode': c.modes.join(', ') || 'Unknown',
      'Payment gateway': c.site?.target || 'Unknown',
      'Payment IDs': c.ids.join(', '),
      'Anonymous transfer': 'Unknown',
      'Suspicious payment': c.payment.hits.length ? 'Review' : 'Unknown',
      'Payment flags': c.payment.hits.map((h) => h.name).join(', '),
      'Payment score': c.payment.value ?? '—',
      'Website flags': c.risk.hits.map((h) => h.name).join(', '),
      'Applicable checks': c.risk.available,
      'Flag percentage': c.risk.percent ?? '—',
      'Website score': c.risk.value ?? '—',
      Priority: c.level,
      'Evidence available': c.site?.page ? 'Synthetic capture' : 'No',
      'Capture time': c.site?.time || '—',
      Verification: d?.status || 'Pending',
      Remarks: d?.notes || '',
      'Verified flags': d?.flags.join(', ') || '',
      Reviewer: d?.reviewer || '',
      'Next action': monitor[c.id]
        ? 'Collect updated evidence'
        : eligibleForDraft(c, d, !!c.site?.page)
          ? 'Review evidence for draft'
          : d?.status === 'Rejected'
            ? 'Close'
            : 'Verify',
    };
  });
}
export async function sha(blob) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await blob.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('');
}
export async function capture(c) {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 580;
  const x = canvas.getContext('2d');
  function fill(color, l, t, w, h) {
    x.fillStyle = color;
    x.fillRect(l, t, w, h);
  }
  function line(t, y, size, color = '#142c42', left = 48) {
    x.font = '600 ' + size + 'px Arial';
    x.fillStyle = color;
    x.fillText(t, left, y, 900);
  }
  fill('#f1f6fa', 0, 0, 1000, 580);
  fill('#11293d', 0, 0, 1000, 76);
  line(c.domain, 49, 27, '#fff');
  line('SYNTHETIC CAPTURE', 47, 18, '#94f5dd', 730);
  fill('#fff', 30, 100, 940, 435);
  line(c.site.title, 175, 45);
  const words = c.site.page.split(' ');
  let row = '',
    y = 238;
  for (const w of words) {
    if ((row + w).length > 38) {
      line(row, y, 25);
      y += 39;
      row = '';
    }
    row += w + ' ';
  }
  line(row, y, 25);
  if (c.site.upi) {
    line('UPI ID', 403, 19, '#546474');
    x.font = '42px monospace';
    x.fillStyle = '#003b36';
    x.fillText(c.site.upi, 48, 458);
  }
  if (c.site.qr) {
    const qr = await QR.toCanvas(
      'upi://pay?pa=' + encodeURIComponent(c.site.upi) + '&pn=DEMO&cu=INR',
      { width: 245, margin: 3 },
    );
    x.drawImage(qr, 685, 188);
    line('Demo QR', 465, 20, '#536577', 758);
  }
  line('Training evidence    /    ' + c.site.time, 562, 18, '#546474');
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  return {
    blob,
    hash: await sha(blob),
    src: canvas.toDataURL(),
    name: c.domain + '.png',
  };
}
export async function readImage(blob, lang, notify) {
  const [{ createWorker }, { default: jsQR }] = await Promise.all([
    import('tesseract.js'),
    import('jsqr'),
  ]);
  const image = await createImageBitmap(blob);
  if (image.width * image.height > 16000000) {
    image.close();
    throw Error('Image exceeds 16 megapixels.');
  }
  const cv = document.createElement('canvas');
  cv.width = image.width;
  cv.height = image.height;
  const ctx = cv.getContext('2d');
  ctx.drawImage(image, 0, 0);
  image.close();
  const code = jsQR(
    ctx.getImageData(0, 0, cv.width, cv.height).data,
    cv.width,
    cv.height,
  );
  // Suppress the QR pattern only on the working copy. Hash the original bytes.
  if (code) {
    const corners = [
      'topLeftCorner',
      'topRightCorner',
      'bottomRightCorner',
      'bottomLeftCorner',
    ].map((k) => code.location[k]);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    corners.forEach(({ x, y }) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const base = location.origin + '/ocr';
  const worker = await createWorker(lang === 'eng' ? 'eng' : ['eng', lang], 1, {
    workerPath: base + '/worker.min.js',
    corePath: base,
    langPath: base,
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === 'recognizing text') notify(Math.round(m.progress * 100));
    },
  });
  try {
    const { data } = await worker.recognize(cv);
    const qr = code?.data || '';
    const pa = /^upi:\/\/pay\?/i.test(qr)
      ? new URLSearchParams(qr.slice(qr.indexOf('?') + 1)).get('pa')
      : null;
    const matches = pa
      ? data.text.toLowerCase().includes(pa.toLowerCase())
      : null;
    return {
      text: data.text,
      confidence: data.confidence,
      qr,
      pa,
      matches,
      hash: await sha(blob),
    };
  } finally {
    await worker.terminate();
  }
}
export function noticeLines(c, review, hash) {
  if (!eligibleForDraft(c, review, hash))
    throw Error('Confirm the classification and capture first.');
  const context = {
    'Investment fraud':
      'Please review the investment claims and payment instructions.',
    'Recruitment fraud':
      'Please review the recruitment and advance fee representations.',
    Phishing: 'Please review the reported request for credentials.',
    'Loan fraud':
      'Please review the loan representations and payment instructions.',
    'Shopping fraud':
      'Please review the storefront and payment representations.',
    Impersonation: 'Please assess the representations of identity.',
  };
  return [
    'DRAFT  /  TRAINING EXERCISE ONLY',
    'SPECTRA AI   •   ' + c.id,
    'Section 79(3)(b) review template',
    'To the authorized intermediary review team,',
    'An investigator has flagged the following synthetic record for review. ' +
      (context[review.category] || 'Please review the reported content.'),
    'Reported location  ' + c.url,
    'Captured location  ' + c.final,
    'Capture time  ' + c.site.time,
    'Officer classification  ' + review.category,
    'Confirmed observations  ' + review.flags.join(', '),
    'Capture SHA-256  ' + hash,
    'Reviewer  ' + review.reviewer,
    'Recorded on  ' + review.time,
    'Remarks  ' + review.notes,
    'The competent authority must review jurisdiction, legal grounds, scope and the enclosed evidence before any action. This example has no legal effect. No notice has been sent.',
  ];
}
export async function notice(c, review, hash, format) {
  const lines = noticeLines(c, review, hash);
  if (format === 'docx') {
    const { Document, Paragraph, TextRun, Packer } = await import('docx');
    const doc = new Document({
      sections: [
        {
          children: lines.map(
            (text, i) =>
              new Paragraph({
                spacing: { after: 220 },
                children: [
                  new TextRun({ text, bold: i < 3, size: i < 3 ? 30 : 23 }),
                ],
              }),
          ),
        },
      ],
    });
    save(await Packer.toBlob(doc), 'draft-' + c.id + '.docx');
  } else {
    // Browser PDF printing preserves installed Indic fonts.
    const box = document.getElementById('printable');
    box.replaceChildren(
      ...lines.map((text, i) => {
        const el = document.createElement(i === 0 ? 'h1' : 'p');
        el.textContent = text;
        return el;
      }),
    );
    window.print();
  }
}
