// かんたん記録。1日の記録を「1 練習 → 2 体の状態 → 3 メニュー」の順に、押すだけで付ける。押すたびに自動保存。
// 出す項目は設定（かんたん記録に出す項目）で増やせる。記録が溜まると、次に足す項目を1つずつ提案する。
import { S, put, del, dayOf, menuById, uid } from '../db.js';
import { isNum, addDays } from '../calc.js';
import { esc, nav, num, toast, jpDate, shortDate, icon, today } from '../ui.js';
import { seqColor, seqInk } from '../charts.js';
import { entryStats } from '../vars.js';
import { weightOn } from '../db.js';
import { bodyOn, catColor } from './common.js';
import { pickMenu, perfText } from './day.js';
import { setChips, bindSetChips } from './mset.js';
import { gl } from '../glossary.js';
import { PART_LABEL, ITEM_LABEL } from '../seed.js';
import { easyCfg, partLabel, nextStep, acceptStep, snoozeStep } from '../mode.js';

// 「肘の張り」の「張り」に説明を付ける
const partGl = k => { const [p, it] = k.split(':'); return `${esc(PART_LABEL[p])}の${gl(ITEM_LABEL[it])}`; };
const MINS = [30, 60, 90, 120, 150, 180];
// RPE（CR-10）の言葉。数字だけだと付けにくいので、目安の言葉を添える
export const RPE_WORD = { 0: '安静', 1: 'とても楽', 2: '楽', 3: 'ふつう', 4: 'ややきつい', 5: 'きつい', 7: 'とてもきつい', 10: '限界' };
// 体の状態の目安（0〜10）
const PART_WORD = { 0: 'なし', 3: '少し', 5: '中くらい', 7: '強い', 10: 'とても強い' };
const SLEEPQ = [[1, '悪い'], [2, 'やや悪い'], [3, 'ふつう'], [4, 'よい'], [5, 'とてもよい']];

// 記録のある日数（ステップアップの判定に使う）
export const recordedDays = () => new Set([...S.days, ...S.body, ...S.entries].filter(r => !r.demo).map(r => r.date)).size;

// 前回の練習日（その日より前で、メニューの記録がある最後の日）のメニュー
function lastSession(ds) {
  // お試しデータは候補にしない（写すと架空の内容が自分の記録になる）
  const own = S.entries.filter(e => !e.demo), prev = own.filter(e => e.date < ds).map(e => e.date).sort().pop();
  if (!prev) return null;
  const seen = new Set(), list = [];
  for (const e of own) if (e.date === prev && !seen.has(e.menuId) && menuById(e.menuId)) { seen.add(e.menuId); list.push(e); }
  return { date: prev, list };
}

export function view(root, params) {
  const ds = params[0];
  function render() {
    // 入力中でまだ保存していない欄（体重など）は、描き直しても消さない
    const same = root.dataset.qds === ds; // 別の日から移ってきたときは持ち越さない
    const typing = same ? [...root.querySelectorAll('input[id]')].filter(i => i.value !== i.defaultValue).map(i => [i.id, i.value]) : [], fid = same && root.contains(document.activeElement) && document.activeElement.matches('input[id]') ? document.activeElement.id : null;
    const y = window.scrollY, c = easyCfg(), day = dayOf(ds) || { date: ds }, post = bodyOn(ds, 'post');
    const ents = S.entries.filter(e => e.date === ds), doneMenus = new Set(ents.map(e => e.menuId));
    const last = lastSession(ds), todo = last ? last.list.filter(e => !doneMenus.has(e.menuId)) : [];
    const bw = weightOn(ds), step = nextStep(recordedDays());
    const rest = !!day.rest, srpe = rest ? 0 : isNum(day.min) && isNum(day.rpe) ? day.min * day.rpe : null;
    const st1 = rest || (isNum(day.min) && isNum(day.rpe)), st2 = c.parts.length > 0 && c.parts.every(k => { const [p, it] = k.split(':'); return isNum(post?.parts?.[p]?.[it]); }), st3 = ents.length > 0 || rest;
    let n = 3;
    const head = (no, t, ok, sub = '') => `<div class="qhd"><i class="disp">${no}</i><b>${t}</b>${sub}<span class="qst ${ok ? 'ok' : ''}">${ok ? '入力済み' : '未入力'}</span></div>`;
    // 0〜10 を2段（0〜5／6〜10）に分け、押す場所を大きくする。目安の言葉はボタンの中に
    const scale = (id, cur, words = {}) => `<div class="scale q2" data-scale="${id}">${[...Array(11).keys()].map(v => `<button class="${cur === v ? 'on' : ''}" data-v="${v}" style="background:${seqColor(v)};color:${seqInk(v)}"><b class="num disp">${v}</b>${words[v] ? `<small>${words[v]}</small>` : ''}</button>`).join('')}</div>`;
    const cell = k => { const [p, it] = k.split(':'); return post?.parts?.[p]?.[it]; };

    root.innerHTML = `${nav('Today', 'かんたん記録', `<a class="act" href="#/day/${ds}" id="q-full">全項目</a>`)}
    <div class="body quick">
      <div class="qdate"><a class="iconbtn" href="#/quick/${addDays(ds, -1)}" aria-label="前の日">${icon('back')}</a><b>${ds === today() ? `今日 ・ ${jpDate(ds)}` : jpDate(ds)}</b><a class="iconbtn" href="#/quick/${addDays(ds, 1)}" aria-label="次の日">${icon('next')}</a></div>
      <p class="note qlead">上から順に、押すだけで付けられます。押すたびに${gl('自動保存', '自動で保存')}されます。押し間違えたら、正しいボタンを押し直すだけ。同じボタンをもう一度押すと消えます。</p>

      <section class="card qcard" id="q-s1">${head(1, '練習', st1)}
        <div class="seg" id="q-rest"><button data-rest="0" class="${!rest ? 'on' : ''}">練習した</button><button data-rest="1" class="${rest ? 'on' : ''}">休み</button></div>
        ${rest ? '<p class="note">休みの日は sRPE 0 として記録します。</p>' : `
        <div class="qcap">練習時間</div>
        <div class="qchips" id="q-min">${MINS.map(m => `<button data-min="${m}" class="${day.min === m ? 'on' : ''}">${m}分</button>`).join('')}<input class="inp num" id="q-min-in" inputmode="numeric" placeholder="ほか（分）" value="${isNum(day.min) && !MINS.includes(day.min) ? day.min : ''}"></div>
        <div class="qcap">${gl('RPE', 'RPE（主観的運動強度）')} <span class="muted">練習全体を振り返って（終わって30分後くらい）</span></div>
        ${scale('rpe', day.rpe, RPE_WORD)}
        <div class="qsum" id="q-srpe">${isNum(srpe) ? `今日の${gl('sRPE')} <b class="disp num">${srpe}</b> <span class="muted small">AU ＝ ${day.min}分 × RPE ${day.rpe}</span>` : '<span class="muted small">時間と RPE を選ぶと、今日の sRPE が出ます</span>'}</div>`}
      </section>

      <section class="card qcard" id="q-s2">${head(2, '体の状態', st2, '<span class="muted small">いまの感じ</span>')}
        ${c.parts.map(k => `<div class="qpart"><div class="qcap">${partGl(k)} <span class="muted">${cell(k) ?? ''}</span></div>${scale('p:' + k, cell(k), PART_WORD)}</div>`).join('')}
        ${c.weight ? `<div class="grid2 mt"><label class="fld"><span class="qcap">体重 kg</span><input class="inp num" id="q-weight" inputmode="decimal" value="${post?.weight ?? ''}" placeholder="${isNum(bw) ? bw : ''}"></label><label class="fld"><span class="qcap">${gl('体脂肪')} %</span><input class="inp num" id="q-fat" inputmode="decimal" value="${post?.fat ?? ''}"></label></div>` : ''}
        <a class="em qadd" href="#/settings/easy?back=${encodeURIComponent(`#/quick/${ds}`)}" id="q-more">＋ 部位や項目を足す</a>
      </section>

      <section class="card qcard" id="q-s3">${head(3, 'やったメニュー', st3)}
        ${ents.map(e => { const m = menuById(e.menuId), s = entryStats(e, m, bw); return `<a class="row link" href="#/entry/${e.id}"><span><span class="bar4" style="--cc:${catColor(m?.catId)}"></span>${esc(m?.name || '（削除されたメニュー）')}</span><span class="num muted small">${esc(s.text)} ›</span></a>`; }).join('')}
        ${!rest && todo.length ? `<div class="qcap mt">前回（${shortDate(last.date)}）と同じメニュー <span class="muted">押すと前回と同じ内容で追加。あとで直せます</span></div>
          <div class="qchips" id="q-copy">${todo.map(e => `<button data-copy="${e.id}"><span class="bar4" style="--cc:${catColor(menuById(e.menuId)?.catId)}"></span>＋ ${esc(menuById(e.menuId).name)}</button>`).join('')}</div>
          ${todo.length > 1 ? '<button class="btn2 mt" id="q-copyall">前回のメニューをまとめて追加</button>' : ''}` : ''}
        ${rest ? `<p class="note" id="q-restnote">休みの日はメニューを記録しません。記録するときは、上の「練習した」を押してください。</p>` : `${setChips(ds)}
        <button class="btn mt" id="q-add">＋ メニューを選んで追加</button>`}
      </section>

      ${c.sleep ? `<section class="card qcard" id="q-sleep">${head(++n, '睡眠', isNum(day.sleepH), '<span class="muted small">昨夜</span>')}
        <div class="qcap">寝た時間</div>
        <div class="qchips" id="q-sh">${[5, 6, 7, 8, 9].map(h => `<button data-sh="${h}" class="${day.sleepH === h ? 'on' : ''}">${h}時間</button>`).join('')}<input class="inp num" id="q-sh-in" inputmode="decimal" placeholder="ほか" value="${isNum(day.sleepH) && ![5, 6, 7, 8, 9].includes(day.sleepH) ? day.sleepH : ''}"></div>
        <div class="qcap">眠りの質</div>
        <div class="seg" id="q-sq">${SLEEPQ.map(([v, l]) => `<button data-sq="${v}" class="${day.sleepQ === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      </section>` : ''}

      ${c.velo ? `<section class="card qcard" id="q-velo">${head(++n, '球速', S.perf.some(p => p.date === ds && p.kind === 'velo'), '<span class="muted small">測った日だけ</span>')}
        ${S.perf.filter(p => p.date === ds && p.kind === 'velo').map(p => `<a class="row link" href="#/perf/${p.id}"><span>球速</span><span class="num muted small">${esc(perfText(p))} ›</span></a>`).join('')}
        <a class="btn2" href="#/perf/new/${ds}/velo">＋ 球速を記録</a></section>` : ''}

      ${c.rom ? `<section class="card qcard" id="q-rom">${head(++n, '可動域', S.rom.some(r => r.date === ds), '<span class="muted small">測った日だけ</span>')}
        <a class="btn2" href="#/rom/new/${ds}">＋ 可動域を測る</a></section>` : ''}

      ${step ? `<section class="card edge qstep" id="q-step"><b>記録 ${recordedDays()} 日目。次は「${esc(step.label)}」も付けてみませんか？</b>
        <p class="note">${esc(step.why)}。いつでも設定から外せます。</p>
        <div class="btnrow"><button class="btn2" id="q-step-no">あとで</button><button class="btn" id="q-step-ok">足す</button></div></section>` : ''}

      <a class="btn" href="#/" id="q-done">完了（ホームへ）</a>
      <p class="note center">もっと細かく付けたいときは、右上の「全項目」から。</p>
    </div>`;
    root.dataset.qds = ds;
    window.scrollTo(0, y);
    for (const [id, v] of typing) { const i = root.querySelector('#' + id); if (i) i.value = v; }
    if (fid) root.querySelector('#' + fid)?.focus({ preventScroll: true });
    bind();
  }

  // 保存は1本の列に並べる。速く続けて押しても、前の保存が終わってから最新の記録に重ねる（前の値を上書きで失わない）
  let chain = Promise.resolve();
  const queue = f => (chain = chain.catch(() => {}).then(f));
  // 保存：日（練習・睡眠）
  const saveDay = patch => queue(() => saveDay0(patch));
  async function saveDay0(patch) {
    const rec = { ...(dayOf(ds) || { date: ds }), ...patch }; delete rec.demo;
    if (isNum(rec.rpe)) rec.rpe = Math.min(10, Math.max(0, rec.rpe));
    const empty = !rec.rest && ['min', 'rpe', 'sleepH', 'sleepQ'].every(f => !isNum(rec[f])) && !rec.note;
    if (empty) { if (dayOf(ds)) await del('days', ds); } else await put('days', rec);
  }
  // 保存：体の状態（練習後）
  const saveBody = fn => queue(() => saveBody0(fn));
  async function saveBody0(fn) {
    const ex = bodyOn(ds, 'post'), rec = ex ? structuredClone(ex) : { id: `${ds}|post`, date: ds, timing: 'post', parts: {} };
    delete rec.demo; rec.parts = rec.parts || {}; fn(rec);
    const any = Object.values(rec.parts).some(o => Object.values(o).some(isNum)) || isNum(rec.weight) || isNum(rec.fat);
    if (any) await put('body', rec); else if (ex) await del('body', rec.id);
  }
  // 前回の記録を、セットの済・未済も含めてそのまま写す。同じ日に同じメニューがあれば写さない（連打・二重押し対策）
  async function copyEntry(src) {
    const m = menuById(src.menuId); if (!m || S.entries.some(x => x.date === ds && x.menuId === src.menuId)) return false;
    await put('entries', { id: uid('e'), date: ds, menuId: src.menuId, data: structuredClone(src.data), note: '', ts: Date.now(), max1rm: false });
    return true;
  }
  let busy = false, failed = false;
  const once = fn => async () => { if (busy) return; busy = true; root.querySelectorAll('#q-copy button, #q-copyall').forEach(b => (b.disabled = true)); try { await fn(); } finally { busy = false; } };
  const live = h => location.hash === h;

  function bind() {
    const q = s => root.querySelector(s), h = location.hash, after = async p => { try { await p; } catch (err) { failed = true; toast('保存できませんでした。もう一度押してください' + (err?.message ? `（${err.message}）` : '')); } if (live(h)) render(); };
    q('#q-rest').onclick = e => { const b = e.target.closest('[data-rest]'); if (!b) return; const n = S.entries.filter(x => x.date === ds).length;
      if (b.dataset.rest === '1' && n) { toast(`この日はメニューの記録が ${n} 件あります。休みにするなら、先にメニューの記録を消してください`); return; }
      after(saveDay({ rest: b.dataset.rest === '1' })); };
    q('#q-min')?.addEventListener('click', e => { const b = e.target.closest('[data-min]'); if (!b) return; const v = +b.dataset.min; after(queue(() => saveDay0({ min: dayOf(ds)?.min === v ? null : v }))); }); // 同じボタンをもう一度押すと消える（RPE と同じ）
    q('#q-min-in')?.addEventListener('change', e => { const v = num(e.target.value); after(saveDay({ min: isNum(v) && v >= 0 ? v : null })); });
    root.querySelectorAll('[data-scale]').forEach(sc => sc.onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v, id = sc.dataset.scale;
      if (id === 'rpe') { after(queue(() => saveDay0({ rpe: dayOf(ds)?.rpe === v ? null : v }))); return; } // 今の値は保存の順番が来てから見る
      const [, p, it] = id.split(':');
      after(saveBody(r => { r.parts[p] = r.parts[p] || {}; if (r.parts[p][it] === v) delete r.parts[p][it]; else r.parts[p][it] = v; }));
    });
    for (const [id, k] of [['#q-weight', 'weight'], ['#q-fat', 'fat']]) q(id)?.addEventListener('change', e => {
      const v = num(e.target.value); if (k === 'fat' && isNum(v) && (v < 0 || v >= 100)) { toast('体脂肪率は 0〜100 の範囲で'); return; }
      saveBody(r => { r[k] = v; }).catch(() => { failed = true; toast('保存できませんでした。もう一度入れてください'); }); e.target.defaultValue = e.target.value; // 描き直すと、入力中の隣の欄が消える。保存した値は「入力中」から外す
    });
    q('#q-copy')?.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (!b) return; const src = S.entries.find(x => x.id === b.dataset.copy); after(queue(once(async () => { if (await copyEntry(src)) toast(`${menuById(src.menuId)?.name} を追加しました`); }))); });
    q('#q-copyall')?.addEventListener('click', () => after(queue(once(async () => {
      let n = 0; for (const s of lastSession(ds)?.list || []) if (await copyEntry(s)) n++;
      toast(`${n} 件を追加しました`);
    }))));
    q('#q-add')?.addEventListener('click', () => pickMenu(ds));
    bindSetChips(root, render);
    q('#q-sh')?.addEventListener('click', e => { const b = e.target.closest('[data-sh]'); if (!b) return; const v = +b.dataset.sh; after(queue(() => saveDay0({ sleepH: dayOf(ds)?.sleepH === v ? null : v }))); });
    q('#q-sh-in')?.addEventListener('change', e => { const v = num(e.target.value); after(saveDay({ sleepH: isNum(v) && v >= 0 && v <= 24 ? v : null })); });
    q('#q-sq')?.addEventListener('click', e => { const b = e.target.closest('[data-sq]'); if (!b) return; const v = +b.dataset.sq; after(queue(() => saveDay0({ sleepQ: dayOf(ds)?.sleepQ === v ? null : v }))); });
    q('#q-step-ok')?.addEventListener('click', () => { const s = nextStep(recordedDays()); if (s) after(acceptStep(s.key).then(() => toast(`「${s.label}」を足しました`))); });
    q('#q-step-no')?.addEventListener('click', () => after(snoozeStep()));
    // 完了：保存の列が空になるのを待ってからホームへ。失敗していたらここに留まる
    q('#q-done').onclick = async e => {
      e.preventDefault();
      try { await chain; } catch { failed = true; }
      if (failed) { failed = false; toast('保存できなかった項目がありました。画面の値を確かめて、もう一度「完了」を押してください'); render(); return; }
      toast(`${jpDate(ds)} の分を保存しました`); location.hash = '#/';
    };
  }
  render();
}
