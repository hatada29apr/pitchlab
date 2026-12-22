import { S, KV, put, del, delWhere, setKV, uid, exportAll, importAll, wipe } from '../db.js';
import { esc, nav, sheet, confirmSheet, toast, download, num, today, applyTheme } from '../ui.js';
import { getVars } from '../state.js';
import { isNum } from '../calc.js';
import { addDemo, removeDemo, hasDemo } from '../demo.js';
import { VERSION } from '../version.js';

const AGG = [['mean', '平均'], ['max', '最大'], ['min', '最小'], ['sum', '合計'], ['last', '最後']];
const rerender = () => window.dispatchEvent(new Event('pl:rerender'));

export function view(root) {
  const theme = KV.theme || 'auto', hand = KV.hand || 'R', counts = ['entries', 'days', 'body', 'rom', 'perf'].map(s => S[s].length);
  root.innerHTML = `${nav('Settings', '設定とデータ', '', '#/menus')}
  <div class="body">
    <section class="card"><div class="hd"><b>プロフィール</b></div>
      <label class="fld"><span class="cap">身長（cm）FFMI の計算に使う</span><input class="inp" id="s-height" type="number" inputmode="decimal" step="0.1" value="${KV.heightCm ?? ''}" placeholder="例 178"></label>
      <div class="fld"><span class="cap">投球側</span><div class="seg" id="s-hand"><button data-h="R" class="${hand === 'R' ? 'on' : ''}">右投げ</button><button data-h="L" class="${hand === 'L' ? 'on' : ''}">左投げ</button></div></div>
      <div class="fld"><span class="cap">表示</span><div class="seg" id="s-theme">${[['auto', '端末に合わせる'], ['dark', 'ダーク'], ['light', 'ライト']].map(([k, l]) => `<button data-t="${k}" class="${theme === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    </section>

    <section class="card"><div class="hd"><b>自分の成果項目</b><button class="link" id="s-addm">＋ 追加</button></div>
      <p class="note">球速・跳躍・握力以外に追いたい数値（例：メディシンボール投げ、10m走）。分析ラボの「成果」に並ぶ。</p>
      ${S.metrics.length ? S.metrics.map(m => `<div class="row"><button class="link grow" data-em="${m.id}">${esc(m.name)}<span class="pill">${esc(m.unit || '単位なし')}</span></button></div>`).join('') : '<p class="empty">まだありません</p>'}
    </section>

    <section class="card"><div class="hd"><b>バックアップ</b></div>
      <p class="note">データはこの端末の中だけにあります。月に1回は書き出してファイルアプリなどに保存してください。</p>
      <div class="btnrow"><button class="btn" id="s-export">JSON を書き出す</button><label class="btn2 filebtn">JSON を読み込む<input type="file" id="s-import" accept="application/json,.json" hidden></label></div>
      <button class="btn2 wide" id="s-csv">日別の表を CSV で書き出す</button>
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
  q('#s-height').onchange = async e => { const v = num(e.target.value); await setKV('heightCm', isNum(v) && v > 100 && v < 250 ? v : null); toast(isNum(v) ? '身長を保存しました' : '身長を消しました'); };
  q('#s-hand').onclick = async e => { const b = e.target.closest('[data-h]'); if (!b) return; await setKV('hand', b.dataset.h); rerender(); };
  q('#s-theme').onclick = async e => { const b = e.target.closest('[data-t]'); if (!b) return; await setKV('theme', b.dataset.t); applyTheme(b.dataset.t); rerender(); };
  q('#s-addm').onclick = async () => { if (await editMetric(null)) rerender(); };
  root.querySelectorAll('[data-em]').forEach(b => b.onclick = async () => { if (await editMetric(S.metrics.find(m => m.id === b.dataset.em))) rerender(); });

  q('#s-export').onclick = () => download(`pitchlab_${today()}.json`, JSON.stringify(exportAll()), 'application/json');
  q('#s-import').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let json; try { json = JSON.parse(await f.text()); } catch { toast('JSON として読めませんでした'); return; }
    if (json?.app !== 'pitchlab') { toast('このアプリの書き出しファイルではありません'); return; }
    const n = Object.values(json.data || {}).reduce((a, b) => a + (b?.length || 0), 0);
    if (!await confirmSheet('読み込んで置き換えますか', `いまの端末のデータはすべて消え、ファイルの内容（${n} 件、${esc((json.exportedAt || '').slice(0, 10))} 書き出し）に置き換わります。`, { ok: '置き換える', danger: true })) return;
    try { await importAll(json, { replace: true }); toast('読み込みました'); rerender(); } catch (err) { toast(err.message || '読み込みに失敗しました'); }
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
    <label class="fld"><span class="cap">単位</span><input class="inp" id="mt-unit" value="${esc(rec.unit)}" placeholder="例 m"></label>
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
