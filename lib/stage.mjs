// `stage`: the month as 10 short scenes for a screen recording or a meeting (out/<period>/stage.html).
// Every number comes from the same close as the desk page. Keys 0-9 pick a scene, space plays it again, A plays all.
// The page runs on its own clock, so a recorder can step through it frame by frame: window.__stage.seek(scene, ms).
import fs from 'node:fs';
import path from 'node:path';
import {KIT} from './name.mjs';
import {paths, loadConfig, walk} from './workspace.mjs';
import {close} from './report.mjs';
import {won} from './parse.mjs';
import {gatherPlan} from './gather.mjs';
import {dashboardData, echartsSource, dashClient, jsonForScript} from './dashboard.mjs';

const KIND_COL = {card: 0, bank: 1, 'tax-invoice': 2, 'cash-receipt': 2, 'biz-card': 2, receipt: 3};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function stageData(ws, period, {today, importMs = null, character = 'songsang'} = {}) {
  const cfg = loadConfig(ws);
  const p = paths(ws);
  const c = close(ws, period, {today});
  const ents = cfg.entities;
  const tone = (id) => Math.max(0, ents.findIndex((e) => e.id === id)) % 3;
  const entOfFile = (f) => { const sub = f.split('/')[1]; return ents.find((e) => e.id === sub)?.id || ents[0].id; };
  // the sorting scene shows this month's files: those with rows in the period (counted for the period only) and the skipped ones
  const perRows = new Map();
  for (const x of c.view) if (x.source?.file) perRows.set(x.source.file, (perRows.get(x.source.file) || 0) + 1);
  const files = (c.ledgerFiles || []).filter((f) => !/_mail_attachments/.test(f.file) && (!f.rows || perRows.has(f.file))).map((f) => ({...f, rows: f.rows ? perRows.get(f.file) : 0})).map((f) => {
    const name = f.file.split('/').pop();
    const ext = (name.split('.').pop() || '').toUpperCase();
    const kind = f.kind || (ext === 'EML' ? 'receipt' : '');
    const viaAttachment = !f.rows && /attachment/i.test(f.note || ''); // a mail whose PDF was read instead
    return {name, ext, rows: f.rows || 0, att: viaAttachment, col: f.rows || viaAttachment ? (KIND_COL[kind] ?? 3) : 4, tone: tone(entOfFile(f.file))};
  });
  const pk = c.packages.find((x) => x.ready) || c.packages[0];
  let pkgFiles = [];
  if (pk?.ready) {
    const dir = path.join(p.out, pk.name);
    const all = walk(dir).map((f) => path.relative(dir, f).split(path.sep).join('/'));
    const ev = all.filter((f) => f.startsWith('02_증빙/') && !f.endsWith('.csv')).length;
    const org = all.filter((f) => f.startsWith('03_원본자료/')).length;
    void ev; void org;
    const kOf = (f) => (f.split('.').pop() || '').toUpperCase().slice(0, 4);
    pkgFiles = all.sort((a, b) => (a.includes('/') - b.includes('/')) || a.localeCompare(b)).map((f) => ({n: f.split('/').pop(), d: f.includes('/') ? f.split('/')[0] : '', k: kOf(f)}));
  }
  let gather = null;
  try {
    const g = gatherPlan(ws, period);
    const cards = (cfg.sources || []).filter((x) => x.kind === 'card'), banks = (cfg.sources || []).filter((x) => x.kind === 'bank');
    const typeKo = (t) => (t === '법인' ? '법인' : '개인사업자');
    const chat = [
      ['a', '사업체가 몇 개예요? 개인인지 법인인지도요.'],
      ['u', ents.map((e) => `${e.name} (${typeKo(e.type)})`).join(', ')],
      ['a', '사업에 쓰는 카드랑 통장은요? 끝 4자리만요.'],
      ['u', [...cards.map((x) => `${x.company} ${x.last4 || ''}${x.hometax ? ' (홈택스 등록)' : ''}`.trim()), ...banks.map((x) => `${x.company}${x.last4 ? ' ' + x.last4 : ''}`)].join(', ')],
      ['a', '홈택스에 없는 건 카드사, 은행에서 하나씩 받을게요. 로그인은 직접 해 주세요.'],
    ];
    gather = {done: g.done, total: g.total, chat, items: g.items.filter((x) => x.status !== 'info').map((x) => ({ent: x.entityName, tone: tone(x.entity), group: x.group, what: x.what, ok: x.status === 'done', hometax: x.hometax, got: x.got, how: x.status === 'done' ? '' : x.how}))};
  } catch {}
  const sv = c.savings;
  const law = sv.news.find((x) => x.applies && x.effective && x.effective > (today || '')) || sv.news.find((x) => x.applies) || null;
  const prop = sv.news.find((x) => !x.applies) || null;
  let dash = null;
  try { const a = dashboardData(ws, period, {today}).scopes.all; dash = {months: a.months, M: a.M, monthly: a.monthly, cats: a.cats, fixed: a.fixed, coverage: a.coverage, vat: a.vat, deadlines: a.deadlines.slice(0, 4), kpi: a.kpi, read: a.read, subs: a.subs.length, subsMonthly: a.subs.reduce((n, x) => n + x.monthly, 0)}; } catch {}
  let mascot = null;
  try { mascot = JSON.parse(fs.readFileSync(path.join(KIT, 'skill', 'assets', character, `${character}.json`), 'utf8')); } catch {}
  return {
    sample: !!cfg.sample,
    month: /^(\d{4})-(\d{2})$/.test(c.label) ? `${c.label.slice(0, 4)}년 ${+c.label.slice(5)}월` : c.label,
    files, rows: c.view.length, importMs,
    tiles: {check: c.checkRows.length, fix: c.checkRows.filter((x) => x.level === 'fix').length, missing: c.missing.length, ready: c.packages.filter((x) => x.ready).length, pk: c.packages.length},
    ents: c.summary.filter((s) => s.entity).map((s) => ({name: s.name, type: ents.find((e) => e.id === s.entity)?.type || '', tone: tone(s.entity), spent: s.card + s.bank, card: s.card, bank: s.bank, income: s.income})),
    missed: {total: sv.total, count: sv.count, rows: sv.missed.flatMap((m) => m.rows.map((x) => ({...x, ent: m.entityName, tone: tone(m.entity)})))},
    asks: sv.programs.filter((x) => x.status === 'ask').length,
    law, prop, rulesChecked: sv.rules.checked,
    gather, dash,
    pkg: pk ? {name: pk.name, entity: pk.entityName, files: pkgFiles, count: pk.files || 0} : null,
    mascot: mascot ? {name: mascot.name, tag: String(mascot.name).replace(/\s*\(.*\)\s*$/, ''), pal: mascot.pal, frames: mascot.frameSets || {greet: [mascot.frames.greet]}} : null,
  };
}

export function buildStage(ws, period, opts = {}) {
  const d = stageData(ws, period, opts);
  const p = paths(ws);
  const f = path.join(p.out, period, 'stage.html');
  fs.mkdirSync(path.dirname(f), {recursive: true});
  fs.writeFileSync(f, stagePage(d));
  return {file: f, data: d};
}

export function stagePage(d) {
  const json = jsonForScript(d);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(d.month)} 마감 · 무대</title>
<style>
:root{--bg:#0A0908;--bg2:#12100D;--bg3:#191512;--ink:#EEE6D8;--dim:#A39A8B;--faint:#2A2520;--line:#221E1A;--gold:#D6892A;--gold2:#F0B566;--fix:#E8776B;--t0:#D6892A;--t1:#7FB3D5;--t2:#9CC59A;--sans:-apple-system,"SF Pro Display","Apple SD Gothic Neo","Pretendard","Noto Sans KR",system-ui,sans-serif;--serif:"AppleMyungjo","Nanum Myeongjo","Noto Serif KR",Georgia,serif}
*{box-sizing:border-box;margin:0}html,body{height:100%;background:var(--bg);overflow:hidden}
body{color:var(--ink);font:300 24px/1.4 var(--sans);-webkit-font-smoothing:antialiased;word-break:keep-all}
#vp{position:absolute;left:50%;top:50%;width:1920px;height:1080px;transform-origin:0 0;overflow:hidden;background:radial-gradient(1400px 700px at 80% -10%,rgba(214,137,42,.13),transparent 60%),var(--bg)}
#vp:after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.06;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>")}
.sc{position:absolute;inset:0;display:none}.sc.on{display:block}
.abs{position:absolute}.brand{left:96px;top:64px;font-size:17px;letter-spacing:.3em;color:var(--dim);font-weight:400}.brand b{color:var(--gold);font-weight:500}
.badge{right:96px;top:58px;font-size:17px;color:var(--gold2);border:1px solid rgba(214,137,42,.55);border-radius:99px;padding:6px 18px}
.kicker{font-size:20px;letter-spacing:.28em;color:var(--gold);font-weight:500}
.serif{font-family:var(--serif);font-weight:400}
.h1{font-family:var(--serif);font-weight:400;font-size:96px;line-height:1.05;letter-spacing:-.01em}.h1 em{font-style:normal;color:var(--gold2)}
.num{font-variant-numeric:tabular-nums lining-nums}
.dim{color:var(--dim)}.gold{color:var(--gold2)}
.rule{height:1.5px;background:linear-gradient(90deg,var(--gold),transparent)}
.chip{display:inline-block;font-size:17px;border:1px solid var(--faint);border-left:4px solid var(--tone);border-radius:7px;padding:2px 10px;white-space:nowrap;color:var(--ink)}
.t0{--tone:var(--t0)}.t1{--tone:var(--t1)}.t2{--tone:var(--t2)}
/* files */
.fc{position:absolute;width:330px;height:92px;border-radius:12px;background:var(--bg3);border:1px solid var(--faint);border-left:4px solid var(--tone);padding:12px 14px 0 78px;font-size:22px;line-height:1.3;color:var(--ink);box-shadow:0 18px 40px rgba(0,0,0,.45);will-change:transform}
.fc .x{position:absolute;left:12px;top:16px;width:54px;height:58px;border-radius:8px;border:1px solid rgba(214,137,42,.5);color:var(--gold2);font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;letter-spacing:.04em}
.fc .r{display:block;font-size:17px;color:var(--dim);margin-top:2px}.fc .nm{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fc.skip{border-left-color:var(--fix)}
.colh{position:absolute;top:262px;width:330px;font-size:22px;color:var(--dim);border-bottom:1px solid var(--faint);padding-bottom:10px}.colh b{color:var(--gold2);font-weight:400;float:right}
/* tiles + cards */
.tile{position:absolute;width:540px;height:200px;background:var(--bg2);border:1px solid var(--faint);border-radius:22px;padding:24px 30px}
.tk{font-size:22px;color:var(--dim)}.tn{font-size:92px;font-weight:200;line-height:1.05}.tn small{font-size:26px;color:var(--dim);margin-left:8px;font-weight:300}.ts{font-size:19px;color:var(--dim)}
.ent{position:absolute;width:828px;height:300px;background:linear-gradient(180deg,var(--bg3),var(--bg2));border:1px solid var(--faint);border-top:3px solid var(--tone);border-radius:24px;padding:28px 34px}
.en{font-size:32px;font-weight:500}.et{font-size:19px;color:var(--dim)}.bk{font-size:19px;color:var(--dim);margin-top:20px}.bn{font-size:76px;font-weight:200;line-height:1.1}.bn small{font-size:28px;color:var(--dim);margin-left:6px}
.bar{height:8px;border-radius:99px;background:rgba(238,230,216,.14);margin-top:14px;overflow:hidden}.bar i{display:block;height:100%;width:0;background:var(--tone);border-radius:99px}
.split{display:flex;gap:30px;font-size:19px;color:var(--dim);margin-top:12px}.split b{color:var(--ink);font-weight:400;margin-left:6px}
/* missed */
.big{font-size:200px;font-weight:200;line-height:1;color:var(--gold2);letter-spacing:-.02em}.big small{font-size:56px;color:var(--dim);margin-left:10px;letter-spacing:0}
.mr{position:absolute;left:96px;width:1728px;height:84px;display:grid;grid-template-columns:240px 160px minmax(0,1fr) 380px 260px;align-items:center;column-gap:24px;border-bottom:1px solid var(--line);font-size:26px}
.mr .why{font-size:20px;color:var(--dim)}.mr .amt{text-align:right;font-size:32px}.mr .fx{font-size:16px;color:var(--dim);display:block}
/* law */
.card{position:absolute;background:linear-gradient(180deg,#1b1713,#12100d);border:1px solid rgba(214,137,42,.55);border-radius:28px;box-shadow:0 40px 120px rgba(0,0,0,.6),0 0 0 1px rgba(214,137,42,.08) inset}
.strike{position:absolute;left:0;top:52%;height:4px;background:var(--fix);border-radius:4px;width:0}
.btn{display:inline-block;border:1px solid var(--gold);color:var(--gold2);border-radius:99px;padding:12px 30px;font-size:22px}
.src{font-size:20px;color:var(--dim)}.src b{color:var(--ink);font-weight:400}
/* package */
.pf{position:absolute;left:150px;width:560px;height:64px;border-radius:12px;background:var(--bg3);border:1px solid var(--faint);padding:0 18px 0 76px;display:flex;align-items:center;font-size:21px;white-space:nowrap;overflow:hidden;will-change:transform,opacity}
.pf .x{position:absolute;left:14px;top:12px;width:46px;height:40px;border-radius:7px;border:1px solid rgba(214,137,42,.5);color:var(--gold2);font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center}
.stamp{position:absolute;border:2px solid var(--t2);color:var(--t2);border-radius:12px;padding:10px 22px;font-size:26px;font-weight:500;letter-spacing:.06em}
/* phone */
.phone{position:absolute;width:430px;height:900px;border-radius:64px;background:#000;border:2px solid #2c2620;box-shadow:0 60px 140px rgba(0,0,0,.7),0 0 0 10px #141210;overflow:hidden}
.phone .scr{position:absolute;left:20px;top:20px;width:390px;height:860px;border-radius:46px;overflow:hidden;background:var(--bg)}
.phone iframe{position:absolute;left:0;top:0;width:390px;height:7600px;border:0;will-change:transform}
.phone .notch{position:absolute;left:50%;top:30px;width:120px;height:34px;margin-left:-60px;border-radius:20px;background:#000;z-index:2}
.bub{position:relative;max-width:680px;font-size:26px;line-height:1.4;padding:16px 24px 18px;border-radius:22px;background:var(--bg3);border:1px solid var(--faint)}
.bub.a{border-color:rgba(214,137,42,.55);background:#1a140e}.bub.u{background:#15130f;color:var(--ink)}
.bub .who{display:block;font-size:17px;color:var(--gold);letter-spacing:.06em;margin-bottom:4px}.bub.u .who{color:var(--dim);text-align:right}
.glist{position:absolute;width:930px}
.gh{font-size:22px;color:var(--gold2);margin:10px 0 4px;letter-spacing:.04em}
.gr{display:grid;grid-template-columns:36px 100px minmax(0,1fr) 220px;align-items:center;height:46px;border-bottom:1px solid var(--line);font-size:24px;color:var(--dim)}
.gr .box{width:22px;height:22px;border:2px solid #5a5045;border-radius:6px;display:block;position:relative}
.gr.on .box{border-color:var(--gold);background:var(--gold)}.gr.on .box:after{content:"";position:absolute;left:6px;top:1px;width:6px;height:12px;border:solid #0A0908;border-width:0 3px 3px 0;transform:rotate(45deg)}
.gr .gg{font-size:19px;color:var(--dim)}.gr .gw{color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gr.on .gw{color:var(--ink)}
.gr .gs{text-align:right;font-size:19px;color:var(--fix)}.gr.on .gs{color:var(--gold2)}
.big2{font-size:84px;font-weight:200}
.hw{font-size:21px;color:var(--ink);background:#1a140e;border:1px solid rgba(214,137,42,.45);border-left:4px solid var(--fix);border-radius:12px;padding:12px 18px;line-height:1.45}.hw b{color:var(--gold2);font-weight:500}
.pk{position:absolute;width:500px;height:66px;border-radius:12px;background:var(--bg3);border:1px solid var(--faint);padding:0 52px 0 78px;display:flex;align-items:center;font-size:22px;white-space:nowrap;overflow:hidden;will-change:transform,opacity}
.pk .x{position:absolute;left:14px;top:12px;width:50px;height:42px;border-radius:8px;border:1px solid rgba(214,137,42,.5);color:var(--gold2);font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center}
.pk .nm{overflow:hidden;text-overflow:ellipsis}.pk .tick{position:absolute;right:16px;top:21px;width:22px;height:22px;border-radius:50%;border:2px solid #5a5045}
.pk.on{border-color:rgba(214,137,42,.45)}.pk.on .tick{background:var(--gold);border-color:var(--gold)}
.pk.fly{z-index:5;box-shadow:0 24px 60px rgba(0,0,0,.6);border-color:var(--gold)}
.fold{filter:drop-shadow(0 30px 80px rgba(214,137,42,.28))}
.desk{position:absolute;width:1152px;height:760px;border-radius:18px;background:#000;border:2px solid #2c2620;box-shadow:0 50px 120px rgba(0,0,0,.6);overflow:hidden}
.desk .bar3{height:44px;background:#14110e;display:flex;align-items:center;gap:8px;padding:0 16px;font-size:16px;color:var(--dim)}.desk .bar3 i{width:12px;height:12px;border-radius:50%;background:#3a332b;display:block}.desk .bar3 span{margin-left:14px}
.desk .scr{position:absolute;left:0;top:44px;right:0;bottom:0;overflow:hidden;background:var(--bg)}
.desk iframe{position:absolute;left:0;top:0;width:1440px;height:6000px;border:0;transform-origin:0 0;will-change:transform}
/* mascot */
.plate{position:absolute;display:flex;align-items:center;gap:16px;background:#16110c;border:1.5px solid rgba(214,137,42,.58);border-radius:22px;padding:10px 26px 10px 10px}
.plate .t{font-size:22px;font-weight:600;color:#f7f2e8}.plate .s{font-size:17px;color:var(--gold)}
.plate svg,.hero-m svg{display:block;border-radius:14px}
.dc{position:absolute;background:linear-gradient(180deg,#17130f,#100e0b);border:1px solid var(--faint);border-radius:24px;padding:26px 30px}.dc .ct{font-size:24px;font-weight:500}.dc .cs{font-size:18px;color:var(--dim);margin-top:2px}
.cv{position:absolute;transform-origin:0 0}.rd{font-size:26px;color:var(--ink)}.rd:before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--gold);margin:0 14px 4px 0}
.dd{display:flex;align-items:center;gap:18px;border:1px solid var(--faint);border-radius:14px;padding:12px 18px;background:#14110d}.dd b{font-size:34px;font-weight:500;color:var(--gold2);min-width:118px}.dd.soon b{color:var(--fix)}.dd .t{font-size:22px}.dd .s{font-size:17px;color:var(--dim)}
#hint{position:fixed;left:12px;bottom:10px;font:12px/1.4 var(--sans);color:#6b6358;z-index:9}
</style></head><body><div id="vp"></div><div id="hint">0–9 장면 · 스페이스 다시 · A 전체 재생 · F 전체 화면</div>
<script>${echartsSource()}</script>
<script>${dashClient()}</script>
<script>
var D=${json};
var won=function(n){return Math.round(n).toLocaleString('en-US');};
var E={o:function(t){return 1-Math.pow(1-t,3);},o4:function(t){return 1-Math.pow(1-t,4);},io:function(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;},back:function(t){var c=1.4;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);}};
function k(t,a,dur,e){var x=Math.min(1,Math.max(0,(t-a)/dur));return (e||E.o)(x);}
function h(tag,cls,html,st){var el=document.createElement(tag);if(cls)el.className=cls;if(html!=null)el.innerHTML=html;if(st)el.setAttribute('style',st);return el;}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function set(el,o,tx,ty,sc,rot){el.style.opacity=o;el.style.transform='translate('+(tx||0)+'px,'+(ty||0)+'px) scale('+(sc==null?1:sc)+') rotate('+(rot||0)+'deg)';}
function pix(grid,pal,s,bd){var W=20*s,r=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+W+'" shape-rendering="crispEdges">'];if(bd!==false){r.push('<rect width="'+W+'" height="'+W+'" fill="'+pal.bg+'"/>');[3,9,15].forEach(function(x){r.push('<rect x="'+x*s+'" width="'+s+'" height="'+W+'" fill="'+pal.pat+'"/><rect y="'+x*s+'" width="'+W+'" height="'+s+'" fill="'+pal.pat+'"/>');});}
for(var y=0;y<20;y++)for(var x=0;x<20;x++){var c=(grid[y]||'')[x];if(c&&c!=='.'&&pal[c])r.push('<rect x="'+x*s+'" y="'+y*s+'" width="'+s+'" height="'+s+'" fill="'+pal[c]+'"/>');}r.push('</svg>');return r.join('');}
function mframe(mood,t,ms){if(!D.mascot)return null;var f=D.mascot.frames[mood]||D.mascot.frames.greet;return f[Math.floor(t/(ms||460))%f.length];}
var vp=document.getElementById('vp');
function common(sc,badge){sc.appendChild(h('div','abs brand','<b>CONNECT AI LAB</b> · AI 세무회계 에이전트'));if(badge!==false&&D.sample)sc.appendChild(h('div','abs badge','가상 예시 데이터'));}
var S=[];

// 0 greeting card with the character
S.push({id:'greet',dur:4200,build:function(sc){common(sc);
  var m=h('div','abs hero-m','','left:150px;top:220px');sc.appendChild(m);
  var a=h('div','abs','<div class="kicker" style="font-size:26px">AI 세무회계 에이전트</div>','left:820px;top:300px');sc.appendChild(a);
  var b=h('div','abs h1',esc(D.mascot?D.mascot.tag:'AI 세무회계 에이전트'),'left:820px;top:356px;font-size:132px');sc.appendChild(b);
  var c=h('div','abs','이번 달 자료, 제가 한데 모아서 맞춰 볼게요.','left:820px;top:540px;font-size:46px');sc.appendChild(c);
  var d=h('div','abs dim','로그인과 전송은 사장님이, 세금 판단은 세무사님이 해요.','left:820px;top:618px;font-size:32px');sc.appendChild(d);
  var r=h('div','abs rule','','left:820px;top:700px;width:0');sc.appendChild(r);
  var st=h('div','abs','','left:820px;top:740px;display:flex;gap:16px');['자료 모으기','짝 맞추기','증빙 없는 돈','세무사 묶음'].forEach(function(x){st.appendChild(h('span','chip t0',x,'font-size:24px;padding:8px 18px'));});sc.appendChild(st);
  return function(t){var g=mframe(D.mascot&&D.mascot.frames.salute?'salute':'greet',t,520);if(g&&m._g!==g){m.innerHTML=pix(g,D.mascot.pal,30);m._g=g;}
    set(m,k(t,0,700),0,40*(1-k(t,0,900,E.back)),.96+.04*k(t,0,900));
    set(a,k(t,300,600),24*(1-k(t,300,700)));set(b,k(t,450,700),30*(1-k(t,450,800)));
    set(c,k(t,900,700),0,16*(1-k(t,900,700)));set(d,k(t,1300,700),0,16*(1-k(t,1300,700)));r.style.width=(960*k(t,1500,1100,E.io))+'px';
    [].forEach.call(st.children,function(e,i){set(e,k(t,2000+i*150,500),0,12*(1-k(t,2000+i*150,500)));});};}});

// 1 자료 모으기: ask first, then a checklist that fills up per source
S.push({id:'gather',dur:9000,build:function(sc){common(sc);var G=D.gather||{chat:[],items:[],done:0,total:0};
  var kk=h('div','abs kicker','자료 모으기','left:96px;top:150px');sc.appendChild(kk);
  var ti=h('div','abs h1','먼저 <em>여쭤보고</em>, 하나씩','left:96px;top:192px;font-size:64px');sc.appendChild(ti);
  var col=h('div','abs','','left:96px;top:300px;width:760px;display:flex;flex-direction:column;gap:14px');sc.appendChild(col);
  var bub=G.chat.map(function(c,i){var me=c[0]==='a';var e=h('div','bub'+(me?' a':' u'),(me?'<span class="who">'+esc(D.mascot?D.mascot.tag:'AI 세무회계 에이전트')+'</span>':'<span class="who">사장님</span>')+esc(c[1]),me?'align-self:flex-start':'align-self:flex-end');col.appendChild(e);return e;});
  var list=h('div','glist','','left:930px;top:200px');sc.appendChild(list);
  var ent=null,rows=[];
  G.items.forEach(function(x){if(x.ent!==ent){list.appendChild(h('div','gh',esc(x.ent)));ent=x.ent;}
    var e=h('div','gr t'+x.tone,'<i class="box"></i><span class="gg">'+esc(x.group)+'</span><span class="gw">'+esc(x.what)+'</span><span class="gs">'+(x.ok?esc(x.got):'아직')+'</span>');e._ok=x.ok;list.appendChild(e);rows.push(e);});
  var how=G.items.filter(function(x){return !x.ok&&x.group==='은행';})[0]||G.items.filter(function(x){return !x.ok;})[0];
  var nb=h('div','abs','<span class="dim" style="font-size:28px">받음 </span><span class="gold num big2"><span class="v">0</span></span><span class="dim num" style="font-size:40px"> / '+G.total+'</span>','right:96px;top:96px;text-align:right');sc.appendChild(nb);
  var hw=how?h('div','abs hw','<b>'+esc(how.what)+'</b> · 홈택스에 없어요<br>'+esc(how.how.split(' → ').slice(0,5).join(' → '))+' …','left:96px;top:948px;width:760px;padding:8px 16px'):null;if(hw)sc.appendChild(hw);
  return function(t){set(kk,k(t,0,500));set(ti,k(t,150,600),0,14*(1-k(t,150,600)));
    bub.forEach(function(e,i){var a=k(t,500+i*650,500,E.back);set(e,k(t,500+i*650,300),0,24*(1-a));});
    var n=0;rows.forEach(function(e,i){set(e,k(t,1200+i*60,400),20*(1-k(t,1200+i*60,500)));var tk=e._ok?k(t,3600+i*230,260):0;e.classList.toggle('on',tk>.5);e.querySelector('.box').style.transform='scale('+(1+.35*Math.sin(Math.PI*tk))+')';if(tk>.5)n++;});
    [].forEach.call(list.querySelectorAll('.gh'),function(e,i){set(e,k(t,1100+i*400,400));});
    nb.querySelector('.v').textContent=n;set(nb,k(t,3400,400));if(hw)set(hw,k(t,3600+rows.length*230+200,600),0,12*(1-k(t,3600+rows.length*230+200,600)));};}});

// 2 before -> after: the month folder, sorted in one go
S.push({id:'sort',dur:7400,build:function(sc){common(sc);var zb=h('div','abs','','left:0;top:0;width:1920px;height:1080px;transform-origin:978px 520px');sc.appendChild(zb);
  var t1=h('div','abs h1','정리 <em>전</em>','left:96px;top:120px;font-size:64px');sc.appendChild(t1);
  var t2=h('div','abs h1','한 번에 <em>정리</em>','left:96px;top:120px;font-size:64px');sc.appendChild(t2);
  var COLS=['카드','계좌','홈택스','메일 영수증','건너뜀'],X=[96,448,800,1152,1504];
  var cnt=[0,0,0,0,0],rowsBy=[0,0,0,0,0];D.files.forEach(function(f){cnt[f.col]++;rowsBy[f.col]+=f.rows;});
  var heads=COLS.map(function(c,i){var e=h('div','colh',esc(c)+'<b>'+(i<4?rowsBy[i]+'건':cnt[i]+'개')+'</b>','left:'+X[i]+'px');zb.appendChild(e);return e;});
  var seed=7;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  var slot=[0,0,0,0,0];
  var cards=D.files.map(function(f,i){var e=h('div','fc t'+f.tone+(f.col===4?' skip':''),'<span class="x">'+esc(f.ext)+'</span><span class="nm">'+esc(f.name)+'</span><span class="r">'+(f.rows?f.rows+'줄':'금액 없음 · 안 읽음')+'</span>');
    var a={x:380+rnd()*1100,y:260+rnd()*560,r:(rnd()-.5)*34};var j=slot[f.col]++;var b={x:X[f.col],y:300+j*104,r:0};
    e.style.left='0';e.style.top='0';zb.appendChild(e);return {e:e,a:a,b:b,i:i};});
  var bot=h('div','abs','','left:96px;top:968px;font-size:34px;z-index:20;background:rgba(10,9,8,.86);padding:6px 16px 6px 0;border-radius:10px');sc.appendChild(bot);
  return function(t){var tt=k(t,0,500);t1.style.opacity=tt*(1-k(t,1500,400));t2.style.opacity=k(t,1700,500);
    heads.forEach(function(e,i){set(e,k(t,2300+i*90,500),0,10*(1-k(t,2300+i*90,500)));});
    cards.forEach(function(c){var ap=k(t,c.i*40,500,E.back);var mv=k(t,1400+c.i*55,900,E.io);
      var x=c.a.x+(c.b.x-c.a.x)*mv,y=c.a.y+(c.b.y-c.a.y)*mv,r=c.a.r*(1-mv);set(c.e,ap,x,y+(1-ap)*30,.9+.1*ap,r);c.e.style.zIndex=Math.round(mv*10)+c.i;});
    var z=k(t,4300,1500,E.io);zb.style.transform='scale('+(1+.5*z)+')';t1.style.opacity=tt*(1-k(t,1500,400));t2.style.opacity=k(t,1700,500)*(1-z);var p=k(t,3600,1400,E.o4);bot.style.opacity=k(t,3400,500);
    bot.innerHTML='<span class="dim">받은 파일 </span><span class="gold num">'+Math.round(D.files.length*Math.min(1,p*3))+'</span><span class="dim">개 · </span><span class="gold num">'+won(D.rows*p)+'</span><span class="dim">건 정리'+(D.importMs!=null?' · 이 컴퓨터에서 '+(D.importMs/1000).toFixed(2)+'초':'')+'</span>';};}});

// 3 month close: three numbers, two businesses
S.push({id:'close',dur:6200,build:function(sc){common(sc);
  var ti=h('div','abs h1',esc(D.month)+' <em>마감</em>','left:96px;top:120px');sc.appendChild(ti);
  var T=[['확인할 것',D.tiles.check,'건','자료 필요 '+D.tiles.fix+' · 확인 '+(D.tiles.check-D.tiles.fix)],['빠진 자료',D.tiles.missing,'개','받는 곳까지 적어 뒀어요'],['세무사님께 보낼 것',D.tiles.ready,'/'+D.tiles.pk+' 폴더','아직 안 보냈어요']];
  var tiles=T.map(function(x,i){var e=h('div','tile','<div class="tk">'+x[0]+'</div><div class="tn num"><span class="v">0</span><small>'+x[2]+'</small></div><div class="ts">'+x[3]+'</div>','left:'+(96+i*564)+'px;top:290px');sc.appendChild(e);return e;});
  var ents=D.ents.slice(0,2).map(function(s,i){var pct=s.spent>0?Math.round(s.card/s.spent*100):0;var e=h('div','ent t'+s.tone,'<div class="en">'+esc(s.name)+'</div><div class="et">'+esc(s.type)+'</div><div class="bk">카드와 계좌로 나간 돈</div><div class="bn num"><span class="v">0</span><small>원</small></div><div class="bar"><i></i></div><div class="split"><span>카드<b class="num">'+won(s.card)+'</b></span><span>계좌<b class="num">'+won(s.bank)+'</b></span><span>들어온 돈<b class="num">'+won(s.income)+'</b></span></div>','left:'+(96+i*900)+'px;top:540px');e._pct=pct;e._v=s.spent;sc.appendChild(e);return e;});
  return function(t){set(ti,k(t,0,700),0,24*(1-k(t,0,800)));
    tiles.forEach(function(e,i){var a=k(t,500+i*160,700,E.back);set(e,k(t,500+i*160,400),0,40*(1-a));e.querySelector('.v').textContent=won(T[i][1]*k(t,700+i*160,1300,E.o4));});
    ents.forEach(function(e,i){var a=k(t,1900+i*220,800,E.back);set(e,k(t,1900+i*220,500),0,60*(1-a));e.querySelector('.v').textContent=won(e._v*k(t,2200+i*220,1800,E.o4));e.querySelector('.bar i').style.width=(e._pct*k(t,2600+i*220,1300,E.io))+'%';});};}});

// chart helper: an ECharts canvas drawn at 1/s size and scaled up, redrawn only when its progress changes
function chartBox(parent,x,y,w,hh,s){s=s||1.5;var el=h('div','cv','','left:'+x+'px;top:'+y+'px;width:'+Math.round(w/s)+'px;height:'+Math.round(hh/s)+'px;transform:scale('+s+')');parent.appendChild(el);
  var c=null;return function(make,p){if(!window.echarts||!window.DASH)return;if(!c)c=echarts.init(el,null,{renderer:'canvas',devicePixelRatio:3});var key=Math.round(p*1000);if(c._k===key)return;c._k=key;var o=make(p);o.animation=false;c.setOption(o,{notMerge:true,lazyUpdate:false});};}
var TH=window.DASH?DASH.themes.dark:null;

// 4 dashboard: twelve months and where the money went
S.push({id:'dash',dur:8200,build:function(sc){common(sc);var A=D.dash;if(!A){sc.appendChild(h('div','abs dim','대시보드 데이터가 없어요','left:96px;top:300px'));return function(){};}
  var kk=h('div','abs kicker','장부 대시보드 · 12개월','left:96px;top:150px');sc.appendChild(kk);
  var ti=h('div','abs h1','돈이 <em>어디로</em> 갔나','left:96px;top:192px;font-size:64px');sc.appendChild(ti);
  var kp=h('div','abs','<div class="dim" style="font-size:22px;text-align:right">'+esc(D.month)+' 지출</div><div class="num" style="font-size:72px;font-weight:200;line-height:1.05;text-align:right"><span class="v">0</span><small class="dim" style="font-size:28px"> 원</small></div><div style="font-size:22px;text-align:right" class="gold dl"></div>','right:96px;top:120px');sc.appendChild(kp);
  var c1=h('div','dc','<div class="ct">12개월 지출 흐름</div><div class="cs">카드, 계좌이체, 현금영수증 · 점선은 계좌 입금</div>','left:96px;top:300px;width:1090px;height:560px');sc.appendChild(c1);
  var c2=h('div','dc','<div class="ct">이번 달 어디에 썼나</div><div class="cs">계정 분류 제안 · 표시는 지난달</div>','left:1210px;top:300px;width:614px;height:560px');sc.appendChild(c2);
  var g1=chartBox(c1,20,90,1050,450),g2=chartBox(c2,16,90,580,450);
  var r1=h('div','abs rd',esc(A.read.trend),'left:96px;top:900px;width:1728px');sc.appendChild(r1);
  var r2=h('div','abs rd',esc(A.read.cat),'left:96px;top:950px;width:1728px');sc.appendChild(r2);
  var dlt=A.kpi.total-A.kpi.prev,dp=A.kpi.prev?Math.round(Math.abs(dlt)/A.kpi.prev*1000)/10:0;
  return function(t){set(kk,k(t,0,500));set(ti,k(t,150,600),0,14*(1-k(t,150,600)));
    var a=k(t,300,800,E.back);set(c1,k(t,300,400),0,40*(1-a));var b=k(t,500,800,E.back);set(c2,k(t,500,400),0,40*(1-b));
    g1(function(p){return DASH.opt.trend(A,TH,p);},k(t,900,2800,E.io));g2(function(p){return DASH.opt.cat(A,TH,p);},k(t,2600,2000,E.o));
    set(kp,k(t,600,500));kp.querySelector('.v').textContent=won(A.kpi.total*k(t,900,2600,E.o4));kp.querySelector('.dl').textContent=A.kpi.prev?('지난달보다 '+(dlt>=0?'▲ ':'▼ ')+dp+'%'):'';kp.querySelector('.dl').style.opacity=k(t,3200,500);
    set(r1,k(t,4300,600),0,10*(1-k(t,4300,600)));set(r2,k(t,5000,600),0,10*(1-k(t,5000,600)));};}});

// 5 VAT picture from the files, how much of the spend has a paper, next deadlines
S.push({id:'vat',dur:8200,build:function(sc){common(sc);var A=D.dash;if(!A){return function(){};}
  var kk=h('div','abs kicker','부가세 · 신고','left:96px;top:150px');sc.appendChild(kk);
  var ti=h('div','abs h1','신고 전에 <em>미리</em> 보기','left:96px;top:192px;font-size:64px');sc.appendChild(ti);
  var V=A.vat[0]||{sales:0,invoices:0,cardCash:0,net:0,entityName:'',period:''};
  var c1=h('div','dc','<div class="ct">부가세 그림 · '+esc(V.entityName)+'</div><div class="cs">'+esc(V.period)+' · 자료로 본 차액, 신고 세액 아님</div>','left:96px;top:300px;width:900px;height:600px');sc.appendChild(c1);
  var c2=h('div','dc','<div class="ct">증빙 있는 지출</div><div class="cs">이번 달 금액 기준</div>','left:1020px;top:300px;width:804px;height:340px');sc.appendChild(c2);
  var g1=chartBox(c1,20,96,860,486),g2=chartBox(c2,10,64,784,270,1.25);
  var dl=h('div','abs','','left:1020px;top:664px;width:804px;display:flex;flex-direction:column;gap:12px');sc.appendChild(dl);
  var items=A.deadlines.slice(0,3).map(function(x){var e=h('div','dd'+(x.dday<=30?' soon':''),'<b class="num">D-'+x.dday+'</b><div><div class="t">'+esc(x.title)+'</div><div class="s">'+esc(x.entityName)+' · '+(+x.date.slice(5,7))+'월 '+(+x.date.slice(8,10))+'일</div></div>');dl.appendChild(e);return e;});
  var r1=h('div','abs rd',esc(A.read.vat[0]||''),'left:96px;top:940px;width:1728px');sc.appendChild(r1);
  var r2=h('div','abs rd',esc(A.read.calendar),'left:96px;top:990px;width:1728px');sc.appendChild(r2);
  return function(t){set(kk,k(t,0,500));set(ti,k(t,150,600),0,14*(1-k(t,150,600)));
    var a=k(t,300,800,E.back);set(c1,k(t,300,400),0,40*(1-a));var b=k(t,500,800,E.back);set(c2,k(t,500,400),0,40*(1-b));
    g1(function(p){return DASH.opt.waterfall(V,TH,p);},k(t,900,2600,E.io));g2(function(p){return DASH.opt.gauge(A.coverage,TH,p,{radius:'84%',font:24});},k(t,1400,2000,E.o));
    items.forEach(function(e,i){var c=k(t,3200+i*250,600,E.back);set(e,k(t,3200+i*250,300),40*(1-c));});
    set(r1,k(t,4600,600),0,10*(1-k(t,4600,600)));set(r2,k(t,5200,600),0,10*(1-k(t,5200,600)));};}});

// 6 spending without proof
S.push({id:'missed',dur:6600,build:function(sc){common(sc);
  var kk=h('div','abs kicker','증빙 없는 돈 찾기','left:96px;top:150px');sc.appendChild(kk);
  var sub=h('div','abs','증빙이 없으면 <span class="gold">비용으로 못 넣을 수도 있어요</span>','left:96px;top:196px;font-size:40px');sc.appendChild(sub);
  var big=h('div','abs big num','<span class="v">0</span><small>원 · 증빙 확인할 거래 '+D.missed.count+'건</small>','left:84px;top:270px');sc.appendChild(big);
  var rows=D.missed.rows.slice(0,5).map(function(x,i){var e=h('div','mr','<span><span class="chip t'+x.tone+'">'+esc(x.ent)+'</span></span><span class="dim num">'+esc(x.date.slice(5).replace('-','.'))+'</span><span>'+esc(x.desc)+'</span><span class="why">'+esc(x.why)+'</span><span class="amt num">'+won(x.amount)+'원'+(x.fx?'<span class="fx">'+esc(x.fx)+'</span>':'')+'</span>','top:'+(530+i*88)+'px');sc.appendChild(e);return e;});
  var mp=D.mascot?h('div','plate','<span class="m"></span><div><div class="t">'+esc(D.mascot.tag)+'</div><div class="s">증빙 없는 돈 발견</div></div>','right:96px;top:140px'):null;if(mp)sc.appendChild(mp);
  var foot=h('div','abs dim','증빙을 찾아오면 장부에 넣을 수 있는지는 세무사님이 봐 주세요','left:96px;top:'+(560+Math.min(5,D.missed.rows.length)*88)+'px;font-size:26px');sc.appendChild(foot);
  return function(t){set(kk,k(t,0,500));set(sub,k(t,200,600),0,14*(1-k(t,200,600)));set(big,k(t,500,500),0,20*(1-k(t,500,700)));
    big.querySelector('.v').textContent=won(D.missed.total*k(t,600,2000,E.o4));
    rows.forEach(function(e,i){var a=k(t,2000+i*260,700,E.o);set(e,a,60*(1-a));});set(foot,k(t,2000+rows.length*260+300,600));
    if(mp){var g=mframe(D.mascot.frames.surprised?'surprised':'check',t,300);var m=mp.querySelector('.m');if(g&&m._g!==g){m.innerHTML=pix(g,D.mascot.pal,3);m._g=g;}var pa=k(t,800,500,E.back);set(mp,k(t,800,300),0,14*(1-pa),.9+.1*pa);}};}});

// 7 the law changes (official source), applied only after OK
S.push({id:'law',dur:7000,build:function(sc){common(sc);var L=D.law||{};
  var kk=h('div','abs kicker','세법이 바뀌어요','left:96px;top:150px');sc.appendChild(kk);
  var off=h('div','abs dim','공식 출처만 봐요 · 국가법령정보센터 · 국세청 · 재정경제부','left:96px;top:196px;font-size:24px');sc.appendChild(off);
  var card=h('div','card','','left:96px;top:270px;width:1728px;height:520px');sc.appendChild(card);
  var st=h('div','abs','<span class="chip t0">'+esc(L.status||'')+'</span>'+(L.effective?'<span class="dim" style="margin-left:16px;font-size:22px">'+esc(L.effective.replace(/-/g,'.'))+'부터</span>':'')+(L.who?'<span class="dim" style="margin-left:16px;font-size:22px">· '+esc(L.who)+'</span>':''),'left:64px;top:52px');card.appendChild(st);
  var ti=h('div','abs serif',esc(L.title||''),'left:64px;top:104px;font-size:56px');card.appendChild(ti);
  var bf=h('div','abs dim num','<span style="position:relative;display:inline-block">'+esc(L.before||'')+'<i class="strike"></i></span>','left:64px;top:220px;font-size:60px;font-weight:200');card.appendChild(bf);
  var ar=h('div','abs gold','→','left:64px;top:300px;font-size:60px');card.appendChild(ar);
  var af=h('div','abs gold num',esc(L.after||''),'left:150px;top:296px;font-size:76px;font-weight:300');card.appendChild(af);
  var src=h('div','abs src','근거 <b>'+esc((L.sources||[]).map(function(s){return s.name;}).join(' · '))+'</b> · '+esc(((L.sources||[])[0]||{}).url?new URL(L.sources[0].url).hostname.replace('www.',''):'')+' · '+esc(L.checked||'')+' 확인','left:64px;top:430px');card.appendChild(src);
  var ok=h('div','abs','<span class="btn">사장님 OK 하면 키트 규칙에 반영</span><span class="dim" style="margin-left:22px;font-size:22px">OK 전에는 아무것도 안 바꿔요</span>','left:96px;top:850px');sc.appendChild(ok);
  var pr=D.prop?h('div','abs dim','정부안은 보여 드리기만 해요 · '+esc(D.prop.title.replace(/ \\(정부안\\)/,''))+' '+esc(D.prop.before)+' → '+esc(D.prop.after),'left:96px;top:950px;font-size:22px'):null;if(pr)sc.appendChild(pr);
  return function(t){set(kk,k(t,0,500));set(off,k(t,150,500));var c=k(t,400,900,E.back);set(card,k(t,400,500),0,60*(1-c),.97+.03*c);
    set(st,k(t,1000,500));set(ti,k(t,1150,600),0,14*(1-k(t,1150,600)));set(bf,k(t,1500,500));
    bf.querySelector('.strike').style.width=(100*k(t,2300,700,E.io))+'%';set(ar,k(t,2800,400),-20*(1-k(t,2800,500)));
    var a=k(t,3000,700,E.back);set(af,k(t,3000,400),40*(1-a));set(src,k(t,3700,600));set(ok,k(t,4400,600),0,16*(1-k(t,4400,600)));
    var g=.5+.5*Math.sin(Math.max(0,t-4800)/320);ok.firstChild.style.boxShadow='0 0 '+(28*g*k(t,4800,400))+'px rgba(214,137,42,.55)';if(pr)set(pr,k(t,5000,600));};}});

// 8 the package for the tax accountant: every file of the zip goes into the folder
S.push({id:'package',dur:8200,build:function(sc){common(sc);var P=D.pkg||{files:[],name:'',entity:''};
  var kk=h('div','abs kicker','세무사님께 보내는 묶음','left:96px;top:150px');sc.appendChild(kk);
  var ti=h('div','abs serif',esc(P.entity)+' <span class="dim" style="font-size:30px">'+esc(P.name)+'.zip</span>','left:96px;top:190px;font-size:56px');sc.appendChild(ti);
  var F=P.files.slice(0,16),half=Math.ceil(F.length/2);
  var rows=F.map(function(f,i){var c=i<half?0:1,r=i<half?i:i-half;var e=h('div','pk','<span class="x">'+esc(f.k)+'</span><span class="nm">'+(f.d?'<span class="dim">'+esc(f.d)+'/</span>':'')+esc(f.n)+'</span><i class="tick"></i>','left:'+(96+c*520)+'px;top:'+(300+r*80)+'px');e._x=96+c*520;e._y=300+r*80;sc.appendChild(e);return e;});
  var fold=h('div','abs fold','<svg width="640" height="520" viewBox="0 0 640 520"><defs><linearGradient id="fb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5413"/><stop offset="1" stop-color="#4a2c0a"/></linearGradient><linearGradient id="ff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0B566"/><stop offset=".55" stop-color="#D6892A"/><stop offset="1" stop-color="#9a5e18"/></linearGradient><radialGradient id="fg" cx=".5" cy=".2" r=".8"><stop offset="0" stop-color="rgba(255,236,200,.55)"/><stop offset="1" stop-color="rgba(255,236,200,0)"/></radialGradient></defs><ellipse cx="320" cy="500" rx="300" ry="18" fill="rgba(0,0,0,.55)"/><path d="M20 70 q0-22 22-22 h170 q14 0 22 12 l26 34 h338 q22 0 22 22 v360 h-600z" fill="url(#fb)"/><rect x="48" y="96" width="544" height="300" rx="10" fill="#f3ead9" opacity=".92"/><rect x="66" y="78" width="508" height="300" rx="10" fill="#fffaf0" opacity=".96"/><path class="lid" d="M8 168 q0-20 20-20 h584 q20 0 20 20 l-22 300 q-2 20-22 20 h-536 q-20 0-22-20z" fill="url(#ff)"/><path d="M8 168 q0-20 20-20 h584 q20 0 20 20 l-22 300 q-2 20-22 20 h-536 q-20 0-22-20z" fill="url(#fg)"/><text x="320" y="330" text-anchor="middle" font-size="44" font-family="AppleMyungjo,serif" fill="#2a1706">세무사 전달</text></svg>','left:1170px;top:280px');sc.appendChild(fold);
  var cnt=h('div','abs','<span class="dim">담은 파일 </span><span class="gold num" style="font-size:64px"><span class="v">0</span></span><span class="dim num"> / '+P.count+'</span>','left:1300px;top:820px;font-size:30px');sc.appendChild(cnt);
  var stp=h('div','stamp','카드번호 · 주민번호 검사 PASS','left:1290px;top:220px;background:#0f1a10');sc.appendChild(stp);
  var not=h('div','abs','<span class="gold">아직 안 보냈어요.</span> 보내는 건 사장님이 직접 해요.','left:96px;top:968px;font-size:32px');sc.appendChild(not);
  var pl=D.mascot?h('div','plate','<span class="m"></span><div><div class="t">'+esc(D.mascot?D.mascot.tag:'')+'</div><div class="s">묶음 준비 끝</div></div>','right:96px;bottom:56px'):null;if(pl)sc.appendChild(pl);
  var fly=rows.map(function(e){var c=e.cloneNode(true);c.className='pk fly';c.style.left='0';c.style.top='0';sc.appendChild(c);return c;});
  return function(t){set(kk,k(t,0,500));set(ti,k(t,150,600));var fo=k(t,200,800,E.back);set(fold,k(t,200,500),0,50*(1-fo),.92+.08*fo);
    var n=0;rows.forEach(function(e,i){var a=k(t,300+i*60,450,E.back);set(e,k(t,300+i*60,300),-30*(1-a));var t0=1500+i*230;var f=k(t,t0,620,E.io);var c=fly[i];
      var tx=e._x+(1330-e._x)*f,ty=e._y+(-40*Math.sin(Math.PI*f))+(470-e._y)*f;set(c,f>0&&f<1?1:0,tx,ty,1-.45*f,-6*f);if(f>=1){n++;e.classList.add('on');}else e.classList.remove('on');});
    cnt.querySelector('.v').textContent=Math.round(P.count*n/Math.max(1,rows.length));set(cnt,k(t,1300,500));
    var s2=k(t,1500+rows.length*230+500,450,E.back);set(stp,k(t,1500+rows.length*230+500,250),0,0,1.7-.7*s2,-6);
    set(not,k(t,1500+rows.length*230+900,600));
    if(pl){var g=mframe(D.mascot&&D.mascot.frames.excited?'excited':'done',t,420);var m=pl.querySelector('.m');if(g&&m._g!==g){m.innerHTML=pix(g,D.mascot.pal,3);m._g=g;}set(pl,k(t,1500+rows.length*230+1100,500),0,14*(1-k(t,1500+rows.length*230+1100,500)));}};}});

// 9 the same page on a computer and on a phone
S.push({id:'phone',dur:8000,build:function(sc){common(sc);
  var kk=h('div','abs kicker','컴퓨터에서도 폰에서도','left:96px;top:120px');sc.appendChild(kk);
  var ti=h('div','abs h1','같은 장부, <em>같은 숫자</em>','left:96px;top:158px;font-size:60px');sc.appendChild(ti);
  var dk=h('div','desk','<div class="bar3"><i></i><i></i><i></i><span>index.html · 내 컴퓨터에 있는 파일</span></div><div class="scr"><iframe src="index.html?still" loading="eager" title="월 마감"></iframe></div>','left:96px;top:270px');sc.appendChild(dk);
  var ph=h('div','phone','<div class="notch"></div><div class="scr"><iframe src="index.html?still" loading="eager" title="월 마감"></iframe></div>','left:1310px;top:120px');sc.appendChild(ph);
  var fd=dk.querySelector('iframe'),fr=ph.querySelector('iframe');
  return function(t){set(kk,k(t,0,500));set(ti,k(t,200,700),0,20*(1-k(t,200,800)));var b=k(t,300,900,E.back);set(dk,k(t,300,500),0,60*(1-b));var a=k(t,600,900,E.back);set(ph,k(t,600,500),0,80*(1-a));
    var q1=k(t,1800,1600,E.io),q2=k(t,4600,1800,E.io);
    fd.style.transform='scale(.8) translateY('+(-(off(fd,'.ents')*q1+(off(fd,'#money')-off(fd,'.ents'))*q2))+'px)';
    fr.style.transform='translateY('+(-(off(fr,'.ents')*q1+(off(fr,'#money')-off(fr,'.ents'))*q2))+'px)';};}});
function off(fr,sel){try{var e=fr.contentDocument.querySelector(sel);return e?Math.max(0,e.getBoundingClientRect().top-24):0;}catch(x){return 0;}}

// runtime: one clock that a recorder can stop and seek
var cur=-1,render=null,t0=0,seekT=null,auto=false;
function fit(){var s=Math.min(innerWidth/1920,innerHeight/1080);vp.style.transform='translate('+(-960*s)+'px,'+(-540*s)+'px) scale('+s+')';}
function show(i){i=Math.max(0,Math.min(S.length-1,i));vp.innerHTML='';var sc=h('div','sc on');vp.appendChild(sc);render=S[i].build(sc);cur=i;t0=performance.now();render(0);}
function loop(now){if(seekT==null&&render){var t=now-t0;render(t);if(auto&&t>S[cur].dur+600){show((cur+1)%S.length);}}requestAnimationFrame(loop);}
addEventListener('resize',fit);fit();
addEventListener('keydown',function(e){if(/^[0-9]$/.test(e.key)&&+e.key<S.length)show(+e.key);else if(e.key===' '||e.key==='Enter')show(cur);else if(e.key==='ArrowRight')show(cur+1);else if(e.key==='ArrowLeft')show(cur-1);else if(e.key==='a'||e.key==='A'){auto=!auto;show(0);}else if(e.key==='f'||e.key==='F'){document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();}});
var q=new URLSearchParams(location.search);if(q.has('cap'))document.getElementById('hint').style.display='none';auto=q.has('auto');
show(q.has('scene')?+q.get('scene'):0);requestAnimationFrame(loop);
window.__stage={scenes:S.map(function(s){return {id:s.id,dur:s.dur};}),seek:function(i,t){if(i!==cur)show(i);seekT=t;render(t);return true;},play:function(){seekT=null;t0=performance.now();}};
</script></body></html>`;
}
