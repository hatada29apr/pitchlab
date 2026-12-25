import { S, KV, put, del, delWhere, setKV, uid, exportAll, importAll, checkImport, wipe } from '../db.js';
import { gl, glossOn } from '../glossary.js';
import { esc, nav, sheet, confirmSheet, toast, download, num, today, applyTheme } from '../ui.js';
import { getVars } from '../state.js';
import { isNum } from '../calc.js';
import { addDemo, removeDemo, hasDemo } from '../demo.js';
import { VERSION } from '../version.js';
import { isEasy, setMode, easyCfg, setEasy, partLabel, EXTRAS } from '../mode.js';
import { PARTS, ITEMS } from '../seed.js';
import { daysBetween } from '../calc.js';

const AGG = [['mean', '平均'], ['max', '最大'], ['min', '最小'], ['sum', '合計'], ['last', '最後']];
const rerender = () => window.dispatchEvent(new Event('pl:rerender'));

export function view(root, params = [], query = {}) {
  const back = /^#\/quick\/\d{4}-\d{2}-\d{2}$/.test(query.back || '') ? query.back : null; // かんたん記録から来たら、そこへ戻す
  const theme = KV.theme || 'auto', hand = KV.hand || 'R', counts = ['entries', 'days', 'body', 'rom', 'perf'].map(s => S[s].length);
  const easy = isEasy(), ec = easyCfg(), lastExp = KV.lastExport ? `最後：${KV.lastExport.slice(5).replace('-', '/')}（${daysBetween(KV.lastExport, today())}日前）` : 'まだ書き出していません';
  root.innerHTML = `${nav('Settings', '設定とデータ', '', back || '#/menus')}
  <div class="body">
    <section class="card" id="s-mode"><div class="hd"><b>モード</b></div>
      <div class="seg" id="s-modeseg"><button data-mode="easy" class="${easy ? 'on' : ''}">かんたん</button><button data-mode="pro" class="${easy ? '' : 'on'}">プロ</button></div>
      <p class="note">${easy ? '<b>かんたん</b>：毎日の記録は「練習・体の状態・メニュー」の3つを押すだけ。分析は「知りたいこと」を選ぶだけ。項目は下で少しずつ足せます。' : '<b>プロ</b>：全項目の記録画面と、変数・手法を自分で組む分析ラボ。英語の略語（RPE・sRPE・ACWR・SD など）も表示します。'}</p>
    </section>

    <section class="card" id="s-easy"><div class="hd"><b>かんたん記録に出す項目</b>${back ? `<a class="em" href="${back}" id="s-back">‹ 記録に戻る</a>` : ''}</div>
      <p class="note">慣れてきたら、少しずつ足してください。外しても、それまでの記録は消えません。</p>
      <div class="qcap">体の状態（押して選ぶ）</div>
      <table class="bt ebt" id="s-parts"><tr><th></th>${ITEMS.map(([, l]) => `<th>${gl(l)}</th>`).join('')}</tr>${PARTS.map(([p, l]) => `<tr><td class="p">${l}</td>${ITEMS.map(([it]) => `<td><button class="ck ${ec.parts.includes(`${p}:${it}`) ? 'on' : ''}" data-part="${p}:${it}" aria-label="${esc(partLabel(`${p}:${it}`))}"></button></td>`).join('')}</tr>`).join('')}</table>
      <div class="qcap">ほかの項目</div>
      ${EXTRAS.map(([k, l, why]) => `<label class="tgl erow"><input type="checkbox" data-extra="${k}" ${ec[k] ? 'checked' : ''}><span><b>${esc(l)}</b><br><span class="muted small">${esc(why)}</span></span></label>`).join('')}
    </section>

    <section class="card"><div class="hd"><b>プロフィール</b></div>
      <label class="fld"><span class="cap">身長（cm）${gl('FFMI')} の計算に使う</span><input class="inp" id="s-height" type="number" inputmode="decimal" step="0.1" value="${KV.heightCm ?? ''}" placeholder="例 178"></label>
      <div class="fld"><span class="cap">投球側</span><div class="seg" id="s-hand"><button data-h="R" class="${hand === 'R' ? 'on' : ''}">右投げ</button><button data-h="L" class="${hand === 'L' ? 'on' : ''}">左投げ</button></div></div>
      <div class="fld"><span class="cap">用語の説明（点線の言葉を押すと意味が出る）</span><div class="seg" id="s-gloss"><button data-g="1" class="${glossOn() ? 'on' : ''}">オン</button><button data-g="0" class="${glossOn() ? '' : 'on'}">オフ</button></div></div>
      <div class="fld"><span class="cap">表示</span><div class="seg" id="s-theme">${[['auto', '端末に合わせる'], ['dark', 'ダーク'], ['light', 'ライト']].map(([k, l]) => `<button data-t="${k}" class="${theme === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    </section>

    <section class="card"><div class="hd"><b>自分の成果項目</b><button class="link" id="s-addm">＋ 追加</button></div>
      <p class="note">球速・跳躍・握力以外に追いたい数値（例：メディシンボール投げ、10m走）。分析ラボの「成果」に並ぶ。${easy ? '<br>記録は、かんたん記録の右上「全項目」の画面で付けます。分析は「条件を自分で組む（プロ）」の「成果」から選びます。' : ''}</p>
      ${S.metrics.length ? S.metrics.map(m => `<div class="row"><button class="link grow" data-em="${m.id}">${esc(m.name)}<span class="pill">${esc(m.unit || '単位なし')}</span></button></div>`).join('') : '<p class="empty">まだありません</p>'}
    </section>

    <section class="card" id="s-backup"><div class="hd"><b>${gl('バックアップ')}</b><span class="muted small">${lastExp}</span></div>
      <p class="note">ふだんは記録は消えません。それでもバックアップを取るのは、<b>記録がこの iPhone の中の1か所にしか無い</b>からです。次のときは消えるか、新しい iPhone に移りません。</p>
      <ul class="hnotes"><li>ホーム画面のアイコンを削除した</li><li>機種変更・故障・紛失・初期化</li><li>アプリのアドレス（GitHub の名前）が変わった</li><li>Safari のタブで使っていて、しばらく開かなかった</li></ul>
      <p class="note"><b>月に1回</b>「JSON を書き出す」→「"ファイル"に保存」で iCloud Drive に置いておくと、新しい iPhone でも「読み込む」で元に戻せます。</p>
      <div class="btnrow"><button class="btn" id="s-export">JSON を書き出す</button><label class="btn2 filebtn">JSON を読み込む<input type="file" id="s-import" accept="application/json,.json" hidden></label></div>
      <p class="note">元に戻せるのは <b>${gl('JSON')}</b> だけです。下の ${gl('CSV')} は Excel などで眺める表で、読み込みには使えません。</p>
      <button class="btn2 wide" id="s-csv">日別の表を CSV で書き出す（表計算用）</button>
      <p class="note">記録 ${counts[0]} 件・日 ${counts[1]} 件・体の状態 ${counts[2]} 件・可動域 ${counts[3]} 件・成果 ${counts[4]} 件</p>
    </section>

    <section class="card"><div class="hd"><b>お試しデータ</b></div>
      <p class="note">約20週分の架空の記録を入れて、分析画面の動きを確かめられます。お試しデータだけを後から消せます。</p>
      <div class="btnrow">${hasDemo() ? '<button class="btn2" id="s-demo-rm">お試しデータを消す</button>' : '<button class="btn2" id="s-demo">お試しデータを入れる</button>'}</div>
    </section>

    <section class="card"><div class="hd"><b>全データの削除</b></div>
      <p class="note">記録・メニュー・設定をすべて消し、初期メニューの状態に戻します。元に戻せません。</p>
      <button class="btn danger" id="s-wipe">すべて削除する</button>
    </section>
    <p class="ver">PITCH LAB v${VERSION}</p>
  </div>`;

  const q = s => root.querySelector(s);
  q('#s-modeseg').onclick = async e => { const b = e.target.closest('[data-mode]'); if (!b) return; await setMode(b.dataset.mode); toast(b.dataset.mode === 'pro' ? 'プロモードにしました' : 'かんたんモードにしました'); rerender(); };
  q('#s-parts').onclick = async e => {
    const b = e.target.closest('[data-part]'); if (!b) return; const c = easyCfg(), k = b.dataset.part;
    if (c.parts.length === 1 && c.parts[0] === k) { toast('体の状態は1つ以上残してください'); return; }
    c.parts = c.parts.includes(k) ? c.parts.filter(x => x !== k) : [...c.parts, k]; await setEasy(c); b.classList.toggle('on');
  };
  root.querySelectorAll('[data-extra]').forEach(i => i.onchange = async () => { const c = easyCfg(); c[i.dataset.extra] = i.checked; await setEasy(c); });
  if (params[0]) requestAnimationFrame(() => { const el = q('#s-' + params[0]); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70); });
  q('#s-height').onchange = async e => {
    const raw = e.target.value.trim(), v = num(raw);
    if (!raw) { await setKV('heightCm', null); toast('身長を消しました'); return; }
    if (!(isNum(v) && v > 100 && v < 250)) { e.target.value = KV.heightCm ?? ''; toast('身長は 100〜250 cm の数字で入れてください（保存していません）'); return; }
    await setKV('heightCm', v); toast('身長を保存しました');
  };
  q('#s-hand').onclick = async e => { const b = e.target.closest('[data-h]'); if (!b) return; await setKV('hand', b.dataset.h); rerender(); };
  q('#s-gloss').onclick = async e => { const b = e.target.closest('[data-g]'); if (!b) return; await setKV('gloss', b.dataset.g === '1'); toast(b.dataset.g === '1' ? '用語の説明をオンにしました' : '用語の説明をオフにしました'); rerender(); };
  q('#s-theme').onclick = async e => { const b = e.target.closest('[data-t]'); if (!b) return; await setKV('theme', b.dataset.t); applyTheme(b.dataset.t); rerender(); };
  q('#s-addm').onclick = async () => { if (await editMetric(null)) rerender(); };
  root.querySelectorAll('[data-em]').forEach(b => b.onclick = async () => { if (await editMetric(S.metrics.find(m => m.id === b.dataset.em))) rerender(); });

  q('#s-export').onclick = async () => { if (await download(`pitchlab_${today()}.json`, JSON.stringify(await exportAll()), 'application/json')) { await setKV('lastExport', today()); rerender(); } };
  q('#s-import').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let json; try { json = JSON.parse(await f.text()); } catch { toast('JSON として読めませんでした'); return; }
    let n; try { n = checkImport(json); } catch (err) { toast(err.message); return; } // 確認を出す前に中身を確かめる
    // 追加（今の記録は残す）か置き換え（今の記録は消える）かを選ぶ。過去の記録の取り込みは「追加」
    const how = await sheet(`<h3 class="sh-t">読み込み方を選んでください</h3><p class="sh-b">ファイル：${n} 件${json.exportedAt ? `（${esc(json.exportedAt.slice(0, 10))} 作成）` : ''}${json.note ? `<br>${esc(json.note)}` : ''}</p>
      <button class="btn" id="im-add">今の記録に追加する</button><p class="note">今の記録は消えません。同じ日・同じ種類の記録がもうあるときは、今のほうを残します。過去の記録の取り込みはこちら</p>
      <button class="btn2 danger-t" id="im-rep">置き換える（今のデータはすべて消える）</button><p class="note">機種変更やバックアップからの復元のとき</p>
      <button class="btn2" data-close>やめる</button>`, { onMount: (el, close) => { el.querySelector('#im-add').onclick = () => close('add'); el.querySelector('#im-rep').onclick = () => close('rep'); } });
    if (!how) return;
    if (how === 'rep' && !await confirmSheet('読み込んで置き換えますか', `いまの端末のデータはすべて消え、ファイルの内容（${n} 件、${esc((json.exportedAt || '').slice(0, 10))} 書き出し）に置き換わります。`, { ok: '置き換える', danger: true })) return;
    try { const k = await importAll(json, { replace: how === 'rep' }); toast(how === 'rep' ? '読み込みました' : `${k} 件を追加しました（${n - k} 件は今の記録があったので残しました）`); rerender(); } catch (err) { toast(err.message || '読み込みに失敗しました'); }
  };
  q('#s-csv').onclick = () => {
    const { dates, vars } = getVars();
    const cols = vars.filter(v => v.map.size > 0), cell = x => (isNum(x) ? String(+x.toFixed(4)) : '');
    const head = ['date', ...cols.map(v => `"${v.label.replace(/"/g, '""')}${v.unit ? `（${v.unit}）` : ''}"`)].join(',');
    const rows = dates.map(d => [d, ...cols.map(v => cell(v.map.get(d)))].join(','));
    download(`pitchlab_daily_${today()}.csv`, '\uFEFF' + [head, ...rows].join('\r\n'), 'text/csv');
  };
  q('#s-demo')?.addEventListener('click', async () => {
    if (!await confirmSheet('お試しデータを入れますか', '約20週分の架空の記録を追加します。あなたの記録は消えません。あとで「お試しデータを消す」で一括削除できます。', { ok: '入れる' })) return;
    const n = await addDemo(); toast(`${n} 件を追加しました`); rerender();
  });
  q('#s-demo-rm')?.addEventListener('click', async () => {
    if (!await confirmSheet('お試しデータを消しますか', 'お試しで入れた記録だけを消します。自分で入れた記録は残ります。', { ok: '消す', danger: true })) return;
    const n = await removeDemo(); toast(`${n} 件を消しました`); rerender();
  });
  q('#s-wipe').onclick = async () => {
    if (!await confirmSheet('すべて削除しますか', `記録 ${counts.reduce((a, b) => a + b, 0)} 件とメニュー・設定をすべて消します。<b>元に戻せません。</b>先に JSON を書き出しておくことをすすめます。`, { ok: 'すべて削除', danger: true })) return;
    if (!await confirmSheet('最終確認', '本当に削除します。よろしいですか。', { ok: '削除する', danger: true })) return;
    await wipe(); toast('削除しました'); rerender();
  };
}

function editMetric(m) {
  const isNew = !m, rec = m ? { ...m } : { id: uid('m'), name: '', unit: '', agg: 'mean' };
  const used = m ? S.perf.filter(p => p.kind === 'metric' && p.metricId === m.id).length : 0;
  return sheet(`<h3 class="sh-t">${isNew ? '成果項目を追加' : '成果項目を編集'}</h3>
    <label class="fld"><span class="cap">名前</span><input class="inp" id="mt-name" value="${esc(rec.name)}" placeholder="例 メディシンボール投げ"></label>
    <label class="fld"><span class="cap">単位</span><input class="inp" id="mt-unit" value="${esc(rec.unit)}" placeholder="例 m"></label>${used ? `<p class="note">記録が ${used} 件あります。単位を変えても、過去の数字は換算されません（5 m は 5 cm になります）。</p>` : ''}
    <label class="fld"><span class="cap">週・月にまとめるとき</span><select class="inp" id="mt-agg">${AGG.map(([k, l]) => `<option value="${k}" ${rec.agg === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="btnrow">${isNew ? '' : '<button class="btn2 danger" id="mt-del">削除</button>'}<button class="btn2" data-close>やめる</button><button class="btn" id="mt-ok">保存</button></div>`, {
    onMount: (el, close) => {
      el.querySelector('#mt-ok').onclick = async () => {
        rec.name = el.querySelector('#mt-name').value.trim(); rec.unit = el.querySelector('#mt-unit').value.trim(); rec.agg = el.querySelector('#mt-agg').value;
        if (!rec.name) { toast('名前を入れてください'); return; }
        await put('metrics', rec); close(true);
      };
      el.querySelector('#mt-del')?.addEventListener('click', async () => {
        if (!await confirmSheet('削除しますか', used ? `この項目の記録 ${used} 件も一緒に消えます。元に戻せません。` : 'この項目を消します。', { ok: '削除', danger: true })) return;
        if (used) await delWhere('perf', p => p.kind === 'metric' && p.metricId === m.id);
        await del('metrics', m.id); close(true);
      });
    }
  });
}
