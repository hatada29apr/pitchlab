// 分析ラボ：変数を選び、単位・ラグ・期間・トレンド除去・手法を切り替える（BI 的な操作）
import { S, KV, put, del, uid, setKV, menuById, catById } from '../db.js';
import { isNum, corr, partialCorr, detrend, lagShift, regress, tsCV, chooseRidge, pca, lagCorr, blockBootCI, bucketKey, parseYmd, addDays } from '../calc.js';
import { esc, nav, hero, icon, sheet, promptSheet, toast, confirmSheet, fmt, download, shortDate } from '../ui.js';
import { heatmap, scatter, coefChart, lagChart, timeChart, seqColor, seqInk } from '../charts.js';
import { getVars, datesIn } from '../state.js';
import { entryStats } from '../vars.js';
import { catColor } from './common.js';
import { RECIPES } from '../recipes.js';
import { isEasy } from '../mode.js';
import { gl } from '../glossary.js';

const FACT = { L: ['LOAD', '負荷'], R: ['RESPONSE', '反応'], O: ['OUTPUT', '成果'] };
const METHODS = [['corr', '相関'], ['reg', '重回帰'], ['pca', '主成分'], ['lag', 'ラグ'], ['trend', '推移'], ['pivot', 'ピボット']];
const UNITS = [['day', '日'], ['week', '週'], ['month', '月']];
const RANGES = [['12w', '12週'], ['26w', '26週'], ['52w', '52週'], ['2y', '2年'], ['all', '全期間']];
const LAGS = { day: [0, 1, 2, 3, 7], week: [0, 1, 2, 3, 4], month: [0, 1, 2, 3] };
const UL = { day: '日', week: '週', month: 'か月' };
// かんたん表示：結果を1〜2文で言う「要約」（専門用語は用語辞典の点線で説明する）
let SHORT = false, SUM = null, FOCUS = null; // FOCUS：要約で答える候補（質問に合わせる）
const L = l => l;
const strength = a => (a < 0.2 ? 'ほぼ無相関' : a < 0.4 ? '弱い相関' : a < 0.6 ? '中程度の相関' : '強い相関');
const few = (n, u) => (n < 10 ? ` n が小さい（n = ${n}）ので、参考程度に見てください。` : '');
const PIV_VALS = [['count', '実施数', '件'], ['sets', 'セット数', 'セット'], ['vol', '筋トレ量', 'kg'], ['pitch', '球数', '球'], ['plyoC', 'プライオ球数', '球'], ['plyoL', 'プライオ負荷', 'kg×球'], ['km', '距離', 'km'], ['sec', '時間', '秒'], ['reps', '回数', '回']];
export const defaultCfg = () => ({ y: [], x: [], c: [], unit: 'week', lag: 0, range: '52w', detrend: false, method: 'corr', ctype: 'pearson', ridge: 'auto', role: 'x', sel: null, piv: { rows: 'cat', cols: 'week', val: 'count', drill: [] } });

// ---------------------------------------------------------------- データの準備
function prep(cfg, keys) {
  const { dates, byKey } = getVars(), ds = datesIn(dates, cfg.range);
  const vs = keys.map(k => byKey.get(k));
  if (vs.some(v => !v)) throw new Error('missing'); // 保存した変数が消えていると列がずれるので計算しない（result で案内に変える）
  if (!vs.length || !ds.length) return { vs, labels: [], cols: [] };
  const per = vs.map(v => { const m = new Map(); for (const d of ds) { const x = v.map.get(d); if (isNum(x)) m.set(d, x); } return m; });
  // 単位ごとの集約（calc.aggregate と同じ規則）
  let bk = []; const idx = new Map(); for (const d of ds) { const k = bucketKey(d, cfg.unit); if (!idx.has(k)) { idx.set(k, bk.length); bk.push(k); } }
  // 範囲の両端にある途中までの週・月・年（例：月曜に見た今週）は合計が小さく出るので外す
  const partial = new Set(); if (cfg.unit !== 'day' && ds.length) {
    if (bucketKey(addDays(ds[0], -1), cfg.unit) === bk[0]) partial.add(bk[0]);
    if (bucketKey(addDays(ds[ds.length - 1], 1), cfg.unit) === bk[bk.length - 1]) partial.add(bk[bk.length - 1]);
  }
  const cols = vs.map((v, j) => {
    const acc = bk.map(() => []); for (const [d, x] of per[j]) acc[idx.get(bucketKey(d, cfg.unit))].push(x);
    return acc.map(a => (!a.length ? null : v.agg === 'sum' ? a.reduce((s, x) => s + x, 0) : v.agg === 'max' ? Math.max(...a) : v.agg === 'min' ? Math.min(...a) : v.agg === 'last' ? a[a.length - 1] : a.reduce((s, x) => s + x, 0) / a.length));
  });
  const keep = bk.map((k, i) => (partial.has(k) ? -1 : i)).filter(i => i >= 0);
  return { vs, labels: keep.map(i => bk[i]), cols: cols.map(c => keep.map(i => c[i])) };
}
const xform = (cfg, col, isX) => { let c = isX && cfg.lag ? lagShift(col, cfg.lag) : col; if (cfg.detrend) c = detrend(c); return c; };
const wk = k => (k.includes('-W') ? `${k.slice(0, 4)}年の第${+k.split('-W')[1]}週` : lbl(k));
const lbl = k => { const p = k.split('-'); if (k.includes('-W')) return `W${p[1].slice(1)}`; if (p.length === 3) return `${+p[1]}/${+p[2]}`; if (p.length === 2) return `${p[0].slice(2)}/${+p[1]}`; return k; };
const tag = f => f;
const cond = cfg => `${UL[cfg.unit] === '日' ? '日' : UL[cfg.unit]}単位 ・ ${RANGES.find(r => r[0] === cfg.range)?.[1]}${cfg.lag ? ` ・ X を ${cfg.lag}${UL[cfg.unit]}前にずらす` : ''}${cfg.detrend ? ' ・ トレンド除去' : ''}`;

// ---------------------------------------------------------------- 結果
export function result(cfg, opt = {}) {
  try { return result0(cfg, opt); } catch (e) { if (e.message === 'missing') return guide('選んでいた変数のデータが今はありません。変数を選び直してください'); throw e; }
}
function result0(cfg, { compact = false } = {}) {
  const m = cfg.method;
  if (m === 'pivot') return pivot(cfg, compact);
  const keys = [...cfg.y, ...cfg.x];
  if (m === 'corr') {
    if (keys.length < 2) return guide('変数を2つ以上選ぶと、相関行列が出ます');
    const { vs, labels, cols } = prep(cfg, [...keys, ...cfg.c]); const k = keys.length;
    const T = vs.slice(0, k).map((v, i) => xform(cfg, cols[i], cfg.x.includes(v.key)));
    const C = cols.slice(k).map(c => xform(cfg, c, false));
    const cells = T.map((a, i) => T.map((b, j) => (i === j ? { r: 1, n: 0 } : C.length ? partialCorr(a, b, C, cfg.ctype) : corr(a, b, cfg.ctype))));
    if (vs.length < 2) return guide('選んだ変数のうち、データがあるものが2つ未満です');
    const nmin = Math.min(...cells.flatMap((r, i) => r.filter((_, j) => j < i).map(c => c.n)));
    if (!compact && cfg.y.length === 1) {
      const cand = vs.slice(1, k).map((v, j) => ({ key: v.key, label: L(v.label), ...cells[0][j + 1] })).filter(c => isNum(c.r) && c.n >= 5 && (!FOCUS || FOCUS.includes(c.key))), y = L(vs[0].label), u = UL[cfg.unit];
      const best = cand.sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0], pre = C.length ? `${vs.slice(k).map(v => L(v.label)).join('・')}の影響を除いても、` : '';
      if (best) SUM = Math.abs(best.r) < 0.2 ? `${pre}「${y}」と、相関（|r| 0.2 以上）が見られるものはありませんでした。${few(best.n, u)}`
        : `${pre}「${y}」と相関がいちばん強かったのは「${best.label}」（r = ${fmt(best.r, 2)}、${strength(Math.abs(best.r))}）。「${best.label}」が高い${u}ほど、「${y}」は${best.r > 0 ? '高い' : '低い'}傾向でした（因果関係ではありません）。${few(best.n, u)}`;
    }
    let out = `${heatmap(vs.slice(0, k).map(v => L(v.label)), cells)}<div class="legend sp"><span>青＝負の相関</span><span>灰＝直線的な関係なし</span><span>赤＝正の相関</span></div>`;
    if (compact) return out;
    if (SHORT) { out += `<p class="note">${UL[cfg.unit]}ごとにまとめて計算 ・ ${gl('n', 'n（標本数）')} = ${nmin}${UL[cfg.unit]}分。マスを押すと、${UL[cfg.unit]}ごとの散布図が出ます。</p>`; if (nmin < 10) out += `<div class="warn">n = ${nmin}${UL[cfg.unit]}分と少ないため、偶然で r が大きく出やすい。参考程度に。</div>`; }
    else out += `<p class="note">${cfg.ctype === 'spearman' ? 'Spearman（順位）' : 'Pearson'}${C.length ? ` ・ 偏相関（制御：${vs.slice(k).map(v => esc(v.label)).join('、')}）` : ''} ・ ${cond(cfg)} ・ 最小 n=${nmin}。マスをタップすると散布図が出る。</p>`;
    if (nmin < 10 && !SHORT) out += `<div class="warn">対になるデータが ${nmin} 件しかない組がある。10 件未満の相関は偶然でも大きく出る</div>`;
    if (cfg.sel) {
      const [i, j] = cfg.sel.split(',').map(Number);
      if (T[i] && T[j]) {
        const raw = corr(cols[i], cols[j], cfg.ctype), dt = corr(detrend(cols[i]), detrend(cols[j]), cfg.ctype), shown = corr(T[i], T[j], cfg.ctype);
        out += `<div class="card inset"><div class="hd"><b>${esc(L(vs[j].label))} × ${esc(L(vs[i].label))}</b><em>n=${shown.n}</em></div>${scatter({ xs: T[j], ys: T[i], labels: labels.map(lbl), xl: vs[j].label, yl: vs[i].label })}
          ${SHORT ? `<p class="note">点が右上がりに並ぶほど正の相関、右下がりほど負の相関。この組は <b>${strength(Math.abs(shown.r ?? 0))}</b>（${gl('相関', '相関係数 r')} = ${fmt(shown.r, 2)}、${gl('n', 'n（標本数）')} = ${shown.n}）。</p>` : `<div class="kpis"><div><div class="cap">Raw r</div><div class="v disp num">${fmt(raw.r, 2)}</div></div><div><div class="cap">Detrended</div><div class="v disp num">${fmt(dt.r, 2)}</div></div><div><div class="cap">n</div><div class="v disp num">${shown.n}</div></div></div>`}
          ${cfg.c.length ? '<p class="note"><b>この散布図と Raw r は、制御の影響を除く前の値</b>。表のマスの数字（除いた後）と比べて使う。</p>' : ''}${SHORT ? '<p class="note">点の色が濃いほど、新しい記録です。</p>' : `<p class="note">点の濃さは時期（薄い＝古い → 濃い＝新しい）。どちらも時間とともに伸びていると、そのままの相関は強く出る。トレンド除去後の値は「週ごとの変動が同じ向きか（相関）」を示す。</p>`}</div>`;
      }
    }
    return out;
  }
  if (m === 'reg') {
    if (cfg.y.length !== 1 || !cfg.x.length) return guide('目的変数 Y を1つ、説明変数 X を1つ以上選ぶと、重回帰が出ます');
    const { vs, cols } = prep(cfg, [...keys, ...cfg.c]); const Y = xform(cfg, cols[0], false), X = cols.slice(1).map((c, j) => xform(cfg, c, cfg.x.includes(vs[j + 1].key))); // 制御変数も X として同時に入れる（ラグは X だけ）
    let ridge = 0, ridgeNote = '';
    const ols = regress(Y, X); if (!ols.ok) return guide(`計算できません（${ols.reason}、n=${ols.n}）。期間を広げるか、単位を細かくするか、X を減らしてください`);
    if (cfg.ridge === 'auto' && X.length > 1 && (ols.vif.some(v => v > 5) || ols.n < 10 * X.length)) { const c = chooseRidge(Y, X); ridge = c.ridge; if (ridge) ridgeNote = `リッジ（λ=${ridge}、時系列 CV で選択）`; }
    const md = ridge ? regress(Y, X, { ridge }) : ols, cv = tsCV(Y, X, { ridge });
    const rows = vs.slice(1).map((v, j) => ({ label: L(v.label), tag: tag(v.factor), b: md.beta[j], lo: md.lo[j], hi: md.hi[j], vif: ols.vif[j] })).sort((a, b) => Math.abs(b.b) - Math.abs(a.b));
    if (!compact) { const sig = rows.filter(r => isNum(r.lo) && isNum(r.hi) && (r.lo > 0 || r.hi < 0)), y = L(vs[0].label), u = UL[cfg.unit];
      SUM = sig.length ? `ほかの変数を一定にすると、「${y}」と関連がいちばん強かったのは「${sig[0].label}」（標準化係数 β = ${fmt(sig[0].b, 2)}）。「${sig[0].label}」が高い${u}ほど、「${y}」は${sig[0].b > 0 ? '高い' : '低い'}傾向でした（因果関係ではありません）。${few(md.n, u)}` : `「${y}」と有意に関連する変数は、まだありません（記録が増えると変わることがあります）。${few(md.n, u)}`; }
    let out = `${compact ? '' : `<div class="kpis"><div><div class="cap">Adj R²</div><div class="v disp num">${fmt(md.adj, 2)}</div></div><div><div class="cap">CV R²</div><div class="v disp num">${fmt(cv, 2)}</div><div class="d n">未来で検証</div></div><div><div class="cap">n / X</div><div class="v disp num">${md.n}<small>/${X.length}</small></div></div></div>`}
      ${coefChart(rows)}<div class="legend"><span><i class="sq" style="--cc:var(--dpos)"></i>Y と同じ向き</span><span><i class="sq" style="--cc:var(--dneg)"></i>逆向き</span><span>L 負荷 ・ R 反応 ・ O 成果</span></div>`;
    if (compact) return out;
    out += `<p class="note">Y：${esc(vs[0].label)} ・ 標準化係数 β（ほかの X を一定にしたときの相対的な寄与）と 95% 区間${ridge ? '（リッジでは区間は参考値）' : ''} ・ ${ridgeNote || '最小二乗'} ・ ${cond(cfg)}。<b>因果関係ではない。</b></p>`;
    if (ols.vif.some(v => v > 5)) out += '<div class="warn">VIF が 5 を超える X がある（似た動きをする変数どうし）。片方に絞るか、リッジのまま係数を見る</div>';
    if (md.n < 10 * X.length) out += `<div class="warn">X ${X.length} 個には n=${10 * X.length} 程度が目安。現在 n=${md.n} のため参考値</div>`;
    if (isNum(cv) && isNum(md.adj) && cv < md.adj - 0.3) out += '<div class="warn">未来での当てはまり（CV R²）が大きく下がる。過去に当てはまりすぎている可能性がある</div>';
    return out;
  }
  if (m === 'pca') {
    if (keys.length < 2) return guide('まとめたい変数（例：疲労・張りの各部位）を2つ以上選ぶと、主成分が出ます');
    const { vs, cols } = prep(cfg, keys), p = pca(cols.map((c, i) => xform(cfg, c, cfg.x.includes(vs[i].key))));
    if (!p.ok) return guide(`データが足りません（揃っている行 n=${p.n}）`);
    if (!compact) { const pct = Math.round(p.comps[0].ratio * 100), n = vs.length;
      const ld = p.comps[0].loadings, same = ld.every(x => x >= -0.1) || ld.every(x => x <= 0.1);
      SUM = pct >= 60 && !same ? `選んだ${n}変数は、強く連動していますが、一部は逆向きに動きます（第1主成分の寄与率 ${pct}%）。まとめずに、1つずつ見ましょう。${few(p.n, UL[cfg.unit])}` : pct >= 60 ? `選んだ${n}変数は、おおむね同じ向きに変動しています（第1主成分の寄与率 ${pct}%）。1つの総合指標にまとめて見てもよいでしょう。ただし痛みや張りが出た部位は、別に付け続けてください。${few(p.n, UL[cfg.unit])}` : `選んだ${n}変数は、独立に変動することが多いようです（第1主成分の寄与率 ${pct}%）。まとめずに、1つずつ見ましょう。${few(p.n, UL[cfg.unit])}`; }
    let out = p.comps.slice(0, compact ? 1 : 3).map((c, i) => `<div class="pc"><div class="hd"><b>第${i + 1}主成分</b><em>寄与率 ${Math.round(c.ratio * 100)}%</em></div>${vs.map((v, j) => `<div class="row"><span>${esc(L(v.label))}</span><span class="ld"><span class="ldbar" style="width:${Math.round(Math.abs(c.loadings[j]) * 90)}px;background:${c.loadings[j] >= 0 ? 'var(--dpos)' : 'var(--dneg)'}"></span><span class="num">${fmt(c.loadings[j], 2)}</span></span></div>`).join('')}</div>`).join('');
    if (compact) return out;
    return out + `<p class="note">n=${p.n} ・ ${cond(cfg)}。第1主成分の寄与率が高い（目安 60% 以上）ほど、選んだ項目を1つの「総合指標」として扱える。低ければ、まとめずに個別に見る。</p>`;
  }
  if (m === 'lag') {
    if (cfg.y.length !== 1 || !cfg.x.length) return guide('Y（反応や成果）を1つ、X（負荷など）を1つ選ぶと、X のラグ（何' + UL[cfg.unit] + '後）と Y の相関を見られます');
    const { vs, cols } = prep(cfg, [cfg.y[0], cfg.x[0]]); const Y = cfg.detrend ? detrend(cols[0]) : cols[0], X = cfg.detrend ? detrend(cols[1]) : cols[1];
    const rows = LAGS[cfg.unit].map(l => { const r = lagCorr(X, Y, l, cfg.ctype); return { lag: l, r: r.r, n: r.n, ci: compact ? null : blockBootCI(lagShift(X, l), Y, { type: cfg.ctype }) }; });
    if (!compact) { const ok = rows.filter(r => isNum(r.r) && r.n >= 8).sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0], u = UL[cfg.unit], x = L(vs[1].label), y = L(vs[0].label);
      SUM = !ok || Math.abs(ok.r) < 0.2 ? `「${x}」のあと、「${y}」がはっきり出るタイミングは見えませんでした（|r| 0.2 未満）。${ok ? few(ok.n, u) : ''}` : `「${x}」のあと、「${y}」との相関がいちばん強かったのは${ok.lag ? ` ラグ ${ok.lag}${u}` : '同じ' + u}（r = ${fmt(ok.r, 2)}、${strength(Math.abs(ok.r))}、${ok.r > 0 ? '正' : '負'}の相関）。${ok.ci && ok.ci[0] <= 0 && ok.ci[1] >= 0 ? 'ただし、95% 区間が 0 をまたぐため、偶然と区別できません。' : ''}${few(ok.n, u)}`; }
    let out = lagChart(rows, { unitLabel: UL[cfg.unit] });
    if (compact) return out;
    return out + `<p class="note">X：${esc(vs[1].label)} → Y：${esc(vs[0].label)}。棒＝相関、縦線＝移動ブロック・ブートストラップの 95% 区間。表示は${LAGS[cfg.unit].length}本までに固定（探しすぎると偶然の当たりが増えるため）。${cfg.lag ? '（ラグ設定はこの手法では使わない）' : ''}</p>`;
  }
  if (m === 'trend') {
    if (!keys.length) return guide('変数を選ぶと、推移が並びます');
    const { vs, labels, cols } = prep(cfg, keys);
    const ai = vs.findIndex(v => v.key.endsWith(':acwr'));
    if (!compact && ai >= 0) { const hi = cols[ai].map((v, i) => [v, labels[i]]).filter(([v]) => isNum(v) && v > 1.3), u = UL[cfg.unit];
      SUM = hi.length ? `ACWR が 1.3 を超えた${u}（急性負荷が慢性負荷より大きい${u}）が ${hi.length} 回ありました。いちばん最近は ${wk(hi[hi.length - 1][1])}。その${u}に疲労の線も上がっているかを見てください（記述のみで、危険の判定ではありません）。` : `ACWR が 1.3 を超えた${u}はありませんでした。`; }
    return vs.slice(0, compact ? 2 : 8).map((v, i) => `<div class="sm"><div class="hd"><b>${esc(L(v.label))}</b><span class="muted small">${esc(v.unit)} ・ ${v.agg === 'sum' ? '合計' : v.agg === 'max' ? '最大' : '平均'}</span></div>${timeChart({ h: 90, labels: labels.map(lbl), lines: [{ d: cfg.detrend ? detrend(cols[i]) : cols[i], c: v.factor === 'O' ? 'var(--brand)' : v.factor === 'L' ? 'var(--c1)' : 'var(--ink)', dots: cfg.unit !== 'day' }], zero: false, unit: v.unit })}</div>`).join('');
  }
  return '';
}
const guide = t => `<p class="empty">${t}</p>`;

// ---------------------------------------------------------------- ピボット
function pivotData(cfg) {
  const { dates } = getVars(); const pv = cfg.piv;
  let ds = datesIn(dates, cfg.range), unit = pv.cols;
  for (const d of pv.drill) { ds = ds.filter(x => bucketKey(x, d.unit) === d.key); unit = d.next; }
  const inRange = new Set(ds), cols = [...new Set(ds.map(d => bucketKey(d, unit)))];
  const rowsMap = new Map();
  for (const e of S.entries) {
    if (!inRange.has(e.date)) continue; const m = menuById(e.menuId); if (!m) continue;
    const rk = pv.rows === 'cat' ? m.catId : m.id, st = entryStats(e, m);
    const v = { count: 1, sets: st.sets, vol: st.vol, pitch: m.type === 'pitch' ? st.count : null, plyoC: m.type === 'plyo' ? st.count : null, plyoL: m.type === 'plyo' ? st.load : null, km: st.km, sec: st.sec, reps: st.reps }[pv.val];
    if (!isNum(v)) continue;
    if (!rowsMap.has(rk)) rowsMap.set(rk, new Map());
    const ck = bucketKey(e.date, unit), r = rowsMap.get(rk); r.set(ck, (r.get(ck) || 0) + v);
  }
  const rowKeys = [...rowsMap.keys()].sort((a, b) => { const A = pv.rows === 'cat' ? catById(a) : menuById(a), B = pv.rows === 'cat' ? catById(b) : menuById(b); return (A?.order ?? 99) - (B?.order ?? 99); });
  return { unit, cols, rowKeys, rowsMap };
}
function pivot(cfg, compact) {
  const pv = cfg.piv, { unit, cols, rowKeys, rowsMap } = pivotData(cfg), vi = PIV_VALS.find(v => v[0] === pv.val);
  const showCols = compact ? cols.slice(-6) : cols.slice(-12), mx = Math.max(1, ...rowKeys.flatMap(k => showCols.map(c => rowsMap.get(k).get(c) || 0)));
  const name = k => (pv.rows === 'cat' ? catById(k)?.name : menuById(k)?.name) || '—', color = k => (pv.rows === 'cat' ? catColor(k) : catColor(menuById(k)?.catId));
  const tot = showCols.map(c => rowKeys.reduce((s, k) => s + (rowsMap.get(k).get(c) || 0), 0));
  const dec = ['plyoL', 'km'].includes(pv.val) ? 1 : 0, f = v => (v ? (dec ? v.toFixed(1) : Math.round(v).toLocaleString()) : '');
  if (!rowKeys.length) return guide('この条件に当てはまる記録がありません');
  let out = `<div class="pivwrap"><table class="piv"><tr><th></th>${showCols.map(c => `<th><button class="ph disp" data-drill="${esc(c)}" ${unit === 'day' ? `data-day="${c}"` : ''}>${esc(lbl(c))}</button></th>`).join('')}<th>計</th></tr>
    ${rowKeys.map(k => `<tr><td><span class="bar4" style="--cc:${color(k)}"></span>${esc(name(k))}</td>${showCols.map(c => { const v = rowsMap.get(k).get(c) || 0, lv = (v / mx) * 10; return `<td><div class="num" data-tip="${esc(name(k))} ${esc(lbl(c))}：${f(v) || 0} ${vi[2]}" style="background:${v ? seqColor(lv) : 'transparent'};color:${v ? seqInk(lv) : 'var(--ink3)'}">${f(v)}</div></td>`; }).join('')}<td class="num disp">${f(showCols.reduce((a, c) => a + (rowsMap.get(k).get(c) || 0), 0)) || 0}</td></tr>`).join('')}
    <tr class="tot"><td>合計</td>${tot.map(v => `<td class="num disp">${f(v) || 0}</td>`).join('')}<td class="num disp" id="piv-grand">${f(tot.reduce((a, b) => a + b, 0)) || 0}</td></tr></table></div>`;
  if (compact) return out;
  out += `<div class="card inset"><div class="hd"><b>${vi[1]}の合計</b><em>${vi[2]}</em></div>${timeChart({ h: 80, labels: showCols.map(lbl), bars: tot, barColor: 'var(--brand)', unit: vi[2], dec })}</div>`;
  return out + `<p class="note">見出し（${UL[unit] || unit}）をタップすると、その期間の中へ掘り下げる。${unit === 'day' ? '日の見出しはその日の記録へ移る。' : ''}単位の違う値（kg・km・球数）は同じ表で合計しない。</p>`;
}

// ---------------------------------------------------------------- 画面
export function renderCompact(cfg) { try { return `<div class="compact">${result({ ...defaultCfg(), ...cfg }, { compact: true })}</div>`; } catch (e) { return '<p class="empty">表示できません</p>'; } }

export function view(root, params, query) {
  let cfg = { ...defaultCfg(), ...(KV.lab || {}) };
  if (query.v) { const sv = S.views.find(v => v.id === query.v); if (sv) cfg = { ...defaultCfg(), ...structuredClone(sv.cfg), recipe: null }; }
  // かんたん表示：知りたいこと（レシピ）を選ぶだけ。プロ表示：変数と手法を自分で組む
  const easy = query.pro ? false : query.easy ? true : query.v ? false : isEasy();
  const { vars } = getVars();
  const known = new Set(vars.map(v => v.key));
  const prune = c => { c.y = c.y.filter(k => known.has(k)); c.x = c.x.filter(k => known.has(k)); c.c = c.c.filter(k => known.has(k)); return c; };
  prune(cfg);
  // かんたん表示は毎回レシピの元の条件から作り直す（前回足りなかった変数が、記録が増えて使えるようになっていることがある）
  if (easy && cfg.recipe) { const rc0 = RECIPES.find(r => r.id === cfg.recipe); if (rc0) cfg = prune({ ...defaultCfg(), range: 'all', ...structuredClone(rc0.cfg), recipe: rc0.id, sel: cfg.sel, piv: rc0.cfg.method === 'pivot' && cfg.method === 'pivot' ? cfg.piv : (structuredClone(rc0.cfg.piv) || defaultCfg().piv) }); }
  const openGroups = new Set();

  const save = () => setKV('lab', { ...cfg, sel: null });
  function chips() {
    const by = { L: new Map(), R: new Map(), O: new Map() };
    for (const v of vars) { const g = by[v.factor]; if (!g.has(v.group)) g.set(v.group, []); g.get(v.group).push(v); }
    const role = k => (cfg.y.includes(k) ? 'y' : cfg.x.includes(k) ? 'x' : cfg.c.includes(k) ? 'c' : '');
    return ['O', 'L', 'R'].map(f => `<div class="fgrp"><div class="cap"><span class="fbadge ${f}">${FACT[f][0]}</span>${FACT[f][1]}</div>${[...by[f]].map(([g, list]) => {
      const sel = list.filter(v => role(v.key)).length, open = sel || openGroups.has(g) || list.length <= 4;
      return `<details class="vg" ${open ? 'open' : ''} data-g="${esc(g)}"><summary>${esc(g)}<span class="muted small">${sel ? `${sel} 選択` : list.length}</span></summary>${list.map(v => `<button class="vchip ${role(v.key)}" data-k="${esc(v.key)}" title="${esc(v.unit)}">${esc(v.label)}</button>`).join('')}</details>`;
    }).join('') || '<p class="muted small">まだデータがありません</p>'}</div>`).join('');
  }
  function render() {
    const scrollY = window.scrollY;
    const empty = !vars.length;
    if (easy) { renderEasy(empty); window.scrollTo(0, scrollY); if (!empty) bindEasy(); return; }
    SHORT = false; SUM = null; FOCUS = null;
    root.innerHTML = `${hero('hero_plyo.jpg', 'Analysis <b>Lab</b>', '負荷・反応・成果から変数を選び、手法を切り替えて分析する', 'sm')}
    <div class="body">
      ${empty ? '<div class="card edge"><b>まだ分析できるデータがありません</b><p class="note">記録が溜まると、ここに変数が並びます。先に試したい場合は、設定の「お試しデータ」を入れてください。</p><a class="btn2" href="#/settings">設定へ</a></div>' : `
      <div class="labhelp"><a class="em" href="#/lab?easy=1" id="lab-easy">‹ 知りたいことから選ぶ</a><a class="em" href="#/help/lab" id="lab-help">分析の使い方 →</a></div>
      <div class="seg wrap" id="lab-m">${METHODS.map(([k, l]) => `<button data-m="${k}" class="${cfg.method === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${cfg.method === 'pivot' ? pivotControls() : ''}
      <div class="opt" id="lab-opt">
        <label>集計単位<select data-o="unit">${UNITS.map(([k, l]) => `<option value="${k}" ${cfg.unit === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>期間<select data-o="range">${RANGES.map(([k, l]) => `<option value="${k}" ${cfg.range === k ? 'selected' : ''}>直近 ${l}</option>`).join('')}</select></label>
        ${cfg.method === 'pivot' ? '' : `<label>ラグ（X を前へ）<select data-o="lag">${[0, 1, 2, 3, 4, 7].map(l => `<option value="${l}" ${cfg.lag === l ? 'selected' : ''}>${l ? l + UL[cfg.unit] : 'なし'}</option>`).join('')}</select></label>
        <label>トレンド除去<select data-o="detrend"><option value="0" ${!cfg.detrend ? 'selected' : ''}>なし</option><option value="1" ${cfg.detrend ? 'selected' : ''}>あり</option></select></label>
        <label>相関の種類<select data-o="ctype"><option value="pearson" ${cfg.ctype === 'pearson' ? 'selected' : ''}>Pearson</option><option value="spearman" ${cfg.ctype === 'spearman' ? 'selected' : ''}>Spearman</option></select></label>
        <label>回帰<select data-o="ridge"><option value="auto" ${cfg.ridge === 'auto' ? 'selected' : ''}>自動（必要ならリッジ）</option><option value="ols" ${cfg.ridge === 'ols' ? 'selected' : ''}>最小二乗のみ</option></select></label>`}
      </div>
      ${cfg.method === 'pivot' ? '' : `<div class="selbar"><span class="vchip y">Y ${cfg.y.length}</span><span class="vchip x">X ${cfg.x.length}</span><span class="vchip c">制御 ${cfg.c.length}</span><button class="em" id="lab-clear">選択を消す</button></div>`}
      <div class="card" id="lab-out">${result(cfg)}</div>
      ${cfg.method === 'pivot' ? '' : `
      <div class="seg" id="lab-role"><button data-r="y" class="${cfg.role === 'y' ? 'on' : ''}">Y を選ぶ</button><button data-r="x" class="${cfg.role === 'x' ? 'on' : ''}">X を選ぶ</button><button data-r="c" class="${cfg.role === 'c' ? 'on' : ''}">制御</button></div>
      <div id="lab-vars" class="vars">${chips()}</div>`}
      <div class="btnrow"><button class="btn" id="lab-save">ビューを保存</button><button class="btn2" id="lab-views">保存したビュー（${S.views.length}）</button></div>
      <button class="btn2 mt" id="lab-csv">この条件の表を CSV で書き出す</button>`}
    </div>`;
    window.scrollTo(0, scrollY);
    if (!empty) bind();
  }
  function pivotControls() {
    const pv = cfg.piv;
    return `<div class="opt" id="lab-piv">
      <label>行<select data-p="rows"><option value="cat" ${pv.rows === 'cat' ? 'selected' : ''}>大分類</option><option value="menu" ${pv.rows === 'menu' ? 'selected' : ''}>メニュー</option></select></label>
      <label>列<select data-p="cols">${[['year', '年'], ['month', '月'], ['week', '週'], ['day', '日']].map(([k, l]) => `<option value="${k}" ${pv.cols === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>値<select data-p="val">${PIV_VALS.map(([k, l, u]) => `<option value="${k}" ${pv.val === k ? 'selected' : ''}>${l}（${u}）</option>`).join('')}</select></label>
      <label>集計<select disabled><option>合計</option></select></label></div>
      <div class="crumb" id="lab-crumb"><button data-up="-1">全体</button>${pv.drill.map((d, i) => ` › <button data-up="${i}">${esc(lbl(d.key))}</button>`).join('')}</div>`;
  }
  function renderEasy(empty) {
    const rc = RECIPES.find(r => r.id === cfg.recipe);
    SHORT = true; SUM = null; FOCUS = rc?.sumX || null; const out = rc && !empty && !block(rc) ? result(cfg) : ''; // 先に計算して「ひとこと」を作る
    if (out && !/class="empty"/.test(out) && !KV.tour?.lab) setKV('tour', { ...(KV.tour || {}), lab: true }); // はじめの3ステップ：結果が出たら済み
    root.innerHTML = `${hero('hero_plyo.jpg', 'Analysis <b>Lab</b>', '知りたいことを選ぶと、結果と読み方が出ます', 'sm', 'labeasy')}
    <div class="body">
      ${empty ? '<div class="card edge"><b>まだ分析できるデータがありません</b><p class="note">週ごとの分析は、かんたん記録を <b>8週</b>くらい続けると形が見えてきます（20週あると安定します）。先に動きを見たいときは、設定の「お試しデータ」を入れてください（あとで一括で消せます）。</p><a class="btn2" href="#/settings">設定へ</a></div>' : `
      <div class="card"><div class="hd"><b>知りたいことを選ぶ</b></div>
        <div class="eqs" id="lab-q">${RECIPES.map(r => `<button class="eq ${rc === r ? 'on' : ''}" data-q="${r.id}">${esc(r.q)}</button>`).join('')}</div></div>
      ${rc && block(rc) ? `<p class="warn" id="lab-miss">この質問の結果を出すには「${esc([rc.y, rc.c].filter(t => t && t !== '—').join('」と「'))}」の記録が必要です。まだ無いので、結果は出していません（足りないまま出すと、質問と違う意味の数字になるため）。項目は設定の「かんたん記録に出す項目」で足せます。</p>` : rc && miss(rc) ? `<p class="warn" id="lab-miss">この質問に使う項目（${esc([rc.y, rc.x, rc.c].filter(t => t && t !== '—').join('・'))}）のうち、まだ記録が無いものがあります。記録がたまると結果が出ます。足りない項目は、設定の「かんたん記録に出す項目」で足せます。</p>` : ''}
      ${rc && !block(rc) ? `${SUM ? `<div class="card edge" id="lab-sum"><div class="hd"><b>要約</b></div><p class="sumtx">${esc(SUM)}</p><p class="note">分かるのは${gl('相関')}まで。${gl('因果関係')}は示せません。</p></div>` : ''}<div class="card" id="lab-out">${out}${cfg.method === 'pivot' && cfg.piv.drill.length ? `<div class="crumb" id="lab-crumb"><button data-up="-1">‹ 全体に戻る</button></div>` : ''}</div>
      <div class="card" id="lab-say"><div class="hd"><b>読み方</b><a class="em" href="#/help/${rc.img}">くわしく →</a></div>
        <ul class="hnotes">${rc.say.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        <p class="note">結果がうまく出ないときは、下の「条件を自分で組む」で期間や集計単位を変えられます。</p></div>` : rc ? '' : '<p class="empty">上から1つ選ぶと、ここに結果と読み方が出ます</p>'}
      <a class="btn2" href="#/lab?pro=1" id="lab-pro">条件を自分で組む（プロ）</a>`}
    </div>`;
  }
  const miss = rc => [...(rc.cfg.y || []), ...(rc.cfg.x || []), ...(rc.cfg.c || [])].some(k => !known.has(k));
  // 目的の項目（Y）か、除く項目（制御）が無いと、質問と別の分析になる。そのときは結果を出さない
  const block = rc => [...(rc.cfg.y || []), ...(rc.cfg.c || [])].some(k => !known.has(k)) || ((rc.cfg.x || []).length > 0 && rc.cfg.x.every(k => !known.has(k)));
  function bindEasy() {
    root.querySelector('#lab-q').onclick = e => {
      const b = e.target.closest('[data-q]'); if (!b) return; const rc = RECIPES.find(r => r.id === b.dataset.q);
      cfg = prune({ ...defaultCfg(), range: 'all', ...structuredClone(rc.cfg), recipe: rc.id }); save(); render();
      requestAnimationFrame(() => root.querySelector('#lab-out')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    };
    root.querySelector('#lab-out')?.addEventListener('click', outClick);
    root.querySelector('#lab-crumb')?.addEventListener('click', e => { if (!e.target.closest('[data-up]')) return; e.stopPropagation(); cfg.piv.drill = []; save(); render(); });
  }
  function outClick(e) {
    const c = e.target.closest('[data-cell]'); if (c) { cfg.sel = c.dataset.cell; render(); return; }
    const d = e.target.closest('[data-drill]'); if (!d) return;
    if (d.dataset.day) { location.hash = `#/day/${d.dataset.day}`; return; }
    const { unit } = pivotData(cfg); if (!NEXT[unit]) return;
    cfg.piv.drill = [...cfg.piv.drill, { unit, key: d.dataset.drill, next: NEXT[unit] }]; save(); render();
  }
  const NEXT = { year: 'month', month: 'week', week: 'day' };
  function bind() {
    root.querySelector('#lab-m').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; cfg.method = b.dataset.m; cfg.sel = null; cfg.recipe = null; save(); render(); };
    root.querySelector('#lab-role')?.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; cfg.role = b.dataset.r; save(); render(); });
    root.querySelector('#lab-clear')?.addEventListener('click', () => { cfg.y = []; cfg.x = []; cfg.c = []; cfg.sel = null; cfg.recipe = null; save(); render(); });
    root.querySelector('#lab-vars')?.addEventListener('click', e => {
      const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
      const had = cfg[cfg.role].includes(k);
      cfg.y = cfg.y.filter(x => x !== k); cfg.x = cfg.x.filter(x => x !== k); cfg.c = cfg.c.filter(x => x !== k);
      if (!had) { if (cfg.role === 'y' && ['reg', 'lag'].includes(cfg.method)) cfg.y = []; cfg[cfg.role].push(k); }
      cfg.sel = null; cfg.recipe = null; save(); render();
    });
    root.querySelector('#lab-vars')?.addEventListener('toggle', e => { const d = e.target.closest('details'); if (d?.open) openGroups.add(d.dataset.g); else if (d) openGroups.delete(d.dataset.g); }, true);
    root.querySelector('#lab-opt').addEventListener('change', e => { const s = e.target.closest('[data-o]'); if (!s) return; const o = s.dataset.o; cfg[o] = o === 'lag' ? +s.value : o === 'detrend' ? s.value === '1' : s.value; if (o === 'unit') cfg.piv.drill = []; cfg.recipe = null; save(); render(); });
    root.querySelector('#lab-piv')?.addEventListener('change', e => { const s = e.target.closest('[data-p]'); if (!s) return; cfg.piv[s.dataset.p] = s.value; if (s.dataset.p === 'cols') cfg.piv.drill = []; cfg.recipe = null; save(); render(); });
    root.querySelector('#lab-crumb')?.addEventListener('click', e => { const b = e.target.closest('[data-up]'); if (!b) return; cfg.piv.drill = cfg.piv.drill.slice(0, +b.dataset.up + 1); save(); render(); });
    root.querySelector('#lab-out').addEventListener('click', outClick);
    root.querySelector('#lab-save').onclick = async () => {
      const name = await promptSheet('ビューに名前を付ける', { placeholder: '例：球速の要因（週）' }); if (!name) return;
      await put('views', { id: uid('v'), name, cfg: { ...structuredClone(cfg), sel: null }, pinned: true }); toast('保存してホームに固定しました'); render();
    };
    root.querySelector('#lab-views').onclick = () => viewsSheet();
    root.querySelector('#lab-csv').onclick = () => exportCsv();
  }
  function viewsSheet() {
    const list = () => S.views.map(v => `<div class="row"><button class="link grow" data-open="${v.id}">${esc(v.name)}<span class="muted small"> ${METHODS.find(m => m[0] === v.cfg.method)?.[1] || ''}</span></button><button class="iconbtn ${v.pinned ? 'on' : ''}" data-pin="${v.id}" aria-label="ホームに固定">${icon('pin')}</button><button class="iconbtn" data-del="${v.id}" aria-label="削除">${icon('trash')}</button></div>`).join('') || '<p class="empty">まだありません</p>';
    sheet(`<h3 class="sh-t">保存したビュー</h3><div id="vl">${list()}</div><button class="btn2" data-close>閉じる</button>`, {
      onMount: (el, close) => el.querySelector('#vl').onclick = async e => {
        const o = e.target.closest('[data-open]'), p = e.target.closest('[data-pin]'), d = e.target.closest('[data-del]');
        if (o) { const v = S.views.find(x => x.id === o.dataset.open); cfg = prune({ ...defaultCfg(), ...structuredClone(v.cfg), recipe: null }); save(); close(); render(); }
        if (p) { const v = S.views.find(x => x.id === p.dataset.pin); await put('views', { ...v, pinned: !v.pinned }); el.querySelector('#vl').innerHTML = list(); }
        if (d) { const v = S.views.find(x => x.id === d.dataset.del); close(); if (await confirmSheet('ビューを削除しますか', esc(v.name), { ok: '削除する', danger: true })) { await del('views', v.id); render(); } }
      },
    });
  }
  function exportCsv() {
    if (cfg.method === 'pivot') {
      const { cols, rowKeys, rowsMap } = pivotData(cfg), name = k => (cfg.piv.rows === 'cat' ? catById(k)?.name : menuById(k)?.name) || k;
      const lines = [['', ...cols].join(','), ...rowKeys.map(k => [csvq(name(k)), ...cols.map(c => rowsMap.get(k).get(c) ?? '')].join(','))];
      download('pivot.csv', '\uFEFF' + lines.join('\n'), 'text/csv'); return;
    }
    const keys = [...cfg.y, ...cfg.x, ...cfg.c]; if (!keys.length) { toast('変数を選んでください'); return; }
    const { vs, labels, cols } = prep(cfg, keys);
    const lines = [['期間', ...vs.map(v => csvq(`${v.label}（${v.unit}）`))].join(','), ...labels.map((l, i) => [l, ...cols.map(c => (isNum(c[i]) ? +c[i].toFixed(4) : ''))].join(','))];
    download(`analysis_${cfg.unit}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv');
  }
  render();
}
const csvq = s => `"${String(s).replace(/"/g, '""')}"`;
