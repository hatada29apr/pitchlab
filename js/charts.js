// SVG のグラフ。色は CSS 変数（ライト/ダークで別の段）。2本目の Y 軸は作らない。
import { isNum } from './calc.js';
import { esc } from './ui.js';

const f = (v, d = 1) => (isNum(v) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(d) : '—');
function niceTicks(lo, hi, n = 4) {
  if (!isNum(lo) || !isNum(hi)) return [0, 1];
  if (lo === hi) { lo -= 1; hi += 1; }
  const step0 = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(step0)), st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0) || step0;
  const a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, out = [];
  for (let v = a; v <= b + st / 2; v += st) out.push(+v.toFixed(10));
  return out;
}

// 時系列：bars（任意）＋線（複数）。labels は x の表示名。band=[lo,hi]
export function timeChart({ w = 320, h = 140, labels, bars, barColor = 'var(--c1)', lines = [], band, zero = true, unit = '', dec = 1 }) {
  const n = labels.length; if (!n) return '<p class="empty">データがありません</p>';
  const vals = [...(bars || []), ...lines.flatMap(l => l.d), ...(band || [])].filter(isNum);
  if (!vals.length) return '<p class="empty">データがありません</p>';
  let lo = Math.min(...vals), hi = Math.max(...vals); if (zero || bars) lo = Math.min(0, lo);
  const ticks = niceTicks(lo, hi); lo = ticks[0]; hi = ticks[ticks.length - 1];
  const pl = 34, pr = 6, pt = 8, pb = 18, iw = w - pl - pr, ih = h - pt - pb;
  const x = i => (bars ? pl + iw * ((i + 0.5) / n) : n === 1 ? pl + iw / 2 : pl + iw * (i / (n - 1))), y = v => pt + ih * (1 - (v - lo) / (hi - lo || 1));
  let s = `<svg class="ch" viewBox="0 0 ${w} ${h}" role="img">`;
  ticks.forEach(t => s += `<line x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}" class="gl"/><text x="${pl - 4}" y="${y(t) + 3}" text-anchor="end">${+t.toFixed(2)}</text>`);
  if (band && isNum(band[0]) && isNum(band[1])) s += `<rect x="${pl}" width="${iw}" y="${y(band[1])}" height="${Math.max(0, y(band[0]) - y(band[1]))}" class="band"/>`;
  if (bars) { const bw = Math.max(1.5, Math.min(iw / n - 2, (iw / n) * 0.72)); bars.forEach((v, i) => { if (!isNum(v)) return; s += `<rect data-tip="${esc(labels[i])}：${f(v, dec)} ${unit}" x="${x(i) - bw / 2}" y="${y(Math.max(v, 0))}" width="${bw}" height="${Math.abs(y(v) - y(0))}" fill="${barColor}" class="bar"/>`; }); }
  for (const l of lines) {
    let p = '', seg = false;
    l.d.forEach((v, i) => { if (!isNum(v)) { if (!l.join) seg = false; return; } /* join＝記録の無い所も線でつなぐ */ p += (seg ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); seg = true; });
    s += `<path d="${p}" fill="none" stroke="${l.c}" stroke-width="${l.wd || 2}" ${l.dash ? 'stroke-dasharray="4 3"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    if (l.dots) l.d.forEach((v, i) => { if (isNum(v)) s += `<circle data-tip="${esc(labels[i])}：${f(v, dec)} ${esc(l.u || unit)}" cx="${x(i)}" cy="${y(v)}" r="3.6" fill="${l.c}" class="dot"/>`; });
  }
  s += `<line x1="${pl}" x2="${w - pr}" y1="${y(lo)}" y2="${y(lo)}" class="ax"/>`;
  const tk = n <= 3 ? [...Array(n).keys()] : [0, Math.floor((n - 1) / 2), n - 1];
  tk.forEach(i => s += `<text x="${x(i)}" y="${h - 4}" text-anchor="${i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}">${esc(labels[i])}</text>`);
  return s + '</svg>';
}

// 発散色（青↔灰↔赤）
export const divColor = r => `color-mix(in oklab, ${r >= 0 ? 'var(--dpos)' : 'var(--dneg)'} ${Math.round(Math.min(1, Math.abs(r)) * 100)}%, var(--dmid))`;
// 連続色（0〜10）
export const seqColor = v => ['var(--surf2)', 'var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'][Math.min(6, Math.max(0, Math.ceil((v / 10) * 6)))];
export const seqInk = v => (v >= 6 ? 'var(--hiInk)' : 'var(--ink)');

// 相関行列（下三角）。cells[i][j] = {r,n}
export function heatmap(labels, cells, { onCell = 'cell' } = {}) {
  const k = labels.length, cs = Math.max(22, Math.min(34, Math.floor(250 / k))), off = 92, W = off + cs * k;
  let s = `<svg class="ch heat" viewBox="0 0 ${W} ${off + cs * k}" style="max-width:${Math.round(W * 1.3)}px">`;
  labels.forEach((l, i) => {
    const sl = l.length > 11 ? l.slice(0, 10) + '…' : l;
    s += `<text x="${off - 4}" y="${off + cs * i + cs / 2 + 3}" text-anchor="end">${esc(sl)}</text><text transform="translate(${off + cs * i + cs / 2 + 3},${off - 4}) rotate(-60)">${esc(sl)}</text>`;
  });
  cells.forEach((row, i) => row.forEach((c, j) => {
    if (j > i) return;
    if (i === j) { s += `<rect x="${off + cs * j + 1}" y="${off + cs * i + 1}" width="${cs - 2}" height="${cs - 2}" class="diag"/>`; return; }
    const r = c.r, fill = isNum(r) ? divColor(r) : 'var(--surf2)';
    s += `<g class="hc" data-${onCell}="${i},${j}" data-tip="${esc(labels[i])} × ${esc(labels[j])}：r=${f(r, 2)}（n=${c.n}）"><rect x="${off + cs * j + 1}" y="${off + cs * i + 1}" width="${cs - 2}" height="${cs - 2}" fill="${fill}"/>`;
    if (isNum(r)) s += `<text x="${off + cs * j + cs / 2}" y="${off + cs * i + cs / 2 + 3}" text-anchor="middle" class="hv" style="fill:${Math.abs(r) > 0.55 ? '#fff' : 'var(--ink)'}">${f(r, 2).replace('0.', '.')}</text>`;
    s += '</g>';
  }));
  return s + '</svg>';
}

// 散布図（色＝時期：古い→新しいを灰→ブランドで）
export function scatter({ w = 320, h = 200, xs, ys, labels, xl = '', yl = '', fit = true }) {
  const P = xs.map((x, i) => [x, ys[i], labels?.[i]]).filter(p => isNum(p[0]) && isNum(p[1]));
  if (P.length < 2) return '<p class="empty">対になるデータが足りません</p>';
  const tx = niceTicks(Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0]))), ty = niceTicks(Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1])));
  const pl = 36, pr = 8, pt = 8, pb = 30, iw = w - pl - pr, ih = h - pt - pb;
  const X = v => pl + iw * (v - tx[0]) / (tx[tx.length - 1] - tx[0] || 1), Y = v => pt + ih * (1 - (v - ty[0]) / (ty[ty.length - 1] - ty[0] || 1));
  let s = `<svg class="ch" viewBox="0 0 ${w} ${h}">`;
  ty.forEach(t => s += `<line x1="${pl}" x2="${w - pr}" y1="${Y(t)}" y2="${Y(t)}" class="gl"/><text x="${pl - 4}" y="${Y(t) + 3}" text-anchor="end">${+t.toFixed(2)}</text>`);
  tx.forEach(t => s += `<text x="${X(t)}" y="${h - 16}" text-anchor="middle">${+t.toFixed(2)}</text>`);
  s += `<text x="${pl + iw / 2}" y="${h - 3}" text-anchor="middle" class="axl">${esc(xl)}</text>`;
  if (fit && P.length >= 3) {
    const mx = P.reduce((a, p) => a + p[0], 0) / P.length, my = P.reduce((a, p) => a + p[1], 0) / P.length;
    const sxx = P.reduce((a, p) => a + (p[0] - mx) ** 2, 0); if (sxx) { const b = P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx; const x0 = tx[0], x1 = tx[tx.length - 1]; s += `<line x1="${X(x0)}" x2="${X(x1)}" y1="${Y(my + b * (x0 - mx))}" y2="${Y(my + b * (x1 - mx))}" class="fit"/>`; }
  }
  P.forEach((p, i) => { const a = 0.25 + 0.75 * (P.length > 1 ? i / (P.length - 1) : 1); s += `<circle data-tip="${esc(p[2] || '')}：${esc(xl)} ${f(p[0], 2)} / ${esc(yl)} ${f(p[1], 2)}" cx="${X(p[0])}" cy="${Y(p[1])}" r="4.5" fill="var(--brand)" fill-opacity="${a.toFixed(2)}" class="dot"/>`; });
  return s + '</svg>';
}

// 係数の棒と区間
export function coefChart(rows, { w = 320 } = {}) {
  const rh = 26, pl = 120, pr = 40, mid = pl + (w - pl - pr) / 2, m = Math.max(1, ...rows.flatMap(r => [Math.abs(r.lo ?? 0), Math.abs(r.hi ?? 0), Math.abs(r.b)])), sc = (w - pl - pr) / 2 / m;
  let s = `<svg class="ch" viewBox="0 0 ${w} ${rows.length * rh + 18}">`;
  [-1, -0.5, 0, 0.5, 1].map(t => t * m).forEach(t => s += `<line x1="${mid + t * sc}" x2="${mid + t * sc}" y1="0" y2="${rows.length * rh}" class="${t ? 'gl' : 'ax'}"/><text x="${mid + t * sc}" y="${rows.length * rh + 12}" text-anchor="middle">${+t.toFixed(2)}</text>`);
  rows.forEach((r, i) => {
    const yy = i * rh + rh / 2, lab = r.label.length > 14 ? r.label.slice(0, 13) + '…' : r.label;
    s += `<text x="${pl - 6}" y="${yy + 3}" text-anchor="end" class="lab">${esc(r.tag)} ${esc(lab)}</text>`;
    if (isNum(r.lo)) s += `<line x1="${mid + r.lo * sc}" x2="${mid + r.hi * sc}" y1="${yy}" y2="${yy}" class="ci"/>`;
    s += `<rect data-tip="${esc(r.label)}：β=${f(r.b, 2)}${isNum(r.lo) ? `（95%区間 ${f(r.lo, 2)}〜${f(r.hi, 2)}）` : ''} VIF ${f(r.vif, 1)}" x="${Math.min(mid, mid + r.b * sc)}" y="${yy - 6}" width="${Math.max(1, Math.abs(r.b * sc))}" height="12" fill="${r.b >= 0 ? 'var(--dpos)' : 'var(--dneg)'}"/>`;
    if (r.vif > 5) s += `<text x="${w - 2}" y="${yy + 3}" text-anchor="end" class="warnt">VIF ${r.vif > 99 ? '99+' : r.vif.toFixed(0)}</text>`;
  });
  return s + '</svg>';
}

// ラグごとの相関（棒＋区間）
export function lagChart(rows, { w = 320, h = 130, unitLabel = '日' } = {}) {
  const pl = 30, pr = 6, pt = 8, pb = 20, iw = w - pl - pr, ih = h - pt - pb, y = v => pt + ih * (1 - (v + 1) / 2);
  let s = `<svg class="ch" viewBox="0 0 ${w} ${h}">`;
  [-1, -0.5, 0, 0.5, 1].forEach(t => s += `<line x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}" class="${t ? 'gl' : 'ax'}"/><text x="${pl - 4}" y="${y(t) + 3}" text-anchor="end">${t}</text>`);
  const bw = Math.min(26, iw / rows.length - 10);
  rows.forEach((r, i) => {
    const x = pl + iw * ((i + 0.5) / rows.length);
    if (r.ci) s += `<line x1="${x}" x2="${x}" y1="${y(r.ci[1])}" y2="${y(r.ci[0])}" class="ci"/>`;
    if (isNum(r.r)) s += `<rect data-tip="${r.lag}${unitLabel}後：r=${f(r.r, 2)}${r.ci ? `（区間 ${f(r.ci[0], 2)}〜${f(r.ci[1], 2)}）` : ''} n=${r.n}" x="${x - bw / 2}" y="${Math.min(y(r.r), y(0))}" width="${bw}" height="${Math.abs(y(r.r) - y(0))}" fill="${r.r >= 0 ? 'var(--dpos)' : 'var(--dneg)'}"/>`;
    s += `<text x="${x}" y="${h - 5}" text-anchor="middle">${r.lag}${unitLabel}後</text>`;
  });
  return s + '</svg>';
}
