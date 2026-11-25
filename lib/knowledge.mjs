// What the accountant knows about merchants: payment gateways (the real seller is hidden behind them),
// overseas services (often missing from 홈택스 card data), and a first guess at the account (계정과목).
// The account is only a suggestion for your tax accountant (세무사) to confirm. Add your own in accountant.json "rules".

// Payment gateways and pay services: the card statement shows them, not the shop you bought from.
export const PG = [
  '토스페이먼츠', 'TOSSPAYMENTS', 'TOSS PAYMENTS', '나이스페이', '나이스정보통신', 'NICEPAY', 'KG이니시스', '이니시스', 'INICIS', 'NHN KCP', 'KCP', '한국사이버결제',
  '헥토파이낸셜', '헥토', '다날', 'DANAL', '카카오페이', 'KAKAOPAY', '네이버페이', 'NAVERPAY', 'NAVER PAY', '쿠팡페이', 'COUPANG PAY', '페이코', 'PAYCO',
  '스마일페이', '세틀뱅크', '페이레터', 'KSNET', '갤럭시아', 'PAYPAL', 'PAYPAL *', 'PADDLE', '2CO', 'FASTSPRING',
];

// Overseas services that commonly bill a Korean card in a foreign currency.
export const FOREIGN = [
  'OPENAI', 'CHATGPT', 'ANTHROPIC', 'CLAUDE.AI', 'GOOGLE', 'GOOGLE CLOUD', 'GSUITE', 'WORKSPACE', 'YOUTUBE', 'AWS', 'AMAZON WEB SERVICES', 'MICROSOFT', 'AZURE', 'GITHUB',
  'VERCEL', 'NETLIFY', 'CLOUDFLARE', 'NOTION', 'FIGMA', 'ADOBE', 'CANVA', 'ELEVENLABS', 'MIDJOURNEY', 'RUNWAY', 'ZOOM', 'SLACK', 'DROPBOX', 'APPLE.COM', 'ITUNES',
  'SUPABASE', 'FIREBASE', 'DIGITALOCEAN', 'HEROKU', 'RENDER.COM', 'FLY.IO', 'REPLICATE', 'HUGGINGFACE', 'CURSOR', 'ANYSPHERE', 'PERPLEXITY', 'SQUARESPACE', 'SHOPIFY',
  'GODADDY', 'NAMECHEAP', 'UDEMY', 'COURSERA', 'LINKEDIN', 'META', 'FACEBK', 'X CORP', 'TWITTER', 'SPOTIFY', 'LEMON SQUEEZY', 'POLAR', 'STRIPE',
];

// First guess at the account, by words in the merchant name. Order matters: the first hit wins.
export const CATEGORY_RULES = [
  {account: '지급수수료(소프트웨어·구독)', words: ['OPENAI', 'CHATGPT', 'ANTHROPIC', 'CLAUDE', 'GITHUB', 'VERCEL', 'NETLIFY', 'NOTION', 'FIGMA', 'ADOBE', 'CANVA', 'ELEVENLABS', 'MIDJOURNEY', 'RUNWAY', 'ZOOM', 'SLACK', 'DROPBOX', 'CURSOR', 'ANYSPHERE', 'PERPLEXITY', 'REPLICATE', 'HUGGINGFACE', 'GSUITE', 'WORKSPACE', '소프트웨어', '구독']},
  {account: '지급수수료(클라우드·호스팅)', words: ['AWS', 'AMAZON WEB SERVICES', 'GOOGLE CLOUD', 'AZURE', 'CLOUDFLARE', 'SUPABASE', 'FIREBASE', 'DIGITALOCEAN', 'HEROKU', 'RENDER.COM', 'FLY.IO', '호스팅', '도메인', 'GODADDY', 'NAMECHEAP', '가비아', '카페24']},
  {account: '지급수수료(결제·플랫폼 수수료)', words: ['수수료', 'STRIPE', 'PAYPAL FEE', 'POLAR', 'LEMON SQUEEZY', '정산']},
  {account: '광고선전비', words: ['광고', 'META', 'FACEBK', 'GOOGLE ADS', '네이버 광고', '카카오 광고', 'ADS', '홍보', '인쇄 광고']},
  {account: '통신비', words: ['SKT', 'SK텔레콤', 'KT ', '케이티', 'LG유플러스', 'LGU+', '인터넷', '통신', '우체국 택배', '택배']},
  {account: '여비교통비', words: ['택시', '카카오T', '카카오 T', 'KTX', '코레일', 'SRT', '항공', 'AIR', '고속버스', '티머니', '호텔', 'HOTEL', 'AIRBNB']},
  {account: '차량유지비(업무용승용차 확인)', words: ['주유', '오일뱅크', 'GS칼텍스', 'S-OIL', 'SK에너지', '주차', '하이패스', '세차', '자동차보험']},
  {account: '기업업무추진비(접대비) 확인', words: ['접대', '선물', '꽃집', '플라워', '골프']},
  {account: '복리후생비 또는 기업업무추진비 확인', words: ['식당', '음식', '커피', '스타벅스', 'STARBUCKS', '카페', '베이커리', '배달의민족', '요기요', '쿠팡이츠']},
  {account: '도서인쇄비', words: ['교보문고', '예스24', 'YES24', '알라딘', '도서', '서점', '인쇄', 'KINDLE']},
  {account: '교육훈련비', words: ['교육', '강의', '세미나', 'UDEMY', 'COURSERA', '클래스101', '인프런', '패스트캠퍼스']},
  {account: '소모품비 또는 비품(자산) 확인', words: ['쿠팡', 'COUPANG', '다이소', '오피스', '문구', '11번가', 'G마켓', '옥션', '네이버쇼핑', '하이마트', '전자랜드', 'APPLE STORE', '애플스토어']},
  {account: '임차료', words: ['임대료', '월세', '관리비', '공유오피스', '위워크', 'WEWORK', '패스트파이브']},
  {account: '세금과공과(비용 처리 여부 확인)', words: ['국세', '지방세', '세금', '과태료', '4대보험', '국민연금', '건강보험']},
];

const norm = (s) => String(s || '').toUpperCase().replace(/\s+/g, ' ');
export const isPG = (desc) => PG.some((w) => norm(desc).includes(norm(w)));
export const isForeignName = (desc) => FOREIGN.some((w) => norm(desc).includes(norm(w))) || /\*|\.COM\b|\bINC\b|\bLLC\b|\bLTD\b/.test(norm(desc)) && /^[\x20-\x7e]+$/.test(String(desc || ''));
export function guessAccount(desc, rules = []) {
  const d = norm(desc);
  for (const r of [...rules, ...CATEGORY_RULES]) if ((r.words || []).some((w) => d.includes(norm(w)))) return r.account;
  return '';
}
