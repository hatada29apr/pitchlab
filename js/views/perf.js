import { dayHref } from '../mode.js';
import { gl } from '../glossary.js';
import { S, put, del, uid } from '../db.js';
import { isNum, mdc } from '../calc.js';
import { esc, nav, num, toast, confirmSheet, hero, fmt, fmtSigned, jpDate, shortDate, today } from '../ui.js';
import { timeChart } from '../charts.js';
import { VELO_MODES, VELO_LABEL } from '../seed.js';
import { perfLabel } from './day.js';
import { openTestGuide } from './rom.js';

const FIELDS = {
  velo: [['avg', '平均 km/h', 'decimal'], ['max', '最高 km/h', 'decimal'], ['count', '測定した球数', 'numeric']],
  cmj: [['cm', '跳躍高 cm', 'decimal'], ['w', 'パワー W（任意）', 'decimal'], ['wkg', 'W/kg（任意）', 'decimal']],
  grip: [['T', '投球側 kg', 'decimal'], ['N', '反対側 kg', 'decimal']],
  bj: [['a1', '1回目 cm', 'decimal'], ['a2', '2回目 cm', 'decimal']],
  mb: [['T1', '投球方向 1回目 m', 'decimal'], ['T2', '投球方向 2回目 m', 'decimal'], ['N1', '反対方向 1回目 m', 'decimal'], ['N2', '反対方向 2回目 m', 'decimal']],
  er: [['T1', '投球側 1回目 kg', 'decimal'], ['N1', '反対側 1回目 kg', 'decimal'], ['T2', '投球側 2回目 kg', 'decimal'], ['N2', '反対側 2回目 kg', 'decimal'], ['T3', '投球側 3回目 kg', 'decimal'], ['N3', '反対側 3回目 kg', 'decimal']],
  game: [['ip', '投球回', 'decimal']],
  metric: [['value', '値', 'decimal']],
};

// 測り方の図があるテスト。各回の値から、記録に使う値を計算する（範囲は書き間違いを止めるためのもの）
const TEST = { bj: { max: 400, min: 30, use: 'よいほう' }, mb: { max: 40, min: 0.5, use: '平均' }, er: { max: 80, min: 0.5, use: '平均' } };
// 決まった回数がそろったときだけ計算する。1回だけの値を平均の記録と混ぜると、判定がずれる
const avg = a => (a.every(isNum) ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(1) : null);
export function calcTest(r) {
  if (r.kind === 'bj') { return { cm: isNum(r.a1) && isNum(r.a2) ? Math.max(r.a1, r.a2) : null }; }
  if (r.kind === 'mb') return { T: avg([r.T1, r.T2]), N: avg([r.N1, r.N2]) };
  return { T: avg([r.T1, r.T2, r.T3]), N: avg([r.N1, r.N2, r.N3]) };
}
export function edit(root, params) {
  const isNew = params[0] === 'new';
  const rec = isNew ? { id: uid('p'), date: params[1], kind: params[2], mode: 'mound', note: '', ...(params[2] === 'mb' ? { kg: [...S.perf].reverse().find(p => p.kind === 'mb')?.kg ?? 5 } : {}) } : structuredClone(S.perf.find(p => p.id === params[0]) || {});
  if (!rec.id || !FIELDS[rec.kind]) { root.innerHTML = '<p class="empty">記録が見つかりません</p>'; return; }
  if (rec.kind === 'metric' && !rec.metricId) rec.metricId = S.metrics[0]?.id;
  const render = () => {
    root.innerHTML = `${nav('Result', `${jpDate(rec.date)} ・ ${esc(perfLabel(rec))}`, `<button class="act" id="p-save">保存</button>`, dayHref(rec.date))}
    <div class="body">
      ${rec.kind === 'velo' ? `<div class="seg" id="p-mode">${VELO_MODES.map(([k, l]) => `<button data-m="${k}" class="${rec.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
      ${rec.kind === 'metric' ? (S.metrics.length ? `<label class="fld"><span class="cap">項目</span><select class="inp" id="p-metric">${S.metrics.map(m => `<option value="${m.id}" ${m.id === rec.metricId ? 'selected' : ''}>${esc(m.name)}（${esc(m.unit || '')}）</option>`).join('')}</select></label>` : '<p class="empty">自分の項目がまだありません。設定で追加してください。</p><a class="btn2" href="#/settings">設定へ</a>') : ''}
      <div class="card edge"><div class="grid2">${FIELDS[rec.kind].map(([k, l, im]) => `<label class="fld"><span class="cap">${l}</span><input class="inp num big" data-k="${k}" inputmode="${im}" value="${rec[k] ?? ''}"></label>`).join('')}</div></div>
      ${TEST[rec.kind] ? `${rec.kind === 'mb' ? `<label class="fld"><span class="cap">ボールの重さ kg（重要管理項目の判定に使うのは5kgだけ）</span><input class="inp num" data-k="kg" inputmode="decimal" value="${rec.kg ?? ''}"></label>` : ''}<p class="note"><b id="p-calc"></b></p><button class="btn2" id="p-guide">測り方の図を見る</button><p class="note">${rec.kind === 'er' ? 3 : 2}回分がそろうと、${TEST[rec.kind].use}を記録に使います。痛みが出たら中止してください。</p>` : ''}
      ${rec.kind === 'velo' ? '<p class="note">同じ機器・同じ距離・同じ球種で測る。平均は全球の平均（最高は球数が多いほど高く出やすいので、主な指標は平均）。</p>' : ''}
      ${rec.kind === 'grip' ? '<p class="note">肩内転・肘90°・前腕中間位など肢位を毎回そろえ、左右3回ずつ測って最大値を入れる。</p>' : ''}
      <label class="fld"><span class="cap">メモ（機器・条件など）</span><textarea class="inp" id="p-note" rows="2">${esc(rec.note || '')}</textarea></label>
      ${isNew ? '' : '<button class="btn2 danger-t" id="p-del">削除</button>'}
    </div>`;
    root.querySelector('#p-mode')?.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; read(); rec.mode = b.dataset.m; render(); });
    root.querySelector('#p-metric')?.addEventListener('change', e => { rec.metricId = e.target.value; });
    root.querySelector('#p-guide')?.addEventListener('click', () => openTestGuide(rec.kind));
    if (TEST[rec.kind]) { const up = () => { read(); const c = calcTest(rec); root.querySelector('#p-calc').textContent = rec.kind === 'bj' ? `記録：${c.cm ?? '—'} cm` : `記録：${rec.kind === 'mb' ? '投球方向' : '投球側'} ${c.T ?? '—'} ・ ${rec.kind === 'mb' ? '反対方向' : '反対側'} ${c.N ?? '—'} ${rec.kind === 'mb' ? 'm' : 'kg'}`; }; root.querySelectorAll('[data-k]').forEach(i => i.addEventListener('input', up)); up(); }
    root.querySelector('#p-save').onclick = async () => {
      read(); const vals = FIELDS[rec.kind].map(([k]) => rec[k]);
      if (!vals.some(isNum)) { toast('数値を入れてください'); return; }
      const T = TEST[rec.kind];
      if (T) {
        if (vals.some(v => isNum(v) && (v < T.min || v > T.max))) { toast('値を確かめてください'); return; }
        if (rec.kind === 'mb' && !(rec.kg > 0 && rec.kg <= 20)) { toast('ボールの重さを入れてください'); return; }
        const c = calcTest(rec); if (!Object.values(c).some(isNum)) { toast(`${rec.kind === 'er' ? 3 : 2}回分を入れてください`); return; }
        Object.assign(rec, c);
      }
      if (rec.kind === 'metric' && !rec.metricId) { toast('項目を選んでください'); return; }
      if (rec.kind === 'velo' && isNum(rec.avg) && isNum(rec.max) && rec.max < rec.avg) { toast('最高が平均より小さくなっています'); return; }
      rec.ts = rec.ts || Date.now(); delete rec.demo; await put('perf', rec); toast('保存しました'); location.hash = dayHref(rec.date);
    };
    root.querySelector('#p-del')?.addEventListener('click', async () => { if (await confirmSheet('この記録を削除しますか', '元に戻せません。', { ok: '削除する', danger: true })) { await del('perf', rec.id); location.hash = dayHref(rec.date); } });
  };
  const read = () => { root.querySelectorAll('[data-k]').forEach(i => { rec[i.dataset.k] = num(i.value); }); rec.note = root.querySelector('#p-note')?.value.trim() || ''; };
  render();
}

// 球速の推移
export function velo(root, params) {
  const have = VELO_MODES.filter(([k]) => S.perf.some(p => p.kind === 'velo' && p.mode === k));
  const mode = params[0] || have[0]?.[0] || 'mound';
  const list = S.perf.filter(p => p.kind === 'velo' && p.mode === mode).slice(-24);
  const last = [...list].reverse().find(p => isNum(p.avg)), m = mdc(list.filter(p => isNum(p.avg)).slice(-8).map(p => p.avg)); // 最高だけの記録は平均の基準にしない
  root.innerHTML = `${hero('hero_pitch.jpg', `${last ? fmt(last.avg) : '—'}<span class="u"> KM/H</span>`, `平均球速（${VELO_LABEL[mode]}）・ ${last ? jpDate(last.date) : '記録なし'}`, 'sm')}
  <div class="body">
    <div class="seg">${VELO_MODES.map(([k, l]) => `<a href="#/velo/${k}" class="${k === mode ? 'on' : ''}">${l}</a>`).join('')}</div>
    <div class="kpis"><div><div class="cap">${gl('平均球速', '平均')}</div><div class="v disp num">${fmt(last?.avg)}</div></div><div><div class="cap">最高</div><div class="v disp num">${fmt(last?.max)}</div></div><div><div class="cap">${gl('典型誤差', 'MDC95（TE から算出）')}</div><div class="v disp num">${m ? fmt(m.mdc95) : '—'}</div><div class="d n">${m ? `直近${m.n}回から` : '3回以上で表示'}</div></div></div>
    <div class="card"><div class="hd"><b>平均（主）と最高</b><em>${list.length} 回</em></div>
      ${list.length ? timeChart({ h: 150, labels: list.map(p => shortDate(p.date)), lines: [{ d: list.map(p => p.avg ?? null), c: 'var(--brand)', dots: 1, wd: 2.5, u: 'km/h（平均）' }, { d: list.map(p => p.max ?? null), c: 'var(--ink2)', dash: 1, dots: 1, u: 'km/h（最高）' }], band: m && last ? [last.avg - m.mdc95, last.avg + m.mdc95] : null, zero: false, unit: 'km/h' }) +
        '<div class="legend"><span><i style="--cc:var(--brand)"></i>平均</span><span><i style="--cc:var(--ink2)"></i>最高（点線）</span><span><i class="sq" style="--cc:var(--brand);opacity:.2"></i>直近の平均 ± MDC95</span></div>' : '<p class="empty">まだ記録がありません</p>'}
      <p class="note">帯（直近の平均 ± MDC95）の外に出たら、測定誤差を超えた変化の可能性が高い。帯の中なら誤差の範囲。MDC95 ＝ 1.96 × √2 × 典型誤差（TE）。TE は連続して測った回どうしの差から求めた暫定値。</p></div>
    <div class="card">${[...list].reverse().map((p, i, a) => { const prev = a[i + 1]; return `<a class="row link" href="#/perf/${p.id}"><span>${shortDate(p.date)}${p.note ? ` <span class="muted small">${esc(p.note)}</span>` : ''}</span><span class="num muted">平均 ${fmt(p.avg)}${prev && isNum(p.avg) && isNum(prev.avg) ? ` (${fmtSigned(p.avg - prev.avg)})` : ''} ・ 最高 ${fmt(p.max)}${isNum(p.count) ? ` ・ ${p.count}球` : ''}</span></a>`; }).join('') || '<p class="empty">—</p>'}</div>
    <a class="btn" href="#/perf/new/${today()}/velo">＋ 今日の球速を記録</a>
  </div>`;
}
