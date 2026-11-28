// Renders the 20x20 pixel character of the AI 세무회계 에이전트, 개성 치부 장인: a 송상 (Kaesong merchant) bookkeeper with a
// gat, an indigo 두루마기, an abacus (주판) and a ledger (치부책). Never inside reports or files for the 세무사.
// 16 moods: the first 4 (greet, collect, check, done) plus 12 situations for the CONNECT AI HQ office view (salute, good,
// abacus, think, idea, surprised, panic, please, brush, excited, sleepy, bow), 4 frames each: animated GIF + PNG squares,
// 1080x72 nameplates, and <key>.json in the CONNECT AI HQ PixelCrew format with a "states" map (HQ state -> mood).
// sharp is only needed here (a dev step), not by the kit. OUT_SHEET=/path/sheet.jpg also writes the 12-mood sheet + gif.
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

const ABACUS = (beads = 0) => [[8, 16, 'BBBB'], [9, 16, beads ? 'YbYb' : 'bYbY'], [10, 16, 'BBBB'], [11, 16, beads ? 'bYbY' : 'YbYb'], [12, 16, 'BBBB']];
const BOOK = [[10, 16, 'BBBB'], [11, 16, 'BWWB'], [12, 16, 'BwwB'], [13, 16, 'BBBB']];
const LEDGER = (seal = 'R') => [[8, 16, 'yyyy'], [9, 16, 'yWWy'], [10, 16, 'y' + seal + seal + 'y'], [11, 16, 'yWWy'], [12, 16, 'yyyy']];
const TICK = [[7, 19, 'Y'], [8, 18, 'Y'], [9, 17, 'Y']];

// ---- situation moods for the CONNECT AI HQ office view (PixelCrew) ----
// A pose redraws the character from two layers in body coordinates (21 columns; column 0 is dropped like frame() does):
// the torso (rows 12..17) and the head (rows 0..11, gat + face), which can move on its own (nod, bow) and gets eye and
// mouth edits. Props are blocks of rows drawn on top; ' ' is see-through, '.' erases.
const blk = (r, c, lines) => lines.map((s, i) => [r + i, c, s]);
const EYES = {
  open: [],
  shut: [[9, 6, 'PPPPPPPP'], [10, 6, 'PEEPPEEP']],
  happy: [[9, 6, 'PEEPPEEP'], [10, 6, 'PPPPPPPP']],
  up: [[8, 8, 'E'], [8, 12, 'E'], [10, 8, 'P'], [10, 12, 'P']],
  down: [[9, 8, 'P'], [9, 12, 'P']],
  right: [[9, 6, 'PPPEPPEP'], [10, 6, 'PPPEPPEP']],
  wide: [[9, 6, 'PEEPPEEP'], [10, 6, 'PEEPPEEP']],
  frantL: [[9, 6, 'PEWPPEWP'], [10, 6, 'PEWPPEWP']],
  frantR: [[9, 6, 'PWEPPWEP'], [10, 6, 'PWEPPWEP']],
  sleepy: [[9, 6, 'PppPPppP'], [10, 6, 'PEEPPEEP']],
};
const MOUTH = {none: [], smile: [[11, 9, 'RR']], small: [[11, 9, 'R']], open: [[11, 9, 'EE']], grin: [[11, 8, 'ERRE']], wave: [[11, 8, 'EpEp']], o: [[11, 9, 'p']]};
// the gat jumps off the head (surprise): crown and brim one row up, hair shows under it
const HAT_HOP = [[1, 0, '.......kkkkkk........'], [2, 0, '......OKkKKKKO.......'], [3, 0, '......OKKKKKKO.......'], [4, 0, '...kkkKKKKKKKKkkk....'], [5, 0, '..OKkKKKKKKKKKKKkO...'], [6, 0, '.....OOOOOOOOO.......']];
// the whole head in a deep bow: the gat crown seen from above, the face folded into a thin strip with closed eyes
const BOW_HEAD = [
  '.....................', '.....................', '.....................', '.....................',
  '......kkkkkkkk.......', '.....OkKkKKKKkO......', '...kkkKKKKKKKKkkk....', '..OKkKKKKKKKKKKKkO...',
  '...OOOOOOOOOOOOOO....', '.....OPEEPPEEPO......', '....OYPCPPPPCPYO.....', '.....................',
].map((s, r) => [r, 0, s]);

export function pose(ch, {head = {}, props = [], under = [], dy = 0, dx = 0, torsoDy = 0} = {}) {
  const g = Array.from({length: 20}, () => Array(21).fill('.'));
  const put = (r, c, s) => { for (let i = 0; i < s.length; i++) if (s[i] !== ' ' && g[r] && c + i >= 0 && c + i < 21) g[r][c + i] = s[i]; };
  for (let r = 12; r < 20; r++) put(r + torsoDy, 0, ch.body[r].replace(/\./g, ' '));
  for (const [r, c, s] of under) put(r, c, s);
  const h = ch.body.slice(0, 12).map((r) => (r + '.').split(''));
  const edit = (list) => { for (const [r, c, s] of list) for (let i = 0; i < s.length; i++) if (s[i] !== ' ' && h[r] && c + i < 21) h[r][c + i] = s[i]; };
  edit(EYES[head.eyes || 'open']); edit(MOUTH[head.mouth || 'none']); edit(head.edit || []);
  const hy = head.dy || 0, hx = head.dx || 0;
  for (let r = 0; r < 12; r++) for (let c = 0; c < 21; c++) if (h[r][c] !== '.' && g[r + hy] && c + hx >= 0 && c + hx < 21) g[r + hy][c + hx] = h[r][c];
  for (const [r, c, s] of props) put(r, c, s);
  let rows = g.map((r) => r.slice(1).join(''));
  if (dy > 0) rows = [...Array(dy).fill('.'.repeat(20)), ...rows.slice(0, 20 - dy)];
  if (dy < 0) rows = [...rows.slice(-dy), ...Array(-dy).fill('.'.repeat(20))];
  if (dx > 0) rows = rows.map((r) => '.'.repeat(dx) + r.slice(0, 20 - dx));
  if (dx < 0) rows = rows.map((r) => r.slice(-dx) + '.'.repeat(-dx));
  return rows;
}

// right arm pieces (the viewer's right), joined to the shoulder at rows 12-13
const ARM_SALUTE = blk(6, 14, [
  '  OPPO',
  ' OPPPO',
  'OOPPO ',
  ' OMLO ',
  ' OMLO ',
  ' OMMO ',
  'MMMO  ',
]);
const ARM_HALF = blk(9, 14, [
  '  OPPO',
  ' OPPPO',
  ' OMLO ',
  ' OMLO ',
  'MMMO  ',
]);
const THUMB = (up = 0) => blk(8 - up, 15, [
  '  O  ',
  ' OPO ',
  ' OPO ',
  'OPPPO',
  'OPPpO',
  'OMMO ',
]);
const ARM_UP_R = (lift = 0) => blk(6 - lift, 15, ['OPPO', 'OPPO', 'OMLO', 'OMLO', 'OMLO', 'OMO ', 'MO  ']);
const ARM_UP_L = (lift = 0) => blk(6 - lift, 1, ['OPPO', 'OPPO', 'OLMO', 'OLMO', 'OLMO', ' OLO', '  OL']);
// big abacus held in front of the chest with both hands; k beads have been flicked up to the beam
const ABACUS_BIG = (k) => {
  const bead = (i) => (i % 2 ? 'y' : 'Y');
  const up = Array.from({length: 8}, (_, i) => (i < k ? bead(i) : 'b')).join('');
  const down = Array.from({length: 8}, (_, i) => (i < k ? 'b' : bead(i))).join('');
  return [
    ...blk(13, 4, ['BBBBBBBBBB', 'B' + 'YyYyYyYy' + 'B', 'BBBBBBBBBB', 'B' + up + 'B', 'B' + down + 'B', 'BBBBBBBBBB']),
    ...blk(14, 2, ['OP', 'OP']), ...blk(14, 14, ['PO', 'PO']),
  ];
};
// an open ledger held low in front; page = 0 flat on the right, 1 lifting, 2 over the top, 3 landed on the left
const LEDGER_OPEN = (page) => [
  ...blk(14, 3, ['OyyyyyyyyyyyO', 'OWwwwWyWwwwWO', 'OWWWWWyWWWWWO', 'OWwwwWyWwwwWO', 'OyyyyyyyyyyyO']),
  ...blk(15, 2, ['OP', 'OP']), ...blk(15, 15, ['PO', 'PO']),
  ...[[], blk(12, 10, ['  WW', 'WWWW']), blk(11, 9, ['W', 'W', 'W']), blk(12, 6, ['WW  ', 'WWWW'])][page],
  ...(page === 3 ? blk(15, 4, ['WWWWW', 'WWWWW', 'WWWWW']) : []),
];
const SPARK = (k) => [
  [[2, 17, 'f']],
  blk(1, 16, [' f ', 'fYf', ' f ']),
  blk(0, 15, ['  f  ', ' fYf ', 'fYWYf', ' fYf ', '  f  ']),
  blk(1, 16, [' f ', 'fYf', ' f ']),
][k];
const COIN = (k) => [
  blk(10, 16, ['GGGG', 'GyGG', 'GGGG']),
  blk(9, 16, [' YY ', 'YyyY', 'YyyY', ' YY ']),
  blk(8, 16, [' YY ', 'YyyY', 'YyyY', ' YY ']),
  [...blk(8, 16, [' YY ', 'YyyY', 'YyyY', ' YY ']), [7, 20, 'f'], [12, 15, 'f']],
][k];
const BAD_FILE = (k) => blk(9 + (k % 2), 16, ['WWWw ', 'WRWRw', 'WWRWW', 'WRWRW', 'WWWWW']);
const SWEAT = (k) => [blk(7, 4, ['H', 'H']), blk(8, 4, ['H', 'H']), blk(10, 3, ['H', 'H']), blk(7, 15, ['H', 'H'])][k];
// hands folded at the chest, the sleeves meeting around them
const PRAY = blk(13, 5, ['    PP    ', '   PPPP   ', '  LMPPML  ']);
const KEY = (k) => blk(2 + (k % 2), 17, ['YYY', 'Y.Y', 'YYY', ' Y ', ' YY', ' Y ', ' YY']);
// 세법 rewrite: an old red line on the page, a brush held upright writes the new black line under it
const BRUSH = (k) => {
  const page = blk(9, 15, ['WWWWW', 'WrrrW', 'WWWWW', 'WWWWW', 'WWWWW', 'WWWWW']);
  const ink = [[], [[12, 16, 'K']], [[12, 16, 'KK']], [[12, 16, 'KKK']]][k];
  const x = [16, 17, 18, 19][k], lift = k === 3 ? 1 : 0;
  return [...page, ...ink, ...blk(7 - lift, x, ['B', 'B', 'B', 'B', 'w', 'K']), ...blk(8 - lift, x - 1, ['PBP', 'PBP']), ...(k === 3 ? [[8, 15, 'f']] : [])];
};
const CANDLE = (k) => blk(11, 17, [k % 2 ? ' f ' : ' Y ', k % 2 ? ' Y ' : ' f ', ' r ', ' W ', ' W ', ' W ', 'BBB']);
// Z letters drawn as pixels (no font): a small one rises and grows into a big one
const Z_BIG = (r, c, col) => blk(r, c, ['wwwww', '   w ', '  w  ', ' w   ', 'wwwww'].map((s) => s.replace(/w/g, col)));
const Z_SMALL = (r, c, col) => blk(r, c, ['wwww', '  w ', ' w  ', 'wwww'].map((s) => s.replace(/w/g, col)));
const ZZ = (k) => [Z_SMALL(1, 16, 'k'), Z_SMALL(0, 16, 'w'), Z_BIG(0, 14, 'k'), Z_BIG(0, 14, 'w')][k];
// a 보자기 bundle tied with a gold knot, held out on the right hand
const BUNDLE = (r) => [...blk(r, 16, [' yYy ', 'RRYRR', 'RrRrR', 'RRRRR']), ...blk(r + 2, 14, ['MP', 'MP'])];
const SPARKLES = (k) => [[], [[4, 3, 'f'], [3, 18, 'f']], [[5, 2, 'f'], [5, 19, 'f'], [11, 1, 'f']], [[2, 4, 'f'], [3, 17, 'f'], [10, 19, 'f']]][k];

// frame order is rotated so that frame 0 (the still PNG and "frames" in the json) is the clearest pose of each mood
const rot = (list, n) => [...list.slice(n), ...list.slice(0, n)];
const SCENES = {
  salute: [
    {head: {eyes: 'open'}, props: ARM_SALUTE},
    {head: {eyes: 'happy', mouth: 'smile'}, props: ARM_SALUTE},
    {head: {eyes: 'shut', mouth: 'smile'}, props: ARM_SALUTE},
    {head: {eyes: 'open'}, props: ARM_HALF},
  ],
  good: [
    {head: {eyes: 'happy', mouth: 'smile'}, props: THUMB(0)},
    {head: {eyes: 'happy', mouth: 'smile', dy: 1}, props: THUMB(1)},
    {head: {eyes: 'happy', mouth: 'smile'}, props: [...THUMB(0), [6, 19, 'f']]},
    {head: {eyes: 'shut', mouth: 'smile', dy: 1}, props: [...THUMB(1), [5, 19, 'f']]},
  ],
  abacus: [1, 3, 5, 7].map((k, i) => ({dy: -1, head: {eyes: i === 3 ? 'shut' : 'down'}, props: [...ABACUS_BIG(k), ...(i === 3 ? [[11, 18, 'f']] : [])].map(([r, c, s]) => [r, c, s])})),
  think: [0, 1, 2, 3].map((k) => ({dy: -1, head: {eyes: 'up', mouth: k === 2 ? 'o' : 'none', dx: k === 2 ? 1 : 0}, props: [...LEDGER_OPEN(k), ...(k >= 2 ? [[4, 18, 'w']] : []), ...(k === 3 ? [[2, 19, 'w']] : [])]})),
  idea: [2, 3, 0, 1].map((k) => ({head: {eyes: k ? 'wide' : 'up', mouth: k >= 2 ? 'grin' : 'none'}, props: [...ARM_UP_R(0), ...SPARK(k)]})),
  surprised: [
    {head: {eyes: 'wide', mouth: 'open', edit: HAT_HOP}, props: COIN(1)},
    {head: {eyes: 'wide', mouth: 'open'}, props: COIN(2)},
    {head: {eyes: 'wide', mouth: 'open', edit: HAT_HOP}, props: COIN(3)},
    {head: {eyes: 'open'}, props: COIN(0)},
  ],
  panic: [0, 1, 2, 3].map((k) => ({dx: k % 2 ? 1 : -1, head: {eyes: k % 2 ? 'frantR' : 'frantL', mouth: 'wave'}, props: [...BAD_FILE(k), ...SWEAT(k)]})),
  please: [0, 1, 2, 3].map((k) => ({head: {eyes: k === 3 ? 'happy' : 'wide', mouth: 'small', dy: k % 2}, props: [...PRAY, ...KEY(k)]})),
  brush: [0, 1, 2, 3].map((k) => ({head: {eyes: 'right'}, props: BRUSH(k)})),
  excited: rot([
    {dy: 1, head: {eyes: 'happy', mouth: 'grin'}, props: [...ARM_UP_R(-2), ...ARM_UP_L(-2)]},
    {dy: -1, head: {eyes: 'happy', mouth: 'grin'}, props: [...ARM_UP_R(0), ...ARM_UP_L(0), ...SPARKLES(1)]},
    {dy: -2, head: {eyes: 'happy', mouth: 'grin'}, props: [...ARM_UP_R(0), ...ARM_UP_L(0), ...SPARKLES(2)]},
    {dy: 0, head: {eyes: 'happy', mouth: 'grin'}, props: [...ARM_UP_R(0), ...ARM_UP_L(0), ...SPARKLES(3)]},
  ], 2),
  sleepy: [3, 0, 1, 2].map((k) => ({head: {eyes: k === 2 ? 'shut' : 'sleepy', mouth: k === 3 ? 'o' : 'none', dy: k === 2 ? 1 : 0}, props: [...CANDLE(k), ...ZZ(k)]})),
  bow: rot([
    {head: {eyes: 'happy', mouth: 'smile'}, props: BUNDLE(11)},
    {head: {eyes: 'shut', dy: 1}, props: BUNDLE(12)},
    {head: {edit: BOW_HEAD, dy: 2, dx: 1}, props: BUNDLE(13)},
    {head: {edit: BOW_HEAD, dy: 2, dx: 1}, props: [...BUNDLE(13), [10, 19, 'f']]},
  ], 2),
};

export const CHARACTERS = {
  songsang: {
    id: 'accountant_songsang', name: '개성 치부 장인 (AI 세무회계 에이전트)', tag: '개성 치부 장인',
    body: A_BODY, blink: A_BLINK,
    pal: {...BASE, D: '#1f2a4d', M: '#2f3f73', L: '#4b5f9e', H: '#e6ecff'},
    props: {
      greet: [ABACUS(0), [...ABACUS(0), [6, 18, 'f']], ABACUS(1), [...ABACUS(1), [5, 19, 'f']]],
      collect: [[...BOOK, [5, 17, 'WW']], [...BOOK, [7, 17, 'WW']], [...BOOK, [9, 17, 'WW']], [...BOOK, [10, 16, 'BWWB'], [8, 18, 'f']]],
      check: [ABACUS(0), [...ABACUS(1), ...TICK.slice(2).map(([r, c, t]) => [r - 3, c, t])], [...ABACUS(0), ...TICK.map(([r, c, t]) => [r - 3, c, t])], [...ABACUS(1), ...TICK.map(([r, c, t]) => [r - 3, c, t]), [3, 19, 'f']]],
      done: [LEDGER('R'), [...LEDGER('R'), [6, 19, 'f']], [...LEDGER('r'), [5, 18, 'f']], LEDGER('R')],
    },
    scenes: SCENES,
  },
};

const SUB = {
  greet: '인사 · 대기 중', collect: '자료 모으는 중', check: '검사 중', done: '마감 완성',
  salute: '인사 · 경례', good: '좋아요', abacus: '자료 모으는 중', think: '고민 중', idea: '찾았다', surprised: '증빙 없는 돈 발견',
  panic: '에러 · 파일 못 읽음', please: '로그인 부탁해요', brush: '세법이 바뀌었어요', excited: '마감 완성', sleepy: '야근 중', bow: '세무사님께 보냄',
};
const ACCENT = {
  greet: '#e8b46a', collect: '#f6d575', check: '#9cc59a', done: '#d9482f',
  salute: '#e8b46a', good: '#9cc59a', abacus: '#f6d575', think: '#8fa3d9', idea: '#ffe87c', surprised: '#f0a040',
  panic: '#d9482f', please: '#f2836b', brush: '#d8cbb4', excited: '#d6892a', sleepy: '#7d86a6', bow: '#c97a5a',
};
const DELAYS = {
  greet: [520, 420, 520, 200], collect: [300, 300, 300, 560], check: [380, 380, 380, 620], done: [520, 420, 520, 200],
  salute: [560, 600, 220, 320], good: [420, 300, 420, 300], abacus: [260, 260, 260, 520], think: [600, 240, 240, 700],
  idea: [520, 360, 360, 220], surprised: [300, 300, 420, 420], panic: [140, 140, 140, 140], please: [420, 420, 420, 600],
  brush: [360, 360, 360, 620], excited: [300, 400, 200, 200], sleepy: [700, 700, 700, 900], bow: [700, 500, 420, 420],
};
// CONNECT AI HQ office states -> mood, written into <key>.json as "states"
export const STATES = {idle: 'salute', working: 'abacus', thinking: 'think', found: 'idea', alert: 'surprised', error: 'panic', waiting: 'please', rules: 'brush', done: 'excited', night: 'sleepy', sent: 'bow', ok: 'good'};
// the frame shown on the still sheet, per mood
const KEY_FRAME = {salute: 1, good: 0, abacus: 2, think: 2, idea: 0, surprised: 0, panic: 0, please: 0, brush: 2, excited: 0, sleepy: 0, bow: 1};

export function frame(ch, props, {shift = 0, blink = false} = {}) {
  // the body sits one column left of centre so the props fit inside the rounded square
  const g = ch.body.map((row, i) => (blink && ch.blink[i]) || row).map((r) => (r.slice(1) + '.').split(''));
  for (const [row, col, s] of props) for (let i = 0; i < s.length; i++) if (g[row] && col - 1 + i < 20 && col - 1 + i >= 0) g[row][col - 1 + i] = s[i];
  let rows = g.map((r) => r.join(''));
  if (shift < 0) rows = [...rows.slice(-shift), ...Array(-shift).fill('.'.repeat(20))];
  return rows;
}
export function grids(ch) {
  const base = Object.entries(ch.props).map(([mood, fr]) => [mood, fr.map((p, i) => frame(ch, p, {shift: mood === 'greet' && i === 1 ? -1 : 0, blink: i === 3 && mood !== 'collect'}))]);
  const more = Object.entries(ch.scenes || {}).map(([mood, fr]) => [mood, fr.map((spec) => pose(ch, spec))]);
  return Object.fromEntries([...base, ...more]);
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
  const dots = ['collect', 'check', 'abacus', 'think'].includes(mood) ? ['', '.', '..', '...'][i % 4] : '';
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
    const hq = {id: ch.id, name: ch.name, pattern: 'changho', size: 20, pal: ch.pal, states: STATES, frames: {}};
    const letters = new Set(Object.keys(ch.pal).filter((k) => k.length === 1));
    for (const m of Object.values(STATES)) if (!g[m]) throw new Error(`state mood ${m} missing`);
    for (const [mood, list] of Object.entries(g)) {
      if (list.length !== 4) throw new Error(`${key} ${mood}: ${list.length} frames, want 4`);
      for (const x of list) if (x.length !== 20 || x.some((r) => r.length !== 20)) throw new Error(`${key} ${mood}: not 20x20`);
      for (const x of list) for (const r of x) for (const c of r) if (c !== '.' && !letters.has(c)) throw new Error(`${key} ${mood}: letter ${c} not in palette`);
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
  if (process.env.OUT_SHEET) await sheet(CHARACTERS.songsang, process.env.OUT_SHEET);
}

// one page with the 12 situation moods (OUT_SHEET=path.jpg); an animated strip of all 12 goes next to it as .gif
async function sheet(ch, out) {
  const g = grids(ch), moods = Object.keys(STATES).map((k) => [k, STATES[k]]);
  const order = ['salute', 'good', 'abacus', 'think', 'idea', 'surprised', 'panic', 'please', 'brush', 'excited', 'sleepy', 'bow'];
  const stateOf = Object.fromEntries(moods.map(([k, m]) => [m, k]));
  const W = 1920, H = 1080, S = 11, CW = 20 * S, GAP = 84, X0 = (W - (6 * CW + 5 * GAP)) / 2;
  const sans = 'Apple SD Gothic Neo, Pretendard, sans-serif', serif = 'AppleMyungjo, Nanum Myeongjo, serif';
  const cell = (mood, x, y, s, idx, id) => `<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${20 * s}" height="${20 * s}" rx="${Math.round(3.5 * s)}"/></clipPath></defs><g clip-path="url(#${id})" shape-rendering="crispEdges">${spriteInner(g[mood][idx], ch.pal, s, x, y)}</g><rect x="${x + 0.5}" y="${y + 0.5}" width="${20 * s - 1}" height="${20 * s - 1}" rx="${Math.round(3.5 * s)}" fill="none" stroke="#D6892A" stroke-opacity=".42"/>`;
  const parts = [`<rect width="${W}" height="${H}" fill="#0A0908"/>`,
    `<text x="${X0}" y="118" font-family="${serif}" font-size="52" fill="#F0B566">개성 치부 장인 · 표정 12</text>`,
    `<text x="${X0}" y="166" font-family="${sans}" font-size="20" font-weight="300" fill="#A39A8B">CONNECT AI HQ 사무실 화면용 픽셀 (20x20). 보고서, 엑셀, 세무사 폴더에는 안 들어가요</text>`,
    `<rect x="${X0}" y="196" width="64" height="2" fill="#D6892A"/>`];
  order.forEach((mood, i) => {
    const x = X0 + (i % 6) * (CW + GAP), y = 262 + Math.floor(i / 6) * 380;
    parts.push(cell(mood, x, y, S, KEY_FRAME[mood], `c${i}`));
    parts.push(`<text x="${x}" y="${y + CW + 40}" font-family="${sans}" font-size="21" font-weight="400" fill="#EEE6D8">${SUB[mood]}</text>`);
    parts.push(`<text x="${x}" y="${y + CW + 70}" font-family="Menlo, monospace" font-size="15" fill="#D6892A" letter-spacing="1">${stateOf[mood]}<tspan dx="14" fill="#6f675b">${mood}</tspan></text>`);
  });
  parts.push(`<text x="${X0}" y="${H - 52}" font-family="${sans}" font-size="15" font-weight="300" fill="#6f675b">songsang.json 의 states 로 HQ 상태와 연결돼요. 표정마다 4프레임 움직임</text>`);
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join('')}</svg>`)).jpeg({quality: 93}).toFile(out);
  console.log('sheet', out);
  // animated strip: 12 moods side by side, 4 frames
  const s = 6, cw = 20 * s, gap = 14, GW = 12 * cw + 11 * gap + 48, GH = cw + 70;
  const svgs = [0, 1, 2, 3].map((f) => `<svg xmlns="http://www.w3.org/2000/svg" width="${GW}" height="${GH}"><rect width="${GW}" height="${GH}" fill="#0A0908"/>${order.map((mood, i) => {
    const x = 24 + i * (cw + gap);
    return cell(mood, x, 16, s, f, `g${i}`) + `<text x="${x + cw / 2}" y="${cw + 46}" text-anchor="middle" font-family="${sans}" font-size="14" fill="#D6892A">${stateOf[mood]}</text>`;
  }).join('')}</svg>`);
  const gifOut = out.replace(/\.[a-z]+$/i, '') + '.gif';
  await gif(svgs, GW, GH, [380, 380, 380, 380], gifOut);
  console.log('preview', gifOut);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
