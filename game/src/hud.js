// hud.js — antarmuka layar: logo, panel LAP/POS besar, minimap, slot item,
// klasemen, menu judul, panel finish, countdown, dan pesan tengah.
import { VIEW_W, VIEW_H, TOTAL_LAPS, PALETTE, fmtTime, clamp, DIFFICULTIES } from './config.js';
import { SAMPLES, SHORTCUT } from './track.js';
import { drawItemIcon, ITEMS, ITEM_KEYS } from './items.js';

function panel(ctx, x, y, w, h, r = 18) {
  ctx.fillStyle = PALETTE.navyPanel;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Logo KART PANTAI besar: huruf oranye gradien, garis navy tebal, ombak biru.
export function drawLogo(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(scale, scale);
  // Matahari + palem kecil di belakang huruf.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(238, -44, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(238 + Math.cos(a) * 37, -44 + Math.sin(a) * 37);
    ctx.lineTo(238 + Math.cos(a) * 47, -44 + Math.sin(a) * 47);
    ctx.stroke();
  }
  ctx.strokeStyle = '#1d9e4b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.95 + i * 0.42;
    ctx.beginPath(); ctx.moveTo(-252, -34);
    ctx.quadraticCurveTo(-252 + Math.cos(a) * 34, -34 + Math.sin(a) * 34 - 8,
      -252 + Math.cos(a) * 58, -34 + Math.sin(a) * 58 + 14);
    ctx.stroke();
  }
  const word = 'KART PANTAI';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 26;
  ctx.strokeText(word, 0, 0);
  ctx.strokeStyle = '#0b5fa8'; ctx.lineWidth = 17;
  ctx.strokeText(word, 0, 0);
  const grad = ctx.createLinearGradient(0, -46, 0, 46);
  grad.addColorStop(0, '#ffe93e'); grad.addColorStop(0.55, '#ffb300'); grad.addColorStop(1, '#ff7a00');
  ctx.fillStyle = grad;
  ctx.fillText(word, 0, 0);
  // Ombak di bawah logo.
  ctx.strokeStyle = '#17b6e8'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = -240; x <= 240; x += 8) {
    const y = 58 + Math.sin(x * 0.045) * 7;
    if (x === -240) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = -240; x <= 240; x += 8) {
    const y = 70 + Math.sin(x * 0.045 + 1.2) * 6;
    if (x === -240) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function flagIcon(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.62); ctx.lineTo(-s * 0.5, s * 0.66); ctx.stroke();
  const cell = s / 4;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14181f' : '#ffffff';
      const wave = Math.sin(c * 1.1) * 2.4;
      ctx.fillRect(-s * 0.5 + c * cell, -s * 0.62 + r * cell + wave, cell, cell);
    }
  }
  ctx.restore();
}

function trophyIcon(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
  ctx.fillStyle = '#ffc400';
  ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-15, -17); ctx.lineTo(15, -17); ctx.lineTo(13, 2);
  ctx.quadraticCurveTo(11, 13, 0, 14);
  ctx.quadraticCurveTo(-11, 13, -13, 2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(-19, -9, 7.5, Math.PI * 0.4, Math.PI * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.arc(19, -9, 7.5, -Math.PI * 0.55, Math.PI * 0.6); ctx.stroke();
  ctx.fillRect(-3.4, 13, 6.8, 8);
  ctx.beginPath(); ctx.roundRect(-11, 20, 22, 5.5, 2); ctx.fill();
  ctx.fillStyle = '#fff3a0';
  ctx.beginPath(); ctx.ellipse(-6, -8, 4, 7, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLapPos(ctx, state) {
  const p = state.player;
  // Panel LAP kiri atas.
  panel(ctx, 18, 16, 196, 96);
  flagIcon(ctx, 58, 64, 46);
  text(ctx, 'LAP', 140, 40, 25, '#ffffff');
  text(ctx, Math.min(p.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS, 140, 80, 47, PALETTE.gold);
  // Panel POS kanan atas.
  panel(ctx, VIEW_W - 214, 16, 196, 96);
  trophyIcon(ctx, VIEW_W - 172, 60, 52);
  text(ctx, 'POS', VIEW_W - 92, 40, 25, '#ffffff');
  text(ctx, p.position + '/8', VIEW_W - 92, 80, 47, '#35d6ff');
}

function drawStandings(ctx, state) {
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  const x = 18, y = 124, w = 150, rowH = 27;
  panel(ctx, x, y, w, rowH * 8 + 12, 14);
  sorted.forEach((k, i) => {
    const ry = y + 8 + i * rowH;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,196,0,0.32)';
      ctx.beginPath(); ctx.roundRect(x + 5, ry, w - 10, rowH - 3, 7); ctx.fill();
    }
    text(ctx, String(k.position), x + 20, ry + rowH / 2 - 1, 17, '#ffffff');
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(x + 34, ry + 5, 20, 14, 4); ctx.fill();
    text(ctx, k.name, x + 62, ry + rowH / 2 - 1, 16, k.isPlayer ? PALETTE.gold : '#eaf4ff', 'left', 800);
  });
}

const MAP_BOUNDS = (() => {
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const s of SAMPLES) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return { minX: minX - 90, minY: minY - 90, maxX: maxX + 90, maxY: maxY + 90 };
})();

function drawMinimap(ctx, state) {
  const w = 204, h = 158, x = 18, y = VIEW_H - h - 16;
  panel(ctx, x, y, w, h, 20);
  const sx = (wx) => x + 12 + (wx - MAP_BOUNDS.minX) / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX) * (w - 24);
  const sy = (wy) => y + 12 + (wy - MAP_BOUNDS.minY) / (MAP_BOUNDS.maxY - MAP_BOUNDS.minY) * (h - 24);
  ctx.strokeStyle = '#0e7fd6'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(sx(SHORTCUT.ax), sy(SHORTCUT.ay)); ctx.lineTo(sx(SHORTCUT.bx), sy(SHORTCUT.by)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < SAMPLES.length; i += 6) {
    const px = sx(SAMPLES[i].x), py = sy(SAMPLES[i].y);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3c4a63'; ctx.lineWidth = 3.4;
  ctx.stroke();
  for (const k of state.karts) {
    if (k.isPlayer) continue;
    ctx.fillStyle = k.color;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const p = state.player;
  ctx.fillStyle = p.color;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, 'KAMU', clamp(sx(p.x), x + 30, x + w - 30), clamp(sy(p.y) - 19, y + 14, y + h - 12), 13, PALETTE.gold);
}

function drawItemSlot(ctx, state) {
  const p = state.player;
  const size = 112, x = VIEW_W - size - 18, y = VIEW_H - size - 16;
  // Kecepatan di kiri slot.
  panel(ctx, x - 138, y + 34, 126, 78, 16);
  const kmh = Math.round(Math.abs(p.speedF) * 0.36);
  text(ctx, String(kmh), x - 92, y + 66, 40, '#ffffff');
  text(ctx, 'km/j', x - 40, y + 76, 15, '#9fd8ff', 'center', 800);
  // Bar muatan drift.
  if (p.drifting || p.driftCharge > 0) {
    panel(ctx, x - 138, y + 6, 126, 22, 10);
    const t = clamp(p.driftCharge / 0.55, 0, 1);
    ctx.fillStyle = t >= 1 ? '#35d6ff' : '#ff8a00';
    ctx.beginPath(); ctx.roundRect(x - 132, y + 11, 114 * t, 12, 6); ctx.fill();
    text(ctx, 'DRIFT', x - 75, y + 17.5, 12, '#ffffff');
  }
  panel(ctx, x, y, size, size, 20);
  if (p.rouletteT > 0) {
    const idx = Math.floor(state.animTime * 14) % ITEM_KEYS.length;
    drawItemIcon(ctx, ITEM_KEYS[idx], x + size / 2, y + size / 2 - 8, 66);
    text(ctx, '...', x + size / 2, y + size - 20, 22, '#9fd8ff');
  } else if (p.item) {
    const glow = 0.5 + Math.sin(state.animTime * 6) * 0.3;
    ctx.fillStyle = 'rgba(53,214,255,' + glow * 0.35 + ')';
    ctx.beginPath(); ctx.roundRect(x + 5, y + 5, size - 10, size - 10, 16); ctx.fill();
    drawItemIcon(ctx, p.item, x + size / 2, y + size / 2 - 10, 70);
    text(ctx, ITEMS[p.item].name, x + size / 2, y + size - 21, 16.5, PALETTE.gold);
    text(ctx, 'E', x + 17, y + 18, 16, '#ffffff');
  } else {
    ctx.globalAlpha = 0.4;
    text(ctx, '?', x + size / 2, y + size / 2 - 4, 62, '#7fb8e8');
    ctx.globalAlpha = 1;
    text(ctx, 'ITEM', x + size / 2, y + size - 20, 15, '#7fb8e8');
  }
}

function drawButton(ctx, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  state.buttons.push({ id, x, y, w, h });
  ctx.save();
  if (opts.primary) {
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, hover ? '#ffd23e' : '#ffb300');
    grad.addColorStop(1, hover ? '#ff9e00' : '#ff7a00');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(255,140,0,0.65)'; ctx.shadowBlur = hover ? 26 : 14;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill(); ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 34, '#5a2e00');
  } else {
    ctx.fillStyle = opts.selected ? '#1593e6' : (hover ? 'rgba(21,90,160,0.95)' : PALETTE.navyPanel);
    ctx.strokeStyle = opts.selected ? PALETTE.gold : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = opts.selected ? 4.5 : 3;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 22, opts.selected ? '#ffffff' : '#d9efff');
  }
  ctx.restore();
  return hover;
}

function drawMenu(ctx, state) {
  // Judul + slogan.
  drawLogo(ctx, VIEW_W / 2, 108, 1.06);
  panel(ctx, VIEW_W / 2 - 330, 196, 660, 44, 22);
  text(ctx, 'Balapan kart 3 lap di pantai tropis — drift, item, jalan pintas!', VIEW_W / 2, 219, 20.5, '#eaf4ff', 'center', 800);
  // Pilihan kesulitan.
  panel(ctx, VIEW_W / 2 - 156, 270, 312, 36, 18);
  text(ctx, 'KESULITAN LAWAN', VIEW_W / 2, 289, 19, '#ffffff');
  DIFFICULTIES.forEach((d, i) => {
    drawButton(ctx, state, 'diff:' + d.id, VIEW_W / 2 - 264 + i * 182, 308, 164, 54, d.label, {
      selected: state.difficulty.id === d.id, size: 23,
    });
  });
  drawButton(ctx, state, 'start', VIEW_W / 2 - 190, 392, 380, 86, '▶  BALAPAN', { primary: true, size: 42 });
  // Panel kontrol + legenda item.
  panel(ctx, VIEW_W / 2 - 470, 512, 940, 196, 20);
  text(ctx, 'KONTROL', VIEW_W / 2 - 268, 544, 21, PALETTE.gold);
  const controls = [
    'W/↑ gas · S/↓ rem & mundur',
    'A/D belok · Shift/Spasi drift',
    'E/Enter item · P jeda · R ulang',
    'M suara · tahan klik = gas',
  ];
  controls.forEach((line, i) => text(ctx, line, VIEW_W / 2 - 268, 580 + i * 32, 19, '#eaf4ff', 'center', 700));
  text(ctx, 'ITEM', VIEW_W / 2 + 268, 544, 21, PALETTE.gold);
  ITEM_KEYS.forEach((key, i) => {
    const ix = VIEW_W / 2 + 104 + i * 84;
    drawItemIcon(ctx, key, ix, 598, 52);
    text(ctx, ITEMS[key].name.split(' ')[0], ix, 640, 14.5, '#eaf4ff');
  });
  text(ctx, 'Posisi belakang = item lebih kuat!', VIEW_W / 2 + 268, 678, 17, '#9fd8ff', 'center', 700);
}

function drawFinish(ctx, state) {
  const p = state.player;
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  const w = 472, h = 556, x = VIEW_W - w - 22, y = 122;
  ctx.fillStyle = 'rgba(6,30,66,0.20)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, x, y, w, h, 24);
  if (p.position === 1) {
    trophyIcon(ctx, x + 62, y + 56, 66);
    text(ctx, 'JUARA 1!', x + w / 2 + 34, y + 46, 48, PALETTE.gold);
    text(ctx, 'Kamu raja pantai hari ini!', x + w / 2 + 34, y + 86, 19, '#eaf4ff', 'center', 700);
  } else {
    text(ctx, 'FINISH POS ' + p.position, x + w / 2, y + 46, 42, '#35d6ff');
    text(ctx, 'Balapan seru! Coba rebut podium berikutnya.', x + w / 2, y + 86, 18, '#eaf4ff', 'center', 700);
  }
  sorted.forEach((k, i) => {
    const ry = y + 114 + i * 39;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,196,0,0.30)';
      ctx.beginPath(); ctx.roundRect(x + 16, ry, w - 32, 35, 10); ctx.fill();
    }
    text(ctx, String(k.position), x + 42, ry + 18, 23, k.position === 1 ? PALETTE.gold : '#ffffff');
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(x + 66, ry + 8, 32, 19, 6); ctx.fill();
    text(ctx, String(k.number), x + 82, ry + 18, 14, '#ffffff');
    text(ctx, k.name + (k.isPlayer ? ' (Kamu)' : ''), x + 110, ry + 18, 20, k.isPlayer ? PALETTE.gold : '#eaf4ff', 'left', 800);
    const timeStr = k.finishTime != null ? fmtTime(k.finishTime) : 'Lap ' + Math.min(k.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS;
    text(ctx, timeStr, x + w - 32, ry + 18, 19, '#9fd8ff', 'right', 800);
  });
  const best = p.bestLap != null ? 'Lap terbaikmu: ' + fmtTime(p.bestLap) : '';
  if (best) text(ctx, best, x + w / 2, y + h - 92, 19, '#9fd8ff', 'center', 700);
  drawButton(ctx, state, 'again', x + 28, y + h - 68, 202, 54, 'BALAPAN LAGI', { primary: true, size: 21 });
  drawButton(ctx, state, 'menu', x + w - 230, y + h - 68, 202, 54, 'MENU', { size: 21 });
}

function drawCountdown(ctx, state) {
  const t = state.countdownT; // 3.6 -> 0
  const stage = t > 2.6 ? 0 : t > 1.6 ? 1 : t > 0.6 ? 2 : 3;
  panel(ctx, VIEW_W / 2 - 150, 150, 300, 118, 24);
  for (let i = 0; i < 3; i++) {
    const on = stage > i;
    const go = stage === 3;
    ctx.fillStyle = go ? '#37e05a' : on ? '#ff2b2b' : 'rgba(255,255,255,0.18)';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
    ctx.shadowColor = go ? '#37e05a' : '#ff2b2b';
    ctx.shadowBlur = on || go ? 20 : 0;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 82 + i * 82, 196, 31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  const label = stage === 3 ? 'GO!' : String(3 - stage);
  text(ctx, label, VIEW_W / 2, 248, 30, stage === 3 ? '#37e05a' : '#ffffff');
}

function drawMessage(ctx, state) {
  const m = state.message;
  if (!m || state.animTime > m.until) return;
  const age = state.animTime - m.at;
  const pop = age < 0.22 ? 0.6 + (age / 0.22) * 0.4 : 1;
  const fade = clamp((m.until - state.animTime) / 0.35, 0, 1);
  ctx.save();
  ctx.translate(VIEW_W / 2, 238);
  ctx.scale(pop, pop);
  ctx.globalAlpha = fade;
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0b2a5b'; ctx.lineWidth = 18;
  ctx.strokeText(m.text, 0, 0);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
  ctx.strokeText(m.text, 0, 0);
  ctx.fillStyle = m.color || PALETTE.gold;
  ctx.fillText(m.text, 0, 0);
  if (m.sub) text(ctx, m.sub, 0, 58, 25, '#ffffff');
  ctx.restore();
}

export function drawHUD(ctx, state) {
  state.buttons = [];
  if (state.flash > 0) {
    ctx.fillStyle = 'rgba(255,250,190,' + clamp(state.flash, 0, 0.55) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const inRace = ['countdown', 'race', 'finish', 'paused'].includes(state.mode);
  if (inRace || state.shot) {
    drawLapPos(ctx, state);
    if (state.showStandings) drawStandings(ctx, state);
    drawMinimap(ctx, state);
    drawItemSlot(ctx, state);
    if (state.showTimer) {
      panel(ctx, VIEW_W / 2 - 118, 16, 236, 56, 16);
      text(ctx, fmtTime(state.raceTime), VIEW_W / 2, 38, 27, '#ffffff');
      const best = state.player.bestLap != null ? 'Terbaik ' + fmtTime(state.player.bestLap) : 'Lap ' + Math.min(state.player.lap, TOTAL_LAPS) + ' dari ' + TOTAL_LAPS;
      text(ctx, best, VIEW_W / 2, 60, 14.5, '#9fd8ff', 'center', 700);
    }
    if (state.showTitle) {
      drawLogo(ctx, VIEW_W / 2, 88, 0.95);
      panel(ctx, VIEW_W / 2 - 238, 164, 476, 42, 21);
      text(ctx, '3 LAP \u2022 8 KART \u2022 ITEM & DRIFT', VIEW_W / 2, 186, 22, '#ffffff');
      // Panel lampu start di aspal kosong kanan garis start (preset cover).
      const lx = 738, ly = 442;
      panel(ctx, lx - 98, ly - 34, 196, 68, 16);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#37e05a';
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.shadowColor = '#37e05a'; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(lx - 68 + i * 36, ly, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      text(ctx, 'GO!', lx + 58, ly + 1, 27, '#37e05a');
    }
    if (state.mode === 'race' && state.raceTime < 11 && !state.shot) {
      panel(ctx, VIEW_W / 2 - 330, VIEW_H - 52, 660, 38, 19);
      text(ctx, 'W gas · A/D belok · Shift drift · E pakai item · P jeda', VIEW_W / 2, VIEW_H - 32, 18.5, '#eaf4ff', 'center', 700);
    }
    if (state.wrongWay && state.mode === 'race') {
      panel(ctx, VIEW_W / 2 - 170, 128, 340, 58, 16);
      text(ctx, '⚠ SALAH ARAH!', VIEW_W / 2, 158, 30, '#ff5a5a');
    }
  }
  if (state.mode === 'countdown') drawCountdown(ctx, state);
  if (state.mode === 'menu') drawMenu(ctx, state);
  if (state.mode === 'finish') drawFinish(ctx, state);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(6,30,66,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, VIEW_W / 2 - 230, 240, 460, 300, 24);
    text(ctx, 'JEDA', VIEW_W / 2, 300, 54, PALETTE.gold);
    drawButton(ctx, state, 'resume', VIEW_W / 2 - 150, 348, 300, 58, 'LANJUT', { primary: true, size: 26 });
    drawButton(ctx, state, 'restart', VIEW_W / 2 - 150, 420, 300, 54, 'ULANG BALAPAN', { size: 22 });
  }
  drawMessage(ctx, state);
  if (state.muted) {
    panel(ctx, VIEW_W - 92, 124, 74, 40, 12);
    text(ctx, '🔇 M', VIEW_W - 55, 145, 19, '#ffffff');
  }
}
