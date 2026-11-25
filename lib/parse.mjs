// Small parsers: text files in UTF-8 or EUC-KR (Korean bank and card exports), CSV, dates, money, and masking.

// Korean banks and card companies often export CSV in EUC-KR (CP949). Try UTF-8 first, then EUC-KR.
export function decodeText(buf) {
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return buf.subarray(3).toString('utf8');
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf.subarray(2));
  const utf = new TextDecoder('utf-8', {fatal: false}).decode(buf);
  if (!utf.includes('�')) return utf;
  try { return new TextDecoder('euc-kr').decode(buf); } catch { return utf; }
}

// RFC 4180 CSV (quotes, commas and new lines inside quotes). Also reads tab-separated text.
export function parseCSV(text) {
  const first = text.split(/\r?\n/, 1)[0] || '';
  const bare = first.replace(/"[^"]*"/g, '');
  const sep = (bare.match(/\t/g) || []).length > (bare.match(/,/g) || []).length ? '\t' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ''));
}

export function toCSV(rows) {
  return '﻿' + rows.map((r) => r.map((c) => {
    let s = c === null || c === undefined ? '' : String(c);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d[\d,]*(\.\d+)?$/.test(s)) s = "'" + s; // spreadsheet formula guard
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',')).join('\r\n') + '\r\n';
}

const p2 = (n) => String(n).padStart(2, '0');
// '2026.10.03', '2026-10-03 14:22', '20261003', '2026/10/03', '26.10.03', 'Oct 3, 2026', '3 Oct 2026', '10/03/2026' (US)
const MON = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12};
export function parseDate(s, {year} = {}) {
  if (s === null || s === undefined) return null;
  const t = String(s).trim();
  if (!t) return null;
  let m;
  const ok = (y, mo, d) => { if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null; const dt = new Date(Date.UTC(y, mo - 1, d)); return dt.getUTCMonth() === mo - 1 ? `${y}-${p2(mo)}-${p2(d)}` : null; };
  if ((m = /^(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/.exec(t))) return ok(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{4})(\d{2})(\d{2})(?:\D|$)/.exec(t))) return ok(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:\D|$)/.exec(t)) && +m[1] > 12) return ok(2000 + +m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})/.exec(t))) return ok(+m[3], +m[1], +m[2]);
  if ((m = /([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(t)) && MON[m[1].toLowerCase()]) return ok(+m[3], MON[m[1].toLowerCase()], +m[2]);
  if ((m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/.exec(t)) && MON[m[2].toLowerCase()]) return ok(+m[3], MON[m[2].toLowerCase()], +m[1]);
  if (year && (m = /^(\d{1,2})[.\-/](\d{1,2})(?:\D|$)/.exec(t))) return ok(year, +m[1], +m[2]);
  if (/^\d{5}(\.\d+)?$/.test(t)) { // Excel serial
    const d = new Date(Math.round((+t - 25569) * 86400000));
    return ok(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return null;
}

const CUR = [['₩', 'KRW'], ['원', 'KRW'], ['KRW', 'KRW'], ['US$', 'USD'], ['USD', 'USD'], ['$', 'USD'], ['€', 'EUR'], ['EUR', 'EUR'], ['£', 'GBP'], ['GBP', 'GBP'], ['¥', 'JPY'], ['JPY', 'JPY'], ['円', 'JPY'], ['CAD', 'CAD'], ['AUD', 'AUD'], ['SGD', 'SGD'], ['HKD', 'HKD']];
// '1,234' -> 1234, '(1,234)' -> -1234, '-₩1,234' -> -1234, '$12.50' -> 12.5 USD
export function parseMoney(s) {
  if (s === null || s === undefined) return null;
  if (typeof s === 'number') return {amount: s, currency: null};
  let t = String(s).trim();
  if (!t) return null;
  let currency = null;
  for (const [sym, code] of CUR) if (t.includes(sym)) { currency = code; break; }
  const neg = /^\(.*\)$/.test(t) || /^-|^−|-\s*$|^[^\d]*-/.test(t) || /취소/.test(t);
  const m = /(\d[\d,]*(?:\.\d+)?)/.exec(t.replace(/\s/g, ''));
  if (!m) return null;
  const amount = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(amount)) return null;
  return {amount: neg ? -amount : amount, currency};
}

export const won = (n) => (n === null || n === undefined || Number.isNaN(n) ? '' : (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('en-US'));
export const money = (n, cur = 'KRW') => (cur === 'KRW' ? won(n) + '원' : `${cur} ${Number(n).toFixed(2)}`);

// Masking: only the last 4 digits of card and account numbers, business IDs as 123-**-*****.
export function maskCard(s) {
  const d = String(s || '').replace(/\D/g, '');
  return d.length >= 4 ? `****${d.slice(-4)}` : String(s || '');
}
export function maskBizNo(s) {
  const d = String(s || '').replace(/\D/g, '');
  return d.length === 10 ? `${d.slice(0, 3)}-**-*****` : d.length === 13 ? `${d.slice(0, 6)}-*******` : String(s || '');
}
export function maskText(s) {
  return String(s ?? '')
    .replace(/\b(\d{6})[- ]?([1-4]\d{6})\b/g, '$1-*******') // resident registration number
    .replace(/\b(\d{4})[- ]?(\d{4})[- ]?(\d{4})[- ]?(\d{3,4})\b/g, (_, a, b, c, d) => `****-****-****-${d}`) // card
    .replace(/\b(\d{3})-(\d{2})-(\d{5})\b/g, '$1-**-*****'); // business registration number
}

export const ym = (date) => (date ? date.slice(0, 7) : '');
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
