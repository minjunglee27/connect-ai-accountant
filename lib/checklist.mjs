// 절세 점검표: legal checks with their official source (국세청, 국가법령정보센터) only.
// This is not tax advice. Each item is something to look for in your own data and a question to ask your tax accountant.
// Items whose "when" matches your data come first.

const L = (law, art) => ({name: `${law} ${art}`, url: `https://www.law.go.kr/법령/${encodeURIComponent(law)}/${encodeURIComponent(art)}`});
const NTS_PROOF = {name: '국세청 증빙 안내', url: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7794&mi=2458'};
const NTS_STARTUP = {name: '국세청 창업중소기업 세액감면 안내', url: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=239070&mi=41093'};

export const ITEMS = [
  {id: 'proof', for: 'all', title: '거래마다 적격증빙(세금계산서, 계산서, 카드전표, 지출증빙 현금영수증)이 필요한지, 예외는 없는지',
    look: '계좌이체로 낸 돈 중 증빙 없는 줄 (NO_EVIDENCE)', ask: '증빙을 못 찾은 이 돈들, 경비로 넣을 수 있는지, 증빙불비 가산세 대상인지 봐 주세요.',
    when: (c) => c.flags.NO_EVIDENCE > 0, sources: [L('법인세법', '제116조'), L('법인세법 시행령', '제158조'), L('소득세법', '제160조의2'), L('소득세법 시행령', '제208조의2'), NTS_PROOF]},
  {id: 'foreign', for: 'all', title: '해외 결제는 인보이스를 받아 두기',
    look: '외화 카드 결제 중 인보이스 없는 줄 (FOREIGN_NO_INVOICE)', ask: '해외 서비스 결제는 카드 내역이랑 인보이스로 증빙이 되는지, 부가세는 어떻게 되는지 봐 주세요.',
    when: (c) => c.flags.FOREIGN_NO_INVOICE > 0, sources: [NTS_PROOF, L('부가가치세법', '제39조')]},
  {id: 'bizcard', for: '개인', title: '개인사업자는 사업에 쓰는 카드를 홈택스에 사업용 신용카드로 등록',
    look: '설정에 없는 카드로 낸 줄 (UNREGISTERED_CARD), 카드사 합계와 홈택스 카드자료 차이 (TOTAL_DIFF)', ask: '사업에 쓰는 카드가 다 홈택스에 등록돼 있는지, 등록 안 된 카드 내역은 어떻게 넣는지 봐 주세요.',
    when: (c) => c.flags.UNREGISTERED_CARD > 0 || c.diffs > 0, sources: [NTS_PROOF]},
  {id: 'vat-no-credit', for: 'all', title: '부가세 매입세액공제가 안 되는 지출 따로 보기',
    look: '접대, 업무용승용차, 사업과 관계없는 지출로 보이는 줄', ask: '이번 기간 매입 중 매입세액공제가 안 되는 게 있는지 봐 주세요.',
    when: (c) => c.accounts.some((a) => /기업업무추진비|차량|접대/.test(a)), sources: [L('부가가치세법', '제39조')]},
  {id: 'entertainment', for: 'all', title: '기업업무추진비(접대비)는 한도와 증빙이 따로 있어요',
    look: '기업업무추진비로 분류된 줄', ask: '접대로 쓴 돈이 한도 안인지, 증빙이 맞는지 봐 주세요.',
    when: (c) => c.accounts.some((a) => /기업업무추진비|접대/.test(a)), sources: [L('법인세법', '제25조'), L('소득세법', '제35조')]},
  {id: 'car', for: 'all', title: '업무용승용차 비용은 따로 정리 (운행기록, 한도)',
    look: '주유, 주차, 하이패스, 자동차보험 같은 줄', ask: '차량 비용을 경비로 넣으려면 운행기록부가 필요한지, 한도가 얼마인지 봐 주세요.',
    when: (c) => c.accounts.some((a) => /차량/.test(a)), sources: [L('법인세법', '제27조의2'), L('소득세법', '제33조의2')]},
  {id: 'related', for: 'all', title: '내 사업체끼리 오간 돈은 실제 거래대로 (계약서, 세금계산서, 시가)',
    look: '사업체 간 이체 (INTERNAL), 두 사업체에 같은 금액 (ENTITY_MIX)', ask: '사업체끼리 오간 이 돈이 실제 거래로 인정되려면 무엇이 있어야 하는지 봐 주세요.',
    when: (c) => c.flags.ENTITY_MIX > 0 || (c.flags.INTERNAL > 0 && c.entities > 1), sources: [L('법인세법', '제52조'), L('소득세법', '제41조')]},
  {id: 'pg', for: 'all', title: '결제대행사 이름만 있는 카드 결제는 실제 판매처 확인',
    look: '토스페이먼츠, 이니시스, KCP 같은 이름만 있는 줄 (PG)', ask: '실제 판매처를 모르는 결제는 어떻게 분류하면 되는지 봐 주세요.',
    when: (c) => c.flags.PG > 0, sources: [NTS_PROOF]},
  {id: 'yellow-umbrella', for: '개인', title: '노란우산공제(소기업·소상공인 공제부금) 소득공제',
    look: '가입 여부, 올해 낸 금액', ask: '노란우산공제 소득공제를 받을 수 있는지, 얼마까지인지 봐 주세요.',
    when: () => false, sources: [L('조세특례제한법', '제86조의3')]},
  {id: 'bookkeeping-credit', for: '개인', title: '간편장부대상자가 복식부기로 장부를 쓰면 기장세액공제',
    look: '장부를 어떻게 쓰고 있는지', ask: '저는 간편장부대상자인지, 복식부기로 하면 기장세액공제를 받을 수 있는지 봐 주세요.',
    when: () => false, sources: [L('소득세법', '제56조의2')]},
  {id: 'biz-account', for: '개인', title: '복식부기의무자는 사업용 계좌 신고, 사용',
    look: '사업 돈이 개인 계좌로 오간 줄', ask: '사업용 계좌를 신고해야 하는 대상인지, 지금 계좌로 괜찮은지 봐 주세요.',
    when: () => false, sources: [L('소득세법', '제160조의5')]},
  {id: 'startup', for: 'all', title: '창업중소기업 세액감면',
    look: '창업일, 업종, 사업장 지역', ask: '창업중소기업 세액감면 대상인지, 몇 년 차까지인지 봐 주세요. 다른 감면이랑 같이 되는지도요.',
    when: () => false, sources: [L('조세특례제한법', '제6조'), NTS_STARTUP]},
  {id: 'sme', for: 'all', title: '중소기업 특별세액감면',
    look: '업종, 지역, 규모', ask: '중소기업 특별세액감면 대상인지, 창업 감면이랑 겹치면 어떻게 되는지 봐 주세요.',
    when: () => false, sources: [L('조세특례제한법', '제7조')]},
  {id: 'card-sales-credit', for: '개인', title: '개인사업자가 카드, 현금영수증 매출이 있으면 신용카드 등 발행세액공제 대상인지 확인',
    look: '매출 중 카드, 간편결제 비중', ask: '업종이랑 매출 규모로 봤을 때 신용카드매출전표 등 발행세액공제 대상인지 봐 주세요.',
    when: (c) => c.income > 0, sources: [L('부가가치세법', '제46조')]},
];

// ctx: {flags: {CODE: n}, accounts: [..], diffs: n, entities: n, income: n, types: Set}
export function checklist(ctx) {
  const types = ctx.types || new Set(['개인일반', '법인']);
  const hasPersonal = [...types].some((t) => t.startsWith('개인'));
  const items = ITEMS.filter((it) => it.for === 'all' || (it.for === '개인' && hasPersonal) || (it.for === '법인' && types.has('법인')));
  const c = {flags: {}, accounts: [], diffs: 0, entities: 1, income: 0, ...ctx};
  return items.map((it) => ({...it, hit: !!it.when(c)})).sort((a, b) => b.hit - a.hit);
}

export const DISCLAIMER_KO = '이 점검표는 세무 상담이 아니에요. 국세청 안내랑 법령 조문을 근거로, 내 자료에서 볼 곳이랑 세무사님께 여쭤볼 질문을 모은 거예요. 적용 여부랑 금액은 세무사님이 정해요.';
export const DISCLAIMER_EN = 'This is not tax advice. It lists, with official sources (국세청, 법령), what to look for in your own data and what to ask your tax accountant. Your tax accountant decides what applies.';
