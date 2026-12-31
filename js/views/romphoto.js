// 写真で可動域を測る。写真に関節の位置を指定すると角度を計算する。写真は端末の外へ送らず、保存もしない。
import { esc, sheet, toast } from '../ui.js';
import { photoAngle, photoCheck, photoHint } from '../romguide.js';

const COL = { b1: '#ffd400', b2: '#ffd400', j: '#ff4d1a', e: '#35b6ff', f: '#7dff8a', d: '#7dff8a' };

// 決まった角度（整数）を返す。やめたら null
export function measurePhoto({ title, guide }) {
  const ph = guide.photo;
  return sheet(`<h3 class="sh-t">写真で測る</h3><p class="sh-b">${esc(title)}</p>
    <p class="note"><b>撮り方</b>：${esc(ph.cam)}</p>
    ${ph.pts.some(([k]) => k === 'b2') && !['supHip', 'thor'].includes(ph.kind) ? '<p class="note"><b>基準の線</b>：写真の中で真横に伸びる水平な線を使います。奥へ向かう線（床の目地など）を使うと、角度が大きくずれます。</p>' : ''}
    <p class="note">写真はこの端末の中だけで使い、保存しません。斜めから撮ると角度がずれます。</p>
    <label class="btn ph-pick">写真を撮る・選ぶ<input type="file" accept="image/*" id="ph-file"></label>
    <div id="ph-work" hidden>
      <p class="ph-ask" id="ph-ask" aria-live="polite"></p>
      <canvas id="ph-cv" class="ph-cv" role="img" aria-label="写真に点を置く場所"></canvas>
      <div class="btnrow"><button class="btn2" id="ph-rot">写真を90°回す</button><button class="btn2" id="ph-undo">点を1つ戻す</button></div>
      <div class="ph-res"><span class="disp num" id="ph-val">—</span><span class="note" id="ph-msg"></span></div>
      <div class="btnrow"><button class="btn2" id="ph-more" disabled>もう1枚測って平均</button><button class="btn" id="ph-ok" disabled>この角度を入れる</button></div>
    </div><button class="btn2" data-close>やめる</button>`, {
    cls: 'tall',
    onMount(el, close) {
      const q = s => el.querySelector(s), cv = q('#ph-cv'), x = cv.getContext('2d');
      let img = null, rot = 0, pts = {}, drag = null, shots = [], scale = 1, W = 0, H = 0;
      const next = () => ph.pts.find(([k]) => !pts[k]);
      const current = () => {
        if (next()) return { why: '' };
        const a = photoAngle(ph, pts), why = photoCheck(ph, a);
        return why ? { why, a } : { a };
      };
      // 画像を画面の幅に合わせる。点は画像上の割合ではなく、描いた座標（CSS px）で持つ
      function layout() {
        const w = cv.clientWidth || el.clientWidth - 28, r = rot % 2, iw = r ? img.height : img.width, ih = r ? img.width : img.height;
        scale = Math.min(w / iw, (window.innerHeight * 0.55) / ih); W = Math.round(iw * scale); H = Math.round(ih * scale);
        const dp = Math.min(3, window.devicePixelRatio || 1); cv.width = W * dp; cv.height = H * dp; cv.style.width = W + 'px'; cv.style.height = H + 'px'; x.setTransform(dp, 0, 0, dp, 0, 0);
      }
      const photo = () => { x.save(); x.translate(W / 2, H / 2); x.rotate(rot * Math.PI / 2); x.drawImage(img, -img.width * scale / 2, -img.height * scale / 2, img.width * scale, img.height * scale); x.restore(); };
      const line = (a, b, c) => { for (const [s, w] of [['rgba(0,0,0,.7)', 5], [c, 2.2]]) { x.strokeStyle = s; x.lineWidth = w; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); } };
      function marks() {
        if (pts.b1 && pts.b2) line(pts.b1, pts.b2, COL.b1);
        if (pts.b1 && pts.j && !ph.pts.some(([k]) => k === 'b2')) line(pts.b1, pts.j, COL.b1);
        if (pts.j && pts.e) line(pts.j, pts.e, COL.e);
        ph.pts.forEach(([k], i) => { const p = pts[k]; if (!p) return; x.lineWidth = 3; x.strokeStyle = '#000'; x.beginPath(); x.arc(p[0], p[1], 9, 0, 7); x.stroke(); x.lineWidth = 2; x.strokeStyle = COL[k]; x.stroke(); x.fillStyle = COL[k]; x.beginPath(); x.arc(p[0], p[1], 2, 0, 7); x.fill();
          x.font = '700 13px system-ui'; x.lineWidth = 4; x.strokeStyle = '#000'; x.strokeText(i + 1, p[0] + 12, p[1] - 8); x.fillStyle = '#fff'; x.fillText(i + 1, p[0] + 12, p[1] - 8); });
      }
      function paint() {
        x.clearRect(0, 0, W, H); photo(); marks();
        if (drag) { // 指で隠れる所を拡大して見せる
          const p = pts[drag], R = 52, cx = p[0] < W / 2 ? W - R - 6 : R + 6, cy = R + 6;
          x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip(); x.fillStyle = '#000'; x.fillRect(cx - R, cy - R, R * 2, R * 2); x.translate(cx, cy); x.scale(3, 3); x.translate(-p[0], -p[1]); photo(); x.restore();
          x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke(); x.strokeStyle = COL[drag]; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx - 14, cy); x.lineTo(cx + 14, cy); x.moveTo(cx, cy - 14); x.lineTo(cx, cy + 14); x.stroke();
        }
        const n = next(), i = ph.pts.indexOf(n), c = current();
        q('#ph-ask').textContent = n ? `${i + 1}/${ph.pts.length}　${n[1]} を押す` : '点は指で動かして直せます';
        const good = c.a !== undefined && c.a !== null && !c.why, all = good ? [...shots, c.a] : shots, m = all.length ? all.reduce((s, v) => s + v, 0) / all.length : null;
        q('#ph-val').textContent = good ? `${Math.round(c.a)}°` : '—';
        q('#ph-msg').textContent = (c.why || (all.length > 1 ? `この写真の角度。${all.length}枚の平均は ${Math.round(m)}°` : '') + (good && photoHint(ph, c.a) ? ` ${photoHint(ph, c.a)}` : ''));
        q('#ph-ok').textContent = all.length > 1 ? `平均の ${Math.round(m)}° を入れる` : 'この角度を入れる'; q('#ph-ok').disabled = !good; q('#ph-more').disabled = !good;
        return m;
      }
      const at = e => { const b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(W, e.clientX - b.left)), Math.max(0, Math.min(H, e.clientY - b.top))]; };
      cv.onpointerdown = e => {
        e.preventDefault(); const p = at(e), n = next();
        const near = Object.entries(pts).map(([k, v]) => [k, Math.hypot(v[0] - p[0], v[1] - p[1])]).sort((a, b) => a[1] - b[1])[0];
        if (near && near[1] < (n ? 16 : 30)) drag = near[0]; else if (n) { drag = n[0]; pts[drag] = p; } else return;
        try { cv.setPointerCapture(e.pointerId); } catch { /* 古い端末 */ } paint();
      };
      cv.onpointermove = e => { if (!drag) return; pts[drag] = at(e); paint(); };
      cv.onpointerup = cv.onpointercancel = () => { if (drag) { drag = null; paint(); } };
      q('#ph-file').onchange = async e => {
        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
        const url = URL.createObjectURL(f), im = new Image(); im.src = url;
        try { await im.decode(); } catch { URL.revokeObjectURL(url); toast('この写真は読み込めませんでした'); return; }
        if (img) URL.revokeObjectURL(img.src); img = im; rot = 0; pts = {}; cv.style.width = '';
        q('#ph-work').hidden = false; layout(); paint(); q('#ph-ask').scrollIntoView({ block: 'start' });
      };
      q('#ph-rot').onclick = () => { rot = (rot + 1) % 4; pts = {}; cv.style.width = ''; layout(); paint(); };
      q('#ph-undo').onclick = () => { const l = ph.pts.filter(([k]) => pts[k]).pop(); if (l) { delete pts[l[0]]; paint(); } };
      q('#ph-more').onclick = () => { const c = current(); if (c.why || !Number.isFinite(c.a)) return; shots.push(c.a); pts = {}; q('#ph-work').hidden = true; toast(`${shots.length}枚目 ${Math.round(c.a)}°。次の写真を選んでください`); };
      q('#ph-ok').onclick = () => { const m = paint(); if (Number.isFinite(m)) close(Math.round(m)); };
    },
  });
}
