# 홈택스: what to download (read only)

The user logs in. You only search, look and download. Menu names change when 홈택스 is redesigned, so use the search box at the top with the words below.

## Before you start

- Ask which business first (개인사업자 and 법인 are separate logins).
- Do the login hand-off (`ACCT handoff hometax`, and the section in SKILL.md): open https://www.hometax.go.kr in the user's browser (Ego Lite or Chrome; CONNECT AI Browser keeps 홈택스 off for agents, on its deny list), stop at the login screen and say "홈택스 로그인 화면 열어 뒀어요. 로그인은 직접 해 주세요. 다 되면 '됐어요' 라고 말해 주시면 이어서 할게요." In Ego Lite call `task.handOff()` and end the round. Go on only after they say 됐어요, and check by looking that the page shows them logged in.
- Never press: 신고서 제출, 납부, 발급, 수정, 삭제, 정보 변경, 동의. If a page asks for any of that, stop and tell the user.

## The lists

| What | Search box | On the page | Save as |
|---|---|---|---|
| 전자세금계산서 매입 | 목록조회 | 전자(세금)계산서 목록조회 → 매입 → 기간 → 조회 → 엑셀 | `세금계산서_매입_<기간>.xlsx` |
| 전자세금계산서 매출 | 목록조회 | 같은 화면 → 매출 | `세금계산서_매출_<기간>.xlsx` |
| 현금영수증 매입 (지출증빙) | 현금영수증 매입내역 | 기간 → 조회 → 엑셀 | `현금영수증_매입_<기간>.xlsx` |
| 현금영수증 매출 | 현금영수증 매출내역 | 건별 → 엑셀 | `현금영수증_매출_<기간>.xlsx` |
| 사업용 신용카드 매입 (개인사업자) | 사업용 신용카드 매입내역 | 기간 → 조회 → 엑셀 | `사업용카드_매입_<기간>.xlsx` |
| 지난 신고서, 접수증 | 신고내역 조회 | PDF로 보기 / 저장 | as is |

Put every file in `inbox/<entity id>/`. Keep the words 매입, 매출, 현금영수증, 사업용카드 in the file name: the importer reads the kind from it.

## Good to know (say it to the user when it matters)

- 사업용 신용카드 data for a month usually shows up in 홈택스 around the middle of the next month. A TOTAL_DIFF right after month end is often just that.
- Foreign charges (overseas SaaS, ads) are often not in 홈택스 card data. Their evidence is the invoice from the service.
- Card payments that go through a payment gateway (토스페이먼츠, KG이니시스, NHN KCP, 나이스페이 …) show the gateway, not the shop. The card company's statement detail or the order history shows the real seller.
- 법인카드 is collected by 홈택스 automatically; personal cards used for a 개인사업자 must be registered as 사업용 신용카드 to show up.
