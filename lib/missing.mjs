// 빠진 자료 목록: what is not in the inbox yet, why it matters, where you get it, where to put it.
// Only you can download these (your login, certificate, 2FA). The list tells you exactly which file to get.
import {won} from './parse.mjs';
import {inPeriod} from './reconcile.mjs';

const months = (per) => {
  const out = [];
  let [y, m] = per.from.slice(0, 7).split('-').map(Number);
  const [ey, em] = per.to.slice(0, 7).split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
};

export function missingList(all, cfg, per) {
  const items = [];
  const add = (x) => items.push({urgent: '', ...x});
  const view = all.filter((r) => inPeriod(r, per));
  const has = (f) => view.some(f);
  const ms = months(per);
  for (const e of cfg.entities) {
    const mine = (r) => r.entity === e.id;
    for (const c of e.cards || []) {
      const l4 = String(c).replace(/\D/g, '').slice(-4);
      const got = new Set(view.filter((r) => mine(r) && r.kind === 'card' && String(r.card || '').endsWith(l4)).map((r) => r.date.slice(0, 7)));
      const gap = ms.filter((m) => !got.has(m));
      if (gap.length) add({what: `카드 이용내역 ****${l4} (${gap.join(', ')})`, entity: e.name, why: '카드로 낸 비용이 빠지면 경비가 줄어요', where: '카드사 홈페이지나 앱 → 이용내역 조회 → 엑셀 다운로드 (해외 이용분도 같이)', put: `inbox/${e.id}/`, urgent: '★★'});
    }
    for (const a of e.accounts || []) {
      const l4 = String(a).replace(/\D/g, '').slice(-4);
      const got = new Set(view.filter((r) => mine(r) && r.kind === 'bank' && String(r.account || '').endsWith(l4)).map((r) => r.date.slice(0, 7)));
      const gap = ms.filter((m) => !got.has(m));
      if (gap.length) add({what: `계좌 거래내역 ****${l4} (${gap.join(', ')})`, entity: e.name, why: '이체로 낸 돈, 들어온 돈, 사업체 간 이체를 맞춰 봐요', where: '은행 인터넷뱅킹 → 거래내역 조회 → 엑셀 저장', put: `inbox/${e.id}/`, urgent: '★★'});
    }
    if (!has((r) => mine(r) && r.kind === 'tax-invoice' && r.direction === 'out')) add({what: '전자세금계산서 매입 목록', entity: e.name, why: '세금계산서 받은 매입이 부가세 공제의 기본 자료예요', where: '홈택스 (본인 로그인) → 검색창에 "목록조회" → 전자(세금)계산서 목록조회 → 매입 → 엑셀', put: `inbox/${e.id}/ (파일 이름에 "매입")`, urgent: '★'});
    if (!has((r) => mine(r) && r.kind === 'tax-invoice' && r.direction === 'in')) add({what: '전자세금계산서 매출 목록', entity: e.name, why: '발급한 세금계산서랑 들어온 돈을 맞춰 봐요', where: '홈택스 → 전자(세금)계산서 목록조회 → 매출 → 엑셀', put: `inbox/${e.id}/ (파일 이름에 "매출")`});
    if (!has((r) => mine(r) && r.kind === 'cash-receipt')) add({what: '현금영수증 매입내역 (지출증빙)', entity: e.name, why: '계좌이체로 낸 돈의 증빙이 될 수 있어요', where: '홈택스 → 검색창에 "현금영수증 매입내역" → 조회 → 엑셀', put: `inbox/${e.id}/ (파일 이름에 "현금영수증")`});
    if (e.type.startsWith('개인') && (e.cards || []).length && !has((r) => mine(r) && r.kind === 'biz-card')) add({what: '사업용 신용카드 매입내역', entity: e.name, why: '카드사 내역이랑 홈택스에 모인 카드 자료가 같은지 봐요', where: '홈택스 → 검색창에 "사업용 신용카드 매입내역" → 조회 → 엑셀', put: `inbox/${e.id}/ (파일 이름에 "사업용카드")`});
  }
  // per-row needs
  for (const r of all.filter((x) => inPeriod(x, per) && x.flags)) {
    const ent = cfg.entities.find((e) => e.id === r.entity)?.name || '(모름)';
    if (r.flags.some((f) => f.code === 'FOREIGN_NO_INVOICE')) add({what: `인보이스: ${r.desc} ${r.date} ${r.fxAmount ? r.fxCurrency + ' ' + Number(r.fxAmount).toFixed(2) : won(r.amount) + '원'}`, entity: ent, why: '카드 내역만으로는 뭘 샀는지 안 보여요. 인보이스랑 카드 결제내역을 같이 챙겨 두면 세무사님이 보기 쉬워요', where: `${r.desc} 결제 페이지 (Billing → Invoices), 또는 메일 검색 "${String(r.desc).split(/[\s*]/)[0].toLowerCase()} receipt"`, put: `inbox/${r.entity || ''}/ (메일은 .eml로 저장해도 돼요)`.replace('//', '/'), urgent: '★'});
    if (r.flags.some((f) => f.code === 'PG')) add({what: `실제 판매처: ${r.desc} ${r.date} ${won(r.amount)}원`, entity: ent, why: '결제대행사 이름만 있어서 뭘 샀는지 몰라요', where: '카드사 명세서 상세, 또는 그날 주문 내역 (쿠팡, 네이버 주문목록 등)', put: `inbox/${r.entity || ''}/ 또는 메모`.replace('//', '/')});
    if (r.flags.some((f) => f.code === 'NO_EVIDENCE')) add({what: `증빙: ${r.desc} ${r.date} ${won(r.amount)}원 (계좌이체)`, entity: ent, why: '넣어 주신 자료에서 이 돈의 증빙을 못 찾았어요', where: '받는 곳에 세금계산서나 현금영수증 요청, 또는 계약서, 메모', put: `inbox/${r.entity || ''}/`.replace('//', '/'), urgent: r.amount >= 30000 ? '★' : ''});
    if (r.flags.some((f) => f.code === 'RECEIPT_NO_PAYMENT')) add({what: `결제 내역: ${r.desc} ${r.currency !== 'KRW' ? r.currency + ' ' + Number(r.amount).toFixed(2) : won(r.amount) + '원'} (${r.date || '날짜 모름'}) 영수증을 낸 카드나 계좌 내역`, entity: ent, why: '영수증은 있는데 어디서 냈는지 내역이 없어요', where: '그 카드나 계좌의 이용내역', put: `inbox/${r.entity || ''}/`.replace('//', '/')});
  }
  // urgent first, then the order they were found in
  return items.map((x, i) => ({x, i})).sort((a, b) => (b.x.urgent || '').length - (a.x.urgent || '').length || a.i - b.i).map((o) => o.x);
}

export function missingMarkdown(items, per) {
  const lines = [`# 빠진 자료 목록 (${per.label})`, '', '받는 건 본인만 할 수 있어요(로그인, 인증서, 추가 인증). 받은 파일을 "넣을 곳"에 두고 다시 import 하면 표가 새로 맞춰져요.', ''];
  if (!items.length) return lines.concat(['빠진 자료가 없어요.', '']).join('\n');
  lines.push('| # | 자료 | 사업체 | 왜 필요 | 어디서 받나 | 넣을 곳 | 급함 |', '|---|---|---|---|---|---|---|');
  items.forEach((x, i) => lines.push(`| ${i + 1} | ${x.what} | ${x.entity} | ${x.why} | ${x.where} | ${x.put} | ${x.urgent} |`));
  lines.push('', '메뉴 이름은 홈택스 개편 때 바뀔 수 있어서, 홈택스 위쪽 검색창에 넣을 말로 적었어요.', '');
  return lines.join('\n');
}
