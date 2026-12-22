// track.js — geometri trek pantai: spline tertutup, garis start, shortcut papan,
// permukaan (aspal / papan / luar trek), dan pencarian progres balapan.
import { TRACK_HALF, clamp } from './config.js';

// Titik kontrol garis tengah trek (dunia 2800x2050). Start di lurus selatan,
// balapan berlawanan arah jarum jam: timur -> utara -> barat -> selatan.
const CONTROL = [
  [720, 1560], [1150, 1560], [1580, 1520], [1980, 1400],
  [2280, 1140], [2380, 820], [2260, 540], [1960, 420],
  [1640, 470], [1400, 640], [1150, 560], [900, 430],
  [640, 560], [500, 880], [540, 1240], [620, 1460],
];

// Shortcut papan kayu memotong tikungan kanan atas, menyeberangi kolam.
export const SHORTCUT = { ax: 2246, ay: 1064, bx: 2034, by: 506, half: 46 };

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sampel spline menjadi poligon rapat dengan panjang busur kumulatif.
export const SAMPLES = (() => {
  const pts = [];
  const per = 90;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  const n = pts.length;
  const samples = [];
  let len = 0;
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    if (i > 0) len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    const tx = nx - x, ty = ny - y;
    const tl = Math.hypot(tx, ty) || 1;
    samples.push({
      x, y, s: len,
      tx: tx / tl, ty: ty / tl,          // tangen (arah balapan)
      nx: -ty / tl, ny: tx / tl,         // normal kiri
      angle: Math.atan2(ty, tx), curve: 0,
    });
  }
  const total = len + Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]);
  // Kelengkungan: perubahan sudut tangen 220px ke depan (untuk AI & pengereman).
  for (let i = 0; i < n; i++) {
    const ahead = samples[(i + 48) % n];
    let d = ahead.angle - samples[i].angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = Math.abs(d);
  }
  samples.totalLength = total;
  return samples;
})();

export const TRACK_LENGTH = SAMPLES.totalLength;
const N = SAMPLES.length;

// Jarak busur garis start/finish (di lurus selatan, x=980).
export const START_S = (() => {
  let best = 0, bd = 1e18;
  for (let i = 0; i < N; i++) {
    const d = (SAMPLES[i].x - 980) ** 2 + (SAMPLES[i].y - 1560) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return SAMPLES[best].s;
})();

export function wrapS(s) {
  s %= TRACK_LENGTH;
  return s < 0 ? s + TRACK_LENGTH : s;
}

// Titik + arah pada jarak busur s (boleh di luar rentang, dibungkus).
export function pointAt(s, lateral = 0) {
  const w = wrapS(s);
  let lo = 0, hi = N - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].s <= w) lo = mid; else hi = mid - 1;
  }
  const a = SAMPLES[lo];
  const b = SAMPLES[(lo + 1) % N];
  const segLen = (lo === N - 1 ? TRACK_LENGTH : b.s) - a.s || 1;
  const t = clamp((w - a.s) / segLen, 0, 1);
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  return {
    x: x + a.nx * lateral, y: y + a.ny * lateral,
    cx: x, cy: y, tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    angle: a.angle, curve: a.curve, idx: lo,
  };
}

// Sampel terdekat dari (x,y), dicari di jendela sekitar tebakan indeks terakhir.
export function nearestSample(x, y, guessIdx = 0) {
  let best = guessIdx, bd = Infinity;
  for (let k = -70; k <= 70; k += 2) {
    const i = ((guessIdx + k) % N + N) % N;
    const d = (SAMPLES[i].x - x) ** 2 + (SAMPLES[i].y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  for (let k = -2; k <= 2; k++) {
    const i = ((best + k) % N + N) % N;
    const d = (SAMPLES[i].x - x) ** 2 + (SAMPLES[i].y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// Pencarian global (untuk penempatan awal / preset screenshot).
export function nearestSampleGlobal(x, y) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < N; i += 4) {
    const d = (SAMPLES[i].x - x) ** 2 + (SAMPLES[i].y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return nearestSample(x, y, best);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  const cx = ax + dx * t, cy = ay + dy * t;
  return { dist: Math.hypot(px - cx, py - cy), t, cx, cy };
}

// Permukaan di bawah titik: aspal, papan shortcut, atau luar trek (lambat).
export function surfaceAt(x, y, guessIdx = 0) {
  const idx = nearestSample(x, y, guessIdx);
  const sm = SAMPLES[idx];
  const dist = Math.hypot(x - sm.x, y - sm.y);
  const lateral = (x - sm.x) * sm.nx + (y - sm.y) * sm.ny;
  const sc = distToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay, SHORTCUT.bx, SHORTCUT.by);
  let type = 'off';
  if (dist <= TRACK_HALF) type = 'asphalt';
  else if (sc.dist <= SHORTCUT.half) type = 'plank';
  return { type, idx, s: sm.s, dist, lateral, sample: sm, shortcutDist: sc.dist, shortcutT: sc.t };
}

// Apakah titik cukup jauh dari aspal & shortcut untuk menempatkan dekorasi?
export function clearOfTrack(x, y, margin) {
  const idx = nearestSampleGlobal(x, y);
  const sm = SAMPLES[idx];
  if (Math.hypot(x - sm.x, y - sm.y) < TRACK_HALF + margin) return false;
  const sc = distToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay, SHORTCUT.bx, SHORTCUT.by);
  return sc.dist > SHORTCUT.half + margin;
}
