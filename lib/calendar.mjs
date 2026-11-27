// 신고 일정: VAT, income tax and corporate tax deadlines for one year, per entity type, as a list and an .ics file
// you can import into your own calendar. These are the basic statutory dates. A deadline on a Saturday, Sunday or
// public holiday moves to the next working day (국세기본법 제5조). Lunar holidays and substitute holidays change every
// year: put them in accountant.json "holidays", and check the 국세청 notice for the year (extensions are announced there).

import {officialDeadlines} from './law.mjs';

export const SOURCES = {
  vat: {name: '국세청 부가가치세 신고 안내', url: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7693&mi=2290'},
  income: {name: '국세청 종합소득세 안내', url: 'https://s.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7665&mi=2225'},
  corp: {name: '국세청 법인세 안내', url: 'https://d.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=8649&mi=13323'},
  extension: {name: '국세기본법 제5조 (기한의 특례)', url: 'https://www.law.go.kr/법령/국세기본법/제5조'},
  withholding: {name: '소득세법 제128조 (원천징수세액의 납부)', url: 'https://www.law.go.kr/법령/소득세법/제128조'},
};

// fixed public holidays + 근로자의 날 (국세청: 기한이 공휴일, 토요일, 근로자의 날이면 다음 날)
const FIXED = ['01-01', '03-01', '05-01', '05-05', '06-06', '08-15', '10-03', '10-09', '12-25'];
const p2 = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const iso = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;

export function nextWorkingDay(date, holidays = []) {
  const extra = new Set(holidays);
  let d = new Date(date + 'T00:00:00Z');
  for (let i = 0; i < 14; i++) {
    const s = d.toISOString().slice(0, 10);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && !FIXED.includes(s.slice(5)) && !extra.has(s)) return s;
    d = new Date(d.getTime() + 86400000);
  }
  return date;
}

// all deadlines that fall in calendar year `year` for one entity
export function deadlines(entity, year, opts = {}) {
  const y = +year;
  // build the years around it and keep what lands in this year after the weekend / holiday shift
  const all = [y - 1, y, y + 1].flatMap((yy) => rawDeadlines(entity, yy, opts));
  // where the 국세청 세무일정 for that year is in rules/<year>.json, its date wins (it knows lunar holidays too)
  for (const d of all) {
    if (!d.key) continue;
    const off = officialDeadlines(+d.base.slice(0, 4));
    const o = off.map[d.key];
    if (o && Math.abs(daysApart(o, d.base)) <= 10) { d.date = o; d.official = true; d.officialSource = off.source; }
  }
  return all.filter((d) => d.date.startsWith(String(y))).sort((a, b) => a.date.localeCompare(b.date));
}
const daysApart = (a, b) => (Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000;

function rawDeadlines(entity, year, {holidays = [], withholding = null} = {}) {
  const y = +year;
  const out = [];
  const add = (date, title, cover, src, note = '', key = null) => out.push({entity: entity.id, entityName: entity.name, base: date, date: nextWorkingDay(date, holidays), title, cover, source: SOURCES[src], note, key});
  if (entity.type === '개인일반') {
    add(iso(y, 1, 25), '부가가치세 2기 확정신고·납부', `${y - 1}년 7–12월`, 'vat', '', 'vat-final-2');
    add(iso(y, 4, 25), '부가가치세 1기 예정고지 납부', `${y}년 1–3월`, 'vat', '고지서를 받은 경우. 예정신고를 고를 수 있는 경우도 있어요', 'vat-pre-1');
    add(iso(y, 7, 25), '부가가치세 1기 확정신고·납부', `${y}년 1–6월`, 'vat', '', 'vat-final-1');
    add(iso(y, 10, 25), '부가가치세 2기 예정고지 납부', `${y}년 7–9월`, 'vat', '고지서를 받은 경우', 'vat-pre-2');
  }
  if (entity.type === '개인간이') {
    add(iso(y, 1, 25), '부가가치세 확정신고·납부 (간이과세자)', `${y - 1}년 1–12월`, 'vat', '', 'vat-final-2');
    add(iso(y, 7, 25), '부가가치세 예정부과 납부 (간이과세자)', `${y}년 1–6월`, 'vat', '고지된 경우. 1–6월에 세금계산서를 발급했으면 예정신고를 해야 하고, 7월 1일에 일반과세자로 바뀌었으면 이날 신고해야 해요', 'vat-final-1');
  }
  if (entity.type === '개인일반' || entity.type === '개인간이') {
    if (entity.sincere) add(iso(y, 6, 30), '종합소득세 확정신고·납부 (성실신고확인 대상)', `${y - 1}년 귀속`, 'income', '', 'income-final-sincere');
    else add(iso(y, 5, 31), '종합소득세 확정신고·납부 (개인지방소득세 함께)', `${y - 1}년 귀속`, 'income', '성실신고확인 대상이면 6월 30일 (accountant.json "sincere": true)', 'income-final');
    add(iso(y, 11, 30), '종합소득세 중간예납', `${y}년 1–6월분`, 'income', '보통은 고지서대로 납부. 경우에 따라 신고해야 할 수도 있어서 세무사님 확인', 'income-interim');
  }
  if (entity.type === '법인') {
    add(iso(y, 1, 25), '부가가치세 2기 확정신고·납부', `${y - 1}년 10–12월분 (예정고지 대상이면 7–12월분)`, 'vat', '', 'vat-final-2');
    add(iso(y, 4, 25), '부가가치세 1기 예정신고·납부', `${y}년 1–3월`, 'vat', '소규모 법인은 예정고지일 수 있어요', 'vat-pre-1');
    add(iso(y, 7, 25), '부가가치세 1기 확정신고·납부', `${y}년 4–6월분 (예정고지 대상이면 1–6월분)`, 'vat', '', 'vat-final-1');
    add(iso(y, 10, 25), '부가가치세 2기 예정신고·납부', `${y}년 7–9월`, 'vat', '소규모 법인은 예정고지일 수 있어요', 'vat-pre-2');
    const fye = +(entity.fiscalYearEnd || 12);
    // 법인세: within 3 months after the end of the business year (end of that month); 중간예납: within 2 months after the first 6 months
    const fyEndYear = (m) => (m <= 0 ? {y: y - 1, m: m + 12} : {y, m});
    for (const shift of [0, 12]) {
      const endM = fye - shift; // the business year that ended in month fye of (y or y-1)
      const e = fyEndYear(endM);
      let m = e.m + 3, yy = e.y; if (m > 12) { m -= 12; yy++; }
      if (entity.sincere) { m += 1; if (m > 12) { m -= 12; yy++; } }
      if (yy === y) add(iso(yy, m, lastDay(yy, m)), `법인세 신고·납부${entity.sincere ? ' (성실신고확인 대상)' : ''} (+ 법인지방소득세는 그다음 달 말)`, `사업연도 ${e.y}년 ${e.m}월 종료분`, 'corp', entity.sincere ? '' : '성실신고확인 대상이면 법인세 기한이 한 달 늦어요. 법인지방소득세 기한은 따로 확인해 주세요', fye === 12 ? (entity.sincere ? 'corp-final-12-sincere' : 'corp-final-12') : null);
      let mm = e.m + 8, y2 = e.y; if (mm > 12) { mm -= 12; y2++; }
      if (y2 === y) add(iso(y2, mm, lastDay(y2, mm)), '법인세 중간예납', `사업연도 ${e.y + (e.m === 12 ? 1 : 0)}년 시작분 앞 6개월`, 'corp', '중소기업은 직전 사업연도 기준 금액이 적으면 빠지는 등 예외가 있어요. 세무사님 확인', fye === 12 ? 'corp-interim-12' : null);
    }
  }
  if (withholding === 'monthly') for (let m = 1; m <= 12; m++) add(iso(y, m, 10), '원천세 신고·납부', `${m === 1 ? y - 1 : y}년 ${m === 1 ? 12 : m - 1}월 지급분`, 'withholding', '직원, 프리랜서에게 돈을 준 달이 있으면');
  if (withholding === 'half') { add(iso(y, 1, 10), '원천세 반기 신고·납부', `${y - 1}년 7–12월`, 'withholding', '반기납부 승인을 받은 경우. 반기납부여도 매달 내야 하는 원천세가 있으니 세무사님 확인'); add(iso(y, 7, 10), '원천세 반기 신고·납부', `${y}년 1–6월`, 'withholding', '반기납부 승인을 받은 경우. 반기납부여도 매달 내야 하는 원천세가 있으니 세무사님 확인'); }
  return out;
}

export function toICS(items, {alarmDays = 7} = {}) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const fold = (line) => { const b = Buffer.from(line, 'utf8'); if (b.length <= 74) return line; const parts = []; let cur = ''; for (const ch of line) { if (Buffer.byteLength(cur + ch) > 73) { parts.push(cur); cur = ' ' + ch; } else cur += ch; } parts.push(cur); return parts.join('\r\n'); };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CONNECT AI LAB//connect-ai-accountant//KO', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:신고 일정 (connect-ai-accountant)'];
  for (const it of items) {
    const d = it.date.replace(/-/g, '');
    const next = new Date(Date.parse(it.date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10).replace(/-/g, '');
    lines.push('BEGIN:VEVENT', `UID:${d}-${it.entity}-${Buffer.from(it.title).toString('hex').slice(0, 16)}@connect-ai-accountant`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`,
      fold(`SUMMARY:${esc(`[${it.entityName}] ${it.title}`)}`), fold(`DESCRIPTION:${esc(`${it.cover}. ${it.note ? it.note + '. ' : ''}${it.base !== it.date ? `원래 ${it.base}, 주말·공휴일이라 다음 날. ` : ''}해당 연도 국세청 공지로 꼭 확인. ${it.source.url}`)}`),
      'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc(it.title)}`), `TRIGGER:-P${alarmDays}D`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
