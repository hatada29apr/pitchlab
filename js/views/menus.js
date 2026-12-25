import { S, put, putMany, del, delWhere, uid, catById, setKV } from '../db.js';
import { gl, glText } from '../glossary.js';
import { esc, nav, icon, sheet, confirmSheet, toast, COLORS } from '../ui.js';
import { TYPES, PARTS, SLOTS, SEED_MENUS } from '../seed.js';
import { catColor, starBtn, toggleFav } from './common.js';
import { msets, editSet } from './mset.js';
import { isEasy, setMode } from '../mode.js';

let editMode = false;
const rerender = () => window.dispatchEvent(new Event('pl:rerender'));
export function view(root) {
  const render = () => {
    if (document.body.dataset.view !== 'menus') return; // シートや保存を待つ間に別の画面へ移った
    root.innerHTML = `${nav('Menu', '大分類とメニュー', `<a class="iconbtn" href="#/help/menus" aria-label="この画面の使い方" id="go-help">${icon('help')}</a><a class="iconbtn" href="#/settings" aria-label="設定" id="go-settings">${icon('gear')}</a>`)}
    <div class="body">
      <div class="modeline"><span class="cap">モード</span><div class="seg" id="mn-mode"><button data-mode="easy" class="${isEasy() ? 'on' : ''}">かんたん</button><button data-mode="pro" class="${isEasy() ? '' : 'on'}">プロ</button></div></div>
      <a class="card edge guidecard" href="#/help" id="mn-help"><span class="disp">GUIDE</span><b>使い方ガイド</b><span class="muted small">記録のしかたと、分析の読み方を画像で</span></a>
      ${isEasy() ? `<div class="card" id="mn-custom"><div class="hd"><b>自分用に変える</b></div>
        <a class="row link" href="#/settings/easy" id="mn-items"><span><b>かんたん記録に出す項目を選ぶ</b><br><span class="muted small">肩・肘の張り、睡眠、球速、体重などを足す／外す</span></span><span class="muted">›</span></a>
        <a class="row link" href="#/settings"><span><b>設定とバックアップ</b><br><span class="muted small">身長・投球側・表示・記録の書き出し</span></span><span class="muted">›</span></a></div>
      <p class="note">下は練習${gl('メニュー')}の一覧です。名前を押すと変えられます。「＋ メニューを追加」で増やせます。</p>` : ''}
      <div class="card edge" id="mn-sets"><div class="hd"><b>メニューセット</b><span class="muted small">よくやる組み合わせ</span></div>
        ${msets().map((s, i, a) => `<div class="row mprow"><button class="link grow" data-eset="${s.id}"><span><b>${esc(s.name)}</b><br><span class="muted small">${esc(s.menuIds.map(id => S.menus.find(m => m.id === id)?.name).filter(Boolean).join('・') || '（メニューなし）')}</span></span><span class="edhint">編集 ›</span></button>${a.length > 1 ? `<button class="iconbtn sm" data-smove="${i},-1" aria-label="上へ" ${i ? '' : 'disabled'}>${icon('up')}</button><button class="iconbtn sm" data-smove="${i},1" aria-label="下へ" ${i < a.length - 1 ? '' : 'disabled'}>${icon('down')}</button>` : ''}</div>`).join('') || '<p class="note">例：Aセット＝スクワット・ベンチプレス・プランク・ラン。作っておくと、記録の画面で選ぶだけでメニューが並び、重さと回数を入れるだけになります。</p>'}
        <button class="btn2 mt" id="mn-addset">＋ セットを作る</button></div>
      <p class="note" id="mn-hint">☆ を押すと ★ よく使う になり、メニューを選ぶときに上に出ます。名前を押すと、名前の変更・非表示・削除ができます（初めから入っているメニューも同じ）。</p>
      <div class="btnrow"><button class="btn2 ${editMode ? 'on' : ''}" id="mn-edit">${editMode ? '並べ替えを終える' : '並べ替え'}</button><button class="btn2" id="mn-addcat">＋ 大分類</button></div>
      ${S.cats.map((c, ci) => { const ms = S.menus.filter(m => m.catId === c.id);
        return `<div class="card ${c.hidden ? 'hid' : ''}" data-cat="${c.id}"><div class="hd"><button class="link cathd" data-ecat="${c.id}"><span class="bar4" style="--cc:${COLORS(c.slot)}"></span><b>${esc(c.name)}</b>${c.hidden ? '<span class="pill">非表示</span>' : ''}</button>
          <span>${editMode ? `<button class="iconbtn sm" data-cmove="${ci},-1" aria-label="上へ">${icon('up')}</button><button class="iconbtn sm" data-cmove="${ci},1" aria-label="下へ">${icon('down')}</button>` : `<span class="muted small">${ms.length}件</span>`}</span></div>
          ${ms.map((m, mi) => `<div class="row mprow ${m.hidden ? 'hid' : ''}">${starBtn(m)}<button class="link grow" data-emenu="${m.id}">${glText(m.name)}<span class="pill">${TYPES[m.type].label}</span>${m.hidden ? '<span class="pill">非表示</span>' : ''}${editMode ? '' : '<span class="edhint">編集 ›</span>'}</button>${editMode ? `<button class="iconbtn sm" data-mmove="${m.id},-1" aria-label="上へ">${icon('up')}</button><button class="iconbtn sm" data-mmove="${m.id},1" aria-label="下へ">${icon('down')}</button>` : ''}</div>`).join('')}
          <button class="link addm" data-addm="${c.id}">＋ メニューを追加</button></div>`; }).join('')}
    </div>`;
    root.querySelector('#mn-mode').onclick = async e => { const b = e.target.closest('[data-mode]'); if (!b) return; await setMode(b.dataset.mode); toast(b.dataset.mode === 'pro' ? 'プロモードにしました' : 'かんたんモードにしました'); render(); };
    root.querySelector('#mn-edit').onclick = () => { editMode = !editMode; render(); };
    root.querySelector('#mn-addcat').onclick = () => editCat(null).then(render);
    root.querySelector('#mn-addset').onclick = () => editSet(null).then(render);
    root.querySelector('#mn-sets').addEventListener('click', async e => { const mv = e.target.closest('[data-smove]'); if (mv) { const [i, d] = mv.dataset.smove.split(',').map(Number), a = [...msets()], j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; await setKV('msets', a); render(); return; } const b = e.target.closest('[data-eset]'); if (b) editSet(msets().find(s => s.id === b.dataset.eset)).then(render); });
    root.querySelector('.body').addEventListener('click', async e => {
      const f = e.target.closest('[data-fav]'); if (f) { const on = await toggleFav(f.dataset.fav); toast(on ? '★ よく使うに入れました。選ぶ一覧の上に出ます' : '★ を外しました'); render(); return; }
      const t = e.target.closest('[data-ecat],[data-emenu],[data-addm],[data-cmove],[data-mmove]'); if (!t) return;
      if (t.dataset.ecat) { await editCat(catById(t.dataset.ecat)); render(); }
      else if (t.dataset.emenu) { await editMenu(S.menus.find(m => m.id === t.dataset.emenu)); render(); }
      else if (t.dataset.addm) { await editMenu(null, t.dataset.addm); render(); }
      else if (t.dataset.cmove) { const [i, d] = t.dataset.cmove.split(',').map(Number); await move(S.cats, i, d, 'cats'); render(); }
      else if (t.dataset.mmove) { const [id, d] = t.dataset.mmove.split(','); const m = S.menus.find(x => x.id === id), list = S.menus.filter(x => x.catId === m.catId); await move(list, list.indexOf(m), +d, 'menus'); render(); }
    });
  };
  render();
}
async function move(list, i, d, store) {
  const j = i + d; if (j < 0 || j >= list.length) return;
  const a = list[i], b = list[j], oa = a.order, ob = b.order === oa ? oa + d : b.order;
  await putMany(store, [{ ...a, order: ob }, { ...b, order: oa }]);
}

function editCat(c) {
  const isNew = !c, rec = c ? { ...c } : { id: uid('c'), name: '', slot: S.cats.length % SLOTS, order: Math.max(0, ...S.cats.map(x => x.order)) + 1, hidden: false };
  return sheet(`<h3 class="sh-t">${isNew ? '大分類を追加' : '大分類を編集'}</h3>
    <label class="fld"><span class="cap">名前</span><input class="inp" id="ec-name" value="${esc(rec.name)}" placeholder="例：スピード"></label>
    <div class="cap">色</div><div class="swsel" id="ec-slot">${[...Array(SLOTS).keys()].map(i => `<button data-s="${i}" class="${rec.slot === i ? 'on' : ''}" style="background:${COLORS(i)}" aria-label="色 ${i + 1}"></button>`).join('')}</div>
    <label class="tgl"><input type="checkbox" id="ec-hid" ${rec.hidden ? 'checked' : ''}><span>非表示にする（記録と集計は残る）</span></label>
    <div class="btnrow"><button class="btn2" data-close>やめる</button><button class="btn" id="ec-ok">保存</button></div>
    ${isNew ? '' : '<button class="btn2 danger-t" id="ec-del">この大分類を削除</button>'}`, {
    onMount: (el, close) => {
      el.querySelector('#ec-slot').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; rec.slot = +b.dataset.s; el.querySelectorAll('#ec-slot button').forEach(x => x.classList.toggle('on', x === b)); };
      el.querySelector('#ec-ok').onclick = async () => { rec.name = el.querySelector('#ec-name').value.trim(); rec.hidden = el.querySelector('#ec-hid').checked; if (!rec.name) { toast('名前を入れてください'); return; } await put('cats', rec); close(true); };
      el.querySelector('#ec-del')?.addEventListener('click', async () => {
        const n = S.menus.filter(m => m.catId === rec.id).length; close();
        if (n) { toast(`メニューが ${n} 件あります。先にメニューを削除するか、大分類を非表示にしてください`); return; }
        if (await confirmSheet('大分類を削除しますか', esc(rec.name), { ok: '削除する', danger: true })) { await del('cats', rec.id); rerender(); }
      });
    },
  });
}

// 初期メニュー（id が m-1 〜）なら元の名前
const seedName = r => { const i = /^m-(\d+)$/.exec(r.id)?.[1]; return i ? SEED_MENUS[+i - 1]?.name : null; };
function editMenu(m, catId) {
  const isNew = !m, rec = m ? structuredClone(m) : { id: uid('m'), catId, name: '', type: 'wr', parts: [], order: Math.max(0, ...S.menus.map(x => x.order)) + 1, hidden: false };
  const used = isNew ? 0 : S.entries.filter(e => e.menuId === rec.id).length;
  return sheet(`<h3 class="sh-t">${isNew ? 'メニューを追加' : 'メニューを編集'}</h3>
    <label class="fld"><span class="cap">名前</span><input class="inp" id="em-name" value="${esc(rec.name)}" placeholder="例：メディシンボール スロー"></label>${seedName(rec) ? `<p class="note" id="em-seed">初期メニュー（元の名前：${esc(seedName(rec))}）。名前の変更・非表示・削除が自由にできます。名前を変えても記録はそのまま引き継がれます</p>` : ''}
    <label class="tgl"><input type="checkbox" id="em-fav" ${rec.fav ? 'checked' : ''}><span>★ よく使う（選ぶ一覧の上に出す）</span></label>
    <label class="fld"><span class="cap">大分類</span><select class="inp" id="em-cat">${S.cats.map(c => `<option value="${c.id}" ${c.id === rec.catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label class="fld"><span class="cap">${gl('記録型')}${used ? '（記録があるので変更できない）' : ''}</span><select class="inp" id="em-type" ${used ? 'disabled' : ''}>${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${k === rec.type ? 'selected' : ''}>${t.label}（${t.unit}）</option>`).join('')}</select></label><p class="note">迷ったら：筋トレ＝重量×回数、腕立てなど＝回数、ストレッチ＝時間、ラン＝距離、投球＝球数、プライオボール＝プライオ。<b>記録を付けた後は変えられません。</b></p>
    <div class="cap">主に使う部位</div><div class="chipsel" id="em-parts">${PARTS.map(([k, l]) => `<button class="vchip ${rec.parts.includes(k) ? 'x' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
    <label class="tgl"><input type="checkbox" id="em-hid" ${rec.hidden ? 'checked' : ''}><span>非表示にする（記録と集計は残る）</span></label>
    <div class="btnrow"><button class="btn2" data-close>やめる</button><button class="btn" id="em-ok">保存</button></div>
    ${isNew ? '' : `<button class="btn2 danger-t" id="em-del">このメニューを削除${used ? `（記録 ${used} 件）` : ''}</button>`}`, {
    onMount: (el, close) => {
      el.querySelector('#em-parts').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; const k = b.dataset.p; rec.parts = rec.parts.includes(k) ? rec.parts.filter(x => x !== k) : [...rec.parts, k]; b.classList.toggle('x'); };
      el.querySelector('#em-ok').onclick = async () => {
        rec.name = el.querySelector('#em-name').value.trim(); rec.catId = el.querySelector('#em-cat').value; if (!used) rec.type = el.querySelector('#em-type').value; rec.hidden = el.querySelector('#em-hid').checked; rec.fav = el.querySelector('#em-fav').checked;
        if (!rec.name) { toast('名前を入れてください'); return; }
        await put('menus', rec); close(true);
      };
      el.querySelector('#em-del')?.addEventListener('click', async () => {
        close();
        if (!used) { if (await confirmSheet('メニューを削除しますか', esc(rec.name), { ok: '削除する', danger: true })) { await del('menus', rec.id); rerender(); } return; }
        const choice = await sheet(`<h3 class="sh-t">記録が ${used} 件あります</h3><p class="sh-b">「${esc(rec.name)}」をどうしますか。</p>
          <button class="btn" id="d-hide">非表示にする（記録と集計は残す）</button><button class="btn2 danger-t" id="d-all">記録ごと削除する（元に戻せない）</button><button class="btn2" data-close>やめる</button>`, {
          onMount: (e2, c2) => { e2.querySelector('#d-hide').onclick = () => c2('hide'); e2.querySelector('#d-all').onclick = () => c2('all'); } });
        if (choice === 'hide') { await put('menus', { ...rec, hidden: true }); toast('非表示にしました'); rerender(); }
        if (choice === 'all' && await confirmSheet('本当に削除しますか', `「${esc(rec.name)}」と記録 ${used} 件を削除します。元に戻せません。`, { ok: '削除する', danger: true })) {
          await delWhere('entries', e => e.menuId === rec.id); await del('menus', rec.id); toast('削除しました'); rerender();
        }
      });
    },
  });
}
