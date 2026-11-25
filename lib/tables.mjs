// Card, bank and 홈택스 exports (csv / xlsx) -> one shape of record.
// Every company names its columns differently, so we look for the header row by known column names.
import {parseDate, parseMoney, maskCard, maskBizNo} from './parse.mjs';

const H = {
  date: ['이용일자', '이용일', '이용일시', '승인일자', '승인일', '승인일시', '거래일자', '거래일시', '거래일', '작성일자', '발행일자', '발급일자', '매입일자', '사용일자', '사용일', '일자', '날짜', '거래 일시', 'date', 'transaction date', 'posted date'],
  time: ['승인시간', '이용시간', '거래시간', '시간'],
  desc: ['가맹점명', '이용가맹점', '이용가맹점명', '가맹점', '이용하신곳', '사용처', '적요', '거래내용', '내용', '기재내용', '상호', '공급자상호', '공급자 상호', '상호(공급자)', '공급받는자상호', '거래처', '받는분', '보낸분', '의뢰인/수취인', 'description', 'merchant', 'payee', '메모'],
  amount: ['이용금액', '승인금액', '결제금액', '매출금액', '합계금액', '합계', '총금액', '매입금액', '거래금액', '금액', '사용금액', '원화금액', '청구금액', 'amount', 'total'],
  out: ['출금액', '출금금액', '찾으신금액', '출금', '지급금액', '인출금액', '보내신금액'],
  in: ['입금액', '입금금액', '맡기신금액', '입금', '받으신금액'],
  supply: ['공급가액', '공급가', '공급가액(원)'],
  vat: ['세액', '부가세', '부가가치세', '세액(원)'],
  currency: ['통화', '통화코드', '현지통화', 'currency'],
  fx: ['현지금액', '현지이용금액', '해외이용금액', '외화금액', '현지통화금액', 'foreign amount'],
  card: ['카드번호', '이용카드', '카드', '카드명'],
  account: ['계좌번호', '출금계좌', '계좌'],
  approval: ['승인번호', '국세청승인번호', '승인번호(국세청)', '거래번호'],
  bizno: ['사업자등록번호', '공급자사업자등록번호', '공급자 사업자등록번호', '공급자등록번호', '가맹점사업자번호', '공급받는자사업자등록번호', '공급받는자등록번호'],
  status: ['취소여부', '승인구분', '상태', '구분', '거래구분', '매입취소'],
  balance: ['잔액', '거래후잔액', '거래후 잔액', 'balance'],
  usage: ['용도', '용도구분', '공제여부', '거래구분(용도)'],
};
const clean = (s) => String(s || '').replace(/\s+/g, '').replace(/[()]/g, '').toLowerCase();
const KEYS = Object.fromEntries(Object.entries(H).map(([k, v]) => [k, v.map(clean)]));

function mapHeader(row) {
  const map = {};
  row.forEach((cell, i) => {
    const c = clean(cell);
    if (!c) return;
    for (const [k, names] of Object.entries(KEYS)) {
      if (map[k] !== undefined) continue;
      if (names.includes(c)) { map[k] = i; return; }
    }
  });
  // second pass: "포함" matches for names like "이용금액(원)"
  row.forEach((cell, i) => {
    const c = clean(cell);
    if (!c || Object.values(map).includes(i)) return;
    for (const [k, names] of Object.entries(KEYS)) if (map[k] === undefined && names.some((n) => n.length >= 2 && c.startsWith(n))) { map[k] = i; return; }
  });
  return map;
}

export function findHeader(rows) {
  let best = null;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const map = mapHeader(rows[i]);
    const score = Object.keys(map).length + (map.date !== undefined ? 2 : 0) + (map.amount !== undefined || map.out !== undefined ? 2 : 0);
    if (map.date !== undefined && (map.amount !== undefined || map.out !== undefined || map.in !== undefined || map.supply !== undefined) && (!best || score > best.score)) best = {index: i, map, score};
  }
  return best;
}

// which kind of export is this
export function detectKind(map, fileName = '', headerRow = []) {
  const f = fileName.normalize('NFC');
  const h = headerRow.join(' ');
  if (/현금영수증/.test(f) || /현금영수증/.test(h)) return 'cash-receipt';
  if (/사업용\s*카드|사업용신용카드|신용카드\s*매입|화물운전자|복지카드/.test(f)) return 'biz-card';
  if (/세금계산서|계산서/.test(f) || (map.supply !== undefined && map.vat !== undefined && map.bizno !== undefined)) return 'tax-invoice';
  if (map.in !== undefined || map.out !== undefined || map.balance !== undefined) return 'bank';
  if (map.card !== undefined || /카드|card/i.test(f) || map.approval !== undefined) return 'card';
  return 'card';
}

export function directionFromName(fileName) {
  const f = fileName.normalize('NFC');
  if (/매출|발급분|sales|income/i.test(f) && !/매입/.test(f)) return 'in';
  return 'out';
}

// rows (array of arrays) -> records
export function rowsToRecords(rows, {file, fileName = file, kind: forceKind, direction: forceDir, year} = {}) {
  const hdr = findHeader(rows);
  if (!hdr) return {kind: null, records: [], skipped: rows.length, reason: 'no header row with a date and an amount'};
  const {map, index} = hdr;
  const kind = forceKind || detectKind(map, fileName, rows[index]);
  const dirByName = forceDir || directionFromName(fileName);
  const get = (r, k) => (map[k] !== undefined ? r[map[k]] ?? '' : '');
  const records = [];
  let skipped = 0;
  for (let i = index + 1; i < rows.length; i++) {
    const r = rows[i];
    const date = parseDate(get(r, 'date'), {year});
    if (!date) { skipped++; continue; } // totals, notes
    let amount = null, direction = dirByName, currency = 'KRW';
    const st = String(get(r, 'status'));
    if (kind === 'bank') {
      const o = parseMoney(get(r, 'out')), n = parseMoney(get(r, 'in'));
      if (o && o.amount) { amount = Math.abs(o.amount); direction = 'out'; }
      else if (n && n.amount) { amount = Math.abs(n.amount); direction = 'in'; }
      else if (map.amount !== undefined) {
        const a = parseMoney(get(r, 'amount'));
        if (a) {
          amount = Math.abs(a.amount);
          // one amount column: the sign, else a 구분 column (출금 / 입금), else --direction
          direction = a.amount < 0 ? 'out' : /출금|지급|인출|이체출금|debit/i.test(st) ? 'out' : /입금|credit/i.test(st) ? 'in' : forceDir || 'in';
        }
      }
    } else {
      const a = parseMoney(get(r, 'amount'));
      if (a) { amount = a.amount; if (a.currency) currency = a.currency; }
      if ((amount === null || amount === 0) && map.supply !== undefined) {
        const s = parseMoney(get(r, 'supply')), v = parseMoney(get(r, 'vat'));
        if (s) amount = s.amount + (v ? v.amount : 0);
      }
    }
    if (amount === null || amount === 0) { skipped++; continue; }
    const cancelled = /취소|cancel|환불|refund/i.test(st);
    let supply = parseMoney(get(r, 'supply'))?.amount, vat = parseMoney(get(r, 'vat'))?.amount;
    if (cancelled && amount > 0) { amount = -amount; if (supply > 0) supply = -supply; if (vat > 0) vat = -vat; }
    const fx = parseMoney(get(r, 'fx'));
    const cur = String(get(r, 'currency')).trim().toUpperCase();
    const rec = {
      kind, direction, date,
      time: String(get(r, 'time')).trim() || undefined,
      desc: String(get(r, 'desc')).trim(),
      amount, currency,
      supply: supply ?? undefined,
      vat: vat ?? undefined,
      account: get(r, 'account') ? maskCard(get(r, 'account')) : undefined,
      card: get(r, 'card') ? maskCard(get(r, 'card')) : undefined,
      approval: String(get(r, 'approval')).trim() ? '***' + String(get(r, 'approval')).trim().slice(-4) : undefined,
      bizno: get(r, 'bizno') ? maskBizNo(get(r, 'bizno')) : undefined,
      usage: String(get(r, 'usage')).trim() || undefined,
      source: {file, row: i + 1},
    };
    if (fx && fx.amount) { rec.fxAmount = Math.abs(fx.amount); rec.fxCurrency = /^[A-Z]{3}$/.test(cur) && cur !== 'KRW' ? cur : fx.currency || 'USD'; }
    else if (/^[A-Z]{3}$/.test(cur) && cur !== 'KRW') { rec.fxCurrency = cur; }
    if (cancelled) rec.cancelled = true;
    records.push(rec);
  }
  return {kind, records, skipped, header: index + 1};
}
