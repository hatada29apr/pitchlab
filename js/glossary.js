// 用語の説明。画面の言葉を gl('sRPE') で包むと点線が付き、押すと定義・計算式・読み方を示す説明が出る。
// 設定（表示 → 用語の説明）か、説明の画面の下のボタンでオフにできる。オフのときは普通の文字になる。
import { KV, setKV } from './db.js';
import { esc, sheet, toast } from './ui.js';

// [説明, ガイドの節（くわしく）]
export const GLOSS = {
  'sRPE': ['セッション RPE（session-RPE）。練習時間（分）× RPE（0〜10）で求める、1回の練習の内的負荷。単位は AU（任意単位）。例：60分 × RPE 6 ＝ 360 AU。心拍計なしで使える簡便な指標で、値が大きいほど、量と主観的な強度の積が大きい日です。', 'quick'],
  'RPE': ['Rating of Perceived Exertion（主観的運動強度）。練習全体の強度を 0（安静）〜10（最大）の CR-10 尺度で自己評価します。練習の約30分後に、全体を振り返って付けると、直前の印象に偏りにくくなります。', 'quick'],
  '疲労': ['全身または部位の倦怠感・重さの主観評価。0＝なし、10＝非常に強い。', 'body'],
  '張り': ['筋の緊張感・硬さの主観評価。0＝なし、10＝非常に強い。', 'body'],
  '痛み': ['疼痛の主観評価。0＝なし、10＝非常に強い。痛みが続く場合は、トレーナーや医療機関に相談してください。', 'body'],
  'zスコア': ['個人内の標準化得点。z ＝（今日の値 − 過去28日の平均）÷ 過去28日の標準偏差（SD）。自分の平常値からの隔たりを SD 単位で表します。±1 SD 未満は平常域として表示します。良し悪しの判定ではなく、記述です。', 'home'],
  'ACWR': ['Acute:Chronic Workload Ratio（急性:慢性負荷比）。急性負荷（7日平均）÷ 慢性負荷（28日平均）。1 なら直近1週の負荷が過去4週の平均並み、1 を超えると直近のほうが多いことを表します。このアプリは数値の記述のみで、危険・安全の判定はしません。', 'trend'],
  '急性負荷': ['直近7日の指数加重移動平均（EWMA）による負荷。日ごとのばらつきをならして、最近の負荷の水準を見る線です。ACWR の分子にあたります。', 'home'],
  '慢性負荷': ['直近28日の指数加重移動平均（EWMA）による負荷。定着した負荷の水準を表す線で、ACWR の分母にあたります。', 'home'],
  '平均球速': ['その日に投げた複数球の速度の平均。1球の最高値より測定誤差や偶然の影響を受けにくいため、主指標にします。', 'perf'],
  '典型誤差': ['典型誤差（TE：Typical Error）。同じ条件で繰り返し測ったときの測定のばらつき。連続する測定の差の SD ÷ √2 で求めます。ここに出す MDC95 ＝ 1.96 × √2 × TE は、95% の確からしさで「測定誤差ではない変化」と言える最小の幅です。幅内の変化は誤差の範囲かもしれません。回数が少ないうちは暫定値です。', 'perf'],
  '大分類': ['メニューのグループ。筋力・体幹・リカバリー・有酸素・競技の5つが初期値（追加できます）。', 'menus'],
  'メニュー': ['トレーニングの種目（スクワット・ランニングなど）。追加や名称変更ができます。', 'menus'],
  'プライオ': ['プライオメトリクス。重さの異なるボール（プライオボール）を壁などへ投げ、伸張‐短縮サイクルを使って爆発的な出力を高めるトレーニング。', 'plyo'],
  '推定MAX': ['推定1RM（1 Repetition Maximum）。挙上重量と回数から Epley 式（重量 ×（1 ＋ 回数 ÷ 30））で推定した、1回だけ挙上できる最大重量。10回を超えるセットでは誤差が大きくなります。', 'entry'],
  '体脂肪': ['体脂肪率。体重に占める脂肪量の割合（％）。体組成計で測ります。機種や水分量で値が変わるため、同じ条件で比べます。', 'body'],
  'FFMI': ['Fat-Free Mass Index（除脂肪量指数）。除脂肪量（kg）÷ 身長（m）の2乗。身長の違いを補正して、筋量など脂肪以外の量を比べる指標です。身長・体重・体脂肪率から計算します。', 'body'],
  '可動域': ['ROM（Range of Motion）。関節が動く範囲（角度）。肩や股関節の柔軟性の変化を追えます。', 'rom'],
  '相関': ['2変数が同じ向きに動く程度を表す相関係数 r（−1〜1）。1 に近いほど同じ向き、−1 に近いほど逆向き、0 付近は直線的な関係なし。目安は、|r| 0.2〜0.4 が弱い相関、0.4〜0.6 が中程度、0.6 以上が強い相関。相関は因果関係ではありません。', 'corr'],
  '因果関係': ['一方が他方を変化させる関係。相関は因果関係を示しません。第三の要因（例：時期や体重）が両方を動かしている可能性があり、このアプリで分かるのは相関までです。', 'corr'],
  'n': ['標本数。計算に使った週（日）の数。少ないと偶然の影響で r が大きく出やすくなります。n が 10 未満の結果は参考程度に扱います。', 'corr'],
  'バックアップ': ['記録を別の場所（iCloud など）に複製しておくこと。機種変更やアプリの削除の際に復元できます。', 'settings'],
  'JSON': ['バックアップ用のファイル形式。読み込むと記録を復元できます。', 'settings'],
  'CSV': ['Excel などで開ける表形式のファイル。閲覧・集計用で、復元には使えません。', 'settings'],
  '自動保存': ['入力した時点で保存されます。「保存」ボタンを押す必要はありません。', 'quick'],
  '外旋': ['上腕骨を外向きに回す動き（肩の外旋）。投球のレイトコッキング期で腕が後ろへ倒れる動きに近い。', 'rom'],
  '内旋': ['上腕骨を内向きに回す動き（肩の内旋）。外旋の反対。左右差（GIRD）の評価に使います。', 'rom'],
  'ローテーターカフ': ['回旋筋腱板。棘上筋・棘下筋・小円筋・肩甲下筋の4つの筋群で、肩関節を安定させます。チューブなどの低負荷で鍛えます。', 'menus'],
  'モビリティ': ['関節の可動域と、その範囲を動かすコントロールを高めるエクササイズ。', 'menus'],
  '記録型': ['メニューの記録方式。重量×回数＝筋力、回数＝自重、時間＝秒、距離＝ラン、球数＝投球、プライオ＝ボール重量×球数。記録を付けた後は変更できません。', 'menus'],
  '睡眠の質': ['主観的な睡眠の質。1＝悪い 〜 5＝非常に良い。', 'quick'],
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
