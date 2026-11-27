// Renders the two 20x20 pixel characters of the AI 세무회계 직원, for chat nameplates only (never inside reports or files).
//   A (default) 개성 치부 장인: a 송상 (Kaesong merchant) bookkeeper with an abacus (주판) and a ledger (치부책).
//   B           호조 계사: an accountant of the Joseon finance ministry (호조) with counting rods (산가지).
// 4 moods each (greet, collect, check, done): animated GIF + PNG squares, 1080x72 chat nameplates, and <id>.json in the
// CONNECT AI HQ PixelCrew format. sharp is only needed here (a dev step), not by the kit.
// Run: SHARP=/path/to/node_modules/sharp/lib/index.js node scripts/render-character.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const sharp = (await import(process.env.SHARP || 'sharp')).default;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const BASE = {O: '#120e0a', E: '#0f172a', W: '#fffaf0', w: '#d8cbb4', K: '#181a24', k: '#525b76', P: '#ffd9bc', p: '#f0b892', C: '#ff9b8a', R: '#d9482f', r: '#f2836b', f: '#ffe87c', Y: '#f6d575', y: '#d6892a', B: '#7a4a22', b: '#2a1a0e', G: '#9cc59a', bg: '#120f0b', pat: '#1d1812'};

// A: gat (갓) with gold strings, indigo 두루마기 with a gold tie
const A_BODY = [
  '....................',
  '....................',
  '.......kkkkkk.......',
  '......OKkKKKKO......',
  '......OKKKKKKO......',
  '...kkkKKKKKKKKkkk...',
  '..OKkKKKKKKKKKKKkO..',
  '...OOOOPPPPPPOOOO...',
  '.....OOPPPPPPOO.....',
  '.....OPPEPPPEPO.....',
  '.....OPPEPPPEPO.....',
  '....OYPCPPPPCPYO....',
  '....OOMMWWWWMDO.....',
  '...OLLMMLWWMMMDO....',
  '...OLMMYYWWYMMDO....',
  '...OMMMDDYDDDMDO....',
  '....OODDDDDDDOO.....',
  '.....OO.....OO......',
  '....................',
  '....................',
];
const A_BLINK = {9: '.....OPPPPPPPPO.....', 10: '.....OPEEPPEEPO.....'};

// B: 사모 (black hat with wings), green 단령 with a gold belt
const B_BODY = [
  '....................',
  '....................',
  '.......KKKKKK.......',
  '......KKkKKKKK......',
  '.kkK..KKKKKKKK..Kkk.',
  '..OKKKKKKKKKKKKKKO..',
  '.....OPPPPPPPPO.....',
  '.....OPPEPPPEPO.....',
  '.....OPPEPPPEPO.....',
  '.....OPCPPPPCPO.....',
  '......OPPppPPO......',
  '.....OOMWWWWMOO.....',
  '....OLMMWWWWMMDO....',
  '....OLMMMWWMMMDO....',
  '....OYYYYYYYYYYO....',
  '....OMMMMMMMMMDO....',
  '.....OODDDDDDOO.....',
  '......OO....OO......',
  '....................',
  '....................',
];
const B_BLINK = {7: '.....OPPPPPPPPO.....', 8: '.....OPEEPPEEPO.....'};

const ABACUS = (beads = 0) => [[8, 16, 'BBBB'], [9, 16, beads ? 'YbYb' : 'bYbY'], [10, 16, 'BBBB'], [11, 16, beads ? 'bYbY' : 'YbYb'], [12, 16, 'BBBB']];
const BOOK = [[10, 16, 'BBBB'], [11, 16, 'BWWB'], [12, 16, 'BwwB'], [13, 16, 'BBBB']];
const LEDGER = (seal = 'R') => [[8, 16, 'yyyy'], [9, 16, 'yWWy'], [10, 16, 'y' + seal + seal + 'y'], [11, 16, 'yWWy'], [12, 16, 'yyyy']];
// counting rods on a mat: vertical sticks with a gap between them, a crossing stick for five
const RODS = (n) => [[13, 16, 'BBBB'], ...(n >= 1 ? [[10, 16, 'W'], [11, 16, 'W'], [12, 16, 'W']] : []), ...(n >= 2 ? [[10, 18, 'W'], [11, 18, 'W'], [12, 18, 'W']] : []), ...(n >= 3 ? [[9, 16, 'YYYY']] : [])];
const TICK = [[7, 19, 'Y'], [8, 18, 'Y'], [9, 17, 'Y']];

export const CHARACTERS = {
  songsang: {
    id: 'accountant_songsang', name: '개성 치부 장인 (AI 세무회계 직원)', tag: '개성 치부 장인',
    body: A_BODY, blink: A_BLINK,
    pal: {...BASE, D: '#1f2a4d', M: '#2f3f73', L: '#4b5f9e', H: '#e6ecff'},
    props: {
      greet: [ABACUS(0), [...ABACUS(0), [6, 18, 'f']], ABACUS(1), [...ABACUS(1), [5, 19, 'f']]],
      collect: [[...BOOK, [5, 17, 'WW']], [...BOOK, [7, 17, 'WW']], [...BOOK, [9, 17, 'WW']], [...BOOK, [10, 16, 'BWWB'], [8, 18, 'f']]],
      check: [ABACUS(0), [...ABACUS(1), ...TICK.slice(2).map(([r, c, t]) => [r - 3, c, t])], [...ABACUS(0), ...TICK.map(([r, c, t]) => [r - 3, c, t])], [...ABACUS(1), ...TICK.map(([r, c, t]) => [r - 3, c, t]), [3, 19, 'f']]],
      done: [LEDGER('R'), [...LEDGER('R'), [6, 19, 'f']], [...LEDGER('r'), [5, 18, 'f']], LEDGER('R')],
    },
  },
  gyesa: {
    id: 'accountant_gyesa', name: '호조 계사 (AI 세무회계 직원)', tag: '호조 계사',
    body: B_BODY, blink: B_BLINK,
    pal: {...BASE, D: '#1f4a3a', M: '#2f6b55', L: '#4f9478', H: '#e6fff4'},
    props: {
      greet: [[[8, 17, 'W'], [9, 17, 'W'], [10, 17, 'W'], [11, 16, 'OW']], [[8, 17, 'W'], [9, 17, 'W'], [10, 17, 'W'], [11, 16, 'OW'], [6, 18, 'f']], [[8, 18, 'W'], [9, 17, 'W'], [10, 17, 'W'], [11, 16, 'OW']], [[8, 17, 'W'], [9, 17, 'W'], [10, 17, 'W'], [11, 16, 'OW'], [5, 19, 'f']]],
      collect: [RODS(1), RODS(2), RODS(3), [...RODS(3), [7, 18, 'f']]],
      check: [RODS(3), [...RODS(3), ...TICK.slice(2).map(([r, c, t]) => [r - 3, c, t])], [...RODS(3), ...TICK.map(([r, c, t]) => [r - 3, c, t])], [...RODS(3), ...TICK.map(([r, c, t]) => [r - 3, c, t]), [3, 19, 'f']]],
      done: [LEDGER('R'), [...LEDGER('R'), [6, 19, 'f']], [...LEDGER('r'), [5, 18, 'f']], LEDGER('R')],
    },
  },
};

const SUB = {greet: '인사 · 대기 중', collect: '자료 모으는 중', check: '검사 중', done: '마감 완성'};
const ACCENT = {greet: '#e8b46a', collect: '#f6d575', check: '#9cc59a', done: '#d9482f'};
const DELAYS = {greet: [520, 420, 520, 200], collect: [300, 300, 300, 560], check: [380, 380, 380, 620], done: [520, 420, 520, 200]};

export function frame(ch, props, {shift = 0, blink = false} = {}) {
  // the body sits one column left of centre so the props fit inside the rounded square
  const g = ch.body.map((row, i) => (blink && ch.blink[i]) || row).map((r) => (r.slice(1) + '.').split(''));
  for (const [row, col, s] of props) for (let i = 0; i < s.length; i++) if (g[row] && col - 1 + i < 20 && col - 1 + i >= 0) g[row][col - 1 + i] = s[i];
  let rows = g.map((r) => r.join(''));
  if (shift < 0) rows = [...rows.slice(-shift), ...Array(-shift).fill('.'.repeat(20))];
  return rows;
}
export function grids(ch) {
  return Object.fromEntries(Object.entries(ch.props).map(([mood, fr]) => [mood, fr.map((p, i) => frame(ch, p, {shift: mood === 'greet' && i === 1 ? -1 : 0, blink: i === 3 && mood !== 'collect'}))]));
}

export function spriteInner(grid, pal, scale = 3, ox = 0, oy = 0, {backdrop = true} = {}) {
  const W = 20 * scale, out = [];
  if (backdrop) {
    out.push(`<rect x="${ox}" y="${oy}" width="${W}" height="${W}" fill="${pal.bg}"/>`);
    for (const x of [3, 9, 15]) out.push(`<rect x="${ox + x * scale}" y="${oy}" width="${scale}" height="${W}" fill="${pal.pat}"/>`);
    for (const y of [3, 9, 15]) out.push(`<rect x="${ox}" y="${oy + y * scale}" width="${W}" height="${scale}" fill="${pal.pat}"/>`);
  }
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const c = (grid[y] || '')[x];
    if (c && c !== '.' && pal[c]) out.push(`<rect x="${ox + x * scale}" y="${oy + y * scale}" width="${scale}" height="${scale}" fill="${pal[c]}"/>`);
  }
  return out.join('');
}
const square = (grid, pal, s = 5) => { const W = 20 * s, r = Math.round(3.5 * s); return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges"><defs><clipPath id="c"><rect width="${W}" height="${W}" rx="${r}"/></clipPath></defs><g clip-path="url(#c)">${spriteInner(grid, pal, s)}</g><rect x="1" y="1" width="${W - 2}" height="${W - 2}" rx="${r - 1}" fill="none" stroke="#D6892A" stroke-opacity="0.38" stroke-width="2"/></svg>`; };
function strip(ch, mood, grid, i) {
  const dots = mood === 'collect' || mood === 'check' ? ['', '.', '..', '...'][i % 4] : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="72" viewBox="0 0 1080 72"><defs><clipPath id="av"><rect x="6" y="6" width="60" height="60" rx="11"/></clipPath></defs><rect x="1" y="2" width="246" height="68" rx="15" fill="#16110c" stroke="#D6892A" stroke-opacity="0.58" stroke-width="1.5"/><g clip-path="url(#av)" shape-rendering="crispEdges">${spriteInner(grid, ch.pal, 3, 6, 6)}</g><rect x="6" y="6" width="60" height="60" rx="11" fill="none" stroke="#D6892A" stroke-opacity="0.45" stroke-width="1.2"/><circle cx="81" cy="27" r="4" fill="${ACCENT[mood]}" fill-opacity="${i % 2 ? 0.45 : 1}"/><text x="92" y="32" font-family="Apple SD Gothic Neo, Pretendard, Noto Sans KR, sans-serif" font-size="16" font-weight="700" fill="#f7f2e8">${ch.tag}</text><text x="77" y="53" font-family="Apple SD Gothic Neo, Pretendard, Noto Sans KR, sans-serif" font-size="12.5" font-weight="500" fill="#D6892A">${SUB[mood]}${dots}</text></svg>`;
}
async function gif(svgs, w, h, delays, out) {
  const raw = [];
  for (const s of svgs) raw.push(await sharp(Buffer.from(s)).ensureAlpha().raw().toBuffer());
  await sharp(Buffer.concat(raw), {raw: {width: w, height: h * raw.length, channels: 4, pages: raw.length, pageHeight: h}}).gif({delay: delays, loop: 0, effort: 7, dither: 0}).toFile(out);
}

async function main() {
  for (const [key, ch] of Object.entries(CHARACTERS)) {
    const dir = path.join(ROOT, 'skill', 'assets', key);
    fs.mkdirSync(dir, {recursive: true});
    const g = grids(ch);
    const hq = {id: ch.id, name: ch.name, pattern: 'changho', size: 20, pal: ch.pal, frames: {}};
    for (const [mood, list] of Object.entries(g)) {
      for (const x of list) if (x.length !== 20 || x.some((r) => r.length !== 20)) throw new Error(`${key} ${mood}: not 20x20`);
      hq.frames[mood] = list[0];
      const sq = list.map((x) => square(x, ch.pal));
      await sharp(Buffer.from(sq[0])).png({compressionLevel: 9, palette: true}).toFile(path.join(dir, `${mood}.png`));
      await gif(sq, 100, 100, DELAYS[mood], path.join(dir, `${mood}.gif`));
      const st = list.map((x, i) => strip(ch, mood, x, i));
      await sharp(Buffer.from(st[0])).png({compressionLevel: 9}).toFile(path.join(dir, `chat-${mood}.png`));
      await gif(st, 1080, 72, DELAYS[mood], path.join(dir, `chat-${mood}.gif`));
    }
    hq.frameSets = g; // every animation frame, for pages that draw the character themselves
    fs.writeFileSync(path.join(dir, `${key}.json`), JSON.stringify(hq, null, 2) + '\n');
    console.log(key, 'ok', dir.replace(ROOT + path.sep, ''));
  }
  // side by side for choosing (written only when OUT_COMPARE is set)
  if (process.env.OUT_COMPARE) {
    const W = 1800, H = 1060;
    const parts = [`<rect width="${W}" height="${H}" fill="#0A0908"/>`, `<text x="60" y="78" font-family="Apple SD Gothic Neo" font-size="30" fill="#EEE6D8" font-weight="300">AI 세무회계 직원 캐릭터 · 고르기</text>`, `<text x="60" y="114" font-family="Apple SD Gothic Neo" font-size="17" fill="#A39A8B">채팅 이름표에만 나와요. 보고서, 엑셀, 세무사 폴더에는 안 들어가요</text>`];
    const blurbs = {songsang: ['A · 기본', '개성 치부 장인', '주판 + 치부책. 개성 상인들이 쓰고 발전시킨 회계법 사개치부법(개성부기)에서'], gyesa: ['B', '호조 계사', '산가지 + 장부. 조선 호조에서 회계를 맡던 종8품 계사에서']};
    let row = 0;
    for (const [key, ch] of Object.entries(CHARACTERS)) {
      const g = grids(ch), y0 = 170 + row * 440;
      const [tag, nm, ln] = blurbs[key];
      parts.push(`<text x="60" y="${y0 + 10}" font-family="Apple SD Gothic Neo" font-size="18" fill="#D6892A" letter-spacing="3">${tag}</text><text x="60" y="${y0 + 56}" font-family="AppleMyungjo, serif" font-size="40" fill="#F0B566">${nm}</text><text x="60" y="${y0 + 92}" font-family="Apple SD Gothic Neo" font-size="16" fill="#A39A8B">${ln}</text>`);
      Object.entries(g).forEach(([mood, list], i) => {
        const x = 60 + i * 260, y = y0 + 120;
        parts.push(`<g shape-rendering="crispEdges">${spriteInner(list[list.length > 2 ? 2 : 0], ch.pal, 11, x, y)}</g><rect x="${x}" y="${y}" width="220" height="220" fill="none" stroke="#D6892A" stroke-opacity=".4"/><text x="${x}" y="${y + 250}" font-family="Apple SD Gothic Neo" font-size="16" fill="#EEE6D8">${SUB[mood]}</text>`);
      });
      parts.push(`<g transform="translate(1110 ${y0 + 150}) scale(.62)">${strip(ch, 'greet', g.greet[0], 0).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g><g transform="translate(1110 ${y0 + 215}) scale(.62)">${strip(ch, 'collect', g.collect[2], 2).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace('id="av"', 'id="av2"').replace('url(#av)', 'url(#av2)')}</g><g transform="translate(1110 ${y0 + 280}) scale(.62)">${strip(ch, 'done', g.done[0], 0).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace('id="av"', 'id="av3"').replace('url(#av)', 'url(#av3)')}</g>`);
      row++;
    }
    await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join('')}</svg>`)).jpeg({quality: 92}).toFile(process.env.OUT_COMPARE);
    console.log('compare', path.basename(process.env.OUT_COMPARE));
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
