'use strict';
/* ============================================================
   調整パラメータ — 試遊で触るのはこの CONFIG だけです
   長さ=ユニット(画面の「m」と同じ)、時間=秒、割合=0〜1。変更後はページを再読み込み。
   変えたら node tests/aim_check.js で「正しく落とせば必ず入る」ことを確かめてください。
   ============================================================ */
const CONFIG = {
  shareUrl: 'https://micchan-works.github.io/shiro-santa/',   // X投稿文に入れるゲームのURL。空文字 '' のあいだは、URLの行ごと入らない
  speed:   { start: 5.5, step: 0.25, every: 12, max: 9.5 },   // 開始速度 / 上がり幅 / 何秒ごと / 上限
  drop:    { height: 8.45, gravity: 17, cooldown: 0.6,        // プレゼントを放す高さ / 重力 / 次を落とせるまでの秒数
             firstWait: 0.8, size: 0.62 },                    // 開始直後に落とせない秒数(スタートの連打よけ) / プレゼントの一辺
  life:    { hearts: 3, overWait: 2.1, againWait: 0.4 },      // ハートの数 / 終わってから結果が出るまでの秒数 / 結果が出てすぐの誤タップを無視する秒数
  chimney: { wide: 2.4, normal: 1.95, slim: 1.4, grace: 0.12 }, // 煙突の太さ3種 / ふちから外へ何ユニットまでなら入るか
  houses: {                                                   // 家3種: 幅 / 壁の高さ / 屋根のてっぺん / 煙突の口の高さ(下限〜上限) / 煙突を中心からずらせる量
    low:   { width: 5.4, eave: 1.6, ridge: 3.0, top: [3.6, 4.0], shift: 1.3 },
    mid:   { width: 5.0, eave: 2.3, ridge: 4.1, top: [4.4, 4.8], shift: 1.1 },
    tall:  { width: 4.6, eave: 3.5, ridge: 4.7, top: [5.2, 5.6], shift: 0.9 },
  },
  spawn:   { first: 20, gapStart: 2.2, gapEnd: 1.3, rampTime: 180, jitter: 0.18, // 最初の家までの距離 / 落とす間隔(秒)の最初と最後 / 詰まりきるまでの秒数 / 間隔のばらつき
             easy: 3, wideStart: 0.5, wideEnd: 0.15,          // 最初の何軒を太い煙突にするか / 太い煙突の割合の最初と最後
             pairFrom: 25, pairRate: 0.2,                     // 2軒が近くに並ぶのは何秒からか / その割合
             slimFrom: 60, slimStart: 0.15, slimEnd: 0.4,     // 細い煙突が混ざり始める秒数 / その割合の最初と最後
             goldEvery: [6, 10], alley: 0.9 },                // 金色の煙突は何軒ごとか(下限〜上限) / 家と家のすき間の最小
  score:   { hit: 100, gold: 500, maxMul: 10 },               // 命中 / 金色の煙突 / コンボ倍率の上限(2連続で×2、3連続で×3…)
  rank:    { S: 100000, A: 40000, B: 10000 },                  // これ未満はC
  guide:   { hits: 3 },                                       // 落ちる道すじの点線を、命中何回まで出すか(0で出さない)
  face:    { smugCombo: 2, drop: 1.0, hit: 0.9, miss: 1.0 },  // どや顔になるコンボ数 / 集中・にっこり(わくわく)・がーん を見せる秒数
  camera:  { yaw: 25, pitch: 6, fov: 26,                      // 真横から前方へ回り込む角度(20〜30) / 見下ろす角度 / 画角
             minHeight: 11.9, minWidth: 13, lookahead: 1.5,   // 画面に入れる最小の高さと幅 / ソリの先を最低何秒ぶん見せるか(足りない分だけカメラが引く)
             portraitX: -0.62, tail: 2.55, topShare: 0.42,    // 縦画面でのソリの横位置(-1=左端) / 表情ウィンドウから離すソリの長さ / 余った高さを上に回す割合
             titleHeight: 9.8, shake: 0.3 },                  // タイトル(横画面)に入れる高さ。小さいほどシロが大きい / 外したときの揺れの大きさ
  scenery: { parallax: [0.035, 0.11, 0.3], glow: 1 },         // 遠景3層(山並み / 家並みのシルエット / 手前の家々)が流れる速さ。1で地面と同じ / 灯りのにじみの強さ
  sound:   { bgm: 0.32, tempo: 184, bgmFadeIn: 1.2 },         // BGMの音量 / テンポ / 開始に間に合わなかったBGMが入ってくる秒数
  model:   { file: 'shiro_lite.min', scale: 2.6, hat: 0.78,    // 読み込むモデル / ソリに乗るシロの大きさ / サンタ帽子の大きさ
             bustMinY: 0.5, bustMinZ: -0.08 },                // 表情ウィンドウの個体で描く範囲(これより下と、これより後ろは描かない)
  render:  { maxPixelRatio: 2, maxPixelRatioMobile: 1.5, faceFps: 30, snow: 700, // 描画解像度の上限(PC / スマホ) / 表情ウィンドウの描画頻度 / 雪の粒の数
             lightBelow: 42 },                                // 平均がこのfps以下になったら、自動で1段ずつ軽くする
};

/* ============================================================
   ゲームロジック(描画に依存しない。tests/ からも同じものを使う)
   x=前方、y=高さ。s.x は「いま落としたらプレゼントが離れる位置」
   ============================================================ */
const DT = 1 / 120, SLACK = 0.05;             // 固定時間刻み / 押す時刻がこれだけ(±秒)ずれても入ることを保証する
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const speedAt = t => Math.min(CONFIG.speed.max, CONFIG.speed.start + CONFIG.speed.step * Math.floor(t / CONFIG.speed.every));
const fallTime = top => Math.sqrt(2 * (CONFIG.drop.height - top) / CONFIG.drop.gravity);  // 煙突の口の高さまで落ちる秒数
const dropX = (h, v) => h.x - v * fallTime(h.top);                                        // 速度 v のとき、ここで放せば煙突の真ん中に入る

// 家。x=煙突の中心、w=煙突の太さ、top=煙突の口の高さ、cx=家の中心。gable=三角の壁が手前を向く家
function makeHouse(kind, size, top, shift, x) {
  const k = CONFIG.houses[kind];
  return { kind, size, x, w: CONFIG.chimney[size], top, cx: x - shift, bw: k.width, eave: k.eave, ridge: k.ridge, gable: kind === 'mid', gold: false, got: 0 };
}
// 落ちてくる面(煙突のある面)での屋根の高さ。家の外は地面
function roofY(h, x) {
  const u = Math.abs(x - h.cx) / (h.bw / 2); if (u >= 1) return 0;
  return h.gable ? mix(h.ridge, h.eave, u) : h.ridge;
}
/* プレゼントを1ステップ進める。重力だけがかかり、前へ進む速さは放した瞬間のソリの速さのまま。
   戻り値: null=落下中、{ in:家 }=煙突に入った、{ out:理由 }=外れた */
function fallStep(g, houses) {
  const y0 = g.y, x0 = g.x, G = CONFIG.drop.gravity, hw = CONFIG.drop.size / 2;
  g.t += DT; g.x += g.vx * DT; g.y += g.vy * DT - G * DT * DT / 2; g.vy -= G * DT;
  for (const h of houses) {
    if (Math.abs(h.x - g.x) > 9) continue;
    if (y0 > h.top && g.y <= h.top) {           // 口の高さを通過した瞬間の、煙突の中心からのずれ
      const dx = mix(x0, g.x, (y0 - h.top) / (y0 - g.y)) - h.x;
      if (Math.abs(dx) <= h.w / 2 + CONFIG.chimney.grace) return { in: h, dx };
    }
    if (g.y < h.top && Math.abs(g.x - h.x) < h.w / 2 + hw && g.y > h.eave * 0.5) return { out: 'rim', h };
    const ry = roofY(h, g.x); if (ry && g.y <= ry) return { out: 'roof', h };
  }
  return g.y <= 0 ? { out: 'ground' } : null;
}

function createSim(rand = Math.random, demo = false) {
  const S = CONFIG.spawn, s = { t: 0, x: 0, v: speedAt(0), wait: CONFIG.drop.firstWait, hearts: CONFIG.life.hearts, dead: false, deadT: 0, demo,
    score: 0, dist: 0, drops: 0, hits: 0, golds: 0, combo: 0, maxCombo: 0, houses: [], gifts: [], last: null, made: 0, ev: [] };
  const emit = (type, d) => s.ev.push({ type, ...d }), pick = ([a, b]) => mix(a, b, rand());
  s.nextGold = Math.round(pick(S.goldEvery));
  function spawn() {
    const p = s.last, from = p ? p.x : s.x + S.first, at = s.t + Math.max(0, from - s.x) / s.v, v = speedAt(at), k = clamp(at / S.rampTime), n = s.made++;
    const kinds = Object.keys(CONFIG.houses).filter(q => !p || q !== p.kind || rand() < 0.35), kind = kinds[Math.floor(rand() * kinds.length)], K = CONFIG.houses[kind];
    const slim = at >= S.slimFrom ? mix(S.slimStart, S.slimEnd, clamp((at - S.slimFrom) / (S.rampTime - S.slimFrom))) : 0, r = rand();
    const size = n < S.easy ? 'wide' : r < slim ? 'slim' : r < slim + (1 - slim) * mix(S.wideStart, S.wideEnd, k) ? 'wide' : 'normal';
    const h = makeHouse(kind, size, pick(K.top), (rand() < 0.5 ? -1 : 1) * K.shift * mix(0.35, 1, rand()), from);
    if (n >= s.nextGold) { h.gold = true; s.nextGold = n + Math.round(pick(S.goldEvery)); }
    if (p) {
      const pair = at >= S.pairFrom && !p.pair && rand() < S.pairRate, dt = fallTime(h.top) - fallTime(p.top); h.pair = pair;
      const gap = pair ? 0 : mix(S.gapStart, S.gapEnd, k) * (1 + (rand() * 2 - 1) * S.jitter);
      // 間隔は「落とす時刻」どうしの差で決める。家が重ならず、両方に落とせる(クールダウン+入力のずれ)ところまでは必ず空ける
      const x = Math.max(p.x + v * (gap + dt), p.cx + p.bw / 2 + S.alley + h.bw / 2 + (h.x - h.cx), p.x + (v + CONFIG.speed.step) * (CONFIG.drop.cooldown + 2 * SLACK + dt));
      h.cx += x - h.x; h.x = x;
    }
    h.id = n; h.look = Math.floor(rand() * 1e6); s.houses.push(h); s.last = h;
  }
  // 落とす。クールダウン中は何も起きない
  s.drop = () => {
    if (s.dead || s.wait > 0) return false;
    const g = { id: s.drops++, x: s.x, y: CONFIG.drop.height, vx: s.v, vy: 0, t: 0 };
    s.gifts.push(g); s.wait = CONFIG.drop.cooldown; emit('drop', { g }); return true;
  };
  s.step = () => {
    if (s.dead) { s.deadT += DT; s.v += (CONFIG.speed.start * 0.45 - s.v) * DT * 1.6; } else { s.t += DT; s.v = demo ? CONFIG.speed.start : speedAt(s.t); }
    s.x += s.v * DT; s.wait = Math.max(0, s.wait - DT);
    while (!s.last || s.last.x < s.x + 60) spawn();
    while (s.houses[0].x < s.x - 45) s.houses.shift();
    if (demo && pilot(s)) s.drop();
    for (const g of [...s.gifts]) {
      const r = fallStep(g, s.houses); if (!r) continue;
      s.gifts.splice(s.gifts.indexOf(g), 1);
      if (r.in) {
        const h = r.in; h.got++; if (s.dead) { emit('late', { g, h, dx: r.dx }); continue; }
        s.hits++; s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo); if (h.gold) s.golds++;
        const mul = Math.min(s.combo, CONFIG.score.maxMul), pt = (h.gold ? CONFIG.score.gold : CONFIG.score.hit) * mul; s.score += pt;
        emit('hit', { g, h, dx: r.dx, pt, mul, combo: s.combo });
      } else if (s.dead || demo) emit('lost', { g, why: r.out });
      else {
        s.hearts--; s.combo = 0; emit('miss', { g, why: r.out });
        if (s.hearts <= 0) { s.dead = true; emit('over'); }
      }
    }
    if (!s.dead) s.dist = Math.floor(s.x);
  };
  return s;
}
// 模範操作(タイトルの見本と検証用): 次の家の「真ん中に入る位置」に来た瞬間だけ true
function pilot(s) {
  for (const h of s.houses) { if (h.aimed) continue; const d = s.x - dropX(h, s.v); if (d < 0) return false; h.aimed = true; if (d < s.v * SLACK) return true; }
  return false;
}
const rankOf = n => n >= CONFIG.rank.S ? 'S' : n >= CONFIG.rank.A ? 'A' : n >= CONFIG.rank.B ? 'B' : 'C';

// Xの投稿文。shareUrl が空なら、URLの行は入れない
const TITLE = 'シロサンタのプレゼント大作戦';
const shareText = (s, url = CONFIG.shareUrl) => `『${TITLE}』で ${s.score.toLocaleString('ja-JP')} 点！（ランク${rankOf(s.score)}）\n距離 ${s.dist.toLocaleString('ja-JP')} m／命中 ${s.hits} 回／最大コンボ ${s.maxCombo}\n#${TITLE}${url ? '\n' + url : ''}`;

/* 画角の計算。ソリ(落とす位置)の右側に、いつも lookahead 秒ぶん先まで見えるようにカメラを引く。
   W,H=画面、edge=表情ウィンドウの右端(px)。戻り値: vh=画面の高さが何ユニットか、sx=ソリの横位置(-1〜1)、ahead=ソリの先に見える距離 */
function framing(W, H, edge, v) {
  const c = CONFIG.camera, Y = c.yaw * Math.PI / 180, tv = Math.tan(c.fov * Math.PI / 360), a = W / H, wide = W > H;
  const reach = n => { const u = n * tv * a; return u / (Math.cos(Y) + u * Math.sin(Y)) / (2 * tv); };   // 画面中央から横位置 n までの距離(画面の高さを1として)
  const least = Math.max(c.minHeight, wide ? 0 : c.minWidth / a); let vh = least, sx = c.portraitX;
  for (let i = 0; i < 12; i++) { if (wide) sx = Math.min(0, 2 * (edge + 12 + c.tail * H / vh) / W - 1); vh = Math.max(least, v * c.lookahead / (reach(1) - reach(sx))); }
  return { vh, sx, reach, ahead: (reach(1) - reach(sx)) * vh };
}

/* 状況 → 表情名(GLB内 extras.expressions の番号)。docs/表情の対応表.md と対応 */
const FACE = { run: '01', drop: '22', hit: '02', combo: '23', streak: '03', miss: '27', pinch: '26', over: '10', rankS: '02', rankA: '01', rankB: '01', rankC: '04' };

if (typeof document === 'undefined') module.exports = { CONFIG, DT, SLACK, FACE, createSim, makeHouse, fallStep, fallTime, dropX, roofY, speedAt, pilot, rankOf, shareText, framing };
else (() => {
/* ============================================================
   表示
   ============================================================ */
const T = THREE, $ = q => document.querySelector(q), PI = Math.PI;
const mobile = matchMedia('(pointer:coarse)').matches, PRESS = mobile ? 'タップ' : 'クリック';   // 指で遊ぶ端末か、マウスの端末か
const store = { get(k) { try { return localStorage.getItem('shiro-santa-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('shiro-santa-' + k, v); } catch {} } };
const r = (() => { try { return new T.WebGLRenderer({ canvas: $('#cv'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#start').textContent = 'この端末では3Dを表示できませんでした'; throw e; } })();
r.autoClear = false;
let pr = Math.min(devicePixelRatio, mobile ? CONFIG.render.maxPixelRatioMobile : CONFIG.render.maxPixelRatio), faceFps = CONFIG.render.faceFps;
const CAM = CONFIG.camera, YAW = CAM.yaw * PI / 180, PITCH = CAM.pitch * PI / 180, TV = Math.tan(CAM.fov * PI / 360);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(CAM.fov, 1, 1, 400); cam.rotation.set(-PITCH, YAW, 0, 'YXZ');  // 前方斜めから。向きは固定で、位置だけ動く
const bg = new T.Scene(), bgCam = new T.OrthographicCamera(-1, 1, 1, -1, -60, 60);                                          // 遠景は平らな絵なので、別の場面に描いて奥に敷く
const smooth = u => (u = clamp(u), u * u * (3 - 2 * u)), rng = a => () => (a = (a * 16807 + 11) % 2147483647) / 2147483647;
scene.add(new T.HemisphereLight(0xbccaff, 0x5a5494, 2.1), cam);
{ const key = new T.DirectionalLight(0xfff2e2, 1.75); key.position.set(-5, 8, 9); const moon = new T.DirectionalLight(0xb9ccff, 1.3); moon.position.set(9, 6, -5); scene.add(key, moon); }

/* --- 基本図形(箱・円柱・円錐・球…)を集めて1つの形にする。家もソリも木もこれで組み、描画命令を減らす --- */
const M4 = new T.Matrix4(), N3 = new T.Matrix3(), Q0 = new T.Quaternion(), Q1 = new T.Quaternion(), V1 = new T.Vector3(), V2 = new T.Vector3(), C1 = new T.Color(), AZ = new T.Vector3(0, 0, 1);
const V = (x, y, z) => new T.Vector3(x, y, z), at = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
const BOX = new T.BoxGeometry(1, 1, 1), CYL = new T.CylinderGeometry(1, 1, 1, 14), CONE = new T.ConeGeometry(1, 1, 14), BALL = new T.SphereGeometry(1, 14, 10), BLOB = new T.SphereGeometry(1, 10, 6), PEBBLE = new T.SphereGeometry(1, 7, 4), QUAD = new T.PlaneGeometry(1, 1);
const HALO = QUAD.clone().applyMatrix4(new T.Matrix4().makeRotationFromEuler(cam.rotation));                                // いつもカメラに正対する四角(灯りのにじみ用)
const PRISM = (() => {                          // 三角柱。x が長さ、y=0 が底、y=1 が頂点、z が底の幅
  const p = [], tri = (...q) => { for (const v of q) p.push(...v); }, a = [-0.5, 0, 0.5], b = [-0.5, 0, -0.5], c = [-0.5, 1, 0], A = [0.5, 0, 0.5], B = [0.5, 0, -0.5], D = [0.5, 1, 0];
  tri(b, a, c); tri(A, B, D); tri(a, A, D); tri(a, D, c); tri(B, b, c); tri(B, c, D);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
})();
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  put(geo, color, m = at(), shade) {            // shade(位置, 法線) は明るさの倍率
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, base = this.p.length / 3; N3.getNormalMatrix(m); C1.set(color);
    for (let i = 0; i < P.count; i++) {
      V1.fromBufferAttribute(P, i).applyMatrix4(m); V2.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); const k = shade ? shade(V1, V2) : 1;
      this.p.push(V1.x, V1.y, V1.z); this.n.push(V2.x, V2.y, V2.z); this.c.push(C1.r * k, C1.g * k, C1.b * k); this.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    const I = geo.index, n = I ? I.count : P.count; for (let i = 0; i < n; i++) this.i.push(base + (I ? I.getX(i) : i));
    return this;
  }
  box(c, x, y, z, w, h, d, shade) { return this.put(BOX, c, at(x, y, z, w, h, d), shade); }
  ball(c, x, y, z, a, b = a, d = a, shade) { return this.put(BALL, c, at(x, y, z, a, b, d), shade); }
  cyl(c, x, y, z, R, h, shade) { return this.put(CYL, c, at(x, y, z, R, h, R), shade); }
  cone(c, x, y, z, R, h, shade) { return this.put(CONE, c, at(x, y, z, R, h, R), shade); }
  join(k, m, tint = [1, 1, 1]) {                 // 別のKitを、場所と色あいを変えて写す
    const base = this.p.length / 3, v = new T.Vector3(), N = new T.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < k.p.length; i += 3) { v.fromArray(k.p, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromArray(k.n, i).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(k.c[i] * tint[0], k.c[i + 1] * tint[1], k.c[i + 2] * tint[2]); }
    this.u.push(...k.u); for (const i of k.i) this.i.push(base + i); return this;
  }
  geo() {
    const g = new T.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); F('position', this.p, 3); F('normal', this.n, 3); F('color', this.c, 3); F('uv', this.u, 2);
    g.setIndex(this.p.length / 3 < 65536 ? new T.Uint16BufferAttribute(this.i, 1) : new T.Uint32BufferAttribute(this.i, 1)); return g;
  }
}
const lit = new T.MeshLambertMaterial({ vertexColors: true }), flat = new T.MeshBasicMaterial({ vertexColors: true }), gild = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a4a00 });
const round = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#fff8'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const haloMat = new T.MeshBasicMaterial({ map: round, opacity: CONFIG.scenery.glow, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
const shadeMat = new T.MeshBasicMaterial({ map: round, color: 0x2f3f96, transparent: true, opacity: 0.6, depthWrite: false }), SHADE = at(0, 0, 0, 1, 1, 1, -PI / 2);   // 雪に落ちる、ぼんやりした影
const mesh = (g, m, order = 0) => { const o = new T.Mesh(g, m); o.renderOrder = order; return o; };
const SNOW = '#eef3ff';
function starShape(R, q = 0.5) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, l = i % 2 ? R * q : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l); } s.closePath(); return s; }
const STAR = new T.ExtrudeGeometry(starShape(1, 0.52), { depth: 0.22, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }); STAR.center();
// 屋根に積もった雪。w=幅、len=長さ。下の縁を、とろりと垂れた形にする(原点=上端の中央、-y=下り、+z=外向き)
function snowSheet(w, len, seed) {
  const R = rng(seed), s = new T.Shape(), n = Math.max(3, Math.round(w / 0.8)), q = w / n; s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -len * 0.9);
  for (let i = 0; i < n; i++) { const x = w / 2 - i * q, d = len + 0.12 + R() * 0.34; s.bezierCurveTo(x, -d, x - q, -d, x - q, i === n - 1 ? -len * 0.9 : -len * (0.86 + R() * 0.08)); }
  s.closePath(); return new T.ExtrudeGeometry(s, { depth: 0.12, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 });
}

/* --- 夜空と月と星(画面に固定) --- */
const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { asp: { value: 1 }, hor: { value: 0.3 }, moon: { value: new T.Vector3(0.7, 0.76, 0.07) } },
  vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader: `varying vec2 p;uniform float asp,hor;uniform vec3 moon;
   float spot(vec2 q,vec2 c,float r){return 1.-smoothstep(r*.8,r,length(q-c));}
   void main(){float y=clamp((p.y-hor)/(1.-hor),0.,1.);
   vec3 c=mix(vec3(.60,.62,.88),vec3(.30,.37,.72),smoothstep(0.,.32,y));c=mix(c,vec3(.13,.17,.47),smoothstep(.22,.66,y));c=mix(c,vec3(.055,.075,.28),smoothstep(.55,1.,y));
   vec2 q=(p-moon.xy)*vec2(asp,1.)/moon.z;float d=length(q);
   c+=vec3(.40,.44,.62)*exp(-d*.42)*.62;
   float k=spot(q,vec2(-.34,.30),.30)+spot(q,vec2(.30,-.10),.22)+spot(q,vec2(-.12,-.46),.17)+spot(q,vec2(.36,.46),.13);
   c=mix(c,vec3(1.,.965,.83)-vec3(.05,.06,.08)*k-vec3(.05,.05,.04)*d*d,1.-smoothstep(.97,1.03,d));
   c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;
   gl_FragColor=vec4(c,1.);}` }));
sky.frustumCulled = false; sky.renderOrder = -10; bg.add(sky);
const twinkle = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { t: { value: 0 }, px: { value: 1 }, asp: sky.material.uniforms.asp, hor: sky.material.uniforms.hor, moon: sky.material.uniforms.moon },
  vertexShader: `attribute vec4 a;uniform float t,px,asp,hor;uniform vec3 moon;varying float k;void main(){float y=mix(hor+.12,1.,a.y);k=(.5+.5*sin(t*(.6+a.w*2.)+a.w*90.))*.55+.45;
   k*=smoothstep(0.,.45,a.y)*smoothstep(moon.z*1.1,moon.z*2.6,length((vec2(a.x,y)-moon.xy)*vec2(asp,1.)));gl_Position=vec4(a.x*2.-1.,y*2.-1.,.9,1.);gl_PointSize=a.z*px;}`,
  fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.97,.86,k*(1.-smoothstep(.25,1.,d)));}' });
{ const R = rng(77), a = []; for (let i = 0; i < 240; i++) a.push(R(), Math.pow(R(), 0.8), i % 12 ? 1.6 + R() * 1.7 : 4.4, R()); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(720), 3)); g.setAttribute('a', new T.Float32BufferAttribute(a, 4)); const p = new T.Points(g, twinkle); p.frustumCulled = false; p.renderOrder = -9; bg.add(p); }

/* --- 遠景3層: 山並み、家並みのシルエット、丘の上の家と木。平らな絵を、別々の速さで流す。y=0 が地面の奥の縁 --- */
class Flat {
  constructor() { this.p = []; this.c = []; }
  poly(z, pts, col) { const put = ([x, y]) => { this.p.push(x, y, z); C1.set(typeof col === 'function' ? col(x, y) : col); this.c.push(C1.r, C1.g, C1.b); }; for (let i = 1; i < pts.length - 1; i++) { put(pts[0]); put(pts[i]); put(pts[i + 1]); } }
  rect(z, x, y, w, h, col) { this.poly(z, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], col); }
}
const fade = (y0, c0, y1, c1) => { const a = new T.Color(c0), b = new T.Color(c1), o = new T.Color(); return (x, y) => o.copy(a).lerp(b, smooth((y - y0) / (y1 - y0))); };
const LAYERS = [], flatDS = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
function layer(speed, tile, build) {            // build(描く先, 並べる): 並べる(x, 幅, 描き方) は、継ぎ目をまたぐ物を両側に描く
  const k = new Flat(); build(k, (x, span, draw) => { for (const o of [-tile, 0, tile]) if (x + o > -span && x + o < tile + span) draw(x + o); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(k.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(k.c, 3));
  const box = new T.Group(); for (let i = 0; i < 4; i++) { const m = new T.Mesh(g, flatDS); m.position.x = i * tile; m.frustumCulled = false; box.add(m); } bg.add(box); LAYERS.push({ box, speed, tile });
}
layer(CONFIG.scenery.parallax[0], 58, (k, each) => {                 // 山並み。月のある右の面が明るい
  const R = rng(31), haze = '#8791d3', on = (A, B, u) => [mix(A[0], B[0], u), mix(A[1], B[1], u)]; let z = -50;
  for (let row = 0; row < 2; row++) for (let i = 0, n = row ? 9 : 7; i < n; i++) {
    const x = (i + R() * 0.55) * 58 / n, h = (row ? 1.9 : 3.5) + R() * (row ? 1.5 : 1.7), a = h * (1.05 + R() * 0.5), b = h * (1.05 + R() * 0.5), m = (R() - 0.5) * h * 0.5, s = 0.3 + R() * 0.12, j = Array.from({ length: 14 }, () => R()); z += 0.2;
    each(x, 14, cx => {
      const P = [cx, h], L = [cx - a, 0], Q = [cx + b, 0], M = [cx + m, 0], rib = [0.18, 0.36, 0.55, 0.76].map((u, q) => { const c = on(P, M, u); return [c[0] + (q % 2 ? 1 : -1) * h * (0.05 + j[q] * 0.05), c[1]]; });   // 面の境目はジグザグ
      k.poly(z, [P, L, [cx + m + h * 0.3, 0]], fade(0, haze, h * 0.95, row ? '#5061b2' : '#6673c0')); k.poly(z + 0.02, [Q, P, ...rib, M], fade(0, haze, h * 0.95, row ? '#7382cd' : '#8793da'));
      const cap = (A, B, o, col) => k.poly(z + 0.04, [P, ...[0, 0.2, 0.42, 0.62, 0.82, 1].map((f, q) => on(P, on(A, B, f), s * ((q % 2 ? 1.12 : 0.74) + j[o + q] * 0.2)))], col);
      cap(L, M, 2, row ? '#a4b2e6' : '#b0bcea'); cap(M, Q, 8, row ? '#dbe4fd' : '#e2e9ff');
    });
  }
  k.poly(-51, [[0, -14], [58, -14], [58, 0.3], [0, 0.3]], haze);
});
layer(CONFIG.scenery.parallax[1], 52, (k, each) => {                  // 家並みのシルエット。小さな窓明かりつき
  const R = rng(47), haze = '#6f7dc6'; let z = -30;
  for (let row = 0; row < 2; row++) for (let x = 0; x < 52;) {
    const w = 1.25 + R() * 1.1, h = (row ? 0.75 : 1.45) + R() * 0.75, q = 0.45 + R() * 0.55, spire = R() < 0.1, flatTop = !spire && R() < 0.3, body = row ? '#27336f' : '#3a4888', on = Array.from({ length: 8 }, () => R()), ch = R(); z += 0.05;
    each(x + w / 2, 4, cx => {
      const c = fade(-0.2, haze, h * 0.9, body); k.rect(z, cx, -0.3, w, h + 0.3, c);
      if (spire) { k.rect(z, cx, h, w * 0.42, 1.1, body); k.poly(z, [[cx - w * 0.27, h + 1.1], [cx + w * 0.27, h + 1.1], [cx, h + 2.5]], '#aab8ea'); k.rect(z + 0.02, cx, h + 0.45, 0.16, 0.3, '#ffdf9a'); }
      else if (flatTop) { k.rect(z, cx, h, w + 0.12, 0.14, '#93a2de'); k.rect(z, cx + w * 0.2, h, 0.2, 0.5, body); }
      else { k.poly(z, [[cx - w / 2 - 0.1, h], [cx + w / 2 + 0.1, h], [cx, h + q]], '#8b9bd9'); k.poly(z + 0.01, [[cx - w / 2 - 0.02, h - 0.02], [cx + w / 2 + 0.02, h - 0.02], [cx, h + q - 0.13]], body); if (ch < 0.5) k.rect(z - 0.01, cx + w * 0.22, h, 0.2, q + 0.12, body); }
      let i = 0; for (const wy of h > 1.5 ? [0.45, 1.0] : [0.4]) for (const wx of [-0.27, 0.02, 0.29]) if (on[i++] < 0.5) k.rect(z + 0.02, cx + wx * w, wy, 0.16, 0.22, on[i] < 0.5 ? '#ffd27a' : '#ffbd62');
    });
    x += w * (0.86 + R() * 0.3);
  }
  k.poly(-31, [[0, -14], [52, -14], [52, 0], [0, 0]], haze);
});
const hillY = x => 0.75 + 0.42 * Math.sin(x * 2 * PI / 44 * 2 + 1) + 0.2 * Math.sin(x * 2 * PI / 44 * 5 + 2);
layer(CONFIG.scenery.parallax[2], 44, (k, each) => {                   // 丘の上の家と木立
  const R = rng(59); let z = -10; const top = '#c9d5fa', low = '#8c9de0';
  for (let i = 0; i < 88; i++) { const a = i / 2, b = a + 0.5; k.poly(0, [[a, -14], [b, -14], [b, -1.6], [a, -1.6]], low); k.poly(0, [[a, -1.6], [b, -1.6], [b, hillY(b)], [a, hillY(a)]], (x, y) => C1.set(low).lerp(new T.Color(top), smooth((y + 1.6) / (hillY(x) + 1.6)))); }
  for (let i = 0; i < 40; i++) {
    const x = R() * 44, y = hillY(x) - 0.12, s = 0.75 + R() * 0.65, home = i % 5 === 0, u = [R(), R()]; z += 0.05;
    each(x, 3, cx => {
      if (!home) { for (let j = 0; j < 3; j++) { const w = s * (0.52 - j * 0.12), b = y + s * (0.12 + j * 0.42); k.poly(z, [[cx - w, b], [cx + w, b], [cx, b + s * 0.72]], '#33508c'); k.poly(z + 0.01, [[cx - w * 0.52, b + s * 0.35], [cx - w * 0.1, b + s * 0.24], [cx + w * 0.52, b + s * 0.35], [cx, b + s * 0.72]], '#a8baf0'); } k.rect(z - 0.01, cx, y - 0.1, 0.12, 0.35, '#3d3a6b'); return; }
      const w = 1.7 + u[0] * 0.5, h = 0.75 + u[1] * 0.4; k.rect(z, cx, y - 0.4, w, h + 0.4, fade(y - 0.3, '#5b6cb8', y + h, '#44539c')); k.poly(z, [[cx - w * 0.62, y + h - 0.05], [cx + w * 0.62, y + h - 0.05], [cx + w * 0.3, y + h + 0.75], [cx - w * 0.3, y + h + 0.75]], '#d6e0fd');
      for (const q of [-0.28, 0.28]) { k.rect(z + 0.02, cx + q * w, y + 0.3, 0.32, 0.36, '#ffd888'); k.rect(z + 0.03, cx + q * w, y + 0.3, 0.04, 0.36, '#6b5a78'); }
    });
  }
});

/* --- 家(ねらう家)。低い家・三角の壁が手前を向く家・2階建て × 配色5種 --- */
const PALS = [
  { wall: '#f0d5a4', trim: '#7d4e36', roof: '#b03340', door: '#3c7a57' }, { wall: '#c4604f', trim: '#f6e4c8', roof: '#40508f', door: '#e0b04c' },
  { wall: '#66a0ba', trim: '#f8eddb', roof: '#87374f', door: '#c02f36' }, { wall: '#e3ad55', trim: '#6a4434', roof: '#2f7260', door: '#87374f' },
  { wall: '#d8929d', trim: '#fbf1e0', roof: '#64478c', door: '#2f7260' },
];
const DEEP = 4.2, EAVE = 0.45, LIGHTS = ['#ff5a5a', '#ffd24a', '#5be08a', '#5ab4ff', '#ff8fd0'], houseCache = new Map(), chimneyCache = new Map();  // 家の奥行き / 軒の出
function houseParts(kind, pal) {
  const key = kind + pal; if (houseCache.has(key)) return houseCache.get(key);
  const K = CONFIG.houses[kind], P = PALS[pal], R = rng(pal * 97 + kind.length * 31 + 5), gable = kind === 'mid', body = new Kit(), glow = new Kit(), halo = new Kit(), bulb = new Kit(), bhalo = new Kit(), shade = new Kit();
  shade.put(QUAD, '#fff', at(-0.5, 0.04, 0.2, K.width * 1.75, DEEP * 1.9, 1, -PI / 2));
  const w = K.width - 0.6, hw = w / 2, zf = DEEP / 2, run = gable ? K.width / 2 : zf, a = Math.atan((K.ridge - K.eave) / run), s = Math.sin(a), c = Math.cos(a), wallH = gable ? mix(K.ridge, K.eave, hw / run) : K.eave;
  const foot = v => mix(0.66, 1, clamp(v.y / 1.9)), rise = K.ridge - wallH - 0.05;
  body.box(P.wall, 0, wallH / 2, 0, w, wallH, DEEP, foot); body.put(PRISM, P.wall, gable ? at(0, wallH, 0, DEEP, rise, w, 0, PI / 2) : at(0, wallH, 0, w, rise, DEEP));
  // 屋根: 傾いた板2枚と、その上の雪。B は屋根の面の座標(-y=下り、+z=外向き)
  const top = V(0, K.ridge, 0), len = (gable ? run : run + EAVE) / c, wid = gable ? DEEP + EAVE * 2 : K.width, face = (X, Y, Z) => new T.Matrix4().makeBasis(X, Y, Z).setPosition(top), on = (B, m) => new T.Matrix4().multiplyMatrices(B, m);
  const slopes = gable ? [face(V(0, 0, -1), V(-c, s, 0), V(s, c, 0)), face(V(0, 0, 1), V(c, s, 0), V(-s, c, 0))] : [face(V(1, 0, 0), V(0, s, -c), V(0, c, s)), face(V(-1, 0, 0), V(0, s, c), V(0, c, -s))];
  slopes.forEach((B, i) => { body.put(BOX, P.roof, on(B, at(0, -len / 2, 0, wid, len, 0.18))); body.put(snowSheet(wid - 0.02, len * 0.86, pal * 7 + i + 3), SNOW, on(B, at(0, 0.03, 0.1)), (v, n) => mix(0.84, 1, clamp(n.y + 0.35))); });
  body.put(CYL, SNOW, gable ? at(0, K.ridge + 0.14, 0, 0.2, wid - 0.06, 0.2, PI / 2) : at(0, K.ridge + 0.14, 0, 0.2, wid - 0.06, 0.2, 0, 0, PI / 2));
  const frontX = i => (i ? 1 : -1) * wid / 2;
  if (gable) slopes.forEach((B, i) => body.put(BOX, P.trim, on(B, at(frontX(i), -len / 2, -0.1, 0.09, len, 0.2)))); else body.put(BOX, P.trim, on(slopes[0], at(0, -len, -0.06, wid, 0.08, 0.2)));
  for (let i = 0; i < 9; i++) { const L = 0.14 + R() * 0.26, q = (R() - 0.5) * (wid - 0.5); if (gable) { const B = slopes[i % 2]; V1.set(q, -len, -0.05).applyMatrix4(B); } else V1.set(q, -len, -0.05).applyMatrix4(slopes[0]); body.put(CONE, '#cfe0ff', at(V1.x, V1.y - L / 2, V1.z, 0.045, L, 0.045, PI)); }  // つらら
  // 柱と梁
  for (const x of [-hw, hw]) body.box(P.trim, x, wallH / 2, zf, 0.18, wallH, 0.12, foot); body.box(P.trim, 0, wallH - 0.06, zf, w, 0.16, 0.12); body.box(P.trim, hw, wallH / 2, -zf, 0.12, wallH, 0.18, foot);
  if (kind === 'tall') body.box(P.trim, 0, 1.86, zf, w, 0.14, 0.12);
  // 窓: 枠、桟、雪のつもった台、明かりのにじみ。M は壁の面の座標(+z=外向き)
  const front = at(0, 0, zf), side = at(hw, 0, 0, 1, 1, 1, 0, PI / 2);
  const win = (M, x, y, ww, hh) => {
    glow.put(QUAD, '#ffd486', on(M, at(x, y, 0.03, ww, hh, 1)), v => mix(0.8, 1.12, clamp((v.y - y) / hh + 0.5)));
    for (const [dx, dy, fw, fh] of [[0, hh / 2, ww + 0.2, 0.11], [0, -hh / 2, ww + 0.2, 0.11], [ww / 2, 0, 0.11, hh], [-ww / 2, 0, 0.11, hh]]) body.put(BOX, P.trim, on(M, at(x + dx, y + dy, 0.06, fw, fh, 0.12)));
    body.put(BOX, P.trim, on(M, at(x, y, 0.05, 0.06, hh, 0.07))); body.put(BOX, P.trim, on(M, at(x, y + hh * 0.08, 0.05, ww, 0.06, 0.07)));
    body.put(BALL, SNOW, on(M, at(x, y - hh / 2 + 0.05, 0.13, ww / 2 + 0.13, 0.1, 0.12))); halo.put(QUAD, '#7a4212', on(M, at(x, y, 0.16, ww * 3.2, hh * 2.9, 1)));
  };
  const door = x => {
    body.box('#6d4a3a', x, 0.82, zf + 0.03, 1.12, 1.66, 0.1); body.box(P.door, x, 0.78, zf + 0.08, 0.92, 1.5, 0.08, v => mix(0.75, 1.05, clamp(v.y / 1.5))); body.ball('#ffd76a', x + 0.32, 0.72, zf + 0.15, 0.05);
    body.put(new T.TorusGeometry(0.21, 0.075, 7, 16), '#2f8f57', at(x, 1.1, zf + 0.16)); for (const q of [-1, 1]) body.ball('#e23b44', x + q * 0.08, 0.92, zf + 0.24, 0.085, 0.06, 0.05); for (let i = 0; i < 5; i++) body.ball('#ff5b5b', x + Math.cos(i * 1.257 + 1) * 0.21, 1.1 + Math.sin(i * 1.257 + 1) * 0.21, zf + 0.23, 0.035);
    body.box('#aab4dc', x, 0.08, zf + 0.35, 1.3, 0.16, 0.6); body.ball(SNOW, x, 0.16, zf + 0.35, 0.68, 0.07, 0.32);
    glow.box('#ffe2a0', x + 0.78, 1.42, zf + 0.12, 0.15, 0.24, 0.15); body.box('#3b3354', x + 0.78, 1.58, zf + 0.12, 0.22, 0.07, 0.22); halo.put(HALO, '#6b3f14', at(x + 0.78, 1.36, zf + 0.22, 1.2, 1.2, 1));
    halo.put(QUAD, '#5c3a18', at(x + 0.2, 0.05, zf + 1.5, 4.2, 3, 1, -PI / 2));   // 雪にこぼれる明かり
  };
  if (kind === 'low') { door(-0.15); win(front, -1.55, 0.95, 0.86, 0.78); win(front, 1.6, 0.95, 0.86, 0.78); win(side, 0, 1.0, 1.0, 0.8); }
  if (gable) { door(-1.25); win(front, 0.95, 1.25, 1.35, 0.95); win(side, 0, 1.3, 1.1, 0.9); glow.put(new T.CircleGeometry(0.36, 20), '#ffd486', at(0, 3.0, zf + 0.03)); body.put(new T.TorusGeometry(0.38, 0.07, 8, 22), P.trim, at(0, 3.0, zf + 0.05)); body.box(P.trim, 0, 3.0, zf + 0.05, 0.06, 0.72, 0.07); body.box(P.trim, 0, 3.0, zf + 0.05, 0.72, 0.06, 0.07); halo.put(QUAD, '#7a4212', at(0, 3.0, zf + 0.16, 2, 2, 1)); }
  if (kind === 'tall') { door(0); for (const x of [-1.32, 1.32]) { win(front, x, 1.05, 0.72, 0.84); win(front, x, 2.68, 0.72, 0.84); } win(front, 0, 2.68, 0.72, 0.84); win(side, 0, 1.05, 0.9, 0.84); win(side, 0, 2.68, 0.9, 0.84); }
  // 届いた家にともる電飾(軒先)
  const pts = []; if (gable) for (let i = 0; i <= 14; i++) { const u = i / 7 - 1; pts.push(V(frontX(u > 0 ? 0 : 1) * 1.03, -Math.abs(u) * len, -0.2).applyMatrix4(slopes[u > 0 ? 0 : 1])); } else for (let i = 0; i <= 13; i++) pts.push(V((i / 13 - 0.5) * wid, -len, -0.12).applyMatrix4(slopes[0]).add(V(0, -0.1 - 0.09 * Math.sin((i % 3) / 3 * PI), 0.06)));
  pts.forEach((p, i) => { const col = LIGHTS[i % 5]; bulb.ball(col, p.x, p.y, p.z, 0.1, 0.12, 0.1); bhalo.put(HALO, C1.set(col).multiplyScalar(0.4).getHex(), at(p.x, p.y, p.z + 0.1, 0.8, 0.8, 1)); });
  const out = { body: body.geo(), glow: glow.geo(), halo: halo.geo(), bulb: bulb.geo(), bhalo: bhalo.geo(), shade: shade.geo() }; houseCache.set(key, out); return out;
}
// 煙突。y=0 が口。中は空洞で、落ちたプレゼントは手前の壁に隠れて消える
function chimneyGeo(size, gold) {
  const key = size + gold; if (chimneyCache.has(key)) return chimneyCache.get(key);
  const w = CONFIG.chimney[size], d = 1.35, H = 3, t = 0.2, k = new Kit(), R = rng(Math.round(w * 100)), wall = gold ? '#f7b92f' : '#b9573f', rim = gold ? '#ffd968' : '#d8a07f', brick = gold ? ['#ffd050', '#eaa21c'] : ['#cd6c50', '#9d4433', '#c2694e'];
  const down = v => mix(0.7, 1, clamp(1 + v.y / 2.2));
  for (const q of [-1, 1]) { k.box(wall, 0, -H / 2, q * (d - t) / 2, w, H, t, down); k.box(wall, q * (w - t) / 2, -H / 2, 0, t, H, d - t * 2, down); k.box(rim, 0, -0.17, q * (d - t) / 2 + q * 0.05, w + 0.2, 0.34, t + 0.1); k.box(rim, q * ((w - t) / 2 + 0.05), -0.17, 0, t + 0.1, 0.34, d - t * 2); }
  for (let y = -0.5, i = 0; y > -1.9; y -= 0.24, i++) for (let x = -w / 2 + 0.24 + (i % 2) * 0.22; x < w / 2 - 0.16; x += 0.46) if (R() < 0.62) k.box(brick[Math.floor(R() * brick.length)], x, y, d / 2, 0.4, 0.17, 0.05, down);
  for (let y = -0.5, i = 0; y > -1.9; y -= 0.24, i++) for (let z = -d / 2 + 0.22 + (i % 2) * 0.22; z < d / 2 - 0.16; z += 0.46) if (R() < 0.62) k.box(brick[Math.floor(R() * brick.length)], w / 2, y, z, 0.05, 0.17, 0.4, down);
  const inside = gold ? '#7a4a10' : '#4a2018', deep = v => mix(0.06, 1, clamp(1 + v.y / 0.9)); k.put(QUAD, inside, at(0, -0.6, -(d / 2 - t) + 0.01, w - t * 2, 1.2, 1), deep); k.put(QUAD, inside, at(-(w / 2 - t) + 0.01, -0.6, 0, d - t * 2, 1.2, 1, 0, PI / 2), deep); k.box('#050208', 0, -1.2, 0, w - t * 2, 0.05, d - t * 2);
  const cap = (L, x, z, turn) => k.put(new T.CapsuleGeometry(0.15, L, 4, 10), SNOW, at(x, 0.03, z, 1, 1, 0.8, turn ? PI / 2 : 0, 0, turn ? 0 : PI / 2));   // ふちの雪(手前はあけて口を見せる)
  cap(w - 0.1, 0, -(d / 2 - 0.08)); cap(d - 0.35, -(w / 2 - 0.05), -0.04, true); cap(d - 0.35, w / 2 - 0.05, -0.04, true); for (const q of [-1, 1]) k.ball(SNOW, q * (w / 2 - 0.12), -0.02, d / 2 - 0.06, 0.24, 0.13, 0.17);
  if (gold) k.put(STAR, '#fff3b8', at(0, -0.24, d / 2 + 0.2, 0.36, 0.36, 0.5));
  const g = k.geo(); chimneyCache.set(key, g); return g;
}

/* --- 家と家のあいだの飾り --- */
const propCache = {}, PROPS = {
  tree(b, g, h, ball = BLOB) { b.cyl('#6b4a3c', 0, 0.3, 0, 0.16, 0.7); for (let j = 0; j < 3; j++) { const y = 0.55 + j * 0.72, R = 1.05 - j * 0.27; b.cone('#2c6b58', 0, (y + 0.55) * 1, 0, R, 1.15, v => mix(0.6, 1.1, clamp((v.y - y) / 1.1))); b.cone(SNOW, 0, y + 0.72, 0, R * 0.62, 0.86); for (let i = 0; i < 6; i++) b.put(ball, SNOW, at(Math.cos(i * 1.05 + j) * R * 0.72, y + 0.26, Math.sin(i * 1.05 + j) * R * 0.72, 0.2 - j * 0.03, 0.12, 0.2 - j * 0.03)); } },
  xmas(b, g, h) { PROPS.tree(b, g, h); const R = rng(9); for (let i = 0; i < 20; i++) { const j = i % 3, y = 0.62 + j * 0.72 + R() * 0.3, q = (1.05 - j * 0.27) * (1 - (y - 0.55 - j * 0.72) / 1.15) + 0.03, a = R() * 6.28, col = LIGHTS[i % 5]; g.put(PEBBLE, col, at(Math.cos(a) * q, y, Math.sin(a) * q, 0.085)); if (Math.sin(a) > 0) h.put(HALO, C1.set(col).multiplyScalar(0.2).getHex(), at(Math.cos(a) * q, y, Math.sin(a) * q + 0.1, 0.62, 0.62, 1)); } g.put(STAR, '#ffe27a', at(0, 3.28, 0, 0.3, 0.3, 0.4, 0, YAW)); h.put(HALO, '#6b4c18', at(0, 3.28, 0.1, 1.7, 1.7, 1)); },
  lamp(b, g, h) { b.cyl('#353a6b', 0, 1.25, 0, 0.07, 2.5); b.cyl('#353a6b', 0, 0.12, 0, 0.2, 0.24); b.cone('#353a6b', 0, 2.98, 0, 0.32, 0.28); b.ball(SNOW, 0, 3.05, 0, 0.27, 0.12, 0.27); g.box('#ffe7ac', 0, 2.68, 0, 0.3, 0.4, 0.3); for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) b.box('#353a6b', x, 2.68, z, 0.05, 0.44, 0.05); h.put(HALO, '#8a5420', at(0, 2.68, 0.2, 3, 3, 1)); h.put(QUAD, '#5c3a18', at(0, 0.05, 0.4, 4, 3, 1, -PI / 2)); },
  snowman(b) { b.ball(SNOW, 0, 0.5, 0, 0.58, 0.54, 0.58); b.ball(SNOW, 0, 1.25, 0, 0.42); const f = at(0, 1.28, 0, 1, 1, 1, 0, 0.35), on = (geo, c, m) => b.put(geo, c, f.clone().multiply(m)); for (const x of [-0.14, 0.14]) on(BALL, '#1b1b33', at(x, 0.08, 0.38, 0.05)); on(CONE, '#ff8a3c', at(0, -0.02, 0.55, 0.07, 0.36, 0.07, PI / 2)); on(new T.TorusGeometry(0.34, 0.1, 7, 18), '#c4253a', at(0, -0.34, 0, 1, 1, 1, PI / 2)); on(BOX, '#c4253a', at(0.2, -0.58, 0.36, 0.16, 0.42, 0.09)); b.cyl('#2a2f5e', 0, 1.62, 0, 0.42, 0.07); b.cyl('#2a2f5e', 0, 1.82, 0, 0.27, 0.4); b.cyl('#c4253a', 0, 1.7, 0, 0.285, 0.1); for (const q of [-1, 1]) b.put(CYL, '#6b4a3c', at(q * 0.62, 0.95, 0, 0.035, 0.6, 0.035, 0, 0, q * -1.0)); },
  fence(b) { for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.42; b.box('#c7b6b0', x, 0.42, 0, 0.17, 0.84, 0.08); b.put(BLOB, SNOW, at(x, 0.86, 0, 0.12, 0.08, 0.08)); } for (const y of [0.32, 0.62]) b.box('#b09d9c', 0, y, -0.05, 2.5, 0.1, 0.06); },
  mound(b) { b.ball('#dbe5ff', 0, 0, 0, 1.3, 0.5, 0.9); b.ball('#dbe5ff', 0.9, 0, 0.2, 0.8, 0.32, 0.6); },
};
const PROP_SHADE = { tree: 3.6, xmas: 3.6, lamp: 1, snowman: 2.2, fence: 3.2, mound: 0 };
function prop(name) { if (!propCache[name]) { const b = new Kit(), g = new Kit(), h = new Kit(), d = new Kit(), q = PROP_SHADE[name]; PROPS[name](b, g, h); if (q) d.put(QUAD, '#fff', at(-0.15, 0.05, 0.1, q, name === 'fence' ? 1.2 : q * 0.8, 1, -PI / 2)); propCache[name] = [[d, shadeMat, 1], [b, lit, 0], [g, flat, 0], [h, haloMat, 3]].filter(q => q[0].p.length).map(([k, m, o]) => [k.geo(), m, o]); } const o = new T.Group(); for (const q of propCache[name]) o.add(mesh(...q)); return o; }

/* --- 雪の地面。40ユニットごとの同じ形を並べる。奥の縁は盛り上げて木立を、手前(縦画面で見える所)には木と雪だまりと足あとを置く --- */
const LAND = 40, land = new T.Group(); scene.add(land);
{ const k = new Kit(), d = new Kit(), near = new Kit(), nd = new Kit(), fir = new Kit(), firLow = new Kit(), R = rng(83), X = 40, Z = 34, z0 = -9, z1 = 42, g = new T.PlaneGeometry(1, 1, X, Z), p = g.attributes.position, u = 2 * PI / LAND;
  const gy = (x, z) => smooth((z < 0 ? -z - 2.6 : z - 4.8) / 2) * (0.16 * Math.sin(x * u * 3 + z * 0.5) + 0.12 * Math.sin(x * u * 7 - z * 0.8)) + smooth((-4 - z) / 4) * (0.35 + 0.3 * Math.sin(x * u * 4 + 1)) + smooth((z - 7) / 6) * 0.3 * Math.sin(x * u * 2 + z * 0.35) - 0.02;
  for (let i = 0; i <= Z; i++) for (let j = 0; j <= X; j++) { const x = j / X * LAND, z = mix(z0, z1, i / Z); p.setXYZ(i * (X + 1) + j, x, gy(x, z), z); }
  g.computeVertexNormals(); k.put(g, '#c3d0f7', at(), v => mix(1.04, 0.58, smooth((v.z - 2) / 34))); PROPS.tree(fir); PROPS.tree(firLow, 0, 0, PEBBLE);
  const drape = (to, x, z, w, h) => { const q = new T.PlaneGeometry(w, h, 6, 5), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const X = x + a.getX(i), Z = z - a.getY(i); a.setXYZ(i, X, gy(X, Z) + (z > 0 ? 0.13 : 0.06), Z); } to.put(q, '#fff'); };   // 影は地面の起伏に沿わせる
  const plant = (x, z, s, tint) => { const y = gy(x, z), back = z < 0; (back ? k : near).join(back ? firLow : fir, at(x, y - 0.08, z, s), tint); drape(back ? d : nd, x - 0.15 * s, z + 0.1, 3.6 * s, 2.9 * s); };
  for (let i = 0; i < 11; i++) plant(R() * LAND, -5.4 - R() * 2.4, 0.8 + R() * 0.5, [0.8, 0.85, 1]);
  for (const [x, z, s] of [[2.5, 13.5, 1.15], [6.2, 21, 1.5], [13.5, 16, 1.25], [16, 27, 1.6], [21, 12.5, 1], [24.5, 22, 1.45], [30.5, 15, 1.2], [33.5, 25, 1.55], [37.5, 18.5, 1.3]]) plant(x, z, s, [0.72, 0.76, 0.95]);
  for (const [x, z, s] of [[4.5, 7.5, 1], [10, 11, 1.5], [18.5, 8, 1.2], [19.5, 19, 1.8], [27.5, 9.5, 1.4], [28, 18.5, 1.6], [35, 8.5, 1.1], [11, 23, 1.9]]) near.put(BALL, '#bccbfb', at(x, gy(x, z) - 0.1, z, 1.5 * s, 0.5 * s, 0.95 * s), () => mix(1.02, 0.7, smooth((z - 2) / 30)));
  for (let i = 0; i < 30; i++) { const a = i / 30, x = 8.5 + a * 13 + Math.sin(a * 7) * 1.2 + (i % 2) * 0.32, z = 6 + a * 24; nd.put(QUAD, '#fff', at(x, gy(x, z) + 0.06, z, 0.62, 0.8, 1, -PI / 2, 0, 0.4)); }   // 足あと
  const G = [k, d, near, nd].map(q => q.geo()); for (let i = 0; i < 4; i++) { const m = mesh(G[0], lit), front = new T.Group(); front.add(mesh(G[2], lit), mesh(G[3], shadeMat, 1)); m.add(mesh(G[1], shadeMat, 1), front); m.userData.front = front; land.add(m); } }

/* --- プレゼント。b=箱、c=リボン --- */
const GIFTS = [['#e2323f', '#ffe08a'], ['#2f9e63', '#fff1f1'], ['#3f7fe0', '#ffe9a8'], ['#ffc93c', '#d62f3f'], ['#f07fb0', '#ffffff'], ['#9a63d8', '#ffe08a']];
function giftInto(k, [b, c], m, s = 1) {        // m の場所に、一辺 s の箱(中心が原点)を組む
  const on = (geo, col, q) => k.put(geo, col, m.clone().multiply(q)), h = s / 2;
  on(BOX, b, at(0, -s * 0.07, 0, s * 0.94, s * 0.86, s * 0.94)); on(BOX, b, at(0, s * 0.36, 0, s * 1.04, s * 0.24, s * 1.04));
  on(BOX, c, at(0, 0, 0, s * 1.06, s * 1.0, s * 0.2)); on(BOX, c, at(0, 0, 0, s * 0.2, s * 1.0, s * 1.06));
  for (const q of [-1, 1]) on(new T.TorusGeometry(s * 0.15, s * 0.055, 7, 14), c, at(q * s * 0.16, h + s * 0.1, 0, 1, 0.75, 1.3, 0, 0.5, q * 0.5)); on(BALL, c, at(0, h + s * 0.05, 0, s * 0.09, s * 0.08, s * 0.1));
}
const giftGeo = GIFTS.map(q => { const k = new Kit(); giftInto(k, q, at(), CONFIG.drop.size); return k.geo(); }), giftMat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2030 }), giftOf = id => giftGeo[id % GIFTS.length];

/* --- ソリ: 赤い本体、金色のランナー、後ろにプレゼント袋。x=前、原点はランナーの底の中央 --- */
const rider = new T.Group(), tray = new T.Group(); scene.add(rider); rider.add(tray);
const RIDE = { x: -0.3, y: -0.9, z: -1.45 };    // 落とす位置から見たソリの場所。プレゼントは手前の棚から真下へ落ちる
{ const k = new Kit(), au = new Kit(), glow = new Kit(), halo = new Kit(), red = '#d3283a', deep = '#a81c2e', gold = '#ffc531';
  const edge = s => { s.bezierCurveTo(1.86, 1.28, 1.5, 1.1, 1.0, 1.06); s.lineTo(-0.4, 1.06); s.bezierCurveTo(-1.25, 1.06, -1.65, 1.42, -2.05, 2.08); };
  const wall = new T.Shape(); wall.moveTo(-2.05, 2.08); wall.bezierCurveTo(-2.38, 1.2, -2.1, 0.42, -1.3, 0.42); wall.lineTo(0.95, 0.42); wall.bezierCurveTo(1.8, 0.42, 2.25, 0.98, 2.12, 1.72); edge(wall);
  const shell = new T.Shape(); shell.moveTo(-2.05, 2.08); shell.bezierCurveTo(-2.38, 1.2, -2.1, 0.42, -1.3, 0.42); shell.lineTo(0.95, 0.42); shell.bezierCurveTo(1.8, 0.42, 2.25, 0.98, 2.12, 1.72); shell.lineTo(2.0, 1.68); shell.bezierCurveTo(2.1, 1.05, 1.7, 0.55, 0.95, 0.55); shell.lineTo(-1.3, 0.55); shell.bezierCurveTo(-1.95, 0.55, -2.22, 1.2, -1.93, 2.0); shell.closePath();
  const side = new T.ExtrudeGeometry(wall, { depth: 0.1, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 14 }), shade = v => mix(0.72, 1.06, clamp((v.y - 0.4) / 1.1));
  for (const z of [0.93, -1.03]) k.put(side, red, at(0, 0, z), shade); k.put(new T.ExtrudeGeometry(shell, { depth: 1.9, bevelEnabled: false, curveSegments: 14 }), deep, at(0, 0, -0.95));
  const line = new T.Shape(); line.moveTo(2.12, 1.72); edge(line); const pts = line.getPoints(10);
  for (const z of [0.98, -0.98]) { au.put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(p.x, p.y, z))), 40, 0.065, 8), gold); au.ball(gold, 2.12, 1.76, z, 0.12); au.ball(gold, -2.06, 2.12, z, 0.12); }
  au.put(STAR, gold, at(1.2, 0.76, 1.08, 0.23, 0.23, 0.3)); for (const x of [-1.35, -0.85, -0.35]) au.ball(gold, x, 0.74, 1.05, 0.07, 0.07, 0.05);
  const run = new T.CatmullRomCurve3([[-2.15, 0.16], [-1.9, 0.07], [-1.2, 0.05], [0.5, 0.05], [1.6, 0.09], [2.35, 0.4], [2.7, 0.95], [2.5, 1.36], [2.22, 1.24], [2.3, 1.0]].map(p => V(p[0], p[1], 0)));
  for (const z of [0.74, -0.74]) { au.put(new T.TubeGeometry(run, 70, 0.075, 8), gold, at(0, 0, z)); au.ball(gold, 2.3, 1.0, z, 0.1); au.ball(gold, -2.17, 0.17, z, 0.1); for (const x of [-1.25, -0.15, 0.95]) au.cyl(gold, x, 0.26, z, 0.05, 0.42); } for (const x of [-1.25, 0.95]) au.put(CYL, gold, at(x, 0.22, 0, 0.045, 1.48, 0.045, PI / 2));
  // 袋: 口からプレゼントがのぞく
  const bag = new T.LatheGeometry([[0, 0], [0.5, 0], [0.78, 0.25], [0.9, 0.7], [0.82, 1.15], [0.6, 1.45], [0.56, 1.56], [0.68, 1.74], [0.62, 1.76], [0.5, 1.58]].map(p => new T.Vector2(...p)), 22), cloth = '#5f9f6e';
  k.put(bag, cloth, at(-1.12, 0.52, 0, 1.0, 1.0, 1.06, 0, 0, 0.1), (v, n) => mix(0.62, 1.12, clamp(n.y * 0.4 + 0.5 + n.z * 0.2)) * (1 + 0.07 * Math.sin(Math.atan2(v.z, v.x + 1.12) * 9))); au.put(new T.TorusGeometry(0.6, 0.06, 8, 24), gold, at(-1.27, 2.02, 0, 1, 1.06, 1, PI / 2 , 0.1));
  for (const [i, x, y, z, s, q] of [[0, -1.5, 2.42, 0.18, 0.5, 0.25], [2, -1.02, 2.4, -0.1, 0.5, -0.3], [3, -1.25, 2.32, 0.42, 0.42, 0.1]]) giftInto(k, GIFTS[i], at(x, y, z, 1, 1, 1, 0.1, q * 2, q), s);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, y = 0.85 + (i % 3) * 0.34; k.ball('#eef6e8', -1.12 + Math.cos(a) * 0.86 - (y - 0.5) * 0.1, y, Math.sin(a) * 0.9, 0.06); }
  glow.put(STAR, '#fff0a8', at(2.2, 2.05, 0, 0.17, 0.17, 0.24, 0, YAW)); halo.put(HALO, '#a5762c', at(2.2, 2.05, 0.1, 2.1, 2.1, 1));   // 先の灯り
  rider.add(mesh(k.geo(), lit), mesh(au.geo(), gild), mesh(glow.geo(), flat), mesh(halo.geo(), haloMat, 3));
  const t = new Kit(); t.box(gold, 0, 0, 0.36, 0.72, 0.07, 0.72); t.box(gold, 0, 0.09, 0.7, 0.72, 0.16, 0.06); t.put(CYL, gold, at(0, 0, 0, 0.055, 0.8, 0.055, 0, 0, PI / 2)); tray.add(mesh(t.geo(), gild)); tray.position.set(-RIDE.x, -RIDE.y - 0.04, 1.06); }
const ready = mesh(giftGeo[0], giftMat); scene.add(ready);   // 次に落とすプレゼント。クールダウンが明けると棚に出てくる

/* --- サンタ帽子: 赤い円錐(先が後ろへ垂れる)+白いふちとポンポン。白い所は、シロの毛並みに合わせて短い毛を植える。
       材質はシロと同じ「光の影響を受けない」もので、陰は色に焼き込む。垂れ具合の違う形をモーフで混ぜ、風で揺らす --- */
const HAT = { r: 0.137, rise: 1 };
const hatGeo = (() => {
  const L = V(-0.4, 0.75, 0.55).normalize(), UP = V(0, 1, 0), D = V(-0.93, 0, -0.36).normalize(), B = new T.Vector3().crossVectors(D, UP), col = [], idx = [], O = V(0, 0, 0);
  const tint = (a, b, k) => { C1.set(a).lerp(new T.Color(b), clamp(k)); return [C1.r, C1.g, C1.b]; };
  const build = (bend, first) => {
    const R = rng(4321), P = [], put = (v, c) => { P.push(v.x, v.y, v.z); if (first) col.push(...c); return P.length / 3 - 1; }, face = (...q) => first && idx.push(...q);
    const path = new T.CatmullRomCurve3([[0, -0.012], [0.004, 0.07], [0.018 + 0.006 * bend, 0.15], [0.066 + 0.02 * bend, 0.212 - 0.004 * bend], [0.14 + 0.03 * bend, 0.222 - 0.02 * bend], [0.2 + 0.03 * bend, 0.178 - 0.034 * bend], [0.228 + 0.02 * bend, 0.112 - 0.036 * bend]].map(([d, h]) => V(0, 0, 0).addScaledVector(D, d).addScaledVector(UP, h)));
    const N = 30, M = 40, n = V(0, 0, 0), v = V(0, 0, 0), grid = [];
    for (let i = 0; i <= N; i++) { const u = i / N, c = path.getPointAt(u), t = path.getTangentAt(u), side = new T.Vector3().crossVectors(t, B).normalize(); grid.push([]);
      for (let j = 0; j <= M; j++) { const a = j / M * 2 * PI, ca = Math.cos(a), sa = Math.sin(a), fold = 1 + 0.05 * Math.sin(u * 21 + ca * 2.2) * smooth(u * 3) * (1 - u * 0.6), q = (HAT.r * Math.pow(1 - u, 0.72) + 0.02) * fold;
        n.set(0, 0, 0).addScaledVector(side, ca).addScaledVector(B, sa); v.copy(c).addScaledVector(n, q); n.addScaledVector(t, 0.35).normalize(); const k = 0.5 + 0.5 * n.dot(L) + 0.09 * Math.sin(u * 21 + ca * 2.2) * smooth(u * 3) + (R() - 0.5) * 0.05;
        grid[i].push(put(v, k < 0.55 ? tint('#6d0d1c', '#c8202f', k / 0.55) : tint('#c8202f', '#f4525c', (k - 0.55) / 0.45))); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j], d = grid[i + 1][j + 1]; face(a, b, c, b, d, c); }
    // 毛: 根元は灰みの白、先は白の細い三角。seat(根元の位置, 向き)
    const lay = V(0, 0, 0), tip = V(0, 0, 0), hair = (p, dir, len, wid) => { const k = clamp(0.42 + 0.58 * dir.dot(L)); lay.crossVectors(dir, V(R() - 0.5, R() - 0.5, R() - 0.5)).normalize().multiplyScalar(wid); const a = tint('#a9a1a4', '#efeae2', k), b = tint('#d9d2d2', '#ffffff', k + 0.15);
      const i = put(v.copy(p).add(lay), a), j = put(v.copy(p).sub(lay), a), q = put(tip.copy(p).addScaledVector(dir, len), b); face(i, j, q); };
    const tube = 0.036, ring = (a, b) => { const ca = Math.cos(a), sa = Math.sin(a), rr = HAT.r + 0.004; n.set(ca * Math.cos(b), Math.sin(b), sa * Math.cos(b)); return v.set(ca * rr, 0.004 + 0.006 * Math.sin(a * 3), sa * rr).addScaledVector(n, tube * (0.92 + 0.1 * Math.sin(a * 11 + b * 2))); }, q = [];
    for (let i = 0; i <= 60; i++) { q.push([]); for (let j = 0; j <= 12; j++) { ring(i / 60 * 2 * PI, j / 12 * 2 * PI); const k = 0.42 + 0.58 * n.dot(L); q[i].push(put(v, tint('#a49ca2', '#f3eee6', k))); } } for (let i = 0; i < 60; i++) for (let j = 0; j < 12; j++) face(q[i][j], q[i][j + 1], q[i + 1][j], q[i][j + 1], q[i + 1][j + 1], q[i + 1][j]);
    const p = V(0, 0, 0), dir = V(0, 0, 0); for (let i = 0; i < 4200; i++) { ring(R() * 2 * PI, -1.9 + R() * 4.4); p.copy(v); dir.copy(n); dir.x += (R() - 0.5) * 0.9; dir.y += (R() - 0.6) * 0.9; dir.z += (R() - 0.5) * 0.9; hair(p, dir.normalize(), 0.014 + R() * 0.014, 0.0011 + R() * 0.0007); }
    const pom = path.getPointAt(1).addScaledVector(path.getTangentAt(1), 0.026), PR = 0.04, base = P.length / 3, S = new T.SphereGeometry(1, 18, 12), sp = S.attributes.position; for (let i = 0; i < sp.count; i++) { n.fromBufferAttribute(sp, i); put(v.copy(pom).addScaledVector(n, PR), tint('#a49ca2', '#f3eee6', 0.42 + 0.58 * n.dot(L))); } if (first) for (let i = 0; i < S.index.count; i++) idx.push(base + S.index.getX(i));
    for (let i = 0; i < 2600; i++) { dir.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); p.copy(pom).addScaledVector(dir, PR * 0.95); dir.x += (R() - 0.5) * 0.7; dir.y += (R() - 0.6) * 0.7; dir.z += (R() - 0.5) * 0.7; hair(p, dir.normalize(), 0.014 + R() * 0.016, 0.0011 + R() * 0.0007); }
    return P;
  };
  const a = build(0, true), b = build(1, false), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.morphAttributes.position = [new T.Float32BufferAttribute(b.map((x, i) => x - a[i]), 3)]; g.morphTargetsRelative = true; return g;
})();
const hatMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
function wearHat(shiro) { const h = new T.Mesh(hatGeo, hatMat); h.frustumCulled = false; h.position.set(0, 0.3, 0.018); h.rotation.set(-0.06, 0, 0.05); h.scale.setScalar(CONFIG.model.hat); shiro.B.Head.add(h); shiro.hat = h; }   // 頭の骨に付けるだけ。モデルのデータは変えない

/* --- 粒。星(届いたとき)、もや・雪けむり・きらめき(まとめて1回で描く)、降る雪 --- */
const E1 = new T.Euler(), bits = [], BITS = 90, bitMesh = new T.InstancedMesh(new T.ShapeGeometry(starShape(0.2)), new T.MeshBasicMaterial({ side: T.DoubleSide }), BITS); bitMesh.frustumCulled = false; for (let i = 0; i < BITS; i++) bitMesh.setColorAt(i, C1.set('#fff')); scene.add(bitMesh);
function burst(x, y, n, cols, power = 1) { for (let i = 0; i < n; i++) { if (bits.length >= BITS) bits.shift(); const a = PI * (0.12 + 0.76 * Math.random()), v = (3 + Math.random() * 5) * power; bits.push({ x, y, z: 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * 1.6, t: 0.95, a: Math.random() * 6, c: new T.Color(cols[i % cols.length]) }); } }
function drawBits(dt) { let i = 0; for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy -= 11 * dt; if (b.t <= 0) continue; const s = Math.min(1, b.t * 3); bitMesh.setMatrixAt(i, M4.compose(V1.set(b.x, b.y, b.z), Q1.setFromEuler(E1.set(0, YAW + Math.sin(b.a + b.t * 9) * 0.9, b.a + b.t * 6)), V2.setScalar(s))); bitMesh.setColorAt(i++, b.c); } while (bits.length && bits[0].t <= 0) bits.shift(); bitMesh.count = i; bitMesh.instanceMatrix.needsUpdate = true; bitMesh.instanceColor.needsUpdate = true; }
const PUFFS = 240, puffs = [], puffGeo = new T.BufferGeometry(), PA = { position: [3], c: [4], s: [2] }; for (const n in PA) { const a = new T.BufferAttribute(new Float32Array(PUFFS * PA[n][0]), PA[n][0]); a.setUsage(T.DynamicDrawUsage); puffGeo.setAttribute(n, a); PA[n] = a; }
const puffMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { k: { value: 1 } },
  vertexShader: 'attribute vec4 c;attribute vec2 s;varying vec4 q;varying float g;uniform float k;void main(){q=c;g=s.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=s.x*k/-m.z;}',
  fragmentShader: 'varying vec4 q;varying float g;void main(){float a=q.a*(1.-smoothstep(.1,1.,length(gl_PointCoord-.5)*2.));if(a<.004)discard;gl_FragColor=vec4(q.rgb*a,a*(1.-g));}' });   // g=1 で光(加算)、0 で煙
{ const p = new T.Points(puffGeo, puffMat); p.frustumCulled = false; p.renderOrder = 5; scene.add(p); }
function puff(x, y, z, o) { if (puffs.length >= PUFFS) puffs.shift(); puffs.push({ x, y, z, vx: 0, vy: 0, vz: 0, fall: 0, life: 1, s0: 0.3, s1: 1, a: 0.5, c: [1, 1, 1], g: 0, t: 0, ...o }); }
function snowPuff(x, y, n = 12) { for (let i = 0; i < n; i++) { const a = Math.random() * PI, v = 0.8 + Math.random() * 2.6; puff(x, y, 0.3, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, fall: 3, life: 0.5 + Math.random() * 0.4, s0: 0.35, s1: 1.1, a: 0.85, c: [0.93, 0.96, 1] }); } }
function drawPuffs(dt) { let i = 0; for (const p of puffs) { p.t += dt; const u = p.t / p.life; if (u >= 1) continue; p.vy -= p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; PA.position.setXYZ(i, p.x, p.y, p.z); PA.c.setXYZW(i, p.c[0], p.c[1], p.c[2], p.a * Math.min(1, u * 6) * (1 - u)); PA.s.setXY(i++, mix(p.s0, p.s1, Math.sqrt(u)), p.g); }
  for (let j = puffs.length - 1; j >= 0; j--) if (puffs[j].t >= puffs[j].life) puffs.splice(j, 1); puffGeo.setDrawRange(0, i); for (const n in PA) PA[n].needsUpdate = true; }
const snowMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 }, t: { value: 0 }, at: { value: V(0, 0, 0) }, size: { value: V(50, 30, 24) } },   // 箱の中で降り、はみ出たら反対側へ。位置の計算はGPUまかせ
  vertexShader: `attribute vec4 a;uniform float k,t;uniform vec3 at,size;varying float o;void main(){vec3 p=a.xyz*size+vec3(-.9-a.w*.8,-1.5-a.w*1.3,0.)*t;p.x+=sin(t*(.7+a.w)+a.w*50.)*.35;p=mod(p-at+size*.5,size)-size*.5;
   vec3 e=1.-abs(p)/size*2.;o=smoothstep(0.,.12,min(e.x,min(e.y,e.z)))*(.5+.5*fract(a.w*7.));vec4 m=modelViewMatrix*vec4(p+at,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.09+.13*fract(a.w*13.))*k/-m.z;}`,
  fragmentShader: 'varying float o;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.95,.97,1.,o*.9*(1.-smoothstep(.35,1.,d)));}' });
const snowGeo = new T.BufferGeometry(); { const R = rng(5), n = CONFIG.render.snow, a = []; for (let i = 0; i < n * 4; i++) a.push(R()); snowGeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); snowGeo.setAttribute('a', new T.Float32BufferAttribute(a, 4)); const p = new T.Points(snowGeo, snowMat); p.frustumCulled = false; p.renderOrder = 6; scene.add(p); }

/* --- 落ちる道すじの点線(はじめの何回かだけ) --- */
const DOTS = 13, dots = new T.InstancedMesh(new T.SphereGeometry(0.115, 12, 8), new T.MeshBasicMaterial({ transparent: true, depthWrite: false }), DOTS); dots.frustumCulled = false; dots.renderOrder = 4; scene.add(dots); const guide = { top: 4, a: 0 };
function drawGuide(dt) {                         // 戻り値: いま落とせば入るなら true
  const on = mode === 'play' && !sim.dead && sim.hits < CONFIG.guide.hits, h = on && sim.houses.find(h => !h.got && h.x + h.w / 2 + CONFIG.chimney.grace > sim.x + sim.v * fallTime(h.top)), top = h ? h.top : guide.top || 4, T1 = fallTime(top);
  guide.top = top; guide.a = clamp(guide.a + (on ? 3 : -3) * dt); dots.visible = guide.a > 0; if (!dots.visible) return false;
  const good = !!h && sim.wait <= 0 && Math.abs(sim.x + sim.v * T1 - h.x) <= h.w / 2 + CONFIG.chimney.grace * 0.5;
  for (let i = 0; i < DOTS; i++) { const u = (i + (clock * 1.6) % 1) / DOTS, t = T1 * Math.sqrt(u), s = (good ? 1.35 : 0.9) * smooth(u * 8) * (i === DOTS - 1 ? 1 - (clock * 1.6) % 1 : 1); dots.setMatrixAt(i, M4.compose(V1.set(sim.x + sim.v * t, CONFIG.drop.height + 0.2 - CONFIG.drop.gravity * t * t / 2, 0), Q0, V2.setScalar(s))); }
  dots.instanceMatrix.needsUpdate = true; dots.material.color.set(good ? '#ffd23c' : '#ffffff'); dots.material.opacity = guide.a * (good ? 1 : 0.75); return good;
}

/* --- シロ: 表情・まばたき・視線は viewer.js の weights()/apply() と同じ式(トロッコ版から移植) --- */
const EYES = /^(blink|joy|squeeze|eye)/, BLEND = 0.12;  // 表情の切り替え 120ms
class Shiro {
  constructor(root) { this.root = root; this.M = []; this.B = {}; this.w = {}; this.gx = this.gy = 0; this.tgx = this.tgy = 0; this.k = 1; this.cur = '';
    root.traverse(o => { o.frustumCulled = false; if (o.morphTargetDictionary) this.M.push(o); if (o.isBone) this.B[o.name] = o; if (o.userData.expressions) this.X = o.userData.expressions; }); this.set('01'); }
  set(id) { if (id === this.cur) return; this.cur = id; this.from = { ...this.w }; this.to = this.X.find(x => x.name.startsWith(id)).weights; this.k = 0; }
  update(t, dt, pose = {}) {
    this.k = Math.min(1, this.k + dt / BLEND); const w = {}, k = this.k; let eyes = 0;
    for (const n of new Set([...Object.keys(this.from), ...Object.keys(this.to)])) { const v = mix(this.from[n] || 0, this.to[n] || 0, k); if (v) { w[n] = v; if (EYES.test(n)) eyes = Math.max(eyes, v); } }
    this.w = { ...w };
    const p = (t % 3.7) / 0.26, a = (p < 1 ? Math.sin(p * PI) : 0) * (1 - eyes);  // 目を使う表情ではまばたきしない
    for (const e of 'LR') { const q = Math.max(w['blink_' + e] || 0, a); w['blink_' + e] = q; w['blinkMid_' + e] = 4 * q * (1 - q); }
    const g = Math.min(1, dt * 9); this.gx += (this.tgx - this.gx) * g; this.gy += (this.tgy - this.gy) * g;
    const c = (1 - eyes) * (1 - Math.max(w.blink_L, w.blink_R));
    w.lookLeft = Math.max(0, this.gx) * c; w.lookRight = Math.max(0, -this.gx) * c; w.lookUp = Math.max(0, this.gy) * c; w.lookDown = Math.max(0, -this.gy) * c;
    for (const m of this.M) for (const n in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary[n]] = w[n] || 0;
    for (const n in this.B) { const q = pose[n] || [0, 0, 0]; this.B[n].rotation.set(...q.map(v => v * PI / 180)); }
    if (this.hat) this.hat.morphTargetInfluences[0] = 0.5 * Math.sin(t * 4.3) + 0.35 * Math.sin(t * 7.1 + 1);   // 帽子の先を風で揺らす
  }
}
let hero = null, bust = null;
/* 表情ウィンドウ: 別シーン・別カメラを別の描画先へ描き、角丸で重ねる(トロッコ版から移植。帽子が入るよう、写す範囲だけ上に広げた) */
const fScene = new T.Scene();
{ const c = document.createElement('canvas'); c.width = 256; c.height = 200; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 200), R = rng(17); g.addColorStop(0, '#5f86d8'); g.addColorStop(1, '#b9d2f7'); x.fillStyle = g; x.fillRect(0, 0, 256, 200); x.fillStyle = '#ffffffb0'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(R() * 256, R() * 200, 1.5 + R() * 3.2, 0, 7); x.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; fScene.background = t; }
const fCam = new T.PerspectiveCamera(18, 1.28, 0.05, 20); { const lo = 0.535, h = 0.56, d = h / 2 / Math.tan(9 * PI / 180), p = -5 * PI / 180, cy = lo + h / 2; fCam.position.set(0, cy + d * Math.sin(p), d * Math.cos(p)); fCam.lookAt(0, cy, 0); }  // 正面・5度下から
const rt = new T.WebGLRenderTarget(256, 200, { samples: 4, colorSpace: T.SRGBColorSpace });
const oScene = new T.Scene(), oCam = new T.OrthographicCamera(0, 1, 1, 0, -1, 1);
const quad = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { m: { value: rt.texture }, s: { value: new T.Vector2(1, 1) }, r: { value: 18 } },
  vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 p;uniform sampler2D m;uniform vec2 s;uniform float r;void main(){vec2 q=abs(p-.5)*s-s*.5+r;float d=length(max(q,0.))-r;gl_FragColor=vec4(texture2D(m,p).rgb,1.-smoothstep(-.7,.7,d));
#include <colorspace_fragment>
}` })); oScene.add(quad);

/* --- 画面の大きさとカメラ --- */
let W = 1, H = 1, edge = 0, faceBottom = 0, cut = true;   // edge, faceBottom: 表情ウィンドウの右端と下端 / cut: 次のコマでカメラをすぐ合わせる
const view = { vh: 12, sx: -0.3, ay: 6, ax: 0 }, HEAD = 11.55;   // HEAD: 帽子の先までの高さ
function resize() {
  W = innerWidth; H = innerHeight; r.setPixelRatio(pr); r.setSize(W, H, false); cam.aspect = W / H; sky.material.uniforms.asp.value = W / H;
  const f = $('#face').getBoundingClientRect(); edge = f.right; faceBottom = f.bottom; oCam.right = W; oCam.top = H; oCam.updateProjectionMatrix();
  quad.scale.set(f.width, f.height, 1); quad.position.set(f.left + f.width / 2, H - f.top - f.height / 2, 0); quad.material.uniforms.s.value.set(f.width, f.height);
  rt.setSize(Math.round(f.width * pr), Math.round(f.height * pr)); fCam.aspect = f.width / f.height; fCam.updateProjectionMatrix(); faceT = 0; cut = true;
  puffMat.uniforms.k.value = snowMat.uniforms.k.value = H * pr / (2 * TV); twinkle.uniforms.px.value = pr;
  const wide = W > H, far = framing(W, H, edge, CONFIG.speed.max).vh; for (const m of land.children) m.userData.front.visible = !wide; sky.material.uniforms.moon.value.set(wide ? 0.935 : 0.76, wide ? 0.6 : 0.79, wide ? 0.08 : 0.045); snowMat.uniforms.size.value.set(far * W / H * 1.7 + 10, far * 1.3 + 4, 26);
}
addEventListener('resize', resize);
let shake = 0;
function aim(dt) {
  const play = mode === 'play' || mode === 'result', wide = W > H, f = framing(W, H, edge, play ? sim.v : 0), k = cut ? 1 : 1 - Math.exp(-dt * 2.4); cut = false;
  const vh = play ? f.vh : wide ? CAM.titleHeight : Math.max(17, 9.6 * H / W), sx = play ? f.sx : wide ? -0.5 : -0.1, ay = play ? HEAD + (vh - CAM.minHeight) * CAM.topShare - vh / 2 : 9.3 + vh * 0.2;
  view.vh = mix(view.vh, vh, k); view.sx = mix(view.sx, sx, k); view.ay = mix(view.ay, ay, k); view.ax = sim.x - f.reach(view.sx) * view.vh;
  shake = Math.max(0, shake - dt); const d = view.vh / (2 * TV), sk = Math.sin(clock * 70) * shake * CAM.shake;
  cam.position.set(view.ax + Math.sin(YAW) * d * Math.cos(PITCH), view.ay + d * Math.sin(PITCH) + sk, Math.cos(YAW) * d * Math.cos(PITCH)); cam.near = Math.max(1, d - 45); cam.far = d + 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // 遠景: 地面の奥の縁(画面の中央)に、平らな絵の y=0 を合わせる
  const hor = V1.set(view.ax, 0.2, -8.6).project(cam).y, hw = view.vh * W / H / 2; bgCam.left = -hw; bgCam.right = hw; bgCam.bottom = -(hor + 1) / 2 * view.vh; bgCam.top = bgCam.bottom + view.vh; bgCam.updateProjectionMatrix(); sky.material.uniforms.hor.value = (hor + 1) / 2; twinkle.uniforms.t.value = clock;
  for (const L of LAYERS) L.box.position.x = -hw - ((sim.x * L.speed) % L.tile);
  land.children.forEach((m, i) => m.position.x = (Math.floor((view.ax - 34) / LAND) + i) * LAND);
  snowMat.uniforms.at.value.set(view.ax, view.ay, 0); snowMat.uniforms.t.value = clock;
}

/* --- 音(BGMも効果音もWebAudioで合成。音声ファイルは使わない) --- */
const Snd = (() => {
  let ac, out, bgm, muted = store.get('mute') === '1', on = false, song = null, src = null;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12), SR = 44100, K = CONFIG.sound;
  function tone(f, t, d, { type = 'triangle', v = 0.2, to = 0, dst } = {}) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(dst || out); o.start(t); o.stop(t + d + 0.02); }
  const nb = {};                                 // 雑音の波形は長さごとに1回だけ作って使い回す
  function noiseBuf(d) { if (nb[d]) return nb[d]; const n = Math.floor(SR * d), b = ac.createBuffer(1, n, SR), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n); return nb[d] = b; }
  function noise(t, d, v, fq, dst, type = 'bandpass') { const b = noiseBuf(d), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = type; f.frequency.value = fq; g.gain.value = v; s.connect(f).connect(g).connect(dst || out); s.start(t); }
  const bell = (n, t, d, v) => { const f = hz(n); tone(f, t, d, { type: 'sine', v }); tone(f * 2.76, t, d * 0.55, { type: 'sine', v: v * 0.4 }); tone(f * 5.4, t, d * 0.25, { type: 'sine', v: v * 0.18 }); };   // 鐘の音: 整数倍でない倍音を重ねる
  /* BGM: 「ジングルベル」(J.ピアポント作、1857年。著作権は切れている)。音名と拍数(省略=1)の譜面を、矩形波・三角波・雑音で鳴らす。
     準備中に1周ぶんを録っておき、そのままくり返す。遊んでいる間は合成しないので、動きが重くなっても曲は乱れない */
  const SCORE = [                                // [メロディ, 1小節ごとの和音]。サビ → 歌い出し、の32小節で1周
    ['E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4', 'C C C C F C D G C C C C F C G C'],
    ['G4 E5 D5 C5 G4:3 G4:.5 G4:.5 G4 E5 D5 C5 A4:4 A4 F5 E5 D5 B4:4 G5 G5 F5 D5 E5:4 G4 E5 D5 C5 G4:4 G4 E5 D5 C5 A4:3 A4 A4 F5 E5 D5 G5 G5 G5 G5 A5 G5 F5 D5 C5:2 G5:2', 'C C C F F G G C C C C F F C G C'],
  ], CHORD = { C: [48, 55, 60, 64, 67], F: [41, 48, 60, 65, 69], G: [43, 50, 59, 62, 67], D: [50, 45, 60, 62, 66] }, NAME = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };   // 和音: [低音, 低音の5度, 上3つ]
  const notes = (str, b) => str.split(' ').map(q => { const [n, d = 1] = q.split(':'), e = { n: 12 * (+n[1] + 1) + NAME[n[0]], b, d: +d }; b += +d; return e; });
  async function record() {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, q = 60 / K.tempo, lead = [], bars = [], PART = 2;
    for (const [tune, chords] of SCORE) { lead.push(...notes(tune, bars.length * 4)); bars.push(...chords.split(' ')); }
    const len = Math.round(bars.length * 4 * q * SR), d = new Float32Array(len); let buf, peak = 0;
    for (let s = 0; s < bars.length; s += PART) {   // 2小節ずつ録って貼り合わせる。一度に全部を録るより、ずっと早く終わる
      const from = Math.floor(s * 4 * q * SR), T0 = from / SR, c = new OC(1, Math.round((PART * 4 * q + 0.7) * SR), SR), live = ac;
      const mixer = c.createGain(), soft = c.createBiquadFilter(), echo = c.createDelay(1), back = c.createGain(), lfo = c.createOscillator(), wob = c.createGain(); soft.type = 'lowpass'; soft.frequency.value = 5200; echo.delayTime.value = q * 0.75; back.gain.value = 0.2; mixer.connect(soft).connect(c.destination); echo.connect(back).connect(mixer); lfo.frequency.value = 5.5; wob.gain.value = 7; lfo.connect(wob); lfo.start();
      const pulse = duty => { const re = new Float32Array(32); for (let i = 1; i < 32; i++) re[i] = 2 / (i * PI) * Math.sin(i * PI * duty); return c.createPeriodicWave(re, new Float32Array(32)); }, fat = pulse(0.25), thin = pulse(0.125);
      const play = (wave, n, t, d, v, to) => { const o = c.createOscillator(), g = c.createGain(); typeof wave === 'string' ? o.type = wave : o.setPeriodicWave(wave); o.frequency.value = hz(n); if (wave === fat) wob.connect(o.detune); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.setTargetAtTime(v * 0.55, t + 0.02, 0.09); g.gain.setTargetAtTime(0, t + d * 0.86, 0.018); o.connect(g).connect(mixer); if (to) g.connect(to); o.start(t); o.stop(t + d + 0.1); };
      ac = c;                                    // noise() を録音先でも使うため、いったん差し替える
      try {
        for (const e of lead) if (e.b >= s * 4 && e.b < (s + PART) * 4) play(fat, e.n, e.b * q - T0, e.d * q, 0.3, echo);
        bars.slice(s, s + PART).forEach((name, i) => { const h = CHORD[name], t0 = (s + i) * 4 * q - T0;
          for (let b = 0; b < 4; b++) { const t = t0 + b * q; if (b % 2 === 0) play('triangle', h[b ? 1 : 0], t, q * 0.8, 0.42); else for (const n of h.slice(2)) play(thin, n, t, q * 0.42, 0.085);
            for (const [u, v] of [[0, 0.34], [0.5, 0.17]]) noise(t + u * q, 0.09, v * (b % 2 ? 1.25 : 0.9), 8200, mixer, 'highpass');   // そりの鈴
            play(thin, h[2 + (b * 2 + 1) % 3] + 12, t + q * 0.5, q * 0.3, 0.045); if (b % 2) noise(t, 0.12, 0.2, 1900, mixer); } });
      } finally { ac = live; }
      const done = c.startRendering(), a = (done && done.then ? await done : await new Promise(ok => c.oncomplete = e => ok(e.renderedBuffer))).getChannelData(0); buf ||= c.createBuffer(1, len, SR);
      for (let i = 0; i < a.length; i++) d[(from + i) % len] += a[i];   // 余韻は次の小節へ、曲の終わりの余韻は頭へ重ねる(つなぎ目が切れない)
    }
    for (const v of d) peak = Math.max(peak, Math.abs(v)); const w = buf.getChannelData(0); for (let i = 0; i < len; i++) w[i] = d[i] * 0.9 / peak;
    song = buf; if (on && !src) startSong(K.bgmFadeIn);   // 間に合わなかったとき: 用意ができ次第フェードイン
  }
  function startSong(fade) { stopSong(); if (!ac || !song) return; const t = ac.currentTime, g = ac.createGain(), n = ac.createBufferSource(); n.buffer = song; n.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + fade); n.connect(g).connect(bgm); n.start(t); src = { n, g }; }
  function stopSong() { if (!src) return; const { n, g } = src, t = ac.currentTime; src = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.04); n.stop(t + 0.3); }
  const UP = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  const S = {                                    // 効果音。命中の鐘はBGMと同じハ長調で、コンボが続くほど高くなる
    drop: t => { tone(1050, t, 0.34, { to: 330, v: 0.17 }); noise(t, 0.12, 0.3, 1500); },
    hit: (t, n = 1) => { const b = 72 + UP[Math.min(n, 10) - 1]; [0, 4, 7].forEach((k, i) => bell(b + k, t + i * 0.055, 0.7, 0.15)); noise(t, 0.09, 0.22, 7600, 0, 'highpass'); },
    gold: t => { [72, 76, 79, 84, 88, 91].forEach((n, i) => bell(n, t + i * 0.06, 0.9, 0.14)); noise(t, 0.35, 0.22, 7000, 0, 'highpass'); },
    shine: t => { [96, 100, 103].forEach((n, i) => tone(hz(n), t + i * 0.05, 0.22, { type: 'sine', v: 0.07 })); },
    miss: t => { noise(t, 0.25, 0.8, 340); tone(233, t + 0.03, 0.2, { type: 'square', to: 208, v: 0.075 }); tone(185, t + 0.21, 0.4, { type: 'square', to: 131, v: 0.075 }); },
    over: t => [67, 64, 60, 55].forEach((n, i) => tone(hz(n), t + 0.25 + i * 0.2, 0.36, { v: 0.22 })),
  };
  return {
    record: () => record().catch(e => { console.warn('BGMなしで続けます', e); }),
    unlock() { try { if (!ac) { ac = new (window.AudioContext || webkitAudioContext)(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); bgm = ac.createGain(); bgm.gain.value = K.bgm; out.gain.value = muted ? 0 : 0.8; bgm.connect(out); out.connect(c).connect(ac.destination); } if (ac.state !== 'running' && !document.hidden) ac.resume(); } catch {} },
    play(n, a) { if (ac && ac.state === 'running' && !muted) S[n](ac.currentTime, a); },
    warm(names = Object.keys(S), a = 1) { if (ac || !window.OfflineAudioContext) return; const c = ac = new OfflineAudioContext(1, SR * 1.5, SR); try { out = bgm = ac.createGain(); out.connect(ac.destination); for (const n of names) S[n](0.01, a); return c.startRendering().catch(() => {}); } catch {} finally { ac = out = bgm = undefined; } },
    music(v) { on = v; if (v) startSong(0.02); else stopSong(); }, get bgm() { return { ready: !!song, playing: !!src, sec: song ? song.duration : 0, wave: song }; }, suspend() { ac && ac.suspend(); },
    toggle() { muted = !muted; store.set('mute', muted ? '1' : '0'); if (out) out.gain.value = muted ? 0 : 0.8; return muted; }, get muted() { return muted; }, get state() { return ac ? ac.state : 'none'; }, S,
  };
})();
const muteUI = () => { $('#mute').innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/>' + (Snd.muted ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path fill="none" d="M15.5 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>') + '</svg>'; $('#mute').setAttribute('aria-pressed', Snd.muted); $('#mute').setAttribute('aria-label', Snd.muted ? '音を出す' : '音を消す'); };
muteUI(); $('#mute').onclick = () => { wake(); Snd.toggle(); muteUI(); $('#mute').blur(); };

/* --- 進行 --- */
let sim = createSim(Math.random, true), mode = 'loading', paused = false, best = +store.get('best') || 0, acc = 0, faceT = 0, fdt = 0, clock = 0, resT = 0, lastS = -1;
let react = { id: '', until: 0 }, after = null;  // いま見せている反応の表情 / そのあとに見せる反応
const views = new Map(), gifts = new Map(), into = [], lost = [], lift = { y: 0, v: 0 }, hop = { y: 0, v: 0 };
const hearts = $('#hearts'); hearts.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 21C3 14 2 10 2 7.500A5 5 0 0112 6a5 5 0 0110 1.500C22 10 21 14 12 21z"/></svg>'.repeat(CONFIG.life.hearts);
function heartsUI() { [...hearts.children].forEach((h, i) => h.classList.toggle('off', i >= sim.hearts)); hearts.setAttribute('aria-label', 'ハート ' + sim.hearts); }
const bestUI = () => $('#tbest').textContent = best ? '自己ベスト ' + best.toLocaleString() : '';
bestUI(); $('#hud').style.visibility = 'hidden';
if (!mobile) { $('#how').innerHTML = 'えんとつの 少し手前で クリック！（スペースキーでもOK）<br>プレゼントを おとして とどけよう'; $('#pause .s').textContent = 'クリックでつづける'; }
function screenOf(x, y, z = 0) { V1.set(x, y, z).project(cam); return [(V1.x + 1) / 2 * W, (1 - V1.y) / 2 * H]; }
function pop(html, cls, x, y) { const e = document.createElement('div'), [a, b] = screenOf(x, y); e.className = 'pop ' + cls; e.innerHTML = html; e.onanimationend = () => e.remove(); $('#pops').append(e);
  const w = e.offsetWidth / 2 + 8, v = clamp(b, 40, H - 40); e.style.left = clamp(a, w + (v < faceBottom + 40 ? edge : 0), W - w) + 'px'; e.style.top = v + 'px'; }   // 表情ウィンドウには重ねない
function frameFx(c) { const f = $('#face'); f.className = c; clearTimeout(frameFx.t); frameFx.t = setTimeout(() => f.className = '', 700); }
function clearWorld() { for (const v of views.values()) scene.remove(v.g); views.clear(); for (const m of gifts.values()) scene.remove(m); gifts.clear(); for (const q of [...into, ...lost]) scene.remove(q.m); into.length = lost.length = bits.length = puffs.length = 0; $('#pops').innerHTML = ''; }
function start() { clearWorld(); sim = createSim(); mode = 'play'; acc = 0; react = { id: '', until: 0 }; after = null; lastS = -1; $('#title').hidden = $('#result').hidden = true; $('#hud').style.visibility = ''; heartsUI(); Snd.music(true); }
// 反応の表情。がーん(外し)の約1秒は途中でさえぎらず、その間に起きたことは、すぐあとに見せる(落下直後の「集中」は、まだ落ちている間だけ)
function feel(id, sec) {
  if (react.id === FACE.miss && react.until > clock && id !== FACE.miss) { after = { id, end: clock + sec, sec: id === FACE.drop ? 0 : sec }; return; }
  react = { id, until: clock + sec }; after = null;
}
function finish() {
  mode = 'result'; resT = clock; const nb = sim.score > best; if (nb) { best = sim.score; store.set('best', best); bestUI(); }
  const k = rankOf(sim.score); $('#rank').textContent = k; $('#rank').setAttribute('aria-label', 'ランク' + k); $('#rscore').textContent = sim.score.toLocaleString() + ' 点'; $('#rbest').textContent = nb ? '自己ベスト更新！' : '自己ベスト ' + best.toLocaleString();
  $('#rdist').textContent = sim.dist.toLocaleString() + ' m'; $('#rhits').textContent = sim.hits + ' 回'; $('#rcombo').textContent = sim.maxCombo;
  $('#post').href = 'https://x.com/intent/post?text=' + encodeURIComponent(shareText(sim)); bust.set(FACE['rank' + k]); $('#result').hidden = false; $('#hud').style.visibility = 'hidden'; if (!mobile) $('#again').focus({ preventScroll: true });   // PCではスペースやEnterでも、もう一度
}
$('#again').onclick = () => { if (clock - resT > CONFIG.life.againWait) start(); };

/* --- 入力: タップ / クリック / スペース。操作は「落とす」だけ --- */
function wake() { if (!paused) Snd.unlock(); }   // 一時停止中は、タップで再開するまで音も止めておく
function down() { if (paused) { paused = false; $('#pause').hidden = true; Snd.unlock(); return; } Snd.unlock(); if (mode === 'title') start(); else if (mode === 'play') sim.drop(); }
addEventListener('pointerdown', e => { if (e.target.closest('button,a,#result') || e.button > 0) return; down(); }); addEventListener('pointerup', wake);
addEventListener('keydown', e => { if (e.code !== 'Space') return; if (e.target.closest?.('button,a')) return; e.preventDefault(); if (!e.repeat) down(); });
for (const n of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') { paused = true; $('#pause').hidden = false; } Snd.suspend(); } else if (Snd.state !== 'none') wake(); });

/* --- 家1軒の見た目(家、煙突、右どなりまでのすき間の飾り) --- */
function houseView(h, next) {
  const p = houseParts(h.kind, h.look % PALS.length), g = new T.Group(), home = new T.Group(), lights = new T.Group(), c = new T.Group(), R = rng(h.look + 7); home.position.x = h.cx; c.position.set(h.x, h.top, 0);
  lights.add(mesh(p.bulb, flat), mesh(p.bhalo, haloMat, 3)); lights.visible = false; home.add(mesh(p.shade, shadeMat, 1), mesh(p.body, lit), mesh(p.glow, flat), mesh(p.halo, haloMat, 3), lights); c.add(mesh(chimneyGeo(h.size, h.gold), h.gold ? gild : lit)); g.add(home, c);
  if (h.gold) { if (!propCache.goldHalo) { const k = new Kit(); k.put(HALO, '#c08428', at(0, 0, 0, 5.4, 5.4, 1)); k.put(HALO, '#8a5a18', at(0, -0.2, 0.9, 2.8, 2.8, 1)); propCache.goldHalo = k.geo(); } const m = mesh(propCache.goldHalo, haloMat, 3); m.position.z = -0.9; c.add(m); }
  const a = h.cx + h.bw / 2 + 0.2, L = next ? next.cx - next.bw / 2 - 0.2 - a : 0, n = Math.min(5, Math.floor(L / 1.5)), back = ['tree', 'tree', 'xmas'], frontRow = ['lamp', 'snowman', 'fence', 'mound', 'lamp'];
  for (let i = 0; i < n; i++) { const x = a + (i + 0.5) * L / n + (R() - 0.5) * 0.4, behind = i % 2 === 0, q = prop(behind ? back[Math.floor(R() * 3)] : frontRow[Math.floor(R() * 5)]); q.position.set(x, 0, behind ? -2.3 - R() * 1.4 : 2 + R() * 0.6); if (behind) q.scale.setScalar(0.85 + R() * 0.4); g.add(q); }
  scene.add(g); return { g, home, lights, c, smoke: R() * 0.4, bump: 0, glint: 0 };
}

const WORDS = [[10, 'ミラクル！'], [5, 'さいこう！'], [3, 'すごい！'], [2, 'いいね！'], [1, 'ナイス！']], CONFETTI = ['#ffd24a', '#ff6b6b', '#7be0a0', '#7fc4ff', '#ffffff'];
function events() {
  const live = !sim.demo;
  for (const e of sim.ev.splice(0)) {
    const g = e.g, m = g && gifts.get(g);
    if (e.type === 'drop') { const q = mesh(giftOf(g.id), giftMat); gifts.set(g, q); scene.add(q); lift.v += 1.6; tray.open = 1; if (live) { Snd.play('drop'); feel(FACE.drop, CONFIG.face.drop); } }
    else if (e.type === 'hit' || e.type === 'late') {
      const h = e.h, v = views.get(h); gifts.delete(g); if (m) into.push({ m, h, dx: e.dx, t: 0 }); if (v) { v.bump = 1; v.lights.visible = true; } burst(h.x, h.top + 0.2, h.gold ? 34 : 18, h.gold ? ['#ffe27a', '#ffc531', '#fff6d0'] : CONFETTI, h.gold ? 1.25 : 1); hop.v += 3.2;
      if (live && e.type === 'hit') { Snd.play(h.gold ? 'gold' : 'hit', e.combo); const word = WORDS.find(w => e.combo >= w[0])[1]; pop(`${h.gold ? '金のえんとつ！' : word}<small>${e.mul > 1 ? '×' + e.mul + ' ' : ''}+${e.pt.toLocaleString()}</small>`, h.gold ? 'gold' : e.combo > 1 ? 'streak' : '', h.x, h.top + 1.7); feel(e.combo > 1 ? FACE.streak : FACE.hit, CONFIG.face.hit); frameFx('good'); }
    } else if (e.type === 'miss' || e.type === 'lost') {
      gifts.delete(g); if (m) lost.push({ m, vx: e.why === 'rim' ? (g.x < (e.h || g).x ? -2.4 : 2.4) : g.vx * 0.3, vy: e.why === 'rim' ? 4.5 : 3, t: 0 }); snowPuff(g.x, g.y + 0.15);
      if (e.type === 'miss') { Snd.play('miss'); shake = 0.3; heartsUI(); pop(e.why === 'rim' ? 'おしい！' : 'はずれ…', 'miss', g.x, g.y + 1.5); feel(FACE.miss, CONFIG.face.miss); frameFx('bad'); }
    } else if (e.type === 'over') { Snd.music(false); Snd.play('over'); heartsUI(); }
  }
}
function faceState() {
  if (mode === 'result') return FACE['rank' + rankOf(sim.score)];
  if (mode !== 'play') return FACE.run;
  if (after && react.until <= clock) { react = { id: after.id, until: Math.max(after.end, clock + after.sec) }; after = null; }
  if (react.until > clock) return react.id;      // 反応(外し・命中・連続命中・落下直後)が最優先
  if (sim.dead) return FACE.over;
  if (sim.hearts === 1) return FACE.pinch;
  return sim.combo >= CONFIG.face.smugCombo ? FACE.combo : FACE.run;
}
const spring = (s, dt, k = 90, c = 9) => { s.v += (-s.y * k - s.v * c) * dt; s.y += s.v * dt; };
function draw(dt) {
  aim(dt); const px = sim.x, live = mode === 'play', y0 = CONFIG.drop.height;
  // ソリ
  spring(lift, dt); spring(hop, dt, 120, 8); const sink = sim.dead ? smooth(sim.deadT / 2) : 0, bob = Math.sin(clock * 1.7) * 0.09 + lift.y - sink * 0.7;
  rider.position.set(px + RIDE.x, y0 + RIDE.y + bob, RIDE.z); rider.rotation.z = Math.sin(clock * 1.3 + 1) * 0.022 + lift.v * 0.012 - sink * 0.09; tray.open = Math.max(0, (tray.open || 0) - dt * 3.2); tray.rotation.x = 1.25 * smooth(tray.open * 1.6);
  const w = clamp(1 - sim.wait / 0.22); ready.visible = !sim.dead && w > 0 && mode !== 'loading' && mode !== 'result'; if (ready.visible) { ready.geometry = giftOf(sim.drops); ready.scale.setScalar(smooth(w) * (1 + 0.25 * Math.sin(w * PI))); ready.position.set(px, y0 + CONFIG.drop.size / 2 + bob, 0); ready.rotation.z = rider.rotation.z; }
  if (dt && Math.random() < dt * 26) puff(px + RIDE.x - 2 + Math.random() * 0.5, rider.position.y + 0.1 + Math.random() * 1.2, RIDE.z + (Math.random() - 0.5) * 1.8, { vx: sim.v * 0.25, vy: (Math.random() - 0.5) * 0.7, fall: 0.8, life: 0.7 + Math.random() * 0.7, s0: 0.3, s1: 0.06, a: 0.95, c: [1, 0.86, 0.45], g: 1 });
  // 家
  const lo = view.ax - view.vh * 2.2 * Math.max(1, W / H * 0.7), hi = view.ax + view.vh * Math.max(0.75, W / H * 0.75) + 6;
  sim.houses.forEach((h, i) => {
    let v = views.get(h); if (!v) { if (h.x < hi && h.x > lo) { v = houseView(h, sim.houses[i + 1]); views.set(h, v); } else return; }
    v.bump = Math.max(0, v.bump - dt * 1.8); const q = v.bump, z = Math.sin((1 - q) * PI * 5) * q * q; v.c.position.y = h.top + z * 0.28; v.c.scale.set(1 + z * 0.1, 1, 1); v.home.scale.y = 1 + z * 0.035;
    if (dt && (v.smoke -= dt) < 0) { v.smoke = 0.3 + Math.random() * 0.25; puff(h.x + (Math.random() - 0.5) * h.w * 0.3, h.top + 0.2, -0.2, { vx: -0.35 - Math.random() * 0.4, vy: 0.8 + Math.random() * 0.4, life: 2.3, s0: 0.5, s1: 1.9, a: 0.3, c: h.gold ? [1, 0.88, 0.55] : [0.8, 0.84, 0.97] }); }
    if (h.gold && dt) { if ((v.glint -= dt) < 0) { v.glint = 0.11; const a = Math.random() * 6.28; puff(h.x + Math.cos(a) * h.w * 0.7, h.top - 0.7 + Math.sin(a) * 1.1, 0.9, { vy: 0.5, life: 0.6, s0: 0.42, s1: 0.05, a: 1, c: [1, 0.95, 0.6], g: 1 }); } if (live && !h.told && screenOf(h.x, h.top)[0] < W) { h.told = true; Snd.play('shine'); } }
  });
  for (const [h, v] of views) if (h.x < lo - 6 || !sim.houses.includes(h)) { scene.remove(v.g); views.delete(h); }
  // プレゼント: 落下中 / 煙突に入る(ふちに乗ったものは、ころんと中へ) / 外れて転がる
  for (const [g, m] of gifts) { m.position.set(g.x, g.y + CONFIG.drop.size / 2, 0); m.rotation.set(0, g.t * 1.2, Math.sin(g.t * 8 + g.id) * 0.2); if (dt && Math.random() < dt * 40) puff(g.x + (Math.random() - 0.5) * 0.5, g.y + 0.6, 0.1, { vx: g.vx * 0.7, vy: -1, life: 0.45, s0: 0.24, s1: 0.04, a: 0.8, c: [1, 0.95, 0.75], g: 1 }); }
  for (let i = into.length - 1; i >= 0; i--) { const q = into[i], far = Math.abs(q.dx) > q.h.w * 0.22, T1 = far ? 0.2 : 0.07; q.t += dt; const u = clamp(q.t / T1), d = Math.max(0, q.t - T1); q.m.position.set(q.h.x + q.dx * (1 - smooth(u)), q.h.top + CONFIG.drop.size / 2 + (far ? 1.6 * u * (1 - u) : -0.1 * u) - d * 9, 0); q.m.rotation.z = far ? -Math.sign(q.dx) * smooth(u) * 1.2 : q.m.rotation.z * 0.8; if (d > 0.16) { scene.remove(q.m); into.splice(i, 1); } }
  for (let i = lost.length - 1; i >= 0; i--) { const q = lost[i]; q.t += dt; q.vy -= 14 * dt; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += 1.6 * dt; q.m.rotation.z -= q.vx * dt * 1.6; q.m.scale.setScalar(clamp((1 - q.t) * 2.5)); if (q.t > 1) { scene.remove(q.m); lost.splice(i, 1); } }
  const good = drawGuide(dt); $('#now').classList.toggle('on', good); if (good) { const [a, b] = screenOf(px, y0 - 1.1); $('#now').style.left = a + 'px'; $('#now').style.top = b + 'px'; }
  drawBits(dt); drawPuffs(dt);
  // シロ。本体と表情ウィンドウは別々の個体で、表情も別々に切り替える
  if (hero) {
    const act = react.until > clock ? react.id : '', next = sim.houses.find(h => !h.got && h.x > px), near = live && next && next.x - px < 9, sw = Math.sin(clock * 2.6) * 1.3, wind = Math.sin(clock * 6) * 2.5;
    hero.root.position.y = 0.42 + Math.max(0, hop.y); hero.set(mode === 'result' ? bust.cur : sim.dead ? FACE.over : act === FACE.miss ? FACE.miss : act === FACE.hit || act === FACE.streak ? FACE.hit : FACE.run);
    hero.update(clock + 1.3, dt, { Spine: [0, 0, sw], Head: [act === FACE.drop ? 5 : 0, 0, sw], Ear_L: [0, 0, wind - 3], Ear_R: [0, 0, wind + 3] });
    faceT -= dt; bust.set(faceState()); fdt += dt;
    bust.tgx = near ? 0.5 : Math.sin(clock * 0.6) > 0.75 ? -0.5 : 0; bust.tgy = near ? -0.55 : 0;
    if (faceT <= 0) { faceT = Math.max(0, faceT + 1 / faceFps); bust.update(clock, fdt, { Chest: [0, 0, sw * 0.6], Head: [clamp(-lift.v, -3, 3), 0, sw], Ear_L: [0, 0, wind * 0.5], Ear_R: [0, 0, wind * 0.5] }); fdt = 0; r.setRenderTarget(rt); r.clear(); r.render(fScene, fCam); r.setRenderTarget(null); }
  }
  r.clear(); r.render(bg, bgCam); r.clearDepth(); r.render(scene, cam); if (hero) r.render(oScene, oCam);
}
function hud() { if (sim.score !== lastS) { lastS = sim.score; $('#score').textContent = sim.score.toLocaleString(); } const d = sim.dist + ' m'; if ($('#dist').textContent !== d) $('#dist').textContent = d; const c = sim.combo > 1 ? `${sim.combo}コンボ ×${Math.min(sim.combo, CONFIG.score.maxMul)}` : ''; if ($('#combo').textContent !== c) $('#combo').textContent = c; }

/* --- 重いときの自動軽量化: 解像度 → 表情ウィンドウの頻度と雪の数 → 本体側の毛を1本おきに(トロッコ版と同じ段取り) --- */
let quality = 0, qT = 0, qN = 0;
function adapt(raw) { if (raw > 0.25) return; qT += raw; if (++qN < 90) return; const fps = qN / qT; qT = qN = 0; if (fps <= CONFIG.render.lightBelow) degrade(); }
function degrade() {
  if (quality > 3) return; quality++;
  if (quality < 3) { pr = Math.max(1, pr * 0.75); resize(); } else if (quality === 3) { faceFps = 15; snowGeo.setDrawRange(0, CONFIG.render.snow >> 1); if (hero) thin(true); } else { pr = Math.max(0.75, pr * 0.8); resize(); }
}
// 毛を1本おきにしたデータは準備中に作っておき、ここでは差し替えるだけ
const sameVerts = (g, index) => { const n = new T.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(new T.BufferAttribute(index, 1)); return n; };
let fur = null;
function prepareThin(root) { root.traverse(o => { if (o.name !== 'FurStrands' || !o.geometry) return; const a = o.geometry.index.array, b = new Uint32Array(Math.floor(a.length / 18) * 9); for (let i = 0; i < b.length / 9; i++) b.set(a.subarray(i * 18, i * 18 + 9), i * 9); fur = { mesh: o, full: o.geometry, thin: sameVerts(o.geometry, b) }; }); }
function thin(on) { if (fur) fur.mesh.geometry = on ? fur.thin : fur.full; }

let prev = 0;
function loop(ms) {
  const raw = Math.min(1, (ms - prev) / 1000), dt = Math.min(0.05, raw); prev = ms;
  if (!paused) {
    clock += dt; acc += dt; while (acc >= DT) { sim.step(); acc -= DT; }
    events(); if (mode === 'play') hud();
    if (mode === 'play' && sim.dead && sim.deadT > CONFIG.life.overWait) finish();
    if (mode !== 'loading' && !document.hidden) adapt(raw);
  }
  draw(paused ? 0 : dt);
}

/* --- 読み込み: http(s) ならGLBを直接、file:// なら base64 の .js から(トロッコ版から移植) --- */
const FILE = 'assets/' + CONFIG.model.file, stats = { bytes: 0, warmMs: 0 };
const say = (word, p) => { const e = $('#start'); e.textContent = `${word} ${Math.round(p * 100)}%`; e.style.setProperty('--p', p * 100 + '%'); };
async function loadGLB() {
  if (location.protocol !== 'file:') {
    const q = await fetch(FILE + '.glb'); if (!q.ok) throw Error(FILE + '.glb ' + q.status);
    const n = +q.headers.get('content-length'); if (!q.body || !n) return q.arrayBuffer();
    const rd = q.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; say('読み込み中…', Math.min(1, got / n) * 0.6); } return new Blob(parts).arrayBuffer();
  }
  await new Promise((ok, ng) => { const e = document.createElement('script'); e.src = FILE + '.js'; e.onload = ok; e.onerror = () => ng(Error(FILE + '.js が見つかりません')); document.head.append(e); });
  const b = atob(window.GLB_lite), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); window.GLB_lite = null; return u.buffer;
}
const meshesOf = root => { const a = []; root.traverse(o => o.isSkinnedMesh && a.push(o)); return a; };
// ウィンドウ用の2体目。骨と表情は独立、頂点データは1体目と共有(メモリの節約)
function twin(root) {
  const c = root.clone(true), by = {}, src = meshesOf(root); c.traverse(o => { if (o.isBone) by[o.name] = o; });
  meshesOf(c).forEach((m, i) => { const k = src[i].skeleton; m.bind(new T.Skeleton(k.bones.map(b => by[b.name]), k.boneInverses), src[i].bindMatrix); }); return c;
}
// 顔アップに映らない面(胸より下、頭の後ろ半分、スカート)を描画対象から外す。顔のメッシュはそのまま
function cutBust(root) {
  root.updateMatrixWorld(true); const D = new T.Matrix4();
  for (const m of meshesOf(root)) {
    if (m.name === 'Skirt') { m.removeFromParent(); continue; } if (/^Face/.test(m.name)) continue;
    D.multiplyMatrices(m.skeleton.bones[0].matrixWorld, m.skeleton.boneInverses[0]);
    const p = m.geometry.attributes.position, ok = new Uint8Array(p.count), ix = m.geometry.index.array, u = m.name === 'FurStrands' ? 9 : 3, out = new Uint32Array(ix.length); let n = 0;
    for (let i = 0; i < p.count; i++) { V1.fromBufferAttribute(p, i).applyMatrix4(D); ok[i] = V1.y > CONFIG.model.bustMinY && V1.z > CONFIG.model.bustMinZ ? 1 : 0; }
    for (let i = 0; i < ix.length; i += u) { let k = 0; for (let j = 0; j < u; j++) k |= ok[ix[i + j]]; if (k) for (let j = 0; j < u; j++) out[n++] = ix[i + j]; }
    m.geometry = sameVerts(m.geometry, out.slice(0, n));
  }
}
const tris = root => meshesOf(root).reduce((a, m) => a + (m.visible ? m.geometry.index.count / 3 : 0), 0);

/* --- ウォームアップ: プレイ中に初めて出るものを、タイトルの裏で本番と同じ処理に通しておく。
       描いた直後に同じコマの中でタイトルの絵を描き直すので、画面には出ない(トロッコ版と同じ作法) --- */
async function warmup() {
  const t0 = performance.now(), frame = () => new Promise(requestAnimationFrame), real = sim, px4 = new Uint8Array(4), gl = r.getContext(); let done = 0;
  const kinds = Object.keys(CONFIG.houses), sizes = ['wide', 'normal', 'slim'], used = [...new Set(Object.values(FACE))], total = PALS.length + used.length + 6, tick = (n = 1) => say('じゅんび中…', 0.65 + 0.35 * Math.min(1, (done += n) / total));
  const stage = createSim(() => 0.5); stage.houses.length = 0; stage.last = makeHouse('low', 'wide', 4, 0, 1e6); stage.houses.push(stage.last); stage.hearts--;
  const backstage = f => { sim = stage; mode = 'play'; try { f(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4); } finally { sim = real; mode = 'loading'; faceT = 0; clearWorld(); cut = true; draw(0); } };
  // 1. 家(3種×配色)、煙突(3種×金)、飾り、プレゼント。形を作って一度描き、GPUへ送っておく
  for (let i = 0; i < PALS.length; i++) { for (const k of kinds) houseParts(k, i); await frame(); tick(); }
  backstage(() => { stage.houses.unshift(...PALS.flatMap((_, i) => kinds.map((k, j) => Object.assign(makeHouse(k, sizes[(i + j) % 3], 4.5, 0, -6 + (i * 3 + j) * 0.8), { gold: i % 2 === 0, look: i, id: 0 })))); stage.v = 6; draw(0); const g = new T.Group(); for (const n in PROPS) g.add(prop(n)); for (const q of giftGeo) g.add(mesh(q, giftMat)); for (const s of sizes) for (const q of [true, false]) g.add(mesh(chimneyGeo(s, q), q ? gild : lit)); scene.add(g); scene.traverse(o => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; o.userData.f = 1; } }); draw(0); scene.traverse(o => { if (o.userData.f) { o.frustumCulled = true; delete o.userData.f; } }); scene.remove(g); });
  if (r.compileAsync) await r.compileAsync(scene, cam); await frame(); tick();
  // 2. 音
  await Snd.warm(); tick();
  // 3. 演出: 落とす、命中、金、外れ、ゲームオーバー(表示・粒・音の処理・窓の枠)
  //    画面の部品(減ったハート、「いま！」)も、ブラウザが初めて描くときに時間がかかるので、ほぼ透明にして先に描かせておく
  const parts = [$('#pops'), $('#hud'), $('#now')]; prepareThin(hero.root); for (const e of parts) e.classList.add('warm'); $('#hud').style.visibility = '';
  backstage(() => { const h = Object.assign(makeHouse('mid', 'normal', 4.5, 0, 6), { look: 1 }), g = { id: 0, x: 3, y: 6, vx: 6, vy: -3, t: 0.4 }; stage.houses.unshift(h); draw(0); stage.ev.push({ type: 'drop', g }); events(); draw(0.016); stage.ev.push({ type: 'hit', g, h, dx: 0.6, pt: 100, mul: 2, combo: 2 }, { type: 'drop', g: { ...g } }); events(); stage.ev.push({ type: 'miss', g: { ...g }, why: 'rim' }, { type: 'over' }); events(); hud(); draw(0.016); draw(0.016); stage.houses.shift(); }); await frame(); await frame(); tick();
  // 4. 自動軽量化で使う「毛を減らした体」
  backstage(() => { thin(true); draw(0); thin(false); }); await frame(); tick();
  // 5. 使う表情すべてを、本体とウィンドウの両方で
  for (const id of used) { backstage(() => { for (const s of [hero, bust]) { s.set(id); s.update(0.5, 0.06); s.update(0.5, 1); } r.clear(); r.render(scene, cam); r.setRenderTarget(rt); r.clear(); r.render(fScene, fCam); r.setRenderTarget(null); }); await frame(); tick(); }
  // 後片づけ
  clearWorld(); for (const e of parts) e.classList.remove('warm'); $('#hud').style.visibility = 'hidden'; clearTimeout(frameFx.t); $('#face').className = ''; react = { id: '', until: 0 }; after = null; shake = lift.y = lift.v = hop.y = hop.v = 0; guide.a = 0; lastS = -1; qN = qT = 0; cut = true;
  for (const s of [hero, bust]) { s.set(FACE.run); s.update(0.5, 1); } heartsUI(); await frame(); tick(9); stats.warmMs = performance.now() - t0;
}
resize(); r.setAnimationLoop(loop);
(async () => {
  try {
    say('読み込み中…', 0); const song = Snd.record(), buf = await loadGLB(); stats.bytes = buf.byteLength; say('読み込み中…', 0.6); await MeshoptDecoder.ready;
    const loader = new T.GLTFLoader().setMeshoptDecoder(MeshoptDecoder), a = await new Promise((ok, ng) => loader.parse(buf, '', g => ok(g.scene), ng)), b = twin(a);
    say('じゅんび中…', 0.65); cutBust(b);
    a.scale.setScalar(CONFIG.model.scale); a.position.set(0.42, 0.42, 0); a.rotation.y = PI / 2 - 0.75; rider.add(a); hero = new Shiro(a); wearHat(hero);
    fScene.add(b); bust = new Shiro(b); wearHat(bust); await warmup();
    mode = 'title'; $('#start').textContent = PRESS + 'でスタート'; $('#start').classList.add('ready');
  } catch (e) { console.error(e); mode = 'loading'; $('#start').textContent = 'シロを読み込めませんでした'; $('#how').textContent = String(e.message || e); }
})();
window.SHIRO_SANTA = { CONFIG, FACE, dropX, fallTime, get sim() { return sim; }, get mode() { return mode; }, get paused() { return paused; }, get face() { return bust && bust.cur; }, get bust() { return bust; }, get hero() { return hero; }, get quality() { return quality; }, get tris() { return { hero: tris(hero.root), bust: tris(bust.root) }; }, stats, info: r.info, r, scene, cam, bg, bgCam, fScene, fCam, rider, view, screenOf, degrade, Snd, draw };
})();
