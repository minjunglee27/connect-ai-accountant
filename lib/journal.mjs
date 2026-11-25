// `export`: the month as a plain-text double-entry journal for Beancount (view it in Fava) or hledger.
// Those tools are not included (Beancount GPL-2.0, hledger GPL-3.0, Fava MIT): install them yourself if you want them.
// We only write their text format. The account names are suggestions; your tax accountant decides.
import {loadConfig, loadLedger} from './workspace.mjs';
import {reconcile, parsePeriod} from './reconcile.mjs';

const MAP = [
  [/소프트웨어|구독/, 'Software'], [/클라우드|호스팅/, 'Cloud'], [/결제·플랫폼|수수료/, 'Fees'], [/광고/, 'Advertising'], [/통신/, 'Telecom'],
  [/여비교통/, 'Travel'], [/차량/, 'Vehicle'], [/기업업무추진비|접대/, 'Entertainment'], [/복리후생/, 'Meals'], [/도서/, 'Books'], [/교육/, 'Training'],
  [/소모품|비품/, 'Supplies'], [/임차료/, 'Rent'], [/세금/, 'Taxes'],
];
const acct = (s) => (MAP.find(([re]) => re.test(s || '')) || [null, 'Uncategorized'])[1];
const ent = (id) => String(id || 'Unknown').replace(/[^A-Za-z0-9]/g, '').replace(/^./, (c) => c.toUpperCase()) || 'Unknown';
const quote = (s) => String(s || '').replace(/"/g, "'");

export function journal(ws, periodText, {format = 'beancount'} = {}) {
  const cfg = loadConfig(ws);
  const per = parsePeriod(periodText);
  const {records} = reconcile(loadLedger(ws).records, cfg, {period: per});
  const rows = records.filter((r) => ['card', 'bank'].includes(r.kind) && r.date && !r.flags.some((f) => ['CARD_BILL'].includes(f.code)));
  const opened = new Set();
  const lines = [];
  const bean = format === 'beancount';
  const post = (a, amt) => (amt === null ? `  ${a}` : `  ${a}  ${amt} KRW`);
  for (const r of rows) {
    const E = ent(r.entity);
    const src = r.kind === 'card' ? `Liabilities:${E}:Card${String(r.card || '').replace(/\D/g, '').slice(-4) || 'X'}` : `Assets:${E}:Bank${String(r.account || '').replace(/\D/g, '').slice(-4) || 'X'}`;
    const internal = r.flags.some((f) => f.code === 'INTERNAL');
    const other = internal ? `Equity:${E}:Transfers` : r.direction === 'in' ? `Income:${E}:Sales` : `Expenses:${E}:${acct(r.account_suggest)}`;
    const amt = Math.round(r.amount);
    for (const a of [src, other]) opened.add(a);
    const flag = r.flags.some((f) => ['FOREIGN_NO_INVOICE', 'NO_EVIDENCE', 'PG', 'NO_ENTITY', 'ENTITY_MIX'].includes(f.code)) ? '!' : '*';
    if (bean) {
      lines.push(`${r.date} ${flag} "${quote(r.desc)}" "${quote(r.account_suggest || '')}"`, `  source: "${quote(r.source.file)}"`);
      lines.push(r.direction === 'in' ? post(src, amt) : post(other, amt), r.direction === 'in' ? post(other, -amt) : post(src, -amt), '');
    } else {
      lines.push(`${r.date} ${flag} ${r.desc}  ; ${r.account_suggest || ''} source: ${r.source.file}`);
      lines.push(r.direction === 'in' ? `    ${src}  ${amt} KRW` : `    ${other}  ${amt} KRW`, r.direction === 'in' ? `    ${other}` : `    ${src}`, '');
    }
  }
  const head = bean
    ? ['; connect-ai-accountant export for Beancount (open with: fava this-file.beancount). Account names are suggestions.', 'option "operating_currency" "KRW"', '', ...[...opened].sort().map((a) => `${per.from} open ${a}`), '']
    : ['; connect-ai-accountant export for hledger (hledger -f this-file.journal balance). Account names are suggestions.', ''];
  return head.concat(lines).join('\n') + '\n';
}
