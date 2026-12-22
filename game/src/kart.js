// kart.js — keadaan kart, fisika arcade (gas, drift, boost, spin), dan gambar kart top-down.
import { RACERS, TRACK_HALF, clamp, angleDiff } from './config.js';
import { surfaceAt, SHORTCUT } from './track.js';

export function createKart(index) {
  const r = RACERS[index];
  return {
    index, name: r.name, color: r.color, dark: r.dark, helmet: r.helmet, number: r.number,
    isPlayer: index === 0,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, steerVis: 0,
    idx: 0, s: 0, total: 0, lap: 1, lapStart: 0, bestLap: null, lastLap: null,
    position: index + 1, finished: false, finishTime: null,
    item: null, rouletteT: 0, boostT: 0, starT: 0, spinT: 0, slowT: 0,
    drifting: false, driftCharge: 0, driftDir: 0,
    surface: 'asphalt', offroad: false, speedF: 0,
    skill: 1, laneOffset: 0, aiPhase: index * 1.7, aiItemT: 2 + index,
    wheelSpin: 0, hitFlash: 0,
  };
}

const BASE_MAX = 358;

// Satu langkah fisika. ctrl = {throttle:-1..1, steer:-1..1, drift:bool}
export function stepKart(k, ctrl, dt) {
  // Timer status.
  k.boostT = Math.max(0, k.boostT - dt);
  k.starT = Math.max(0, k.starT - dt);
  k.slowT = Math.max(0, k.slowT - dt);
  k.hitFlash = Math.max(0, k.hitFlash - dt);

  const surf = surfaceAt(k.x, k.y, k.idx);
  k.idx = surf.idx; k.s = surf.s; k.surface = surf.type;
  k.offroad = surf.type === 'off';

  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fwd = k.vx * fx + k.vy * fy;
  let lat = -k.vx * fy + k.vy * fx;
  k.speedF = fwd;

  if (k.spinT > 0) {
    // Kena hit: berputar sekali, kehilangan kecepatan, lalu pulih.
    k.spinT -= dt;
    k.angle += 11 * dt * (k.spinDir || 1);
    fwd *= Math.exp(-2.6 * dt);
    lat *= Math.exp(-3.2 * dt);
    k.drifting = false; k.driftCharge = 0;
  } else {
    const wantDrift = ctrl.drift && Math.abs(ctrl.steer) > 0.25 && fwd > 165;
    if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(ctrl.steer); k.driftCharge = 0; }
    if (k.drifting) {
      if (!ctrl.drift || fwd < 120) {
        // Lepas drift: muatan cukup -> mini-boost.
        if (k.driftCharge > 0.55) k.boostT = Math.max(k.boostT, 0.45 + k.driftCharge * 0.35);
        k.drifting = false; k.driftCharge = 0;
      } else {
        k.driftCharge = Math.min(1.4, k.driftCharge + dt);
      }
    }

    // Kemudi: makin cepat makin stabil; drift memutar jauh lebih tajam.
    const speedFactor = clamp(Math.abs(fwd) / 150, 0, 1) * (1 - clamp(Math.abs(fwd) / 1150, 0, 0.34));
    const steerRate = (k.drifting ? 3.15 : 2.3) * speedFactor;
    const dir = fwd < -4 ? -1 : 1;
    k.angle += ctrl.steer * steerRate * dir * dt;
    k.steerVis += (ctrl.steer - k.steerVis) * Math.min(1, dt * 10);

    // Batas kecepatan menurut permukaan & status.
    let maxSpeed = BASE_MAX * k.skill;
    if (surf.type === 'plank') maxSpeed = 332 * k.skill;
    if (k.offroad) maxSpeed = 188;
    if (k.slowT > 0) maxSpeed = Math.min(maxSpeed, 178);
    if (k.starT > 0) maxSpeed = Math.max(maxSpeed, 438);
    if (k.boostT > 0) maxSpeed = 528;

    if (ctrl.throttle > 0) {
      const accel = (k.boostT > 0 ? 560 : 345) * (k.offroad ? 0.55 : 1);
      if (fwd < maxSpeed) fwd += accel * ctrl.throttle * dt;
    } else if (ctrl.throttle < 0) {
      if (fwd > 12) fwd += 560 * ctrl.throttle * dt;          // rem
      else fwd = Math.max(-128, fwd + 250 * ctrl.throttle * dt); // mundur
    }
    // Seretan udara & permukaan.
    const drag = k.offroad ? 0.85 : 0.22;
    fwd -= fwd * drag * dt * (Math.abs(fwd) > maxSpeed ? 2.6 : 1);
    if (k.drifting) fwd -= fwd * 0.16 * dt;

    // Cengkeraman lateral: drift membiarkan kart meluncur menyamping.
    const grip = k.drifting ? 2.1 : 9.5;
    lat *= Math.exp(-grip * dt);
    if (k.drifting) lat += k.driftDir * 150 * dt; // dorongan keluar tikungan terasa
  }

  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fwd - nfy * lat;
  k.vy = nfy * fwd + nfx * lat;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  k.wheelSpin += fwd * dt * 0.06;

  // Pembatas tepi: memantul lembut, tidak bisa memotong infield sembarangan.
  const s2 = surfaceAt(k.x, k.y, k.idx);
  k.idx = s2.idx; k.s = s2.s;
  const limit = TRACK_HALF + 116;
  if (s2.dist > limit && s2.shortcutDist > SHORTCUT.half + 86) {
    const sm = s2.sample;
    const dx = k.x - sm.x, dy = k.y - sm.y;
    const d = Math.hypot(dx, dy) || 1;
    k.x = sm.x + (dx / d) * limit;
    k.y = sm.y + (dy / d) * limit;
    const outward = (k.vx * dx + k.vy * dy) / d;
    if (outward > 0) {
      k.vx -= (dx / d) * outward * 1.35;
      k.vy -= (dy / d) * outward * 1.35;
    }
  }
}

// Tabrakan antar kart: saling dorong; bintang membuat lawan spin.
export function collideKarts(karts, onStarHit) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 54;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
        b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
      }
      if (a.starT > 0 && b.starT <= 0 && b.spinT <= 0) onStarHit(b, a);
      if (b.starT > 0 && a.starT <= 0 && a.spinT <= 0) onStarHit(a, b);
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Gambar kart top-down besar (~88x54) dengan detail: roda, bodi, spoiler, helm, nomor.
export function drawKart(ctx, k, time) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Bayangan lembut.
  ctx.fillStyle = 'rgba(10,30,20,0.30)';
  ctx.beginPath(); ctx.ellipse(5, 9, 46, 27, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);

  // Api boost di knalpot.
  if (k.boostT > 0 || k.starT > 0) {
    const flame = 30 + Math.sin(time * 42 + k.index * 2) * 9;
    const grad = ctx.createLinearGradient(-40, 0, -40 - flame - 22, 0);
    grad.addColorStop(0, '#fff6b0');
    grad.addColorStop(0.35, '#ffb300');
    grad.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = grad;
    for (const oy of [-11, 11]) {
      ctx.beginPath();
      ctx.moveTo(-38, oy - 7);
      ctx.lineTo(-40 - flame - 20, oy);
      ctx.lineTo(-38, oy + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  if (k.starT > 0) {
    ctx.strokeStyle = 'rgba(255,230,80,' + (0.65 + Math.sin(time * 10) * 0.3) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, 54, 36, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // Roda (depan berbelok mengikuti kemudi).
  const wheel = (x, y, front) => {
    ctx.save(); ctx.translate(x, y);
    if (front) ctx.rotate(k.steerVis * 0.42);
    ctx.fillStyle = '#16181d';
    roundRect(ctx, -13, -8, 26, 16, 6); ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    roundRect(ctx, -13, -8, 26, 5, 3); ctx.fill();
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  wheel(27, -27, true); wheel(27, 27, true);
  wheel(-28, -28, false); wheel(-28, 28, false);

  // Sasis & bodi utama meruncing ke hidung.
  ctx.fillStyle = k.dark;
  ctx.beginPath();
  ctx.moveTo(46, 0); ctx.lineTo(30, -20); ctx.lineTo(-6, -25); ctx.lineTo(-38, -21);
  ctx.lineTo(-42, 0); ctx.lineTo(-38, 21); ctx.lineTo(-6, 25); ctx.lineTo(30, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = k.color;
  ctx.beginPath();
  ctx.moveTo(44, 0); ctx.lineTo(28, -17); ctx.lineTo(-4, -21); ctx.lineTo(-34, -17);
  ctx.lineTo(-38, 0); ctx.lineTo(-34, 17); ctx.lineTo(-4, 21); ctx.lineTo(28, 17);
  ctx.closePath(); ctx.fill();
  // Kilau bodi.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(40, -2); ctx.lineTo(24, -14); ctx.lineTo(-2, -17); ctx.lineTo(6, -4);
  ctx.closePath(); ctx.fill();
  // Garis balap tengah.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(14, -4.5, 28, 9);
  ctx.fillStyle = k.dark;
  ctx.fillRect(14, -1.6, 28, 3.2);

  // Pod samping + nomor besar.
  for (const side of [-1, 1]) {
    ctx.fillStyle = k.dark;
    roundRect(ctx, -16, side > 0 ? 13 : -25, 30, 12, 5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, side * 19, 8.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#10233f';
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(k.number), 0, side * 19 + 0.5);
  }

  // Kursi + pengemudi.
  ctx.fillStyle = '#22262f';
  roundRect(ctx, -26, -14, 26, 28, 8); ctx.fill();
  ctx.fillStyle = k.dark; // baju balap
  ctx.beginPath(); ctx.ellipse(-9, 0, 13, 12.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.ellipse(-7, 0, 10, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Lengan ke setir.
  ctx.strokeStyle = k.dark; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(9, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 9); ctx.lineTo(9, 8); ctx.stroke();
  // Setir.
  ctx.strokeStyle = '#16181d'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(11, 0, 4.5, 10, 0, 0, Math.PI * 2); ctx.stroke();
  // Helm dengan garis + visor.
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(-10, 0, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.ellipse(-10, 0, 11.5, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(20,40,70,0.9)';
  ctx.beginPath(); ctx.ellipse(-2.5, 0, 4.2, 8.2, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-15, -6, 4.5, 2.6, -0.6, 0, Math.PI * 2); ctx.fill();

  // Spoiler belakang + knalpot.
  ctx.fillStyle = '#1c2029';
  ctx.fillRect(-40, -15, 7, 6); ctx.fillRect(-40, 9, 7, 6);
  ctx.fillStyle = k.color;
  roundRect(ctx, -47, -27, 11, 54, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-47, -27, 4, 54);
  ctx.fillStyle = '#10233f';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.save(); ctx.translate(-41.5, 0); ctx.rotate(Math.PI / 2);
  ctx.fillText(k.name.toUpperCase(), 0, 0.5); ctx.restore();
  ctx.fillStyle = '#9aa5b8';
  for (const oy of [-11, 11]) { ctx.beginPath(); ctx.arc(-39, oy, 4.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#2a2f3a';
  for (const oy of [-11, 11]) { ctx.beginPath(); ctx.arc(-39, oy, 2.4, 0, Math.PI * 2); ctx.fill(); }

  if (k.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.75, k.hitFlash * 2.4) + ')';
    ctx.beginPath(); ctx.ellipse(0, 0, 48, 30, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Penanda pemain: segitiga memantul + nama.
  if (k.isPlayer) {
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0b2a5b'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(k.x - 13, k.y - 58 + bob);
    ctx.lineTo(k.x + 13, k.y - 58 + bob);
    ctx.lineTo(k.x, k.y - 40 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

export { angleDiff };
