// かんたんモード／プロモードと、かんたん記録に出す項目。
// かんたんモード：毎日の記録は「練習（時間・RPE）→ 体の状態 → メニュー」の3つだけ。項目はあとから少しずつ足せる。
// プロモード：全項目の記録画面と、変数を自分で組む分析ラボ。
import { KV, setKV } from './db.js';
import { PART_LABEL, ITEM_LABEL } from './seed.js';
import { ymd, addDays } from './calc.js';

export const isEasy = () => (KV.mode || 'easy') === 'easy';
export const setMode = m => setKV('mode', m === 'pro' ? 'pro' : 'easy');

// かんたん記録に出す項目（既定は最小限）
const DEF = { parts: ['whole:f', 'shoulder:f', 'elbow:f'], sleep: false, weight: false, velo: false, rom: false };
export const easyCfg = () => { const c = { ...DEF, ...(KV.easy || {}) }; c.parts = [...(c.parts || [])]; return c; };
export const setEasy = c => setKV('easy', c);
export const partLabel = k => { const [p, it] = k.split(':'); return `${PART_LABEL[p]}の${ITEM_LABEL[it]}`; };

// あとから足せる項目（設定の「かんたん記録に出す項目」と、ステップアップの提案に使う）
export const EXTRAS = [
  ['sleep', '睡眠（時間・質）', '睡眠と疲労の関係が分かるようになります'],
  ['velo', '球速', '球速と、筋力・トレーニング負荷の相関を見られるようになります'],
  ['weight', '体重・体脂肪', '体重の増減と球速の関係が分かるようになります'],
  ['rom', '可動域', '肩・股関節の柔らかさの変化を追えます'],
];
export const PART_EXTRAS = ['shoulder:t', 'elbow:t', 'elbow:p', 'shoulder:p', 'arm:f', 'back:f', 'legs:f'];

// ステップアップ：記録した日数が増えたら、まだ出していない項目を1つずつ提案する
const STEP_ORDER = ['sleep', 'velo', 'part:shoulder:t', 'part:elbow:t', 'weight', 'rom'];
export function nextStep(recordedDays) {
  if ((KV.stepSnooze || '') > ymd(new Date())) return null;
  const c = easyCfg();
  for (let i = 0; i < STEP_ORDER.length; i++) {
    if (recordedDays < 7 * (i + 1)) return null; // 1週ごとに1つまで
    const k = STEP_ORDER[i];
    if (k.startsWith('part:')) { const pk = k.slice(5); if (!c.parts.includes(pk)) return { key: k, label: partLabel(pk), why: '投げたあとの張りの出方を追えます' }; continue; }
    if (!c[k]) { const e = EXTRAS.find(x => x[0] === k); return { key: k, label: e[1], why: e[2] }; }
  }
  return null;
}
export async function acceptStep(key) {
  const c = easyCfg();
  if (key.startsWith('part:')) { const pk = key.slice(5); if (!c.parts.includes(pk)) c.parts.push(pk); } else c[key] = true;
  await setEasy(c);
}
export const snoozeStep = () => setKV('stepSnooze', addDays(ymd(new Date()), 7));
// その日の記録画面（かんたんモードならかんたん記録）
export const dayHref = ds => (isEasy() ? `#/quick/${ds}` : `#/day/${ds}`);
