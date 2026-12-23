// 用語の説明。画面の言葉を gl('負荷') で包むと点線が付き、押すと中学生にも分かる説明が出る。
// 設定（表示 → 用語の説明）か、説明の画面の下のボタンでオフにできる。オフのときは普通の文字になる。
import { KV, setKV } from './db.js';
import { esc, sheet, toast } from './ui.js';

// [説明, ガイドの節（くわしく）]
export const GLOSS = {
  '負荷': ['練習の「量 × きつさ」。練習時間（分）× きつさ（0〜10）で計算します。数字が大きいほど、たくさん・きつく練習した日です。', 'quick'],
  'きつさ': ['練習全体がどのくらいきつかったかを、0（何もしていない）〜10（限界）で付けます。練習が終わって30分後くらいに、全体をふり返って選びます。', 'quick'],
  '疲労': ['体がだるい・重い感じ。0＝まったくない、10＝とても強い。', 'body'],
  '張り': ['筋肉がパンパン・かたい感じ。0＝まったくない、10＝とても強い。', 'body'],
  '痛み': ['ズキッ・ズーンと痛む感じ。0＝まったくない、10＝とても強い。痛みが続くときは、大人やトレーナー・病院に相談してください。', 'body'],
  'いつもとの差': ['今日の体の状態が、この4週間のふだんとくらべて高いか低いか。「いつもどおり」「高め」「かなり高め」で出します。良い・悪いの判定ではありません。', 'home'],
  '4週ペース': ['最近7日の負荷の合計が、ここ4週間のふだんのペースの何倍か。1倍ならいつもどおり、1より大きいと、ふだんより多く練習した週です。', 'home'],
  '急増度': ['最近1週間の負荷が、ここ4週間のふだんより急に増えたかを表す数。1ならいつもどおり、1より大きいと急に増えた。英語の略で ACWR とも言います。', 'trend'],
  '7日平均': ['最近7日の平均。日ごとのデコボコをならして、流れを見やすくした線です。', 'home'],
  '28日平均': ['最近28日（4週間）の平均。ふだんのペースを表す線です。', 'home'],
  '平均球速': ['その日に投げた何球かの速さの平均。1球だけの最高よりもぶれにくいので、こちらを主に見ます。', 'perf'],
  '誤差の目安': ['測るたびに出るブレの大きさ。この幅の中の変化は「たまたま」かもしれません。幅を超えたら、本当に変わった可能性が高い。', 'perf'],
  '大分類': ['メニューのグループ。筋力・体幹・リカバリー・有酸素・競技の5つ（増やせます）。', 'menus'],
  'メニュー': ['トレーニングの種目（スクワット・ランニングなど）。自分で増やしたり名前を変えたりできます。', 'menus'],
  'プライオ': ['重さのちがうボール（プライオボール）を壁などに投げるトレーニング。', 'plyo'],
  '推定MAX': ['持ち上げた重さと回数から計算した、「1回だけなら持ち上げられる重さ」の目安。', 'entry'],
  '体脂肪': ['体重のうち、脂肪がしめる割合（％）。体組成計で測ります。', 'body'],
  'FFMI': ['身長のわりに、筋肉など脂肪以外の重さがどれだけあるかを表す数。身長・体重・体脂肪を入れると出ます。', 'body'],
  '可動域': ['関節がどこまで動くか（角度）。肩や股関節の柔らかさの変化を追えます。', 'rom'],
  '一緒に動く': ['片方が多い週に、もう片方も多い（または少ない）こと。数字は -1〜1 で、0 に近いほど関係なし。どちらが原因かは分かりません。', 'corr'],
  '原因': ['このアプリで分かるのは「一緒に動く」ことまで。「片方を変えたら、もう片方が変わる」かどうかは分かりません。', 'corr'],
  'データの数': ['計算に使った週（日）の数。少ないと、たまたまの結果が大きく出やすい。10より少ないときは参考程度に。', 'corr'],
  'バックアップ': ['記録を別の場所（iCloud など）にコピーしておくこと。iPhone を変えたときや、アプリを消したときに元に戻せます。', 'settings'],
  'JSON': ['バックアップ用のファイルの形。これを読み込めば、記録を元に戻せます。', 'settings'],
  'CSV': ['Excel などで開ける表のファイル。眺めたり集計したりする用で、元に戻すのには使えません。', 'settings'],
  '自動保存': ['押したときに、もう保存されています。「保存」ボタンを探さなくて大丈夫です。', 'quick'],
  '外旋': ['腕を外側にひねる動き。投げるときに腕が後ろに倒れる動きに近い。', 'rom'],
  '内旋': ['腕を内側にひねる動き。外旋の反対。', 'rom'],
  'ローテーターカフ': ['肩の奥にある小さな筋肉のグループ。肩を安定させる。チューブなどの軽い負荷で鍛える。', 'menus'],
  'モビリティ': ['関節をよく動かして、動ける範囲を広げる体操。', 'menus'],
  '記録型': ['そのメニューを何で記録するか。重量×回数＝筋トレ、回数＝自重、時間＝秒、距離＝ランなど、球数＝投球、プライオ＝ボールの重さ×球数。記録を付けた後は変えられません。', 'menus'],
  '睡眠の質': ['よく眠れたか。1＝悪い 〜 5＝とてもよい。', 'quick'],
};

export const glossOn = () => KV.gloss !== false;
// 用語を説明付きにする。text は画面に出す文字（省略時は term）
export function gl(term, text = term) {
  if (!glossOn() || !GLOSS[term]) return esc(text);
  return `<span class="glw" role="button" tabindex="0" data-gl="${esc(term)}">${esc(text)}</span>`;
}

// 文の中の用語に自動で点線を付ける（メニュー名など、文字列がそのまま出る所に使う）
export function glText(text) {
  if (!glossOn()) return esc(text);
  const terms = ['ローテーターカフ', 'モビリティ', 'プライオ', '外旋', '内旋'].filter(t => text.includes(t));
  if (!terms.length) return esc(text);
  const re = new RegExp(`(${terms.join('|')})`, 'g');
  return text.split(re).map(part => (terms.includes(part) ? gl(part) : esc(part))).join('');
}

export function initGlossary() {
  const open = t => {
    const g = GLOSS[t.dataset.gl]; if (!g) return;
    sheet(`<h3 class="sh-t">${esc(t.dataset.gl)}</h3><p class="glbody">${esc(g[0])}</p>
      <div class="btnrow"><a class="btn2" href="#/help/${g[1]}">くわしく（ガイド）</a><button class="btn" data-close>閉じる</button></div>
      <button class="link glof" id="gl-off">点線の説明をオフにする（設定の「用語の説明」でいつでも戻せます）</button>`, {
      cls: 'glsheet',
      onMount: (el, close) => el.querySelector('#gl-off').onclick = async () => { await setKV('gloss', false); close(null); toast('用語の点線をオフにしました'); dispatchEvent(new Event('pl:rerender')); },
    });
  };
  // 親がリンクやボタンでも、点線の言葉を押したときは説明だけを出す（画面は移らない）
  document.addEventListener('click', e => { const t = e.target.closest?.('[data-gl]'); if (!t) return; e.preventDefault(); e.stopPropagation(); open(t); }, true);
  document.addEventListener('keydown', e => { const t = e.target.closest?.('[data-gl]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(t); } });
}
