import { dayHref, isEasy } from '../mode.js';
import { S, KV, profile, setKV, dayOf, menuById } from '../db.js';
import { gl } from '../glossary.js';
import { isNum, isoWeek, addDays, ewma, acwrEwma, daysBetween } from '../calc.js';
import { esc, fmt, fmtSigned, hero, today, jpDate, shortDate, icon, sheet } from '../ui.js';
import { entryStats } from '../vars.js';
import { timeChart } from '../charts.js';
import { bodyTable, bodyOn, bodyZ, catColor } from './common.js';
import { getVars } from '../state.js';
import { renderCompact } from './lab.js';
import { VELO_LABEL } from '../seed.js';
import { homeCompCard } from './comp.js';
import { homeKeyCard } from './keys.js';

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
// ---- ホームのカード：[id, 名前, 説明, 最初から出すか]
export const HOME_CARDS = [
  ['kpis', '数値（球速・7日の sRPE・zスコア）', '3つの数字をひと目で', true],
  ['key', '重要管理項目', '柔らかさと筋力のバランス', true],
  ['today', '今日の記録', '練習・体の状態・メニュー・睡眠が付けてあるか', false],
  ['body', '今日の体の状態', '部位ごとの疲労・張り・痛み', true],
  ['comp', '体組成グラフ', '体重・体脂肪率・除脂肪量・FFMI から1つ', true],
  ['srpe', 'sRPE 28日', '日ごとの負荷と、急性・慢性負荷の線', true],
  ['recent', '最近のトレーニング', '直近3回の中身', false],
  ['best', '★種目の推定MAX', '★を付けた種目の最新と自己ベスト', false],
  ['pins', 'ピン留めした分析', '分析画面でピン留めしたもの', true],
];
// 保存した並び（kv.home＝[{id, on}]）に、あとから増えたカードを最初の設定で足す
export function layout() {
  const saved = Array.isArray(KV.home) ? KV.home.filter(c => HOME_CARDS.some(h => h[0] === c.id)) : [];
  return [...saved, ...HOME_CARDS.filter(h => !saved.some(c => c.id === h[0])).map(h => ({ id: h[0], on: h[3] }))];
}
function todayCard(t) {
  const day = dayOf(t), post = bodyOn(t, 'post') || bodyOn(t, 'am'), n = S.entries.filter(e => e.date === t).length;
  const items = [
    ['練習', day?.rest ? '休養日' : isNum(day?.min) && isNum(day?.rpe) ? `${day.min}分・RPE${day.rpe}` : null],
    ['体の状態', post && Object.values(post.parts || {}).some(o => Object.values(o).some(isNum)) ? '入力済み' : null],
    ['メニュー', day?.rest ? '休養日' : n ? `${n} 件` : null],
    ['睡眠', isNum(day?.sleepH) ? `${day.sleepH} 時間` : null],
    ['体重', isNum(post?.weight) ? `${post.weight} kg` : null],
  ];
  return `<div class="card" id="h-today"><div class="hd"><b>今日の記録</b><a class="em" href="${dayHref(t)}">記録する ›</a></div>
    <div class="tdgrid">${items.map(([l, v]) => `<a href="${dayHref(t)}" class="td ${v ? 'ok' : ''}"><span class="cap">${l}</span><b>${v ? `✓ ${esc(v)}` : 'まだ'}</b></a>`).join('')}</div></div>`;
}
function recentCard() {
  const dates = [...new Set(S.entries.map(e => e.date))].sort().reverse().slice(0, 3);
  return `<div class="card" id="h-recent"><div class="hd"><b>最近のトレーニング</b></div>
    ${dates.map(d => { const es = S.entries.filter(e => e.date === d); return `<a class="row link" href="${dayHref(d)}"><span><b>${shortDate(d)}</b> ${es.map(e => `<span class="bar4" style="--cc:${catColor(menuById(e.menuId)?.catId)}"></span>${esc(menuById(e.menuId)?.name || '（削除）')}`).join(' ')}</span><span class="muted">›</span></a>`; }).join('') || '<p class="empty">まだトレーニングの記録がありません</p>'}</div>`;
}
function bestCard() {
  const favs = S.menus.filter(m => m.fav && !m.hidden && m.type === 'wr');
  const rows = favs.map(m => {
    const es = S.entries.filter(e => e.menuId === m.id).map(e => ({ e, st: entryStats(e, m) })).filter(x => isNum(x.st.e1rm));
    if (!es.length) return `<tr><th>${esc(m.name)}</th><td colspan="2" class="muted">記録なし</td></tr>`;
    const last = es[es.length - 1], best = es.reduce((a, b) => (b.st.e1rm > a.st.e1rm ? b : a));
    return `<tr><th>${esc(m.name)}</th><td class="num">${fmt(last.st.e1rm)}<small> ${shortDate(last.e.date)}</small></td><td class="num">${fmt(best.st.e1rm)}<small> ${shortDate(best.e.date)}</small></td></tr>`;
  });
  return `<div class="card" id="h-best"><div class="hd"><b>★種目の${gl('推定MAX')}</b><a class="em" href="#/menus">★を選ぶ ›</a></div>
    ${rows.length ? `<table class="cptab"><tr><th></th><th>最新 kg</th><th>自己ベスト kg</th></tr>${rows.join('')}</table>` : '<p class="note">メニュー画面で ☆ を付けた筋トレ（重量×回数）の推定MAXがここに出ます。</p>'}</div>`;
}
// 出すものを選ぶ・並べ替えるシート（変えるたびに保存）
function customize() {
  let L = layout();
  const list = () => L.map((c, i) => { const h = HOME_CARDS.find(x => x[0] === c.id); return `<div class="row hlrow"><label class="tgl grow"><input type="checkbox" data-on="${c.id}" ${c.on ? 'checked' : ''}><span><b>${h[1]}</b><br><span class="muted small">${h[2]}</span></span></label><button class="iconbtn sm" data-mv="${i},-1" aria-label="上へ" ${i ? '' : 'disabled'}>${icon('up')}</button><button class="iconbtn sm" data-mv="${i},1" aria-label="下へ" ${i < L.length - 1 ? '' : 'disabled'}>${icon('down')}</button></div>`; }).join('');
  sheet(`<h3 class="sh-t">ホームに出すもの</h3><p class="sh-b">チェックしたものを、この順でホームに出します。</p><div id="hl-list">${list()}</div><button class="btn" data-close>できあがり</button>`, {
    cls: 'tall', onMount: el => {
      const save = async () => { await setKV('home', L); el.querySelector('#hl-list').innerHTML = list(); };
      el.querySelector('#hl-list').addEventListener('change', e => { const c = L.find(x => x.id === e.target.dataset.on); if (c) { c.on = e.target.checked; save(); } });
      el.querySelector('#hl-list').addEventListener('click', e => { const b = e.target.closest('[data-mv]'); if (!b) return; const [i, d] = b.dataset.mv.split(',').map(Number), j = i + d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; save(); });
    },
  }).then(() => dispatchEvent(new Event('pl:rerender')));
}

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

  // ホームのカード。何を出すか・順番は「ホームに出すものを選ぶ」で変えられる（kv.home）
  const CARD = {
    kpis: () => `    <div class="kpis">
      <a href="#/velo" id="k-velo"><div class="cap">${gl('平均球速', '球速（平均）')}</div><div class="v disp num">${v ? fmt(v.last.avg) : '—'}<small>km/h</small></div><div class="d ${v && isNum(v.delta) && v.delta < 0 ? 'n' : ''} num">${v ? (isNum(v.delta) ? `${v.weeks}週前比 ${fmtSigned(v.delta)}` : esc(VELO_LABEL[v.last.mode]) + ' ・ ' + shortDate(v.last.date)) : '記録なし'}</div></a>
      <a href="#/lab" id="k-load"><div class="cap">7日の${gl('sRPE')}</div><div class="v disp num">${sv && L7.length ? Math.round(sum7).toLocaleString() : '—'}</div><div class="d n num">${!L7.length ? (sv ? 'この7日は記録なし' : '記録なし') : isNum(acw) ? (easy ? `${loadWord(acw)}（${gl('ACWR')} ${acw.toFixed(2)}）` : `AU ・ ACWR ${acw.toFixed(2)}`) : (easy ? '時間×RPE' : 'AU')}</div></a>
      <a href="${dayHref(t)}" id="k-z"><div class="cap">${gl('zスコア')}</div>${easy ? `<div class="v w">${z ? zw : '—'}</div>` : `<div class="v disp num">${z ? fmtSigned(z.z) : '—'}<small>${z ? 'SD' : ''}</small></div>`}<div class="d n">${z ? esc(z.label) : body ? '比べる記録が足りません' : '今日の入力待ち'}</div></a>
    </div>`,
    today: () => todayCard(t),
    body: () => `    <div class="card"><div class="hd"><b>体の状態</b><a class="em" href="${easy ? dayHref(t) : `#/body/${t}/${body?.timing || 'post'}`}">${body ? (body.timing === 'am' ? '朝' : '練習後') + ' ・ 編集' : '入力する'}</a></div>
      ${body ? bodyTable(body.parts, { two: true }) : '<p class="empty">今日はまだ入力がありません</p>'}
      </div>`,
    key: () => homeKeyCard(),
    comp: () => homeCompCard(),
    srpe: () => `    <div class="card"><div class="hd"><b>${gl('sRPE')} 28日</b><em>${easy ? '時間×RPE（AU）' : 'sRPE'}</em></div>
      ${sv ? timeChart({ h: 110, labels: d28.map(shortDate), bars: L, lines: [{ d: d28.map(d => (idx.has(d) && e7[idx.get(d)].warm ? e7[idx.get(d)].v : null)), c: 'var(--brand)' }, { d: d28.map(d => (idx.has(d) && e28[idx.get(d)].warm ? e28[idx.get(d)].v : null)), c: 'var(--ink2)', dash: 1 }], unit: 'AU', dec: 0 }) + `<div class="legend"><span><i class="sq" style="--cc:var(--c1)"></i>日</span><span><i style="--cc:var(--brand)"></i>${gl('急性負荷', '急性負荷（7日平均）')}</span><span><i style="--cc:var(--ink2)"></i>${gl('慢性負荷', '慢性負荷（28日平均）')}（点線）</span></div>` : '<p class="empty">練習時間と RPE を入れると、ここに sRPE が出ます</p>'}
    </div>`,
    recent: () => recentCard(),
    best: () => bestCard(),
    pins: () => pins.map(p => `<div class="card pin"><div class="hd"><b>${icon('pin', 'sm')} ${esc(p.name)}</b><a class="em" href="#/lab?v=${encodeURIComponent(p.id)}">開く</a></div>${renderCompact(p.cfg)}</div>`).join('') || '',
  };
  root.innerHTML = `
  ${hero('hero_pitch.jpg', `Week <b>${wk}</b>`, `${easy ? `今年の第${+wk}週 ・ ` : ''}${jpDate(t)}${dayN ? ` ・ 記録 ${dayN}日目` : ''}`)}
  <div class="body">
    ${showTour ? `<div class="card edge" id="h-tour"><div class="hd"><b>はじめの3ステップ</b><button class="iconbtn sm" id="h-tour-x" aria-label="閉じる">${icon('x')}</button></div>
      ${steps.map(([ok, t1, d, href], i) => `<a class="tstep ${ok ? 'ok' : ''}" href="${href}"><i class="disp">${ok ? '✓' : i + 1}</i><span><b>${t1}</b><span class="muted small">${d}</span></span></a>`).join('')}
      <p class="note">迷ったら、どの画面でも右上の <b>?</b> で、その画面の使い方が出ます。点線の言葉は押すと意味が出ます。</p></div>` : ''}
    ${empty && !easy ? `<div class="card edge"><b>はじめに</b><p class="note">下の「今日を記録」から、練習・体の状態・メニューの3つを押していくだけで始められます。身長と投球側は設定から入れておくと、体組成と可動域の左右が正しく出ます。</p><div class="btnrow"><a class="btn" href="${dayHref(t)}">今日を記録</a><a class="btn2" href="#/settings">設定</a></div></div>` : ''}
    ${bk ? `<div class="card edge" id="h-backup"><b>${bk}</b><p class="note">記録はこの iPhone の中にだけあります。機種変更・アプリの削除に備えて、ファイルに書き出しておきましょう。</p><a class="btn2" href="#/settings/backup">バックアップする</a></div>` : ''}
    ${layout().filter(c => c.on).map(c => CARD[c.id]()).join('')}
    <button class="btn2" id="h-custom">ホームに出すものを選ぶ・並べ替える</button>
  </div>`;
  root.querySelector('#h-custom').onclick = customize;
  root.querySelector('#h-compk')?.addEventListener('click', async e => { const b = e.target.closest('[data-hk]'); if (!b) return; await setKV('homeComp', b.dataset.hk); dispatchEvent(new Event('pl:rerender')); });
  root.querySelector('#h-tour-x')?.addEventListener('click', async () => { await setKV('tour', { ...(KV.tour || {}), closed: true }); dispatchEvent(new Event('pl:rerender')); });
}
