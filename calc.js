// 計算の正本。DOM に触れない純粋関数だけを置く（Node から直接テストする）。
// 欠測は null。0 と null を区別する（休養の 0 と未入力の null は意味が違う）。

export const isNum = v => typeof v === 'number' && Number.isFinite(v);

// ---------------------------------------------------------------- 基本
export const sum = a => a.reduce((s, x) => s + x, 0);
export const mean = a => (a.length ? sum(a) / a.length : null);
export function sd(a) { // 標本標準偏差（n-1）
  if (a.length < 2) return null;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
}
export const round = (v, d = 1) => (isNum(v) ? Math.round(v * 10 ** d) / 10 ** d : null);

// 再現できる乱数（ブートストラップ用）
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- 競技の式
// 推定1RM（Epley）。回数1なら重量そのもの。
export function e1rm(w, r) {
  if (!isNum(w) || !isNum(r) || w <= 0 || r <= 0) return null;
  return r === 1 ? w : w * (1 + r / 30);
}
export function ffm(weight, fatPct) {
  if (!isNum(weight) || !isNum(fatPct) || fatPct < 0 || fatPct >= 100) return null;
  return weight * (1 - fatPct / 100);
}
export function ffmi(ffmKg, heightCm) {
  if (!isNum(ffmKg) || !isNum(heightCm) || heightCm <= 0) return null;
  return ffmKg / (heightCm / 100) ** 2;
}
export const srpe = (min, rpe) => (isNum(min) && isNum(rpe) ? min * rpe : null);

// ---------------------------------------------------------------- 負荷の平滑化
// EWMA。λ=2/(N+1)。null の日は更新せず前の値を持ち越す（未入力を 0 とみなさない）。
// 最初の観測値で初期化する。観測日数が N 未満の間は warm=false。
export function ewma(series, N) {
  const lam = 2 / (N + 1); let e = null, seen = 0;
  return series.map(v => {
    if (isNum(v)) { e = e === null ? v : lam * v + (1 - lam) * e; seen++; }
    return { v: e, warm: seen >= N };
  });
}
// 直近 N 日の平均（観測日だけで割る）。観測が minObs 未満なら null。
export function rollingMean(series, N, minObs = Math.ceil(N * 0.75)) {
  return series.map((_, i) => {
    const w = series.slice(Math.max(0, i - N + 1), i + 1).filter(isNum);
    return w.length >= minObs ? mean(w) : null;
  });
}
// ACWR（重複型、日平均どうし）。分母 0 は null。
export function acwr(series, a = 7, c = 28) {
  const A = rollingMean(series, a), C = rollingMean(series, c);
  return series.map((_, i) => (isNum(A[i]) && isNum(C[i]) && C[i] > 0 ? A[i] / C[i] : null));
}
export function acwrEwma(series, a = 7, c = 28) {
  const A = ewma(series, a), C = ewma(series, c);
  return series.map((_, i) => (C[i].warm && isNum(A[i].v) && C[i].v > 0 ? A[i].v / C[i].v : null));
}

// ---------------------------------------------------------------- 個人基準
// 基準値の配列（当日を含めない）から z。件数 minN 未満・SD=0 は null。
export function zscore(x, baseline, minN = 7) {
  const b = baseline.filter(isNum);
  if (!isNum(x) || b.length < minN) return null;
  const s = sd(b); if (!s) return null;
  return (x - mean(b)) / s;
}
// 反復測定から測定のぶれ。連続する測定値の差 d から TE=SD(d)/√2、MDC95=1.96·√2·TE。
export function mdc(values, minN = 3) {
  const v = values.filter(isNum);
  if (v.length < minN) return null;
  const d = v.slice(1).map((x, i) => x - v[i]);
  const s = sd(d); if (s === null) return null;
  const te = s / Math.SQRT2;
  return { te, mdc95: 1.96 * Math.SQRT2 * te, n: v.length };
}

// ---------------------------------------------------------------- 相関
// 対の欠測を除いた組を返す
export function pairs(x, y) {
  const a = [], b = [];
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (isNum(x[i]) && isNum(y[i])) { a.push(x[i]); b.push(y[i]); }
  return [a, b];
}
export function pearson(x, y) {
  const [a, b] = pairs(x, y), n = a.length;
  if (n < 3) return { r: null, n };
  const ma = mean(a), mb = mean(b); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (a[i] - ma) * (b[i] - mb); sxx += (a[i] - ma) ** 2; syy += (b[i] - mb) ** 2; }
  if (!sxx || !syy) return { r: null, n };
  return { r: sxy / Math.sqrt(sxx * syy), n };
}
export function ranks(a) { // 同順位は平均順位
  const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length);
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1;
  }
  return r;
}
export function spearman(x, y) { const [a, b] = pairs(x, y); return pearson(ranks(a), ranks(b)); }
export const corr = (x, y, type = 'pearson') => (type === 'spearman' ? spearman(x, y) : pearson(x, y));

// 時間の直線トレンドを除いた残差（null は null のまま）
export function detrend(y, t = y.map((_, i) => i)) {
  const ii = y.map((v, i) => i).filter(i => isNum(y[i]));
  if (ii.length < 3) return y.map(() => null);
  const tt = ii.map(i => t[i]), yy = ii.map(i => y[i]), mt = mean(tt), my = mean(yy);
  const sxx = sum(tt.map(v => (v - mt) ** 2)); if (!sxx) return y.map(v => (isNum(v) ? v - my : null));
  const b = sum(tt.map((v, k) => (v - mt) * (yy[k] - my))) / sxx;
  return y.map((v, i) => (isNum(v) ? v - my - b * (t[i] - mt) : null));
}
// x を lag 単位だけ前にずらす（x[t-lag] と y[t] を対応させる）
export function lagShift(x, lag) {
  if (!lag) return x.slice();
  return x.map((_, i) => (i - lag >= 0 ? x[i - lag] : null));
}

// ---------------------------------------------------------------- 線形代数
export function solve(A, b) { // ガウス・ジョルダン（部分ピボット）。特異なら null
  const n = A.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    if (Math.abs(M[p][i]) < 1e-12) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) { if (r === i) continue; const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
export function inverse(A) {
  const n = A.length, cols = [];
  for (let j = 0; j < n; j++) { const c = solve(A, A.map((_, i) => (i === j ? 1 : 0))); if (!c) return null; cols.push(c); }
  return A.map((_, i) => cols.map(c => c[i]));
}
// 対称行列の固有分解（ヤコビ法）。固有値の降順で返す
export function eigSym(S) {
  const n = S.length, A = S.map(r => r.slice()), V = S.map((_, i) => S.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2;
    if (off < 1e-20) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-15) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
    }
  }
  const order = A.map((r, i) => i).sort((i, j) => A[j][j] - A[i][i]);
  return { values: order.map(i => A[i][i]), vectors: order.map(i => V.map(r => r[i])) };
}

// ---------------------------------------------------------------- 行の揃え
// 列の配列（同じ長さ）から、全列が揃っている行だけを取り出す
export function complete(cols) {
  const n = cols[0]?.length || 0, keep = [];
  for (let i = 0; i < n; i++) if (cols.every(c => isNum(c[i]))) keep.push(i);
  return { idx: keep, cols: cols.map(c => keep.map(i => c[i])) };
}
const zs = a => { const m = mean(a), s = sd(a); return a.map(v => (s ? (v - m) / s : 0)); };

// ---------------------------------------------------------------- 回帰
// 標準化重回帰（切片なし＝全変数を z 化）。ridge>0 でリッジ。
export function regress(y, X, { ridge = 0 } = {}) {
  const { cols } = complete([y, ...X]); const n = cols[0].length, p = X.length;
  if (n < p + 3) return { ok: false, n, p, reason: 'データ不足' };
  const Y = zs(cols[0]), Z = cols.slice(1).map(zs);
  const XtX = Z.map((a, i) => Z.map((b, j) => sum(a.map((v, k) => v * b[k])) + (i === j ? ridge : 0)));
  const Xty = Z.map(a => sum(a.map((v, k) => v * Y[k])));
  const beta = solve(XtX, Xty); if (!beta) return { ok: false, n, p, reason: '変数どうしが完全に重なっている' };
  const yhat = Y.map((_, k) => sum(Z.map((a, j) => a[k] * beta[j])));
  const sse = sum(Y.map((v, k) => (v - yhat[k]) ** 2)), sst = sum(Y.map(v => v * v));
  const r2 = sst ? 1 - sse / sst : null, adj = r2 === null ? null : 1 - (1 - r2) * (n - 1) / (n - p - 1);
  const Ci = inverse(XtX), s2 = sse / (n - p - 1);
  const se = beta.map((_, j) => (Ci ? Math.sqrt(Math.max(0, s2 * Ci[j][j])) : null));
  const R = Z.map(a => Z.map(b => pearson(a, b).r ?? 0)), Ri = p > 1 ? inverse(R) : [[1]];
  const vif = beta.map((_, j) => (Ri ? Ri[j][j] : Infinity));
  return { ok: true, n, p, beta, se, lo: beta.map((b, j) => (se[j] === null ? null : b - 1.96 * se[j])), hi: beta.map((b, j) => (se[j] === null ? null : b + 1.96 * se[j])), r2, adj, vif, ridge };
}
// 時系列の分割検証：前 70% で当てはめ、後ろ 30% を予測した R²（後ろの平均を基準）
export function tsCV(y, X, { ridge = 0, frac = 0.7 } = {}) {
  const { cols } = complete([y, ...X]); const n = cols[0].length;
  const cut = Math.floor(n * frac); if (cut < X.length + 3 || n - cut < 4) return null;
  const tr = cols.map(c => c.slice(0, cut)), te = cols.map(c => c.slice(cut));
  // 学習側の平均・SD で両方を標準化する（未来の情報を使わない）
  const st = tr.map(c => [mean(c), sd(c) || 1]);
  const Ztr = tr.map((c, i) => c.map(v => (v - st[i][0]) / st[i][1])), Zte = te.map((c, i) => c.map(v => (v - st[i][0]) / st[i][1]));
  const Xa = Ztr.slice(1), A = Xa.map((a, i) => Xa.map((b, j) => sum(a.map((v, k) => v * b[k])) + (i === j ? ridge : 0)));
  const b = solve(A, Xa.map(a => sum(a.map((v, k) => v * Ztr[0][k])))); if (!b) return null;
  const Yt = Zte[0], pred = Yt.map((_, k) => sum(Zte.slice(1).map((a, j) => a[k] * b[j]))), m = mean(Yt);
  const ssr = sum(Yt.map((v, k) => (v - pred[k]) ** 2)), sst = sum(Yt.map(v => (v - m) ** 2));
  return sst ? 1 - ssr / sst : null;
}
// リッジの強さを時系列 CV で選ぶ
export function chooseRidge(y, X, grid = [0, 0.5, 2, 8, 32]) {
  let best = { ridge: 0, cv: -Infinity };
  for (const r of grid) { const cv = tsCV(y, X, { ridge: r }); if (cv !== null && cv > best.cv) best = { ridge: r, cv }; }
  return best.cv === -Infinity ? { ridge: 0, cv: null } : best;
}

// 偏相関：controls を回帰で取り除いた残差どうしの相関
export function residualize(y, controls) {
  if (!controls.length) return y.slice();
  const { idx, cols } = complete([y, ...controls]); const out = y.map(() => null);
  if (idx.length < controls.length + 3) return out;
  const [Y, ...C] = cols, n = Y.length, D = [new Array(n).fill(1), ...C];
  const A = D.map(a => D.map(b => sum(a.map((v, k) => v * b[k])))), b = solve(A, D.map(a => sum(a.map((v, k) => v * Y[k]))));
  if (!b) return out;
  idx.forEach((row, k) => { out[row] = Y[k] - sum(D.map((a, j) => a[k] * b[j])); });
  return out;
}
export function partialCorr(x, y, controls, type = 'pearson') {
  const { idx } = complete([x, y, ...controls]); const keep = new Set(idx);
  let f = a => a.map((v, i) => (keep.has(i) ? v : null));
  if (type === 'spearman') { // 偏 Spearman は全変数を先に順位へ直す（残差に順位をかけるのではない）
    const g = f; f = a => { const v = g(a), r = ranks(idx.map(i => v[i])), out = v.map(() => null); idx.forEach((i, k) => { out[i] = r[k]; }); return out; };
  }
  return corr(residualize(f(x), controls.map(f)), residualize(f(y), controls.map(f)), 'pearson');
}

// ---------------------------------------------------------------- 主成分
export function pca(cols, k = 3) {
  const { cols: c } = complete(cols); const n = c[0]?.length || 0, p = cols.length;
  if (n < p + 2 || p < 2) return { ok: false, n };
  const R = c.map(a => c.map(b => pearson(a, b).r ?? 0));
  const { values, vectors } = eigSym(R), tot = sum(values);
  return {
    ok: true, n, comps: values.slice(0, Math.min(k, p)).map((lam, i) => {
      let v = vectors[i]; if (sum(v) < 0) v = v.map(x => -x);
      return { eigen: lam, ratio: lam / tot, loadings: v.map(x => x * Math.sqrt(Math.max(0, lam))) };
    }),
  };
}

// ---------------------------------------------------------------- ラグ・区間
export function lagCorr(x, y, lag, type = 'pearson') { return corr(lagShift(x, lag), y, type); }
// 移動ブロック・ブートストラップによる相関の 95% 区間
export function blockBootCI(x, y, { reps = 400, seed = 7, type = 'pearson', block } = {}) {
  const [a, b] = pairs(x, y), n = a.length; if (n < 8) return null;
  const L = block || Math.max(2, Math.round(Math.cbrt(n))), R = rng(seed), out = [];
  for (let r = 0; r < reps; r++) {
    const xa = [], yb = [];
    while (xa.length < n) { const s = Math.floor(R() * (n - L + 1)); for (let k = 0; k < L && xa.length < n; k++) { xa.push(a[s + k]); yb.push(b[s + k]); } }
    const c = corr(xa, yb, type).r; if (c !== null) out.push(c);
  }
  if (out.length < reps * 0.5) return null;
  out.sort((p, q) => p - q);
  const q = f => out[Math.min(out.length - 1, Math.max(0, Math.round(f * (out.length - 1))))];
  return [q(0.025), q(0.975)];
}

// ---------------------------------------------------------------- 日付
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
export function dateRange(from, to) { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; }
// ISO 週（月曜始まり）
export function isoWeek(s) {
  const d = parseYmd(s), day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day + 3);
  const y = d.getFullYear(), j4 = new Date(y, 0, 4), w = 1 + Math.round(((d - j4) / 864e5 - 3 + ((j4.getDay() + 6) % 7)) / 7);
  return `${y}-W${pad(w)}`;
}
export const weekStart = s => { const d = parseYmd(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
export const bucketKey = (s, unit) => (unit === 'week' ? isoWeek(s) : unit === 'month' ? s.slice(0, 7) : unit === 'year' ? s.slice(0, 4) : s);

// 日ごとの値（Map date->number）を単位ごとに集約。agg: sum | mean | max | min | last
export function aggregate(byDate, dates, unit, agg) {
  const buckets = new Map();
  for (const d of dates) {
    const k = bucketKey(d, unit); if (!buckets.has(k)) buckets.set(k, []);
    const v = byDate.get(d); if (isNum(v)) buckets.get(k).push(v);
  }
  const keys = [...buckets.keys()];
  const values = keys.map(k => {
    const a = buckets.get(k); if (!a.length) return null;
    return agg === 'sum' ? sum(a) : agg === 'max' ? Math.max(...a) : agg === 'min' ? Math.min(...a) : agg === 'last' ? a[a.length - 1] : mean(a);
  });
  return { keys, values };
}
