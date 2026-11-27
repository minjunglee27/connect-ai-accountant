// `demo`: the whole month on invented sample data (examples/demo). Two businesses, one month, every kind of file.
// All names, numbers and IDs in examples/demo are made up.
import fs from 'node:fs';
import path from 'node:path';
import {KIT} from './name.mjs';
import {importInbox} from './ingest.mjs';
import {close} from './report.mjs';
import {buildPackage} from './package.mjs';
import {deadlines, toICS} from './calendar.mjs';
import {loadConfig} from './workspace.mjs';
import {buildStage} from './stage.mjs';

export async function runDemo(out, {log = () => {}, today = '2026-11-05'} = {}) {
  const src = path.join(KIT, 'examples', 'demo');
  fs.rmSync(path.join(out, 'out'), {recursive: true, force: true});
  fs.rmSync(path.join(out, 'ledger'), {recursive: true, force: true});
  fs.rmSync(path.join(out, 'inbox'), {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  fs.cpSync(src, out, {recursive: true});
  fs.writeFileSync(path.join(out, '.gitignore'), '*\n');
  const t0 = performance.now();
  const imp = importInbox(out);
  log(`  import   ${imp.added} rows from ${imp.files.filter((f) => f.rows > 0).length} files (${imp.files.length} files looked at)`);
  for (const f of imp.files.filter((x) => !x.rows && x.note && !/attachment/.test(x.note))) log(`           skipped ${f.file.split('/').pop()}: ${f.note}`);
  let c = close(out, '2026-10', {today});
  const importMs = Math.round(performance.now() - t0); // import + the first close, measured on this computer
  log(`  month    2026-10: ${c.checkRows.length} to check (fix ${c.checkRows.filter((x) => x.level === 'fix').length}, look ${c.checkRows.filter((x) => x.level === 'look').length}), ${c.missing.length} missing items`);
  const cfg = loadConfig(out);
  const pkgs = cfg.entities.map((e) => buildPackage(out, '2026-10', {entity: e.id, today}));
  for (const [i, p] of pkgs.entries()) log(`  package  ${cfg.entities[i].id}: ${p.files} files for the tax accountant, privacy ${p.leaks.length ? 'FIX' : 'PASS'}`);
  c = close(out, '2026-10', {today}); // again, so the page shows the packages as ready
  const pkg = pkgs[0];
  const ics = path.join(out, 'out', '신고일정_2027.ics');
  fs.writeFileSync(ics, toICS(cfg.entities.flatMap((e) => deadlines(e, 2027, {holidays: cfg.holidays})).sort((a, b) => a.date.localeCompare(b.date))));
  const stage = buildStage(out, '2026-10', {today, importMs});
  return {imp, close: c, pkg, pkgs, ics, stage, importMs};
}
