import { dayHref, isEasy } from '../mode.js';
import { S, KV, profile, setKV } from '../db.js';
import { gl } from '../glossary.js';
import { isNum, isoWeek, addDays, ewma, acwrEwma, daysBetween } from '../calc.js';
import { esc, fmt, fmtSigned, hero, today, jpDate, shortDate, icon } from '../ui.js';
import { timeChart } from '../charts.js';
import { bodyTable, bodyOn, bodyZ } from './common.js';
import { getVars } from '../state.js';
import { renderCompact } from './lab.js';
import { VELO_LABEL } from '../seed.js';
import { homeCompCard } from './comp.js';

// 直近の球速セッション（マウンド優先）と、その 4 週前に最も近いセッション
export function latestVelo(mode) {
  const list = S.perf.filter(p => p.kind === 'velo' && isNum(p.avg) && (!mode || p.mode === mode));
  if (!list.length) return null;
  const last = list[list.length - 1], same = list.filter(p => p.mode === last.mode);
  const ref = [...same].reverse().find(p => p.date <= addDays(last.date, -28) && p.date >= addDays(last.date, -56)); // 古すぎる測定とは比べない
  return { last, ref, delta: ref ? last.avg - ref.avg : null, weeks: ref ? Math.round(daysBetween(ref.date, last.date) / 7) : null };
}

// z スコアを言葉で（z の大きさ。良い悪いの判定はしない）
// ACWR を言葉で（記述のみ。危険・安全の判定はしない）
const loadWord = a => a < 0.8 ? '平常より低い' : a <= 1.3 ? '平常域' : a <= 1.5 ? '平常より高い' : '平常よりかなり高い';
const zWord = z => { const a = Math.abs(z), d = z > 0 ? '高め' : '低め'; return a < 1 ? '平常域' : a < 2 ? d : `かなり${d}`; };
// バックアップの声かけ：自分の記録が 7 日分以上あり、最後の書き出しから 30 日以上（一度も無い場合を含む）
function backupDue() {
  const days = new Set([...S.days, ...S.body, ...S.entries, ...S.perf, ...S.rom].filter(r => !r.demo).map(r => r.date)).size;
  if (days < 7) return '';
  if (!KV.lastExport) return 'まだバックアップがありません';
  const n = daysBetween(KV.lastExport, today());
  return n >= 30 ? `最後のバックアップから ${n} 日たちました` : '';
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
  const L7 = L.slice(-7).filter(isNum), sum7 = L7.reduce((a, b) => a + b, 0), last = idx.get(t) ?? dates.length - 1, acw = ac[last];
  const body = bodyOn(t), z = bodyZ(body)[0];
  const pins = S.views.filter(x => x.pinned);
  const empty = !first, easy = isEasy();
  const zw = z ? zWord(z.z) : '';
  const bk = backupDue();
  // はじめの3ステップ（かんたんモード）。記録・確認・分析を1回ずつ試すと消える。× でも消せる
  const tour = KV.tour || {}, own = [...S.days, ...S.body, ...S.entries].some(r => !r.demo);
  const steps = [[own, '記録する', '下の <b>＋</b> を押して、今日の練習と体の状態を付ける', dayHref(t)], [!!tour.cal, '見る', '<b>カレンダー</b>で日を押して、付けた中身を見る', '#/cal'], [!!tour.lab, '分析する', '<b>分析</b>で「知りたいこと」を1つ押す', '#/lab']];
  const showTour = easy && !tour.closed && !steps.every(x => x[0]);

  root.innerHTML = `
  ${hero('hero_pitch.jpg', `Week <b>${wk}</b>`, `${easy ? `今年の第${+wk}週 ・ ` : ''}${jpDate(t)}${dayN ? ` ・ 記録 ${dayN}日目` : ''}`)}
  <div class="body">
    ${showTour ? `<div class="card edge" id="h-tour"><div class="hd"><b>はじめの3ステップ</b><button class="iconbtn sm" id="h-tour-x" aria-label="閉じる">${icon('x')}</button></div>
      ${steps.map(([ok, t1, d, href], i) => `<a class="tstep ${ok ? 'ok' : ''}" href="${href}"><i class="disp">${ok ? '✓' : i + 1}</i><span><b>${t1}</b><span class="muted small">${d}</span></span></a>`).join('')}
      <p class="note">迷ったら、どの画面でも右上の <b>?</b> で、その画面の使い方が出ます。点線の言葉は押すと意味が出ます。</p></div>` : ''}
    ${empty && !easy ? `<div class="card edge"><b>はじめに</b><p class="note">下の「今日を記録」から、練習・体の状態・メニューの3つを押していくだけで始められます。身長と投球側は設定から入れておくと、体組成と可動域の左右が正しく出ます。</p><div class="btnrow"><a class="btn" href="${dayHref(t)}">今日を記録</a><a class="btn2" href="#/settings">設定</a></div></div>` : ''}
    ${bk ? `<div class="card edge" id="h-backup"><b>${bk}</b><p class="note">記録はこの iPhone の中にだけあります。機種変更・アプリの削除に備えて、ファイルに書き出しておきましょう。</p><a class="btn2" href="#/settings/backup">バックアップする</a></div>` : ''}
    <div class="kpis">
      <a href="#/velo" id="k-velo"><div class="cap">${gl('平均球速', '球速（平均）')}</div><div class="v disp num">${v ? fmt(v.last.avg) : '—'}<small>km/h</small></div><div class="d ${v && isNum(v.delta) && v.delta < 0 ? 'n' : ''} num">${v ? (isNum(v.delta) ? `${v.weeks}週前比 ${fmtSigned(v.delta)}` : esc(VELO_LABEL[v.last.mode]) + ' ・ ' + shortDate(v.last.date)) : '記録なし'}</div></a>
      <a href="#/lab" id="k-load"><div class="cap">7日の${gl('sRPE')}</div><div class="v disp num">${sv && L7.length ? Math.round(sum7).toLocaleString() : '—'}</div><div class="d n num">${!L7.length ? (sv ? 'この7日は記録なし' : '記録なし') : isNum(acw) ? (easy ? `${loadWord(acw)}（${gl('ACWR')} ${acw.toFixed(2)}）` : `AU ・ ACWR ${acw.toFixed(2)}`) : (easy ? '時間×RPE' : 'AU')}</div></a>
      <a href="${dayHref(t)}" id="k-z"><div class="cap">${gl('zスコア')}</div>${easy ? `<div class="v w">${z ? zw : '—'}</div>` : `<div class="v disp num">${z ? fmtSigned(z.z) : '—'}<small>${z ? 'SD' : ''}</small></div>`}<div class="d n">${z ? esc(z.label) : body ? '比べる記録が足りません' : '今日の入力待ち'}</div></a>
    </div>
    <div class="card"><div class="hd"><b>体の状態</b><a class="em" href="${easy ? dayHref(t) : `#/body/${t}/${body?.timing || 'post'}`}">${body ? (body.timing === 'am' ? '朝' : '練習後') + ' ・ 編集' : '入力する'}</a></div>
      ${body ? bodyTable(body.parts, { two: true }) : '<p class="empty">今日はまだ入力がありません</p>'}
      <a class="row link" href="#/comp" id="h-comp"><span><b>体組成の推移と目標</b><br><span class="muted small">体重・体脂肪率・除脂肪量・FFMI のグラフ</span></span><span class="muted">›</span></a>
      ${z ? `<div class="note">${easy ? `${esc(z.label)} ${z.x} は${zw}（直前28日・${gl('n')} = ${z.n}と比べた${gl('zスコア')}）` : `${esc(z.label)} ${z.x} は、直前28日（${z.n}件）の平均から ${fmtSigned(z.z)} SD`}</div>` : ''}</div>
    ${homeCompCard()}
    <div class="card"><div class="hd"><b>${gl('sRPE')} 28日</b><em>${easy ? '時間×RPE（AU）' : 'sRPE'}</em></div>
      ${sv ? timeChart({ h: 110, labels: d28.map(shortDate), bars: L, lines: [{ d: d28.map(d => (idx.has(d) && e7[idx.get(d)].warm ? e7[idx.get(d)].v : null)), c: 'var(--brand)' }, { d: d28.map(d => (idx.has(d) && e28[idx.get(d)].warm ? e28[idx.get(d)].v : null)), c: 'var(--ink2)', dash: 1 }], unit: 'AU', dec: 0 }) + `<div class="legend"><span><i class="sq" style="--cc:var(--c1)"></i>日</span><span><i style="--cc:var(--brand)"></i>${gl('急性負荷', '急性負荷（7日平均）')}</span><span><i style="--cc:var(--ink2)"></i>${gl('慢性負荷', '慢性負荷（28日平均）')}（点線）</span></div>` : '<p class="empty">練習時間と RPE を入れると、ここに sRPE が出ます</p>'}
    </div>
    ${pins.map(p => `<div class="card pin"><div class="hd"><b>${icon('pin', 'sm')} ${esc(p.name)}</b><a class="em" href="#/lab?v=${encodeURIComponent(p.id)}">開く</a></div>${renderCompact(p.cfg)}</div>`).join('')}
    <div class="btnrow"><a class="btn" href="${dayHref(t)}" id="go-today">今日を記録</a>${easy ? '' : `<a class="btn2" href="#/body/${t}/post">体の状態</a>`}</div>
  </div>`;
  root.querySelector('#h-compk')?.addEventListener('click', async e => { const b = e.target.closest('[data-hk]'); if (!b) return; await setKV('homeComp', b.dataset.hk); dispatchEvent(new Event('pl:rerender')); });
  root.querySelector('#h-tour-x')?.addEventListener('click', async () => { await setKV('tour', { ...(KV.tour || {}), closed: true }); dispatchEvent(new Event('pl:rerender')); });
}
