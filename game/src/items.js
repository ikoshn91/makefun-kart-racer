// items.js — item box, boost pad, dan lima item balapan dengan peluang comeback.
import { TRACK_HALF, clamp } from './config.js';
import { pointAt, surfaceAt, START_S, TRACK_LENGTH, SHORTCUT } from './track.js';

export const ITEMS = {
  turbo:   { name: 'TURBO',       desc: 'Ledakan kecepatan!' },
  kelapa:  { name: 'KELAPA',      desc: 'Lempar lurus, lawan spin!' },
  pisang:  { name: 'PISANG',      desc: 'Jatuhkan di belakang!' },
  bintang: { name: 'BINTANG LAUT', desc: 'Kebal + ngebut sesaat!' },
  petir:   { name: 'PETIR KECIL', desc: 'Semua lawan melambat!' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Peluang berbobot posisi: makin belakang, makin kuat itemnya (comeback).
export function rollItem(position, rng) {
  let table;
  if (position <= 2) table = [['pisang', 38], ['turbo', 30], ['kelapa', 32]];
  else if (position <= 5) table = [['turbo', 30], ['kelapa', 30], ['pisang', 20], ['bintang', 20]];
  else table = [['turbo', 26], ['bintang', 28], ['petir', 22], ['kelapa', 24]];
  let sum = 0;
  for (const [, w] of table) sum += w;
  let r = rng() * sum;
  for (const [key, w] of table) { r -= w; if (r <= 0) return key; }
  return 'turbo';
}

// Deretan item box melintang trek di empat titik + boost pad panah oranye.
export function createPickups() {
  const boxes = [];
  const rows = [START_S + 486, START_S + TRACK_LENGTH * 0.30, START_S + TRACK_LENGTH * 0.55, START_S + TRACK_LENGTH * 0.80];
  for (const s of rows) {
    for (const lateral of [-63, -21, 21, 63]) {
      const p = pointAt(s, lateral);
      boxes.push({ x: p.x, y: p.y, s, lateral, active: true, respawnT: 0, phase: (s + lateral) * 0.01 });
    }
  }
  const pads = [];
  const padDefs = [
    [START_S + 292, 0], [START_S + TRACK_LENGTH * 0.21, -42],
    [START_S + TRACK_LENGTH * 0.46, 42], [START_S + TRACK_LENGTH * 0.70, 0],
    [START_S + TRACK_LENGTH * 0.90, -42],
  ];
  for (const [s, lateral] of padDefs) {
    const p = pointAt(s, lateral);
    pads.push({ x: p.x, y: p.y, angle: p.angle, lastHit: {} });
  }
  // Pad hadiah di tengah shortcut papan (berisiko, menguntungkan).
  pads.push({
    x: (SHORTCUT.ax + SHORTCUT.bx) / 2, y: (SHORTCUT.ay + SHORTCUT.by) / 2,
    angle: Math.atan2(SHORTCUT.by - SHORTCUT.ay, SHORTCUT.bx - SHORTCUT.ax), lastHit: {},
  });
  return { boxes, pads };
}

export function hitKart(k, events, cause) {
  if (k.starT > 0 || k.spinT > 0 || k.finished) return false;
  k.spinT = 0.95;
  k.spinDir = (k.index % 2 === 0) ? 1 : -1;
  k.vx *= 0.22; k.vy *= 0.22;
  k.hitFlash = 0.35;
  k.boostT = 0;
  events.push({ type: 'hit', kart: k, cause });
  return true;
}

// Pakai item yang dipegang kart. Mengembalikan true bila terpakai.
export function useItem(state, k, events) {
  if (!k.item || k.spinT > 0 || k.finished) return false;
  const item = k.item;
  k.item = null;
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  if (item === 'turbo') {
    k.boostT = Math.max(k.boostT, 1.7);
    events.push({ type: 'boost', kart: k });
  } else if (item === 'kelapa') {
    state.shells.push({
      x: k.x + fx * 52, y: k.y + fy * 52,
      vx: fx * 640 + k.vx * 0.35, vy: fy * 640 + k.vy * 0.35,
      owner: k.index, life: 4.5, grace: 0.45, spin: 0, bounceCool: 0,
    });
    events.push({ type: 'throw', kart: k });
  } else if (item === 'pisang') {
    state.bananas.push({ x: k.x - fx * 54, y: k.y - fy * 54, owner: k.index, armT: 0.8, phase: k.index });
    events.push({ type: 'drop', kart: k });
  } else if (item === 'bintang') {
    k.starT = 4.2;
    k.boostT = Math.max(k.boostT, 0.8);
    events.push({ type: 'star', kart: k });
  } else if (item === 'petir') {
    for (const other of state.karts) {
      if (other === k || other.finished) continue;
      if (other.starT > 0) continue;
      other.slowT = 2.4;
      other.hitFlash = 0.4;
      other.vx *= 0.55; other.vy *= 0.55;
    }
    events.push({ type: 'lightning', kart: k });
  }
  return true;
}

export function updateItems(state, dt, events) {
  // Item box: respawn + pickup memulai roulette.
  for (const box of state.boxes) {
    if (!box.active) {
      box.respawnT -= dt;
      if (box.respawnT <= 0) box.active = true;
      continue;
    }
    for (const k of state.karts) {
      if (k.item || k.rouletteT > 0 || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 46) {
        box.active = false;
        box.respawnT = 4;
        k.rouletteT = 0.85;
        k.pendingItem = rollItem(k.position, state.rng);
        events.push({ type: 'pickup', kart: k, x: box.x, y: box.y });
        break;
      }
    }
  }
  // Roulette selesai -> item masuk slot.
  for (const k of state.karts) {
    if (k.rouletteT > 0) {
      k.rouletteT -= dt;
      if (k.rouletteT <= 0) {
        k.item = k.pendingItem || 'turbo';
        k.pendingItem = null;
        events.push({ type: 'itemReady', kart: k, item: k.item });
      }
    }
  }
  // Boost pad.
  for (const pad of state.pads) {
    for (const k of state.karts) {
      if (k.finished) continue;
      const last = pad.lastHit[k.index] || -9;
      if (state.time - last < 1.2) continue;
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 54) {
        pad.lastHit[k.index] = state.time;
        if (k.boostT < 0.75) {
          k.boostT = 0.75;
          events.push({ type: 'pad', kart: k, x: pad.x, y: pad.y });
        }
      }
    }
  }
  // Kelapa meluncur: memantul di tepi trek, mengenai kart lain.
  for (let i = state.shells.length - 1; i >= 0; i--) {
    const sh = state.shells[i];
    sh.life -= dt; sh.grace -= dt; sh.spin += dt * 14;
    sh.bounceCool = Math.max(0, (sh.bounceCool || 0) - dt);
    sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    const surf = surfaceAt(sh.x, sh.y, sh.idx || 0);
    sh.idx = surf.idx;
    if (surf.dist > TRACK_HALF + 26 && surf.shortcutDist > SHORTCUT.half + 20 && sh.bounceCool <= 0) {
      sh.bounceCool = 0.3;
      const t = surf.sample;
      const dot = sh.vx * t.tx + sh.vy * t.ty;
      sh.vx = 2 * dot * t.tx - sh.vx;
      sh.vy = 2 * dot * t.ty - sh.vy;
      sh.x += sh.vx * dt * 2; sh.y += sh.vy * dt * 2;
      events.push({ type: 'bounce', x: sh.x, y: sh.y });
    }
    let dead = sh.life <= 0;
    for (const k of state.karts) {
      if (k.finished) continue;
      if (k.index === sh.owner && sh.grace > 0) continue;
      if (Math.hypot(k.x - sh.x, k.y - sh.y) < 42) {
        if (k.starT > 0) { dead = true; events.push({ type: 'shatter', x: sh.x, y: sh.y }); }
        else if (hitKart(k, events, 'kelapa')) dead = true;
        break;
      }
    }
    if (dead) state.shells.splice(i, 1);
  }
  // Pisang di trek.
  for (let i = state.bananas.length - 1; i >= 0; i--) {
    const b = state.bananas[i];
    b.armT -= dt;
    if (b.armT > 0) continue;
    for (const k of state.karts) {
      if (k.finished) continue;
      if (Math.hypot(k.x - b.x, k.y - b.y) < 40) {
        if (k.starT > 0) { state.bananas.splice(i, 1); events.push({ type: 'shatter', x: b.x, y: b.y }); }
        else if (hitKart(k, events, 'pisang')) state.bananas.splice(i, 1);
        break;
      }
    }
  }
}

// ---------- Gambar item di dunia ----------
export function drawBoostPad(ctx, pad, time) {
  ctx.save();
  ctx.translate(pad.x, pad.y);
  ctx.rotate(pad.angle);
  const pulse = 0.75 + Math.sin(time * 6 + pad.x * 0.01) * 0.25;
  ctx.fillStyle = 'rgba(30,34,48,0.88)';
  ctx.beginPath(); ctx.roundRect(-52, -34, 104, 68, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,0,' + pulse + ')';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-52, -34, 104, 68, 10); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const x = -34 + i * 30 + Math.sin(time * 8 - i) * 2;
    ctx.fillStyle = i === 2 ? '#ffd23e' : '#ff8a00';
    ctx.shadowColor = '#ff8a00'; ctx.shadowBlur = 12 * pulse;
    ctx.beginPath();
    ctx.moveTo(x, -22); ctx.lineTo(x + 20, 0); ctx.lineTo(x, 22); ctx.lineTo(x + 9, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawItemBox(ctx, box, time) {
  if (!box.active) return;
  const bob = Math.sin(time * 3.2 + box.phase) * 4;
  const s = 30 + Math.sin(time * 4 + box.phase) * 2.2;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  // Halo menyala + bayangan.
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
  halo.addColorStop(0, 'rgba(90,220,255,0.55)');
  halo.addColorStop(1, 'rgba(90,220,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(8,30,50,0.35)';
  ctx.beginPath(); ctx.ellipse(3, 34 - bob, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Kubus tampak atas miring: sisi + muka.
  ctx.fillStyle = '#0e7fd6';
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.55); ctx.lineTo(-s * 0.55, -s); ctx.lineTo(s * 0.55, -s);
  ctx.lineTo(s, -s * 0.55); ctx.lineTo(s, s * 0.8); ctx.lineTo(-s, s * 0.8);
  ctx.closePath(); ctx.fill();
  const grad = ctx.createLinearGradient(-s, -s, s, s);
  grad.addColorStop(0, '#8ef1ff'); grad.addColorStop(0.5, '#25b6ff'); grad.addColorStop(1, '#0e7fd6');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(-s * 0.82, -s * 0.82, s * 1.64, s * 1.64, 9); ctx.fill();
  ctx.strokeStyle = '#dff7ff'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.roundRect(-s * 0.82, -s * 0.82, s * 1.64, s * 1.64, 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-s * 0.58, -s * 0.58, s * 1.16, s * 1.16, 6); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#bdf1ff'; ctx.shadowBlur = 10;
  ctx.font = '900 ' + Math.round(s * 1.25) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  // Kilau bintang di sudut.
  ctx.shadowBlur = 0;
  const tw = 6 + Math.sin(time * 7 + box.phase * 3) * 2.5;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(s * 0.95, -s * 0.95 - tw); ctx.lineTo(s * 0.95 + tw * 0.35, -s * 0.95 - tw * 0.35);
  ctx.lineTo(s * 0.95 + tw, -s * 0.95); ctx.lineTo(s * 0.95 + tw * 0.35, -s * 0.95 + tw * 0.35);
  ctx.lineTo(s * 0.95, -s * 0.95 + tw); ctx.lineTo(s * 0.95 - tw * 0.35, -s * 0.95 + tw * 0.35);
  ctx.lineTo(s * 0.95 - tw, -s * 0.95); ctx.lineTo(s * 0.95 - tw * 0.35, -s * 0.95 - tw * 0.35);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawBanana(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(1.5, 1.5);
  // Halo kuning agar jebakan terbaca dari jauh sebelum kena.
  ctx.strokeStyle = 'rgba(255,210,62,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 2, 27, 19, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(10,30,20,0.3)';
  ctx.beginPath(); ctx.ellipse(2, 5, 20, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(b.phase * 7) * 0.8);
  for (const a of [-0.7, 0, 0.7]) {
    ctx.save(); ctx.rotate(a);
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(16, 2, 20, -16);
    ctx.quadraticCurveTo(10, -8, 2, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath(); ctx.arc(0, 5, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawShell(ctx, sh, time) {
  ctx.save();
  ctx.translate(sh.x, sh.y);
  ctx.scale(1.32, 1.32);
  // Garis gerak.
  const sp = Math.hypot(sh.vx, sh.vy) || 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const off of [-9, 0, 9]) {
    ctx.beginPath();
    ctx.moveTo(-sh.vx / sp * 24 - sh.vy / sp * off, -sh.vy / sp * 24 + sh.vx / sp * off);
    ctx.lineTo(-sh.vx / sp * 52 - sh.vy / sp * off, -sh.vy / sp * 52 + sh.vx / sp * off);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(10,30,20,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 7, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(sh.spin);
  ctx.fillStyle = '#7a4a21';
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#96622e';
  ctx.beginPath(); ctx.arc(-4, -5, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f9e2e';
  ctx.beginPath(); ctx.ellipse(0, -13, 9, 5.5, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a2c10';
  for (const [x, y] of [[-6, 2], [5, 6], [2, -5]]) {
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath(); ctx.ellipse(-8, -9, 5, 3, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Ikon item vektor untuk slot HUD & legenda menu.
export function drawItemIcon(ctx, type, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const u = size / 40;
  ctx.scale(u, u);
  if (type === 'turbo') {
    const grad = ctx.createLinearGradient(0, 18, 0, -20);
    grad.addColorStop(0, '#ff4d00'); grad.addColorStop(0.6, '#ffb300'); grad.addColorStop(1, '#fff3a0');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.quadraticCurveTo(13, -6, 11, 6);
    ctx.quadraticCurveTo(9, 17, 0, 18);
    ctx.quadraticCurveTo(-10, 17, -12, 5);
    ctx.quadraticCurveTo(-13, -7, -5, -14);
    ctx.quadraticCurveTo(-4, -6, 0, -4);
    ctx.quadraticCurveTo(2, -12, 0, -21);
    ctx.fill();
    ctx.fillStyle = '#fff8d0';
    ctx.beginPath(); ctx.ellipse(0, 9, 5.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'kelapa') {
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(0, 2, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#96622e';
    ctx.beginPath(); ctx.arc(-4, -3, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f9e2e';
    ctx.beginPath(); ctx.ellipse(0, -14, 9, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2c10';
    for (const [cx, cy] of [[-6, 4], [6, 8], [3, -4]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === 'pisang') {
    for (const a of [-0.75, 0, 0.75]) {
      ctx.save(); ctx.rotate(a); ctx.translate(0, 8);
      ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(15, 3, 18, -17);
      ctx.quadraticCurveTo(9, -9, 1, -5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath(); ctx.arc(0, 13, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'bintang') {
    ctx.fillStyle = '#ff9e2c';
    ctx.strokeStyle = '#d96f00'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 20 : 9.5;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd9a0';
    for (const [cx, cy] of [[0, -8], [-8, 4], [8, 4], [0, 9], [-4, -1], [5, -2]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#10233f';
    ctx.beginPath(); ctx.arc(-4, 0, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, 0, 2, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'petir') {
    ctx.fillStyle = '#ffe93e';
    ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(6, -21); ctx.lineTo(-11, 4); ctx.lineTo(-1, 4);
    ctx.lineTo(-7, 21); ctx.lineTo(12, -5); ctx.lineTo(2, -5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export { clamp };
