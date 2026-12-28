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
    const d = reviews[c.id],
      o = c.observation || {};
    const listed =
      c.reputation.status === 'Listed' || c.localSources.length > 0;

    return {
      'Complaint ID': c.parent || c.id,
      'Assessment ID': c.id,
      'Source file': c.fileName || c.source,
      'Import SHA-256': c.fileHash || '',
      'Source date': c.date,
      'Imported at': c.importedAt || '',
      'Original narrative': c.text,
      'Suspect details': c.suspect || '',
      'Unassigned complaint warning': c.unassignedVoucher
        ? 'Verify gift card request'
        : '',
      'Payment flag percentage': c.payment.percent ?? '—',
      'Payment applicable checks': c.payment.available,
      'Changes since previous observation': JSON.stringify(o.changes || {}),
      'Payment ID changes': o.paymentChanges ?? '',
      ...Object.fromEntries(
        [
          'asn',
          'cdn',
          'ns',
          'mx',
          'registrar',
          'expiry',
          'contact',
          'legal',
          'tls',
          'valid',
          'redirects',
          'forms',
          'elements',
          'ledger',
        ].map((k) => [k, o[k] || 'Unknown']),
      ),
      'Local status': o.state || c.site?.status || 'Unknown',
      'Blacklist status':
        listed || o.state === 'Blacklisted'
          ? 'Yes'
          : c.reputation.status === 'No match'
            ? 'No match in checked source'
            : 'Unknown',
      'Blacklist source':
        [
          ...c.localSources,
          ...(c.reputation.status === 'Listed' ? [c.reputation.source] : []),
          ...(o.state === 'Blacklisted' ? [o.reference] : []),
        ].join(', ') || '—',
      'Policy version': c.policyVersion,
      'Observation reference': o.reference || '',
      'Observation details': c.observation ? JSON.stringify(o) : '',
      'Website coverage': c.risk.available + '/' + c.risk.rules.length,
      'Payment coverage': c.payment.available + '/' + c.payment.rules.length,
      'Payment verification': d?.paymentStatus || 'Pending',
      'Payment reasons': c.payment.hits.map((v) => v.reason).join(' | '),
      'Website reasons': c.risk.hits.map((v) => v.reason).join(' | '),
      'Gateway domain': o.gateway || c.site?.target || 'Unknown',
      'Gateway authorisation': o.answers?.unauthorised
        ? 'Reported unauthorised'
        : 'Requires verification',
      'Beneficiary visibility': o.beneficiary
        ? 'Visible, unverified'
        : 'Unknown',
      'Source SHA-256': o.hash || '',
      'Assessment date': d?.time || '',
      'Platform accounts': c.fields.accounts.join(', '),
      URL: c.url,
      'Final URL': o.final || c.final,
      Domain: c.domain || '—',
      'Website type': c.websiteType,
      'Website name': o.title || c.site?.title || 'Unknown',
      'AI fraud type': c.model.name,
      'Domain age in days': c.age ?? 'Unknown',
      'Related complaints': c.linked.join(', '),
      'Reported URLs': c.fields.urls.join(' '),
      'All domains': c.fields.domains.join(' '),
      'Capture status':
        o.status ||
        c.site?.denied ||
        (c.site?.page ? 'Simulated HTTP 200' : 'No snapshot'),
      'Original UPI': c.site?.upi || '',
      'Updated UPI': monitor[c.id] ? c.site?.changed : '',
      'Change detected': monitor[c.id] || '',
      'Payment flag count': c.payment.hits.length,
      'Website flag count': c.risk.hits.length,
      'Reviewed type': d?.category || '—',
      'Model score': c.model.confidence ?? '—',
      'Public database': c.reputation.source,
      'Database URL': c.reputation.sourceUrl,
      'Public list status': c.reputation.status,
      'Domains checked against list': c.reputation.fetchedAt
        ? c.reputation.domains.join(', ')
        : '',
      'Public list reason': c.reputation.reason,
      'Public list matches': c.reputation.matches
        .map(
          (m) =>
            m.observed +
            ' → ' +
            m.listedDomain +
            ' · ' +
            m.kind +
            ' · #' +
            m.recordId +
            ' · ' +
            m.listedAt,
        )
        .join(' | '),
      'List fetched (UTC)': c.reputation.fetchedAt || '',
      'Training reason': c.site?.why || '',
      'Training status': c.site?.status || 'Unknown',
      'Training source': c.site ? 'Training register' : 'Unavailable',
      'Registration date': o.created || c.site?.created || '—',
      Hosting: o.host || c.site?.host || '—',
      IP: o.ip || c.site?.ip || '—',
      'Payment mode': c.modes.join(', ') || 'Unknown',
      'Payment gateway': o.provider || 'Unknown',
      'Payment IDs': c.ids.join(', '),
      'Anonymous transfer': c.anonymous,
      'Suspicious payment': c.suspicious,
      'Payment flags': c.payment.hits.map((h) => h.name).join(', '),
      'Payment score': c.payment.value ?? '—',
      'Website flags': c.risk.hits.map((h) => h.name).join(', '),
      'Applicable checks': c.risk.available,
      'Flag percentage': c.risk.percent ?? '—',
      'Website score': c.risk.value ?? '—',
      Priority: c.level,
      'Evidence available': o.reference
        ? 'Observation reference'
        : c.site?.page
          ? 'Synthetic capture'
          : 'No',
      'Capture time': o.captureTime || c.site?.time || '—',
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
