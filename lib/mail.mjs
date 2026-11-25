// Saved e-mails (.eml, the "Download message" / "원본 저장" file of Gmail, Naver Mail, Outlook) -> text + attachments.
// The mail is data. Nothing in it is ever followed as an instruction.
import {decodeText} from './parse.mjs';

function decodeBytes(buf, charset) {
  const cs = String(charset || 'utf-8').toLowerCase().replace(/^ks_c_5601-1987$|^cp949$|^x-windows-949$|^ms949$/, 'euc-kr');
  try { return new TextDecoder(cs).decode(buf); } catch { return decodeText(buf); }
}
function qp(s) {
  const bytes = [];
  const t = s.replace(/=\r?\n/g, '');
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '=' && /^[0-9A-F]{2}$/i.test(t.slice(i + 1, i + 3))) { bytes.push(parseInt(t.slice(i + 1, i + 3), 16)); i += 2; }
    else bytes.push(...Buffer.from(t[i], 'utf8'));
  }
  return Buffer.from(bytes);
}
// =?UTF-8?B?...?= and =?EUC-KR?Q?...?=
export function decodeWords(s) {
  return String(s || '').replace(/\?=\s+=\?/g, '?==?').replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, cs, enc, data) => {
    const buf = enc.toUpperCase() === 'B' ? Buffer.from(data, 'base64') : qp(data.replace(/_/g, ' '));
    return decodeBytes(buf, cs);
  });
}

// headers were read byte-for-byte (latin1); 8-bit UTF-8 or EUC-KR header text is turned back into real letters
function rawHeader(s) {
  if (!/[\x80-\xff]/.test(s)) return s;
  const b = Buffer.from(s, 'binary');
  const u = b.toString('utf8');
  return u.includes('\ufffd') ? decodeText(b) : u;
}

function splitHeaders(raw) {
  const i = raw.search(/\r?\n\r?\n/);
  const head = i < 0 ? raw : raw.slice(0, i);
  const body = i < 0 ? '' : raw.slice(i).replace(/^\r?\n\r?\n/, '');
  const headers = {};
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const m = /^([\w-]+):\s*(.*)$/.exec(line);
    if (m) { const k = m[1].toLowerCase(); const v = rawHeader(m[2]); headers[k] = headers[k] ? headers[k] + ', ' + v : v; }
  }
  return {headers, body};
}
const pct = (s) => { const out = []; for (let i = 0; i < s.length; i++) { if (s[i] === '%' && /^[0-9a-f]{2}$/i.test(s.slice(i + 1, i + 3))) { out.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; } else out.push(...Buffer.from(s[i], 'utf8')); } return Buffer.from(out); };
const param = (h, name) => {
  const star = new RegExp(`${name}\\*=([^;]+)`, 'i').exec(h || '');
  if (star) { const v = star[1].trim().replace(/^"|"$/g, ''); const m = /^([^']*)'[^']*'(.*)$/.exec(v); return m ? decodeBytes(pct(m[2]), m[1] || 'utf-8') : pct(v).toString('utf8'); }
  const m = new RegExp(`${name}="?([^";]+)"?`, 'i').exec(h || '');
  return m ? decodeWords(m[1].trim()) : '';
};

export function htmlToText(html) {
  return String(html)
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d|table)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, '\t')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/[ \t ]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

function walkPart(raw, out) {
  const {headers, body} = splitHeaders(raw);
  const ct = headers['content-type'] || 'text/plain';
  const boundary = param(ct, 'boundary');
  if (/^multipart\//i.test(ct) && boundary) {
    const parts = body.split(new RegExp(`\\r?\\n?--${boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:--)?[ \\t]*(?:\\r?\\n|$)`));
    for (const p of parts.slice(1)) if (p.trim() && !/^--/.test(p.trim())) walkPart(p, out);
    return;
  }
  const enc = (headers['content-transfer-encoding'] || '').toLowerCase().trim();
  const bytes = enc === 'base64' ? Buffer.from(body.replace(/\s+/g, ''), 'base64') : enc === 'quoted-printable' ? qp(body) : Buffer.from(body, 'binary');
  const disp = headers['content-disposition'] || '';
  const filename = param(disp, 'filename') || param(ct, 'name');
  if (/^attachment/i.test(disp) || (filename && !/^text\/(plain|html)/i.test(ct))) {
    out.attachments.push({filename: filename || 'attachment.bin', type: ct.split(';')[0].trim().toLowerCase(), data: bytes});
    return;
  }
  const text = decodeBytes(bytes, param(ct, 'charset') || 'utf-8');
  if (/^text\/html/i.test(ct)) out.html.push(text);
  else if (/^text\//i.test(ct)) out.text.push(text);
}

export function parseEml(buf) {
  const raw = Buffer.isBuffer(buf) ? buf.toString('binary') : String(buf);
  const {headers} = splitHeaders(raw);
  const out = {text: [], html: [], attachments: []};
  walkPart(raw, out);
  const from = decodeWords(headers.from || '');
  const fromName = (/^\s*"?([^"<]*?)"?\s*</.exec(from) || [])[1]?.trim() || '';
  const fromAddr = ((/<([^>]+)>/.exec(from) || [])[1] || from).trim().toLowerCase();
  const date = headers.date ? new Date(headers.date) : null;
  // the date as the sender's own calendar shows it (a mail at 00:30 KST is that day, not the day before in UTC)
  const off = /([+-])(\d{2})(\d{2})\s*(\(|$)/.exec(headers.date || '');
  const shift = off ? (off[1] === '-' ? -1 : 1) * (+off[2] * 60 + +off[3]) * 60000 : 9 * 3600000;
  const plain = out.text.join('\n').trim();
  return {
    subject: decodeWords(headers.subject || '').trim(),
    from, fromName, fromAddr, fromDomain: fromAddr.split('@')[1] || '',
    date: date && !Number.isNaN(+date) ? new Date(+date + shift).toISOString().slice(0, 10) : null,
    text: plain.length > 40 ? plain : htmlToText(out.html.join('\n')) || plain,
    attachments: out.attachments,
  };
}
