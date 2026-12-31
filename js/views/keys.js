// 重要管理項目：柔らかさ・体の使い方と、筋力・パワーを1画面で見る。判定は ../keys.js
import { S, KV, setKV } from '../db.js';
import { isNum, daysBetween } from '../calc.js';
import { esc, nav, fmt, fmtSigned, today, shortDate, confirmSheet, toast } from '../ui.js';
import { keyStatus, VERDICT, OLD_DAYS } from '../keys.js';
import { openGuide, openTestGuide } from './rom.js';

const ST = { none: ['未測定', 'nu'], rec: ['記録中', 'nu'], set: ['基準ができた', 'ok'], keep: ['✓ 保てている', 'ok'], up: ['▲ 伸びた', 'ok'], down: ['▼ 下がった', 'ng'], watchDown: ['低め・もう一度測る', 'nu'], watchBack: ['戻りかけ・もう一度測る', 'nu'], watchUp: ['高め・もう一度測る', 'nu'], goal: ['✓ 目標内', 'ok'] };
export const status = () => keyStatus({ rom: S.rom, perf: S.perf, entries: S.entries, menus: S.menus }, { today: today(), base: KV.keyBase, lift: KV.keyLift });
const val = i => (isNum(i.last?.v) ? (i.id === 'trm' ? fmtSigned(i.last.v, 0) : fmt(i.last.v)) : '—');

// ホームのカード
export function homeKeyCard() {
  const k = status(), v = VERDICT[k.verdict];
  return `<div class="card" id="h-key"><div class="hd"><b>重要管理項目</b><a class="em" href="#/key">くわしく見る ›</a></div><b class="kbig">${v ? v[0] : 'まず基準を作る'}</b><p class="note">${v ? v[1] : `判定できる項目：柔らかさ ${k.nFlex}／6（3つ以上で判定）、筋力 ${k.nStr}／4（1つ以上で判定）`}</p></div>`;
}

export function view(root) {
  const t = today(), k = status(), v = VERDICT[k.verdict], on = (f, s) => (k.flex === f && k.str === s ? 'on' : '');
  const row = i => {
    const [w, c] = i.old ? [`${daysBetween(i.seen || i.last.d, t)}日前・測り直す`, 'nu'] : i.st === 'keep' && i.g === 'str' ? ['誤差の範囲', 'nu'] : i.st === 'up' && i.g === 'flex' ? ['✓ 保てている', 'ok'] : ST[i.st];
    const trm = i.id === 'trm' && !i.old && { down: ['▼ 不足が5°超', 'ng'], watchDown: ['不足ぎみ・もう一度測る', 'nu'] }[i.st], base = i.id === 'trm' ? '目標：不足5°以内' : i.st === 'rec' && i.id !== 'lift' ? `${i.n}／3回` : isNum(i.base) ? `基準 ${fmt(i.base)}・誤差 ±${fmt(i.err)}` : '';
    return `<div class="krow" data-key="${i.id}">${i.guide ? `<button class="kn" data-g="${i.guide}">${esc(i.label)}<span>測り方</span></button>` : `<span class="kn">${esc(i.label)}</span>`}
      <span class="kv num">${val(i)}<small>${i.last ? ` ${i.unit}` : ''}</small><span class="ks ${trm ? trm[1] : c}">${trm ? trm[0] : w}</span></span>
      <span class="kb">${[base, i.last ? shortDate(i.last.d) : '', i.photo ? '写真' : '', i.note, i.left ? '低かったあと、同じ測り方で測り直していない' : ''].filter(Boolean).map(esc).join('・')}</span>
      <a class="kgo" href="${i.id === 'lift' ? '#/menus' : i.perf ? `#/perf/new/${t}/${i.perf[0]}` : `#/rom/new/${t}`}">${i.id === 'lift' ? 'メニューへ ›' : '記録する ›'}</a></div>`;
  };
  root.innerHTML = `${nav('Key', '重要管理項目', '', '#/')}
  <div class="body">
    <div class="card edge" id="key-v"><span class="note">柔らかさと強さのバランス</span><b class="kbig">${v ? v[0] : 'まず基準を作る'}</b>
      <p>${v ? v[1] : '別の日に3回測ると基準が決まり、4回目から判定します。スクワットは28日分の記録で基準ができます。'}</p>
      <div class="kmx"><span></span><span>可動域を保てている</span><span>下がった・左右差が大きい</span><span>筋力が伸びた</span><div class="${on('keep', 'up')}">両立。続ける</div><div class="${on('down', 'up')}">可動域を先に戻す</div><span>横ばい</span><div class="${on('keep', 'flat')}">筋力の練習を見直す</div><div class="${on('down', 'flat')}">疲労と練習量を見直す</div><span>下がった</span><div class="${on('keep', 'down')}">下がった筋力を戻す</div><div class="${on('down', 'down')}">休養を優先する</div></div>
      <p class="note">判定に使えた項目：柔らかさ ${k.nFlex}／6（3つ以上で判定）、筋力 ${k.nStr}／4（1つ以上で判定）。${OLD_DAYS}日より古い値は使いません。${k.left.length ? `<br>低かったあと測り直していない項目：${k.left.map(i => esc(i.label)).join('、')}。測り方を替えた場合は、替える前の方法で測り直すか、下の「基準を取り直す」を使います` : ''}${k.watch.length ? `<br>もう一度測ると確かめられる項目：${k.watch.map(i => esc(i.label)).join('、')}` : ''}</p></div>
    <div class="card"><div class="hd"><b>使う：柔らかさ・体の使い方</b></div>${k.items.filter(i => i.g === 'flex').map(row).join('')}</div>
    <div class="card"><div class="hd"><b>強さ：筋力・パワー</b></div>${k.items.filter(i => i.g === 'str').map(row).join('')}
      ${k.lifts.length ? `<label class="fld"><span class="cap">下半身の種目</span><select class="inp" id="key-lift">${k.lifts.map(m => `<option value="${esc(m.id)}" ${m.id === k.lift?.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` : ''}</div>
    <div class="card" id="key-how"><div class="hd"><b>練習方法</b></div>
      <details><summary><b>柔らかさ：準備運動に入れる</b></summary><ul class="g-l"><li>ストレッチ・動的モビリティ・バランスを、練習前に行う。股関節の内旋、胸椎、肩の後ろを含める</li><li>9〜11歳の237人の試験では、肩肘のけがが1000回あたり3.1から1.7に減った。17歳で同じ効果かは分かっていない（Sakata ほか 2019）</li><li>スリーパーストレッチ：1分×5回を毎晩（高校投手の研究で使われた量。PMC9772170）</li></ul></details>
      <details><summary><b>筋力：全身の筋力練習＋回旋投げ</b></summary><ul class="g-l"><li>全身の筋力練習に、メディシンボールの回旋投げを週3日・12週加えた高校生は、筋力練習だけより回旋の力が伸びた（Szymanski ほか 2007）</li><li>肩の外旋：反対の手で押さえて動かさずに全力10秒×20回を毎晩。ストレッチと比べて劣らなかったが、優れているとは示されていない（PMC9772170）</li><li>限界の1回には挑戦せず、3〜5回できる重さで記録する</li></ul></details>
      <details><summary><b>体の使い方：山本由伸投手の実践例</b></summary><ul class="g-l"><li>ウエイトを使わず、倒立・ブリッジ・やり投げなどを行うと報じられている</li><li>効果を比べた研究は見つかっていない。倒立とブリッジは、指導者のもとで行う</li></ul></details>
      <p class="note">重いボールで球速を上げる練習は、標準に入れていません。6週間の試験で球速は3.3%上がりましたが、24%がけがをしました（通常球の群は0%。Reinold ほか 2018）。痛みがあるときは中止し、医療機関に相談してください。</p></div>
    <div class="card"><div class="hd"><b>基準</b></div><p class="note">基準＝${KV.keyBase ? `${shortDate(KV.keyBase)}以降の` : ''}最初の3回の平均。「変わった」は、変化していないときの自分の測定のばらつき（MDC95）と、項目ごとの最低の幅の、大きいほうを超え、それが2回続いたときだけ出します。下がったあとは、2回続けて戻るまで回復としません。スクワットは28日間の最高どうしを比べ、5%を超えたら変化とします（5回以下のセットだけを使う。下がったと決めるのは、基準のあとの28日が過ぎ、直近28日に2週間以上・3日以上の記録があるとき）。肩の総可動域は変化ではなく、反対側より5°を超えて少ないかを見ます。最低の幅は、肩の外旋筋力と回旋投げが研究の値、ほかはこのアプリの目安です。回旋投げは5kgの球の記録だけで判定します。可動域は、ストレッチ前の値だけを使います。投球のあとは可動域が一時的に変わるので、投球後の時間も毎回そろえてください。外旋筋力の幅は、同じ日に続けて測った研究の値なので、別の日の比較では実際の誤差がもっと大きい可能性があります。</p>
      <button class="btn2" id="key-reset">今日から基準を取り直す</button>${KV.keyBase ? '<button class="btn2" id="key-all">最初の記録からに戻す</button>' : ''}</div>
    <p class="note">この判定は練習の方針を考えるためのもので、けがを予測したり診断したりするものではありません。</p>
  </div>`;
  const again = () => dispatchEvent(new Event('pl:rerender'));
  root.querySelector('.body').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; if (['er', 'mb', 'bj'].includes(b.dataset.g)) openTestGuide(b.dataset.g); else openGuide(b.dataset.g); });
  root.querySelector('#key-lift')?.addEventListener('change', async e => { await setKV('keyLift', e.target.value); again(); });
  root.querySelector('#key-reset').onclick = async () => { if (await confirmSheet('今日から基準を取り直しますか', '記録は消えません。今日より前の値を、基準と判定に使わなくなります。', { ok: '取り直す' })) { await setKV('keyBase', t); toast('今日から基準を取り直します'); again(); } };
  root.querySelector('#key-all')?.addEventListener('click', async () => { await setKV('keyBase', null); again(); });
}
