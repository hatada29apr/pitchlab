// IndexedDB の薄い層。起動時に全件を読み込み、以後はメモリ（S）を正とし、書き込みは即時 IndexedDB へ通す。
import { SEED_CATS, SEED_MENUS } from './seed.js';

const NAME = 'pitchlab', VER = 1;
export const STORES = ['cats', 'menus', 'entries', 'days', 'body', 'rom', 'perf', 'metrics', 'views', 'kv'];
const KEY = { days: 'date', kv: 'k' };
let db = null;
export const S = Object.fromEntries(STORES.map(s => [s, []]));
export const KV = {};

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: KEY[s] || 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const tx = (stores, mode, fn) => new Promise((res, rej) => {
  const t = db.transaction(stores, mode);
  t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('保存を取り消しました'));
  // 途中で例外が出たら、それまでの clear・put も含めて丸ごと取り消す（半端な状態を残さない）
  try { fn(t); } catch (e) { try { t.abort(); } catch {} rej(e); }
});
const all = s => new Promise((res, rej) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const uid = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export async function init() {
  db = await open();
  for (const s of STORES) S[s] = await all(s);
  for (const r of S.kv) KV[r.k] = r.v;
  if (!KV.seeded) await seed();
  sortAll();
}
async function seed() {
  const cats = SEED_CATS.map((c, i) => ({ ...c, order: i, hidden: false }));
  const menus = SEED_MENUS.map((m, i) => ({ id: 'm-' + (i + 1), ...m, order: i, hidden: false }));
  await tx(['cats', 'menus', 'kv'], 'readwrite', t => {
    cats.forEach(c => t.objectStore('cats').put(c));
    menus.forEach(m => t.objectStore('menus').put(m));
    t.objectStore('kv').put({ k: 'seeded', v: true });
  });
  S.cats = cats; S.menus = menus; KV.seeded = true;
  S.kv = [...S.kv.filter(r => r.k !== 'seeded'), { k: 'seeded', v: true }]; // 書き出しに seeded を含める（読み込み時に初期メニューで上書きしないため）
}
function sortAll() {
  S.cats.sort((a, b) => a.order - b.order); S.menus.sort((a, b) => a.order - b.order);
  for (const s of ['entries', 'body', 'rom', 'perf']) S[s].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0)));
  S.days.sort((a, b) => (a.date < b.date ? -1 : 1));
}
const keyOf = (s, r) => r[KEY[s] || 'id'];

export async function put(s, rec) {
  await tx([s], 'readwrite', t => t.objectStore(s).put(rec));
  const k = keyOf(s, rec), i = S[s].findIndex(r => keyOf(s, r) === k);
  if (i >= 0) S[s][i] = rec; else S[s].push(rec);
  if (s === 'kv') KV[rec.k] = rec.v;
  sortAll(); if (s !== 'kv') changed(); // 設定値は集計に影響しない（身長は state.js のキャッシュキーに含める）
  return rec;
}
export async function putMany(s, recs) {
  await tx([s], 'readwrite', t => recs.forEach(r => t.objectStore(s).put(r)));
  for (const rec of recs) { const k = keyOf(s, rec), i = S[s].findIndex(r => keyOf(s, r) === k); if (i >= 0) S[s][i] = rec; else S[s].push(rec); }
  sortAll(); changed();
}
export async function del(s, key) {
  await tx([s], 'readwrite', t => t.objectStore(s).delete(key));
  S[s] = S[s].filter(r => keyOf(s, r) !== key); changed();
}
export async function delWhere(s, pred) {
  const gone = S[s].filter(pred); if (!gone.length) return 0;
  await tx([s], 'readwrite', t => gone.forEach(r => t.objectStore(s).delete(keyOf(s, r))));
  S[s] = S[s].filter(r => !pred(r)); changed(); return gone.length;
}
export const setKV = (k, v) => put('kv', { k, v });

// 書き出し・読み込み
// 書き出しは保存先（IndexedDB）から読み直す。別のタブで保存した分も漏らさない。全ストアを1つの読み取りで取り、時点をそろえる
export async function exportAll() {
  const data = {}; await tx(STORES, 'readonly', t => { for (const s of STORES) { const r = t.objectStore(s).getAll(); r.onsuccess = () => { data[s] = r.result; }; } });
  return { app: 'pitchlab', version: 1, exportedAt: new Date().toISOString(), data };
}
// 読み込む前の検査。記録の種類ごとに欠かせない項目
const NEED = { entries: ['menuId', 'date'], days: ['date'], body: ['date'], rom: ['date'], perf: ['date', 'kind'], menus: ['catId', 'name'], cats: ['name'] };
export function checkImport(json) {
  if (!json || json.app !== 'pitchlab' || !json.data || typeof json.data !== 'object') throw new Error('このアプリの書き出しファイルではありません');
  let n = 0;
  for (const st of STORES) {
    const a = json.data[st];
    if (!Array.isArray(a)) throw new Error(`ファイルが壊れているか、一部が欠けています（${st}）`);
    const kf = KEY[st] || 'id', seen = new Set();
    for (const r of a) {
      if (!r || typeof r !== 'object' || typeof r[kf] !== 'string' || !r[kf]) throw new Error(`ファイルが壊れています（${st} にキーの無い記録）`);
      if (seen.has(r[kf])) throw new Error(`ファイルが壊れています（${st} に同じキーの記録が2つ）`);
      seen.add(r[kf]);
      for (const f of NEED[st] || []) if (r[f] === undefined || r[f] === null || r[f] === '') throw new Error(`ファイルが壊れています（${st} に「${f}」の無い記録）`);
    }
    if (st !== 'kv') n += a.length;
  }
  if (!n) throw new Error('ファイルに記録が1件もありません。いまのデータはそのままです');
  return n;
}
// replace=false は「追加」：同じキーの記録がもうあれば今のほうを残す（上書きしない）。足した件数を返す
export async function importAll(json, { replace = true } = {}) {
  checkImport(json); // 消す前に中身を確かめる（壊れたファイル・空のファイルで今のデータを失わない）
  let added = 0;
  await tx(STORES, 'readwrite', t => {
    for (const s of STORES) {
      const os = t.objectStore(s); if (replace) os.clear();
      const have = replace ? new Set() : new Set(S[s].map(r => keyOf(s, r)));
      for (const r of json.data[s] || []) { if (have.has(keyOf(s, r))) continue; os.put(r); if (s !== 'kv') added++; }
    }
  });
  for (const s of STORES) S[s] = await all(s);
  for (const k of Object.keys(KV)) delete KV[k];
  for (const r of S.kv) KV[r.k] = r.v;
  // seeded の無い古いファイルでも、メニューが入っていれば初期メニューで上書きしない
  if (!KV.seeded && (S.cats.length || S.menus.length)) await put('kv', { k: 'seeded', v: true });
  else if (!KV.seeded) await seed();
  sortAll(); changed();
  return added;
}
export async function wipe() {
  await tx(STORES, 'readwrite', t => STORES.forEach(s => t.objectStore(s).clear()));
  for (const s of STORES) S[s] = [];
  for (const k of Object.keys(KV)) delete KV[k];
  await seed(); sortAll(); changed();
}

// 変更の通知（集計のキャッシュを捨てるため）
let ver = 0; const subs = [];
export const dataVersion = () => ver;
function changed() { ver++; subs.forEach(f => f()); }
export const onChange = f => subs.push(f);

// よく使う参照
export const catById = id => S.cats.find(c => c.id === id);
export const menuById = id => S.menus.find(m => m.id === id);
export const dayOf = date => S.days.find(d => d.date === date);
export const profile = () => ({ heightCm: KV.heightCm ?? null, hand: KV.hand || 'R' });
// その日以前で最も近い体重
export function weightOn(date) {
  let w = null;
  for (const b of S.body) { if (b.date > date) break; if (typeof b.weight === 'number' && !(w && w.date === b.date && w.am)) w = { date: b.date, am: b.timing === 'am', v: b.weight }; } // 同じ日は朝の測定を優先
  return w ? w.v : null;
}
