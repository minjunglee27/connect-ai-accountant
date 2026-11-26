// Matching: which receipt / 세금계산서 belongs to which card or bank payment, and what needs a look.
// Every flag is a question for you or your tax accountant, never a tax decision.
import {daysBetween, won} from './parse.mjs';

export const FLAGS = {
  FOREIGN_NO_INVOICE: {level: 'fix', ko: '해외 결제인데 인보이스가 없어요', en: 'Foreign charge without an invoice', todo: '그 서비스 결제 페이지(Billing, Invoices)나 영수증 메일에서 인보이스 PDF를 받아 inbox에 넣어 주세요'},
  NO_EVIDENCE: {level: 'fix', ko: '계좌에서 나간 돈인데 넣어 주신 자료에서 증빙(세금계산서, 현금영수증, 영수증)을 못 찾았어요', en: 'Bank payment without evidence in your files', todo: '사업자에게 준 돈이면 세금계산서나 현금영수증을 받아 넣어 주세요. 사람에게 준 돈(강사료, 외주비)이면 원천징수 신고가 필요한지 세무사님께 여쭤봐 주세요. 일단 무슨 돈인지 메모해 두시면 돼요'},
  PG: {level: 'look', ko: '결제대행사 이름만 보여요. 실제 판매처 확인이 필요해요', en: 'Payment gateway: the real seller is hidden', todo: '카드사 명세서나 주문 내역에서 실제 가맹점을 확인해 주세요'},
  RECEIPT_NO_PAYMENT: {level: 'look', ko: '영수증은 있는데 이걸 낸 카드나 계좌 내역이 없어요', en: 'Receipt without a matching payment', todo: '다른 카드로 냈다면 그 카드 거래내역도 넣어 주세요'},
  UNREGISTERED_CARD: {level: 'look', ko: '설정에 없는 카드예요', en: 'Card not in your settings', todo: '사업에 쓰는 카드면 이 도구 설정(accountant.json)에 끝 4자리를 넣어 주세요. 개인사업자는 홈택스 사업용 신용카드 등록도 따로 확인해 주세요'},
  NO_ENTITY: {level: 'fix', ko: '어느 사업체 돈인지 모르겠어요', en: 'Which entity? Unknown', todo: 'inbox/<사업체 id>/ 폴더에 넣거나 카드, 계좌 끝 4자리를 설정에 넣어 주세요'},
  ENTITY_MIX: {level: 'look', ko: '같은 금액이 두 사업체에 다 있어요. 비용이 섞였을 수 있어요', en: 'Same amount in two entities', todo: '두 카드 명세서와 주문 내역에서 실제 판매처와 어느 사업체 비용인지 확인해 주세요. 사업체끼리 주고받은 거래면 필요한 서류를 세무사님께 여쭤보세요'},
  DUPLICATE: {level: 'look', ko: '똑같은 줄이 두 번 있어요', en: 'Same row twice', todo: '정말 두 번 결제했는지, 파일을 두 번 넣은 건지 확인해 주세요'},
  INTERNAL: {level: 'note', ko: '내 계좌끼리, 사업체끼리 옮긴 돈이에요(비용 아님)', en: 'Transfer between your own accounts', todo: ''},
  CARD_BILL: {level: 'note', ko: '카드 대금이에요(카드 내역 쪽에서 셉니다)', en: 'Card bill payment (counted on the card side)', todo: ''},
  REFUND_PAIR: {level: 'note', ko: '취소, 환불 짝이에요', en: 'Refund pair', todo: ''},
  LOW_CONFIDENCE: {level: 'look', ko: '영수증 글자를 확실히 못 읽었어요', en: 'Receipt read with low confidence', todo: '금액이랑 날짜를 눈으로 한 번 봐 주세요'},
  TOTAL_DIFF: {level: 'look', ko: '카드사 합계랑 홈택스 카드자료 합계가 달라요', en: 'Card export total differs from 홈택스 card data', todo: '홈택스에 아직 안 들어온 거래인지, 빠진 거래가 있는지 봐 주세요. 홈택스 카드자료는 보통 다음 달 중순쯤 들어와요'},
  FX_ESTIMATE: {level: 'note', ko: '외화 금액을 환율로 어림해서 맞췄어요', en: 'Matched with an estimated exchange rate', todo: ''},
};

const PAYMENT = new Set(['card', 'bank']);
const EVIDENCE = new Set(['receipt', 'tax-invoice', 'cash-receipt']);

export function parsePeriod(s) {
  const t = String(s || '').trim();
  let m;
  const end = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const p2 = (n) => String(n).padStart(2, '0');
  if ((m = /^(\d{4})-(\d{2})$/.exec(t))) return {from: `${m[1]}-${m[2]}-01`, to: `${m[1]}-${m[2]}-${p2(end(+m[1], +m[2]))}`, label: t};
  if ((m = /^(\d{4})-Q([1-4])$/i.exec(t))) { const a = (+m[2] - 1) * 3 + 1; return {from: `${m[1]}-${p2(a)}-01`, to: `${m[1]}-${p2(a + 2)}-${p2(end(+m[1], a + 2))}`, label: t.toUpperCase()}; }
  if ((m = /^(\d{4})-H([12])$/i.exec(t))) { const a = m[2] === '1' ? 1 : 7; return {from: `${m[1]}-${p2(a)}-01`, to: `${m[1]}-${p2(a + 5)}-${p2(end(+m[1], a + 5))}`, label: t.toUpperCase()}; }
  if ((m = /^(\d{4})$/.exec(t))) return {from: `${t}-01-01`, to: `${t}-12-31`, label: t};
  throw new Error(`period "${s}": use 2026-10, 2026-Q3, 2026-H2 or 2026`);
}
export const inPeriod = (r, per) => r.date && r.date >= per.from && r.date <= per.to;

const normName = (s) => String(s || '').toUpperCase().replace(/주식회사|\(주\)|㈜|INC\.?|LLC|LTD\.?|CORP\.?|[^0-9A-Z가-힣]/g, '');

export function reconcile(records, cfg, {period} = {}) {
  const recs = records.map((r) => ({...r, flags: [], evidence: [], paidBy: null}));
  const by = (k) => recs.filter((r) => r.kind === k);
  const days = cfg.matchDays ?? 3;
  const ownNames = [...(cfg.ownNames || []), ...cfg.entities.map((e) => e.name)].map(normName).filter((n) => n.length >= 2);
  const allCards = new Set(cfg.entities.flatMap((e) => (e.cards || []).map((c) => String(c).replace(/\D/g, '').slice(-4))));
  const flag = (r, code, extra) => { if (!r.flags.some((f) => f.code === code)) r.flags.push({code, ...(extra || {})}); };

  // bank: own transfers and card bills are not expenses
  for (const r of by('bank')) {
    const d = normName(r.desc);
    if (ownNames.some((n) => d.includes(n))) flag(r, 'INTERNAL');
    else if (/카드대금|카드결제|카드값|신용카드|체크카드대금|(삼성|신한|국민|KB|현대|롯데|우리|하나|BC|비씨|농협|NH)카드/.test(String(r.desc).replace(/\s/g, '')) && r.direction === 'out') flag(r, 'CARD_BILL');
  }
  // refunds: a negative row pairs with a positive row of the same size and seller
  for (const neg of recs.filter((r) => PAYMENT.has(r.kind) && r.amount < 0)) {
    const pos = recs.find((r) => r !== neg && r.kind === neg.kind && r.amount === -neg.amount && normName(r.desc) === normName(neg.desc) && !r.refundPair && r.date <= neg.date && (r.entity || null) === (neg.entity || null) && (r.card || r.account || '') === (neg.card || neg.account || ''));
    flag(neg, 'REFUND_PAIR');
    if (pos) { pos.refundPair = neg.id; neg.refundPair = pos.id; flag(pos, 'REFUND_PAIR'); }
  }
  // receipts -> card / bank payments
  const payments = recs.filter((r) => PAYMENT.has(r.kind) && r.direction === 'out' && r.amount > 0 && !r.flags.some((f) => ['INTERNAL', 'CARD_BILL'].includes(f.code)));
  const close = (a, b, win) => a.date && b.date && Math.abs(daysBetween(a.date, b.date)) <= win;
  const sameEntity = (a, b) => !a.entity || !b.entity || a.entity === b.entity;
  const match = (ev, win) => {
    const cands = [];
    for (const p of payments) {
      if (p.evidence.some((id) => recs.find((x) => x.id === id)?.kind === ev.kind)) continue; // one piece of each kind per payment
      if (!sameEntity(ev, p) || !close(ev, p, win)) continue;
      const cur = ev.currency || 'KRW';
      let fx = false;
      if (cur === 'KRW') { if (Math.round(p.amount) !== Math.round(ev.amount)) continue; }
      else if (p.fxAmount && p.fxCurrency === cur) { if (Math.abs(p.fxAmount - ev.amount) > 0.011) continue; }
      else if (cfg.fx && cfg.fx[cur]) { const est = ev.amount * cfg.fx[cur]; if (Math.abs(p.amount - est) / est > 0.07) continue; fx = true; }
      else continue;
      const a = normName(ev.desc), b = normName(p.desc);
      const name = a.length >= 2 && b.length >= 2 && (a.includes(b.slice(0, 4)) || b.includes(a.slice(0, 4))) ? 0 : 1;
      cands.push({p, fx, name, d: Math.abs(daysBetween(ev.date, p.date))});
    }
    cands.sort((a, b) => a.fx - b.fx || a.name - b.name || a.d - b.d);
    return cands[0] || null;
  };
  for (const ev of recs.filter((r) => EVIDENCE.has(r.kind) && r.direction === 'out' && r.amount > 0)) {
    const m = match(ev, ev.kind === 'tax-invoice' ? 45 : days);
    if (m) {
      m.p.evidence.push(ev.id);
      ev.paidBy = m.p.id;
      if (m.fx) { flag(m.p, 'FX_ESTIMATE'); flag(ev, 'FX_ESTIMATE'); }
      if (!ev.entity && m.p.entity) ev.entity = m.p.entity;
    } else if (ev.kind === 'receipt') flag(ev, 'RECEIPT_NO_PAYMENT');
    if (ev.kind === 'receipt' && (ev.confidence ?? 1) < 0.6) flag(ev, 'LOW_CONFIDENCE');
  }
  // what each payment still needs
  for (const p of payments) {
    if (p.kind === 'card' && p.foreign && !p.evidence.length) flag(p, 'FOREIGN_NO_INVOICE');
    if (p.kind === 'bank' && !p.evidence.length) flag(p, 'NO_EVIDENCE');
    if (p.pg && !p.evidence.length) flag(p, 'PG');
  }
  for (const r of recs) {
    if (!r.entity) flag(r, 'NO_ENTITY');
    if (r.kind === 'card' && r.card && allCards.size && !allCards.has(String(r.card).replace(/\D/g, '').slice(-4))) flag(r, 'UNREGISTERED_CARD');
    if (r.dupOf) { flag(r, 'DUPLICATE'); if (r.approval) r.excluded = 'same approval number twice'; }
  }
  // same amount in two entities within a week (only amounts >= 100,000 KRW)
  const big = payments.filter((p) => p.entity && p.amount >= 100000);
  for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) {
    const a = big[i], b = big[j];
    if (a.entity !== b.entity && Math.round(a.amount) === Math.round(b.amount) && close(a, b, 7)) { flag(a, 'ENTITY_MIX', {with: b.id}); flag(b, 'ENTITY_MIX', {with: a.id}); }
  }
  // card export vs 홈택스 card data, per entity and month
  const totals = {};
  const registered = (r) => !r.card || !allCards.size || allCards.has(String(r.card).replace(/\D/g, '').slice(-4));
  for (const r of recs) if ((r.kind === 'card' || r.kind === 'biz-card') && r.entity && r.date && !r.foreign && registered(r)) {
    const k = `${r.entity}|${r.date.slice(0, 7)}`;
    totals[k] = totals[k] || {card: 0, biz: 0, hasBiz: false, hasCard: false};
    if (r.kind === 'card') { totals[k].card += r.amount; totals[k].hasCard = true; } else { totals[k].biz += r.amount; totals[k].hasBiz = true; }
  }
  const diffs = [];
  for (const [k, t] of Object.entries(totals)) if (t.hasBiz && t.hasCard && Math.round(t.card) !== Math.round(t.biz)) { const [entity, month] = k.split('|'); diffs.push({entity, month, card: t.card, biz: t.biz, diff: t.card - t.biz, code: 'TOTAL_DIFF'}); }

  const view = period ? recs.filter((r) => inPeriod(r, period) || (!r.date && r.kind === 'receipt' && !r.paidBy)) : recs;
  return {records: view, all: recs, diffs};
}

export function summarize(view, cfg, diffs = []) {
  const ents = cfg.entities.map((e) => e.id).concat(view.some((r) => !r.entity) ? [null] : []);
  const out = [];
  for (const id of ents) {
    const mine = view.filter((r) => (r.entity || null) === id && !r.excluded);
    const sum = (f) => mine.filter(f).reduce((s, r) => s + r.amount, 0);
    const notInternal = (r) => !r.flags.some((f) => ['INTERNAL', 'CARD_BILL'].includes(f.code));
    out.push({
      entity: id,
      name: id ? cfg.entities.find((e) => e.id === id)?.name : '(모름)',
      card: sum((r) => r.kind === 'card' && r.direction === 'out'),
      bank: sum((r) => r.kind === 'bank' && r.direction === 'out' && notInternal(r)),
      evidenceOnly: sum((r) => EVIDENCE.has(r.kind) && r.direction === 'out' && !r.paidBy && r.date && (r.currency || 'KRW') === 'KRW'),
      income: sum((r) => r.direction === 'in' && (r.kind === 'bank' ? notInternal(r) : r.kind !== 'bank' && PAYMENT.has(r.kind))),
      salesInvoices: sum((r) => r.kind === 'tax-invoice' && r.direction === 'in'),
      vatPurchase: mine.filter((r) => ['tax-invoice', 'cash-receipt', 'biz-card'].includes(r.kind) && r.direction === 'out').reduce((s, r) => s + (r.vat || 0), 0),
      vatSales: mine.filter((r) => r.kind === 'tax-invoice' && r.direction === 'in').reduce((s, r) => s + (r.vat || 0), 0),
      flags: mine.reduce((m, r) => { for (const f of r.flags) m[f.code] = (m[f.code] || 0) + 1; return m; }, {}),
      rows: mine.length,
      diffs: diffs.filter((d) => d.entity === id),
    });
  }
  return out;
}

export const flagText = (f) => `${FLAGS[f.code]?.ko || f.code}`;
export const describe = (r) => `${r.date || '날짜?'} ${r.desc || ''} ${r.currency && r.currency !== 'KRW' ? r.currency + ' ' + r.amount : won(r.amount) + '원'}`;
