import { dayHref } from '../mode.js';
import { S, put, del, uid } from '../db.js';
import { isNum, mean, mdc } from '../calc.js';
import { esc, nav, num, toast, confirmSheet, sheet, fmtSigned, jpDate, icon } from '../ui.js';
import { romDerived } from '../vars.js';
import { ROM_ITEMS, SIDE_LABEL, ROM_COMMON } from '../seed.js';

// 同じ測定法・同じ項目の過去値（その記録より前）
const history = (method, key, side, beforeDate, exceptId) => S.rom.filter(r => (r.method || 'passive') === method && r.id !== exceptId && r.date < beforeDate && isNum(r.v?.[key]?.[side])).map(r => r.v[key][side]);
export function compare(method, key, side, value, date, id) {
  const h = history(method, key, side, date, id), base = h.slice(-8);
  const b = base.length >= 3 ? mean(base) : null, m = mdc(h.slice(-10));
  const diff = isNum(value) && isNum(b) ? value - b : null;
  return { base: b, diff, mdc: m?.mdc95 ?? null, over: isNum(diff) && m ? Math.abs(diff) > m.mdc95 : false, n: h.length };
}

export function view(root, params) {
  const isNew = params[0] === 'new';
  const rec = isNew ? { id: uid('r'), date: params[1], method: 'passive', hrs: null, stretch: 'pre', pain: null, v: {} } : structuredClone(S.rom.find(r => r.id === params[0]) || {});
  if (!rec.id) { root.innerHTML = '<p class="empty">記録が見つかりません</p>'; return; }

  function render() {
    const items = ROM_ITEMS.filter(it => rec.method !== 'self' || it.self), dv = romDerived(rec.v);
    root.innerHTML = `${nav('Mobility', `${jpDate(rec.date)} ・ 可動域`, `<button class="act" id="r-save">保存</button>`, dayHref(rec.date))}
    <div class="body">
      <div class="seg" id="r-meth"><button data-m="passive" class="${rec.method !== 'self' ? 'on' : ''}">他動・補助あり</button><button data-m="self" class="${rec.method === 'self' ? 'on' : ''}">セルフ</button></div>
      <div class="grid3">
        <label class="fld"><span class="cap">投球後 時間</span><input class="inp num" id="r-hrs" inputmode="decimal" value="${rec.hrs ?? ''}" placeholder="時間"></label>
        <div class="fld"><span class="cap">ストレッチ</span><div class="seg mini" id="r-st">${[['pre', '前'], ['post', '後']].map(([k, l]) => `<button data-s="${k}" class="${rec.stretch === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <label class="fld"><span class="cap">痛み 0-10</span><input class="inp num" id="r-pain" inputmode="numeric" value="${rec.pain ?? ''}"></label>
      </div>
      <div class="card"><div class="hd"><b>測定値（度）</b><button class="em" id="r-how">${icon('info', 'sm')} 測定のしかた</button></div>
        <table class="rom" id="r-tab"><tr><th>項目</th><th>左右</th><th>値</th><th>基準比</th></tr>
        ${items.map(it => SIDE_LABEL[it.sides].map((sl, si) => { const side = it.sides === 'LP' ? (si ? 'P' : 'L') : (si ? 'N' : 'T'), v = rec.v[it.key]?.[side], c = compare(rec.method, it.key, side, v, rec.date, rec.id);
          return `<tr><td>${si ? '' : esc(it.label)}</td><td class="muted small">${sl}</td><td><input class="in num" data-k="${it.key}" data-s="${side}" inputmode="decimal" value="${v ?? ''}" aria-label="${esc(it.label)} ${sl}"></td><td class="num small">${isNum(c.diff) ? fmtSigned(c.diff) : '—'}${c.over ? '<span class="flag">MDC超</span>' : ''}</td></tr>`; }).join('')).join('')}
        </table></div>
      <div class="kpis"><div><div class="cap">TRM</div><div class="v disp num">${dv.trmT ?? '—'}<small>/${dv.trmN ?? '—'}</small></div><div class="d n">左右差 ${dv.trmDiff ?? '—'}</div></div>
        <div><div class="cap">GIRD</div><div class="v disp num">${dv.gird ?? '—'}<small>°</small></div><div class="d n">反対IR − 投球IR</div></div>
        <div><div class="cap">ER Gain</div><div class="v disp num">${dv.erg ?? '—'}<small>°</small></div><div class="d n">投球ER − 反対ER</div></div></div>
      <p class="note">基準比＝同じ測定法の直近8回の平均との差（3回以上で表示）。MDC は自分の連続測定の差から計算し、超えた変化だけに印を付ける。GIRD は必ず ER 増加量・TRM と一緒に見る（内旋が減っても外旋が増えていれば投球への適応のことがある）。判定の色は付けない。</p>
      ${isNew ? '' : '<button class="btn2 danger-t" id="r-del">この測定を削除</button>'}
    </div>`;
    bind();
  }
  function read() {
    root.querySelectorAll('#r-tab [data-k]').forEach(i => { const k = i.dataset.k, s = i.dataset.s, v = num(i.value); rec.v[k] = rec.v[k] || {}; if (isNum(v)) rec.v[k][s] = v; else delete rec.v[k][s]; });
    rec.hrs = num(root.querySelector('#r-hrs').value); rec.pain = num(root.querySelector('#r-pain').value);
  }
  function bind() {
    root.querySelector('#r-meth').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; read(); rec.method = b.dataset.m; render(); };
    root.querySelector('#r-st').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; read(); rec.stretch = b.dataset.s; render(); };
    root.querySelector('#r-tab').addEventListener('change', () => { read(); const y = root.querySelector('.body').scrollTop; render(); root.querySelector('.body').scrollTop = y; });
    root.querySelector('#r-how').onclick = () => sheet(`<h3 class="sh-t">可動域の測りかた</h3><p class="sh-b">${esc(ROM_COMMON)}</p>${ROM_ITEMS.map(it => `<div class="how"><b>${esc(it.label)}</b><p>${esc(it.how)}</p></div>`).join('')}<button class="btn2" data-close>閉じる</button>`, { cls: 'tall' });
    root.querySelector('#r-save').onclick = async () => {
      read(); for (const k of Object.keys(rec.v)) if (!Object.keys(rec.v[k]).length) delete rec.v[k];
      if (!Object.keys(rec.v).length) { toast('値が入っていません'); return; }
      rec.ts = rec.ts || Date.now(); delete rec.demo; await put('rom', rec); toast('保存しました'); location.hash = dayHref(rec.date);
    };
    root.querySelector('#r-del')?.addEventListener('click', async () => { if (await confirmSheet('この測定を削除しますか', '元に戻せません。', { ok: '削除する', danger: true })) { await del('rom', rec.id); location.hash = dayHref(rec.date); } });
  }
  render();
}
