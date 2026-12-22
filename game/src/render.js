// render.js — menggambar dunia pantai (pra-render sekali), entitas dinamis, partikel.
// Semua aset digambar dengan kode canvas 2D; tanpa gambar eksternal.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, TRACK_HALF, PALETTE, makeRng, clamp } from './config.js';
import { SAMPLES, pointAt, clearOfTrack, START_S, SHORTCUT } from './track.js';
import { drawKart } from './kart.js';
import { drawBoostPad, drawItemBox, drawBanana, drawShell } from './items.js';

const SKIN = ['#ffd9b3', '#f2b98a', '#c98a5a', '#8a5a3b', '#ffe3c9'];
const SHIRTS = ['#ef2b2b', '#1e7bff', '#ffc400', '#37c91f', '#ff3d9a', '#00c2b8', '#9333ea', '#ff7a1a', '#ffffff', '#35d6ff'];

function palm(ctx, x, y, scale, rng) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10,40,20,0.25)';
  ctx.beginPath(); ctx.ellipse(14, 10, 34, 13, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9a6a35'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(6, -16, 14, -34); ctx.stroke();
  ctx.strokeStyle = '#7c5226'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(1 + i * 3.4, -2 - i * 8); ctx.lineTo(8 + i * 3.4, -4 - i * 8); ctx.stroke();
  }
  const cx = 14, cy = -36;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.3;
    const len = 44 + rng() * 14;
    const ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len * 0.72 + 12;
    ctx.strokeStyle = i % 2 ? '#2fae2e' : '#43c93a';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + Math.cos(a) * len * 0.6, cy + Math.sin(a) * len * 0.45 - 10, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140,240,110,0.8)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx, cy - 2);
    ctx.quadraticCurveTo(cx + Math.cos(a) * len * 0.6, cy + Math.sin(a) * len * 0.45 - 13, ex, ey - 3);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a21';
  for (const [ox, oy] of [[-5, 3], [6, 5], [0, 9]]) {
    ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function umbrella(ctx, x, y, r, colorA, colorB, rng) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(120,80,20,0.25)';
  ctx.beginPath(); ctx.ellipse(8, 9, r, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  // Handuk pantai di bawah payung.
  ctx.save(); ctx.rotate(rng() * 0.9 - 0.45);
  ctx.fillStyle = colorB; ctx.fillRect(-r * 0.75, r * 0.35, r * 1.5, r * 0.62);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-r * 0.75, r * 0.55, r * 1.5, r * 0.13);
  ctx.fillRect(-r * 0.75, r * 0.8, r * 1.5, r * 0.13);
  ctx.restore();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? colorA : '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,60,20,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#7c5226';
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function person(ctx, x, y, rng, scale = 1) {
  const shirt = SHIRTS[Math.floor(rng() * SHIRTS.length)];
  const skin = SKIN[Math.floor(rng() * SKIN.length)];
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10,40,20,0.22)';
  ctx.beginPath(); ctx.ellipse(2, 7, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.roundRect(-7, -2, 14, 12, 5); ctx.fill();
  // Lengan terangkat menyemangati (sebagian penonton).
  if (rng() < 0.55) {
    ctx.strokeStyle = skin; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, 1); ctx.lineTo(-12, -9 - rng() * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, 1); ctx.lineTo(12, -9 - rng() * 4); ctx.stroke();
  }
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -8, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ['#2b1c10', '#4a2c14', '#111111', '#7a4a21', '#d9a441'][Math.floor(rng() * 5)];
  ctx.beginPath(); ctx.arc(0, -10.5, 6.2, Math.PI, Math.PI * 2); ctx.fill();
  if (rng() < 0.3) { // topi warna-warni
    ctx.fillStyle = SHIRTS[Math.floor(rng() * SHIRTS.length)];
    ctx.beginPath(); ctx.arc(0, -10, 6.6, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-8.5, -11, 17, 3);
  }
  ctx.restore();
}

function banner(ctx, x, y, angle, text, wide = 190) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(10,40,20,0.25)';
  ctx.fillRect(-wide / 2 + 4, -14, wide, 40);
  const grad = ctx.createLinearGradient(0, -20, 0, 20);
  grad.addColorStop(0, '#1593e6'); grad.addColorStop(1, '#0b5fa8');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(-wide / 2, -20, wide, 40, 6); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-wide / 2, -20, wide, 40, 6); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.fillStyle = '#7c5226';
  ctx.fillRect(-wide / 2 - 4, -26, 7, 52);
  ctx.fillRect(wide / 2 - 3, -26, 7, 52);
  ctx.restore();
}

function bunting(ctx, x1, y1, x2, y2, rng) {
  ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1 + 26); ctx.lineTo(x1, y1 - 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2 + 26); ctx.lineTo(x2, y2 - 30); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x1, y1 - 28);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 6, x2, y2 - 28);
  ctx.stroke();
  const n = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 34);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const y = (1 - t) * (1 - t) * (y1 - 28) + 2 * (1 - t) * t * (Math.max(y1, y2) + 6) + t * t * (y2 - 28);
    ctx.fillStyle = SHIRTS[i % SHIRTS.length];
    ctx.beginPath();
    ctx.moveTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 22);
    ctx.closePath(); ctx.fill();
  }
}

function tireStack(ctx, x, y, rng) {
  const colors = ['#e63b3b', '#ffffff', '#2b2f38', '#1e7bff', '#ffc400'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.beginPath(); ctx.arc(x + (rng() - 0.5) * 8, y - i * 7, 17 - i * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22262f';
    ctx.beginPath(); ctx.arc(x, y - i * 7, 8 - i, 0, Math.PI * 2); ctx.fill();
  }
}

function bush(ctx, x, y, r, rng) {
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2, d = rng() * r * 0.55;
    ctx.fillStyle = ['#2f9e2e', '#43b93a', '#57cc4a'][i % 3];
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, r * (0.42 + rng() * 0.25), 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = ['#ff3d9a', '#ffc400', '#ffffff', '#ff7a1a'][Math.floor(rng() * 4)];
    ctx.beginPath(); ctx.arc(x + (rng() - 0.5) * r * 1.5, y + (rng() - 0.5) * r, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function gazebo(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,40,20,0.25)';
  ctx.beginPath(); ctx.ellipse(10, 52, 105, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c98d4e';
  ctx.beginPath(); ctx.roundRect(-78, 18, 156, 38, 8); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  for (const ox of [-68, -24, 24, 68]) ctx.fillRect(ox - 5, -34, 10, 58);
  ctx.fillStyle = '#a8743a';
  ctx.beginPath(); ctx.roundRect(-84, -6, 168, 30, 6); ctx.fill();
  // Atap jerami berlapis.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#d9a85c', '#c99645', '#e8bc72'][i];
    const w = 196 - i * 44, yy = -18 - i * 26;
    ctx.beginPath();
    ctx.moveTo(-w / 2, yy); ctx.lineTo(0, yy - 40); ctx.lineTo(w / 2, yy);
    ctx.lineTo(w / 2 - 12, yy + 12); ctx.lineTo(-w / 2 + 12, yy + 12);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(122,82,30,0.55)'; ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * 11, -96 + Math.abs(i) * 4); ctx.lineTo(i * 13, -14); ctx.stroke();
  }
  // Peti kayu di samping.
  for (const [ox, oy] of [[-118, 30], [-96, 44], [102, 36], [124, 50]]) {
    ctx.fillStyle = '#b07c3e'; ctx.fillRect(ox - 17, oy - 15, 34, 30);
    ctx.strokeStyle = '#7c5226'; ctx.lineWidth = 3; ctx.strokeRect(ox - 17, oy - 15, 34, 30);
    ctx.beginPath(); ctx.moveTo(ox - 17, oy - 15); ctx.lineTo(ox + 17, oy + 15); ctx.stroke();
  }
  ctx.restore();
}

function tent(ctx, x, y, color, rng) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rng() * 0.6 - 0.3);
  ctx.fillStyle = 'rgba(10,40,20,0.22)';
  ctx.beginPath(); ctx.ellipse(6, 30, 62, 18, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : color;
    ctx.beginPath(); ctx.moveTo(0, -44);
    ctx.lineTo(-58 + i * 19.3, 26); ctx.lineTo(-58 + (i + 1) * 19.3, 26);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#5a3a1a';
  ctx.beginPath(); ctx.moveTo(-16, 26); ctx.lineTo(0, -8); ctx.lineTo(16, 26); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function tracePath(ctx, offset = 0) {
  ctx.beginPath();
  for (let i = 0; i < SAMPLES.length; i += 3) {
    const sm = SAMPLES[i];
    const x = sm.x + sm.nx * offset, y = sm.y + sm.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// Pra-render seluruh dunia ke canvas offscreen (sekali, deterministik).
export function buildWorldCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W; canvas.height = WORLD_H;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(20261222);

  // Rumput jenuh + garis potong diagonal + bercak.
  const grassGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  grassGrad.addColorStop(0, PALETTE.grassLight);
  grassGrad.addColorStop(0.55, PALETTE.grass);
  grassGrad.addColorStop(1, PALETTE.grassDark);
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.save();
  ctx.translate(WORLD_W / 2, WORLD_H / 2); ctx.rotate(-0.5);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = -2200; x < 2200; x += 260) ctx.fillRect(x, -1800, 130, 3600);
  ctx.restore();
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(20,110,30,0.13)' : 'rgba(160,240,120,0.13)';
    ctx.beginPath();
    ctx.ellipse(rng() * WORLD_W, rng() * WORLD_H, 26 + rng() * 80, 14 + rng() * 40, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Kolam infield di bawah shortcut papan.
  ctx.save();
  ctx.translate(2135, 790); ctx.rotate(0.32);
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath(); ctx.ellipse(0, 0, 255, 430, 0, 0, Math.PI * 2); ctx.fill();
  const pondGrad = ctx.createRadialGradient(-60, -120, 40, 0, 0, 430);
  pondGrad.addColorStop(0, '#5fe3f2'); pondGrad.addColorStop(1, '#0e9fc4');
  ctx.fillStyle = pondGrad;
  ctx.beginPath(); ctx.ellipse(0, 0, 228, 402, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 4;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc((rng() - 0.5) * 300, (rng() - 0.5) * 640, 22 + rng() * 42, rng() * 2, rng() * 2 + 2.2);
    ctx.stroke();
  }
  ctx.restore();

  // Pasir + laut di barat & selatan.
  const coastPath = (inset) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(196 - inset + Math.sin(0.4) * 26, 0);
    for (let y = 0; y <= 1740; y += 120) {
      ctx.lineTo(196 - inset + Math.sin(y * 0.004 + 0.4) * 34, y);
    }
    ctx.quadraticCurveTo(300 - inset, 1830 - inset, 620, 1818 - inset);
    for (let x = 620; x <= WORLD_W; x += 160) {
      ctx.lineTo(x, 1818 - inset + Math.sin(x * 0.0035) * 22);
    }
    ctx.lineTo(WORLD_W, WORLD_H); ctx.lineTo(0, WORLD_H);
    ctx.closePath();
  };
  ctx.fillStyle = PALETTE.sand;
  coastPath(-64); ctx.fill();
  ctx.fillStyle = PALETTE.sandDark;
  for (let i = 0; i < 260; i++) {
    const south = rng() < 0.72;
    const x = south ? 320 + rng() * 2400 : 120 + rng() * 190;
    const y = south ? 1690 + rng() * 120 : rng() * 1700;
    ctx.beginPath(); ctx.ellipse(x, y, 8 + rng() * 30, 4 + rng() * 10, rng() * 3, 0, Math.PI * 2); ctx.fill();
  }
  const seaGrad = ctx.createLinearGradient(0, 1200, 900, WORLD_H);
  seaGrad.addColorStop(0, '#22cfe8'); seaGrad.addColorStop(0.6, PALETTE.sea); seaGrad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = seaGrad;
  coastPath(0); ctx.fill();
  // Buih ombak di garis pantai + kilau air.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.setLineDash([46, 30]);
  coastPath(-6); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3.4;
  for (let i = 0; i < 70; i++) {
    const south = rng() < 0.6;
    const x = south ? 360 + rng() * 2350 : 24 + rng() * 150;
    const y = south ? 1860 + rng() * 160 : rng() * 1680;
    ctx.beginPath(); ctx.arc(x, y, 16 + rng() * 30, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  // Perahu layar + pelampung + bintang laut.
  ctx.save(); ctx.translate(118, 620); ctx.rotate(0.35);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(0, 18); ctx.lineTo(40, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(-4, -38); ctx.lineTo(-4, 18); ctx.lineTo(-32, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e63b3b';
  ctx.beginPath(); ctx.moveTo(-30, 24); ctx.lineTo(46, 24); ctx.lineTo(34, 40); ctx.lineTo(-18, 40); ctx.closePath(); ctx.fill();
  ctx.restore();
  for (const [x, y] of [[150, 300], [90, 1050], [900, 1920], [2100, 1940]]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e63b3b';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI); ctx.fill();
    ctx.fillRect(x - 13, y - 3, 26, 6);
  }
  for (const [x, y] of [[300, 1748], [1560, 1740], [2480, 1752], [268, 980]]) {
    ctx.fillStyle = '#ff8a3d';
    ctx.save(); ctx.translate(x, y); ctx.rotate(rng() * 3);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 17 : 7.5;
      const a = (i / 10) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  // Shortcut papan kayu menyeberangi kolam.
  const sc = SHORTCUT;
  const scAngle = Math.atan2(sc.by - sc.ay, sc.bx - sc.ax);
  ctx.save();
  ctx.translate(sc.ax, sc.ay); ctx.rotate(scAngle);
  const scLen = Math.hypot(sc.bx - sc.ax, sc.by - sc.ay);
  ctx.fillStyle = 'rgba(10,50,60,0.35)';
  ctx.fillRect(-8, -sc.half + 10, scLen + 16, sc.half * 2);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-8, -sc.half - 6, scLen + 16, sc.half * 2 + 12);
  for (let x = 0; x < scLen; x += 34) {
    ctx.fillStyle = (x / 34) % 2 ? '#c98d4e' : '#bd813f';
    ctx.fillRect(x, -sc.half, 31, sc.half * 2);
    ctx.fillStyle = 'rgba(90,55,20,0.5)';
    ctx.fillRect(x + 3, -sc.half + 8, 3, 3); ctx.fillRect(x + 3, sc.half - 11, 3, 3);
  }
  ctx.fillStyle = '#7c5226';
  ctx.fillRect(-8, -sc.half - 8, scLen + 16, 9);
  ctx.fillRect(-8, sc.half - 1, scLen + 16, 9);
  ctx.restore();
  // Papan panah penanda shortcut di pintu masuk.
  ctx.save();
  ctx.translate(sc.ax - 66, sc.ay + 96); ctx.rotate(-0.5);
  ctx.fillStyle = '#7c5226'; ctx.fillRect(-5, 0, 10, 56);
  ctx.fillStyle = '#ffb300';
  ctx.beginPath(); ctx.roundRect(-62, -42, 124, 46, 8); ctx.fill();
  ctx.strokeStyle = '#10233f'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.roundRect(-62, -42, 124, 46, 8); ctx.stroke();
  ctx.fillStyle = '#10233f';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('JALAN PINTAS', 0, -18);
  ctx.restore();

  // Trek: bayangan, curb merah-putih, aspal, garis tepi & tengah.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(15,45,25,0.35)';
  ctx.lineWidth = TRACK_HALF * 2 + 40;
  tracePath(ctx, 0);
  ctx.save(); ctx.translate(7, 11); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = PALETTE.curbWhite;
  ctx.lineWidth = TRACK_HALF * 2 + 27;
  ctx.setLineDash([52, 52]);
  tracePath(ctx, 0); ctx.stroke();
  ctx.strokeStyle = PALETTE.curbRed;
  ctx.lineDashOffset = 52;
  tracePath(ctx, 0); ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  const asphaltGrad = ctx.createLinearGradient(0, 300, 0, 1700);
  asphaltGrad.addColorStop(0, '#46536e'); asphaltGrad.addColorStop(1, PALETTE.asphaltDark);
  ctx.strokeStyle = asphaltGrad;
  ctx.lineWidth = TRACK_HALF * 2;
  tracePath(ctx, 0); ctx.stroke();
  // Bercak aspal & bekas ban samar di racing line.
  for (let i = 0; i < 520; i++) {
    const p = pointAt(rng() * 7000, (rng() - 0.5) * TRACK_HALF * 1.8);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 5 + rng() * 17, 3 + rng() * 8, rng() * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(18,22,32,0.20)';
  ctx.lineWidth = 30;
  ctx.setLineDash([120, 90]);
  tracePath(ctx, -26); ctx.stroke();
  tracePath(ctx, 26); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 5;
  tracePath(ctx, -TRACK_HALF + 9); ctx.stroke();
  tracePath(ctx, TRACK_HALF - 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,120,0.75)';
  ctx.lineWidth = 6;
  ctx.setLineDash([44, 40]);
  tracePath(ctx, 0); ctx.stroke();
  ctx.setLineDash([]);

  // Garis start/finish checkered.
  const sp = pointAt(START_S, 0);
  ctx.save();
  ctx.translate(sp.x, sp.y); ctx.rotate(sp.angle);
  const sq = 24;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#14181f' : '#ffffff';
      ctx.fillRect(-sq + row * sq, -TRACK_HALF + col * sq, sq, sq);
    }
  }
  ctx.restore();
  // Confetti berserakan di sekitar start.
  for (let i = 0; i < 150; i++) {
    const p = pointAt(START_S + (rng() - 0.42) * 980, (rng() - 0.5) * TRACK_HALF * 2.5);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rng() * 3);
    ctx.fillStyle = SHIRTS[Math.floor(rng() * SHIRTS.length)];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-6, -2.4, 12, 4.8);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // ---- Dekorasi & penonton (deterministik, menjauhi aspal) ----
  // Tribun penonton: utara lurus start, atas, kiri, dan tikungan kanan.
  const crowdRanges = [
    { from: START_S - 560, to: START_S + 900, side: -1, rows: 3 },
    { from: START_S + 1650, to: START_S + 2450, side: 1, rows: 2 },
    { from: START_S + 3050, to: START_S + 3950, side: -1, rows: 3 },
    { from: START_S + 4700, to: START_S + 5600, side: -1, rows: 2 },
    { from: START_S - 560, to: START_S + 700, side: 1, rows: 1 },
  ];
  for (const range of crowdRanges) {
    for (let s = range.from; s < range.to; s += 27) {
      for (let row = 0; row < range.rows; row++) {
        if (rng() < 0.16) continue;
        const lateral = range.side * (TRACK_HALF + 42 + row * 30 + rng() * 12);
        const p = pointAt(s + rng() * 14, lateral);
        if (p.y > 1752 || p.x < 292) continue;
        if (!clearOfTrack(p.x, p.y, 4)) continue;
        person(ctx, p.x, p.y, rng, 0.92 + rng() * 0.3);
      }
    }
  }
  // Papan banner sponsor pantai.
  const banners = [
    [START_S + 180, -TRACK_HALF - 46, 'KART PANTAI'],
    [START_S + 620, -TRACK_HALF - 46, 'PANTAI'],
    [START_S + 2050, TRACK_HALF + 46, 'PANTAI'],
    [START_S + 3450, -TRACK_HALF - 46, 'KART PANTAI'],
    [START_S + 4300, -TRACK_HALF - 46, 'PANTAI'],
  ];
  for (const [s, lateral, text] of banners) {
    const p = pointAt(s, lateral);
    banner(ctx, p.x, p.y, p.angle, text, text.length > 7 ? 216 : 150);
  }
  // Bendera segitiga melintang di infield & dekat start.
  bunting(ctx, 760, 1330, 1280, 1306, rng);
  bunting(ctx, 1500, 1280, 1980, 1180, rng);
  bunting(ctx, 980, 760, 1500, 880, rng);
  bunting(ctx, 1180, 300, 1720, 290, rng);
  bunting(ctx, 560, 1080, 860, 1180, rng);

  gazebo(ctx, 1480, 1060);
  tent(ctx, 1080, 250, '#e63b3b', rng);
  tent(ctx, 2050, 250, '#1e7bff', rng);
  tent(ctx, 760, 1010, '#ff3d9a', rng);
  tent(ctx, 1700, 1180, '#00c2b8', rng);

  // Payung pantai di pasir selatan & barat.
  const umbrellaColors = [['#e63b3b', '#35d6ff'], ['#ffc400', '#ff3d9a'], ['#00c2b8', '#ffc400'], ['#1e7bff', '#ff7a1a'], ['#ff3d9a', '#37c91f']];
  for (let i = 0; i < 15; i++) {
    const x = 420 + i * 158 + rng() * 60;
    const y = 1732 + rng() * 26;
    const [a, b] = umbrellaColors[i % umbrellaColors.length];
    umbrella(ctx, x, y, 40 + rng() * 10, a, b, rng);
  }
  for (let i = 0; i < 6; i++) {
    const [a, b] = umbrellaColors[(i + 2) % umbrellaColors.length];
    umbrella(ctx, 292 + rng() * 26, 240 + i * 250 + rng() * 60, 38 + rng() * 9, a, b, rng);
  }

  // Palem: posisi manual kunci + sebaran acak yang bersih dari trek.
  const palmSpots = [
    [560, 1370, 1.15], [1460, 1330, 1.05], [2050, 1240, 1.1], [2520, 700, 1.15],
    [2520, 1080, 1.0], [1680, 300, 1.1], [880, 280, 1.05], [420, 720, 1.1],
    [420, 1180, 1.0], [1240, 900, 1.12], [1760, 920, 1.0], [1120, 1240, 0.95],
    [2340, 330, 1.05], [640, 300, 1.0], [2620, 1400, 1.1], [380, 1520, 0.95],
  ];
  for (const [x, y, s] of palmSpots) if (clearOfTrack(x, y, 26)) palm(ctx, x, y, s, rng);
  const inPond = (x, y) => ((x - 2135) / 285) ** 2 + ((y - 790) / 460) ** 2 < 1;
  let placed = 0, guard = 0;
  while (placed < 46 && guard++ < 900) {
    const x = 340 + rng() * 2380, y = 90 + rng() * 1560;
    if (inPond(x, y) || !clearOfTrack(x, y, 44)) continue;
    palm(ctx, x, y, 0.8 + rng() * 0.5, rng);
    placed++;
  }
  // Semak bunga, batu, tumpukan ban di tikungan.
  placed = 0; guard = 0;
  while (placed < 90 && guard++ < 1400) {
    const x = 330 + rng() * 2400, y = 70 + rng() * 1580;
    if (inPond(x, y) || !clearOfTrack(x, y, 18)) continue;
    if (rng() < 0.72) bush(ctx, x, y, 26 + rng() * 30, rng);
    else {
      ctx.fillStyle = '#8b96a8';
      ctx.beginPath(); ctx.ellipse(x, y, 13 + rng() * 11, 9 + rng() * 7, rng() * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(x - 6, y - 5, 10, 5, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    placed++;
  }
  for (const sOff of [1180, 1980, 2820, 3680, 4520]) {
    for (const side of [-1, 1]) {
      const p = pointAt(START_S + sOff, side * (TRACK_HALF + 56));
      if (p.y < 1740 && p.x > 300 && clearOfTrack(p.x, p.y, 2)) tireStack(ctx, p.x, p.y, rng);
    }
  }
  // Bunga kecil berserakan di rumput.
  for (let i = 0; i < 700; i++) {
    const x = 320 + rng() * 2440, y = 60 + rng() * 1600;
    if (inPond(x, y) || !clearOfTrack(x, y, 6)) continue;
    ctx.fillStyle = ['#ffffff', '#ffd23e', '#ff8fc7', '#ff7a1a'][Math.floor(rng() * 4)];
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }
  return canvas;
}

// ---------- Partikel & teks melayang ----------
export function spawnParticles(state, x, y, kind, count, rng) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const sp = kind === 'confetti' ? 90 + rng() * 230 : 40 + rng() * 170;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'confetti' ? 190 : 30),
      life: 0, maxLife: kind === 'smoke' ? 0.65 + rng() * 0.4 : 0.7 + rng() * 0.9,
      size: kind === 'smoke' ? 8 + rng() * 11 : 4 + rng() * 7,
      color: kind === 'smoke' ? 'rgba(240,244,248,0.55)'
        : kind === 'spark' ? ['#ffd23e', '#ff8a00', '#ffffff'][i % 3]
        : kind === 'zap' ? '#ffe93e'
        : SHIRTS[Math.floor(rng() * SHIRTS.length)],
      kind, rot: rng() * 6.3, vr: (rng() - 0.5) * 14,
    });
  }
  if (state.particles.length > 900) state.particles.splice(0, state.particles.length - 900);
}

export function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) { state.particles.splice(i, 1); continue; }
    if (p.kind === 'confetti') { p.vy += 330 * dt; p.vx *= Math.exp(-1.1 * dt); }
    if (p.kind === 'smoke') { p.vx *= Math.exp(-2.2 * dt); p.vy = p.vy * Math.exp(-2.2 * dt) - 26 * dt; p.size += 26 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
  for (let i = state.skids.length - 1; i >= 0; i--) {
    state.skids[i].life -= dt;
    if (state.skids[i].life <= 0) state.skids.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    const f = state.floaters[i];
    f.life += dt; f.y -= 46 * dt;
    if (f.life > 1.5) state.floaters.splice(i, 1);
  }
}

// ---------- Render satu frame dunia + entitas (HUD digambar terpisah) ----------
export function renderWorld(ctx, state) {
  const cam = state.camera;
  ctx.fillStyle = '#17c3dd';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  const shakeX = state.shake > 0 ? (state.rng() - 0.5) * state.shake * 22 : 0;
  const shakeY = state.shake > 0 ? (state.rng() - 0.5) * state.shake * 22 : 0;
  ctx.translate(VIEW_W / 2 + shakeX, VIEW_H / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  ctx.drawImage(state.worldCanvas, 0, 0);

  // Bekas ban drift.
  ctx.strokeStyle = 'rgba(16,20,28,0.5)';
  ctx.lineCap = 'round';
  for (const sk of state.skids) {
    ctx.globalAlpha = clamp(sk.life / 6, 0, 0.75);
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(sk.x1, sk.y1); ctx.lineTo(sk.x2, sk.y2); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const pad of state.pads) drawBoostPad(ctx, pad, state.animTime);
  for (const b of state.bananas) drawBanana(ctx, b, state.animTime);
  for (const box of state.boxes) drawItemBox(ctx, box, state.animTime);
  for (const sh of state.shells) drawShell(ctx, sh, state.animTime);

  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, state.animTime);

  for (const p of state.particles) {
    const t = 1 - p.life / p.maxLife;
    ctx.globalAlpha = p.kind === 'smoke' ? t * 0.5 : Math.min(1, t * 1.6);
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1 : t), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  for (const f of state.floaters) {
    const t = 1 - f.life / 1.5;
    ctx.globalAlpha = Math.min(1, t * 2);
    ctx.font = '900 ' + f.size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(8,38,84,0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
