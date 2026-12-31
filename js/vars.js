// 変数辞書：記録 → 「負荷 L・反応 R・成果 O」の日ごとの変数。DOM に触れない（Node でテストする）。
// 負荷系は「その日に何か記録がある、または休養日」なら 0 を基準にし、記録の無い日は null（未入力）にする。
import { isNum, e1rm, ffm, ffmi, srpe, ewma, acwrEwma, mean, dateRange, aggregate, sum } from './calc.js';
import { PARTS, ITEMS, TIMINGS, PART_LABEL, ITEM_LABEL, TIMING_LABEL, ROM_ITEMS, SIDE_LABEL, SIDE_KEYS, VELO_MODES, VELO_LABEL } from './seed.js';

// ---------------------------------------------------------------- 1件の記録の集計
export function entryStats(e, menu, bodyWeight = null) {
  const t = menu?.type, d = e.data || {}, out = { type: t };
  if (t === 'wr') {
    const sets = (d.sets || []).filter(s => s.done !== false && isNum(s.w) && isNum(s.r) && s.r > 0);
    out.sets = sets.length; out.vol = sum(sets.map(s => s.w * s.r));
    const es = sets.map(s => e1rm(s.w, s.r)).filter(isNum);
    out.e1rm = es.length ? Math.max(...es) : null;
    const ones = sets.filter(s => s.r === 1).map(s => s.w);
    out.actual1rm = e.max1rm && ones.length ? Math.max(...ones) : null;
    out.ratio = isNum(out.e1rm) && isNum(bodyWeight) && bodyWeight > 0 ? out.e1rm / bodyWeight : null;
    out.text = sets.length ? summarizeSets(sets) : '—';
  } else if (t === 'reps') {
    const r = (d.sets || []).map(s => s.r).filter(isNum); out.reps = sum(r); out.sets = r.length;
    out.text = r.length ? `${r.join('・')} 回` : '—';
  } else if (t === 'time') {
    const s = (d.sets || []).map(x => x.sec).filter(isNum); out.sec = sum(s); out.sets = s.length;
    out.text = s.length ? s.map(fmtSec).join('・') : '—';
  } else if (t === 'dist') {
    out.km = isNum(d.km) ? d.km : null; out.min = isNum(d.min) ? d.min : null;
    out.text = [isNum(d.km) ? `${d.km} km` : null, isNum(d.min) ? `${d.min} 分` : null].filter(Boolean).join(' ・ ') || '—';
  } else if (t === 'pitch') {
    out.count = isNum(d.count) ? d.count : null;
    out.text = isNum(d.count) ? `${d.count} 球${isNum(d.effort) ? ` ・ 強度 ${d.effort}%` : ''}` : '—';
  } else if (t === 'plyo') {
    const s = (d.sets || []).filter(x => isNum(x.g) && isNum(x.count));
    out.count = sum(s.map(x => x.count)); out.load = sum(s.map(x => x.g * x.count)) / 1000;
    out.text = s.length ? s.map(x => `${x.g}g×${x.count}`).join('・') : '—';
  }
  return out;
}
export const fmtSec = s => (s >= 60 ? `${Math.floor(s / 60)}分${s % 60 ? `${s % 60}秒` : ''}` : `${s}秒`);
function summarizeSets(sets) {
  const same = sets.every(s => s.w === sets[0].w && s.r === sets[0].r);
  return same ? `${sets[0].w}kg × ${sets[0].r} × ${sets.length}` : sets.map(s => `${s.w}×${s.r}`).join('・');
}

// ---------------------------------------------------------------- ROM の派生値
// v1.11 で測る姿勢・器具の説明を変えた項目。それより前の記録（pv が無い）は別の測り方として扱う。re=前の記録を開いて測り直した値
const ROM_CHANGED = ['flex', 'elbExt', 'hipIR', 'hipER', 'ankle'];
export const romGen = (r, key, side) => (ROM_CHANGED.includes(key) && !(r.pv >= 2) && !r.re?.[key]?.[side] ? 1 : 2);
// 写真で測った値とそれ以外は引き算・足し算しない（src を渡す）
export function romDerived(v = {}, src = {}) {
  const g = (k, s) => (isNum(v[k]?.[s]) ? v[k][s] : null), ph = (k, s) => src?.[k]?.[s] === 'photo', K = [['shER', 'T'], ['shER', 'N'], ['shIR', 'T'], ['shIR', 'N']];
  const same = (...ix) => new Set(ix.map(i => ph(...K[i]))).size === 1, has = K.filter(k => g(...k) !== null), mixed = new Set(has.map(k => ph(...k))).size > 1;
  const erT = g('shER', 'T'), erN = g('shER', 'N'), irT = g('shIR', 'T'), irN = g('shIR', 'N');
  const trmT = isNum(erT) && isNum(irT) && same(0, 2) ? erT + irT : null, trmN = isNum(erN) && isNum(irN) && same(1, 3) ? erN + irN : null;
  return {
    trmT, trmN,
    trmDiff: isNum(trmT) && isNum(trmN) && same(0, 1) ? trmT - trmN : null,
    gird: isNum(irT) && isNum(irN) && same(2, 3) ? irN - irT : null,
    erg: isNum(erT) && isNum(erN) && same(0, 1) ? erT - erN : null,
    mixed,
  };
}

// ---------------------------------------------------------------- 変数の構築
// data: { cats, menus, entries, days, body, rom, perf, metrics }  opt: { heightCm, today }
export function buildVars(data, opt = {}) {
  const { cats = [], menus = [], entries = [], days = [], body = [], rom = [], perf = [], metrics = [] } = data;
  const menuBy = new Map(menus.map(m => [m.id, m])), catBy = new Map(cats.map(c => [c.id, c]));
  const allDates = [...entries, ...days, ...body, ...rom, ...perf].map(r => r.date).filter(Boolean).sort();
  const today = opt.today || allDates[allDates.length - 1];
  if (!allDates.length) return { dates: [], vars: [], byKey: new Map() };
  const dates = dateRange(allDates[0], today > allDates[allDates.length - 1] ? today : allDates[allDates.length - 1]);
  const dayBy = new Map(days.map(d => [d.date, d]));
  const recorded = new Set(allDates);
  const vars = [], byKey = new Map();
  const V = (key, label, factor, unit, agg, group, map, extra = {}) => {
    if (![...map.values()].some(x => isNum(x) && (factor !== 'L' || x !== 0))) return; // データの無い変数は出さない（負荷は 0 だけでも出さない）
    const v = { key, label, factor, unit, agg, group, map, ...extra }; vars.push(v); byKey.set(key, v);
  };
  const loadMap = () => { const m = new Map(); for (const d of recorded) m.set(d, 0); return m; };
  const addTo = (m, d, x) => m.set(d, (m.get(d) || 0) + x);

  // 体重（その日以前の直近）— 1RM 比に使う
  const bw = new Map(); { let last = null; const bByDate = new Map(); for (const b of body) if (isNum(b.weight)) { const cur = bByDate.get(b.date); if (!cur || b.timing === 'am') bByDate.set(b.date, b.weight); }
    for (const d of dates) { if (bByDate.has(d)) last = bByDate.get(d); bw.set(d, last); } }

  // ---- 負荷
  const sr = new Map(), mins = new Map();
  for (const d of dates) {
    const r = dayBy.get(d);
    if (r?.rest) { sr.set(d, 0); mins.set(d, 0); continue; }
    if (r && isNum(r.min)) mins.set(d, r.min);
    if (r && isNum(r.min) && isNum(r.rpe)) sr.set(d, srpe(r.min, r.rpe));
  }
  const pit = loadMap(), plyC = loadMap(), plyL = loadMap(), vol = loadMap(), km = loadMap();
  const catCount = new Map(cats.map(c => [c.id, loadMap()]));
  const e1 = new Map(), e1b = new Map(), a1 = new Map();
  for (const e of entries) {
    const m = menuBy.get(e.menuId); if (!m) continue;
    const st = entryStats(e, m, bw.get(e.date));
    if (catCount.has(m.catId)) addTo(catCount.get(m.catId), e.date, 1);
    if (m.type === 'pitch' && isNum(st.count)) addTo(pit, e.date, st.count);
    if (m.type === 'plyo') { addTo(plyC, e.date, st.count); addTo(plyL, e.date, st.load); }
    if (m.type === 'wr') {
      addTo(vol, e.date, st.vol);
      if (isNum(st.e1rm)) {
        if (!e1.has(m.id)) { e1.set(m.id, new Map()); e1b.set(m.id, new Map()); }
        const cur = e1.get(m.id).get(e.date); if (!isNum(cur) || st.e1rm > cur) e1.get(m.id).set(e.date, st.e1rm);
        if (isNum(st.ratio)) { const c2 = e1b.get(m.id).get(e.date); if (!isNum(c2) || st.ratio > c2) e1b.get(m.id).set(e.date, st.ratio); }
      }
      if (isNum(st.actual1rm)) { if (!a1.has(m.id)) a1.set(m.id, new Map()); a1.get(m.id).set(e.date, st.actual1rm); }
    }
    if (m.type === 'dist' && isNum(st.km)) addTo(km, e.date, st.km);
  }
  V('L:srpe', 'sRPE（セッション負荷）', 'L', 'AU', 'sum', '負荷', sr);
  V('L:min', '練習時間', 'L', '分', 'sum', '負荷', mins);
  V('L:pitch', '球数', 'L', '球', 'sum', '投球', pit);
  V('L:plyoC', 'プライオ 球数', 'L', '球', 'sum', '投球', plyC);
  V('L:plyoL', 'プライオ 負荷量（kg×球）', 'L', 'kg×球', 'sum', '投球', plyL);
  V('L:vol', '筋トレ量', 'L', 'kg', 'sum', '筋トレ', vol);
  V('L:km', '有酸素 距離', 'L', 'km', 'sum', '有酸素', km);
  for (const c of cats) V(`L:cat:${c.id}`, `実施数：${c.name}`, 'L', '件', 'sum', '大分類', catCount.get(c.id));
  // 平滑化（連続した日の並びで計算）
  const smooth = (src, key, label, unit) => {
    const ser = dates.map(d => (src.has(d) ? src.get(d) : null));
    const e7 = ewma(ser, 7), e28 = ewma(ser, 28), ac = acwrEwma(ser);
    V(`${key}:e7`, `${label} 急性負荷（7日平均）`, 'L', unit, 'mean', '急性・慢性負荷', new Map(dates.map((d, i) => [d, e7[i].warm ? e7[i].v : null])));
    V(`${key}:e28`, `${label} 慢性負荷（28日平均）`, 'L', unit, 'mean', '急性・慢性負荷', new Map(dates.map((d, i) => [d, e28[i].warm ? e28[i].v : null])));
    V(`${key}:acwr`, `${label} ACWR（急性:慢性負荷比）`, 'L', '比', 'mean', '急性・慢性負荷', new Map(dates.map((d, i) => [d, ac[i]])));
  };
  smooth(sr, 'L:srpe', 'sRPE', 'AU'); smooth(pit, 'L:pitch', '球数', '球');

  // ---- 反応
  for (const [tm] of TIMINGS) for (const [p] of PARTS) for (const [it] of ITEMS) {
    const m = new Map();
    for (const b of body) if (b.timing === tm && isNum(b.parts?.[p]?.[it])) m.set(b.date, b.parts[p][it]);
    V(`R:b:${tm}:${p}:${it}`, `${PART_LABEL[p]} ${ITEM_LABEL[it]}（${TIMING_LABEL[tm]}）`, 'R', '0-10', 'mean', `体の状態（${TIMING_LABEL[tm]}）`, m);
  }
  const sh = new Map(), sq = new Map();
  for (const d of days) { if (isNum(d.sleepH)) sh.set(d.date, d.sleepH); if (isNum(d.sleepQ)) sq.set(d.date, d.sleepQ); }
  V('R:sleepH', '睡眠時間', 'R', '時間', 'mean', '睡眠', sh);
  V('R:sleepQ', '睡眠の質', 'R', '1-5', 'mean', '睡眠', sq);
  const wt = new Map(), fp = new Map(), fm = new Map(), fi = new Map();
  const pick = new Map(); for (const b of body) { if (!isNum(b.weight) && !isNum(b.fat)) continue; const c = pick.get(b.date); if (!c || b.timing === 'am') pick.set(b.date, b); }
  for (const [d, b] of pick) {
    if (isNum(b.weight)) wt.set(d, b.weight); if (isNum(b.fat)) fp.set(d, b.fat);
    const f = ffm(b.weight, b.fat); if (isNum(f)) { fm.set(d, f); const i = ffmi(f, opt.heightCm); if (isNum(i)) fi.set(d, i); }
  }
  V('R:weight', '体重', 'R', 'kg', 'mean', '体組成', wt);
  V('R:fat', '体脂肪率', 'R', '%', 'mean', '体組成', fp);
  V('R:ffm', '除脂肪量', 'R', 'kg', 'mean', '体組成', fm);
  V('R:ffmi', 'FFMI', 'R', 'kg/m²', 'mean', '体組成', fi);
  // pp・sp=写真で測った値、po=v1.10 までの測り方（姿勢を変えた項目だけ）
  for (const [meth, ml] of [['p', '他動'], ['s', 'セルフ'], ['pp', '他動・写真'], ['sp', 'セルフ・写真'], ['po', '他動・以前の測り方']]) {
    const recs = rom.filter(r => (r.method === 'self' ? 's' : 'p') === meth[0]), photo = meth[1] === 'p', old = meth[1] === 'o';
    const use = (r, k, s) => isNum(r.v?.[k]?.[s]) && (r.src?.[k]?.[s] === 'photo') === photo && (romGen(r, k, s) === 1) === old;
    for (const it of ROM_ITEMS) for (const [si, side] of SIDE_KEYS[it.sides].entries()) {
      const m = new Map();
      for (const r of recs) if (use(r, it.key, side)) m.set(r.date, r.v[it.key][side]);
      V(`R:rom:${meth}:${it.key}:${side}`, `${it.label.replace(/（.*）/, '')}${it.sides === 'C' ? '' : ` ${SIDE_LABEL[it.sides][si]}`}（${ml}）`, 'R', it.unit || '°', 'mean', `可動域（${ml}）`, m);
    }
    for (const [k, l] of [['trmT', 'TRM 投球側'], ['trmN', 'TRM 反対側'], ['trmDiff', 'TRM 左右差'], ['gird', 'GIRD'], ['erg', 'ER 増加量']]) {
      const m = new Map(); for (const r of recs) { const v = {}; for (const kk of ['shER', 'shIR']) for (const s of ['T', 'N']) if (use(r, kk, s)) (v[kk] = v[kk] || {})[s] = r.v[kk][s]; const x = romDerived(v)[k]; if (isNum(x)) m.set(r.date, x); }
      V(`R:rom:${meth}:${k}`, `${l}（${ml}）`, 'R', '°', 'mean', `可動域（${ml}）`, m);
    }
  }

  // ---- 成果
  for (const [mode] of VELO_MODES) {
    const av = new Map(), mx = new Map(), avs = new Map();
    for (const p of perf) if (p.kind === 'velo' && p.mode === mode) {
      if (isNum(p.avg)) { if (!avs.has(p.date)) avs.set(p.date, []); avs.get(p.date).push(p); }
      if (isNum(p.max)) mx.set(p.date, Math.max(mx.get(p.date) ?? -Infinity, p.max));
    }
    // 同じ日に複数回測ったら、球数が全部あれば球数で重み付け（＝その日の全球の平均）。無ければ単純平均
    for (const [d, a] of avs) av.set(d, a.every(p => isNum(p.count) && p.count > 0) ? a.reduce((t, p) => t + p.avg * p.count, 0) / a.reduce((t, p) => t + p.count, 0) : mean(a.map(p => p.avg)));
    V(`O:velo:${mode}:avg`, `球速 平均（${VELO_LABEL[mode]}）`, 'O', 'km/h', 'mean', '球速', av);
    V(`O:velo:${mode}:max`, `球速 最高（${VELO_LABEL[mode]}）`, 'O', 'km/h', 'max', '球速', mx);
  }
  for (const [id, m] of e1) { const mn = menuBy.get(id)?.name || id;
    V(`O:e1rm:${id}`, `推定1RM：${mn}`, 'O', 'kg', 'max', '筋力', m);
    V(`O:e1rmbw:${id}`, `推定1RM/体重：${mn}`, 'O', '倍', 'max', '筋力', e1b.get(id)); }
  for (const [id, m] of a1) V(`O:a1rm:${id}`, `実測1RM：${menuBy.get(id)?.name || id}`, 'O', 'kg', 'max', '筋力', m);
  const T = (kind, f, key, label, unit, agg = 'max') => { const m = new Map(); for (const p of perf) if (p.kind === kind && isNum(p[f])) m.set(p.date, agg === 'max' ? Math.max(m.get(p.date) ?? -Infinity, p[f]) : agg === 'sum' ? (m.get(p.date) || 0) + p[f] : p[f]); V(key, label, 'O', unit, agg, 'テスト', m); };
  T('cmj', 'cm', 'O:cmj', '垂直跳び', 'cm'); T('cmj', 'w', 'O:cmjW', '垂直跳び パワー', 'W'); T('cmj', 'wkg', 'O:cmjWkg', '垂直跳び パワー/体重', 'W/kg');
  T('grip', 'T', 'O:gripT', '握力 投球側', 'kg'); T('grip', 'N', 'O:gripN', '握力 反対側', 'kg');
  T('er', 'T', 'O:erT', '肩の外旋筋力 投球側', 'kg', 'mean'); T('er', 'N', 'O:erN', '肩の外旋筋力 反対側', 'kg', 'mean'); T('bj', 'cm', 'O:bj', '立ち幅跳び', 'cm');
  for (const kg of [...new Set(perf.filter(p => p.kind === 'mb').map(p => p.kg ?? 5))].sort((a, b) => a - b)) for (const [f, l] of [['T', '投球方向'], ['N', '反対方向']]) { // 球の重さごとに分ける
    const m = new Map(); for (const p of perf) if (p.kind === 'mb' && (p.kg ?? 5) === kg && isNum(p[f])) m.set(p.date, p[f]);
    V(`O:mb:${kg}:${f}`, `回旋投げ ${l}（${kg}kg）`, 'O', 'm', 'mean', 'テスト', m); }
  T('game', 'ip', 'O:ip', '試合 投球回', '回', 'sum');
  for (const md of metrics) { const m = new Map(), a = md.agg || 'mean', day = new Map(); for (const p of perf) if (p.kind === 'metric' && p.metricId === md.id && isNum(p.value)) { if (!day.has(p.date)) day.set(p.date, []); day.get(p.date).push(p.value); }
    for (const [d, xs] of day) m.set(d, a === 'sum' ? sum(xs) : a === 'max' ? Math.max(...xs) : a === 'min' ? Math.min(...xs) : a === 'last' ? xs[xs.length - 1] : mean(xs)); // 同じ日の複数件も集約方法どおりにまとめる
    V(`O:m:${md.id}`, md.name, 'O', md.unit || '', md.agg || 'mean', '自分の項目', m); }

  return { dates, vars, byKey, catBy };
}

// 1変数を単位ごとに集約し、範囲（直近 N 単位）で切る
export function series(v, dates, unit, agg = v.agg) {
  const a = aggregate(v.map, dates, unit, agg);
  return a;
}
// 複数変数を同じ並びに揃える
export function aligned(vs, dates, unit) {
  const cols = vs.map(v => series(v, dates, unit));
  return { keys: cols[0]?.keys || [], cols: cols.map(c => c.values) };
}
