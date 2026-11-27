# NOTICE

connect-ai-accountant is made by CONNECT AI LAB. Its own code (bin/, lib/, skill/, scripts/, tests/) is under the licence in LICENSE (MIT + Commons Clause). It has **no npm dependencies**: the zip, xlsx, CSV, e-mail and calendar code is written here on Node's own modules.

One third-party file is included: **Apache ECharts 5.6.0** (`vendor/echarts/echarts.min.js`, Apache-2.0, Copyright The Apache Software Foundation; its LICENSE and NOTICE are next to it). It is put inline into the dashboard page (`out/<period>/대시보드_<period>.html`) and the stage, so they open offline with no CDN.

## Open source it works with (MMA style: each one does what it is best at)

Apart from ECharts above, none of these are copied into this package. They are either called on your computer if you already have them, or the kit writes a file format they read.

| Project | Licence | How it is used | How |
|---|---|---|---|
| CONNECT AI Browser (`cab`, github.com/wonseokjung/connect-ai-browser) | MIT | the user's logged-in browser for mail and card sites, as the agent `accountant`, while the user does every login. 홈택스 and banks stay on its deny list | Used, not included |
| Ego Lite (`ego-browser`, lite.ego.app) | its own terms | the user's logged-in browser, so the agent can read mail and 홈택스 while the user does every login | Used, not included (agent skill `ego-browser`) |
| [invoice2data](https://github.com/invoice-x/invoice2data) | MIT | the idea of per-seller templates (keywords that identify the seller + one pattern per field) | Idea. Our own code and JSON format in `lib/receipts.mjs` |
| [poppler `pdftotext`](https://poppler.freedesktop.org/) | GPL-2.0 | text from PDF receipts | Used, not included (called if installed) |
| [Apache ECharts](https://github.com/apache/echarts) | Apache-2.0 | the dashboard charts (line, bar, stacked area, donut, waterfall, gauge) | Included, unchanged, in `vendor/echarts/` |
| [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) | Apache-2.0 | text from photos of receipts (kor + eng) | Used, not included (called if installed) |
| Apple PDFKit + Vision (macOS) | system frameworks | PDF text and receipt-photo OCR on a Mac with nothing installed | Called through our `lib/mactext.swift` |
| [Beancount](https://github.com/beancount/beancount) / [Fava](https://github.com/beancount/fava) | GPL-2.0 / MIT | plain-text double-entry ledger and its web view | We only write the Beancount text format (`export`) |
| [hledger](https://github.com/hledgerorg/hledger) | GPL-3.0 | plain-text accounting CLI | We only write the journal text format (`export --format hledger`) |
| [Upstage korean-tax-calc-mcp](https://github.com/UpstageAI/korean-tax-calc-mcp) | MIT | Korean tax calculation MCP, worth a look for comparing calculations | Not used. This kit does not calculate tax |
| [open.etaxbill](https://github.com/odinsoft-lab/open.etaxbill) | GPL-3.0-or-later | a 홈택스 e-tax-invoice project found in our research | Not used. No code, no scraping engine |

## Official sources

Deadlines and checklist items link to 국세청 (nts.go.kr) pages and 국가법령정보센터 (law.go.kr) articles. They are the basic rules; each year's notices, holidays and the user's own situation can change the answer, which is why every item is phrased as a question for a tax accountant.

## Example data

Everything in `examples/demo` (names, business numbers, card and account digits, amounts, sellers, mails, the PDF) is invented for the demo and the tests. `scripts/make-fixtures.mjs` shows how it was made. No real person's or business's data is in this package.
