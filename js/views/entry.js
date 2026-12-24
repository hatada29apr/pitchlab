import { dayHref } from '../mode.js';
import { S, put, del, uid, menuById, catById, weightOn } from '../db.js';
import { isNum, e1rm } from '../calc.js';
import { esc, num, hero, icon, toast, confirmSheet, fmt, jpDate } from '../ui.js';
import { entryStats } from '../vars.js';
import { plyoChips } from './common.js';
import { restGuard } from './mset.js';
import { dayOf } from '../db.js';

const blank = t => ({ wr: { sets: [{ w: null, r: null, done: true }] }, reps: { sets: [{ r: null }] }, time: { sets: [{ sec: null }] }, dist: { km: null, min: null }, pitch: { count: null, effort: null }, plyo: { sets: [{ g: 450, count: null }] } }[t]);

export function view(root, params) {
  let e, isNew = params[0] === 'new';
  if (isNew) {
    const [, ds, mid] = params, m = menuById(mid); if (dayOf(ds)?.rest) { restGuard(root, ds); return; } if (!m) { root.innerHTML = '<p class="empty">メニューが見つかりません</p>'; return; }
    const prev = [...S.entries].reverse().find(x => x.menuId === mid && x.date <= ds);
    e = { id: uid('e'), date: ds, menuId: mid, data: prev ? structuredClone(prev.data) : blank(m.type), note: '', ts: Date.now(), max1rm: false };
    if (prev && e.data.sets) e.data.sets.forEach(s => { if ('done' in s) s.done = true; });
    e._prev = prev;
  } else {
    e = structuredClone(S.entries.find(x => x.id === params[0]) || {}); if (!e.id) { root.innerHTML = '<p class="empty">記録が見つかりません</p>'; return; }
    e._prev = [...S.entries].reverse().find(x => x.menuId === e.menuId && x.date < e.date);
  }
  const m = menuById(e.menuId), t = m.type, cat = catById(m.catId), bw = weightOn(e.date);
  let cur = null; // 選んでいる行（±2.5 とプライオの重さのボタンが効く先）。描き直しても保つため、要素ではなく番号で持つ
  const rowOf = () => (cur != null && cur < e.data.sets.length ? cur : e.data.sets.length - 1);
  const selCls = i => (i === rowOf() && (t === 'wr' || t === 'plyo') ? 'sel' : '');

  const head = hero(t === 'plyo' || t === 'pitch' ? 'hero_plyo.jpg' : 'hero_lift.jpg', esc(m.name), `${esc(cat?.name || '')} ・ ${jpDate(e.date)}${e._prev ? ` ・ 前回 ${e._prev.date.slice(5).replace('-', '/')}：${esc(entryStats(e._prev, m).text)}` : ''}`, 'sm', t === 'wr' ? 'entry' : 'plyo');

  function setsTable() {
    const d = e.data;
    if (t === 'wr') return `<table class="sets"><tr><th>セット</th><th>kg</th><th>回数</th><th>推定MAX</th><th>済</th><th></th></tr>${d.sets.map((s, i) => `<tr data-i="${i}" class="${selCls(i)}"><td class="disp sn">${i + 1}</td><td><input class="in num" data-f="w" inputmode="decimal" value="${s.w ?? ''}" aria-label="${i + 1}セット目の重量"></td><td><input class="in num" data-f="r" inputmode="numeric" value="${s.r ?? ''}" aria-label="${i + 1}セット目の回数"></td><td class="num muted" data-e1>${fmt(e1rm(s.w, s.r))}</td><td><button class="ck ${s.done !== false ? 'on' : ''}" data-done aria-label="完了"></button></td><td><button class="iconbtn sm" data-rm aria-label="削除">${icon('x')}</button></td></tr>`).join('')}</table>`;
    if (t === 'reps' || t === 'time') { const f = t === 'reps' ? 'r' : 'sec'; return `<table class="sets"><tr><th>セット</th><th>${t === 'reps' ? '回数' : '秒'}</th><th></th></tr>${d.sets.map((s, i) => `<tr data-i="${i}"><td class="disp sn">${i + 1}</td><td><input class="in num" data-f="${f}" inputmode="numeric" value="${s[f] ?? ''}"></td><td><button class="iconbtn sm" data-rm aria-label="削除">${icon('x')}</button></td></tr>`).join('')}</table>`; }
    if (t === 'plyo') return `<table class="sets"><tr><th>セット</th><th>重さ g</th><th>球数</th><th></th></tr>${d.sets.map((s, i) => `<tr data-i="${i}" class="${selCls(i)}"><td class="disp sn">${i + 1}</td><td><input class="in num" data-f="g" inputmode="numeric" value="${s.g ?? ''}"></td><td><input class="in num" data-f="count" inputmode="numeric" value="${s.count ?? ''}"></td><td><button class="iconbtn sm" data-rm aria-label="削除">${icon('x')}</button></td></tr>`).join('')}</table>
      ${plyoChips(d.sets[rowOf()]?.g, 'id="pw"')}`;
    if (t === 'dist') return `<div class="grid2"><label class="fld"><span class="cap">距離 km</span><input class="inp num" data-k="km" inputmode="decimal" value="${d.km ?? ''}"></label><label class="fld"><span class="cap">時間 分</span><input class="inp num" data-k="min" inputmode="decimal" value="${d.min ?? ''}"></label></div>`;
    if (t === 'pitch') return `<div class="grid2"><label class="fld"><span class="cap">球数</span><input class="inp num big" data-k="count" inputmode="numeric" value="${d.count ?? ''}"></label><label class="fld"><span class="cap">強度 %（任意）</span><input class="inp num" data-k="effort" inputmode="numeric" value="${d.effort ?? ''}"></label></div><p class="note">球速は「成果 ＞ 球速」に記録します（測定種別ごとに分けるため）</p>`;
    return '';
  }
  function kpis() {
    const st = entryStats(e, m, bw);
    if (t === 'wr') return `<div class="kpis"><div><div class="cap">総重量</div><div class="v disp num">${Math.round(st.vol).toLocaleString()}<small>kg</small></div></div><div><div class="cap">推定MAX</div><div class="v disp num">${fmt(st.e1rm)}<small>kg</small></div></div><div><div class="cap">体重比</div><div class="v disp num">${isNum(st.ratio) ? st.ratio.toFixed(2) : '—'}<small>${isNum(bw) ? '×' : '体重未入力'}</small></div></div></div>`;
    if (t === 'plyo') return `<div class="kpis two"><div><div class="cap">球数</div><div class="v disp num">${st.count}<small>球</small></div></div><div><div class="cap">量（重さ×球数）</div><div class="v disp num">${fmt(st.load)}<small>kg×球</small></div></div></div>`;
    if (t === 'reps') return `<div class="kpis two"><div><div class="cap">合計</div><div class="v disp num">${st.reps}<small>回</small></div></div><div><div class="cap">セット</div><div class="v disp num">${st.sets}</div></div></div>`;
    if (t === 'time') return `<div class="kpis two"><div><div class="cap">合計</div><div class="v disp num">${st.sec}<small>秒</small></div></div><div><div class="cap">セット</div><div class="v disp num">${st.sets}</div></div></div>`;
    return '';
  }
  const hasSets = !!e.data.sets;
  function render() {
    root.innerHTML = `${head}<div class="body">
      <div class="card edge" id="en-sets">${setsTable()}
        ${hasSets ? `<div class="btnrow mt"><button class="btn2" id="en-add">＋ セット（前と同じ）</button>${t === 'wr' ? '<div class="pm"><button class="btn2" data-step="-2.5">−2.5</button><button class="btn2" data-step="2.5">＋2.5</button></div>' : ''}</div>` : ''}
        ${t === 'wr' ? `<label class="tgl mt"><input type="checkbox" id="en-max" ${e.max1rm ? 'checked' : ''}><span>MAX を測った（1回だけ挙げたセットを、推定ではなく実測の MAX として記録）</span></label>` : ''}
      </div>
      <div id="en-kpi">${kpis()}</div>
      <label class="fld"><span class="cap">メモ</span><textarea class="inp" id="en-note" rows="2">${esc(e.note || '')}</textarea></label>
      <div class="btnrow"><button class="btn" id="en-save">保存</button>${isNew ? `<a class="btn2" href="${dayHref(e.date)}">やめる</a>` : `<button class="btn2 danger-t" id="en-del">削除</button>`}</div>
    </div>`;
    bind();
  }
  function readInputs() {
    root.querySelectorAll('#en-sets tr[data-i]').forEach(tr => { const s = e.data.sets[+tr.dataset.i]; tr.querySelectorAll('[data-f]').forEach(inp => { s[inp.dataset.f] = num(inp.value); }); });
    root.querySelectorAll('#en-sets [data-k]').forEach(inp => { e.data[inp.dataset.k] = num(inp.value); });
    const n = root.querySelector('#en-note'); if (n) e.note = n.value; // 再描画でメモが消えないように
  }
  function bind() {
    const box = root.querySelector('#en-sets');
    box.addEventListener('input', ev => {
      readInputs();
      const tr = ev.target.closest('tr[data-i]'); if (tr && t === 'wr') { const s = e.data.sets[+tr.dataset.i]; tr.querySelector('[data-e1]').textContent = fmt(e1rm(s.w, s.r)); }
      root.querySelector('#en-kpi').innerHTML = kpis();
    });
    // 行に触れたら、その行を選ぶ（色を付けて、どこに入るか見えるように）
    const pick = tr => { if (!tr || t !== 'wr' && t !== 'plyo') return; cur = +tr.dataset.i; box.querySelectorAll('tr[data-i]').forEach(x => x.classList.toggle('sel', x === tr)); const g = e.data.sets[cur]?.g; box.querySelectorAll('#pw [data-g]').forEach(b => b.classList.toggle('x', +b.dataset.g === g)); };
    box.addEventListener('focusin', ev => pick(ev.target.closest('tr[data-i]')));
    box.addEventListener('click', ev => {
      const tr = ev.target.closest('tr[data-i]');
      if (tr && !ev.target.closest('[data-rm]')) pick(tr);
      if (ev.target.closest('[data-done]')) { readInputs(); const s = e.data.sets[+tr.dataset.i]; s.done = s.done === false; render(); return; }
      if (ev.target.closest('[data-rm]')) { readInputs(); if (e.data.sets.length > 1) e.data.sets.splice(+tr.dataset.i, 1); render(); return; }
      const g = ev.target.closest('[data-g]'); if (g) { readInputs(); const i = rowOf(); e.data.sets[i].g = +g.dataset.g; render(); return; }
      const st = ev.target.closest('[data-step]'); if (st) { readInputs(); const i = rowOf(); const s = e.data.sets[i]; s.w = Math.max(0, Math.round(((s.w || 0) + +st.dataset.step) * 100) / 100); render(); root.querySelector(`tr[data-i="${i}"] [data-f="w"]`)?.focus(); return; }
      if (ev.target.closest('#en-add')) { readInputs(); const last = e.data.sets[e.data.sets.length - 1]; e.data.sets.push({ ...last, ...(t === 'wr' ? { done: true } : {}) }); cur = e.data.sets.length - 1; render(); return; }
    });
    root.querySelector('#en-max')?.addEventListener('change', ev => { e.max1rm = ev.target.checked; });
    root.querySelector('#en-save').onclick = async () => {
      readInputs(); e.note = root.querySelector('#en-note').value.trim();
      const st = entryStats(e, m, bw), empty = (t === 'dist' && !isNum(e.data.km) && !isNum(e.data.min)) || (t === 'pitch' && !isNum(e.data.count)) || (e.data.sets && (st.sets === 0 || (t === 'plyo' && !st.count)));
      if (empty) { toast('数値を入れてください'); return; }
      const rec = { ...e }; delete rec._prev; delete rec.demo; rec.ts = rec.ts || Date.now();
      await put('entries', rec); toast('保存しました'); location.hash = dayHref(e.date);
    };
    root.querySelector('#en-del')?.addEventListener('click', async () => {
      if (await confirmSheet('この記録を削除しますか', `${esc(m.name)}（${jpDate(e.date)}）。元に戻せません。`, { ok: '削除する', danger: true })) { await del('entries', e.id); toast('削除しました'); location.hash = dayHref(e.date); }
    });
  }
  render();
}
