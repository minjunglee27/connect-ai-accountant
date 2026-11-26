// Makes examples/demo: invented sample data for the demo and the tests. Every name, number and ID here is made up.
// node scripts/make-fixtures.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeXlsx} from '../lib/xlsx.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = path.join(KIT, 'examples', 'demo');
fs.rmSync(D, {recursive: true, force: true});
const put = (rel, data) => { const f = path.join(D, rel); fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, data); };

put('accountant.json', JSON.stringify({
  $about: 'Invented sample: one owner, two businesses. Every name and number is made up.',
  sample: true,
  entities: [
    {id: 'studio', name: '샘플스튜디오', type: '개인일반', about: '1인 디자인·영상 스튜디오', fiscalYearEnd: 12, cards: ['5678'], accounts: ['1122'], default: true},
    {id: 'lab', name: '샘플랩 주식회사', type: '법인', about: '소프트웨어 구독 서비스', fiscalYearEnd: 12, cards: ['9012'], accounts: ['3344']},
  ],
  ownNames: ['샘플스튜디오', '샘플랩', '홍길동'],
  matchDays: 3,
  fx: {USD: 1400},
  rules: [{account: '소모품비 또는 비품(자산) 확인', words: ['샘플마켓']}],
  holidays: [],
}, null, 2) + '\n');

// 1) card export (UTF-8 with BOM), title rows first like real exports
put('inbox/studio/샘플카드_이용내역_2026-10.csv', '﻿' + [
  '샘플카드 이용내역 (예시 데이터)',
  '조회기간,2026.10.01 ~ 2026.10.31',
  '',
  '이용일자,이용카드,가맹점명,이용금액,해외이용금액,통화,승인번호,취소여부',
  '2026.10.02,1234-56**-****-5678,CLOUDNOTE INC,"28,140",20.00,USD,30010001,',
  '2026.10.05,1234-56**-****-5678,스타벅스 역삼점,"6,500",,,30010002,',
  '2026.10.08,1234-56**-****-5678,토스페이먼츠,"132,000",,,30010003,',
  '2026.10.09,1234-56**-****-5678,GS칼텍스 역삼주유소,"55,000",,,30010010,',
  '2026.10.11,1234-56**-****-5678,샘플마켓,"45,900",,,30010004,',
  '2026.10.15,1234-56**-****-5678,샘플마켓,"45,900",,,30010004,취소',
  '2026.10.18,1234-56**-****-5678,PIXELFRAME.COM,"21,105",15.00,USD,30010005,',
  '2026.10.19,1234-56**-****-5678,SKETCHBOX LLC,"14,060",9.99,USD,30010006,',
  '2026.10.21,1234-56**-****-5678,카카오T 택시,"18,300",,,30010007,',
  '2026.10.22,1234-56**-****-5678,라온플라워 꽃집,"49,000",,,30010011,',
  '2026.10.24,9876-54**-****-7777,다이소 선릉점,"8,000",,,30010008,',
  '2026.10.27,1234-56**-****-5678,교보문고,"32,000",,,30010009,',
  '합계,,,"404,105",,,,',
].join('\r\n') + '\r\n');

// 2) bank export in EUC-KR (what many Korean banks still give you)
const bank = [
  '샘플은행 거래내역조회',
  '계좌번호 : 110-222-331122',
  '',
  '거래일시,적요,출금액,입금액,잔액',
  '2026-10-03 10:20,디자인랩,"550,000",0,"9,450,000"',
  '2026-10-10 09:00,샘플카드 카드대금,"380,000",0,"9,070,000"',
  '2026-10-12 14:05,샘플랩,"1,000,000",0,"8,070,000"',
  '2026-10-16 11:30,테헤란빌딩관리,"110,000",0,"7,960,000"',
  '2026-10-20 08:10,스마트스토어정산,0,"2,350,000","10,310,000"',
  '2026-10-25 17:45,이OO 강사료,"300,000",0,"10,010,000"',
  '2026-10-26 10:00,에이컴퍼니,0,"3,300,000","13,310,000"',
].join('\r\n') + '\r\n';
// Node has no EUC-KR encoder, so write the EUC-KR bytes from a small table of the characters we use
put('inbox/studio/샘플은행_거래내역_2026-10.csv', eucKr(bank));

// 3) 홈택스 lists (xlsx), with a title row like the real downloads
const x = (rows) => writeXlsx([{name: '목록', rows}]);
put('inbox/studio/홈택스_세금계산서_매입_2026-10.xlsx', x([['전자세금계산서 매입 목록 (예시)'], [], ['작성일자', '승인번호', '공급자사업자등록번호', '상호', '공급가액', '세액', '합계금액'], ['2026-10-01', '20261001-41000000-00000001', '123-45-67890', '디자인랩', 500000, 50000, 550000]]));
put('inbox/studio/홈택스_세금계산서_매출_2026-10.xlsx', x([['전자세금계산서 매출 목록 (예시)'], [], ['작성일자', '승인번호', '공급받는자사업자등록번호', '공급받는자상호', '공급가액', '세액', '합계금액'], ['2026-10-26', '20261026-41000000-00000002', '234-56-78901', '에이컴퍼니', 3000000, 300000, 3300000]]));
put('inbox/studio/홈택스_현금영수증_매입_2026-10.xlsx', x([['현금영수증 매입내역 (예시)'], ['거래일자', '가맹점명', '공급가액', '부가세', '합계금액', '승인번호', '용도'], ['2026-10-16', '테헤란빌딩관리', 100000, 10000, 110000, 'T0000001', '지출증빙']]));
put('inbox/studio/홈택스_사업용카드_매입_2026-10.xlsx', x([['사업용 신용카드 매입내역 (예시)'], ['승인일자', '카드번호', '가맹점명', '공급가액', '세액', '합계', '공제여부'],
  ['2026-10-05', '1234-56**-****-5678', '스타벅스 역삼점', 5909, 591, 6500, '공제'],
  ['2026-10-08', '1234-56**-****-5678', '토스페이먼츠', 120000, 12000, 132000, '공제'],
  ['2026-10-09', '1234-56**-****-5678', 'GS칼텍스 역삼주유소', 50000, 5000, 55000, '불공제'],
  ['2026-10-11', '1234-56**-****-5678', '샘플마켓', 41727, 4173, 45900, '공제'],
  ['2026-10-15', '1234-56**-****-5678', '샘플마켓', -41727, -4173, -45900, '공제'],
  ['2026-10-21', '1234-56**-****-5678', '카카오T 택시', 16636, 1664, 18300, '불공제'],
  ['2026-10-22', '1234-56**-****-5678', '라온플라워 꽃집', 44545, 4455, 49000, '불공제']]));

// 4) mails saved as .eml
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n');
const eml = ({from, subject, date, html, attach}) => {
  const B = 'b0undary42';
  const parts = [`--${B}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(html)}\r\n`];
  if (attach) parts.push(`--${B}\r\nContent-Type: application/pdf; name="${attach.name}"\r\nContent-Disposition: attachment; filename="${attach.name}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${attach.data.toString('base64').replace(/.{76}/g, '$&\r\n')}\r\n`);
  return `From: ${from}\r\nTo: owner@example.com\r\nSubject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=\r\nDate: ${date}\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="${B}"\r\n\r\n${parts.join('')}--${B}--\r\n`;
};
put('inbox/studio/mail/cloudnote_receipt.eml', eml({from: '"Cloudnote Receipts" <receipts@cloudnote.example>', subject: 'Your Cloudnote receipt #CN-2026-1002', date: 'Fri, 02 Oct 2026 03:12:00 +0000',
  html: '<html><body><h1>Receipt from Cloudnote, Inc.</h1><p>Receipt number CN-2026-1002</p><table><tr><td>Date paid</td><td>October 2, 2026</td></tr><tr><td>Cloudnote Pro (monthly)</td><td>$20.00</td></tr><tr><td>Amount paid</td><td>$20.00</td></tr></table><p>Questions? Visit cloudnote.example/help</p></body></html>'}));
put('inbox/studio/mail/샘플마켓_결제완료.eml', eml({from: '"샘플마켓" <order@samplemarket.example>', subject: '[샘플마켓] 결제가 완료되었습니다', date: 'Sun, 11 Oct 2026 05:40:00 +0000',
  html: '<html><body><p>주문해 주셔서 감사합니다.</p><p>주문번호 SM20261011001</p><p>결제일시 2026-10-11 14:39</p><p>상품: 사무용 모니터암 1개</p><p>총 결제금액 45,900원</p></body></html>'}));
put('inbox/studio/mail/뉴스레터.eml', eml({from: '"샘플 뉴스" <news@samplenews.example>', subject: '이번 주 소식', date: 'Mon, 12 Oct 2026 00:00:00 +0000', html: '<p>이번 주 소식을 전해 드려요. 할인 쿠폰은 다음 주에!</p>'}));
put('inbox/studio/mail/pagenote_receipt.eml', eml({from: '"Pagenote Labs" <receipts@pagenote.example>', subject: 'Your receipt from Pagenote Labs #PN-7781', date: 'Wed, 14 Oct 2026 02:00:00 +0000',
  html: '<html><body><h2>Receipt from Pagenote Labs, Inc.</h2><p>Receipt number PN-7781</p><p>Date paid October 14, 2026</p><p>Plus plan (monthly) $10.00</p><p>Amount paid $10.00</p></body></html>'}));
put('inbox/studio/mail/결제실패_확인요청.eml', eml({from: '"Billing Support" <alert@billing-check.example>', subject: '[긴급] 결제가 실패했어요. 카드 정보를 다시 입력해 주세요', date: 'Thu, 22 Oct 2026 09:00:00 +0000',
  html: '<p>고객님의 결제가 실패했어요. 아래 링크에서 카드 번호와 비밀번호를 다시 입력해 주세요. 24시간 안에 안 하시면 계정이 정지돼요.</p><p><a href="https://billing-check.example/verify">지금 확인하기</a></p>'}));
put('inbox/studio/mail/sketchbox_invoice.eml', eml({from: '"Sketchbox Billing" <billing@sketchbox.example>', subject: 'Invoice INV-0042 from Sketchbox LLC', date: 'Mon, 19 Oct 2026 01:00:00 +0000',
  html: '<p>Your invoice is attached.</p>', attach: {name: 'Sketchbox_INV-0042.pdf', data: pdf(['Sketchbox LLC', 'Invoice number INV-0042', 'Date of issue October 19, 2026', 'Sketchbox Starter plan  $9.99', 'Amount due $9.99 USD'])}}));

// 5) the corporation (법인): card xlsx and bank csv
put('inbox/lab/법인카드_이용내역_2026-10.xlsx', x([['승인일자', '카드번호', '가맹점명', '승인금액', '해외이용금액', '통화'],
  ['2026-10-03', '4321-98**-****-9012', 'NIMBUSCLOUD LLC', 119560, 85.4, 'USD'],
  ['2026-10-07', '4321-98**-****-9012', '클라우드호스팅(주)', 330000, '', ''],
  ['2026-10-14', '4321-98**-****-9012', '토스페이먼츠', 132000, '', ''],
  ['2026-10-20', '4321-98**-****-9012', '샘플애즈 광고', 200000, '', ''],
  ['2026-10-23', '4321-98**-****-9012', '한우마을 식당', 286000, '', '']]));
put('inbox/lab/법인계좌_거래내역_2026-10.csv', '\ufeff' + ['계좌번호: 220-333-443344', '거래일자,내용,출금액,입금액,잔액',
  '2026-10-12,샘플스튜디오,0,"1,000,000","5,000,000"',
  '2026-10-15,비컴퍼니,0,"2,200,000","7,200,000"',
  '2026-10-25,김OO 개발 외주,"1,650,000",0,"5,550,000"',
  '2026-10-28,사무실 임대료,"770,000",0,"4,780,000"',
].join('\r\n') + '\r\n');
put('inbox/lab/홈택스_세금계산서_매입_2026-10.xlsx', x([['전자세금계산서 매입 목록 (예시)'], [], ['작성일자', '승인번호', '공급자사업자등록번호', '상호', '공급가액', '세액', '합계금액'], ['2026-10-28', '20261028-41000000-00000003', '345-67-89012', '테헤란오피스', 700000, 70000, 770000]]));
put('inbox/lab/홈택스_세금계산서_매출_2026-10.xlsx', x([['전자세금계산서 매출 목록 (예시)'], [], ['작성일자', '승인번호', '공급받는자사업자등록번호', '공급받는자상호', '공급가액', '세액', '합계금액'], ['2026-10-15', '20261015-41000000-00000004', '456-78-90123', '비컴퍼니', 2000000, 200000, 2200000]]));
put('inbox/lab/mail/샘플애즈_영수증.eml', eml({from: '"샘플애즈" <billing@sampleads.example>', subject: '[샘플애즈] 10월 광고비 결제 영수증', date: 'Tue, 20 Oct 2026 06:00:00 +0000',
  html: '<html><body><p>샘플애즈 광고비 결제 영수증</p><p>결제일 2026년 10월 20일</p><p>광고 계정 결제</p><p>총 결제금액 200,000원</p></body></html>'}));

console.log('examples/demo written');

// ---- helpers ----
function pdf(lines) {
  const content = 'BT /F1 14 Tf 72 760 Td 18 TL\n' + lines.map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) '`).join('\n') + '\nET';
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`];
  let out = '%PDF-1.4\n';
  const off = [];
  objs.forEach((o, i) => { off.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

// EUC-KR bytes: use the decoder to build a reverse table for the syllables we need (Node can decode EUC-KR but not encode it).
function eucKr(text) {
  const need = new Set([...text].filter((c) => c.charCodeAt(0) > 127));
  const map = new Map();
  const dec = new TextDecoder('euc-kr');
  for (let a = 0xb0; a <= 0xc8 && map.size < need.size; a++) for (let b = 0xa1; b <= 0xfe; b++) {
    const ch = dec.decode(Buffer.from([a, b]));
    if (need.has(ch) && !map.has(ch)) map.set(ch, [a, b]);
  }
  for (let a = 0xa1; a <= 0xac; a++) for (let b = 0xa1; b <= 0xfe; b++) { const ch = dec.decode(Buffer.from([a, b])); if (need.has(ch) && !map.has(ch)) map.set(ch, [a, b]); }
  const out = [];
  for (const c of text) {
    if (c.charCodeAt(0) <= 127) out.push(c.charCodeAt(0));
    else if (map.has(c)) out.push(...map.get(c));
    else throw new Error(`no EUC-KR byte pair for ${c}`);
  }
  return Buffer.from(out);
}
