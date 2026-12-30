import { dayHref } from '../mode.js';
import { gl } from '../glossary.js';
import { S, KV, setKV, dayOf, menuById } from '../db.js';
import { pad, isNum } from '../calc.js';
import { esc, nav, today, icon, enDate, jpDate } from '../ui.js';
import { seqColor } from '../charts.js';
import { catsOn, bodyOn, catColor } from './common.js';
import { entryStats } from '../vars.js';
import { PARTS, ITEMS, PART_LABEL, ITEM_LABEL } from '../seed.js';

const ME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const maxFatigue = b => { let m = null; if (!b) return m; for (const [p] of PARTS) for (const [it] of ITEMS) { const v = b.parts?.[p]?.[it]; if (isNum(v) && it !== 'p' && (m === null || v > m)) m = v; } return m; };

const MODES = [['c', '練習'], ['l', '負荷'], ['f', '疲労・張り']];
let yMode = 'c';
const seg = (on, y, m) => `<div class="seg" id="cal-seg"><a href="#/cal/${y}-${pad(m)}" class="${on === 'm' ? 'on' : ''}">月</a><a href="#/cal/${y}" class="${on === 'y' ? 'on' : ''}">年</a></div>`;

// 1年分。月ごとの小さなカレンダーを並べ、月を押すと月の表示へ移る
function yearView(root, y) {
  const t = today(), ty = +t.slice(0, 4), days = [], srpe = new Map();
  for (let m = 1; m <= 12; m++) for (let d = 1, n = new Date(y, m, 0).getDate(); d <= n; d++) {
    const ds = `${y}-${pad(m)}-${pad(d)}`, day = dayOf(ds), b = bodyOn(ds), cats = catsOn(ds);
    if (day && isNum(day.min) && isNum(day.rpe)) srpe.set(ds, day.min * day.rpe);
    days.push({ ds, m, fut: ds > t, rest: !!day?.rest, cats, fz: maxFatigue(b), rec: !!(day || b || S.perf.some(p => p.date === ds) || S.rom.some(r => r.date === ds)) });
  }
  const top = Math.max(0, ...srpe.values()), done = days.filter(d => d.cats.length && !d.rest), per = m => done.filter(d => d.m === m).length;
  const cell = d => {
    if (yMode === 'c') {
      if (d.rest) return '<i class="r"></i>';
      if (d.cats.length) { const k = 100 / d.cats.length; return `<i style="background:linear-gradient(90deg,${d.cats.map((c, i) => `${catColor(c.id)} ${i * k}% ${(i + 1) * k}%`).join(',')})"></i>`; }
      return `<i class="${d.rec ? 'rec' : d.fut ? 'f' : ''}"></i>`;
    }
    const v = yMode === 'l' ? (srpe.has(d.ds) && top ? (srpe.get(d.ds) / top) * 10 : null) : d.fz;
    return isNum(v) ? `<i class="v" style="background:${seqColor(v)}"></i>` : `<i class="${d.fut ? 'f' : ''}"></i>`;
  };
  const scale = `<span>弱い</span><span class="ysc">${[1, 3, 5, 6, 8, 10].map(v => `<i style="background:${seqColor(v)}"></i>`).join('')}</span><span>強い</span><span><i class="ybx"></i>記録なし</span>`;
  const lg = yMode === 'c' ? S.cats.filter(c => !c.hidden).map(c => `<span><i class="ybx" style="background:${catColor(c.id)}"></i>${esc(c.name)}</span>`).join('') + '<span><i class="ybx r"></i>休養日</span><span><i class="ybx rec"></i>体の状態などだけ</span>' : scale;
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  root.innerHTML = `${nav(String(y), `${y}年 ・ カレンダー`, `<a class="act" href="#/cal/${ty}">今年</a>`)}
  <div class="body">${seg('y', y, y === ty ? +t.slice(5, 7) : 1)}
    <div class="monthnav"><a href="#/cal/${y - 1}" class="iconbtn" aria-label="前の年">${icon('back')}</a><span class="cap">${y}</span><a href="#/cal/${y + 1}" class="iconbtn" aria-label="次の年">${icon('next')}</a></div>
    <div class="kpis" id="y-sum"><div><div class="cap">練習した日</div><div class="v disp num">${done.length}</div></div><div><div class="cap">休養日</div><div class="v disp num">${days.filter(d => d.rest).length}</div></div><div><div class="cap">最も多い月</div><div class="v disp num">${Math.max(...months.map(per))}<small>日</small></div></div></div>
    <div class="seg" id="y-mode">${MODES.map(([k, l]) => `<button data-m="${k}" class="${yMode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="yr" id="yr">${months.map(m => `<a class="mo ${t.slice(0, 7) === `${y}-${pad(m)}` ? 'now' : ''}" href="#/cal/${y}-${pad(m)}" aria-label="${m}月 練習${per(m)}日"><span class="mh"><b>${m}月</b><span class="num">${per(m)}日</span></span><span class="mg">${'<i class="e"></i>'.repeat(new Date(y, m - 1, 1).getDay())}${days.filter(d => d.m === m).map(cell).join('')}</span></a>`).join('')}</div>
    <div class="ylg">${lg}</div>
    <p class="note">${yMode === 'c' ? '色＝その日に行った大分類。何も無い日＝未入力' : yMode === 'l' ? `濃さ＝その日の${gl('sRPE')}。この年でいちばん高い日を最大とした目安` : `濃さ＝その日の${gl('疲労')}・${gl('張り')}のいちばん高い値（0〜10）`} ・ 月を押すとその月の表示に移ります</p>
  </div>`;
  root.querySelector('#y-mode').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { yMode = b.dataset.m; yearView(root, y); } };
}

export function view(root, params) {
  if (/^\d{4}$/.test(params[0] || '')) { yearView(root, +params[0]); return; }
  const t = today(), ym = params[0] || t.slice(0, 7), [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1), nDays = new Date(y, m, 0).getDate(), lead = first.getDay();
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`, next = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
  let cells = ['日', '月', '火', '水', '木', '金', '土'].map(d => `<div class="h">${d}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += '<div class="d o"></div>';
  for (let d = 1; d <= nDays; d++) {
    const ds = `${y}-${pad(m)}-${pad(d)}`, day = dayOf(ds), cats = catsOn(ds), b = bodyOn(ds), fz = maxFatigue(b);
    let inner = '';
    if (day?.rest) inner += '<span class="rest">休み</span>';
    else if (cats.length) inner += `<span class="dots">${cats.map(c => `<i style="--cc:${catColor(c.id)}"></i>`).join('')}</span>`;
    else if (day || b || S.perf.some(p => p.date === ds) || S.rom.some(r => r.date === ds)) inner += '<span class="rec">記録</span>'; // メニュー以外だけ付けた日も空白に見せない
    if (isNum(fz) && fz >= 5) inner += `<span class="fb" style="--fc:${seqColor(fz)}"></span>`;
    cells += `<button class="d ${ds === t ? 't' : ''} ${ds > t ? 'fut' : ''} num" data-date="${ds}" aria-label="${ds}">${d}${inner}</button>`;
  }
  root.innerHTML = `${nav(ME[m - 1], `${y}年${m}月 ・ カレンダー`, `<a class="act" href="#/cal/${t.slice(0, 7)}">今日</a>`)}
  <div class="body">${seg('m', y, m)}
    <div class="monthnav"><a href="#/cal/${prev}" class="iconbtn" aria-label="前の月">${icon('back')}</a><span class="cap">${y} / ${pad(m)}</span><a href="#/cal/${next}" class="iconbtn" aria-label="次の月">${icon('next')}</a></div>
    <div class="chips">${S.cats.filter(c => !c.hidden).map(c => `<span class="chip" style="--cc:${catColor(c.id)}">${esc(c.name)}</span>`).join('')}</div>
    <div class="cal" id="cal">${cells}</div>
    <p class="note">四角＝実施した${gl('大分類')} ・ 上端の色帯＝${gl('疲労')}や${gl('張り')}が5以上（濃いほど強い）・ 休み＝休養日 ・ 記録＝体の状態などだけ付けた日 ・ 何も無い日＝未入力。日を押すと中身が見られます</p>
  </div>`;
  root.querySelector('#cal').addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (b) openDay(root, b.dataset.date); });
}

function openDay(root, ds) {
  if (!KV.tour?.cal) setKV('tour', { ...(KV.tour || {}), cal: true }); // はじめの3ステップ
  root.querySelector('.daysheet')?.remove();
  const ents = S.entries.filter(e => e.date === ds), day = dayOf(ds), perf = S.perf.filter(p => p.date === ds && p.kind === 'velo'), b = bodyOn(ds), { md, wd } = enDate(ds);
  const el = document.createElement('div'); el.className = 'daysheet';
  el.innerHTML = `<div class="ds-h"><b class="disp">${md} <span>${wd}</span></b><a class="em" href="${dayHref(ds)}" id="ds-go">記録・編集 →</a></div>
    ${day?.rest ? '<div class="row"><span>休養日</span></div>' : ''}
    ${ents.slice(0, 5).map(e => { const mm = menuById(e.menuId); return `<div class="row"><span><span class="bar4" style="--cc:${catColor(mm?.catId)}"></span>${esc(mm?.name || '—')}</span><span class="num muted">${esc(entryStats(e, mm).text)}</span></div>`; }).join('')}
    ${ents.length > 5 ? `<div class="row muted">ほか ${ents.length - 5} 件</div>` : ''}
    ${perf.map(p => `<div class="row"><span>球速</span><span class="num muted">平均 ${p.avg ?? '—'} ・ 最高 ${p.max ?? '—'}</span></div>`).join('')}
    ${day && isNum(day.min) && isNum(day.rpe) ? `<div class="row"><span>${gl('sRPE')}</span><span class="num muted">${day.min}分 × RPE ${day.rpe} ＝ ${day.min * day.rpe} AU</span></div>` : ''}
    ${(() => { const v = b ? Object.entries(b.parts || {}).flatMap(([p, o]) => Object.entries(o || {}).filter(([, x]) => isNum(x)).map(([it, x]) => [`${PART_LABEL[p] || p}の${ITEM_LABEL[it] || it}`, x])).sort((a, c) => c[1] - a[1]).slice(0, 3) : []; return v.length ? `<div class="row"><span>体の状態</span><span class="num muted">${v.map(([l, x]) => `${esc(l)} ${x}`).join(' ・ ')}</span></div>` : ''; })()}
    ${!ents.length && !day && !b && !perf.length ? `<p class="empty">${jpDate(ds)} は未入力です</p>` : ''}
    <button class="sheet-x" aria-label="閉じる">${icon('x')}</button>`;
  root.appendChild(el); el.querySelector('.sheet-x').onclick = () => el.remove();
}
