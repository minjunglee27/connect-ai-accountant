// What to search in your mail, and what to download from 홈택스, for one period.
// Your agent opens these in YOUR logged-in browser (CONNECT AI Browser, Ego Lite or Chrome). You do every login, certificate and 2FA step.
import {parsePeriod} from './reconcile.mjs';

export function mailQueries(periodText) {
  const per = parsePeriod(periodText);
  const after = per.from.replace(/-/g, '/');
  const end = new Date(Date.parse(per.to + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10).replace(/-/g, '/');
  const words = '(receipt OR invoice OR 영수증 OR 결제 OR 세금계산서 OR 계산서 OR "payment confirmation" OR "your order" OR 주문)';
  return {
    period: per,
    gmail: [
      `${words} after:${after} before:${end} has:attachment`,
      `${words} after:${after} before:${end} -has:attachment -category:promotions`,
      `from:(stripe.com OR paddle.com OR paypal.com OR lemonsqueezy.com OR polar.sh) after:${after} before:${end}`,
    ],
    naver: ['영수증', '결제', '세금계산서', 'receipt', 'invoice'].map((w) => `${w} (기간: ${per.from} ~ ${per.to})`),
    save: [
      'Gmail: open the mail → ⋮ (More) → Download message → saves a .eml file. Put it in inbox/.',
      'Naver Mail: open the mail → 더보기 → 원본 저장 (or download the attached PDF). Put it in inbox/.',
      'A PDF attachment alone is fine too. Promotions and newsletters: skip.',
    ],
  };
}

export const HOMETAX = [
  {what: '전자세금계산서 매입 목록', search: '목록조회', steps: '전자(세금)계산서 목록조회 → 매입 → 기간 → 조회 → 엑셀 내려받기', name: '세금계산서_매입_<기간>.xlsx', kind: 'tax-invoice', direction: 'out'},
  {what: '전자세금계산서 매출 목록', search: '목록조회', steps: '전자(세금)계산서 목록조회 → 매출 → 기간 → 조회 → 엑셀 내려받기', name: '세금계산서_매출_<기간>.xlsx', kind: 'tax-invoice', direction: 'in'},
  {what: '현금영수증 매입내역 (지출증빙)', search: '현금영수증 매입내역', steps: '사업자 현금영수증 매입내역 조회 → 기간 → 조회 → 엑셀', name: '현금영수증_매입_<기간>.xlsx', kind: 'cash-receipt', direction: 'out'},
  {what: '현금영수증 매출내역', search: '현금영수증 매출내역', steps: '매출내역 조회 → 건별 → 엑셀', name: '현금영수증_매출_<기간>.xlsx', kind: 'cash-receipt', direction: 'in'},
  {what: '사업용 신용카드 매입내역 (개인사업자)', search: '사업용 신용카드 매입내역', steps: '사업용 신용카드 매입내역 조회 → 기간 → 조회 → 엑셀', name: '사업용카드_매입_<기간>.xlsx', kind: 'biz-card', direction: 'out'},
  {what: '신고 내역 (지난 신고서, 납부서)', search: '신고내역 조회', steps: '세금 신고 → 신고내역 조회 → 접수증, 신고서 PDF', name: '(PDF 그대로)', kind: null},
];

export const HOMETAX_RULES = [
  '홈택스는 사용자 본인이 로그인해요. 공동·금융인증서, 간편인증, 아이디 비밀번호, 추가 인증 전부 사용자가 직접 해요. 에이전트는 그 화면에서 멈추고 기다려요.',
  '조회하고 엑셀 내려받기만 해요. 신고서 제출, 납부, 세금계산서 발급, 정보 변경 버튼은 누르지 않아요.',
  '메뉴 이름은 개편 때 바뀌어요. 위쪽 검색창에 "search" 말을 넣어서 찾아요.',
  '사업체가 둘이면 사업체마다 따로 로그인해요. 받은 파일은 inbox/<사업체 id>/ 에 넣어요.',
  '파일 이름에 매입, 매출, 현금영수증, 사업용카드 같은 말이 남아 있게 해 주세요. 종류를 거기서 알아봐요.',
];

// How the data gets here, said plainly. In Korea there is no open API a person can use for their own card or bank
// history: 마이데이터 and 오픈뱅킹 are for licensed or approved companies, and connection services (CODEF and others)
// need a contract and the person's bank login details. So the kit uses three routes the person already has, and
// nothing logs in for them.
export const DATA_ROUTES = [
  {name: '홈택스', what: '전자세금계산서, 현금영수증, 사업용 카드 매입내역, 신고 내역', how: '사장님이 직접 로그인 (handoff hometax) → 에이전트가 목록을 조회해서 엑셀로 내려받기 → inbox/', note: '공식 자료라 가장 정확해요. 사업용 카드는 홈택스에 등록해 둔 카드만 보여요'},
  {name: '카드사 · 은행 엑셀', what: '카드 이용내역, 통장 거래내역', how: '카드사·은행 사이트나 앱에서 기간 조회 → 엑셀(xls, xlsx) 또는 메일 명세서(html) 저장 → inbox/', note: 'xls가 실제로는 HTML이거나 옛날 엑셀이어도 읽어요. 어떤 형식으로 읽었는지 import가 알려 줘요'},
  {name: '메일 영수증', what: '해외 서비스 인보이스, 쇼핑몰·배달 영수증, 카드 명세서 메일', how: 'mail-queries 로 검색어를 받아 Gmail · 네이버 메일에서 찾기 → .eml 로 저장 → inbox/', note: '첨부 PDF도 같이 읽어요'},
];
export const DATA_LIMITS = [
  '개인이 내 카드·통장 내역을 바로 가져올 수 있는 공개 API는 없어요. 마이데이터, 오픈뱅킹 API는 허가나 이용승인을 받은 회사가 쓰는 거예요.',
  '로그인은 늘 사장님이 직접 해요. 에이전트는 로그인 화면에서 멈추고, 비밀번호와 인증서는 다루지 않아요.',
  '나중에: CODEF 같은 연동 서비스는 계약과 키가 필요하고, 내 금융 로그인 정보를 그 서비스에 넘겨야 해요. 이 키트에는 넣지 않았어요.',
];
