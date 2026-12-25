// 調整する数値は、すべてこのファイルにまとめる。角度の速さはラジアン/秒、時間は秒。
export const CONFIG = {
  shareUrl: 'https://techgymjp.github.io/hank/', // シェアボタンで送るURL（日本語で遊んだとき）
  shareTag: '#techgym', // シェア文の最後に付ける
  shareUrlOther: 'https://techgymjp.github.io/hank/en/',         // 同（日本語以外で遊んだとき）
  step: 1 / 240,          // 計算の刻み。同じ押し方なら必ず同じ結果になる
  limitScale: 1.25,       // 倒れる限界 = atan(太さ/高さ) × この倍率

  // ハンコの形ごとの動き。w=太さ h=高さ
  // push=押し始めの強さ surge=長く押すほど増える勢い brace=踏ん張る強さ spring=まっすぐに近いほど強く戻る力
  // late=傾きが lateFrom（限界に対する割合）を超えてから急に加わる勢い  limit=限界の角度への倍率
  types: {
    thin:   { w: 0.95, h: 3.7, push: 0.50, surge: 1.00, brace: 1.10, spring: 1.6, color: 0xf0c277 }, // すぐ傾き、すぐ倒れる
    normal: { w: 1.25, h: 3.1, push: 0.50, surge: 1.05, brace: 1.30, spring: 1.8, color: 0xc27a3e }, // 基準
    wide:   { w: 1.70, h: 3.0, push: 0.14, surge: 1.45, brace: 1.00, spring: 1.2, color: 0x9a5a30 }, // 傾き始めも止まるのも遅い
    heavy:  { w: 1.25, h: 3.2, push: 0.42, surge: 0.60, brace: 1.60, spring: 1.4, late: 3.2, lateFrom: 0.42, head: 1.28, color: 0x7d4426 }, // 途中から急に速い
    stout:  { w: 1.70, h: 2.6, push: 0.42, surge: 1.10, brace: 1.50, spring: 2.0, color: 0x7d4426 },
    squat:  { w: 1.90, h: 2.2, push: 0.34, surge: 0.62, brace: 1.90, spring: 2.2, color: 0x642f1b }, // ほとんど傾かない
    square: { w: 1.70, h: 2.9, square: true, color: 0x33211c },                                       // まっすぐ立つだけ
  },
  // 左端の会長から、右端の新人まで。need=上司が満足する深さ（限界に対する割合）。届かないとその場で終わり。
  // 最初の数人は練習を兼ねて浅め、中ほどが深く、出世した後はまた浅くてよい
  staff: [
    { seal: '会長', type: 'square' },
    { seal: '社長', type: 'squat',  need: 0.40 },
    { seal: '専務', type: 'stout',  need: 0.50 },
    { seal: '部長', type: 'heavy',  need: 0.50 },
    { seal: '次長', type: 'thin',   need: 0.55 },
    { seal: '課長', type: 'wide',   need: 0.55 },
    { seal: '係長', type: 'normal', need: 0.60 },
    { seal: '主任', type: 'thin',   need: 0.58 },
    { seal: '社員', type: 'normal', need: 0.54 },
    { seal: '新人', type: 'thin',   need: 0.48 },
  ],
  // 上司の好み。人数は毎回同じで、誰がどれかは毎回変わる（最初の上司だけは必ず「ふつう」）
  prefs: { strict: 3, easy: 2 },
  score: {
    base: 100,            // 限界ちょうどの得点。深さの割合を掛ける
    great: 0.80,          // これ以上で「見事なおじぎ」
    maxMult: 5,           // 見事を続けたときの倍率の上限
    strictNeed: 0.72, strictBonus: 1.5, // 深いのが好きな上司
    easyPoints: 50, easyDeep: 0.6,      // 気にしない上司。深くしても同じ点
  },
  gap: 1.9,               // 隣の人とのすき間

  warn: { creak: 0.45, foot: 0.68, panic: 0.8 }, // 限界に対する割合。きしみ始め / 足が浮く / 慌てる

  topple: {
    gravity: 9,           // 倒れる速さ
    kick: 1.5,            // 隣を押す最低限の勢い
    transfer: 0.85,       // 隣へ伝わる勢い
    bounce: 0.22,         // 机に当たったときの跳ね返り
    slow: 0.24,           // 会長が倒れるときの時間の速さ
    settle: 0.45,         // 会長が倒れてから結果を出すまで
    rise: 0.75,           // 結果を出してから起き上がるまで
  },
  clearBonus: 500,        // 決裁までたどり着いたときの得点
  // よいおじぎの演出。見事が続くほど（最大 score.maxMult 倍まで）激しくなる
  fx: { shake: 7, shakeUp: 4, paper: 26, paperUp: 16, zoom: 0.10, zoomUp: 0.025, wait: 1.2 },
  // 称号の境目になる得点（下から順に6段階）
  ranks: { normal: [0, 900, 1400, 2000, 2600, 3200], over: [0, 2000, 5000, 9000, 15000, 25000] },
  // 残業：失敗するまで続く。1枚ごとに傾く勢いが faster ずつ増え、maxFast 倍で止まる
  overtime: { faster: 0.10, maxFast: 1.7, dark: 0.2 }, // dark=1枚ごとに夜が深まる割合
  resultLock: 1000,       // 結果が出てから、ボタンが効くようになるまで（ミリ秒）。連打の押し間違いを防ぐ
  // アプリだけ：失敗したとき、広告を見ると同じ人からやり直せる。max=1ゲームの上限 look=失敗を見届ける時間 seconds=自動で消えるまで
  redo: { max: 3, look: 2, seconds: 7 },
  siteUrl: 'techgymjp.github.io/hank', // アプリの決裁書に書くURL
  nextWait: 0.85,         // 次の人へ進むまで
  camera: { width: 5.2, height: 2.5, yaw: 0.42, fov: 36, follow: 6 },
  // 重い端末では、描画の細かさを自動で min まで下げる
  quality: { mobileMax: 1.5, desktopMax: 2, min: 0.85, slowFrame: 21 },
};
