import { S, KV, profile } from '../db.js';
import { isNum, isoWeek, addDays, ewma, acwrEwma, daysBetween } from '../calc.js';
import { esc, fmt, fmtSigned, hero, today, jpDate, shortDate, icon } from '../ui.js';
import { timeChart } from '../charts.js';
import { bodyTable, bodyOn, bodyZ } from './common.js';
import { getVars } from '../state.js';
import { renderCompact } from './lab.js';
import { VELO_LABEL } from '../seed.js';

// 直近の球速セッション（マウンド優先）と、その 4 週前に最も近いセッション
export function latestVelo(mode) {
  const list = S.perf.filter(p => p.kind === 'velo' && isNum(p.avg) && (!mode || p.mode === mode));
  if (!list.length) return null;
  const last = list[list.length - 1], same = list.filter(p => p.mode === last.mode);
  const ref = [...same].reverse().find(p => p.date <= addDays(last.date, -28) && p.date >= addDays(last.date, -56)); // 古すぎる測定とは比べない
  return { last, ref, delta: ref ? last.avg - ref.avg : null };
}

export function view(root) {
  const t = today(), wk = isoWeek(t).split('-W')[1];
  const first = [S.entries, S.days, S.body, S.perf, S.rom].flat().map(r => r.date).sort()[0];
  const dayN = first ? daysBetween(first, t) + 1 : null;
  const v = latestVelo('mound') || latestVelo();
  // 負荷（sRPE）28 日
  const { byKey, dates } = getVars(), sv = byKey.get('L:srpe');
  const d28 = Array.from({ length: 28 }, (_, i) => addDays(t, i - 27));
  const ser = sv ? dates.map(d => sv.map.get(d) ?? null) : [];
  const e7 = ewma(ser, 7), e28 = ewma(ser, 28), ac = acwrEwma(ser), idx = new Map(dates.map((d, i) => [d, i]));
  const L = d28.map(d => (sv ? sv.map.get(d) ?? null : null));
  const sum7 = L.slice(-7).filter(isNum).reduce((a, b) => a + b, 0), last = idx.get(t) ?? dates.length - 1, acw = ac[last];
  const body = bodyOn(t), z = bodyZ(body)[0];
  const pins = S.views.filter(x => x.pinned);
  const empty = !first;

  root.innerHTML = `
  ${hero('hero_pitch.jpg', `Week <b>${wk}</b>`, `${jpDate(t)}${dayN ? ` ・ 記録 ${dayN}日目` : ''}`)}
  <div class="body">
    ${empty ? `<div class="card edge"><b>はじめに</b><p class="note">設定で身長と投球側を入れると、FFMI と可動域の左右が正しく出ます。記録が溜まる前に分析を試したい場合は、設定の「お試しデータ」を使ってください（あとで一括で消せます）。</p><div class="btnrow"><a class="btn" href="#/day/${t}">今日を記録</a><a class="btn2" href="#/settings">設定</a></div></div>` : ''}
    <div class="kpis">
      <a href="#/velo" id="k-velo"><div class="cap">Velo avg</div><div class="v disp num">${v ? fmt(v.last.avg) : '—'}<small>km/h</small></div><div class="d ${v && isNum(v.delta) && v.delta < 0 ? 'n' : ''} num">${v ? (isNum(v.delta) ? `4週前比 ${fmtSigned(v.delta)}` : esc(VELO_LABEL[v.last.mode]) + ' ・ ' + shortDate(v.last.date)) : '記録なし'}</div></a>
      <a href="#/lab" id="k-load"><div class="cap">Load 7d</div><div class="v disp num">${sv ? Math.round(sum7).toLocaleString() : '—'}</div><div class="d n num">AU${isNum(acw) ? ` ・ ACWR ${acw.toFixed(2)}` : ''}</div></a>
      <a href="#/day/${t}" id="k-z"><div class="cap">vs 普段</div><div class="v disp num">${z ? fmtSigned(z.z) : '—'}<small>${z ? 'SD' : ''}</small></div><div class="d n">${z ? esc(z.label) : '基準データ待ち'}</div></a>
    </div>
    <div class="card"><div class="hd"><b>体の状態</b><a class="em" href="#/body/${t}/${body?.timing || 'post'}">${body ? (body.timing === 'am' ? '朝' : '練習後') + ' ・ 編集' : '入力する'}</a></div>
      ${body ? bodyTable(body.parts, { two: true }) : '<p class="empty">今日はまだ入力がありません</p>'}
      ${z ? `<div class="note">${esc(z.label)} ${z.x} は、直前28日（${z.n}件）の平均から ${fmtSigned(z.z)} SD</div>` : ''}</div>
    <div class="card"><div class="hd"><b>負荷 28日</b><em>sRPE</em></div>
      ${sv ? timeChart({ h: 110, labels: d28.map(shortDate), bars: L, lines: [{ d: d28.map(d => (idx.has(d) && e7[idx.get(d)].warm ? e7[idx.get(d)].v : null)), c: 'var(--brand)' }, { d: d28.map(d => (idx.has(d) && e28[idx.get(d)].warm ? e28[idx.get(d)].v : null)), c: 'var(--ink2)', dash: 1 }], unit: 'AU', dec: 0 }) + '<div class="legend"><span><i class="sq" style="--cc:var(--c1)"></i>日</span><span><i style="--cc:var(--brand)"></i>7日 EWMA</span><span><i style="--cc:var(--ink2)"></i>28日 EWMA（点線）</span></div>' : '<p class="empty">練習時間と RPE を入れると、ここに負荷が出ます</p>'}
    </div>
    ${pins.map(p => `<div class="card pin"><div class="hd"><b>${icon('pin', 'sm')} ${esc(p.name)}</b><a class="em" href="#/lab?v=${encodeURIComponent(p.id)}">開く</a></div>${renderCompact(p.cfg)}</div>`).join('')}
    <div class="btnrow"><a class="btn" href="#/day/${t}" id="go-today">今日を記録</a><a class="btn2" href="#/body/${t}/post">体の状態</a></div>
  </div>`;
}
