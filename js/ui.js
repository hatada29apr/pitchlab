// 画面共通の部品。alert/confirm/prompt は使わない（ページが止まり、iOS の PWA でも見た目が崩れる）。
import { isNum, parseYmd, ymd } from './calc.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (v, d = 1) => (isNum(v) ? (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
export const fmtSigned = (v, d = 1) => (isNum(v) ? (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(d) : '—');
export const num = v => { if (v === '' || v === null || v === undefined) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
export const today = () => ymd(new Date());
const WD = ['日', '月', '火', '水', '木', '金', '土'], WDE = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], ME = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const jpDate = s => { const d = parseYmd(s); return `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`; };
export const enDate = s => { const d = parseYmd(s); return { md: `${ME[d.getMonth()]} ${d.getDate()}`, wd: WDE[d.getDay()] }; };
export const shortDate = s => { const d = parseYmd(s); return `${d.getMonth() + 1}/${d.getDate()}`; };

export const COLORS = n => `var(--c${(n % 7) + 1})`;

// アイコン（線画。絵文字は使わない）
const IC = {
  home: '<path d="M4 11 12 4l8 7v9H4z"/>', cal: '<rect x="4" y="5" width="16" height="15"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', lab: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-9"/>', menu: '<path d="M5 7h14M5 12h14M5 17h9"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .8-1 1.5v.7M12 17v.6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', pin: '<path d="M12 3v10M7 13h10l-2 4H9z"/><path d="M12 17v4"/>',
};
export const icon = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;

// 通知
let toastT = null;
export function toast(msg) {
  let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200);
}

// 下から出るシート。閉じたら resolve（戻り値は onAction が返したもの）
export function sheet(html, { onMount, cls = '' } = {}) {
  return new Promise(resolve => {
    const wrap = document.createElement('div'); wrap.className = 'sheet-wrap'; wrap.innerHTML = `<div class="sheet-bg" data-close></div><div class="sheet ${cls}" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add('on'));
    let done = false; const onHash = () => close(null); // 画面が変わったら閉じる（戻る操作でシートだけ残らない）
    const close = v => { if (done) return; done = true; removeEventListener('hashchange', onHash); wrap.classList.remove('on'); setTimeout(() => wrap.remove(), 180); resolve(v); };
    addEventListener('hashchange', onHash);
    wrap.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(null); });
    onMount && onMount(wrap.querySelector('.sheet'), close);
  });
}
export function confirmSheet(title, body, { ok = '実行', danger = false, cancel = 'やめる' } = {}) {
  return sheet(`<h3 class="sh-t">${esc(title)}</h3><p class="sh-b">${body}</p><div class="btnrow"><button class="btn2" data-close>${esc(cancel)}</button><button class="${danger ? 'btn danger' : 'btn'}" id="sh-ok">${esc(ok)}</button></div>`,
    { onMount: (el, close) => el.querySelector('#sh-ok').onclick = () => close(true) }).then(v => v === true);
}
export function promptSheet(title, { value = '', placeholder = '', ok = '保存' } = {}) {
  return sheet(`<h3 class="sh-t">${esc(title)}</h3><input class="inp" id="sh-in" value="${esc(value)}" placeholder="${esc(placeholder)}"><div class="btnrow"><button class="btn2" data-close>やめる</button><button class="btn" id="sh-ok">${esc(ok)}</button></div>`,
    { onMount: (el, close) => { const i = el.querySelector('#sh-in'); setTimeout(() => i.focus(), 50); el.querySelector('#sh-ok').onclick = () => close(i.value.trim() || null); } });
}

// ツールチップ（マウスとタップの両方）
export function initTips() {
  const tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip);
  const show = (t, x, y) => { tip.textContent = t; tip.style.display = 'block'; const w = tip.offsetWidth; tip.style.left = Math.min(innerWidth - w - 6, Math.max(6, x - w / 2)) + 'px'; tip.style.top = Math.max(6, y - 40) + 'px'; };
  document.addEventListener('mousemove', e => { const t = e.target.closest?.('[data-tip]'); if (t) show(t.dataset.tip, e.clientX, e.clientY); else tip.style.display = 'none'; });
  document.addEventListener('click', e => { const t = e.target.closest?.('[data-tip]'); if (t) { show(t.dataset.tip, e.clientX, e.clientY); clearTimeout(tip._t); tip._t = setTimeout(() => (tip.style.display = 'none'), 2500); } });
}

// 大きな見出しの写真
// どの画面からも1回で、その画面の使い方へ（右上の ?）
const HELP_OF = { '': 'home', quick: 'quick', day: 'day', entry: 'entry', mset: 'entry', comp: 'body', body: 'body', rom: 'rom', key: 'key', perf: 'perf', velo: 'perf', cal: 'cal', lab: 'lab', menus: 'menus', settings: 'settings' };
const helpOf = () => HELP_OF[location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]];
export const helpBtn = (id, cls = '') => id ? `<a class="iconbtn hbtn ${cls}" href="#/help/${id}" aria-label="この画面の使い方" data-help="${id}">?</a>` : '';
export const hero = (img, big, sub, cls = '', help = helpOf()) => `<div class="hero ${cls}"><img src="img/${img}" alt="" onerror="this.style.display='none'"><div class="scrim"></div><div class="tx"><div class="d disp">${big}</div><div class="s">${sub}</div></div>${helpBtn(help, 'herohelp')}</div>`;
// 画面上部のナビ
export const nav = (en, jp, right = '', back = '', help = helpOf()) => `<header class="nav">${back ? `<a class="navback" href="${back}" aria-label="戻る">${icon('back')}</a>` : ''}<div class="navt"><h1 class="disp">${en}</h1><div class="jp">${jp}</div></div><div class="navr">${right}${right.includes('go-help') ? '' : helpBtn(help)}</div></header>`;

// ダウンロード（iOS PWA でも動く形）。共有シートを閉じて取りやめたら false
export async function download(name, text, mime) {
  const blob = new Blob([text], { type: mime });
  try { if (navigator.canShare && navigator.canShare({ files: [new File([blob], name, { type: mime })] })) { await navigator.share({ files: [new File([blob], name, { type: mime })] }); return true; } } catch (e) { if (e && e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return true;
}

// 表示テーマ（auto は端末の設定に従う）。meta theme-color も合わせる
export function applyTheme(theme = 'auto') {
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0d10' : '#f4f2ee');
}
