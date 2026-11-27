// Old Excel files, without dependencies. Korean sites still hand out ".xls" in two shapes:
//   1. a real Excel 97-2003 file (BIFF8 inside an OLE compound file), e.g. 홈택스 lists;
//   2. an HTML table saved with a .xls name, common with banks and card companies.
// sniff() looks at the bytes, not the name. readXls() reads shape 1, readHtmlTables() shape 2. Both return
// [{name, rows: [[string]]}] like readXlsx (dates as yyyy-mm-dd when the cell is formatted as a date).
import {decodeText} from './parse.mjs';

export function sniff(buf) {
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b) return 'xlsx';
  if (buf.length >= 8 && buf.readUInt32LE(0) === 0xe011cfd0 && buf.readUInt32LE(4) === 0xe11ab1a1) return 'xls';
  const head = buf.subarray(0, 2048).toString('latin1').replace(/^﻿|^\xef\xbb\xbf/, '').replace(/^[\s\x00]+/, '').toLowerCase();
  if (/^<(!doctype html|html|meta|table|\?xml[^>]*>\s*<html|head|body|style)/.test(head) || /<table[\s>]/.test(head)) return 'html';
  if (/^<\?xml/.test(head) && /urn:schemas-microsoft-com:office:spreadsheet/.test(buf.subarray(0, 4096).toString('latin1'))) return 'xml-2003';
  return 'text';
}

// ---- HTML tables ----
const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};
const unent = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
const cellText = (h) => unent(h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/[\s ]+/g, ' ').trim();

export function htmlText(buf) {
  const head = buf.subarray(0, 4096).toString('latin1');
  const cs = (/charset\s*=\s*["']?([\w-]+)/i.exec(head) || [])[1];
  if (cs && /utf-?8/i.test(cs)) return buf.toString('utf8').replace(/^﻿/, '');
  if (cs && /(euc-?kr|ks_c_5601|cp949|ms949)/i.test(cs)) return new TextDecoder('euc-kr').decode(buf);
  return decodeText(buf);
}

export function readHtmlTables(input) {
  const html = Buffer.isBuffer(input) ? htmlText(input) : String(input);
  const tables = [];
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  for (const tm of body.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const rows = [];
    const spans = []; // rowspan carry-over: col -> {left, text}
    for (const rm of tm[0].matchAll(/<tr[\s\S]*?(?=<tr[\s>]|<\/table>)/gi)) {
      const row = [];
      let col = 0;
      const take = () => { while (spans[col] && spans[col].left > 0) { row[col] = spans[col].text; spans[col].left--; col++; } };
      take();
      for (const cm of rm[0].matchAll(/<(td|th)([^>]*)>([\s\S]*?)(?=<\/?(?:td|th|tr)[\s>]|$)/gi)) {
        take();
        const attrs = cm[2];
        const cs = Math.max(1, Math.min(50, +((/colspan\s*=\s*["']?(\d+)/i.exec(attrs) || [])[1] || 1)));
        const rs = Math.max(1, Math.min(500, +((/rowspan\s*=\s*["']?(\d+)/i.exec(attrs) || [])[1] || 1)));
        const text = cellText(cm[3]);
        for (let i = 0; i < cs; i++) { row[col] = i === 0 ? text : ''; if (rs > 1) spans[col] = {left: rs - 1, text: i === 0 ? text : ''}; col++; }
        take();
      }
      if (row.length) rows.push(Array.from(row, (x) => x ?? ''));
    }
    if (rows.length) tables.push({name: `table${tables.length + 1}`, rows});
  }
  return tables;
}

// ---- OLE compound file ----
const END = 0xfffffffe, FREE = 0xffffffff;
function cfb(buf) {
  const sshift = buf.readUInt16LE(0x1e), ssz = 1 << sshift, mshift = buf.readUInt16LE(0x20), msz = 1 << mshift;
  const sec = (id) => buf.subarray((id + 1) * ssz, (id + 2) * ssz);
  const fatSecs = [];
  for (let i = 0; i < 109; i++) { const v = buf.readUInt32LE(0x4c + i * 4); if (v !== FREE && v !== END) fatSecs.push(v); }
  let difat = buf.readUInt32LE(0x44), guard = 0;
  while (difat !== END && difat !== FREE && guard++ < 10000) {
    const s = sec(difat);
    for (let i = 0; i < ssz / 4 - 1; i++) { const v = s.readUInt32LE(i * 4); if (v !== FREE && v !== END) fatSecs.push(v); }
    difat = s.readUInt32LE(ssz - 4);
  }
  const fat = [];
  for (const id of fatSecs) { const s = sec(id); for (let i = 0; i < ssz / 4; i++) fat.push(s.readUInt32LE(i * 4)); }
  const chain = (start, table) => { const out = []; let id = start, n = 0; while (id !== END && id !== FREE && id < table.length + 1 && n++ < 1e6) { out.push(id); id = table[id]; } return out; };
  const read = (start) => Buffer.concat(chain(start, fat).map(sec));
  const dir = read(buf.readUInt32LE(0x30));
  const entries = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const nl = dir.readUInt16LE(o + 0x40);
    const name = dir.subarray(o, o + Math.max(0, nl - 2)).toString('utf16le');
    entries.push({name, type: dir[o + 0x42], start: dir.readUInt32LE(o + 0x74), size: dir.readUInt32LE(o + 0x78)});
  }
  const root = entries.find((e) => e.type === 5);
  const cutoff = buf.readUInt32LE(0x38) || 4096;
  const miniFat = [];
  { const s = buf.readUInt32LE(0x3c); if (s !== END && s !== FREE) { const m = read(s); for (let i = 0; i + 4 <= m.length; i += 4) miniFat.push(m.readUInt32LE(i)); } }
  const miniStream = root && root.start !== END ? read(root.start) : Buffer.alloc(0);
  const stream = (name) => {
    const e = entries.find((x) => x.type === 2 && x.name.toLowerCase() === name.toLowerCase());
    if (!e) return null;
    if (e.size < cutoff) return Buffer.concat(chain(e.start, miniFat).map((id) => miniStream.subarray(id * msz, (id + 1) * msz))).subarray(0, e.size);
    return read(e.start).subarray(0, e.size);
  };
  return {entries, stream};
}

// ---- BIFF8 ----
const DATE_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);
const isDateFmt = (code) => /[yd]/i.test(String(code).replace(/\[[^\]]*\]|"[^"]*"|\\./g, ''));
function serialToDate(v, d1904) {
  const ms = Math.round((Number(v) + (d1904 ? 1462 : 0) - 25569) * 86400000);
  const d = new Date(ms), p = (n) => String(n).padStart(2, '0');
  const day = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  return d.getUTCHours() || d.getUTCMinutes() ? `${day} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : day;
}
const numText = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(10)));
function rk(v) {
  let n;
  if (v & 2) n = v >> 2;
  else { const b = Buffer.alloc(8); b.writeUInt32LE(v & 0xfffffffc, 4); n = b.readDoubleLE(0); }
  return v & 1 ? n / 100 : n;
}

// a reader over a record and its CONTINUE records, for strings that cross the boundary
class Segs {
  constructor(parts) { this.p = parts; this.i = 0; this.o = 0; }
  ensure() { while (this.i < this.p.length && this.o >= this.p[this.i].length) { this.i++; this.o = 0; } }
  u8() { this.ensure(); return this.p[this.i][this.o++]; }
  u16() { return this.u8() | (this.u8() << 8); }
  u32() { return (this.u16() | (this.u16() << 16)) >>> 0; }
  skip(n) { while (n > 0) { this.ensure(); if (this.i >= this.p.length) return; const k = Math.min(n, this.p[this.i].length - this.o); this.o += k; n -= k; } }
  str() {
    const cch = this.u16(); let flags = this.u8();
    let runs = 0, ext = 0;
    if (flags & 8) runs = this.u16();
    if (flags & 4) ext = this.u32();
    let out = '', left = cch;
    while (left > 0) {
      this.ensure();
      if (this.i >= this.p.length) break;
      if (this.o >= this.p[this.i].length) continue;
      const wide = flags & 1;
      const avail = Math.floor((this.p[this.i].length - this.o) / (wide ? 2 : 1));
      const k = Math.min(left, avail);
      if (k > 0) {
        const b = this.p[this.i].subarray(this.o, this.o + k * (wide ? 2 : 1));
        out += wide ? b.toString('utf16le') : b.toString('latin1');
        this.o += k * (wide ? 2 : 1); left -= k;
      }
      if (left > 0) { this.i++; this.o = 0; if (this.i >= this.p.length) break; flags = (flags & ~1) | (this.p[this.i][this.o++] & 1); }
    }
    this.skip(runs * 4 + ext);
    return out;
  }
}
const xlStr = (b, o, sizeBytes = 2) => {
  const cch = sizeBytes === 1 ? b[o] : b.readUInt16LE(o);
  const flags = b[o + sizeBytes];
  const s = o + sizeBytes + 1;
  return flags & 1 ? b.subarray(s, s + cch * 2).toString('utf16le') : b.subarray(s, s + cch).toString('latin1');
};

export function readXls(buf) {
  const {stream} = cfb(buf);
  const wb = stream('Workbook') || stream('Book');
  if (!wb) throw new Error('no Workbook stream in this .xls');
  const recs = [];
  for (let o = 0; o + 4 <= wb.length;) { const type = wb.readUInt16LE(o), len = wb.readUInt16LE(o + 2); recs.push({type, pos: o, data: wb.subarray(o + 4, o + 4 + len)}); o += 4 + len; }
  const sheets = [], sst = [], fmts = new Map(), xfDate = [];
  let d1904 = false;
  // globals: until the first EOF
  let i = 0;
  for (; i < recs.length; i++) {
    const r = recs[i];
    if (r.type === 0x000a) break;
    if (r.type === 0x0022) d1904 = r.data.readUInt16LE(0) === 1;
    else if (r.type === 0x0085) sheets.push({pos: r.data.readUInt32LE(0), kind: r.data[5], name: xlStr(r.data, 6, 1)});
    else if (r.type === 0x041e) fmts.set(r.data.readUInt16LE(0), xlStr(r.data, 2, 2));
    else if (r.type === 0x00e0) { const f = r.data.readUInt16LE(2); xfDate.push(DATE_IDS.has(f) || (fmts.has(f) && isDateFmt(fmts.get(f)))); }
    else if (r.type === 0x00fc) {
      const parts = [r.data.subarray(8)];
      while (recs[i + 1] && recs[i + 1].type === 0x003c) parts.push(recs[++i].data);
      const total = r.data.readUInt32LE(4);
      const s = new Segs(parts);
      for (let n = 0; n < total; n++) { s.ensure(); if (s.i >= parts.length) break; sst.push(s.str()); }
    }
  }
  const byPos = new Map(recs.map((r, k) => [r.pos, k]));
  return sheets.filter((s) => s.kind === 0).map((sh) => {
    const rows = [];
    const put = (r, c, v) => { while (rows.length <= r) rows.push([]); const row = rows[r]; while (row.length < c) row.push(''); row[c] = v; };
    const num = (r, c, xf, v) => put(r, c, xfDate[xf] ? serialToDate(v, d1904) : numText(v));
    let k = (byPos.get(sh.pos) ?? -1) + 1, pendingStr = null;
    for (; k > 0 && k < recs.length; k++) {
      const {type, data: d} = recs[k];
      if (type === 0x000a) break;
      if (type === 0x00fd) put(d.readUInt16LE(0), d.readUInt16LE(2), sst[d.readUInt32LE(6)] ?? '');
      else if (type === 0x0203) num(d.readUInt16LE(0), d.readUInt16LE(2), d.readUInt16LE(4), d.readDoubleLE(6));
      else if (type === 0x027e) num(d.readUInt16LE(0), d.readUInt16LE(2), d.readUInt16LE(4), rk(d.readUInt32LE(6)));
      else if (type === 0x00bd) {
        const r = d.readUInt16LE(0), c0 = d.readUInt16LE(2), n = (d.length - 6) / 6;
        for (let j = 0; j < n; j++) num(r, c0 + j, d.readUInt16LE(4 + j * 6), rk(d.readUInt32LE(6 + j * 6)));
      } else if (type === 0x0204) put(d.readUInt16LE(0), d.readUInt16LE(2), xlStr(d, 6, 2));
      else if (type === 0x00d6) put(d.readUInt16LE(0), d.readUInt16LE(2), xlStr(d, 6, 2)); // RSTRING
      else if (type === 0x0205) put(d.readUInt16LE(0), d.readUInt16LE(2), d[7] ? '' : d[6] ? 'TRUE' : 'FALSE');
      else if (type === 0x0006) {
        const r = d.readUInt16LE(0), c = d.readUInt16LE(2), xf = d.readUInt16LE(4);
        if (d.readUInt16LE(12) === 0xffff) { if (d[6] === 0) pendingStr = [r, c]; else if (d[6] === 1) put(r, c, d[8] ? 'TRUE' : 'FALSE'); }
        else num(r, c, xf, d.readDoubleLE(6));
      } else if (type === 0x0207 && pendingStr) { put(pendingStr[0], pendingStr[1], xlStr(d, 0, 2)); pendingStr = null; }
    }
    return {name: sh.name, rows: rows.map((r) => Array.from(r, (x) => x ?? ''))};
  });
}
