import { dayHref } from '../mode.js';
import { S, put, del, profile } from '../db.js';
import { isNum, ffm, ffmi } from '../calc.js';
import { esc, nav, num, toast, confirmSheet, fmt, jpDate } from '../ui.js';
import { seqColor, seqInk } from '../charts.js';
import { bodyTable, bodyOn, bodyZ } from './common.js';
import { PARTS, ITEMS, PART_LABEL, ITEM_LABEL, TIMINGS } from '../seed.js';

const SCALE = { f: '0 なし … 10 動けない', t: '0 なし … 10 強く張っている', p: '0 痛みなし … 10 投げられない' };

export function view(root, params) {
  const [ds, timing = 'post'] = params;
  const existing = bodyOn(ds, timing);
  const rec = existing ? structuredClone(existing) : { id: `${ds}|${timing}`, date: ds, timing, parts: {} };
  let sel = 'elbow:f';
  const prof = profile();

  function render() {
    const [p, it] = sel.split(':'), cur = rec.parts?.[p]?.[it];
    const f = ffm(rec.weight, rec.fat), fi = ffmi(f, prof.heightCm), z = existing ? bodyZ(rec).slice(0, 2) : [];
    root.innerHTML = `${nav('Body Check', `${jpDate(ds)} ・ 体の状態`, `<button class="act" id="b-save">保存</button>`, dayHref(ds))}
    <div class="body">
      <div class="seg" id="b-tm">${TIMINGS.map(([k, l]) => `<a href="#/body/${ds}/${k}" class="${k === timing ? 'on' : ''}">${l}</a>`).join('')}</div>
      <div class="card"><div class="hd"><b>部位 × 項目</b><button class="em" id="b-copy">前回と同じ</button></div>
        <div id="b-grid">${bodyTable(rec.parts, { sel })}</div>
        <div class="selname"><b>${PART_LABEL[p]} ・ ${ITEM_LABEL[it]}</b><span class="muted small">${SCALE[it]}</span></div>
        <div class="scale" id="b-scale">${[...Array(11).keys()].map(v => `<button class="num disp ${cur === v ? 'on' : ''}" data-v="${v}" style="background:${seqColor(v)};color:${seqInk(v)}">${v}</button>`).join('')}</div>
        <div class="btnrow mt"><button class="btn2" id="b-clear">この項目を空欄に</button><button class="btn2" id="b-next">次の項目へ</button></div>
        ${z.length ? `<p class="note">普段との差（直前28日）：${z.map(x => `${esc(x.label)} ${x.z > 0 ? '+' : ''}${x.z.toFixed(1)} SD`).join(' ・ ')}</p>` : ''}
      </div>
      <div class="card"><div class="hd"><b>体組成</b><span class="muted small">${timing === 'am' ? '朝の測定を優先して使う' : '朝の測定があればそちらを使う'}</span></div>
        <div class="grid3">
          <label class="fld"><span class="cap">体重 kg</span><input class="inp num" id="b-weight" inputmode="decimal" value="${rec.weight ?? ''}"></label>
          <label class="fld"><span class="cap">体脂肪 %</span><input class="inp num" id="b-fat" inputmode="decimal" value="${rec.fat ?? ''}"></label>
          <div class="fld"><span class="cap">FFM ・ FFMI</span><div class="calc disp num" id="b-ffm">${fmt(f)} ・ ${fmt(fi)}</div></div>
        </div>
        ${prof.heightCm ? '' : '<p class="note">FFMI を出すには、設定で身長を入れてください</p>'}<a class="em" href="#/comp" id="b-comp">推移と目標を見る ›</a>
      </div>
      ${existing ? '<button class="btn2 danger-t" id="b-del">この日の入力を削除</button>' : ''}
    </div>`;
    bind();
  }
  const order = PARTS.flatMap(([p]) => ITEMS.map(([it]) => `${p}:${it}`));
  function setVal(v) { const [p, it] = sel.split(':'); rec.parts[p] = rec.parts[p] || {}; if (v === null) delete rec.parts[p][it]; else rec.parts[p][it] = v; }
  function readComp() { rec.weight = num(root.querySelector('#b-weight').value); rec.fat = num(root.querySelector('#b-fat').value); }
  function bind() {
    root.querySelector('#b-grid').onclick = e => { const c = e.target.closest('[data-cell]'); if (!c) return; readComp(); sel = c.dataset.cell; render(); };
    root.querySelector('#b-scale').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; readComp(); setVal(+b.dataset.v); const i = order.indexOf(sel); sel = order[Math.min(order.length - 1, i + 1)]; render(); };
    root.querySelector('#b-clear').onclick = () => { readComp(); setVal(null); render(); };
    root.querySelector('#b-next').onclick = () => { readComp(); sel = order[(order.indexOf(sel) + 1) % order.length]; render(); };
    root.querySelector('#b-copy').onclick = () => {
      const prev = [...S.body].reverse().find(b => b.timing === timing && b.date < ds);
      if (!prev) { toast('前回の記録がありません'); return; }
      readComp(); rec.parts = structuredClone(prev.parts || {}); toast(`${prev.date.slice(5).replace('-', '/')} の値をコピーしました`); render();
    };
    const comp = () => { readComp(); const f = ffm(rec.weight, rec.fat); root.querySelector('#b-ffm').textContent = `${fmt(f)} ・ ${fmt(ffmi(f, prof.heightCm))}`; };
    root.querySelector('#b-weight').oninput = comp; root.querySelector('#b-fat').oninput = comp;
    root.querySelector('#b-save').onclick = async () => {
      readComp();
      const any = Object.values(rec.parts).some(o => Object.values(o).some(isNum)) || isNum(rec.weight) || isNum(rec.fat);
      if (!any) { toast('値が入っていません'); return; }
      if (isNum(rec.fat) && (rec.fat < 0 || rec.fat >= 100)) { toast('体脂肪率は 0〜100 の範囲で'); return; }
      delete rec.demo; await put('body', rec); toast('保存しました'); location.hash = dayHref(ds);
    };
    root.querySelector('#b-del')?.addEventListener('click', async () => { if (await confirmSheet('体の状態を削除しますか', `${jpDate(ds)}（${timing === 'am' ? '朝' : '練習後'}）。元に戻せません。`, { ok: '削除する', danger: true })) { await del('body', rec.id); location.hash = dayHref(ds); } });
  }
  render();
}
