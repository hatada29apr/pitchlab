// お試しデータ（約20週）。すべての記録に demo:true を付け、一括で消せるようにする。
import { S, putMany, delWhere } from './db.js';
import { rng, addDays, e1rm, ymd } from './calc.js';

export const hasDemo = () => ['entries', 'days', 'body', 'rom', 'perf'].some(s => S[s].some(r => r.demo));
export async function removeDemo() {
  let n = 0; for (const s of ['entries', 'days', 'body', 'rom', 'perf']) n += await delWhere(s, r => r.demo); return n;
}

export async function addDemo(days = 140) {
  const R = rng(20261223), N = () => { let u = R() || 1e-9, v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const id = name => S.menus.find(m => m.name === name)?.id;
  const end = addDays(ymd(new Date()), -1), start = addDays(end, -(days - 1));
  const out = { entries: [], days: [], body: [], rom: [], perf: [] };
  let k = 0; const E = (date, name, data, extra = {}) => { const m = id(name); if (m) out.entries.push({ id: `demo-e${++k}`, date, menuId: m, data, note: '', ts: k, demo: true, ...extra }); };
  let sq = 100, bp = 72, dl = 125, fat = 14.5, wt = 76.2, fatigueCarry = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(start, i), dow = i % 7, rest = dow === 6, prog = i / days;
    if (rest) { out.days.push({ date: d, rest: true, sleepH: +(7.8 + 0.5 * N()).toFixed(1), sleepQ: Math.max(1, Math.min(5, Math.round(4 + N() * 0.7))), demo: true }); fatigueCarry *= 0.4; continue; }
    const heavy = dow === 1 || dow === 4, mid = 75 + 30 * R() + (heavy ? 20 : 0), rpe = Math.max(3, Math.min(9, Math.round(5 + (heavy ? 1.5 : 0) + N() * 0.9)));
    const sleepH = +(7.1 + 0.6 * N() - (heavy ? 0.2 : 0)).toFixed(1);
    out.days.push({ date: d, min: Math.round(mid), rpe, sleepH, sleepQ: Math.max(1, Math.min(5, Math.round(3.4 + N() * 0.8))), demo: true });
    let pitches = 0;
    if (dow === 0 || dow === 3) { sq += 0.35 + 0.3 * R(); E(d, 'スクワット', { sets: [0, 1, 2].map(() => ({ w: Math.round(sq / 2.5) * 2.5, r: 5, done: true })) }); E(d, 'ベンチプレス', { sets: [0, 1, 2].map(() => ({ w: Math.round((bp += 0.12) / 2.5) * 2.5, r: 5, done: true })) }); }
    if (dow === 2) { dl += 0.5; E(d, 'デッドリフト', { sets: [{ w: Math.round(dl / 2.5) * 2.5, r: 3, done: true }, { w: Math.round(dl / 2.5) * 2.5, r: 3, done: true }] }); E(d, 'ヒップスラスト', { sets: [0, 1, 2].map(() => ({ w: Math.round((sq * 1.1) / 2.5) * 2.5, r: 8, done: true })) }); }
    if (dow !== 5) E(d, 'プランク', { sets: [{ sec: 60 }, { sec: 45 }] });
    const catchN = Math.round(45 + 20 * R()); pitches += catchN; E(d, 'キャッチボール', { count: catchN });
    if (dow === 1 || dow === 4) { const n = Math.round(28 + 14 * R()); pitches += n; E(d, 'ブルペン', { count: n, effort: 90 }); }
    if (dow === 0 || dow === 2 || dow === 4) { E(d, 'プライオ リバースウォール', { sets: [{ g: 1000, count: 10 }, { g: 450, count: 10 }] }); E(d, 'プライオ ピボットピックオフ', { sets: [{ g: 450, count: 10 }, { g: 225, count: 10 }] }); }
    if (dow === 3 || dow === 5) E(d, 'ジョグ', { km: +(3 + 3 * R()).toFixed(1), min: Math.round(20 + 15 * R()) });
    E(d, 'スリーパーストレッチ', { sets: [{ sec: 30 }, { sec: 30 }] });
    // 体の反応（負荷・球数・睡眠に反応し、翌日に一部持ち越す）
    const load = mid * rpe, f0 = 1.2 + 0.0035 * (load - 500) + 0.022 * (pitches - 60) - 0.5 * (sleepH - 7.1) + fatigueCarry;
    fatigueCarry = 0.35 * Math.max(0, f0 - 2);
    const c = v => Math.max(0, Math.min(10, Math.round(v)));
    out.body.push({ id: `${d}|post`, date: d, timing: 'post', demo: true, parts: {
      whole: { f: c(f0 + 0.5 + N() * 0.7), t: c(f0 + N() * 0.7), p: 0 }, shoulder: { f: c(f0 + 0.3 * (pitches > 80) + N() * 0.8), t: c(f0 - 0.3 + N() * 0.8), p: c(N() * 0.6) },
      elbow: { f: c(f0 + 0.6 * (pitches > 80) + N() * 0.8), t: c(f0 - 0.2 + N() * 0.8), p: c(0.4 * (pitches > 90) + N() * 0.5) }, arm: { f: c(f0 - 0.2 + N() * 0.8), t: c(f0 - 0.6 + N() * 0.8), p: 0 },
      back: { f: c(f0 - 0.5 + (dow === 2) + N() * 0.8), t: c(f0 - 0.8 + N() * 0.8), p: 0 }, legs: { f: c(f0 - 0.2 + 1.2 * (dow === 0 || dow === 3) + N() * 0.8), t: c(f0 - 0.5 + N() * 0.8), p: 0 } } });
    if (dow === 0) {
      wt += 0.09 + 0.1 * N(); fat = Math.max(10, fat - 0.05 + 0.15 * N());
      out.body.push({ id: `${d}|am`, date: d, timing: 'am', demo: true, weight: +wt.toFixed(1), fat: +fat.toFixed(1), parts: { whole: { f: c(f0 - 1 + N() * 0.6), t: c(f0 - 1.2 + N() * 0.6), p: 0 }, elbow: { f: c(f0 - 0.8 + N() * 0.6), t: c(f0 - 1 + N() * 0.6), p: 0 }, shoulder: { f: c(f0 - 0.8 + N() * 0.6), t: c(f0 - 1 + N() * 0.6), p: 0 } } });
      const erT = Math.round(114 + 4 * prog + 2 * N()), erN = Math.round(106 + 1.5 * N()), irT = Math.round(54 - 1.2 * Math.max(0, f0 - 2) + 2 * N()), irN = Math.round(63 + 1.5 * N());
      out.rom.push({ id: `demo-r${i}`, date: d, method: 'passive', pv: 2, hrs: 40, stretch: 'pre', pain: 0, demo: true, ts: i, v: { shER: { T: erT, N: erN }, shIR: { T: irT, N: irN }, hAdd: { T: Math.round(38 + 2 * N()), N: Math.round(44 + 2 * N()) }, hipIR: { L: Math.round(36 + 2 * N()), P: Math.round(39 + 2 * N()) }, hipER: { L: Math.round(44 + 2 * N()), P: Math.round(46 + 2 * N()) }, ankle: { L: Math.round(40 + 1.5 * N()), P: Math.round(41 + 1.5 * N()) } } });
    }
    if (dow === 4) {
      const sqe = e1rm(Math.round(sq / 2.5) * 2.5, 5), avg = 128.2 + 0.045 * i + 0.05 * (sqe - 116) - 0.35 * Math.max(0, f0 - 2) + 0.55 * N();
      out.perf.push({ id: `demo-p${i}`, date: d, kind: 'velo', mode: 'mound', avg: +avg.toFixed(1), max: +(avg + 2.6 + 0.9 * R()).toFixed(1), count: 15, note: 'ブルペン', demo: true, ts: i });
    }
    if (dow === 2 && i % 14 === 2) out.perf.push({ id: `demo-p${i}c`, date: d, kind: 'velo', mode: 'pulldown', avg: +(133 + 0.05 * i + 0.8 * N()).toFixed(1), max: +(136 + 0.05 * i + N()).toFixed(1), count: 8, demo: true, ts: i });
    if (dow === 0 && i % 14 === 0) out.perf.push({ id: `demo-p${i}j`, date: d, kind: 'cmj', cm: +(52 + 0.02 * i + 1.2 * N()).toFixed(1), demo: true, ts: i });
    // 重要管理項目の見本（乱数の並びを変えないよう、sin で作る）
    const w = (n, a) => a * Math.sin(i * 1.7 + n);
    if (dow === 0 && i % 14 === 0) {
      Object.assign(out.rom[out.rom.length - 1].v, { thor: { T: Math.round(46 + w(1, 1.5)), N: Math.round(44 + w(2, 1.5)) }, chest: { T: +(5.8 + w(3, 0.2)).toFixed(1) }, scap90: { T: Math.round(24 + w(4, 1.5)), N: Math.round(25 + w(5, 1.5)) } });
      const p1 = v => +v.toFixed(1), er = 11 + 0.004 * i, mb = 7.2 + 0.006 * i, bj = Math.round(228 + 0.08 * i + w(6, 2));
      out.perf.push({ id: `demo-p${i}e`, date: d, kind: 'er', T1: p1(er - 0.3), T2: p1(er + 0.2), T3: p1(er + 0.1), N1: p1(er - 0.8), N2: p1(er - 0.5), N3: p1(er - 0.6), T: p1(er), N: p1(er - 0.6), demo: true, ts: i },
        { id: `demo-p${i}m`, date: d, kind: 'mb', kg: 5, T1: p1(mb - 0.1), T2: p1(mb + 0.1), N1: p1(mb - 0.5), N2: p1(mb - 0.3), T: p1(mb), N: p1(mb - 0.4), demo: true, ts: i },
        { id: `demo-p${i}b`, date: d, kind: 'bj', a1: bj - 4, a2: bj, cm: bj, demo: true, ts: i });
    }
    if (i % 28 === 5) out.perf.push({ id: `demo-p${i}g`, date: d, kind: 'grip', T: +(56 + 0.01 * i + N()).toFixed(1), N: +(52 + N()).toFixed(1), demo: true, ts: i });
  }
  // 自分の記録がある日（days は日付が主キー、body は「日付|朝/練習後」）は上書きしない
  const ownDays = new Set(S.days.map(d => d.date)), ownBody = new Set(S.body.map(b => b.id));
  out.days = out.days.filter(d => !ownDays.has(d.date)); out.body = out.body.filter(b => !ownBody.has(b.id));
  for (const s of Object.keys(out)) if (out[s].length) await putMany(s, out[s]);
  return Object.values(out).reduce((a, b) => a + b.length, 0);
}
