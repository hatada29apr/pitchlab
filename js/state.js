// 変数辞書のキャッシュ。データが変わったときだけ作り直す。
import { S, dataVersion, profile } from './db.js';
import { buildVars } from './vars.js';
import { ymd } from './calc.js';

let cache = null, cacheKey = '';
export function getVars() {
  const p = profile(), t = ymd(new Date()), key = `${dataVersion()}|${p.heightCm}|${t}`;
  if (cache && cacheKey === key) return cache;
  cache = buildVars(S, { heightCm: p.heightCm, today: t }); cacheKey = key;
  return cache;
}
// 範囲（直近の日数）で日付を切る
export function datesIn(dates, range) {
  if (range === 'all' || !dates.length) return dates;
  const n = { '12w': 84, '26w': 182, '52w': 364, '2y': 728 }[range] || 364;
  return dates.slice(Math.max(0, dates.length - n));
}
