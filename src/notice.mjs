import { eligibleForDraft } from './engine.mjs';

export const officerSample = {
  name: 'A. Kavya',
  rank: 'Inspector of Police',
  office: 'Cyber Crime Wing, Training Division',
  address: 'Training Headquarters, Example Road, Chennai, Tamil Nadu 600000',
  phone: '+91 00000 00000',
  email: 'officer@training.example',
};
export const recipientSample = {
  recipient: 'Example Hosting Services',
  to: 'c/o Trust & Safety, Legal Policy\n100 Example Street\nChennai, Tamil Nadu 600000',
  attention: 'Law Enforcement Response Team',
};
export function templateFor(category) {
  const templates = {
    'Investment fraud':
      'Review the reported return claims and investment payment instructions.',
    'Recruitment fraud':
      'Review the reported job advertisement and recruitment fee request.',
    'Shopping fraud':
      'Review the seller listing and the reported order or delivery discrepancy.',
    'Loan fraud':
      'Review the loan offer and any advance processing fee request.',
    Impersonation:
      'Compare the reported account with the claimed identity and its contact details.',
    Phishing:
      'Review the reported identity claims and requests for sensitive information.',
  };
  return {
    version: 'TRAINING-v2',
    text: Object.hasOwn(templates, category)
      ? templates[category]
      : 'Examine the specific conduct documented by the reviewing officer.',
  };
}
export function initialNotice(c, r) {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return {
    name: '',
    rank: '',
    office: '',
    address: '',
    phone: '',
    email: '',
    recipient: '',
    to: '',
    attention: '',
    date,
    letter: 'TRAINING/' + c.id + '/' + date.slice(0, 4),
    subject:
      'Request for review of reported online content relating to ' +
      r.category.toLowerCase() +
      ' on ' +
      c.domain,
    action:
      'Please review the listed content, preserve relevant records and report the outcome to the issuing office. Identify any additional information required for your review.',
    grounds: templateFor(r.category).text + ' ' + r.notes,
    template: templateFor(r.category).version,
    evidenceRef: c.observation?.reference || c.id,
    links: [...new Set([c.url, c.final].filter((s) => s && s !== '—'))].map(
      (url) => ({ url, remark: 'Review reported content' }),
    ),
  };
}
export const noticeTitle =
  '(Notice under Section 79(3)(b) of the Information Technology Act, 2000)';
export const draftMark = 'TRAINING DRAFT   /   UNSIGNED   /   NOT FOR ISSUE';
export const letterhead = {
  src: new URL('./assets/notice-emblem.png', import.meta.url).href,
  alt: 'Tamil Nadu Police Cyber Crime Wing emblem',
  size: 84,
};
export function ready(form) {
  const required = [
    'name',
    'rank',
    'office',
    'address',
    'phone',
    'email',
    'recipient',
    'to',
    'attention',
    'letter',
    'subject',
    'date',
    'grounds',
    'template',
    'evidenceRef',
    'action',
  ];
  return (
    required.every((k) => !!form[k]?.trim()) &&
    /^\S+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) &&
    /^[+()\d .-]{7,25}$/.test(form.phone) &&
    form.phone.replace(/\D/g, '').length >= 7 &&
    /^\d{4}-\d\d-\d\d$/.test(form.date) &&
    form.links.length > 0 &&
    form.links.length <= 5 &&
    form.links.every(({ url, remark }) => {
      try {
        return (
          /^https?:$/i.test(
            new URL(url.includes('://') ? url : 'https://' + url).protocol,
          ) &&
          !/[\s<>]/.test(url) &&
          !!remark.trim()
        );
      } catch {
        return false;
      }
    })
  );
}
export function noticeModel(c, r, hash, f) {
  if (!eligibleForDraft(c, r, hash))
    throw Error('First confirm the case and evidence.');
  const get = (key, label) => f[key]?.trim() || '[' + label + ']';
  const officer = get('name', 'Issuing officer'),
    rank = get('rank', 'Rank / designation'),
    office = get('office', 'Issuing office');
  const contact =
    'Phone No. ' +
    get('phone', 'Telephone') +
    '     Email  ' +
    get('email', 'Official email');
  const recipient = get('recipient', 'Intermediary');
  return {
    head: [office, get('address', 'Office address and PIN code'), contact],
    letter: get('letter', 'Reference number'),
    date: f.date ? f.date.split('-').reverse().join('/') : '[Date]',
    title: noticeTitle,
    recipient: recipient + '\n' + get('to', 'Recipient address'),
    attention: 'Attention  ' + get('attention', 'Designated team'),
    subject: get('subject', 'Subject'),
    complaint: c.id + '  ·  ' + office,
    text: [
      'With reference to the complaint cited above, the reporting party has identified content associated with ' +
        c.domain +
        '. The matter was reviewed under the category of ' +
        r.category.toLowerCase() +
        '. The following observations were recorded for review. ' +
        get('grounds', 'Officer observations'),
      'The locations listed below are submitted to ' +
        recipient +
        ' for examination. The scope of this request is limited to the specified material and the remarks against each entry.',
    ],
    rows: f.links.map((link, i) => [
      String(i + 1),
      link.url || '[URL]',
      link.remark || '[Remark]',
    ]),
    continuation: [
      'I, ' +
        officer +
        ', ' +
        rank +
        ', submit this draft on behalf of ' +
        office +
        ' for review in connection with complaint ' +
        c.id +
        '.',
      'The investigator recorded the following observations after examining the material in this case. ' +
        r.flags.join('. ') +
        '. These observations require independent assessment. They do not establish identity or liability.',
      'AND WHEREAS the reported content may be hosted or made available through ' +
        recipient +
        ', the designated team is requested to check the specific locations identified in this reference.',
      'AND THEREFORE, the proposed action is as follows.',
      get('action', 'Requested action'),
      'Please quote the letter and complaint numbers in any response to ' +
        get('email', 'Official email') +
        '. If the listed material is unavailable, please indicate the outcome of your review.',
    ],
    sign: ['(' + officer + ')', rank, office],
    footer:
      'Synthetic case · Requires review of authority, legal grounds and scope. No notice has been issued.',
  };
}
export const columns = ['Sr. No.', 'PROBLEMATIC LINK', 'REMARK'];
export async function asWord(d, emblemBytes) {
  const {
    Document,
    Paragraph,
    ImageRun,
    TextRun,
    Table,
    TableRow,
    TableCell,
    WidthType,
    AlignmentType: A,
    Packer,
    PageBreak,
    BorderStyle,
  } = await import('docx');
  const p = (text, options = {}) => {
    const {
      size = 24,
      bold = false,
      align = A.JUSTIFIED,
      before = 0,
      after = 205,
      underline = false,
      indent = 0,
    } = options;
    return new Paragraph({
      alignment: align,
      spacing: { before, after, line: 290 },
      indent: { left: indent },
      children: String(text)
        .split('\n')
        .map(
          (line, i) =>
            new TextRun({
              text: line,
              bold,
              size,
              font: 'Times New Roman',
              break: i ? 1 : 0,
              ...(underline ? { underline: {} } : {}),
            }),
        ),
    });
  };
  const center = { align: A.CENTER, bold: true, after: 10 };
  const table = (rows, widths, lined = false) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      ...(!lined
        ? {
            borders: Object.fromEntries(
              [
                'top',
                'right',
                'left',
                'bottom',
                'insideHorizontal',
                'insideVertical',
              ].map((k) => [
                k,
                { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              ]),
            ),
          }
        : {}),
      rows: rows.map(
        (row, r) =>
          new TableRow({
            cantSplit: true,
            children: row.map(
              (s, i) =>
                new TableCell({
                  width: { type: WidthType.PERCENTAGE, size: widths[i] },
                  margins: { top: 90, bottom: 90, left: 55, right: 55 },
                  children: [
                    p(s, {
                      align: A.LEFT,
                      after: 0,
                      size: lined ? 20 : 22,
                      bold: lined ? r === 0 : i === 0 || r < 2,
                    }),
                  ],
                }),
            ),
          }),
      ),
    });
  const links = (arr) => table([columns, ...arr], [8, 66, 26], true);
  const mark = (n) =>
    p(n + '     ·     ' + draftMark, { ...center, size: 18, after: 180 });
  const first = [
    mark(1),
    new Paragraph({
      alignment: A.CENTER,
      spacing: { before: 0, after: 90 },
      keepNext: true,
      children: [
        new ImageRun({
          type: 'png',
          data: emblemBytes,
          transformation: { width: letterhead.size, height: letterhead.size },
          altText: { name: letterhead.alt, description: letterhead.alt },
        }),
      ],
    }),
    ...d.head.map((t) => p(t, center)),
    table([['Letter No. ' + d.letter, 'Date  ' + d.date]], [68, 32], true),
    p(d.title, { ...center, underline: true, before: 170, after: 180 }),
    table(
      [
        ['To,', d.recipient],
        ['', d.attention],
        ['Subject', d.subject],
      ],
      [16, 84],
    ),
    p('Complaint Number   ' + d.complaint, { bold: true, before: 120 }),
    ...d.text.map((t, i) => p(i + 1 + '.      ' + t)),
    links(d.rows.slice(0, 2)),
  ];
  const second = [
    new Paragraph({ children: [new PageBreak()] }),
    mark(2),
    ...(d.rows.length > 2 ? [links(d.rows.slice(2))] : []),
    ...d.continuation.map((t, i) => p(t, { before: i === 0 ? 165 : 0 })),
    p('________________________', { align: A.RIGHT, before: 380, after: 30 }),
    ...d.sign.map((t) => p(t, { ...center, align: A.RIGHT })),
    p(d.footer, { size: 17, before: 200, align: A.CENTER }),
  ];
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { left: 1220, right: 1220, top: 1120, bottom: 1040 },
          },
        },
        children: [...first, ...second],
      },
    ],
  });
  return Packer.toBlob(doc);
}
