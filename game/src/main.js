// main.js — keadaan permainan, loop balapan, progres lap/posisi, kamera, dan event.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, TOTAL_LAPS, DIFFICULTIES, makeRng, clamp } from './config.js';
import { TRACK_LENGTH, SAMPLES } from './track.js';
import { createKart, stepKart, collideKarts } from './kart.js';
import { aiControl } from './ai.js';
import { createPickups, updateItems, useItem, hitKart, ITEMS } from './items.js';
import { buildWorldCanvas, renderWorld, spawnParticles, updateParticles } from './render.js';
import { drawHUD } from './hud.js';
import { initInput, playerControl, consumeClick, mouse, pointInRect } from './input.js';
import { initAudio, setMuted, isMuted, updateEngine, sfx } from './audio.js';
import { setupGrid, setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '20261222', 10) || 20261222;

const state = {
  mode: 'menu', // menu | countdown | race | finish | paused
  frozen: false, shot: null,
  rng: makeRng(seed),
  karts: Array.from({ length: 8 }, (_, i) => createKart(i)),
  boxes: [], pads: [], bananas: [], shells: [],
  particles: [], skids: [], floaters: [],
  camera: { x: 1010, y: 1466, zoom: 0.86 },
  difficulty: DIFFICULTIES[1],
  time: 0, animTime: 0, raceTime: 0, countdownT: 0, countdownStage: -1,
  message: null, buttons: [], mouse,
  showTitle: false, showStandings: true, showTimer: true,
  wrongWay: false, shake: 0, flash: 0, muted: false,
  finishDelay: -1, pointerOnButton: false,
  worldCanvas: buildWorldCanvas(),
  pickupFactory: createPickups,
};
state.player = state.karts[0];
// Variasi kemampuan & jalur AI yang tetap per pembalap.
state.karts.forEach((k, i) => {
  k.aiSkillBase = [0, 0.96, 0.93, 0.89, 0.86, 0.83, 0.8, 0.77][i];
  k.laneOffset = [-14, 26, -34, 12, -8, 38, -44, 20][i];
  k.takesShortcut = i === 2 || i === 5;
});

export function computePositions(st) {
  const sorted = [...st.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

function showMessage(text, sub = '', color = '#ffc400', dur = 2.0) {
  state.message = { text, sub, color, at: state.animTime, until: state.animTime + dur };
}

function resetRace() {
  state.rng = makeRng(seed + Math.floor(state.time * 10));
  setupGrid(state);
  state.raceTime = 0;
  state.finishDelay = -1;
  state.message = null;
  state.showTitle = false; state.showStandings = true; state.showTimer = true;
  state.mode = 'countdown';
  state.countdownT = 3.6;
  state.countdownStage = -1;
  computePositions(state);
}

function toMenu() {
  setupGrid(state);
  state.mode = 'menu';
  state.message = null;
  computePositions(state);
}

// Progres trek: akumulasi delta jarak busur (menangani wrap & shortcut).
function updateProgress(k, events) {
  let delta = k.s - k.prevS;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  delta = clamp(delta, -46, 46);
  const prevTotal = k.total;
  k.total += delta;
  k.prevS = k.s;
  if (state.mode !== 'race') return;
  // Melewati garis start/finish.
  const prevLapIndex = Math.floor(prevTotal / TRACK_LENGTH);
  const lapIndex = Math.floor(k.total / TRACK_LENGTH);
  if (lapIndex > prevLapIndex && k.total > 0) {
    if (lapIndex >= 1 && k.lapStart > 0) {
      const lapTime = state.raceTime - k.lapStart;
      k.lastLap = lapTime;
      if (k.bestLap == null || lapTime < k.bestLap) k.bestLap = lapTime;
    }
    k.lapStart = state.raceTime;
    k.lap = Math.min(TOTAL_LAPS, lapIndex + 1);
    if (lapIndex >= TOTAL_LAPS && !k.finished) {
      k.finished = true;
      k.finishTime = state.raceTime;
      events.push({ type: 'finished', kart: k });
    } else if (k.isPlayer && lapIndex === TOTAL_LAPS - 1) {
      showMessage('LAP TERAKHIR!', 'Gas terus, podium menanti!', '#ff8a00', 2.2);
      sfx.lap();
    } else if (k.isPlayer && lapIndex >= 1) {
      showMessage('LAP ' + k.lap + '/' + TOTAL_LAPS, '', '#35d6ff', 1.5);
      sfx.lap();
    }
  }
}

function handleEvents(events) {
  for (const ev of events) {
    const nearPlayer = ev.kart ? ev.kart.isPlayer : true;
    if (ev.type === 'pickup') {
      spawnParticles(state, ev.x, ev.y, 'spark', 16, state.rng);
      if (nearPlayer) sfx.pickup();
    } else if (ev.type === 'itemReady') {
      if (nearPlayer) {
        sfx.itemReady();
        state.floaters.push({
          x: ev.kart.x, y: ev.kart.y - 78,
          text: '+ ' + ITEMS[ev.item].name + '!', life: 0, color: '#ffd23e', size: 36,
        });
      }
    } else if (ev.type === 'boost' || ev.type === 'pad') {
      spawnParticles(state, ev.kart.x, ev.kart.y, 'spark', 12, state.rng);
      if (nearPlayer) (ev.type === 'boost' ? sfx.boost : sfx.pad)();
    } else if (ev.type === 'throw') {
      if (nearPlayer) sfx.throwItem();
    } else if (ev.type === 'drop') {
      if (nearPlayer) sfx.drop();
    } else if (ev.type === 'star') {
      spawnParticles(state, ev.kart.x, ev.kart.y, 'spark', 26, state.rng);
      if (nearPlayer) sfx.star();
    } else if (ev.type === 'lightning') {
      state.flash = 0.55;
      state.shake = Math.max(state.shake, 0.5);
      for (const k of state.karts) {
        if (k !== ev.kart) spawnParticles(state, k.x, k.y - 24, 'zap', 10, state.rng);
      }
      sfx.lightning();
      if (!ev.kart.isPlayer) showMessage('PETIR!', 'Kamu melambat sesaat!', '#ffe93e', 1.3);
    } else if (ev.type === 'hit') {
      spawnParticles(state, ev.kart.x, ev.kart.y - 18, 'spark', 20, state.rng);
      if (nearPlayer) { sfx.hit(); state.shake = Math.max(state.shake, 0.65); }
      else if (ev.cause) sfx.bounce();
    } else if (ev.type === 'bounce' || ev.type === 'shatter') {
      spawnParticles(state, ev.x, ev.y, 'spark', 8, state.rng);
      if (Math.hypot(ev.x - state.player.x, ev.y - state.player.y) < 760) sfx.bounce();
    } else if (ev.type === 'finished') {
      spawnParticles(state, ev.kart.x, ev.kart.y - 40, 'confetti', 70, state.rng);
      if (ev.kart.isPlayer) {
        showMessage('FINISH!', '', '#ffd23e', 2.4);
        state.finishDelay = 1.5;
        sfx.fanfare();
      }
    }
  }
}

function emitKartParticles(k, dt) {
  const backX = k.x - Math.cos(k.angle) * 38;
  const backY = k.y - Math.sin(k.angle) * 38;
  if (k.drifting && state.rng() < 0.85) {
    spawnParticles(state, backX, backY, 'smoke', 2, state.rng);
    const sideX = -Math.sin(k.angle), sideY = Math.cos(k.angle);
    for (const side of [-17, 17]) {
      const wx = backX + sideX * side, wy = backY + sideY * side;
      if (k._skidPrev && k._skidPrev[side]) {
        state.skids.push({ x1: k._skidPrev[side][0], y1: k._skidPrev[side][1], x2: wx, y2: wy, life: 6 });
      }
      k._skidPrev = k._skidPrev || {};
      k._skidPrev[side] = [wx, wy];
    }
    if (state.skids.length > 700) state.skids.splice(0, state.skids.length - 700);
  } else {
    k._skidPrev = null;
  }
  if (k.offroad && Math.abs(k.speedF) > 120 && state.rng() < 0.6) {
    spawnParticles(state, backX, backY, 'smoke', 1, state.rng);
  }
  if (k.starT > 0 && state.rng() < 0.7) {
    spawnParticles(state, k.x, k.y, 'spark', 1, state.rng);
  }
  if (k.boostT > 0 && state.rng() < 0.8) {
    spawnParticles(state, backX, backY, 'spark', 1, state.rng);
  }
}

function stepRace(dt) {
  const events = [];
  const racing = state.mode === 'race';
  if (racing) state.raceTime += dt;

  for (const k of state.karts) {
    let ctrl;
    if (k.isPlayer) {
      ctrl = racing && !k.finished ? playerControl(state) : { throttle: k.finished ? 0.6 : 0, steer: 0, drift: false };
      if (k.finished) ctrl = aiControl(state, k, dt); // autopilot setelah finish
    } else {
      ctrl = racing ? aiControl(state, k, dt) : { throttle: 0, steer: 0, drift: false };
      if (racing && ctrl.useItem) useItem(state, k, events);
    }
    stepKart(k, ctrl, dt);
    updateProgress(k, events);
    emitKartParticles(k, dt);
  }
  collideKarts(state.karts, (victim) => hitKart(victim, events, 'bintang'));
  if (racing) updateItems(state, dt, events);
  computePositions(state);
  handleEvents(events);

  // Arah salah untuk pemain.
  const p = state.player;
  const sm = SAMPLES[p.idx];
  const headingDot = Math.cos(p.angle) * sm.tx + Math.sin(p.angle) * sm.ty;
  state.wrongWay = racing && headingDot < -0.35 && Math.abs(p.speedF) > 70 && !p.finished;

  if (state.finishDelay > 0) {
    state.finishDelay -= dt;
    if (state.finishDelay <= 0 && state.mode === 'race') state.mode = 'finish';
  }
}

function updateCamera(dt) {
  const p = state.player;
  let tx, ty, tz;
  if (state.mode === 'menu') {
    tx = 1010 + Math.sin(state.animTime * 0.14) * 130;
    ty = 1466 + Math.cos(state.animTime * 0.11) * 44;
    tz = 0.86;
  } else if (state.mode === 'countdown') {
    tx = p.x + 190; ty = p.y - 70; tz = 0.88;
  } else {
    tx = p.x + p.vx * 0.24;
    ty = p.y + p.vy * 0.24;
    tz = p.boostT > 0 ? 0.9 : 0.97;
  }
  const blend = 1 - Math.exp(-dt * (state.mode === 'race' ? 5.2 : 2.2));
  state.camera.x += (tx - state.camera.x) * blend;
  state.camera.y += (ty - state.camera.y) * blend;
  state.camera.zoom += (tz - state.camera.zoom) * (1 - Math.exp(-dt * 2.6));
  const halfW = VIEW_W / 2 / state.camera.zoom;
  const halfH = VIEW_H / 2 / state.camera.zoom;
  state.camera.x = clamp(state.camera.x, halfW - 130, WORLD_W - halfW + 40);
  state.camera.y = clamp(state.camera.y, halfH - 110, WORLD_H - halfH + 40);
}

function handleButtons() {
  state.pointerOnButton = state.buttons.some((b) => pointInRect(mouse.x, mouse.y, b));
  if (!consumeClick()) return;
  const btn = state.buttons.find((b) => pointInRect(mouse.x, mouse.y, b));
  if (!btn) return;
  sfx.click();
  if (btn.id === 'start' || btn.id === 'again' || btn.id === 'restart') resetRace();
  else if (btn.id === 'menu') toMenu();
  else if (btn.id === 'resume') state.mode = 'race';
  else if (btn.id.startsWith('diff:')) {
    state.difficulty = DIFFICULTIES.find((d) => d.id === btn.id.slice(5)) || state.difficulty;
  }
}

initInput(canvas, {
  onFirstInteraction: () => initAudio(),
  onActionKey: (code) => {
    if (code === 'KeyM') {
      state.muted = setMuted(!isMuted());
    } else if (code === 'KeyP' || code === 'Escape') {
      if (state.mode === 'race') state.mode = 'paused';
      else if (state.mode === 'paused') state.mode = 'race';
    } else if (code === 'KeyR') {
      if (state.mode !== 'menu') resetRace();
    } else if (code === 'KeyE' || code === 'Enter') {
      if (state.mode === 'race') {
        const events = [];
        useItem(state, state.player, events);
        handleEvents(events);
      } else if (state.mode === 'menu' && code === 'Enter') {
        resetRace();
      } else if (state.mode === 'finish' && code === 'Enter') {
        resetRace();
      }
    }
  },
});

// Keadaan awal: menu di atas grid, atau preset screenshot beku.
setupGrid(state);
computePositions(state);
const shotName = params.get('shot');
if (shotName) setupShot(state, shotName, { computePositions });

let lastTs = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(ts) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (ts - lastTs) / 1000);
  lastTs = ts;
  if (state.frozen) {
    renderWorld(ctx, state);
    drawHUD(ctx, state);
    return;
  }
  state.animTime += dt;
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 2.4);
  state.flash = Math.max(0, state.flash - dt * 1.8);

  if (state.mode === 'countdown') {
    state.countdownT -= dt;
    const stage = state.countdownT > 2.6 ? 0 : state.countdownT > 1.6 ? 1 : state.countdownT > 0.6 ? 2 : 3;
    if (stage !== state.countdownStage) {
      state.countdownStage = stage;
      if (stage < 3) sfx.countBeep();
      else {
        sfx.goBeep();
        showMessage('GO!', '', '#37e05a', 1.1);
        state.mode = 'race';
        state.raceTime = 0;
        for (const k of state.karts) k.lapStart = 0;
      }
    }
  }

  if (state.mode === 'race' || state.mode === 'countdown' || state.mode === 'finish') {
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard++ < 6) {
      if (state.mode !== 'finish') stepRace(STEP);
      else {
        // Di panel finish, AI tetap melaju di latar.
        const events = [];
        for (const k of state.karts) {
          stepKart(k, aiControl(state, k, STEP), STEP);
          updateProgress(k, events);
          emitKartParticles(k, STEP);
        }
        computePositions(state);
      }
      accumulator -= STEP;
    }
    if (guard >= 6) accumulator = 0;
  }
  updateParticles(state, dt);
  updateCamera(dt);
  updateEngine(state.player.speedF / 380, state.mode === 'race');
  renderWorld(ctx, state);
  drawHUD(ctx, state);
  handleButtons();
}
requestAnimationFrame(frame);

// Paparan untuk pengujian headless (bukan untuk gameplay).
window.__kartPantai = state;
window.__kartPantaiReset = resetRace;
