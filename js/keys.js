// 重要管理項目の判定。記録から、基準・誤差・変化を計算する。DOM に触れない（Node でテストする）。
// 判定の決まりはこのアプリの設計で、けがの予測ではない。基準＝基準日から最初の3回の平均。
import { isNum, mean, mdc, e1rm, daysBetween } from './calc.js';
import { romGen, romDerived } from './vars.js';

// floor＝最低でもこれだけ変わらないと「変化」としない幅。er・mb は研究の MDC95、ほかはこのアプリの目安
export const KEY_ITEMS = [
  { id: 'hip', g: 'flex', label: '踏み込み脚の股関節 内旋', unit: '°', rom: ['hipIR', 'L'], floor: 5, guide: 'hipIR' },
  { id: 'trm', g: 'flex', label: '肩の総可動域（投球側 − 反対側）', unit: '°', goal: -5, guide: 'shER' },
  { id: 'thorT', g: 'flex', label: '胸椎の回旋 投球側へ', unit: '°', rom: ['thor', 'T'], floor: 5, guide: 'thor' },
  { id: 'thorN', g: 'flex', label: '胸椎の回旋 反対側へ', unit: '°', rom: ['thor', 'N'], floor: 5, guide: 'thor' },
  { id: 'chest', g: 'flex', label: '胸郭の広がり', unit: 'cm', rom: ['chest', 'T'], floor: 1, guide: 'chest' },
  { id: 'scap', g: 'flex', label: '肩甲骨の上方回旋 90°（投球側）', unit: '°', rom: ['scap90', 'T'], floor: 5, guide: 'scap90' },
  { id: 'lift', g: 'str', label: 'スクワット 推定1RM', unit: 'kg' },
  { id: 'jump', g: 'str', label: '立ち幅跳び', unit: 'cm', perf: ['bj', 'cm'], floor: 10, guide: 'bj' },
  { id: 'mb', g: 'str', label: '回旋投げ（投球方向）', unit: 'm', perf: ['mb', 'T'], floor: 1.2, guide: 'mb' },
  { id: 'er', g: 'str', label: '肩の外旋筋力（投球側）', unit: 'kg', perf: ['er', 'T'], floor: 2.6, guide: 'er' },
];
export const OLD_DAYS = 56, LIFT_RATE = 0.05, LIFT_DAYS = 28, LIFT_REPS = 5, MB_KG = 5;

// 同じ日の記録は最後の1件だけ使う
const perDay = a => [...new Map([...a].sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0)).map(x => [x.d, x])).values()];
const EPS = 1e-9;

// 日付順の [{d, v}] から状態を出す。1回だけの変化は「もう一度測る」にとどめ、2回続いたら確定する
// 下がったと確定したあとは、誤差の範囲に2回続けて戻るまで回復としない（1回目は watchBack）
// ばらつき（誤差の幅）は、変化していないときの値だけで出す。下がった値を入れると幅が広がり、低下が隠れる
export function judge(list, floor) {
  const n = list.length; if (!n) return { st: 'none', n };
  const last = list[n - 1]; if (n < 3) return { st: 'rec', n, last };
  const base = mean(list.slice(0, 3).map(x => x.v)), still = list.slice(0, 3).map(x => x.v), width = () => Math.max(floor, mdc(still.slice(-10))?.mdc95 ?? 0);
  if (n === 3) return { n, last, base, err: width(), st: 'set' };
  let prev = 0, off = 0, low = false, err = width(), top = -Infinity;
  list.slice(3).forEach((x, i, a) => {
    err = width(); prev = off; off = x.v - base < -err - EPS ? -1 : x.v - base > err + EPS ? 1 : 0;
    if (off < 0 && prev < 0) low = true; else if (off >= 0 && prev >= 0) low = false;
    if (!off && !low) still.push(x.v); if (i && i < a.length - 1) top = Math.max(top, Math.min(a[i - 1].v, x.v)); // top＝2回続けて出せた最高
  });
  const st = low ? (off < 0 ? 'down' : 'watchBack') : !off ? 'keep' : off === prev ? (off < 0 ? 'down' : 'up') : off < 0 ? 'watchDown' : 'watchUp', out = { n, last, base, err };
  // 伸びたあとに落ちてきたら、「伸びた」と言わず、最高からの低下を知らせる
  if ((st === 'up' || st === 'keep') && top > base + err && last.v < top - err - EPS && list[n - 2].v < top - err - EPS) return { ...out, st: 'keep', top };
  return { ...out, st };
}
// 筋トレの推定1RM：重い日と軽い日があるので、28日間の最高どうしを比べる。後ろの28日は最後に測った日から数える
// （今日から数えると、測らずに日がたっただけで「下がった」が消える）
export function judgeLift(list) {
  const n = list.length; if (!n) return { st: 'none', n };
  const last = list[n - 1], first = list[0].d, inBase = list.filter(x => daysBetween(first, x.d) < LIFT_DAYS), now = list.filter(x => daysBetween(x.d, last.d) < LIFT_DAYS && daysBetween(first, x.d) >= LIFT_DAYS);
  const base = Math.max(...inBase.map(x => x.v)), err = base * LIFT_RATE;
  if (!now.length) return { st: 'rec', n, last, base, err };
  const best = now.reduce((a, b) => (b.v > a.v ? b : a)), df = best.v - base, out = { n, last: best, seen: last.d, base, err }, top = Math.max(...list.map(x => x.v));
  // 下がったと決めるのは、基準のあとの28日がまるごとあり、その28日の中に、2週間以上にわたる3日以上の記録があるときだけ。軽い日だけでは決めない
  const full = daysBetween(first, last.d) >= LIFT_DAYS * 2 - 1 && new Set(now.map(x => x.d)).size >= 3 && daysBetween(now[0].d, last.d) >= 14;
  if (df < -err - EPS) return { ...out, st: full ? 'down' : 'watchDown' };
  if (top > base + err && best.v < top * (1 - LIFT_RATE) - EPS) return { ...out, st: 'keep', top };
  return { ...out, st: df > err + EPS ? 'up' : 'keep' };
}

// data={rom, perf, entries, menus} opt={today, base=基準日, lift=種目の id}
export function keyStatus(data, opt) {
  const from = x => (!opt.base || x.d >= opt.base) && x.d <= opt.today, lifts = data.menus.filter(m => m.type === 'wr');
  const lift = lifts.find(m => m.id === opt.lift) || lifts.find(m => m.name === 'スクワット') || lifts.find(m => m.name.includes('スクワット')) || null;
  // 写真の値と器具の値は混ぜない（a＝器具、b＝写真）。最後に測ったほうの系列を使う（同じ日なら、あとに記録したほう）
  const two = (make, f) => { const A = [false, true].map(photo => ({ photo, list: perDay(make(photo).filter(from)) })); const [a, b] = A.map(s => s.list[s.list.length - 1]); return b && (!a || b.d > a.d || (b.d === a.d && (b.t || 0) > (a.t || 0))) ? { ...A[1], r: f(A[1].list), other: f(A[0].list) } : { ...A[0], r: f(A[0].list), other: f(A[1].list) }; };
  const passive = data.rom.filter(r => r.method !== 'self' && r.stretch !== 'post'); // ストレッチの直後は一時的に広がるので、低下が隠れる
  const items = KEY_ITEMS.map(it => {
    let r, photo = false, other = null, label = it.label, note = '';
    if (it.rom) { const [k, s] = it.rom, S2 = two(ph => passive.filter(x => isNum(x.v?.[k]?.[s]) && (x.src?.[k]?.[s] === 'photo') === ph && romGen(x, k, s) === 2).map(x => ({ d: x.date, t: x.ts, v: x.v[k][s] })), L => judge(L, it.floor)); ({ photo, r, other } = S2); }
    else if (it.id === 'trm') {
      const bad = x => x && x.v < it.goal, f = L => { const n = L.length; return !n ? { st: 'none', n } : { n, last: L[n - 1], goal: it.goal, st: !bad(L[n - 1]) ? 'goal' : bad(L[n - 2]) ? 'down' : 'watchDown' }; };
      ({ photo, r, other } = two(ph => passive.filter(x => (x.src?.shER?.T === 'photo') === ph).map(x => ({ d: x.date, t: x.ts, v: romDerived(x.v, x.src).trmDiff })).filter(x => isNum(x.v)), f));
    } else if (it.id === 'lift') {
      label = lift ? `${lift.name} 推定1RM` : it.label;
      const L = data.entries.filter(e => lift && e.menuId === lift.id).map(e => ({ d: e.date, v: Math.max(-1, ...(e.data?.sets || []).filter(s => s.done !== false && isNum(s.w) && isNum(s.r) && s.r > 0 && s.r <= LIFT_REPS).map(s => e1rm(s.w, s.r)).filter(isNum)) })).filter(x => x.v > 0 && from(x)).sort((a, b) => (a.d < b.d ? -1 : 1));
      r = judgeLift(L); note = `${LIFT_REPS}回以下のセット`; // 回数が多いセットは、推定1RM が大きく出る
    } else {
      const [kind, f] = it.perf; let P = data.perf.filter(p => p.kind === kind && isNum(p[f])).map(p => ({ d: p.date, v: p[f], kg: p.kg })).filter(from).sort((a, b) => (a.d < b.d ? -1 : 1));
      if (kind === 'mb') { const all = P.length; P = P.filter(p => p.kg === MB_KG); note = all > P.length ? `${MB_KG}kg の球だけで判定` : all ? `${MB_KG}kg の球` : ''; } // 誤差の値は5kgの球の研究のもの。ほかの重さには使えない
      r = judge(perDay(P), it.floor);
    }
    const old = !!r.last && daysBetween(r.seen || r.last.d, opt.today) > OLD_DAYS;
    const LOW = ['down', 'watchDown', 'watchBack'];
    // 下がったまま・低めのまま測り直していない（古くなった／写真と器具を替えた）項目。回復を確かめるまで「両立」と言わない
    const left = (old && LOW.includes(r.st)) || LOW.includes(other?.st);
    if (r.top) note = [note, `最高 ${+r.top.toFixed(1)} から低下`].filter(Boolean).join('・');
    return { ...it, label, note, photo, ...r, old, left };
  });
  // 判定に使えるのは、基準ができたあとに測った、古くない値だけ
  const all = g => items.filter(i => i.g === g), use = g => all(g).filter(i => !i.old && ['keep', 'up', 'down', 'watchUp', 'watchDown', 'watchBack', 'goal'].includes(i.st)), F = use('flex'), P = use('str'), has = (a, s) => a.some(i => i.st === s);
  const left = items.filter(i => i.left), wait = i => i.st === 'watchDown' || i.st === 'watchBack', low = [...F, ...P].filter(wait), open = g => all(g).some(i => i.left || (!i.old && wait(i)));
  const flex = has(F, 'down') ? 'down' : open('flex') ? null : F.length >= 3 ? 'keep' : null, str = has(P, 'down') ? 'down' : open('str') ? null : has(P, 'up') ? 'up' : P.length ? 'flat' : null;
  const verdict = flex && str ? `${flex}-${str}` : flex === 'down' ? 'down' : str === 'down' ? 'str-down' : left.length ? 'left' : low.length ? 'low' : null;
  return { items, lift, lifts, flex, str, nFlex: F.length, nStr: P.length, left, watch: [...F, ...P].filter(i => wait(i) || i.st === 'watchUp'), verdict };
}
export const VERDICT = {
  'keep-up': ['両立できている', '可動域を保ったまま、筋力が伸びています。今の練習を続けます。'],
  'keep-flat': ['筋力の練習を見直す', '可動域は保てています。筋力は、基準と比べて誤差を超えて伸びていません。重さ・回数・休みを見直します。'],
  'down-up': ['可動域を先に戻す', '筋力は伸びましたが、可動域に、下がった項目か左右差の大きい項目があります。重量を増やす前に、可動域を戻します。'],
  'down-flat': ['疲労と練習量を見直す', '可動域に下がった項目か左右差の大きい項目があり、筋力も伸びていません。先に休養・睡眠・練習量を見直します。'],
  'keep-down': ['下がった筋力を戻す', '可動域は保てていますが、筋力・パワーに誤差を超えて下がった項目があります。疲労と練習量を見直し、下がった項目を先に戻します。'],
  'down-down': ['休養を優先する', '可動域と筋力の両方に、下がった項目（可動域は左右差を含む）があります。先に休養・睡眠・練習量を見直します。'],
  down: ['可動域を先に戻す', '可動域に、下がった項目か左右差の大きい項目があります。筋力はまだ判定できません。'],
  'str-down': ['下がった筋力を戻す', '筋力・パワーに誤差を超えて下がった項目があります。可動域はまだ判定できません。'],
  left: ['前に低かった項目を測り直す', '下がった・低め・左右差が大きいと出た項目を、同じ測り方でまだ測り直していません。測り直すまで、両立とは判定しません。'],
  low: ['もう一度測る', '低めに出た項目か、戻りかけの項目があります。1回では決めないので、別の日に測り直してください。スクワットは、2週間以上・3日以上の記録がそろうと決まります。'],
};
