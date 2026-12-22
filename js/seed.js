// 固定の定義と初期データ。手順の文言は 参照/文献調査_追加.md の測定セットに基づく。

// 記録型
export const TYPES = {
  wr:    { label: '重量×回数', unit: 'kg' },
  reps:  { label: '回数', unit: '回' },
  time:  { label: '時間', unit: '秒' },
  dist:  { label: '距離', unit: 'km' },
  pitch: { label: '球数', unit: '球' },
  plyo:  { label: 'プライオ', unit: 'g×球' },
};

// 部位（体の状態）
export const PARTS = [
  ['whole', '全身'], ['shoulder', '肩'], ['elbow', '肘'], ['arm', '腕'], ['back', '腰'], ['legs', '脚'],
];
export const PART_LABEL = Object.fromEntries(PARTS);
export const ITEMS = [['f', '疲労'], ['t', '張り'], ['p', '痛み']];
export const ITEM_LABEL = Object.fromEntries(ITEMS);
export const TIMINGS = [['am', '朝'], ['post', '練習後']];
export const TIMING_LABEL = Object.fromEntries(TIMINGS);

// カテゴリの色の枠（dataviz の検査済みパレット順。6・7 は追加用）
export const SLOTS = 7;

// 可動域の項目。sides: TN=投球側/反対側、LP=踏込脚/軸脚。self=セルフ測定でも使う
export const ROM_ITEMS = [
  { key: 'shER', label: '肩 外旋（外転90°）', sides: 'TN', self: true,
    how: '仰向けで肩を90°横に上げ、肘を90°に曲げる。補助者が肩の前を押さえ（肩甲骨を固定）、前腕を後ろへ倒す。スマホ（傾斜計）を前腕に当て、肩甲骨が動き出す手前で読む。' },
  { key: 'shIR', label: '肩 内旋（外転90°）', sides: 'TN', self: true,
    how: '外旋と同じ肢位で前腕を前へ倒す。肩の前が浮き上がる手前で止めて読む。' },
  { key: 'hAdd', label: '肩 水平内転', sides: 'TN',
    how: '仰向けで肩を90°前に上げ、上腕を胸の側へ倒す。補助者が肩甲骨の外縁を押さえ、肩甲骨が動き始めたら止める。' },
  { key: 'flex', label: '肩 屈曲', sides: 'TN',
    how: '仰向けで腕を頭の方へ上げる。腰が反らないよう、肋骨が浮かない範囲で止める。' },
  { key: 'elbExt', label: '肘 伸展（不足は＋）', sides: 'TN',
    how: '仰向けで前腕を回外し、肘を伸ばす。伸びきらない角度を＋、反りすぎる角度を−で記録する。' },
  { key: 'hipIR', label: '股 内旋', sides: 'LP',
    how: '仰向けで股・膝を90°に曲げる。骨盤を押さえ、下腿を外側へ倒す（股関節は内旋する）。スマホを脛に当てる。' },
  { key: 'hipER', label: '股 外旋', sides: 'LP',
    how: '内旋と同じ肢位で下腿を内側へ倒す。' },
  { key: 'thor', label: '胸椎 回旋', sides: 'TN',
    how: '座って膝の間にボールを挟み、胸の前で棒を持つ。骨盤を動かさずに上体を回す。「投球側へ回す」を投球側として記録する。ぶれが大きい（10〜15°）ので小さな変化は判断しない。' },
  { key: 'ankle', label: '足 背屈（荷重位）', sides: 'LP',
    how: '壁に向かってランジし、踵を浮かさずに膝を前へ出す。スマホを踵の後ろの決めた位置に当てて読む。' },
];
export const ROM_BY_KEY = Object.fromEntries(ROM_ITEMS.map(r => [r.key, r]));
export const SIDE_LABEL = { TN: ['投球側', '反対側'], LP: ['踏込脚', '軸脚'] };
export const ROM_COMMON = '毎回、同じ機器・同じ時間帯・同じ準備運動の条件で、左右を2〜3回測って平均を入れる。他動（補助あり）とセルフは別の系列として扱い、混ぜない。';

// 球速の測定種別
export const VELO_MODES = [['mound', 'マウンド'], ['pulldown', 'プルダウン'], ['plyo', 'プライオ']];
export const VELO_LABEL = Object.fromEntries(VELO_MODES);

// 初期の大分類とメニュー
export const SEED_CATS = [
  { id: 'c-str', name: '筋力', slot: 0 },
  { id: 'c-core', name: '体幹', slot: 1 },
  { id: 'c-rec', name: 'リカバリー', slot: 2 },
  { id: 'c-aero', name: '有酸素', slot: 3 },
  { id: 'c-comp', name: '競技', slot: 4 },
];
const M = (catId, name, type, parts) => ({ catId, name, type, parts });
export const SEED_MENUS = [
  M('c-str', 'スクワット', 'wr', ['legs', 'back']),
  M('c-str', 'デッドリフト', 'wr', ['legs', 'back']),
  M('c-str', 'ベンチプレス', 'wr', ['shoulder', 'arm']),
  M('c-str', 'ヒップスラスト', 'wr', ['legs']),
  M('c-str', 'ブルガリアンスクワット', 'wr', ['legs']),
  M('c-str', 'ラットプルダウン', 'wr', ['shoulder', 'arm']),
  M('c-str', 'ダンベルロウ', 'wr', ['shoulder', 'arm']),
  M('c-str', '懸垂', 'reps', ['shoulder', 'arm']),
  M('c-str', 'チューブ外旋（ローテーターカフ）', 'reps', ['shoulder']),
  M('c-core', 'プランク', 'time', ['back']),
  M('c-core', 'サイドプランク', 'time', ['back']),
  M('c-core', 'デッドバグ', 'reps', ['back']),
  M('c-core', 'パロフプレス', 'reps', ['back']),
  M('c-core', 'メディシンボール回旋投げ', 'reps', ['back', 'shoulder']),
  M('c-rec', 'スリーパーストレッチ', 'time', ['shoulder']),
  M('c-rec', 'ストレッチ（肩後方）', 'time', ['shoulder']),
  M('c-rec', 'フォームローラー', 'time', ['whole']),
  M('c-rec', 'モビリティ・ヨガ', 'time', ['whole']),
  M('c-rec', 'アイシング', 'time', ['elbow', 'shoulder']),
  M('c-aero', 'ジョグ', 'dist', ['legs']),
  M('c-aero', 'インターバル走', 'dist', ['legs']),
  M('c-aero', 'バイク', 'time', ['legs']),
  M('c-aero', 'スプリント', 'reps', ['legs']),
  M('c-comp', 'ブルペン', 'pitch', ['shoulder', 'elbow']),
  M('c-comp', '試合登板', 'pitch', ['shoulder', 'elbow']),
  M('c-comp', 'キャッチボール', 'pitch', ['shoulder', 'elbow']),
  M('c-comp', '遠投', 'pitch', ['shoulder', 'elbow']),
  M('c-comp', 'プルダウン', 'pitch', ['shoulder', 'elbow']),
  M('c-comp', 'プライオ リバースウォール', 'plyo', ['shoulder']),
  M('c-comp', 'プライオ ピボットピックオフ', 'plyo', ['shoulder', 'elbow']),
  M('c-comp', 'プライオ ロールイン', 'plyo', ['shoulder', 'elbow']),
  M('c-comp', 'プライオ ドロップイン', 'plyo', ['shoulder', 'elbow']),
  M('c-comp', 'シャドーピッチング', 'reps', ['shoulder']),
  M('c-comp', 'フィールディング', 'time', ['legs']),
];
export const PLYO_WEIGHTS = [100, 150, 225, 450, 1000, 2000];
