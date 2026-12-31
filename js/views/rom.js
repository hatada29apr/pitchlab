import { dayHref } from '../mode.js';
import { S, put, del, uid, profile } from '../db.js';
import { isNum, mean, mdc } from '../calc.js';
import { esc, nav, num, toast, confirmSheet, sheet, fmtSigned, jpDate, icon } from '../ui.js';
import { romDerived, romGen } from '../vars.js';
import { ROM_ITEMS, ROM_BY_KEY, SIDE_LABEL, SIDE_KEYS, ROM_GROUPS, ROM_COMMON } from '../seed.js';
import { guideOf, inRange, TEST_GUIDE } from '../romguide.js';
import { mountFig } from '../romfig.js';
import { measurePhoto } from './romphoto.js';

const isPhoto = (r, key, side) => r.src?.[key]?.[side] === 'photo';
// 同じ測定法・同じ測り方（写真か、それ以外か。v1.11 で姿勢を変えた項目は新旧も）・同じ項目の過去値（その記録より前）
const history = (method, key, side, beforeDate, exceptId, photo = false, gen = 2) => S.rom.filter(r => (r.method || 'passive') === method && isPhoto(r, key, side) === photo && romGen(r, key, side) === gen && r.id !== exceptId && r.date < beforeDate && isNum(r.v?.[key]?.[side])).map(r => r.v[key][side]);
export function compare(method, key, side, value, date, id, photo = false, gen = 2) {
  const h = history(method, key, side, date, id, photo, gen), base = h.slice(-8);
  const b = base.length >= 3 ? mean(base) : null, m = mdc(h.slice(-10));
  const diff = isNum(value) && isNum(b) ? value - b : null;
  return { base: b, diff, mdc: m?.mdc95 ?? null, over: isNum(diff) && m ? Math.abs(diff) > m.mdc95 : false, n: h.length };
}

export function view(root, params) {
  const isNew = params[0] === 'new';
  const rec = isNew ? { id: uid('r'), date: params[1], method: 'passive', hrs: null, stretch: 'pre', pain: null, v: {}, pv: 2 } : structuredClone(S.rom.find(r => r.id === params[0]) || {});
  if (!rec.id) { root.innerHTML = '<p class="empty">記録が見つかりません</p>'; return; }

  let asking = false; // 測り方を確かめている間は、保存や切り替えを受け付けない
  const stash = {}; rec.method = rec.method || 'passive';
  function render() {
    const items = ROM_ITEMS.filter(it => (rec.method === 'self' ? it.self : !it.only)), dv = romDerived(rec.v, rec.src);
    root.innerHTML = `${nav('Mobility', `${jpDate(rec.date)} ・ 可動域`, `<button class="act" id="r-save">保存</button>`, dayHref(rec.date))}
    <div class="body">
      <div class="seg" id="r-meth"><button data-m="passive" class="${rec.method !== 'self' ? 'on' : ''}">他動・補助あり</button><button data-m="self" class="${rec.method === 'self' ? 'on' : ''}">セルフ</button></div>
      <div class="grid3">
        <label class="fld"><span class="cap">投球後 時間</span><input class="inp num" id="r-hrs" inputmode="decimal" value="${rec.hrs ?? ''}" placeholder="時間"></label>
        <div class="fld"><span class="cap">ストレッチ</span><div class="seg mini" id="r-st">${[['pre', '前'], ['post', '後']].map(([k, l]) => `<button data-s="${k}" class="${rec.stretch === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <label class="fld"><span class="cap">痛み 0-10</span><input class="inp num" id="r-pain" inputmode="numeric" value="${rec.pain ?? ''}"></label>
      </div>
      <div class="card"><div class="hd"><b>測定値</b><button class="em" id="r-how">${icon('info', 'sm')} 測定のしかた</button></div>
        <p class="note">数値を直接入れるか、「写真」で測ります。項目名を押すと測り方の図が出ます。★は<a href="#/key">重要管理項目</a>です。</p>
        <table class="rom" id="r-tab"><tr><th>項目</th><th>左右</th><th>値</th><th>基準比</th></tr>
        ${ROM_GROUPS.map(([gk, gl]) => { const its = items.filter(it => (it.g || 'sh') === gk); return its.length ? `<tr class="g"><td colspan="4">${gl}</td></tr>` + its.map(it => SIDE_LABEL[it.sides].map((sl, si) => { const side = SIDE_KEYS[it.sides][si], v = rec.v[it.key]?.[side], ph = isPhoto(rec, it.key, side), c = compare(rec.method, it.key, side, v, rec.date, rec.id, ph, romGen(rec, it.key, side)), g = guideOf(it.key, rec.method);
          return `<tr><td>${si ? '' : `<button class="rom-g" data-g="${it.key}">${esc(it.label)}${it.star ? '<i class="kstar">★ 重要</i>' : ''}<span>測り方</span></button>`}</td><td class="muted small">${it.unit || sl}</td><td><input class="in num" data-k="${it.key}" data-s="${side}" inputmode="decimal" value="${v ?? ''}" aria-label="${esc(it.label)} ${sl}">${g.photo ? `<button class="rom-p ${ph ? 'on' : ''}" data-p="${it.key}" data-side="${side}" aria-label="${esc(it.label)} ${sl} を写真で測る">写真</button>` : '<span class="rom-p none"></span>'}</td><td class="num small">${isNum(c.diff) ? fmtSigned(c.diff) : '—'}${c.over ? '<span class="flag">MDC超</span>' : ''}</td></tr>`; }).join('')).join('') : ''; }).join('')}
        </table></div>
      <div class="kpis"><div><div class="cap">TRM</div><div class="v disp num">${dv.trmT ?? '—'}<small>/${dv.trmN ?? '—'}</small></div><div class="d n">左右差 ${dv.trmDiff ?? '—'}</div></div>
        <div><div class="cap">GIRD</div><div class="v disp num">${dv.gird ?? '—'}<small>°</small></div><div class="d n">反対IR − 投球IR</div></div>
        <div><div class="cap">ER Gain</div><div class="v disp num">${dv.erg ?? '—'}<small>°</small></div><div class="d n">投球ER − 反対ER</div></div></div>
      ${dv.mixed ? '<p class="note"><b>写真で測った値とそれ以外の値が混ざる組み合わせは、計算しません（—）。</b></p>' : ''}
      <p class="note">基準比＝同じ測定法（写真で測った値は写真どうし）の直近8回の平均との差（3回以上で表示）。MDC は自分の連続測定の差から計算し、超えた変化だけに印を付ける。GIRD は必ず ER 増加量・TRM と一緒に見る（内旋が減っても外旋が増えていれば投球への適応のことがある）。判定の色は付けない。</p>
      ${isNew ? '' : '<button class="btn2 danger-t" id="r-del">この測定を削除</button>'}
    </div>`;
    bind();
  }
  function read() {
    root.querySelectorAll('#r-tab [data-k]').forEach(i => { const k = i.dataset.k, s = i.dataset.s, v = num(i.value); rec.v[k] = rec.v[k] || {}; if (isNum(v)) rec.v[k][s] = v; else { delete rec.v[k][s]; if (rec.src?.[k]) delete rec.src[k][s]; } });
    rec.hrs = num(root.querySelector('#r-hrs').value); rec.pain = num(root.querySelector('#r-pain').value);
  }
  // v1.10 までの記録に、今の測り方の値を入れた印
  function renew(k, s) { if (!(rec.pv >= 2)) { rec.re = rec.re || {}; rec.re[k] = { ...(rec.re[k] || {}), [s]: 1 }; } }
  function bind() {
    root.querySelector('#r-meth').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; if (asking || b.dataset.m === rec.method) return; read();
      // 測り方が違う値を持ち越さない。それぞれ別の記録として持ち、保存のときに両方残す
      stash[rec.method] = { id: rec.id, v: rec.v, src: rec.src, re: rec.re, pv: rec.pv }; rec.method = b.dataset.m; const o = stash[rec.method] || { id: uid('r'), pv: 2 }; delete stash[rec.method];
      rec.id = o.id; rec.v = o.v || {}; rec.src = o.src || {}; rec.pv = o.pv; if (o.re) rec.re = o.re; else delete rec.re; render(); };
    root.querySelector('#r-st').onclick = e => { const b = e.target.closest('[data-s]'); if (!b || asking) return; read(); rec.stretch = b.dataset.s; render(); };
    root.querySelector('#r-tab').addEventListener('change', async e => {
      if (asking) return;
      const k = e.target.dataset.k, s = e.target.dataset.s, v = num(e.target.value), was = rec.v[k]?.[s];
      if (isNum(v) && !isNum(was)) renew(k, s);
      if (isNum(v) && isNum(was) && v !== was) { // 値を書き換えたときは、どの測り方の値かを確かめる（別の測り方と混ぜない）
        const photo = isPhoto(rec, k, s), old = romGen(rec, k, s) === 1;
        if (photo || old) {
          asking = true; const c = await sheet(`<h3 class="sh-t">どちらの値ですか</h3><p class="sh-b">測り方が違う値は、別々に比べます。</p><button class="btn2 wide" data-c="same">${photo ? '写真で測った値を直した' : '以前の測り方の値を、書き直した'}</button><button class="btn2 wide" data-c="new">${photo ? '角度計などで測り直した' : '今の測り方で測り直した'}</button><button class="btn2 wide" data-close>元の値に戻す</button>`, { onMount: (el, close) => el.addEventListener('click', q => { const b = q.target.closest('[data-c]'); if (b) close(b.dataset.c); }) });
          asking = false; if (!root.isConnected) return;
          if (!c) e.target.value = was;
          else if (c === 'new' && photo) delete rec.src[k][s];
          if (c === 'new') renew(k, s);
        }
      }
      read(); const y = root.querySelector('.body').scrollTop; render(); root.querySelector('.body').scrollTop = y; });
    root.querySelector('#r-how').onclick = async () => {
      const k = await sheet(`<h3 class="sh-t">可動域の測りかた</h3><p class="sh-b">${esc(ROM_COMMON)}</p>${ROM_ITEMS.filter(it => (rec.method === 'self' ? it.self : !it.only)).map(it => `<button class="btn2 wide" data-h="${it.key}">${esc(it.label)}</button>`).join('')}<button class="btn2 wide" data-close>閉じる</button>`, { cls: 'tall', onMount: (el, close) => el.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) close(b.dataset.h); }) });
      if (k) openGuide(k, rec.method);
    };
    root.querySelector('#r-tab').addEventListener('click', async e => {
      const g = e.target.closest('[data-g]'), p = e.target.closest('[data-p]');
      if (g) { openGuide(g.dataset.g, rec.method); return; }
      if (!p || asking) return;
      read(); const k = p.dataset.p, sd = p.dataset.side, it = ROM_BY_KEY[k], hand = profile().hand;
      // 投球側・軸脚＝利き手側、反対側・踏込脚＝その反対
      const right = (sd === 'T' || sd === 'P') === (hand === 'R'), label = SIDE_LABEL[it.sides][sd === 'N' || sd === 'P' ? 1 : 0];
      const a = await measurePhoto({ title: `${it.label}・${label}（${right ? '右' : '左'}）`, guide: guideOf(k, rec.method) });
      if (a === null || !root.isConnected) return;
      rec.v[k] = { ...(rec.v[k] || {}), [sd]: a }; rec.src = rec.src || {}; rec.src[k] = { ...(rec.src[k] || {}), [sd]: 'photo' }; renew(k, sd); render();
    });
    root.querySelector('#r-save').onclick = async () => {
      if (asking) return;
      read(); for (const k of Object.keys(rec.src || {})) if (!Object.keys(rec.src[k]).length) delete rec.src[k];
      for (const k of Object.keys(rec.v)) if (!Object.keys(rec.v[k]).length) delete rec.v[k];
      const filled = o => Object.values(o.v).some(x => Object.keys(x).length), others = Object.values(stash);
      if (!Object.keys(rec.v).length && !others.some(filled)) { toast('値が入っていません'); return; }
      const bad = Object.entries(rec.v).flatMap(([k, o]) => Object.entries(o).filter(([, v]) => !inRange(k, v)).map(([s]) => [k, s]))[0];
      if (bad) { toast(`${ROM_BY_KEY[bad[0]].label}の値を確かめてください`); root.querySelector(`[data-k="${bad[0]}"][data-s="${bad[1]}"]`)?.focus(); return; }
      rec.ts = rec.ts || Date.now(); delete rec.demo;
      for (const [method, o] of Object.entries(stash)) { // 切り替える前に入れた、もう一方の測定法の値
        const v = Object.fromEntries(Object.entries(o.v).filter(([, x]) => Object.keys(x).length));
        if (!Object.keys(v).length) { if (S.rom.some(r => r.id === o.id)) await del('rom', o.id); continue; } // 全部空にした記録は残さない
        if (Object.entries(v).some(([k, x]) => Object.values(x).some(y => !inRange(k, y)))) { toast(`${method === 'self' ? 'セルフ' : '他動'}の値を確かめてください`); return; }
        const r = { ...rec, ...o, method, v }; if (!o.re) delete r.re; await put('rom', r);
      }
      if (Object.keys(rec.v).length) await put('rom', rec); else if (S.rom.some(r => r.id === rec.id)) await del('rom', rec.id);
      toast('保存しました'); location.hash = dayHref(rec.date);
    };
    root.querySelector('#r-del')?.addEventListener('click', async () => { if (await confirmSheet('この測定を削除しますか', '元に戻せません。', { ok: '削除する', danger: true })) { await del('rom', params[0]); location.hash = dayHref(rec.date); } });
  }
  render();
}

// 測り方の図と手順
export const openGuide = (key, method = 'passive') => showGuide(guideOf(key, method), ROM_BY_KEY[key].label);
export const openTestGuide = kind => showGuide(TEST_GUIDE[kind], TEST_GUIDE[kind].label);
function showGuide(g, label) {
  const li = a => a.map(t => `<li>${esc(t)}</li>`).join('');
  return sheet(`<h3 class="sh-t">${esc(label)}の測り方</h3><p class="sh-b">${esc(g.who)}</p><div id="g-fig"></div>
    <p class="note">図を左右になぞると向きが変わります。右の腕・脚の例です。角度は説明用で、正常値や目標値ではありません。</p>
    <ol class="g-l">${li(g.steps)}</ol><div class="g-ng"><b>気をつけること</b><ul class="g-l">${li(g.ng)}<li>痛みが出たら中止する</li></ul></div>
    ${g.err ? `<p class="note">${esc(g.err)}</p>` : ''}<p class="note">出典：${g.src.map(esc).join('、')}</p><button class="btn2 wide" data-close>閉じる</button>`,
    { cls: 'tall', onMount: el => mountFig(el.querySelector('#g-fig'), g.fig, { o: g.o || 0, fixed: !['elb', 'thor', 'chest', 'er', 'mb', 'bj'].includes(g.fig) }) });
}
