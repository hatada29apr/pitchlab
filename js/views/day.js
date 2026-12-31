import { isEasy } from '../mode.js';
import { gl } from '../glossary.js';
import { S, put, del, dayOf, menuById, catById } from '../db.js';
import { addDays, isNum } from '../calc.js';
import { esc, nav, num, icon, enDate, jpDate, sheet, fmt, toast } from '../ui.js';
import { entryStats, romDerived } from '../vars.js';
import { TYPES, VELO_LABEL } from '../seed.js';
import { bodyTable, bodyOn, catColor, starBtn, toggleFav, favSort } from './common.js';
import { weightOn } from '../db.js';
import { setChips, bindSetChips } from './mset.js';

// 休養日は分析側（vars.js）と同じく 0 として扱う
const srpeText = d => (d?.rest ? '0' : isNum(d?.min) && isNum(d?.rpe) ? String(d.min * d.rpe) : '—');
export function view(root, params) {
  const ds = params[0];
  const { md, wd } = enDate(ds), day = dayOf(ds) || { date: ds };
  const ents = S.entries.filter(e => e.date === ds), roms = S.rom.filter(r => r.date === ds), perfs = S.perf.filter(p => p.date === ds);
  const am = bodyOn(ds, 'am'), post = bodyOn(ds, 'post'), bw = weightOn(ds);
  const v = k => (isNum(day[k]) ? day[k] : '');
  root.innerHTML = `${nav(`${md} <span class="wd">${wd}</span>`, jpDate(ds), `<a class="iconbtn" href="#/day/${addDays(ds, -1)}" aria-label="前の日">${icon('back')}</a><a class="iconbtn" href="#/day/${addDays(ds, 1)}" aria-label="次の日">${icon('next')}</a>`)}
  <div class="body">
    ${isEasy() ? `<a class="card qback" href="#/quick/${ds}" id="d-quick">‹ かんたん記録に戻る</a>` : ''}
    <div class="card edge">
      <div class="hd"><b>練習</b><label class="tgl"><input type="checkbox" id="d-rest" ${day.rest ? 'checked' : ''}><span>休養日</span></label></div>
      <div class="grid3 ${day.rest ? 'dim' : ''}" id="d-train">
        <label class="fld"><span class="cap">練習時間（分）</span><input class="inp num" id="d-min" inputmode="decimal" value="${v('min')}" placeholder="分"></label>
        <label class="fld"><span class="cap">${gl('RPE', 'RPE（主観的運動強度）')} 0〜10</span><input class="inp num" id="d-rpe" inputmode="decimal" value="${v('rpe')}" placeholder="RPE"></label>
        <div class="fld"><span class="cap">${gl('sRPE', 'sRPE（セッション負荷）')}＝時間×RPE</span><div class="calc disp num" id="d-srpe">${srpeText(day)}</div></div>
      </div>
      <div class="grid3">
        <label class="fld"><span class="cap">睡眠（時間）</span><input class="inp num" id="d-sleepH" inputmode="decimal" value="${v('sleepH')}" placeholder="時間"></label>
        <label class="fld"><span class="cap">睡眠の質 1〜5</span><input class="inp num" id="d-sleepQ" inputmode="numeric" value="${v('sleepQ')}" placeholder="1〜5"></label>
        <div class="fld"><span class="cap">保存</span><div class="saved" id="d-saved">自動</div></div>
      </div>
      <p class="note">RPE（CR-10）は練習全体を振り返って付ける（0＝安静、3＝ふつう、5＝きつい、7＝とてもきつい、10＝限界）。練習が終わって 30 分ほど後が目安。sRPE（セッション負荷）＝練習時間×RPE（単位 AU）</p>
    </div>

    <div class="card"><div class="hd"><b>トレーニング</b><span class="muted small">${ents.length} 件</span></div>
      <div id="d-ents">${ents.map(e => { const m = menuById(e.menuId), st = entryStats(e, m, bw); return `<a class="row link" href="#/entry/${e.id}" data-entry="${e.id}"><span><span class="bar4" style="--cc:${catColor(m?.catId)}"></span>${esc(m?.name || '（削除されたメニュー）')}</span><span class="num muted">${esc(st.text)}${isNum(st.e1rm) ? ` ・ 推定MAX ${fmt(st.e1rm)}` : ''}</span></a>`; }).join('') || '<p class="empty">まだありません</p>'}</div>
      ${day.rest ? '<p class="note" id="d-restnote">休養日はメニューを記録しません。記録するときは、上の「休養日」を外してください。</p>' : `${setChips(ds)}
      <button class="btn mt" id="d-add">＋ メニューを追加</button>`}
    </div>

    <div class="card"><div class="hd"><b>体の状態</b></div>
      <div class="btnrow"><a class="btn2 ${am ? 'done' : ''}" href="#/body/${ds}/am" id="d-am">朝${am ? ' ・ 入力済み' : ''}</a><a class="btn2 ${post ? 'done' : ''}" href="#/body/${ds}/post" id="d-post">練習後${post ? ' ・ 入力済み' : ''}</a></div>
      ${post || am ? `<div class="mt">${bodyTable((post || am).parts, { two: true })}</div>` : ''}
    </div>

    <div class="card"><div class="hd"><b>可動域</b><a class="em" href="#/rom/new/${ds}" id="d-rom">＋ 測定</a></div>
      ${roms.map(r => { const dv = romDerived(r.v, r.src); return `<a class="row link" href="#/rom/${r.id}"><span>${r.method === 'self' ? 'セルフ' : '他動・補助あり'}（${Object.keys(r.v || {}).length}項目）</span><span class="num muted">TRM ${dv.trmT ?? '—'} / ${dv.trmN ?? '—'} ・ GIRD ${dv.gird ?? '—'}</span></a>`; }).join('') || '<p class="empty">記録なし</p>'}
    </div>

    <div class="card"><div class="hd"><b>成果</b></div>
      ${perfs.map(p => `<a class="row link" href="#/perf/${p.id}"><span>${esc(perfLabel(p))}</span><span class="num muted">${esc(perfText(p))}</span></a>`).join('')}
      <div class="chipsel">${[['velo', '球速'], ['cmj', '垂直跳び'], ['grip', '握力'], ['bj', '立ち幅跳び'], ['mb', '回旋投げ'], ['er', '肩の外旋筋力'], ['game', '試合'], ['metric', '自分の項目']].map(([k, l]) => `<a class="vchip" href="#/perf/new/${ds}/${k}" data-perf="${k}">＋ ${l}</a>`).join('')}</div>
    </div>
  </div>`;

  // 練習・睡眠は入力のたびに保存
  const fields = ['min', 'rpe', 'sleepH', 'sleepQ'];
  const save = async () => {
    const rec = { ...(dayOf(ds) || { date: ds }) }, h = location.hash; delete rec.demo;
    rec.rest = root.querySelector('#d-rest').checked;
    for (const f of fields) rec[f] = num(root.querySelector('#d-' + f).value);
    if (isNum(rec.rpe)) rec.rpe = Math.min(10, Math.max(0, rec.rpe));
    if (isNum(rec.sleepQ)) rec.sleepQ = Math.min(5, Math.max(1, Math.round(rec.sleepQ)));
    if (isNum(rec.min) && (rec.min < 0 || rec.min > 600)) { rec.min = null; root.querySelector('#d-min').value = ''; toast('練習時間は 0〜600 分で入れてください'); }
    if (isNum(rec.sleepH) && (rec.sleepH < 0 || rec.sleepH > 24)) { rec.sleepH = null; root.querySelector('#d-sleepH').value = ''; toast('睡眠は 0〜24 時間で入れてください'); }
    const emptyRec = !rec.rest && fields.every(f => !isNum(rec[f])) && !rec.note;
    if (emptyRec) { if (dayOf(ds)) await del('days', ds); } else await put('days', rec);
    if (location.hash !== h || !root.querySelector('#d-srpe')) return; // 保存中に別の画面へ移った
    root.querySelector('#d-srpe').textContent = srpeText(rec);
    root.querySelector('#d-train').classList.toggle('dim', rec.rest);
    const s = root.querySelector('#d-saved'); s.textContent = '保存済み'; s.classList.add('ok');
  };
  for (const f of fields) root.querySelector('#d-' + f).addEventListener('change', save);
  root.querySelector('#d-rest').addEventListener('change', async ev => {
    const n = S.entries.filter(x => x.date === ds).length;
    if (ev.target.checked && n) { ev.target.checked = false; toast(`この日はメニューの記録が ${n} 件あります。休養日にするなら、先にメニューの記録を消してください`); return; }
    await save(); window.dispatchEvent(new Event('pl:rerender')); // メニューを足す入口を出し入れする
  });
  root.querySelector('#d-add')?.addEventListener('click', () => pickMenu(ds));
  bindSetChips(root, () => window.dispatchEvent(new Event('pl:rerender')));
}

export const perfLabel = p => ({ velo: `球速（${VELO_LABEL[p.mode] || ''}）`, cmj: '垂直跳び', grip: '握力', bj: '立ち幅跳び', mb: '回旋投げ', er: '肩の外旋筋力', game: '試合', metric: S.metrics.find(m => m.id === p.metricId)?.name || '自分の項目' }[p.kind] || p.kind);
export function perfText(p) {
  if (p.kind === 'velo') return `平均 ${p.avg ?? '—'} ・ 最高 ${p.max ?? '—'}${isNum(p.count) ? ` ・ ${p.count}球` : ''}`;
  if (p.kind === 'cmj') return `${p.cm ?? '—'} cm${isNum(p.w) ? ` ・ ${p.w} W` : ''}`;
  if (p.kind === 'grip') return `投球側 ${p.T ?? '—'} ・ 反対側 ${p.N ?? '—'} kg`;
  if (p.kind === 'bj') return `${p.cm ?? '—'} cm`;
  if (p.kind === 'mb') return `${p.kg ?? '—'}kg ・ 投球方向 ${p.T ?? '—'} ・ 反対 ${p.N ?? '—'} m`;
  if (p.kind === 'er') return `投球側 ${p.T ?? '—'} ・ 反対側 ${p.N ?? '—'} kg`;
  if (p.kind === 'game') return `${p.ip ?? '—'} 回${p.note ? ' ・ ' + p.note : ''}`;
  if (p.kind === 'metric') return `${p.value ?? '—'} ${S.metrics.find(m => m.id === p.metricId)?.unit || ''}`;
  return '';
}

// メニュー選択シート
export function pickMenu(ds) {
  const cats = S.cats.filter(c => !c.hidden);
  const hasFav = () => S.menus.some(m => m.fav && !m.hidden);
  let cur = hasFav() ? 'fav' : cats[0]?.id, q = '';
  // よく使う順：直近 60 件の出現回数
  const freq = new Map(); for (const e of S.entries.slice(-60)) freq.set(e.menuId, (freq.get(e.menuId) || 0) + 1);
  const list = () => S.menus.filter(m => !m.hidden && catById(m.catId) && !catById(m.catId).hidden && (q ? m.name.includes(q) : cur === 'fav' ? m.fav : m.catId === cur))
    .sort(favSort(freq));
  const rows = () => list().map(m => `<div class="row mprow">${starBtn(m)}<button class="link grow" data-menu="${m.id}"><span><span class="bar4" style="--cc:${catColor(m.catId)}"></span>${esc(m.name)}<span class="pill">${TYPES[m.type].label}</span></span><span class="muted small">${freq.get(m.id) ? `${freq.get(m.id)}回` : ''}</span></button></div>`).join('') || (cur === 'fav' && !q ? '<p class="empty">☆ を押すと、ここに集まります</p>' : '<p class="empty">該当なし</p>');
  const tabs = () => `${hasFav() ? `<button data-cat="fav" class="${cur === 'fav' ? 'on' : ''}">★ よく使う</button>` : ''}${cats.map(c => `<button data-cat="${c.id}" class="${c.id === cur ? 'on' : ''}" style="--cc:${catColor(c.id)}">${esc(c.name)}</button>`).join('')}`;
  sheet(`<h3 class="sh-t">メニューを選ぶ</h3><input class="inp" id="mp-q" placeholder="メニューを検索">
    <div class="ctabs" id="mp-tabs">${tabs()}</div><p class="note">☆ を押すと「★ よく使う」に入り、一覧の上に出ます</p>
    <div class="mp-list" id="mp-list">${rows()}</div><a class="btn2" href="#/menus" data-close>メニューを登録・編集する</a>`, {
    cls: 'tall', onMount: (el, close) => {
      el.querySelector('#mp-tabs').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; cur = b.dataset.cat; q = ''; el.querySelector('#mp-q').value = ''; el.querySelectorAll('#mp-tabs button').forEach(x => x.classList.toggle('on', x === b)); el.querySelector('#mp-list').innerHTML = rows(); };
      el.querySelector('#mp-q').oninput = e => { q = e.target.value.trim(); el.querySelector('#mp-list').innerHTML = rows(); };
      el.querySelector('#mp-list').onclick = async e => { const f = e.target.closest('[data-fav]'); if (f) { await toggleFav(f.dataset.fav); el.querySelector('#mp-tabs').innerHTML = tabs(); el.querySelector('#mp-list').innerHTML = rows(); return; } const b = e.target.closest('[data-menu]'); if (!b) return; close(); location.hash = `#/entry/new/${ds}/${b.dataset.menu}`; };
    },
  });
}
