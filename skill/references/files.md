# Files and settings

## accountant.json

```json
{
  "entities": [
    {"id": "studio", "name": "내 개인사업자 이름", "type": "개인일반", "fiscalYearEnd": 12, "cards": ["5678"], "accounts": ["1122"], "default": true},
    {"id": "corp", "name": "내 법인 이름", "type": "법인", "fiscalYearEnd": 12, "cards": ["9012"], "accounts": ["3344"]}
  ],
  "ownNames": ["대표 이름", "사업체 이름"],
  "matchDays": 3,
  "fx": {"USD": 1400},
  "rules": [{"account": "소모품비", "words": ["가게 이름"]}],
  "holidays": ["2027-02-08"]
}
```

- `type`: 개인일반 (일반과세자), 개인간이 (간이과세자), 법인.
- `about`: one line about the business, shown under its name on the page (optional).
- `sample`: true only for invented data; the page then says 가상 예시 데이터.
- `sincere`: true if the business is a 성실신고확인 대상 (the calendar moves 종합소득세 to 6/30 and 법인세 one month later).
- `cards`, `accounts`: the **last 4 digits** only. Longer numbers are refused.
- `ownNames`: bank transfers to or from these names are marked INTERNAL (not an expense).
- `fx`: only used when a card row has no foreign amount column; matches made with it are marked FX_ESTIMATE.
- `rules`: your own first guess at the account for a merchant word. Checked before the built-in list.
- `holidays`: lunar holidays and substitute holidays for the calendar (the kit knows only the fixed solar ones).
- Which business a row belongs to: the `inbox/<id>/` folder it is in, else the card / account last 4 digits, else the entity with `"default": true`.

## Output (out/)

| File | What |
|---|---|
| `out/<period>/비용표_<period>.xlsx` | 요약 · 지출 · 수입 · 증빙 · 확인필요 · 파일 sheets |
| `out/<period>/지출_<period>.csv` | the 지출 sheet as CSV |
| `out/<period>/빠진자료_<period>.md` | missing files, why, where to get them, where to put them |
| `out/<period>/절세점검_<period>.md` | the checklist with sources |
| `out/<period>/index.html` | the one-page report: per business totals, 확인할 것, 빠진 자료, 세무사님께 보낼 것, questions, dates. Every count is the number of rows it shows |
| `out/세무사_전달_<name>_<period>/` + `.zip` | 00_읽어주세요.md, 01_비용표.xlsx, 02_증빙/ (renamed date_seller_amount), 03_원본자료/, 03_확인필요.csv, 04_빠진자료.md |
| `ledger/records.json` | every imported row (masked card / account numbers) |

## Kinds of rows

card (카드사 내역) · bank (계좌) · tax-invoice (전자세금계산서) · cash-receipt (현금영수증) · biz-card (홈택스 사업용카드 자료) · receipt (mail, PDF, photo).
Card and bank rows are the payments. Receipts, 세금계산서 and 현금영수증 are evidence and get matched to them (same amount, within `matchDays` days; 세금계산서 within 45 days; foreign receipts by the card's foreign amount).
