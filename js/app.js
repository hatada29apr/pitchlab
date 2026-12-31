// 起動・ルーター・タブ・service worker。
import { init, KV, setKV } from './db.js';
import { initTips, applyTheme, icon, toast, today, confirmSheet } from './ui.js';
import { initGlossary } from './glossary.js';
import { VERSION } from './version.js';
import * as home from './views/home.js';
import * as calendar from './views/calendar.js';
import * as day from './views/day.js';
import * as entry from './views/entry.js';
import * as body from './views/body.js';
import * as rom from './views/rom.js';
import * as perf from './views/perf.js';
import * as lab from './views/lab.js';
import * as menus from './views/menus.js';
import * as settings from './views/settings.js';
import * as help from './views/help.js';
import * as quick from './views/quick.js';
import * as mset from './views/mset.js';
import * as comp from './views/comp.js';
import * as keys from './views/keys.js';
import { dayHref } from './mode.js';

const ROUTES = {
  '': [home.view, 'home'], cal: [calendar.view, 'cal'], day: [day.view, 'day'], quick: [quick.view, 'day'], mset: [mset.view, 'day'], comp: [comp.view, 'home'], key: [keys.view, 'home'], entry: [entry.view, 'day'],
  body: [body.view, 'day'], rom: [rom.view, 'day'], perf: [perf.edit, 'day'], velo: [perf.velo, 'home'],
  lab: [lab.view, 'lab'], menus: [menus.view, 'menus'], settings: [settings.view, 'menus'], help: [help.view, 'menus'],
};
const TABS = [['home', '#/', 'home', 'ホーム'], ['cal', '#/cal', 'cal', 'カレンダー'], ['day', null, 'plus', '今日'], ['lab', '#/lab', 'lab', '分析'], ['menus', '#/menus', 'menu', 'メニュー']];

function parse() {
  const h = location.hash.replace(/^#\/?/, ''), [path, qs = ''] = h.split('?');
  const [name = '', ...params] = path.split('/').map(decodeURIComponent);
  return { name, params, query: Object.fromEntries(new URLSearchParams(qs)) };
}

let lastHash = null;
// 記録の画面から日の画面へ戻ったときは、元のスクロール位置に戻す（続けて下のメニューを入れられるように）
const POS = {}, CHILD = /^#\/(entry|mset|body|rom|perf|settings)\//, PARENT = /^#\/(quick|day)\//;
function route() {
  if (lastHash && location.hash !== lastHash) POS[lastHash] = window.scrollY; // 描き換える前の位置
  const root = document.getElementById('view'), { name, params, query } = parse();
  const [fn, tab] = ROUTES[name] || ROUTES[''];
  document.body.dataset.view = ROUTES[name] ? (name || 'home') : 'home';
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  document.querySelector('#tabs a[data-tab="day"]').href = dayHref(today());
  try { fn(root, params, query); } catch (e) { console.error(e); root.innerHTML = `<div class="body"><p class="empty">表示できませんでした：${String(e.message || e).replace(/</g, '&lt;')}</p><a class="btn2" href="#/">ホームへ</a></div>`; }
  if (location.hash !== lastHash) { const back = CHILD.test(lastHash || '') && PARENT.test(location.hash) && POS[location.hash] != null; window.scrollTo(0, back ? POS[location.hash] : 0); lastHash = location.hash; }
}

function tabs() {
  const nav = document.getElementById('tabs');
  nav.innerHTML = TABS.map(([k, href, ic, l]) => `<a data-tab="${k}" class="${k === 'day' ? 'plus' : ''}" href="${href || dayHref(today())}">${icon(ic)}<span>${l}</span></a>`).join('');
  // 日付をまたいで開きっぱなしでも、押した時点の「今日」へ行く
  nav.addEventListener('click', e => { const a = e.target.closest('a[data-tab="day"]'); if (a) a.href = dayHref(today()); });
}

function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const notify = w => w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => reg.installing && notify(reg.installing));
  }).catch(() => {});
  // 「更新する」を押したときだけ読み直す（初回インストール時の clients.claim でも controllerchange が来るので、それでは読み直さない）
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantReload) { wantReload = false; location.reload(); } });
}
let wantReload = false;
function showUpdate(worker) {
  if (document.getElementById('upd')) return;
  const b = document.createElement('div'); b.id = 'upd'; b.className = 'upd';
  b.innerHTML = '<span>新しい版があります</span><button class="btn sm" id="upd-go">更新する</button>';
  document.body.appendChild(b); b.querySelector('#upd-go').onclick = async () => {
    // 保存ボタンで確定する画面（種目・体の状態・可動域・成果）では、入力中の内容が消えることを先に伝える
    if (/^#\/(entry|body|rom|perf)\//.test(location.hash) && !await confirmSheet('いま更新しますか', '保存していない入力は消えます。先に「保存」を押してから更新するのが安全です。', { ok: '更新する', cancel: 'あとで' })) return;
    wantReload = true; worker.postMessage('skipWaiting');
  };
}

async function main() {
  applyTheme('auto');
  try { await init(); } catch (e) {
    document.getElementById('view').innerHTML = `<div class="body"><p class="empty">データベースを開けませんでした。プライベートブラウズでは保存できません。<br>${String(e.message || e)}</p></div>`; return;
  }
  applyTheme(KV.theme || 'auto');
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme(KV.theme || 'auto'));
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  tabs(); initTips(); initGlossary();
  window.addEventListener('hashchange', route);
  window.addEventListener('pl:rerender', route);
  document.documentElement.dataset.version = VERSION;
  route(); registerSW();
  if (!KV.welcomed) { await setKV('welcomed', true); toast('ようこそ。使い方は「メニュー」の ? から見られます'); }
}
main();
