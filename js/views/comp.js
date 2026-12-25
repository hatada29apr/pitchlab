// 体組成の推移と目標。体重・体脂肪率から除脂肪量と FFMI を計算し、週ごとのグラフ・表・CSV で出す。
// 除脂肪量 FFM = 体重 ×（1 − 体脂肪率/100）、FFMI = FFM ÷ 身長(m)²、補正FFMI = FFMI ＋ 6.1 ×（1.8 − 身長m）（Kouri ら 1995）
// 目標は kv の goal（{ weight, fat, ffmi }）。予測はしない（今と目標の差を出すだけ）
import { S, KV, setKV } from '../db.js';
import { isNum, ffm, ffmi, addDays, parseYmd, ymd } from '../calc.js';
import { esc, nav, num, fmt, fmtSigned, toast, today, shortDate, download } from '../ui.js';
import { timeChart } from '../charts.js';
import { gl } from '../glossary.js';

export const ffmiNorm = (fi, heightCm) => (isNum(fi) && isNum(heightCm) ? fi + 6.1 * (1.8 - heightCm / 100) : null);
// 日ごとに1件（朝を優先。分析と同じ選び方）
export function compRows(h = KV.heightCm) {
  const pick = new Map();
  for (const b of S.body) { if (!isNum(b.weight) && !isNum(b.fat)) continue; const c = pick.get(b.date); if (!c || (b.timing === 'am' && c.timing !== 'am')) pick.set(b.date, b); }
  return [...pick.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).map(b => {
    const f = ffm(b.weight, b.fat), fi = ffmi(f, h);
    return { date: b.date, weight: isNum(b.weight) ? b.weight : null, fat: isNum(b.fat) ? b.fat : null, ffm: f, ffmi: fi, norm: ffmiNorm(fi, h) };
  });
}
const monday = s => { const d = parseYmd(s), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return ymd(d); };
const avg = a => { const v = a.filter(isNum); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
const SPANS = [['3m', '3か月', 91], ['1y', '1年', 365], ['all', '全期間', null]];
let span = '1y';
// 体組成の4項目 [キー, 名前, 単位, 小数, 色]
export const METRICS = [['weight', '体重', 'kg', 1, 'var(--c1)'], ['fat', '体脂肪率', '%', 1, 'var(--c2)'], ['ffm', '除脂肪量', 'kg', 1, 'var(--c3)'], ['ffmi', 'FFMI', 'kg/m²', 2, 'var(--c4)']];
// 目標。除脂肪量は FFMI の目標から（無ければ体重・体脂肪率の目標から）
export function goalOf(k, goal = KV.goal || {}, h = KV.heightCm) {
  if (k !== 'ffm') return goal[k];
  const byI = isNum(goal.ffmi) && isNum(h) ? goal.ffmi * (h / 100) ** 2 : null;
  return isNum(byI) ? byI : ffm(goal.weight, goal.fat);
}
// 週ごとの平均（days＝直近何日。null は全期間）
export function weekly(rows, days) {
  const to = today(), from = days ? addDays(to, -days) : rows[0]?.date;
  const inSpan = rows.filter(r => r.date >= (from || to) && r.date <= to), weeks = [];
  if (inSpan.length) for (let w = monday(inSpan[0].date); w <= monday(inSpan.at(-1).date); w = addDays(w, 7)) weeks.push(w);
  return { inSpan, weeks, labels: weeks.map(w => `${w.slice(2, 4)}/${shortDate(w)}`), series: k => weeks.map(w => avg(inSpan.filter(r => monday(r.date) === w).map(r => r[k]))) };
}
// 1項目のグラフ（見出し＋目標の点線）。記録の無い週は線でつなぐ
export function compChart(W, k) {
  const [, title, unit, dec, c] = METRICS.find(m => m[0] === k), gv = goalOf(k), lines = [{ d: W.series(k), c, dots: true, join: true, u: unit }];
  if (isNum(gv)) lines.push({ d: W.weeks.map(() => gv), c: 'var(--ink2)', dash: true, wd: 1.5 });
  return `<div class="hd"><b>${title}</b><span class="muted small">${isNum(gv) ? `点線＝目標 ${fmt(gv, dec)} ${unit}` : '目標なし'}</span></div>${timeChart({ labels: W.labels, lines, zero: false, unit, dec })}`;
}
// ホームに出す1枚（kv.homeComp。'off' で出さない）
export function homeCompCard() {
  const k = KV.homeComp || 'ffmi'; if (k === 'off') return '';
  const rows = compRows(); if (!rows.length) return '<div class="card" id="h-compc"><div class="hd"><b>体組成グラフ</b></div><p class="empty">体重・体脂肪率を記録すると、ここに推移が出ます</p><a class="em" href="#/comp">推移と目標を見る ›</a></div>';
  let W = weekly(rows, 91); if (!W.inSpan.length) W = weekly(rows, null); // 最近3か月に無ければ全期間
  return `<div class="card" id="h-compc">${compChart(W, k)}
    <div class="seg sm mt" id="h-compk">${METRICS.map(([m, l]) => `<button data-hk="${m}" class="${m === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <a class="em" href="#/comp">推移と目標を見る ›</a></div>`;
}

export function view(root) {
  const h = KV.heightCm, goal = KV.goal || {}, rows = compRows(h);
  const last = k => [...rows].reverse().find(r => isNum(r[k]));
  const now = { weight: last('weight'), fat: last('fat'), ffm: last('ffm'), ffmi: last('ffmi') };
  // 目標の体重・体脂肪率から出る除脂肪量と FFMI（目標どうしが食い違っていないかを見る）
  const gFfm = ffm(goal.weight, goal.fat), gFfmiCalc = ffmi(gFfm, h), gFfmByFfmi = isNum(goal.ffmi) && isNum(h) ? goal.ffmi * (h / 100) ** 2 : null;

  // 週ごとの平均（記録の無い週は線でつなぐ）
  const sp = SPANS.find(s => s[0] === span), W = weekly(rows, sp[2]), inSpan = W.inSpan;
  const diff = (k, g, unit, dec = 1) => (isNum(now[k]?.[k]) && isNum(g) ? `<span class="num">${fmtSigned(g - now[k][k], dec)} ${unit}</span>` : '<span class="muted">—</span>');
  const row = (label, k, g, unit, dec = 1) => `<tr><th>${label}</th><td class="num">${isNum(now[k]?.[k]) ? fmt(now[k][k], dec) : '—'}</td><td class="num">${isNum(g) ? fmt(g, dec) : '—'}</td><td>${diff(k, g, unit, dec)}</td></tr>`;
  const list = [...rows].reverse();

  root.innerHTML = `${nav('Body', '体組成の推移と目標', '', '#/', 'body')}
  <div class="body">
    ${isNum(h) ? '' : '<div class="card edge"><b>身長を入れてください</b><p class="note">除脂肪量指数（FFMI）の計算に使います。</p></div>'}
    <div class="card edge" id="cp-goal"><div class="hd"><b>いまと目標</b><span class="muted small">${now.weight ? `最新 ${shortDate(now.weight.date)}` : '記録なし'}</span></div>
      <table class="cptab"><tr><th></th><th>いま</th><th>目標</th><th>目標まで</th></tr>
        ${row('体重 kg', 'weight', goal.weight, 'kg')}${row(`${gl('体脂肪')} %`, 'fat', goal.fat, '%')}${row(`${gl('除脂肪量')} kg`, 'ffm', isNum(gFfmByFfmi) ? gFfmByFfmi : gFfm, 'kg')}${row(gl('FFMI'), 'ffmi', goal.ffmi, '', 2)}</table>
      ${isNum(gFfmiCalc) && isNum(goal.ffmi) && Math.abs(gFfmiCalc - goal.ffmi) >= 0.05 ? `<p class="note" id="cp-mismatch">目標の体重 ${fmt(goal.weight)}kg・体脂肪率 ${fmt(goal.fat)}% から計算すると FFMI は ${fmt(gFfmiCalc, 2)}（身長 ${fmt(h)}cm）。目標の FFMI ${fmt(goal.ffmi, 2)} とは ${fmtSigned(goal.ffmi - gFfmiCalc, 2)} ずれています。除脂肪量の目標は FFMI の目標から計算しています</p>` : ''}
      <div class="grid3 mt">
        <label class="fld"><span class="cap">目標 体重 kg</span><input class="inp num" id="cp-gw" inputmode="decimal" value="${goal.weight ?? ''}"></label>
        <label class="fld"><span class="cap">目標 体脂肪 %</span><input class="inp num" id="cp-gf" inputmode="decimal" value="${goal.fat ?? ''}"></label>
        <label class="fld"><span class="cap">目標 FFMI</span><input class="inp num" id="cp-gi" inputmode="decimal" value="${goal.ffmi ?? ''}"></label>
      </div>
      <label class="fld"><span class="cap">身長 cm（FFMI の計算に使う）</span><input class="inp num" id="cp-h" inputmode="decimal" value="${h ?? ''}"></label>
      <p class="note">${gl('除脂肪量')}＝体重×（1−体脂肪率÷100）。${gl('FFMI')}＝除脂肪量÷身長(m)²。目標は空欄にすると消えます。数字は差を出すだけで、いつ届くかの予測はしません。</p>
    </div>
    <div class="seg" id="cp-span">${SPANS.map(([k, l]) => `<button data-span="${k}" class="${k === span ? 'on' : ''}">${l}</button>`).join('')}</div>
    <p class="note">週ごとの平均。記録の無い週は線でつないでいます（点が実際に記録のある週）。</p>
    ${inSpan.length ? METRICS.map(m => `<div class="card">${compChart(W, m[0])}</div>`).join('') : '<p class="empty">この期間の体組成の記録がありません</p>'}
    <div class="card"><div class="hd"><b>ホームに出すグラフ</b></div><div class="seg sm" id="cp-home">${[...METRICS.map(m => [m[0], m[1]]), ['off', '出さない']].map(([m, l]) => `<button data-hk="${m}" class="${m === (KV.homeComp || 'ffmi') ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="card" id="cp-list"><div class="hd"><b>記録の一覧</b><button class="em" id="cp-csv">CSV で書き出す</button></div>
      <div class="tblwrap"><table class="cptab"><tr><th>日付</th><th>体重</th><th>体脂肪</th><th>除脂肪量</th><th>FFMI</th><th>${gl('補正FFMI', '補正')}</th></tr>
        ${list.slice(0, 60).map(r => `<tr><td>${r.date.slice(2).replace(/-/g, '/')}</td><td class="num">${fmt(r.weight)}</td><td class="num">${fmt(r.fat)}</td><td class="num">${fmt(r.ffm)}</td><td class="num">${fmt(r.ffmi, 2)}</td><td class="num">${fmt(r.norm, 2)}</td></tr>`).join('')}</table></div>
      ${list.length > 60 ? `<p class="note">新しい 60 件を表示（全 ${list.length} 件は CSV に入ります）</p>` : ''}
    </div>
  </div>`;

  const rerender = () => window.dispatchEvent(new Event('pl:rerender'));
  const saveGoal = async () => {
    const g = { weight: num(root.querySelector('#cp-gw').value), fat: num(root.querySelector('#cp-gf').value), ffmi: num(root.querySelector('#cp-gi').value) };
    if (isNum(g.weight) && (g.weight < 30 || g.weight > 200)) { toast('体重は 30〜200 kg で'); return; }
    if (isNum(g.fat) && (g.fat < 3 || g.fat > 60)) { toast('体脂肪率は 3〜60 % で'); return; }
    if (isNum(g.ffmi) && (g.ffmi < 10 || g.ffmi > 40)) { toast('FFMI は 10〜40 で'); return; }
    await setKV('goal', g); toast('目標を保存しました'); rerender();
  };
  for (const id of ['#cp-gw', '#cp-gf', '#cp-gi']) root.querySelector(id).addEventListener('change', saveGoal);
  root.querySelector('#cp-h').addEventListener('change', async e => {
    const v = num(e.target.value); if (!isNum(v) || v < 120 || v > 230) { toast('身長は 120〜230 cm で'); e.target.value = h ?? ''; return; }
    await setKV('heightCm', v); toast(`身長を ${v} cm にしました`); rerender();
  });
  root.querySelector('#cp-home').onclick = async e => { const b = e.target.closest('[data-hk]'); if (!b) return; await setKV('homeComp', b.dataset.hk); toast(b.dataset.hk === 'off' ? 'ホームのグラフを消しました' : `ホームに「${b.textContent}」を出します`); rerender(); };
  root.querySelector('#cp-span').onclick = e => { const b = e.target.closest('[data-span]'); if (b) { span = b.dataset.span; rerender(); } };
  root.querySelector('#cp-csv').onclick = () => {
    const f2 = (v, d) => (isNum(v) ? v.toFixed(d) : '');
    const csv = ['日付,体重(kg),体脂肪率(%),除脂肪量(kg),FFMI,補正FFMI', ...rows.map(r => [r.date, f2(r.weight, 1), f2(r.fat, 1), f2(r.ffm, 2), f2(r.ffmi, 2), f2(r.norm, 2)].join(','))].join('\n');
    download(`pitchlab_体組成_${today()}.csv`, '\uFEFF' + csv, 'text/csv');
  };
}
