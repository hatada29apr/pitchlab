// オフライン用。版を上げるとキャッシュが入れ替わる（js/version.js と一致させる）。
const CACHE = 'pitchlab-1.12.0';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/glossary.js', 'js/calc.js', 'js/charts.js', 'js/db.js', 'js/demo.js', 'js/seed.js', 'js/state.js', 'js/ui.js', 'js/vars.js', 'js/version.js',
  'js/views/body.js', 'js/views/calendar.js', 'js/views/common.js', 'js/views/day.js', 'js/views/entry.js', 'js/views/home.js',
  'js/views/lab.js', 'js/views/menus.js', 'js/views/perf.js', 'js/views/rom.js', 'js/views/settings.js', 'js/views/help.js', 'js/views/quick.js', 'js/views/mset.js', 'js/views/comp.js', 'js/mode.js', 'js/recipes.js', 'js/romfig.js', 'js/romguide.js', 'js/views/romphoto.js', 'js/keys.js', 'js/views/keys.js',
  'img/hero_pitch.jpg', 'img/hero_lift.jpg', 'img/hero_plyo.jpg',
  // 使い方ガイドの画像（作業/help_shots.mjs で撮る）
  'img/help/gloss.webp', 'img/help/key.webp', 'img/help/key_er.webp', 'img/help/helpbtn.webp', 'img/help/lab_sum.webp', 'img/help/tour.webp', 'img/help/body.webp', 'img/help/cal.webp', 'img/help/cal_sheet.webp', 'img/help/corr.webp', 'img/help/day.webp', 'img/help/day2.webp', 'img/help/entry.webp', 'img/help/home.webp', 'img/help/home_pin.webp', 'img/help/lab_easy.webp', 'img/help/lab_easy2.webp', 'img/help/lab_top.webp', 'img/help/lab_vars.webp', 'img/help/lag.webp', 'img/help/menu_edit.webp', 'img/help/menus.webp', 'img/help/mode.webp', 'img/help/nav.webp', 'img/help/opt.webp', 'img/help/partial.webp', 'img/help/pca.webp', 'img/help/picker.webp', 'img/help/pivot.webp', 'img/help/plyo.webp', 'img/help/quick.webp', 'img/help/quick2.webp', 'img/help/reg.webp', 'img/help/rom.webp', 'img/help/rom_how.webp', 'img/help/rom_photo.webp', 'img/help/cal_year.webp', 'img/help/scatter.webp', 'img/help/settings.webp', 'img/help/settings_easy.webp', 'img/help/trend.webp', 'img/help/velo.webp', 'img/help/velo_in.webp', 'img/help/views.webp',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-512-maskable.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pitchlab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
// 自分のファイルはキャッシュ優先（無ければ取りに行って入れる）。外部へは出ない。
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return res;
  }).catch(() => (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
