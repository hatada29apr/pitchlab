// メニューセット。よくやる組み合わせ（例：Aセット＝スクワット・ベンチプレス・プランク・ラン）を登録しておき、
// 選ぶとそのメニューが1画面に並ぶ。前回の数字が入っているので、直して「まとめて保存」を押すだけ。
// セットは kv の msets（[{id, name, menuIds}]）に置く。書き出し・読み込みにそのまま含まれる。
import { S, KV, put, uid, setKV, menuById, dayOf } from '../db.js';
import { dayHref } from '../mode.js';
import { esc, nav, num, icon, toast, sheet, confirmSheet, jpDate } from '../ui.js';
import { entryStats } from '../vars.js';
import { isNum } from '../calc.js';
import { catColor, plyoChips, favSort } from './common.js';

export const msets = () => (Array.isArray(KV.msets) ? KV.msets : []);
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const nextName = () => { const used = new Set(msets().map(s => s.name)); for (const c of LETTERS) if (!used.has(`${c}セット`)) return `${c}セット`; return `セット${msets().length + 1}`; };

// セットの入口（日の画面・かんたん記録で使う）
export const setChips = ds => {
  const list = msets().filter(s => s.menuIds.some(menuById));
  return `<div class="qcap mt">セットで記録 <span class="muted">押すとメニューが並びます。数字を直して保存するだけ</span></div>
    <div class="qchips" id="ms-chips">${list.map(s => `<a class="mschip" href="#/mset/${ds}/${s.id}" data-mset="${s.id}">${esc(s.name)}<small>${s.menuIds.filter(menuById).length}種目</small></a>`).join('')}<button class="mschip new" data-msnew>＋ セットを作る</button></div>`;
};
export const bindSetChips = (root, after) => root.querySelector('[data-msnew]')?.addEventListener('click', async () => { if (await editSet(null)) after(); });

// セットの作成・編集シート。保存したら true
export function editSet(set) {
  const isNew = !set, rec = set ? structuredClone(set) : { id: uid('s'), name: nextName(), menuIds: [] };
  const cats = S.cats.filter(c => !c.hidden);
  const chosen = () => rec.menuIds.map((id, i) => { const m = menuById(id); return m ? `<div class="row msrow"><span><b class="num">${i + 1}</b> <span class="bar4" style="--cc:${catColor(m.catId)}"></span>${esc(m.name)}</span><span><button class="iconbtn sm" data-up="${i}" aria-label="上へ">${icon('up')}</button><button class="iconbtn sm" data-out="${id}" aria-label="外す">${icon('x')}</button></span></div>` : ''; }).join('') || '<p class="empty">下から押して選んでください</p>';
  const pool = () => cats.map(c => { const ms = S.menus.filter(m => m.catId === c.id && !m.hidden).sort(favSort()); return ms.length ? `<div class="cap mt">${esc(c.name)}</div><div class="chipsel">${ms.map(m => `<button class="vchip ${rec.menuIds.includes(m.id) ? 'x' : ''}" data-pick="${m.id}">${rec.menuIds.includes(m.id) ? '✓ ' : m.fav ? '★ ' : ''}${esc(m.name)}</button>`).join('')}</div>` : ''; }).join('');
  return sheet(`<h3 class="sh-t">${isNew ? 'メニューセットを作る' : 'メニューセットを編集'}</h3>
    <label class="fld"><span class="cap">名前</span><input class="inp" id="ms-name" value="${esc(rec.name)}" placeholder="例：Aセット（下半身の日）"></label>
    <div class="cap">入れるメニュー（押した順に並びます）</div><div id="ms-chosen">${chosen()}</div>
    <div id="ms-pool" class="mspool">${pool()}</div>
    <div class="btnrow"><button class="btn2" data-close>やめる</button><button class="btn" id="ms-ok">保存</button></div>
    ${isNew ? '' : '<button class="btn2 danger-t" id="ms-del">このセットを削除（記録は消えません）</button>'}`, {
    cls: 'tall', onMount: (el, close) => {
      const redraw = () => { el.querySelector('#ms-chosen').innerHTML = chosen(); el.querySelector('#ms-pool').innerHTML = pool(); };
      el.addEventListener('click', e => {
        const p = e.target.closest('[data-pick]'), o = e.target.closest('[data-out]'), u = e.target.closest('[data-up]');
        if (p) { const id = p.dataset.pick; rec.menuIds = rec.menuIds.includes(id) ? rec.menuIds.filter(x => x !== id) : [...rec.menuIds, id]; redraw(); }
        else if (o) { rec.menuIds = rec.menuIds.filter(x => x !== o.dataset.out); redraw(); }
        else if (u) { const i = +u.dataset.up; if (i > 0) { const a = rec.menuIds; [a[i - 1], a[i]] = [a[i], a[i - 1]]; redraw(); } }
      });
      el.querySelector('#ms-ok').onclick = async () => {
        rec.name = el.querySelector('#ms-name').value.trim();
        if (!rec.name) { toast('名前を入れてください'); return; }
        if (!rec.menuIds.length) { toast('メニューを1つ以上選んでください'); return; }
        const list = msets().filter(s => s.id !== rec.id), i = msets().findIndex(s => s.id === rec.id);
        if (i >= 0) list.splice(i, 0, rec); else list.push(rec);
        await setKV('msets', list); toast(`「${rec.name}」を保存しました`); close(true);
      };
      el.querySelector('#ms-del')?.addEventListener('click', async () => {
        close(false);
        if (await confirmSheet('セットを削除しますか', `「${esc(rec.name)}」の組み合わせだけを消します。これまでの記録は残ります。`, { ok: '削除する', danger: true })) { await setKV('msets', msets().filter(s => s.id !== rec.id)); toast('削除しました'); window.dispatchEvent(new Event('pl:rerender')); }
      });
    },
  });
}

const selOf = it => (it.sel != null && it.sel < it.data.sets.length ? it.sel : it.data.sets.length - 1);

// 休養日にした日は、メニューを足す前に休養日を外してもらう（休養日は負荷0として集計するので、記録と食い違う）
export function restGuard(root, ds) {
  root.innerHTML = `${nav('Rest', jpDate(ds), '', dayHref(ds))}<div class="body"><div class="card edge"><b>この日は休養日になっています</b><p class="note">休養日はトレーニング負荷 0 として集計します。メニューを記録するなら、先に休養日を外してください。</p><div class="btnrow"><a class="btn2" href="${dayHref(ds)}">戻る</a><button class="btn" id="rg-off">休養日を外して記録する</button></div></div></div>`;
  root.querySelector('#rg-off').onclick = async () => { const d = { ...dayOf(ds) }; delete d.demo; d.rest = false; await put('days', d); window.dispatchEvent(new Event('pl:rerender')); };
}

// 記録型ごとの入力欄 [項目, 見出し, 入力モード]
const COLS = { wr: [['w', 'kg', 'decimal'], ['r', '回数', 'numeric']], reps: [['r', '回数', 'numeric']], time: [['sec', '秒', 'numeric']], plyo: [['g', '重さ g', 'numeric'], ['count', '球数', 'numeric']] };
const FLAT = { dist: [['km', '距離 km', 'decimal'], ['min', '時間 分', 'decimal']], pitch: [['count', '球数', 'numeric'], ['effort', '強度 %（任意）', 'numeric']] };
const blank = t => (t === 'wr' ? { sets: [1, 2, 3].map(() => ({ w: null, r: null, done: true })) } : COLS[t] ? { sets: [Object.fromEntries(COLS[t].map(([k]) => [k, t === 'plyo' && k === 'g' ? 450 : null]))] } : Object.fromEntries(FLAT[t].map(([k]) => [k, null])));
const isEmpty = (e, m) => { const t = m.type, d = e.data, st = entryStats(e, m); return t === 'dist' ? !isNum(d.km) && !isNum(d.min) : t === 'pitch' ? !isNum(d.count) : t === 'plyo' ? !st.count : !st.sets; }; // プライオの集計には sets が無い

// まとめて記録する画面 #/mset/<日付>/<セットID>
export function view(root, params) {
  const [ds, sid] = params, set = msets().find(s => s.id === sid);
  if (dayOf(ds)?.rest) { restGuard(root, ds); return; }
  if (!set) { root.innerHTML = `${nav('Set', 'メニューセット', '', dayHref(ds))}<div class="body"><p class="empty">セットが見つかりません</p></div>`; return; }
  // その日にもう記録があれば、それを直す（二重に増やさない）。無ければ前回の数字から始める
  const items = set.menuIds.map(menuById).filter(Boolean).map(m => {
    const cur = S.entries.find(x => x.date === ds && x.menuId === m.id);
    const prev = [...S.entries].reverse().find(x => x.menuId === m.id && x.date < ds);
    const data = cur ? structuredClone(cur.data) : prev ? structuredClone(prev.data) : blank(m.type);
    if (!cur && m.type === 'wr') data.sets.forEach(s => { s.done = true; }); // 前回から写すときだけ。この日の記録の「未実施」は変えない
    return { m, cur, prev, data, skip: false };
  });
  // 開き直したとき（この日にもう記録がある）は、記録の無いメニューを「やらない」から始める。前回の数字のまま保存されないように
  if (items.some(it => it.cur)) items.forEach(it => { it.skip = !it.cur; });
  const block = (it, bi) => {
    const { m, data } = it, t = m.type, head = `<div class="hd"><b><span class="bar4" style="--cc:${catColor(m.catId)}"></span>${esc(m.name)}</b><button class="link small" data-skip="${bi}">${it.skip ? '戻す' : '今日はやらない'}</button></div>`;
    const sub = `<p class="note">${it.cur ? 'この日の記録を直します' : it.prev ? `前回 ${it.prev.date.slice(5).replace('-', '/')}：${esc(entryStats(it.prev, m).text)}（同じ数字が入っています）` : '初めてのメニュー'}</p>`;
    if (it.skip) return `<section class="card msblock off" data-b="${bi}">${head}<p class="muted small">保存しません</p></section>`;
    if (COLS[t]) return `<section class="card msblock" data-b="${bi}">${head}${sub}<table class="sets"><tr><th>セット</th>${COLS[t].map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr>${data.sets.map((s, i) => `<tr data-i="${i}" class="${t === 'plyo' && i === selOf(it) ? 'sel' : ''}"><td class="disp sn">${i + 1}</td>${COLS[t].map(([k, l, im]) => `<td><input class="in num" data-f="${k}" inputmode="${im}" value="${s[k] ?? ''}" aria-label="${esc(m.name)} ${i + 1}セット目の${l}"></td>`).join('')}<td><button class="iconbtn sm" data-rm="${i}" aria-label="このセットを消す">${icon('x')}</button></td></tr>`).join('')}</table>${t === 'plyo' ? plyoChips(data.sets[selOf(it)]?.g) : ''}<button class="btn2 mt" data-add="${bi}">＋ セット（前と同じ）</button></section>`;
    return `<section class="card msblock" data-b="${bi}">${head}${sub}<div class="grid2">${FLAT[t].map(([k, l, im]) => `<label class="fld"><span class="cap">${l}</span><input class="inp num" data-k="${k}" inputmode="${im}" value="${data[k] ?? ''}"></label>`).join('')}</div></section>`;
  };
  const read = () => wrap.querySelectorAll('.msblock[data-b]').forEach(b => {
    const it = items[+b.dataset.b];
    b.querySelectorAll('tr[data-i]').forEach(tr => tr.querySelectorAll('[data-f]').forEach(inp => { it.data.sets[+tr.dataset.i][inp.dataset.f] = num(inp.value); }));
    b.querySelectorAll('[data-k]').forEach(inp => { it.data[inp.dataset.k] = num(inp.value); });
  });
  root.innerHTML = '<div id="ms-wrap"></div>'; const wrap = root.firstChild; // 画面を移ると #view ごと書き換わるので、受け口はこの中に置く
  const render = () => {
    wrap.innerHTML = `${nav('Set', `${esc(set.name)} ・ ${jpDate(ds)}`, `<button class="iconbtn" id="ms-edit" aria-label="セットを編集">${icon('gear')}</button>`, dayHref(ds), 'entry')}
    <div class="body">
      <p class="note">数字を直して、いちばん下の「まとめて保存」を押してください。空のままのメニューは保存しません。</p>
      ${items.map(block).join('') || '<p class="empty">メニューが入っていません。右上の歯車から選んでください</p>'}
      <div class="btnrow"><a class="btn2" href="${dayHref(ds)}">やめる</a><button class="btn" id="ms-save">まとめて保存</button></div>
    </div>`;
  };
  let saving = false;
  render();
  // プライオ：行を選ぶと重さのボタンがその行に入る
  const mark = (it, b) => { b.querySelectorAll('tr[data-i]').forEach(x => x.classList.toggle('sel', +x.dataset.i === it.sel)); const g = num(b.querySelector(`tr[data-i="${it.sel}"] [data-f="g"]`)?.value); b.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('x', +x.dataset.g === g)); };
  wrap.addEventListener('focusin', e => { const tr = e.target.closest('.msblock tr[data-i]'); if (!tr) return; const b = tr.closest('[data-b]'), it = items[+b.dataset.b]; if (it.m.type === 'plyo') { it.sel = +tr.dataset.i; mark(it, b); } }); // 描き直さない（入力中のキーボードを閉じない）
  wrap.addEventListener('click', async e => {
    const sk = e.target.closest('[data-skip]'), ad = e.target.closest('[data-add]'), rm = e.target.closest('[data-rm]'), gb = e.target.closest('[data-g]'), tr = e.target.closest('.msblock tr[data-i]');
    if (gb) { read(); const it = items[+gb.closest('[data-b]').dataset.b]; it.data.sets[selOf(it)].g = +gb.dataset.g; render(); return; }
    if (tr && !rm && !e.target.closest('input')) { const b = tr.closest('[data-b]'), it = items[+b.dataset.b]; if (it.m.type === 'plyo') { it.sel = +tr.dataset.i; mark(it, b); } return; }
    if (sk) { read(); const it = items[+sk.dataset.skip]; it.skip = !it.skip; render(); return; }
    if (ad) { read(); const it = items[+ad.dataset.add], s = it.data.sets; s.push({ ...s[s.length - 1] }); it.sel = s.length - 1; render(); return; }
    if (rm) { read(); const s = items[+rm.closest('[data-b]').dataset.b].data.sets; if (s.length > 1) s.splice(+rm.dataset.rm, 1); render(); return; }
    if (e.target.closest('#ms-edit')) { if (await editSet(set)) window.dispatchEvent(new Event('pl:rerender')); return; }
    if (e.target.closest('#ms-save')) {
      if (saving) return; saving = true; e.target.closest('#ms-save').disabled = true; // 連打で二重に増やさない
      read(); let n = 0;
      for (const it of items) {
        if (it.skip) continue;
        const rec = it.cur ? { ...structuredClone(it.cur), data: it.data } : { id: uid('e'), date: ds, menuId: it.m.id, data: it.data, note: '', ts: Date.now(), max1rm: false };
        delete rec.demo;
        if (isEmpty(rec, it.m)) continue;
        try { await put('entries', rec); } catch { saving = false; e.target.closest('#ms-save').disabled = false; toast(`${n} 件まで保存しました。もう一度「まとめて保存」を押してください`); return; }
        it.cur = rec; n++; // 押し直したときは、保存できた分を直す（増やさない）
      }
      if (!n) { saving = false; e.target.closest('#ms-save').disabled = false; toast('数値が入っていません'); return; }
      toast(`${n} 件を保存しました`); location.hash = dayHref(ds);
    }
  });
}
