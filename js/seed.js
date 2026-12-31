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

// 可動域の項目。sides: TN=投球側/反対側、LP=踏込脚/軸脚。self=セルフ測定でも使う、only=その測定法だけ。測り方は romguide.js
export const ROM_ITEMS = [
  { key: 'shER', label: '肩 外旋（外転90°）', sides: 'TN', self: true, star: 1 },
  { key: 'shIR', label: '肩 内旋（外転90°）', sides: 'TN', self: true, star: 1 },
  { key: 'hAdd', label: '肩 水平内転', sides: 'TN' },
  { key: 'flex', label: '肩 屈曲', sides: 'TN' },
  { key: 'elbExt', label: '肘 伸展（不足は＋）', sides: 'TN' },
  { key: 'hipIR', label: '股 内旋', sides: 'LP', g: 'hip', star: 1 },
  { key: 'hipER', label: '股 外旋', sides: 'LP', g: 'hip' },
  { key: 'hipIRs', label: '股 内旋（座って）', sides: 'LP', self: true, only: 'self', g: 'hip' },
  { key: 'thor', label: '胸椎 回旋', sides: 'TN', g: 'chest', star: 1 },
  { key: 'chest', label: '胸郭の広がり', sides: 'C', unit: 'cm', g: 'chest', star: 1 },
  { key: 'scap0', label: '肩甲骨 上方回旋 腕を下げる', sides: 'TN', g: 'scap' },
  { key: 'scap60', label: '肩甲骨 上方回旋 60°', sides: 'TN', g: 'scap' },
  { key: 'scap90', label: '肩甲骨 上方回旋 90°', sides: 'TN', g: 'scap', star: 1 },
  { key: 'scap120', label: '肩甲骨 上方回旋 120°', sides: 'TN', g: 'scap' },
  { key: 'ankle', label: '足 背屈（荷重位）', sides: 'LP', g: 'hip' },
];
export const ROM_BY_KEY = Object.fromEntries(ROM_ITEMS.map(r => [r.key, r]));
export const SIDE_LABEL = { TN: ['投球側', '反対側'], LP: ['踏込脚', '軸脚'], C: ['—'] };
export const SIDE_KEYS = { TN: ['T', 'N'], LP: ['L', 'P'], C: ['T'] }; // C=左右の無い項目
// 画面での並び（g の無い項目は肩・肘）。star=重要管理項目
export const ROM_GROUPS = [['sh', '肩・肘'], ['scap', '肩甲骨'], ['chest', '胸郭'], ['hip', '股関節・足']];
export const ROM_COMMON = '毎回、同じ機器・同じ時間帯・同じ準備運動の条件で、左右を2〜3回測って平均を入れる。他動（補助あり）とセルフ、写真とそれ以外は別の系列として扱い、混ぜない。痛みが出たら中止する。';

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
