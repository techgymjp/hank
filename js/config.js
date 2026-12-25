// 調整する数値は、すべてこのファイルにまとめる。角度の速さはラジアン/秒、時間は秒。
export const CONFIG = {
  step: 1 / 240,          // 計算の刻み。同じ押し方なら必ず同じ結果になる
  limitScale: 1.25,       // 倒れる限界 = atan(太さ/高さ) × この倍率

  // ハンコ3種類。w=太さ h=高さ
  // push=押し始めの強さ surge=長く押すほど増える勢い brace=踏ん張る強さ spring=まっすぐに近いほど強く戻る力
  types: {
    thin:   { w: 0.95, h: 3.7, push: 0.50, surge: 1.00, brace: 1.10, spring: 1.6, color: 0xf0c277 },
    normal: { w: 1.25, h: 3.1, push: 0.50, surge: 1.05, brace: 1.30, spring: 1.8, color: 0xc27a3e },
    stout:  { w: 1.70, h: 2.6, push: 0.42, surge: 1.10, brace: 1.50, spring: 2.0, color: 0x7d4426 },
  },
  // 左端の会長から、右端の新人まで
  staff: [
    { seal: '会長', type: 'stout', color: 0x33211c },
    { seal: '社長', type: 'stout' },
    { seal: '専務', type: 'normal' },
    { seal: '部長', type: 'stout' },
    { seal: '次長', type: 'thin' },
    { seal: '課長', type: 'stout' },
    { seal: '係長', type: 'normal' },
    { seal: '主任', type: 'thin' },
    { seal: '社員', type: 'normal' },
    { seal: '新人', type: 'thin' },
  ],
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
  nextWait: 0.6,          // 次の人へ進むまで
  camera: { width: 5.2, height: 2.5, yaw: 0.42, fov: 36, follow: 6 },
  // 重い端末では、描画の細かさを自動で min まで下げる
  quality: { mobileMax: 1.5, desktopMax: 2, min: 0.85, slowFrame: 21 },
};
