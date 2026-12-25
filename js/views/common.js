// 画面をまたいで使う部品
import { S, put, catById, menuById } from '../db.js';
import { PARTS, ITEMS, PART_LABEL, ITEM_LABEL, PLYO_WEIGHTS } from '../seed.js';
import { isNum, zscore, addDays } from '../calc.js';
import { seqColor, seqInk } from '../charts.js';
import { esc, COLORS } from '../ui.js';

// ★よく使う：選ぶ一覧の上に出す。押すたびに付け外し
export const starBtn = m => `<button class="star ${m.fav ? 'on' : ''}" data-fav="${m.id}" aria-label="${m.fav ? 'よく使うから外す' : 'よく使うに入れる'}" aria-pressed="${!!m.fav}">${m.fav ? '★' : '☆'}</button>`;
export async function toggleFav(id) { const m = menuById(id); if (!m) return; const rec = { ...m, fav: !m.fav }; delete rec.demo; await put('menus', rec); return rec.fav; }
// ★→よく使う回数→登録順
export const favSort = (freq = new Map()) => (a, b) => (!!b.fav - !!a.fav) || (freq.get(b.id) || 0) - (freq.get(a.id) || 0) || a.order - b.order;

// プライオボールの重さの候補：決まった重さ＋これまでに記録した重さ（自分のボールも1タップで選べる）
export const plyoWeights = () => [...new Set([...PLYO_WEIGHTS, ...S.entries.flatMap(e => (e.data?.sets || []).map(s => s.g)).filter(g => isNum(g) && g > 0)])].sort((a, b) => a - b);
export const gLabel = g => (g >= 1000 ? `${g / 1000}kg` : `${g}g`);
// 重さのボタン。sel＝いま選んでいる行の重さ
export const plyoChips = (sel, attr = '') => `<p class="note">色の付いた行に入ります。行を押すと切り替わります</p><div class="chipsel pw" ${attr}>${plyoWeights().map(g => `<button class="vchip ${g === sel ? 'x' : ''}" data-g="${g}">${gLabel(g)}</button>`).join('')}</div>`;

// 6部位×3項目の表。two=true で2列（ホーム用）
export function bodyTable(parts = {}, { sel = null, two = false } = {}) {
  const cell = (p, it) => { const v = parts?.[p]?.[it]; return `<td class="c num disp ${sel === `${p}:${it}` ? 'sel' : ''}" data-cell="${p}:${it}" style="background:${isNum(v) ? seqColor(v) : 'var(--surf2)'};color:${isNum(v) ? seqInk(v) : 'var(--ink3)'}">${isNum(v) ? v : '–'}</td>`; };
  const head = `<th></th>${ITEMS.map(([, l]) => `<th>${l}</th>`).join('')}`;
  if (two) {
    const rows = [0, 1, 2].map(i => [PARTS[i], PARTS[i + 3]]);
    return `<table class="bt"><tr>${head}${head}</tr>${rows.map(r => `<tr>${r.map(([p, l]) => `<td class="p">${l}</td>${ITEMS.map(([it]) => cell(p, it)).join('')}`).join('')}</tr>`).join('')}</table>`;
  }
  return `<table class="bt"><tr>${head}</tr>${PARTS.map(([p, l]) => `<tr><td class="p">${l}</td>${ITEMS.map(([it]) => cell(p, it)).join('')}</tr>`).join('')}</table>`;
}

// その日の体の状態（練習後があれば練習後、無ければ朝）
export function bodyOn(date, timing) {
  if (timing) return S.body.find(b => b.date === date && b.timing === timing) || null;
  return S.body.find(b => b.date === date && b.timing === 'post') || S.body.find(b => b.date === date && b.timing === 'am') || null;
}

// 部位の「普段との差」：直前 28 日の同じタイミングを基準にした z
export function bodyZ(rec) {
  if (!rec) return [];
  const from = addDays(rec.date, -28), base = S.body.filter(b => b.timing === rec.timing && b.date < rec.date && b.date >= from), out = [];
  for (const [p] of PARTS) for (const [it] of ITEMS) {
    const x = rec.parts?.[p]?.[it]; if (!isNum(x)) continue;
    const bv = base.map(b => b.parts?.[p]?.[it]), z = zscore(x, bv); if (isNum(z)) out.push({ p, it, z, x, label: `${PART_LABEL[p]} ${ITEM_LABEL[it]}`, n: bv.filter(isNum).length });
  }
  return out.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
}

export const catColor = catId => { const c = catById(catId); return c ? COLORS(c.slot) : 'var(--ink3)'; };
export const menuLabel = id => esc(menuById(id)?.name || '（削除されたメニュー）');
// その日に実施した大分類（色の点に使う）
export function catsOn(date) {
  const set = new Set(); for (const e of S.entries) if (e.date === date) { const m = menuById(e.menuId); if (m) set.add(m.catId); }
  return S.cats.filter(c => set.has(c.id));
}
