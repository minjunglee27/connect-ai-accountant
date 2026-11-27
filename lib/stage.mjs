// `stage`: the month as 7 short scenes for a screen recording or a meeting (out/<period>/stage.html).
// Every number comes from the same close as the desk page. Keys 0-6 pick a scene, space plays it again, A plays all.
// The page runs on its own clock, so a recorder can step through it frame by frame: window.__stage.seek(scene, ms).
import fs from 'node:fs';
import path from 'node:path';
import {KIT} from './name.mjs';
import {paths, loadConfig, walk} from './workspace.mjs';
import {close} from './report.mjs';
import {won} from './parse.mjs';

const KIND_COL = {card: 0, bank: 1, 'tax-invoice': 2, 'cash-receipt': 2, 'biz-card': 2, receipt: 3};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function stageData(ws, period, {today, importMs = null, character = 'songsang'} = {}) {
  const cfg = loadConfig(ws);
  const p = paths(ws);
  const c = close(ws, period, {today});
  const ents = cfg.entities;
  const tone = (id) => Math.max(0, ents.findIndex((e) => e.id === id)) % 3;
  const entOfFile = (f) => { const sub = f.split('/')[1]; return ents.find((e) => e.id === sub)?.id || ents[0].id; };
  const files = (c.ledgerFiles || []).filter((f) => !/_mail_attachments/.test(f.file)).map((f) => {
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
    pkgFiles = [
      ...all.filter((f) => !f.includes('/')).sort().map((f) => ({n: f, k: f.endsWith('.xlsx') ? 'XLSX' : f.endsWith('.csv') ? 'CSV' : 'MD'})),
      {n: `02_증빙 · 영수증 ${ev}개`, k: 'DIR'}, {n: `03_원본자료 · ${org}개`, k: 'DIR'},
    ];
  }
  const sv = c.savings;
  const law = sv.news.find((x) => x.applies && x.effective && x.effective > (today || '')) || sv.news.find((x) => x.applies) || null;
  const prop = sv.news.find((x) => !x.applies) || null;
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
  const json = JSON.stringify(d).replace(/</g, '\\u003c');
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
.fc{position:absolute;width:330px;height:76px;border-radius:12px;background:var(--bg3);border:1px solid var(--faint);border-left:4px solid var(--tone);padding:10px 14px 0 74px;font-size:19px;line-height:1.3;color:var(--ink);box-shadow:0 18px 40px rgba(0,0,0,.45);will-change:transform}
.fc .x{position:absolute;left:12px;top:14px;width:48px;height:46px;border-radius:8px;border:1px solid rgba(214,137,42,.5);color:var(--gold2);font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;letter-spacing:.04em}
.fc .r{display:block;font-size:14px;color:var(--dim);margin-top:2px}.fc .nm{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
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
/* mascot */
.plate{position:absolute;display:flex;align-items:center;gap:16px;background:#16110c;border:1.5px solid rgba(214,137,42,.58);border-radius:22px;padding:10px 26px 10px 10px}
.plate .t{font-size:22px;font-weight:600;color:#f7f2e8}.plate .s{font-size:17px;color:var(--gold)}
.plate svg,.hero-m svg{display:block;border-radius:14px}
#hint{position:fixed;left:12px;bottom:10px;font:12px/1.4 var(--sans);color:#6b6358;z-index:9}
</style></head><body><div id="vp"></div><div id="hint">0–6 장면 · 스페이스 다시 · A 전체 재생 · F 전체 화면</div>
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
function common(sc,badge){sc.appendChild(h('div','abs brand','<b>CONNECT AI LAB</b> · AI 세무회계 직원'));if(badge!==false&&D.sample)sc.appendChild(h('div','abs badge','가상 예시 데이터'));}
var S=[];

// 0 greeting card with the character
S.push({id:'greet',dur:4200,build:function(sc){common(sc,false);
  var m=h('div','abs hero-m','','left:250px;top:300px');sc.appendChild(m);
  var a=h('div','abs','<div class="kicker">AI 세무회계 직원</div>','left:760px;top:330px');sc.appendChild(a);
  var b=h('div','abs h1',esc(D.mascot?D.mascot.tag:'AI 세무회계 직원'),'left:760px;top:380px');sc.appendChild(b);
  var c=h('div','abs','이번 달 자료, 제가 한데 모아서 맞춰 볼게요.','left:760px;top:520px;font-size:40px');sc.appendChild(c);
  var d=h('div','abs dim','로그인과 전송은 사장님이, 세금 판단은 세무사님이 해요.','left:760px;top:584px;font-size:28px');sc.appendChild(d);
  var r=h('div','abs rule','','left:760px;top:660px;width:0');sc.appendChild(r);
  return function(t){var g=mframe('greet',t);if(g&&m._g!==g){m.innerHTML=pix(g,D.mascot.pal,22);m._g=g;}
    set(m,k(t,0,700),0,40*(1-k(t,0,900,E.back)),.96+.04*k(t,0,900));
    set(a,k(t,300,600),24*(1-k(t,300,700)));set(b,k(t,450,700),30*(1-k(t,450,800)));
    set(c,k(t,900,700),0,16*(1-k(t,900,700)));set(d,k(t,1300,700),0,16*(1-k(t,1300,700)));r.style.width=(900*k(t,1500,1100,E.io))+'px';};}});

// 1 before -> after: the month folder, sorted in one go
S.push({id:'sort',dur:6400,build:function(sc){common(sc);
  var t1=h('div','abs h1','정리 <em>전</em>','left:96px;top:120px;font-size:64px');sc.appendChild(t1);
  var t2=h('div','abs h1','한 번에 <em>정리</em>','left:96px;top:120px;font-size:64px');sc.appendChild(t2);
  var COLS=['카드','계좌','홈택스','메일 영수증','건너뜀'],X=[96,448,800,1152,1504];
  var cnt=[0,0,0,0,0],rowsBy=[0,0,0,0,0];D.files.forEach(function(f){cnt[f.col]++;rowsBy[f.col]+=f.rows;});
  var heads=COLS.map(function(c,i){var e=h('div','colh',esc(c)+'<b>'+(i<4?rowsBy[i]+'건':cnt[i]+'개')+'</b>','left:'+X[i]+'px');sc.appendChild(e);return e;});
  var seed=7;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  var slot=[0,0,0,0,0];
  var cards=D.files.map(function(f,i){var e=h('div','fc t'+f.tone+(f.col===4?' skip':''),'<span class="x">'+esc(f.ext)+'</span><span class="nm">'+esc(f.name)+'</span><span class="r">'+(f.rows?f.rows+'줄':'금액 없음 · 안 읽음')+'</span>');
    var a={x:380+rnd()*1100,y:260+rnd()*560,r:(rnd()-.5)*34};var j=slot[f.col]++;var b={x:X[f.col],y:300+j*88,r:0};
    e.style.left='0';e.style.top='0';sc.appendChild(e);return {e:e,a:a,b:b,i:i};});
  var bot=h('div','abs','','left:96px;top:930px;font-size:30px');sc.appendChild(bot);
  return function(t){var tt=k(t,0,500);t1.style.opacity=tt*(1-k(t,1500,400));t2.style.opacity=k(t,1700,500);
    heads.forEach(function(e,i){set(e,k(t,2300+i*90,500),0,10*(1-k(t,2300+i*90,500)));});
    cards.forEach(function(c){var ap=k(t,c.i*40,500,E.back);var mv=k(t,1400+c.i*55,900,E.io);
      var x=c.a.x+(c.b.x-c.a.x)*mv,y=c.a.y+(c.b.y-c.a.y)*mv,r=c.a.r*(1-mv);set(c.e,ap,x,y+(1-ap)*30,.9+.1*ap,r);c.e.style.zIndex=Math.round(mv*10)+c.i;});
    var p=k(t,3600,1400,E.o4);bot.style.opacity=k(t,3400,500);
    bot.innerHTML='<span class="dim">받은 파일 </span><span class="gold num">'+Math.round(D.files.length*Math.min(1,p*3))+'</span><span class="dim">개 · </span><span class="gold num">'+won(D.rows*p)+'</span><span class="dim">건 정리'+(D.importMs!=null?' · 이 컴퓨터에서 '+(D.importMs/1000).toFixed(2)+'초':'')+'</span>';};}});

// 2 month close: three numbers, two businesses
S.push({id:'close',dur:6200,build:function(sc){common(sc);
  var ti=h('div','abs h1',esc(D.month)+' <em>마감</em>','left:96px;top:120px');sc.appendChild(ti);
  var T=[['확인할 것',D.tiles.check,'건','자료 필요 '+D.tiles.fix+' · 확인 '+(D.tiles.check-D.tiles.fix)],['빠진 자료',D.tiles.missing,'개','받는 곳까지 적어 뒀어요'],['세무사님께 보낼 것',D.tiles.ready,'/'+D.tiles.pk+' 폴더','아직 안 보냈어요']];
  var tiles=T.map(function(x,i){var e=h('div','tile','<div class="tk">'+x[0]+'</div><div class="tn num"><span class="v">0</span><small>'+x[2]+'</small></div><div class="ts">'+x[3]+'</div>','left:'+(96+i*564)+'px;top:290px');sc.appendChild(e);return e;});
  var ents=D.ents.slice(0,2).map(function(s,i){var pct=s.spent>0?Math.round(s.card/s.spent*100):0;var e=h('div','ent t'+s.tone,'<div class="en">'+esc(s.name)+'</div><div class="et">'+esc(s.type)+'</div><div class="bk">카드와 계좌로 나간 돈</div><div class="bn num"><span class="v">0</span><small>원</small></div><div class="bar"><i></i></div><div class="split"><span>카드<b class="num">'+won(s.card)+'</b></span><span>계좌<b class="num">'+won(s.bank)+'</b></span><span>들어온 돈<b class="num">'+won(s.income)+'</b></span></div>','left:'+(96+i*900)+'px;top:540px');e._pct=pct;e._v=s.spent;sc.appendChild(e);return e;});
  return function(t){set(ti,k(t,0,700),0,24*(1-k(t,0,800)));
    tiles.forEach(function(e,i){var a=k(t,500+i*160,700,E.back);set(e,k(t,500+i*160,400),0,40*(1-a));e.querySelector('.v').textContent=won(T[i][1]*k(t,700+i*160,1300,E.o4));});
    ents.forEach(function(e,i){var a=k(t,1900+i*220,800,E.back);set(e,k(t,1900+i*220,500),0,60*(1-a));e.querySelector('.v').textContent=won(e._v*k(t,2200+i*220,1800,E.o4));e.querySelector('.bar i').style.width=(e._pct*k(t,2600+i*220,1300,E.io))+'%';});};}});

// 3 missed money
S.push({id:'missed',dur:6600,build:function(sc){common(sc);
  var kk=h('div','abs kicker','증빙 없는 돈 찾기','left:96px;top:150px');sc.appendChild(kk);
  var sub=h('div','abs','증빙이 없으면 <span class="gold">비용으로 못 넣을 수도 있어요</span>','left:96px;top:196px;font-size:40px');sc.appendChild(sub);
  var big=h('div','abs big num','<span class="v">0</span><small>원 · 증빙 확인할 거래 '+D.missed.count+'건</small>','left:84px;top:270px');sc.appendChild(big);
  var rows=D.missed.rows.slice(0,5).map(function(x,i){var e=h('div','mr','<span><span class="chip t'+x.tone+'">'+esc(x.ent)+'</span></span><span class="dim num">'+esc(x.date.slice(5).replace('-','.'))+'</span><span>'+esc(x.desc)+'</span><span class="why">'+esc(x.why)+'</span><span class="amt num">'+won(x.amount)+'원'+(x.fx?'<span class="fx">'+esc(x.fx)+'</span>':'')+'</span>','top:'+(530+i*88)+'px');sc.appendChild(e);return e;});
  var foot=h('div','abs dim','증빙을 찾아오면 장부에 넣을 수 있는지는 세무사님이 봐 주세요','left:96px;top:'+(560+Math.min(5,D.missed.rows.length)*88)+'px;font-size:26px');sc.appendChild(foot);
  return function(t){set(kk,k(t,0,500));set(sub,k(t,200,600),0,14*(1-k(t,200,600)));set(big,k(t,500,500),0,20*(1-k(t,500,700)));
    big.querySelector('.v').textContent=won(D.missed.total*k(t,600,2000,E.o4));
    rows.forEach(function(e,i){var a=k(t,2000+i*260,700,E.o);set(e,a,60*(1-a));});set(foot,k(t,2000+rows.length*260+300,600));};}});

// 4 the law changed (official source), applied only after OK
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

// 5 the package for the tax accountant, one click
S.push({id:'package',dur:7000,build:function(sc){common(sc);var P=D.pkg||{files:[],name:'',entity:''};
  var kk=h('div','abs kicker','세무사님께 보내는 묶음','left:96px;top:150px');sc.appendChild(kk);
  var ti=h('div','abs serif',esc(P.entity),'left:96px;top:192px;font-size:52px');sc.appendChild(ti);
  var items=P.files.slice(0,9).map(function(f,i){var e=h('div','pf','<span class="x">'+esc(f.k)+'</span>'+esc(f.n),'top:'+(300+i*74)+'px');sc.appendChild(e);return e;});
  var fold=h('div','abs','<svg width="420" height="330" viewBox="0 0 420 330"><path d="M10 60 h140 l30 34 h230 v226 h-400z" fill="#1d1813" stroke="#D6892A" stroke-width="3"/><path class="lid" d="M10 120 h400 v200 h-400z" fill="#251e17" stroke="#D6892A" stroke-width="3"/></svg>','left:1180px;top:330px');sc.appendChild(fold);
  var zip=h('div','abs','<div style="font-size:28px" class="gold">'+esc(P.name)+'.zip</div><div class="dim" style="font-size:20px;margin-top:6px">파일 '+P.count+'개 · 정리한 문서에서 카드번호, 주민번호 형태 없음</div>','left:1080px;top:700px;width:760px;text-align:center');sc.appendChild(zip);
  var stp=h('div','stamp','카드번호 · 주민번호 검사 PASS','left:1200px;top:250px');sc.appendChild(stp);
  var not=h('div','abs','<span class="gold">아직 안 보냈어요.</span> 보내는 건 사장님이 직접 해요.','left:96px;top:980px;font-size:30px');sc.appendChild(not);
  var pl=D.mascot?h('div','plate','<span class="m"></span><div><div class="t">'+esc(D.mascot?D.mascot.tag:'')+'</div><div class="s">묶음 준비 끝</div></div>','right:96px;bottom:60px'):null;if(pl)sc.appendChild(pl);
  return function(t){set(kk,k(t,0,500));set(ti,k(t,150,600));
    items.forEach(function(e,i){var a=k(t,400+i*110,500,E.back);var fly=k(t,2600+i*120,700,E.io);var x=150+(1200-150)*fly,y=(300+i*74)+(470-(300+i*74))*fly;set(e,a*(1-k(t,2900+i*120,400)),x-150+(1-a)*-40,y-(300+i*74),1-.5*fly);});
    var fo=k(t,1800,700,E.back);set(fold,k(t,1800,500),0,40*(1-fo),.9+.1*fo);
    var z=k(t,4300,700,E.back);set(zip,k(t,4300,500),0,20*(1-z));
    var s=k(t,4900,500,E.back);set(stp,k(t,4900,300),0,0,1.6-.6*s,-8);set(not,k(t,5400,600));
    if(pl){var g=mframe('done',t,420);var m=pl.querySelector('.m');if(g&&m._g!==g){m.innerHTML=pix(g,D.mascot.pal,3);m._g=g;}set(pl,k(t,5600,500),0,14*(1-k(t,5600,500)));}};}});

// 6 the same page on a phone
S.push({id:'phone',dur:8000,build:function(sc){common(sc);
  var kk=h('div','abs kicker','폰 화면 크기로도','left:96px;top:330px');sc.appendChild(kk);
  var ti=h('div','abs h1','같은 장부,<br><em>같은 숫자</em>','left:96px;top:380px;font-size:76px');sc.appendChild(ti);
  var dl=h('div','abs dim','이 페이지는 내 컴퓨터에 있는 파일이에요','left:96px;top:600px;font-size:28px');sc.appendChild(dl);
  var ph=h('div','phone','<div class="notch"></div><div class="scr"><iframe src="index.html?still" loading="eager" title="월 마감"></iframe></div>','left:1250px;top:90px');sc.appendChild(ph);
  var fr=ph.querySelector('iframe');
  return function(t){set(kk,k(t,0,500));set(ti,k(t,200,700),0,20*(1-k(t,200,800)));set(dl,k(t,700,600));var a=k(t,300,900,E.back);set(ph,k(t,300,500),0,80*(1-a));
    var y=-2600*k(t,1800,5400,E.io);fr.style.transform='translateY('+y+'px)';};}});

// runtime: one clock that a recorder can stop and seek
var cur=-1,render=null,t0=0,seekT=null,auto=false;
function fit(){var s=Math.min(innerWidth/1920,innerHeight/1080);vp.style.transform='translate('+(-960*s)+'px,'+(-540*s)+'px) scale('+s+')';}
function show(i){i=Math.max(0,Math.min(S.length-1,i));vp.innerHTML='';var sc=h('div','sc on');vp.appendChild(sc);render=S[i].build(sc);cur=i;t0=performance.now();render(0);}
function loop(now){if(seekT==null&&render){var t=now-t0;render(t);if(auto&&t>S[cur].dur+600){show((cur+1)%S.length);}}requestAnimationFrame(loop);}
addEventListener('resize',fit);fit();
addEventListener('keydown',function(e){if(/^[0-6]$/.test(e.key))show(+e.key);else if(e.key===' '||e.key==='Enter')show(cur);else if(e.key==='ArrowRight')show(cur+1);else if(e.key==='ArrowLeft')show(cur-1);else if(e.key==='a'||e.key==='A'){auto=!auto;show(0);}else if(e.key==='f'||e.key==='F'){document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();}});
var q=new URLSearchParams(location.search);if(q.has('cap'))document.getElementById('hint').style.display='none';auto=q.has('auto');
show(q.has('scene')?+q.get('scene'):0);requestAnimationFrame(loop);
window.__stage={scenes:S.map(function(s){return {id:s.id,dur:s.dur};}),seek:function(i,t){if(i!==cur)show(i);seekT=t;render(t);return true;},play:function(){seekT=null;t0=performance.now();}};
</script></body></html>`;
}
