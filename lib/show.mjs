// How paths are printed. By default a path is shown relative to where you are, or with your home folder as "~",
// so a screen recording or a pasted log never shows the computer's user name. --full-paths prints them whole.
import os from 'node:os';
import path from 'node:path';

let FULL = !!process.env.CONNECT_AI_ACCOUNTANT_FULL_PATHS;
export const setFullPaths = (on) => { FULL = !!on; };

export function shown(p, {cwd = process.cwd(), home = os.homedir(), full = FULL} = {}) {
  if (!p) return '';
  const abs = path.resolve(String(p));
  if (full) return abs;
  const r = path.relative(cwd, abs);
  if (r === '') return '.';
  if (!r.startsWith('..') && !path.isAbsolute(r)) return r.split(path.sep).join('/');
  if (home && (abs === home || abs.startsWith(home + path.sep))) return '~' + abs.slice(home.length).split(path.sep).join('/');
  return abs;
}

// any absolute path inside a longer text (error messages, tool output)
export function maskPaths(text, {home = os.homedir()} = {}) {
  let t = String(text ?? '');
  if (home) t = t.split(home).join('~');
  return t.replace(/\/(Users|home)\/[^/\s"']+/g, '~');
}
