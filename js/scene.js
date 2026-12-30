// 見た目だけを担当する。影は計算せず板1枚で描き、材質も軽いものだけを使う（スマホ向け）。
import * as T from '../vendor/three.slim.js?v=016755c494';
import { CONFIG as C } from './config.js?v=016755c494';
import { drawSeal, sealText, isTall } from './doc.js?v=016755c494';

const MARK_Z = 2.5;
const RED = 0xd63a26, PAPER = 0xfffaf0, FACE = { left: 0, right: 1, worry: 2, panic: 3, happy: 4, blink: 5, strict: 6, easy: 7, brow: 8 };
export const isMobile = matchMedia('(pointer:coarse)').matches;
const seg = isMobile ? 18 : 32;
let goalLine, hemi, sun, renderer, scene, camera, ratio, legR, sweat, faceGeo = {};
export const people = [];
const cam = { x: 0, w: C.camera.width, yaw: C.camera.yaw, y: C.camera.height, ty: 2.7, side: 0 }, goal = { ...cam };

function tint(g, hex) {
  const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = 1006;
  return t;
}
const cellUV = (g, col, row, cols, rows) => {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / cols, 1 - (row + 1 - uv.getY(i)) / rows);
  return g;
};
// 胴の正面に沿って曲がった板
const wrap = (r, h, ang) => new T.CylinderGeometry(r, r, h, 10, 1, true, -ang / 2, ang);

const flat = (w, h, r) => new T.PlaneGeometry(w, h).translate(0, 0, r * 1.02);

function drawFaces(g) {
  const W = 128, H = 96;
  for (const [name, i] of Object.entries(FACE)) {
    g.save(); g.translate((i % 3) * W, (i / 3 | 0) * H);
    g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = g.fillStyle = '#2b1a14';
    for (const x of [36, 92]) {
      if (name === 'happy' || name === 'blink') { // 黒い胴でも見えるよう白で縁取る
        g.beginPath();
        if (name === 'happy') g.arc(x, 62, 17, Math.PI * 1.1, Math.PI * 1.9); else { g.moveTo(x - 15, 54); g.lineTo(x + 15, 54); }
        g.lineWidth = 15; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#2b1a14'; g.stroke(); continue;
      }
      if (name === 'easy') { // 眠そうな半目
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 48, 23, 0, Math.PI); g.fill();
        g.fillStyle = '#2b1a14'; g.beginPath(); g.arc(x + 6, 48, 11, 0, Math.PI); g.fill();
        g.beginPath(); g.moveTo(x - 25, 46); g.lineTo(x + 25, 46);
        g.lineWidth = 14; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 8; g.strokeStyle = '#2b1a14'; g.stroke(); g.lineWidth = 7; continue;
      }
      const big = name === 'panic', right = ['right', 'strict', 'brow'].includes(name);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 52, big ? 27 : 22, 0, 7); g.fill();
      g.lineWidth = 3; g.stroke(); g.lineWidth = 7;
      g.fillStyle = '#2b1a14'; g.beginPath();
      g.arc(x + (right ? 9 : big ? -8 : -9), 52 + (name === 'worry' ? 5 : 0), big ? 6 : 11, 0, 7); g.fill();
      if (name === 'strict' || (name === 'brow' && x > 64)) { // つり上がった眉 / 片眉を上げる
        const s = x < 64 ? 1 : -1, up = name === 'brow' ? 1 : 0;
        const line = () => { g.beginPath(); g.moveTo(x - 21 * s, up ? 8 : 15); g.lineTo(x + 19 * s, up ? 16 : 29); g.stroke(); };
        g.lineWidth = 15; g.strokeStyle = '#fff'; line(); g.lineWidth = 9; g.strokeStyle = '#2b1a14'; line(); g.lineWidth = 7;
      }
      if (name === 'worry') { const s = x < 64 ? 1 : -1; g.beginPath(); g.moveTo(x - 15 * s, 24); g.lineTo(x + 13 * s, 14); g.stroke(); }
    }
    g.restore();
  }
}
// 胴の印。文字を縦に並べる言語は縦長、横に並べる言語は横長にする
const SEAL = { tall: [96, 160, 42, 74], wide: [184, 160, 88, 76] };
function drawSeals(g) {
  const [w, h, a, b] = SEAL[isTall() ? 'tall' : 'wide'];
  C.staff.forEach((p, i) => {
    g.save(); g.translate((i % 5 + .5) * w, ((i / 5 | 0) + .5) * h);
    g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, 7); g.fill();
    g.strokeStyle = g.fillStyle = '#d63a26'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, a - 4, b - 4, 0, 0, 7); g.stroke();
    sealText(g, i, a - 9, b - 9);
    g.restore();
  });
}
const drawMarks = g => C.staff.forEach((_, i) => { g.save(); g.translate((i % 5 + .5) * 128, ((i / 5 | 0) + .5) * 128); drawSeal(g, i, 60); g.restore(); });
let sealMat, markMat;
// カメラのいる側へ少し向ける。横長の印は端の文字が隠れやすいので、多めに向ける
const turnSeal = (m, t, kind) => { if (!t.square) m.rotation.y = kind === 'wide' ? .56 : .38; };
/** 言語に合わせて、胴の印と書類に押す印を描き直す */
export function drawWords() {
  if (!sealMat) return;
  const kind = isTall() ? 'tall' : 'wide', [w, h] = SEAL[kind];
  sealMat.map.dispose(); markMat.map.dispose();
  sealMat.map = canvasTex(w * 5, h * 2, drawSeals); markMat.map = canvasTex(640, 256, drawMarks);
  people.forEach(p => { p.seal.geometry = p.sealGeo[kind]; turnSeal(p.seal, p.t, kind); });
}

export function init(canvas) {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  ratio = Math.min(devicePixelRatio || 1, isMobile ? C.quality.mobileMax : C.quality.desktopMax);
  scene = new T.Scene(); scene.background = new T.Color(RED);
  camera = new T.PerspectiveCamera(C.camera.fov, 1, 1, 90);
  scene.add(hemi = new T.HemisphereLight(0xffffff, 0xd8a878, 2.1));
  sun = new T.DirectionalLight(0xffffff, 1.9); sun.position.set(5, 8, 7); scene.add(sun);

  const solid = new T.MeshLambertMaterial({ vertexColors: true });
  const faceMat = new T.MeshBasicMaterial({ map: canvasTex(384, 288, drawFaces), transparent: true, depthWrite: false });
  const kind = isTall() ? 'tall' : 'wide', [cw, ch] = SEAL[kind];
  sealMat = new T.MeshBasicMaterial({ map: canvasTex(cw * 5, ch * 2, drawSeals), transparent: true, depthWrite: false });
  const shadowMat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(70,30,10,.5)'); r.addColorStop(1, 'rgba(70,30,10,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }) });
  markMat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(640, 256, drawMarks) });
  const footGeo = new T.SphereGeometry(0.17, 10, 6, 0, 6.2832, 0, 1.5708); footGeo.scale(1, 1.1, 1.5); tint(footGeo, 0x2b1a14);
  const shadowGeo = new T.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);

  let x = 0, prev = 0;
  const bodyGeo = {};
  C.staff.forEach((s, i) => {
    const t = C.types[s.type], r = t.w / 2;
    if (i) x += prev + C.gap + r;
    prev = r;
    const key = s.type;
    if (!bodyGeo[key]) {
      const pts = [[0, .02], [r * .96, .02], [r, .28]].map(p => new T.Vector2(...p));
      const base = tint(new T.LatheGeometry(pts, seg), RED);
      const H = r * (t.head || 1);
      const top = t.head ? [[r, .28], [r, t.h * .52], [H, t.h * .64], [H, t.h - r * .5], [H * .86, t.h - r * .2], [H * .5, t.h - .03], [0, t.h]].map(p => new T.Vector2(...p)) : [[r, .28], [r, t.h * .55], [r * .97, t.h * .62], [r, t.h * .7], [r, t.h - r * .5], [r * .86, t.h - r * .2], [r * .5, t.h - .03], [0, t.h]].map(p => new T.Vector2(...p));
      const box = (w, h, y, col) => tint(new T.BoxGeometry(w, h, w).translate(0, y, 0), col);
      const parts = t.square
        ? [box(t.w, .28, .15, RED), box(t.w, t.h - .28, .28 + (t.h - .28) / 2, t.color), box(t.w * 1.02, .12, t.h * .58, 0xe8b445)]
        : [base, tint(new T.LatheGeometry(top, seg), t.color)];
      for (const k of [-1, 1]) { const h = new T.SphereGeometry(.15, 8, 6); h.scale(1, 1.4, 1); h.translate(k * (r + .06), t.h * .42, r * .35); parts.push(tint(h, t.color)); }
            bodyGeo[key] = T.mergeGeometries(parts.map(g => g.index ? g : g));
    }
    const ang = 2.0, fw = Math.min(1.15, 2 * r), fh = fw * .75;
    if (!faceGeo[s.type]) faceGeo[s.type] = Object.values(FACE).map(f => cellUV(t.square ? flat(fw, fh, r) : wrap(r * (t.head || 1) * 1.02, fh, Math.min(ang, fw / r)), f % 3, f / 3 | 0, 3, 3));
    const pivot = new T.Group(), inner = new T.Group();
    pivot.position.x = x - r; inner.position.x = r;
    inner.add(new T.Mesh(bodyGeo[key], solid));
    const face = new T.Mesh(faceGeo[s.type][0], faceMat); face.position.y = t.h * .79; face.renderOrder = 2;
    const plate = (w, h) => cellUV(t.square ? flat(w, h, r) : wrap(r * 1.02, h, w / r), i % 5, i / 5 | 0, 5, 2);
    const sw = Math.min(.72, r * 1.5), sx = Math.min(1.15, r * 1.5), sealGeo = { tall: plate(sw, sw * 1.6), wide: plate(sx, sx * 160 / 184) };
    const seal = new T.Mesh(sealGeo[kind], sealMat);
    seal.position.y = Math.max(t.h * .33, .9); seal.renderOrder = 2;
    if (!t.square) face.rotation.y = .38; // カメラのいる側へ少し向ける
    turnSeal(seal, t, kind);
    inner.add(face, seal); pivot.add(inner);
    const fl = new T.Mesh(footGeo, solid), fr = new T.Mesh(footGeo, solid);
    fl.position.set(x - r * .5, 0, r * .92); fr.position.set(x + r * .5, 0, r * .92);
    const shadow = new T.Mesh(shadowGeo, shadowMat); shadow.position.set(x, .012, 0); shadow.renderOrder = 1;
    // 書類に残る印
    const mark = new T.Mesh(cellUV(new T.PlaneGeometry(1.75, 1.75).rotateX(-Math.PI / 2), i % 5, i / 5 | 0, 5, 2), markMat);
    mark.position.set(x, .006, MARK_Z); mark.visible = false;
    scene.add(pivot, fl, fr, shadow, mark);
    people.push({ i, x, w: t.w, h: t.h, r, th: 0, om: 0, hop: 0, seal, sealGeo, t, type: s.type, mark, ink: 0, pivot, inner, face, fl, fr, shadow, expr: '' });
  });
  buildDesk(x);
  legR = new T.Mesh(tint(new T.CylinderGeometry(.06, .06, 1, 6), 0x2b1a14), solid); legR.visible = false; scene.add(legR);
  const drop = tint(new T.SphereGeometry(.08, 6, 5), 0xffffff); drop.scale(1, 1.5, 1);
  sweat = [0, 1, 2].map(() => { const m = new T.Mesh(drop, solid); m.visible = false; scene.add(m); return m; });
  // 目標の線。体の左の縁がこの線に届けば、上司が満足する
  goalLine = new T.Group();
  goalLine.add(new T.Mesh(tint(new T.BoxGeometry(.075, 1, .02).translate(0, .5, 0), 0xffffff), new T.MeshBasicMaterial({ vertexColors: true })),
    new T.Mesh(tint(new T.SphereGeometry(.15, 12, 8), 0xffffff), new T.MeshBasicMaterial({ vertexColors: true })));
  goalLine.visible = false; scene.add(goalLine);
  makePaper();
  resize(); addEventListener('resize', resize);
}

function buildDesk(maxX) {
  const parts = [], mid = maxX / 2;
  const slab = (x, z, w, d, y, col) => { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, y, z); parts.push(tint(g, col)); };
  slab(mid, 8.5, maxX + 80, 45, -.05, 0xc98f52);
  for (let k = 0; k < 7; k++) slab(mid, -13 + k * 5, maxX + 80, .09, -.04, 0xa86f38);
  slab(mid, -.3, maxX + 13, 10.4, -.02, PAPER);
  // 押印欄。枠は一人ずつ
  people.forEach(p => { for (const s of [-1, 1]) { slab(p.x + s * 1.25, 0, .06, 2.6, 0, RED); slab(p.x, s * 1.3, 2.56, .06, 0, RED); slab(p.x + s * 1.25, MARK_Z, .06, 2.4, 0, RED); } slab(p.x, MARK_Z + 1.2, 2.56, .06, 0, RED); });
  for (let k = 0; k < 3; k++) slab(mid - (k === 2 ? 6 : 0), -2.5 - k * .75, maxX + 7 - (k === 2 ? 12 : 0), .14, 0, 0xcfc4b2);
  // 机の奥に朱肉の缶と鉛筆
  const put = (g, col, x, y, z) => { g.translate(x, y, z); parts.push(tint(g, col)); };
  for (const x of [maxX - 5, mid - 3]) { put(new T.CylinderGeometry(3, 3, 1.3, 36), 0x2b1a14, x, .65, -9.6); put(new T.CylinderGeometry(2.6, 2.6, .1, 36), 0xef5a3c, x, 1.32, -9.6); }
  for (const x of [mid + 4, -4]) {
    const g = new T.CylinderGeometry(.45, .45, 9, 6); g.rotateZ(Math.PI / 2); put(g, 0xf0c277, x, .45, -8.4);
    const e = new T.CylinderGeometry(.46, .46, .8, 6); e.rotateZ(Math.PI / 2); put(e, 0x2b1a14, x + 4.6, .45, -8.4);
  }
  scene.add(new T.Mesh(T.mergeGeometries(parts), new T.MeshLambertMaterial({ vertexColors: true })));
}

export function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
export function setFace(p, e) { if (p.expr !== e) { p.expr = e; p.face.geometry = faceGeo[p.type][FACE[e]]; } }

/** カメラの行き先。snap=true なら瞬時に移る */
export function look(o, snap) { Object.assign(goal, { x: 0, w: C.camera.width, yaw: C.camera.yaw, y: C.camera.height, ty: 2.7, side: 0 }, o); if (snap) Object.assign(cam, goal); }

function pose(p, time) {
  p.pivot.rotation.z = p.th;
  p.pivot.position.y = p.hop;
  const lift = Math.sin(p.th);
  p.shadow.position.x = p.x - lift * p.h * .45; p.shadow.scale.set(p.w * 1.7 + lift * p.h, 1, p.w * 1.9);
  if (p.th > .9 || p.hop > 0) { // 倒れた・跳ねたときは足も胴についていく
    for (const [f, k] of [[p.fl, .5], [p.fr, 1.5]]) {
      const a = p.r * k, c = Math.cos(p.th), s = Math.sin(p.th);
      f.position.x = p.x - p.r + a * c; f.position.y = a * s + p.hop; f.rotation.z = p.th;
    }
  } else { p.fl.position.x = p.x - p.r * .5; p.fr.position.x = p.x + p.r * .5; p.fl.position.y = p.fr.position.y = 0; p.fl.rotation.z = p.fr.rotation.z = 0; }
}
/** おじぎ中の人だけの演出。q=限界に対する割合。計算には影響しない */
function strain(p, q, time) {
  const s = Math.sin(p.th), c = Math.cos(p.th), hipX = p.x - p.r + p.r * 1.5 * c, hipY = p.r * 1.5 * s;
  const W = C.warn, up = q > W.foot ? Math.min(1, (q - W.foot) / .14) : 0;
  const kick = up * (.34 + .1 * Math.sin(time * 34));
  p.fr.position.x = p.x + p.r * .5 + up * .3; p.fr.position.y = up * hipY * .75 + kick; p.fr.rotation.z = up * .7;
  legR.visible = q > .12 && p.th < .9;
  if (legR.visible) {
    const dx = hipX - p.fr.position.x, dy = hipY + .05 - p.fr.position.y, L = Math.hypot(dx, dy);
    legR.position.set((hipX + p.fr.position.x) / 2, (hipY + .05 + p.fr.position.y) / 2, p.r * .8); legR.scale.y = Math.max(L, .01); legR.rotation.z = Math.atan2(-dx, dy);
  }
  if (q > W.panic) p.pivot.rotation.z += Math.sin(time * 70) * .006;
  sweat.forEach((m, k) => {
    m.visible = q > W.foot && p.th < .9;
    if (!m.visible) return;
    const t = (time * 1.9 + k / 3) % 1, hx = p.x - p.r + p.w * c - p.h * s, hy = p.w * s + p.h * c;
    m.position.set(hx + .15 + t * (.5 + k * .25), hy + .15 + t * 1.1 - t * t * 1.6, p.r * .5 - k * .25);
  });
}
/** 残業の夜。k=0が昼、1が真夜中 */
export function night(k) {
  scene.background.set(RED).lerp(new T.Color(0x3d1220), k);
  hemi.intensity = 2.1 - .75 * k; sun.intensity = 1.9 - .5 * k;
}
/** p の足元から th の角度に目標の線を引く。null で消す */
export function goalAt(p, th) {
  goalLine.visible = !!p; if (!p) return;
  goalLine.position.set(p.x - p.r, 0, 0); goalLine.rotation.z = th;
  const L = p.h + .2; goalLine.children[0].scale.y = L; goalLine.children[1].position.y = L; goalPassed(false);
}
export function goalPassed(on) { for (const m of goalLine.children) m.material.color.set(on ? 0xffd23c : 0xffffff); }
// ---- 紙吹雪と揺れ ---- 1つの形にまとめて描くので、枚数が増えても軽い
const MAX_PAPER = isMobile ? 100 : 160, bits = [];
let paper, shakeV = 0, zoomV = 0, turn = 0;
function makePaper() {
  const g = new T.PlaneGeometry(1, 1), pos = new Float32Array(MAX_PAPER * 12), col = new Float32Array(MAX_PAPER * 12), idx = new Uint16Array(MAX_PAPER * 6);
  const set = [0xffd23c, 0xfffaf0, 0xff7a52, 0xffffff, 0xe8b445].map(h => new T.Color(h));
  for (let i = 0; i < MAX_PAPER; i++) {
    for (let k = 0; k < 4; k++) { const c = set[i % 5]; col.set([c.r, c.g, c.b], (i * 4 + k) * 3); }
    idx.set([0, 1, 2, 2, 1, 3].map(n => n + i * 4), i * 6);
    bits.push({ t: 9 });
  }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(idx, 1));
  paper = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: 2 })); paper.frustumCulled = false; paper.visible = false; scene.add(paper);
}
/** p のまわりから紙吹雪を n 枚吹き上げる */
export function burst(p, n) {
  for (let i = 0; i < Math.min(n, MAX_PAPER); i++) {
    const b = bits[turn = (turn + 1) % MAX_PAPER], a = Math.random() * 6.283, v = 1.2 + Math.random() * 3.2;
    Object.assign(b, { t: 0, x: p.x + Math.cos(a) * p.r, y: .3 + Math.random() * p.h * .8, z: Math.sin(a) * p.r + .4, vx: Math.cos(a) * v, vy: 5 + Math.random() * 5, vz: Math.sin(a) * v * .6, r: Math.random() * 6, w: 4 + Math.random() * 8, s: .1 + Math.random() * .1 });
  }
}
export function punch(shake, zoom) { shakeV = shake; zoomV = zoom; }
export function clearPaper() { bits.forEach(b => { b.t = 9; }); shakeV = zoomV = 0; }
function movePaper(dt) {
  const a = paper.geometry.attributes.position, d = a.array; let live = false;
  bits.forEach((b, i) => {
    const o = i * 12;
    if (b.t > 2.2) { d.fill(0, o, o + 12); return; }
    live = true; b.t += dt; b.vy -= 9 * dt; const drag = Math.exp(-1.6 * dt); b.vx *= drag; b.vz *= drag; if (b.vy < -2.4) b.vy = -2.4;
    b.x += b.vx * dt; b.y = Math.max(.03, b.y + b.vy * dt); b.z += b.vz * dt; if (b.y > .04) b.r += b.w * dt;
    const s = b.s * Math.min(1, (2.2 - b.t) * 3), cx = Math.cos(b.r) * s, sy = Math.sin(b.r) * s, q = Math.cos(b.r * .6) * s;
    d.set([b.x - cx, b.y - sy, b.z - q, b.x + cx, b.y - sy, b.z + q, b.x - cx, b.y + sy + s * .5, b.z - q, b.x + cx, b.y + sy + s * .5, b.z + q], o);
  });
  if (live || paper.visible) a.needsUpdate = true;
  paper.visible = live;
}
/** 傾いた角度のまま印を残す */
export function stamp(p, th) { p.mark.visible = true; p.mark.rotation.y = th; p.ink = 1; }
export function clearStamps() { people.forEach(p => { p.mark.visible = false; p.ink = 0; }); }
export function calm() { legR.visible = false; sweat.forEach(m => m.visible = false); }

function aim(o) {
  const half = Math.tan(C.camera.fov * Math.PI / 360);
  const d = Math.max(o.w / 2 / (half * camera.aspect * (1 - o.side)), o.w * .62 / half);
  camera.position.set(o.x + Math.sin(o.yaw) * d, o.y, Math.cos(o.yaw) * d);
  camera.lookAt(o.x, o.ty, 0);
  // side=左側の文字に使う幅の割合。そのぶん絵を右へ寄せる
  const W = innerWidth, H = innerHeight;
  camera.setViewOffset(W, H, -o.side * W / 2, 0, W, H);
  camera.updateMatrixWorld();
}
/**
 * 頭から足元の印までが必ず画面に入る位置を求める。どの画面サイズでも切れないようにするため。
 * x=立っている人の位置 top=頭より上に空ける高さ（文字の分、ピクセル）
 */
export function fit(o, x, top) {
  const v = { ...goal, w: C.camera.width, yaw: C.camera.yaw, y: C.camera.height, ty: 2.7, side: 0, ...o };
  const low = innerHeight - 10, headY = () => toScreen(x, 3.75, 0)[1], markY = () => toScreen(x, 0, MARK_Z + .95)[1];
  for (; v.w < 16; v.w += .2) {
    v.ty = 2.7; aim(v);
    for (let n = 0; n < 200 && markY() > low; n++) { v.ty -= .05; aim(v); }     // 下が切れるなら絵を上げる
    if (headY() >= top) break;
    for (let n = 0; n < 200 && headY() < top; n++) { v.ty += .05; aim(v); }     // 文字に重なるなら絵を下げる
    if (markY() <= low) break;
  }
  return v;
}
export function render(dt, time, actor, q) {
  const k = 1 - Math.exp(-C.camera.follow * dt);
  for (const n in cam) cam[n] += (goal[n] - cam[n]) * k;
  for (const p of people) { pose(p, time); if (p.ink > 0) { p.ink = Math.max(0, p.ink - dt * 6); p.mark.scale.setScalar(1 + p.ink * .5); } }
  if (actor) strain(actor, q, time);
  movePaper(dt);
  shakeV *= Math.exp(-6 * dt); zoomV *= Math.exp(-4.5 * dt);
  aim(zoomV > .002 ? { ...cam, w: cam.w * (1 - zoomV) } : cam);
  if (shakeV > .3) camera.setViewOffset(innerWidth, innerHeight, -cam.side * innerWidth / 2 + Math.sin(time * 71) * shakeV, Math.cos(time * 57) * shakeV, innerWidth, innerHeight);
  renderer.render(scene, camera);
}
/** すべての表情と材質を一度描き、遊んでいる途中の引っかかりをなくす */
export function warmUp() { for (const e of Object.keys(FACE)) { people.forEach(p => setFace(p, e)); legR.visible = true; sweat.forEach(m => m.visible = true); render(0, 0); } calm(); }

// 重いときは描画の細かさを一段ずつ下げる
let acc = 0, cnt = 0;
export function watchSpeed(ms) {
  if (ms > 200) return;
  acc += ms;
  if (++cnt < 45) return;
  if (acc / cnt > C.quality.slowFrame && ratio > C.quality.min) { ratio = Math.max(C.quality.min, ratio * .8); resize(); }
  acc = cnt = 0;
}
/** 空間の点が画面のどこに写るか（ピクセル）。画面に収まっているかの確認用 */
export function toScreen(x, y, z) {
  const v = new T.Vector3(x, y, z).project(camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
}
