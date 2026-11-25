// `month`: the monthly close. One workbook (요약, 지출, 수입, 증빙, 확인필요, 파일), the missing list and a desk page.
import fs from 'node:fs';
import path from 'node:path';
import {paths, loadConfig, loadLedger} from './workspace.mjs';
import {reconcile, summarize, parsePeriod, FLAGS, flagText} from './reconcile.mjs';
import {missingList, missingMarkdown} from './missing.mjs';
import {checklist, DISCLAIMER_KO} from './checklist.mjs';
import {deadlines} from './calendar.mjs';
import {writeXlsx} from './xlsx.mjs';
import {won, toCSV} from './parse.mjs';

const KIND_KO = {card: '카드', bank: '계좌', 'tax-invoice': '세금계산서', 'cash-receipt': '현금영수증', 'biz-card': '홈택스 카드자료', receipt: '영수증'};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function close(ws, periodText, {entity = null, today = new Date().toISOString().slice(0, 10)} = {}) {
  const cfg = loadConfig(ws);
  const p = paths(ws);
  const per = parsePeriod(periodText);
  const ledger = loadLedger(ws);
  if (!ledger.records.length) throw new Error('The ledger is empty. Put files in inbox/ and run import first.');
  const r = reconcile(ledger.records, cfg, {period: per});
  const pick = (x) => !entity || x.entity === entity;
  const view = r.records.filter(pick);
  const all = r.all.filter(pick);
  const ents = entity ? cfg.entities.filter((e) => e.id === entity) : cfg.entities;
  if (entity && !ents.length) throw new Error(`no entity "${entity}" in accountant.json`);
  const sub = {...cfg, entities: ents};
  const summary = summarize(view, sub, r.diffs.filter((d) => d.month >= per.from.slice(0, 7) && d.month <= per.to.slice(0, 7) && pick(d)));
  const missing = missingList(all, sub, per);
  const flagCount = {};
  for (const x of view) for (const f of x.flags) flagCount[f.code] = (flagCount[f.code] || 0) + 1;
  const accounts = [...new Set(view.map((x) => x.account_suggest).filter(Boolean))];
  const checks = checklist({flags: flagCount, accounts, diffs: summary.reduce((n, s) => n + s.diffs.length, 0), entities: ents.length, income: summary.reduce((n, s) => n + s.income, 0), types: new Set(ents.map((e) => e.type))});
  const year = +per.to.slice(0, 4);
  const upcoming = ents.flatMap((e) => [...deadlines(e, year, {holidays: cfg.holidays}), ...deadlines(e, year + 1, {holidays: cfg.holidays})]).filter((d) => d.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);

  const dir = path.join(p.out, per.label + (entity ? '_' + entity : ''));
  fs.mkdirSync(dir, {recursive: true});
  const entName = (id) => cfg.entities.find((e) => e.id === id)?.name || '(모름)';
  const byId = new Map(r.all.map((x) => [x.id, x]));
  const evText = (x) => x.evidence.map((id) => byId.get(id)).filter(Boolean).map((e) => `${KIND_KO[e.kind]} ${e.doc || e.source.file}`).join(' / ');
  const flagsText = (x) => x.flags.map(flagText).join(' / ');
  const out = view.filter((x) => x.direction === 'out' && ['card', 'bank'].includes(x.kind));
  const inc = view.filter((x) => x.direction === 'in');
  const evid = view.filter((x) => ['receipt', 'tax-invoice', 'cash-receipt', 'biz-card'].includes(x.kind) && x.direction === 'out');
  const fixes = view.filter((x) => x.flags.some((f) => ['fix', 'look'].includes(FLAGS[f.code]?.level)));

  const sheets = [
    {name: '요약', rows: [['사업체', '카드 지출', '계좌 지출(내부이체·카드대금 빼고)', '증빙만 있는 지출', '들어온 돈', '매출 세금계산서', '매입 세액(홈택스 자료)', '매출 세액', '확인할 줄', '줄 수'],
      ...summary.map((s) => [s.name, s.card, s.bank, s.evidenceOnly, s.income, s.salesInvoices, s.vatPurchase, s.vatSales, Object.entries(s.flags).filter(([k]) => FLAGS[k]?.level !== 'note').reduce((n, [, v]) => n + v, 0), s.rows]),
      [], ['기간', per.label], ['만든 날', today], ['안내', '계정과목은 제안이에요. 공제 여부, 경비 인정 여부는 세무사가 정해요.']]},
    {name: '지출', rows: [['날짜', '사업체', '어디서', '금액(원)', '외화', '수단', '카드/계좌', '계정과목(제안)', '증빙', '확인할 것', '원본 파일', '줄'],
      ...out.map((x) => [x.date, entName(x.entity), x.desc, x.amount, x.fxAmount ? `${x.fxCurrency} ${x.fxAmount}` : '', KIND_KO[x.kind], x.card || x.account || '', x.account_suggest || '', evText(x), flagsText(x), x.source.file, x.source.row || ''])]},
    {name: '수입', rows: [['날짜', '사업체', '어디서', '금액(원)', '종류', '확인할 것', '원본 파일'], ...inc.map((x) => [x.date, entName(x.entity), x.desc, x.amount, KIND_KO[x.kind], flagsText(x), x.source.file])]},
    {name: '증빙', rows: [['날짜', '사업체', '발행처', '금액', '통화', '공급가액', '세액', '종류', '결제 내역과 맞춤', '파일', '확인할 것'],
      ...evid.map((x) => [x.date || '', entName(x.entity), x.desc, x.amount, x.currency || 'KRW', x.supply ?? '', x.vat ?? '', KIND_KO[x.kind], x.paidBy ? 'O' : '', x.doc || x.source.file, flagsText(x)])]},
    {name: '확인필요', rows: [['날짜', '사업체', '어디서', '금액', '무엇이 문제', '할 일', '원본 파일'],
      ...fixes.flatMap((x) => x.flags.filter((f) => FLAGS[f.code]?.level !== 'note').map((f) => [x.date || '', entName(x.entity), x.desc, x.amount, FLAGS[f.code].ko, FLAGS[f.code].todo, x.source.file])),
      ...summary.flatMap((s) => s.diffs.map((d) => [d.month, s.name, '카드사 합계 vs 홈택스 카드자료', d.diff, FLAGS.TOTAL_DIFF.ko + ` (카드사 ${won(d.card)}, 홈택스 ${won(d.biz)})`, FLAGS.TOTAL_DIFF.todo, '']))]},
    {name: '파일', rows: [['파일', '종류', '줄 수', '메모'], ...ledger.files.map((f) => [f.file, KIND_KO[f.kind] || f.kind || '', f.rows, f.note || ''])]},
  ];
  const xlsx = path.join(dir, `비용표_${per.label}.xlsx`);
  fs.writeFileSync(xlsx, writeXlsx(sheets));
  const csv = path.join(dir, `지출_${per.label}.csv`);
  fs.writeFileSync(csv, toCSV(sheets[1].rows));
  const missMd = path.join(dir, `빠진자료_${per.label}.md`);
  fs.writeFileSync(missMd, missingMarkdown(missing, per));
  const checkMd = path.join(dir, `절세점검_${per.label}.md`);
  fs.writeFileSync(checkMd, [`# 절세 점검표 (${per.label})`, '', DISCLAIMER_KO, '', ...checks.map((c) => `## ${c.hit ? '[내 자료에 있음] ' : ''}${c.title}\n\n- 내 자료에서 볼 곳: ${c.look}\n- 세무사에게: ${c.ask}\n- 근거: ${c.sources.map((s) => `[${s.name}](${s.url})`).join(' · ')}\n`)].join('\n'));
  const html = path.join(dir, 'index.html');
  fs.writeFileSync(html, deskPage({per, summary, fixes, missing, checks, upcoming, today, entName}));
  return {dir, xlsx, csv, missingMd: missMd, checklistMd: checkMd, html, summary, flagCount, missing, checks, upcoming, view};
}

function deskPage({per, summary, fixes, missing, checks, upcoming, today, entName}) {
  const card = (s) => `<div class="ent"><div class="k">${esc(s.name)}</div>
  <div class="row"><span>카드 지출</span><b>${won(s.card)}</b></div>
  <div class="row"><span>계좌 지출</span><b>${won(s.bank)}</b></div>
  <div class="row"><span>증빙만 있는 지출</span><b>${won(s.evidenceOnly)}</b></div>
  <div class="row"><span>들어온 돈</span><b>${won(s.income)}</b></div>
  <div class="row dim"><span>매입 세액 (홈택스 자료)</span><b>${won(s.vatPurchase)}</b></div></div>`;
  const fixRows = fixes.slice(0, 40).map((x) => x.flags.filter((f) => FLAGS[f.code]?.level !== 'note').map((f) => `<tr><td>${esc(x.date || '')}</td><td>${esc(entName(x.entity))}</td><td>${esc(x.desc)}</td><td class="n">${x.currency && x.currency !== 'KRW' ? esc(x.currency + ' ' + x.amount) : won(x.amount)}</td><td><span class="tag ${FLAGS[f.code].level}">${esc(FLAGS[f.code].ko)}</span><div class="todo">${esc(FLAGS[f.code].todo)}</div></td></tr>`).join('')).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>월 마감 ${esc(per.label)}</title>
<style>
:root{--bg:#0B0A09;--ink:#EBE2D2;--dim:#9c9385;--gold:#D6892A;--gold2:#F2B45A;--line:#2a2621;--coral:#E0605A;--teal:#3FB7A6}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:300 15px/1.6 Inter,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif}
.wrap{max-width:1100px;margin:0 auto;padding:40px 20px 80px}
.brand{font-size:12px;letter-spacing:.24em;color:var(--gold)}h1{font-weight:200;font-size:44px;margin:6px 0 4px;letter-spacing:-.01em}h2{font-weight:300;font-size:20px;color:var(--gold2);margin:44px 0 12px;border-bottom:1px solid var(--line);padding-bottom:8px}
.sub{color:var(--dim)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:22px}
.ent{border:1px solid var(--line);border-radius:14px;padding:18px 20px;background:linear-gradient(180deg,#14110e,#0d0b0a)}.ent .k{color:var(--gold2);font-size:18px;margin-bottom:8px}
.row{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed #221f1b}.row b{font-weight:400;font-variant-numeric:tabular-nums}.row.dim{color:var(--dim)}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:top;text-align:left}th{color:var(--dim);font-weight:400}.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.tag{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;border:1px solid}.tag.fix{color:var(--coral);border-color:#5a2a27}.tag.look{color:var(--gold2);border-color:#5a4220}.todo{color:var(--dim);font-size:12px;margin-top:3px}
.chk{border-left:2px solid var(--line);padding:4px 0 4px 14px;margin:10px 0}.chk.hit{border-color:var(--gold)}.chk a{color:var(--gold2)}.note{color:var(--dim);font-size:13px}
.foot{margin-top:60px;color:var(--dim);font-size:12px}
@media (max-width:600px){h1{font-size:32px}td:nth-child(2),th:nth-child(2){display:none}}
</style></head><body><div class="wrap">
<div class="brand">CONNECT AI LAB · AI 총무·세무 직원</div>
<h1>월 마감 ${esc(per.label)}</h1><div class="sub">${esc(per.from)} ~ ${esc(per.to)} · 만든 날 ${esc(today)} · 이 페이지는 내 컴퓨터에만 있어요</div>
<div class="grid">${summary.map(card).join('')}</div>
<h2>확인할 것 ${fixes.length ? `(${fixes.length})` : ''}</h2>
${fixes.length ? `<table><tr><th>날짜</th><th>사업체</th><th>어디서</th><th class="n">금액</th><th>무엇</th></tr>${fixRows}</table>` : '<p class="sub">확인할 줄이 없어요.</p>'}
<h2>빠진 자료 ${missing.length ? `(${missing.length})` : ''}</h2>
${missing.length ? `<table><tr><th>자료</th><th>사업체</th><th>어디서 받나</th><th>급함</th></tr>${missing.slice(0, 30).map((m) => `<tr><td>${esc(m.what)}</td><td>${esc(m.entity)}</td><td>${esc(m.where)}</td><td>${esc(m.urgent)}</td></tr>`).join('')}</table>` : '<p class="sub">빠진 자료가 없어요.</p>'}
<h2>다가오는 신고 일정</h2>
<table>${upcoming.map((d) => `<tr><td class="n">${esc(d.date)}</td><td>${esc(d.entityName)}</td><td>${esc(d.title)}<div class="todo">${esc(d.cover)}${d.note ? ' · ' + esc(d.note) : ''}</div></td></tr>`).join('')}</table>
<p class="note">기본 일정이에요. 주말, 공휴일이면 다음 날로 밀려요. 해당 연도 국세청 공지로 꼭 확인하세요.</p>
<h2>절세 점검표</h2><p class="note">${esc(DISCLAIMER_KO)}</p>
${checks.map((c) => `<div class="chk ${c.hit ? 'hit' : ''}"><div>${c.hit ? '<span class="tag look">내 자료에 있음</span> ' : ''}${esc(c.title)}</div><div class="todo">세무사에게: ${esc(c.ask)}</div><div class="todo">근거: ${c.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.name)}</a>`).join(' · ')}</div></div>`).join('')}
<div class="foot">connect-ai-accountant · Open source by CONNECT AI LAB · 아무것도 신고하거나 보내지 않아요. 신고와 전달은 직접, 세무 판단은 세무사가.</div>
</div></body></html>`;
}
