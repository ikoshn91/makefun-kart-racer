// shots.js — penempatan grid start dan preset screenshot deterministik (?shot=...).
// Preset membekukan simulasi pada momen yang ditata persis untuk cover/race/item/finish.
import { GRID_ORDER, TOTAL_LAPS, makeRng } from './config.js';
import { pointAt, START_S, TRACK_LENGTH, nearestSampleGlobal } from './track.js';
import { spawnParticles } from './render.js';
import { ITEMS } from './items.js';

// Letakkan kart pada jarak busur s + offset lateral, dengan total progres tertentu.
export function placeKart(k, s, lateral, total, speed = 0, angleOffset = 0) {
  const p = pointAt(s, lateral);
  k.x = p.x; k.y = p.y;
  k.angle = p.angle + angleOffset;
  k.vx = Math.cos(p.angle) * speed;
  k.vy = Math.sin(p.angle) * speed;
  k.speedF = speed;
  k.idx = nearestSampleGlobal(k.x, k.y);
  k.s = p.s != null ? p.s : s;
  k.prevS = k.s;
  k.total = total;
  k.lap = total < 0 ? 1 : Math.min(TOTAL_LAPS, Math.floor(total / TRACK_LENGTH) + 1);
  k.steerVis = 0;
  k.drifting = false; k.driftCharge = 0;
  k.boostT = 0; k.starT = 0; k.spinT = 0; k.slowT = 0;
  k.item = null; k.rouletteT = 0; k.pendingItem = null;
  k.finished = false; k.finishTime = null;
  k.bestLap = null; k.lastLap = null; k.lapStart = 0;
  return k;
}

export function setupGrid(state) {
  state.bananas = []; state.shells = []; state.particles = [];
  state.skids = []; state.floaters = [];
  const { boxes, pads } = state.pickupFactory();
  state.boxes = boxes; state.pads = pads;
  for (let slot = 0; slot < 8; slot++) {
    const kart = state.karts[GRID_ORDER[slot]];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const s = START_S - 84 - row * 104;
    const lateral = col === 0 ? -45 : 45;
    placeKart(kart, s, lateral, s - START_S, 0);
    kart.position = slot + 1;
  }
  state.camera = { x: 1022, y: 1462, zoom: 0.84 };
}

function ageParticles(state, rng) {
  for (const p of state.particles) {
    p.life = rng() * p.maxLife * 0.75;
    p.x += p.vx * p.life;
    p.y += p.vy * p.life - (p.kind === 'confetti' ? 60 * p.life : 0);
  }
}

function scatterOthers(state, playerTotal, sBase, lapBase, rng) {
  // Rival di depan & belakang pemain dengan total berurutan agar posisi terbaca.
  const gaps = [150, -130, -260, -410, -560, -730, -920];
  let gi = 0;
  for (const k of state.karts) {
    if (k.isPlayer) continue;
    const gap = gaps[gi++];
    const total = playerTotal + gap;
    const s = sBase + gap;
    placeKart(k, s, (rng() - 0.5) * 96, total, 330, (rng() - 0.5) * 0.14);
    k.lap = lapBase;
  }
}

export function setupShot(state, name, helpers) {
  const rng = makeRng(777);
  state.shot = name;
  state.frozen = true;
  state.animTime = 2.35;
  state.message = null;
  state.wrongWay = false;
  state.flash = 0; state.shake = 0;

  if (name === 'cover') {
    setupGrid(state);
    state.mode = 'race';
    state.raceTime = 0;
    state.showTitle = true; state.showStandings = false; state.showTimer = false;
    state.player.item = null;
    // Kamera cover lebih dekat agar grid kart besar di thumbnail; garis start di tengah,
    // deretan item box + boost pad tetap masuk frame kanan, payung bawah tetap terlihat.
    state.camera = { x: 985, y: 1455, zoom: 0.95 };
    // Confetti statis di atas grid + asap knalpot tipis.
    spawnParticles(state, 880, 1480, 'confetti', 70, rng);
    spawnParticles(state, 1180, 1500, 'confetti', 40, rng);
    ageParticles(state, rng);
    helpers.computePositions(state);
    state.player.position = 3;
  } else if (name === 'race') {
    setupGrid(state);
    const sBase = START_S + TRACK_LENGTH * 0.258;
    const playerTotal = TRACK_LENGTH + TRACK_LENGTH * 0.258;
    placeKart(state.player, sBase, -18, playerTotal, 392, 0.46);
    state.player.lap = 2;
    state.player.drifting = true;
    state.player.driftDir = 1;
    state.player.driftCharge = 0.85;
    state.player.steerVis = 0.85;
    state.player.boostT = 0.7;
    state.player.item = 'kelapa';
    state.player.bestLap = 16.8;
    scatterOthers(state, playerTotal, sBase, 2, rng);
    // Kelapa meluncur di depan, pisang di trek, asap drift + bekas ban.
    const shellP = pointAt(sBase + 235, 24);
    state.shells.push({
      x: shellP.x, y: shellP.y,
      vx: Math.cos(shellP.angle) * 640, vy: Math.sin(shellP.angle) * 640,
      owner: 0, life: 3, grace: 0, spin: 1.2,
    });
    const bananaP = pointAt(sBase + 96, -64);
    state.bananas.push({ x: bananaP.x, y: bananaP.y, owner: 2, armT: 0, phase: 2 });
    for (let i = 0; i < 24; i++) {
      for (const wheel of [-35, -1]) {
        const a = pointAt(sBase - i * 14, wheel + i * 1.7);
        const b = pointAt(sBase - (i + 1) * 14, wheel + (i + 1) * 1.7);
        state.skids.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, life: 5 });
      }
    }
    spawnParticles(state, state.player.x - 52, state.player.y + 34, 'smoke', 18, rng);
    spawnParticles(state, state.player.x - 58, state.player.y + 10, 'spark', 16, rng);
    ageParticles(state, rng);
    state.mode = 'race';
    state.raceTime = 31.4;
    state.showTitle = false; state.showStandings = true; state.showTimer = true;
    state.camera = { x: 2132, y: state.player.y - 36, zoom: 0.97 };
    helpers.computePositions(state);
  } else if (name === 'item') {
    setupGrid(state);
    const sBase = START_S + 362;
    const playerTotal = 362;
    placeKart(state.player, sBase, 6, playerTotal, 368, 0.05);
    state.player.item = 'turbo';
    state.player.boostT = 0.55;
    // Posisi 5: empat rival di depan (sebagian dekat kotak), tiga di belakang.
    const gaps = [430, 308, 196, 96, -164, -338, -518];
    let gi = 0;
    for (const k of state.karts) {
      if (k.isPlayer) continue;
      const gap = gaps[gi++];
      placeKart(k, sBase + gap, (rng() - 0.5) * 100, playerTotal + gap, 340, (rng() - 0.5) * 0.12);
    }
    state.floaters.push({ x: state.player.x, y: state.player.y - 86, text: '+ ' + ITEMS.turbo.name + '!', life: 0.25, color: '#ffd23e', size: 40 });
    spawnParticles(state, state.player.x, state.player.y - 30, 'spark', 30, rng);
    spawnParticles(state, state.player.x - 50, state.player.y + 8, 'spark', 14, rng);
    ageParticles(state, rng);
    state.mode = 'race';
    state.raceTime = 4.2;
    state.showTitle = false; state.showStandings = true; state.showTimer = true;
    state.camera = { x: state.player.x + 120, y: state.player.y - 96, zoom: 0.98 };
    helpers.computePositions(state);
  } else if (name === 'finish') {
    setupGrid(state);
    const playerTotal = TRACK_LENGTH * TOTAL_LAPS + 14;
    placeKart(state.player, START_S + 14, -16, playerTotal, 350, 0.04);
    state.player.lap = TOTAL_LAPS;
    state.player.finished = true;
    state.player.finishTime = 52.4;
    state.player.bestLap = 15.9;
    state.player.item = null;
    const gaps = [-190, -360, -540, -760, -1010, -1290, -1600];
    let gi = 0;
    for (const k of state.karts) {
      if (k.isPlayer) continue;
      const gap = gaps[gi++];
      placeKart(k, START_S + 14 + gap, (rng() - 0.5) * 96, playerTotal + gap, 330, (rng() - 0.5) * 0.12);
      k.lap = TOTAL_LAPS;
      if (gi <= 2) { k.finished = true; k.finishTime = 52.4 + gi * 1.7; }
    }
    spawnParticles(state, state.player.x + 30, state.player.y - 70, 'confetti', 110, rng);
    spawnParticles(state, state.player.x - 160, state.player.y - 40, 'confetti', 50, rng);
    ageParticles(state, rng);
    state.floaters.push({ x: state.player.x - 128, y: state.player.y - 104, text: 'FINISH!', life: 0.15, color: '#ffd23e', size: 52 });
    state.mode = 'finish';
    state.raceTime = 52.4;
    state.showTitle = false; state.showStandings = false; state.showTimer = false;
    state.camera = { x: 1120, y: 1458, zoom: 0.9 };
    helpers.computePositions(state);
    state.player.position = 1;
  }
  return state;
}
