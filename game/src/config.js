// config.js — konstanta permainan, palet warna, dan daftar pembalap KART PANTAI.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2800;
export const WORLD_H = 2050;
export const TRACK_HALF = 96;          // setengah lebar aspal (px dunia)
export const TOTAL_LAPS = 3;
export const KART_COUNT = 8;

export const PALETTE = {
  seaDeep: '#0aa6c2', sea: '#17c3dd', seaFoam: '#e8fbff',
  sand: '#f7dd9a', sandDark: '#eec97c',
  grass: '#4fbf3a', grassDark: '#3aa52c', grassLight: '#6fd655',
  asphalt: '#3c4a63', asphaltDark: '#323f55',
  curbRed: '#e63b3b', curbWhite: '#ffffff',
  navy: '#0b2a5b', navyPanel: 'rgba(8,38,84,0.92)',
  gold: '#ffc400', orange: '#ff8a00', cyan: '#35d6ff',
  ink: '#10233f',
};

// Pembalap: pemain selalu indeks 0 (kuning, nomor 3 seperti konsep).
export const RACERS = [
  { name: 'Kiko',  color: '#ffc400', dark: '#d99a00', helmet: '#fff3c4', number: 3 },
  { name: 'Rara',  color: '#ef2b2b', dark: '#b81d1d', helmet: '#ffffff', number: 1 },
  { name: 'Bimo',  color: '#1e7bff', dark: '#1256b8', helmet: '#cfe8ff', number: 2 },
  { name: 'Sinta', color: '#37c91f', dark: '#268f14', helmet: '#e2ffd8', number: 4 },
  { name: 'Dodi',  color: '#9333ea', dark: '#6d21b8', helmet: '#f0dcff', number: 5 },
  { name: 'Maya',  color: '#ff7a1a', dark: '#c95a0d', helmet: '#ffe6cf', number: 6 },
  { name: 'Eko',   color: '#ff3d9a', dark: '#c22074', helmet: '#ffd9ec', number: 7 },
  { name: 'Tania', color: '#00c2b8', dark: '#008f88', helmet: '#d2fffa', number: 8 },
];

// Urutan slot grid start (indeks pembalap per slot, depan ke belakang).
export const GRID_ORDER = [1, 2, 0, 3, 4, 5, 6, 7];

export const DIFFICULTIES = [
  { id: 'santai', label: 'SANTAI', aiSpeed: 0.90, aiSkill: 0.75 },
  { id: 'cepat',  label: 'CEPAT',  aiSpeed: 0.985, aiSkill: 0.92 },
  { id: 'gila',   label: 'GILA',   aiSpeed: 1.045, aiSkill: 1.0 },
];

// RNG deterministik (mulberry32) agar dekorasi & screenshot stabil.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
