// node tests/run.mjs   Fast tests, no network, invented data only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = (n) => fs.mkdtempSync(path.join(os.tmpdir(), `caiacct-${n}-`));
const cli = (...a) => spawnSync(process.execPath, [path.join(KIT, 'bin', 'cli.mjs'), ...a], {encoding: 'utf8', env: {...process.env, NO_COLOR: '1'}});
const {readXlsx, writeXlsx} = await import('../lib/xlsx.mjs');
const {readZip, writeZip} = await import('../lib/zip.mjs');
const {parseCSV, decodeText, parseDate, parseMoney, maskText} = await import('../lib/parse.mjs');
const awaitParse = await import('../lib/parse.mjs');
const {rowsToRecords} = await import('../lib/tables.mjs');
const {parseEml} = await import('../lib/mail.mjs');
const {extractReceipt} = await import('../lib/receipts.mjs');
const {deadlines, nextWorkingDay, toICS} = await import('../lib/calendar.mjs');
const {checklist, ITEMS} = await import('../lib/checklist.mjs');
const {scanText} = await import('../lib/privacy.mjs');
const {validateConfig} = await import('../lib/workspace.mjs');
const {installSkill, removeSkill} = await import('../lib/install.mjs');

test('zip and xlsx: write then read back, Korean names, numbers stay numbers', () => {
  const z = readZip(writeZip([{name: '폴더/한글.txt', data: '안녕 hello'}, {name: 'b.bin', data: Buffer.from([0, 1, 2, 255])}]));
  assert.equal(z.get('폴더/한글.txt').toString('utf8'), '안녕 hello');
  assert.deepEqual([...z.get('b.bin')], [0, 1, 2, 255]);
  const x = readXlsx(writeXlsx([{name: '요약', rows: [['이름', '금액'], ['커피', 6500], ['A&B <x>', 12.5]]}, {name: 'two', rows: [['a']]}]));
  assert.equal(x.length, 2);
  assert.equal(x[0].name, '요약');
  assert.deepEqual(x[0].rows, [['이름', '금액'], ['커피', '6500'], ['A&B <x>', '12.5']]);
});

test('parsers: EUC-KR text, CSV with quotes, Korean dates and money', () => {
  const euc = Buffer.from([0xc7, 0xd1, 0xb1, 0xdb, 0x2c, 0x31]); // "한글,1" in EUC-KR
  assert.equal(decodeText(euc), '한글,1');
  assert.deepEqual(parseCSV('a,"b, c","say ""hi"""\r\n1,2,3\n'), [['a', 'b, c', 'say "hi"'], ['1', '2', '3']]);
  for (const [s, d] of [['2026.10.03', '2026-10-03'], ['2026-10-03 14:22', '2026-10-03'], ['20261003', '2026-10-03'], ['2026년 10월 3일', '2026-10-03'], ['October 3, 2026', '2026-10-03'], ['3 Oct 2026', '2026-10-03'], ['합계', null]]) assert.equal(parseDate(s), d, s);
  assert.deepEqual(parseMoney('"1,234원"'.replace(/"/g, '')), {amount: 1234, currency: 'KRW'});
  assert.deepEqual(parseMoney('(1,234)'), {amount: -1234, currency: null});
  assert.deepEqual(parseMoney('$12.50'), {amount: 12.5, currency: 'USD'});
  assert.equal(maskText('카드 1234-5678-9012-3456 주민 900101-1234567 사업자 123-45-67890'), '카드 ****-****-****-3456 주민 900101-******* 사업자 123-**-*****');
});

test('card export: finds the header under title rows, masks the card, marks refunds', () => {
  const rows = parseCSV('샘플카드 이용내역\n조회기간,x\n\n이용일자,카드번호,가맹점명,이용금액,취소여부\n2026.10.02,1234-5678-1111-5678,가게,"10,000",\n2026.10.03,1234-5678-1111-5678,가게,"10,000",취소\n합계,,,"0",\n');
  const r = rowsToRecords(rows, {file: 'x.csv', fileName: '카드_10월.csv'});
  assert.equal(r.kind, 'card');
  assert.equal(r.records.length, 2);
  assert.equal(r.records[0].card, '****5678');
  assert.equal(r.records[1].amount, -10000);
  assert.ok(r.records[1].cancelled);
});

test('bank, 세금계산서, 현금영수증 are told apart', () => {
  assert.equal(rowsToRecords([['거래일시', '적요', '출금액', '입금액', '잔액'], ['2026-10-01', 'a', '1,000', '0', '5']], {file: 'b.csv'}).kind, 'bank');
  const ti = rowsToRecords([['작성일자', '승인번호', '공급자사업자등록번호', '상호', '공급가액', '세액', '합계금액'], ['2026-10-01', '1', '123-45-67890', 'x', '100', '10', '110']], {file: 't.xlsx', fileName: '세금계산서_매입.xlsx'});
  assert.equal(ti.kind, 'tax-invoice');
  assert.equal(ti.records[0].bizno, '123-**-*****');
  assert.equal(ti.records[0].direction, 'out');
  assert.equal(rowsToRecords([['작성일자', '공급가액', '세액', '합계금액', '공급받는자사업자등록번호'], ['2026-10-01', '100', '10', '110', '123-45-67890']], {file: 't', fileName: '세금계산서_매출.xlsx'}).records[0].direction, 'in');
  assert.equal(rowsToRecords([['거래일자', '가맹점명', '합계금액'], ['2026-10-01', 'x', '110']], {file: 'c', fileName: '현금영수증_매입.xlsx'}).kind, 'cash-receipt');
});

test('mail: encoded subject, 8-bit UTF-8 From, base64 html, attachment', () => {
  const raw = 'From: "샘플마켓" <order@shop.example>\r\nSubject: =?UTF-8?B?' + Buffer.from('결제 완료').toString('base64') + '?=\r\nDate: Sun, 11 Oct 2026 05:40:00 +0000\r\nContent-Type: multipart/mixed; boundary="X"\r\n\r\n--X\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + Buffer.from('<p>총 결제금액 45,900원</p>').toString('base64') + '\r\n--X\r\nContent-Type: application/pdf; name="a.pdf"\r\nContent-Disposition: attachment; filename="a.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\nJVBERg==\r\n--X--\r\n';
  const m = parseEml(Buffer.from(raw, 'utf8'));
  assert.equal(m.subject, '결제 완료');
  assert.equal(m.fromName, '샘플마켓');
  assert.equal(m.date, '2026-10-11');
  assert.match(m.text, /45,900원/);
  assert.equal(m.attachments.length, 1);
  assert.equal(m.attachments[0].data.toString(), '%PDF');
});

test('receipt fields: English and Korean, last total wins over subtotal', () => {
  const e = extractReceipt('Receipt from Example\nReceipt number AB-1234\nDate paid October 2, 2026\nSubtotal $18.00\nTotal $20.00\nAmount paid $20.00');
  assert.equal(e.amount, 20); assert.equal(e.currency, 'USD'); assert.equal(e.date, '2026-10-02'); assert.equal(e.invoice, 'AB-1234');
  const k = extractReceipt('결제일시 2026-10-11 14:39\n총 결제금액 45,900원');
  assert.equal(k.amount, 45900); assert.equal(k.currency, 'KRW'); assert.equal(k.date, '2026-10-11');
  assert.equal(extractReceipt('이번 주 소식을 전해 드려요').amount, null);
});

test('calendar: weekend moves to Monday, the three types have their dates, ics is valid', () => {
  assert.equal(nextWorkingDay('2027-04-25'), '2027-04-26'); // Sunday
  assert.equal(nextWorkingDay('2026-10-03'), '2026-10-05'); // 개천절 on a Saturday -> Monday
  const p = deadlines({id: 'p', name: 'P', type: '개인일반'}, 2027).map((d) => d.base);
  for (const d of ['2027-01-25', '2027-07-25', '2027-05-31']) assert.ok(p.includes(d), d);
  const c = deadlines({id: 'c', name: 'C', type: '법인', fiscalYearEnd: 12}, 2027).map((d) => d.base);
  for (const d of ['2027-01-25', '2027-04-25', '2027-07-25', '2027-10-25', '2027-03-31', '2027-08-31']) assert.ok(c.includes(d), d);
  const s = deadlines({id: 's', name: 'S', type: '개인간이'}, 2027).map((d) => d.base);
  assert.ok(s.includes('2027-01-25') && !s.includes('2027-04-25'));
  const june = deadlines({id: 'j', name: 'J', type: '법인', fiscalYearEnd: 6}, 2027).filter((d) => d.title.startsWith('법인세 신고')).map((d) => d.base);
  assert.deepEqual(june, ['2027-09-30']);
  const ics = toICS(deadlines({id: 'p', name: 'P', type: '개인일반'}, 2027));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/); assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, (ics.match(/END:VEVENT/g) || []).length);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'folded: ' + line.slice(0, 30));
});

test('checklist: every item has an official source (law.go.kr or nts.go.kr) and a question, never a promise', () => {
  for (const it of ITEMS) {
    assert.ok(it.sources.length, it.id);
    for (const s of it.sources) assert.match(s.url, /^https:\/\/([a-z]+\.)?(law\.go\.kr|nts\.go\.kr)\//, it.id);
    assert.match(it.ask, /봐 주세요/, it.id);
    assert.doesNotMatch(it.title + it.ask, /무조건|보장|확실히 절세|환급 받으세요/, it.id);
  }
  const hit = checklist({flags: {NO_EVIDENCE: 1}, types: new Set(['법인'])});
  assert.equal(hit[0].id, 'proof');
  assert.ok(!hit.some((x) => x.id === 'yellow-umbrella'), 'personal-only items are left out for a 법인');
});

test('settings refuse full card / account numbers', () => {
  assert.deepEqual(validateConfig({entities: [{id: 'a', name: 'A', type: '법인', cards: ['5678']}]}), []);
  assert.ok(validateConfig({entities: [{id: 'a', name: 'A', type: '법인', cards: ['1234567812345678']}]}).some((m) => /last 4 digits/.test(m)));
  assert.ok(validateConfig({entities: [{id: 'a', name: 'A', type: '세금'}]}).some((m) => /type/.test(m)));
});

test('privacy scan: catches a real-looking card number and a resident number, not masked ones', () => {
  assert.equal(scanText('card 4111 1111 1111 1111').length, 1); // the well-known test number passes the Luhn check
  assert.equal(scanText('주민 900101-1234567').length, 1);
  assert.equal(scanText('****-****-****-1111 · 900101-*******').length, 0);
});

test('demo: the whole month on invented data, every flag where it should be', () => {
  const out = tmp('demo');
  const r = cli('demo', '--out', out, '--today', '2026-11-05');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const ledger = JSON.parse(fs.readFileSync(path.join(out, 'ledger', 'records.json'), 'utf8'));
  assert.equal(ledger.records.length, 45);
  const m = cli('month', '2026-10', '--ws', out, '--today', '2026-11-05');
  assert.equal(m.status, 0, m.stderr);
  for (const w of ['결제대행사 이름만', '같은 금액이 두 사업체', '증빙(세금계산서', '해외 결제인데 인보이스가 없어요', '설정에 없는 카드', '32,000원 차이', '영수증은 있는데', '확인할 것 9건 (고칠 것 4 · 볼 것 5)']) assert.ok(m.stdout.includes(w), w);
  const x = readXlsx(fs.readFileSync(path.join(out, 'out', '2026-10', '비용표_2026-10.xlsx')));
  assert.deepEqual(x.map((s) => s.name), ['요약', '지출', '수입', '증빙', '확인필요', '파일']);
  const sum = x[0].rows[1];
  assert.equal(sum[0], '샘플스튜디오');
  assert.equal(sum[1], String(28140 + 6500 + 132000 + 55000 + 45900 - 45900 + 21105 + 14060 + 18300 + 49000 + 8000 + 32000)); // card
  assert.equal(sum[2], String(550000 + 110000 + 300000)); // bank: no card bill, no own transfer
  // matches: the USD receipt to its card row by the foreign amount, the 세금계산서 to the transfer
  const spend = x[1].rows;
  assert.ok(spend.some((r) => r[2] === 'CLOUDNOTE INC' && /영수증/.test(r[8])));
  assert.ok(spend.some((r) => r[2] === '디자인랩' && /세금계산서/.test(r[8])));
  assert.ok(spend.some((r) => r[2] === '테헤란빌딩관리' && /현금영수증/.test(r[8])));
  assert.ok(spend.some((r) => r[2] === '사무실 임대료' && /세금계산서/.test(r[8])), 'the 법인 rent transfer meets its 세금계산서');
  assert.ok(spend.some((r) => r[2] === '샘플애즈 광고' && /영수증/.test(r[8])), 'the 법인 card charge meets the receipt mail in inbox/lab/mail');
  const lab = x[0].rows[2];
  assert.equal(lab[0], '샘플랩 주식회사');
  assert.equal(lab[1], String(119560 + 330000 + 132000 + 200000 + 286000));
  assert.equal(lab[2], String(1650000 + 770000)); // the transfer from 샘플스튜디오 is not income or spending
  assert.equal(lab[5], '2200000'); // 매출 세금계산서
  // the phishing-looking mail and the newsletter are read as data and left out
  assert.ok(!ledger.records.some((r) => /billing-check|샘플 뉴스/.test(JSON.stringify(r.mail || {}))));
  // package: never sent, privacy PASS, evidence renamed
  const pk = path.join(out, 'out', '세무사_전달_샘플스튜디오_2026-10');
  assert.ok(fs.existsSync(pk + '.zip'));
  assert.ok(fs.existsSync(path.join(out, 'out', '세무사_전달_샘플랩_주식회사_2026-10.zip')), 'demo packs both businesses');
  // paths on screen: relative or ~, never the user name
  assert.ok(!r.stdout.includes(os.homedir()), 'demo prints no full home path');
  assert.match(r.stdout, /한눈에\s+\S*out\/2026-10\/index\.html/);
  const ev = fs.readdirSync(path.join(pk, '02_증빙')).map((f) => f.normalize('NFC'));
  for (const f of ['20261002_Cloudnote_USD20.eml', '20261011_샘플마켓_45900원.eml', '증빙_색인.csv']) assert.ok(ev.includes(f), f);
  assert.match(fs.readFileSync(path.join(pk, '00_읽어주세요.md'), 'utf8'), /여쭤볼 것/);
  assert.match(r.stdout, /Demo done/);
  const scan = cli('scan', path.join(out, 'out'));
  assert.equal(scan.status, 0, scan.stdout);
  // second import: nothing changes
  const again = cli('import', '--ws', out);
  assert.match(again.stdout, /(^|\s)0 rows added/); // nothing re-read: the demo and the CLI give the same settings key
  assert.match(again.stdout, /unchanged file\(s\) skipped/);
  // export
  const ex = cli('export', '2026-10', '--ws', out);
  assert.equal(ex.status, 0, ex.stderr);
  const bean = fs.readFileSync(path.join(out, 'out', '2026-10.beancount'), 'utf8');
  assert.match(bean, /open Liabilities:Studio:Card5678/);
  assert.match(bean, /\n2026-10-02 \* "CLOUDNOTE INC"/);
});

test('PDF receipts are read when this computer has a PDF text tool', {skip: !(process.platform === 'darwin' || spawnSync('which', ['pdftotext']).status === 0)}, () => {
  const out = tmp('pdf');
  cli('demo', '--out', out);
  const ledger = JSON.parse(fs.readFileSync(path.join(out, 'ledger', 'records.json'), 'utf8'));
  const r = ledger.records.find((x) => x.kind === 'receipt' && /Sketchbox/i.test(x.desc));
  assert.ok(r, 'the PDF invoice inside the mail was read');
  assert.equal(r.amount, 9.99);
  assert.equal(r.currency, 'USD');
});

test('no real data in the package: examples are invented, nothing personal in the code', () => {
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { if (['node_modules', '.git'].includes(e.name)) continue; const f = path.join(d, e.name); e.isDirectory() ? walk(f) : files.push(f); } };
  for (const d of ['bin', 'lib', 'skill', 'examples', 'scripts']) walk(path.join(KIT, d));
  for (const f of files.concat([path.join(KIT, 'README.md'), path.join(KIT, 'README.ko.md')].filter(fs.existsSync))) {
    const t = fs.readFileSync(f).toString('utf8');
    assert.equal(scanText(t).length, 0, f);
    assert.doesNotMatch(t, /\/Users\/[a-z]/i, f);
    assert.doesNotMatch(t, /[\w.+-]+@(gmail|naver|daum|kakao|hanmail)\.(com|net)/i, f);
  }
});

test('review fixes: impossible dates, formula guard, refunds, 성실신고, attachments keep the mail\'s business', () => {
  assert.equal(parseDate('2026-02-31'), null);
  const {toCSV} = awaitParse;
  assert.match(toCSV([['=HYPERLINK("x")', '-45900', '@cmd']]), /'=HYPERLINK.*,-45900,'@cmd/);
  assert.ok(extractReceipt('Refund receipt\nAmount paid $5.00').amount < 0);
  assert.equal(extractReceipt('Amount paid: USD 100\nTotal due: USD 10').amount, 100);
  const s = deadlines({id: 's', name: 'S', type: '개인일반', sincere: true}, 2027).map((d) => d.base);
  assert.ok(s.includes('2027-06-30') && !s.includes('2027-05-31'));
  const sep = deadlines({id: 'c', name: 'C', type: '법인', fiscalYearEnd: 9}, 2028).concat(deadlines({id: 'c', name: 'C', type: '법인', fiscalYearEnd: 9}, 2029));
  assert.equal(sep.filter((d) => d.title.startsWith('법인세 신고') && d.base === '2028-12-31').length, 1, 'a deadline shifted into the next year shows up exactly once');
  // a mail in inbox/lab/ gives its PDF to lab, not to the default business
  const ws = tmp('att');
  fs.cpSync(path.join(KIT, 'examples', 'demo'), ws, {recursive: true});
  fs.mkdirSync(path.join(ws, 'inbox', 'lab', 'mail'), {recursive: true});
  fs.renameSync(path.join(ws, 'inbox', 'studio', 'mail', 'sketchbox_invoice.eml'), path.join(ws, 'inbox', 'lab', 'mail', 'sketchbox_invoice.eml'));
  const r = cli('import', '--ws', ws);
  assert.equal(r.status, 0, r.stderr);
  const led = JSON.parse(fs.readFileSync(path.join(ws, 'ledger', 'records.json'), 'utf8'));
  const pdf = led.records.find((x) => x.source.file.includes('_mail_attachments'));
  if (pdf) assert.equal(pdf.entity, 'lab');
  // removing the mail removes its attachment and rows
  fs.rmSync(path.join(ws, 'inbox', 'lab', 'mail', 'sketchbox_invoice.eml'));
  cli('import', '--ws', ws);
  const led2 = JSON.parse(fs.readFileSync(path.join(ws, 'ledger', 'records.json'), 'utf8'));
  assert.ok(!led2.records.some((x) => x.source.file.includes('_mail_attachments/lab')));
});

test('install-skill into a temporary home, then remove it', () => {
  const home = tmp('home');
  fs.mkdirSync(path.join(home, '.claude'), {recursive: true});
  const logs = [];
  const list = installSkill({agent: 'claude', home, env: {}, runtime: false, log: (m) => logs.push(m)});
  const dest = path.join(home, '.claude', 'skills', 'connect-ai-accountant');
  assert.ok(list[0].done);
  assert.ok(fs.existsSync(path.join(dest, 'SKILL.md')));
  assert.ok(fs.existsSync(path.join(dest, 'references', 'hometax.md')));
  assert.match(fs.readFileSync(path.join(dest, 'SKILL.md'), 'utf8'), /On this computer the kit runs as: `node /);
  removeSkill({agent: 'claude', home, env: {}, log: () => {}});
  assert.ok(!fs.existsSync(dest));
});

test('help lists every command and says it never files or sends', () => {
  const r = cli('help');
  for (const c of ['demo', 'init', 'mail-queries', 'hometax', 'handoff', 'import', 'month', 'missing', 'calendar', 'checklist', 'package', 'export', 'scan', 'install-skill', 'doctor', 'selfcheck']) assert.match(r.stdout, new RegExp(`npx connect-ai-accountant ${c}\\b`), c);
  assert.match(fs.readFileSync(path.join(KIT, 'skill', 'SKILL.md'), 'utf8'), /Never file, pay, issue or send/);
});

test('month page: the 확인할 것 heading, the top tile, the rows, the xlsx sheet and the terminal all count the same list (11-27 bug: heading 6, table 8)', async () => {
  const {close} = await import('../lib/report.mjs');
  const out = tmp('count');
  cli('demo', '--out', out, '--today', '2026-11-05');
  const c = close(out, '2026-10', {today: '2026-11-05'});
  const html = fs.readFileSync(c.html, 'utf8');
  const rows = (html.match(/class="row chk-row /g) || []).length;
  const heading = +(/id="check">[^<]*<span class="n">(\d+)/.exec(html) || [])[1];
  const tile = +(/확인할 것<\/div><div class="tn">(\d+)/.exec(html) || [])[1];
  // records with two flags (토스페이먼츠: PG + ENTITY_MIX) are one row with two reasons, not two rows
  assert.ok(c.view.some((x) => x.flags.filter((f) => ['PG', 'ENTITY_MIX'].includes(f.code)).length === 2), 'the sample has a row with two flags');
  assert.equal(rows, c.checkRows.length);
  assert.equal(heading, rows);
  assert.equal(tile, rows);
  const sheet = readXlsx(fs.readFileSync(c.xlsx)).find((s) => s.name === '확인필요');
  assert.equal(sheet.rows.length - 1, rows);
  const missRows = (html.match(/class="row miss-row"/g) || []).length;
  assert.equal(+(/id="missing">[^<]*<span class="n">(\d+)/.exec(html) || [])[1], missRows);
  assert.equal(missRows, c.missing.length);
  const m = cli('month', '2026-10', '--ws', out, '--today', '2026-11-05');
  assert.match(m.stdout, new RegExp(`확인할 것 ${rows}건`));
  assert.equal((m.stdout.match(/^\s+(FIX|LOOK) /gm) || []).length, rows);
});

test('month page: honest bottom line, sample badge, no promises, no full paths', async () => {
  const out = tmp('page');
  cli('demo', '--out', out, '--today', '2026-11-05');
  const html = fs.readFileSync(path.join(out, 'out', '2026-10', 'index.html'), 'utf8');
  const {BOTTOM_LINE} = await import('../lib/report.mjs');
  assert.ok(html.includes(BOTTOM_LINE));
  assert.match(BOTTOM_LINE, /세무사님이 해요/);
  assert.match(html, /가상 예시 데이터/);
  assert.doesNotMatch(html, /절세 보장|세금을 줄여|환급 받으세요|무조건|확실히/);
  assert.ok(!html.includes(os.homedir()) && !html.includes(out), 'no absolute paths in the page');
  assert.match(html, /세무사님께 보낼 것 <span class="n">2 \/ 2 폴더/);
  for (const f of ['00_읽어주세요.md', '03_확인필요.csv']) assert.ok(!fs.readFileSync(path.join(out, 'out', '세무사_전달_샘플스튜디오_2026-10', f), 'utf8').includes(out), f);
});

test('paths on screen: relative under the current folder, ~ under home, whole only with --full-paths', async () => {
  const {shown, maskPaths} = await import('../lib/show.mjs');
  assert.equal(shown('/a/b/c.txt', {cwd: '/a', home: '/h'}), 'b/c.txt');
  assert.equal(shown('/h/x/y', {cwd: '/a', home: '/h'}), '~/x/y');
  assert.equal(shown('/h/x/y', {cwd: '/a', home: '/h', full: true}), '/h/x/y');
  assert.equal(shown('/a', {cwd: '/a', home: '/h'}), '.');
  assert.equal(maskPaths('No accountant.json in /home/someone/acc.', {home: '/nowhere'}), 'No accountant.json in ~/acc.');
  const d = cli('doctor');
  assert.ok(!d.stdout.includes(os.homedir()), 'doctor shows no full home path');
  const e = cli('month', '2026-10', '--ws', path.join(os.homedir(), 'no-such-accounting-folder'));
  assert.ok(!e.stderr.includes(os.homedir()), 'errors mask the home folder');
});

test('handoff: the agent opens and stops at the login, the user logs in, it goes on only after 됐어요', async () => {
  const {SITES, handoffSteps, NEVER_TOUCH} = await import('../lib/handoff.mjs');
  for (const k of Object.keys(SITES)) {
    const h = handoffSteps(k);
    const who = h.steps.map((s) => s.who);
    assert.deepEqual(who, ['에이전트', '에이전트', '사용자', '사용자', '에이전트'], k);
    assert.ok(h.steps[1].stop && /로그인은 직접/.test(h.steps[1].text) && /됐어요/.test(h.steps[1].text), k);
    assert.match(h.steps[3].text, /듣기 전에는 에이전트가 아무것도 안 해요/);
    assert.match(h.steps[4].text, /만/, k); // read and download only
    assert.ok(h.never.some((n) => /비밀번호/.test(n) && /입력하지도 않아요/.test(n)), k);
  }
  assert.match(NEVER_TOUCH, /OTP/);
  const r = cli('handoff', 'hometax');
  assert.equal(r.status, 0);
  for (const w of ['로그인 화면까지만', '멈춤', '됐어요', '신고서 제출, 납부', '녹화를 멈추거나', 'task.handOff()']) assert.ok(r.stdout.includes(w), w);
  assert.equal(cli('handoff', 'nope').status, 1);
});

test('selfcheck passes on this computer', () => {
  const r = cli('selfcheck');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PASS {2}\d+ checks/);
});
