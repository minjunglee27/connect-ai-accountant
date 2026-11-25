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

export async function runDemo(out, {log = () => {}, today = '2026-11-05'} = {}) {
  const src = path.join(KIT, 'examples', 'demo');
  fs.rmSync(path.join(out, 'out'), {recursive: true, force: true});
  fs.rmSync(path.join(out, 'ledger'), {recursive: true, force: true});
  fs.rmSync(path.join(out, 'inbox'), {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  fs.cpSync(src, out, {recursive: true});
  fs.writeFileSync(path.join(out, '.gitignore'), '*\n');
  const imp = importInbox(out);
  log(`  import   ${imp.added} rows from ${imp.files.length} files`);
  const c = close(out, '2026-10', {today});
  log(`  month    2026-10: ${Object.values(c.flagCount).reduce((a, b) => a + b, 0)} flags, ${c.missing.length} missing items`);
  const pkg = buildPackage(out, '2026-10', {entity: 'studio', today});
  log(`  package  ${pkg.files} files for the tax accountant (studio)`);
  const cfg = loadConfig(out);
  const ics = path.join(out, 'out', '신고일정_2027.ics');
  fs.writeFileSync(ics, toICS(cfg.entities.flatMap((e) => deadlines(e, 2027, {holidays: cfg.holidays})).sort((a, b) => a.date.localeCompare(b.date))));
  return {imp, close: c, pkg, ics};
}
