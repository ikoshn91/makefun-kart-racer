// ai.js — pengemudi AI: mengikuti racing line spline, drift di tikungan,
// rubber-banding ringan, menghindari pisang, dan memakai item.
import { clamp, angleDiff } from './config.js';
import { pointAt, START_S, TRACK_LENGTH } from './track.js';

// Hasilkan kontrol untuk satu kart AI pada langkah ini.
export function aiControl(state, k, dt) {
  const diff = state.difficulty;
  // Rubber-banding: yang tertinggal jauh sedikit lebih cepat, pemimpin sedikit santai.
  const gap = state.player.total - k.total;
  const rubber = clamp(gap / 5200, -0.045, 0.065);
  k.skill = (0.94 + k.aiSkillBase * 0.09) * diff.aiSpeed + rubber;

  // Target di depan pada racing line; offset lateral bergeser perlahan (variasi jalur).
  const lookAhead = 105 + Math.abs(k.speedF) * 0.42;
  let lateral = k.laneOffset + Math.sin(state.time * 0.35 + k.aiPhase) * 26;
  // Hindari pisang yang tepat di depan.
  for (const b of state.bananas) {
    const dx = b.x - k.x, dy = b.y - k.y;
    const ahead = dx * Math.cos(k.angle) + dy * Math.sin(k.angle);
    const side = -dx * Math.sin(k.angle) + dy * Math.cos(k.angle);
    if (ahead > 30 && ahead < 190 && Math.abs(side) < 46 && state.rng() < 0.92) {
      lateral += side > 0 ? -58 : 58;
    }
  }
  // Sebagian AI berani mengambil shortcut papan bila sedang di dekat pintu masuk.
  let target;
  const relS = ((k.s - START_S) % TRACK_LENGTH + TRACK_LENGTH) % TRACK_LENGTH;
  const shortcutWindow = TRACK_LENGTH * 0.265;
  if (k.takesShortcut && relS > shortcutWindow - 260 && relS < shortcutWindow + 700) {
    target = { x: 2132, y: 760 };
    if (Math.hypot(k.x - target.x, k.y - target.y) < 150) target = pointAt(k.s + lookAhead, 0);
  } else {
    target = pointAt(k.s + lookAhead, clamp(lateral, -62, 62));
  }
  const desired = Math.atan2(target.y - k.y, target.x - k.x);
  const steerErr = angleDiff(desired, k.angle);
  const steer = clamp(steerErr * 2.6, -1, 1);

  // Kecepatan target dari kelengkungan trek di depan.
  const curveAhead = Math.max(pointAt(k.s + 190, 0).curve, pointAt(k.s + 330, 0).curve * 0.85);
  let targetSpeed = 372 * k.skill;
  if (curveAhead > 0.55) targetSpeed = Math.min(targetSpeed, 372 - (curveAhead - 0.55) * 300);
  if (Math.abs(steerErr) > 0.85) targetSpeed = Math.min(targetSpeed, 190);
  let throttle = 1;
  if (k.speedF > targetSpeed + 26) throttle = -0.55;
  else if (k.speedF > targetSpeed) throttle = 0.25;
  if (k.offroad) throttle = 1; // gas terus untuk kembali ke aspal

  // Drift berniat di tikungan tajam saat kecepatan cukup.
  const drift = curveAhead > 0.62 && k.speedF > 235 && Math.abs(steer) > 0.45 && k.aiSkillBase > 0.35;

  // Pakai item setelah jeda acak; petir/bintang dipakai lebih cepat saat tertinggal.
  k.aiItemT -= dt;
  let useItem = false;
  if (k.item && k.aiItemT <= 0) {
    useItem = true;
    k.aiItemT = 1.6 + state.rng() * 3.2;
  }
  return { throttle, steer, drift, useItem };
}
