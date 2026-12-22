// input.js — keyboard (WASD/panah, drift, item, pause, restart, mute) + mouse.
export const keys = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: false };
let onFirstInteraction = null;
let onActionKey = null;

export function initInput(canvas, hooks) {
  onFirstInteraction = hooks.onFirstInteraction;
  onActionKey = hooks.onActionKey;
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    if (!keys.has(code)) {
      if (onFirstInteraction) onFirstInteraction();
      if (onActionKey) onActionKey(code);
    }
    keys.add(code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  const toLocal = (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  };
  canvas.addEventListener('pointermove', toLocal);
  canvas.addEventListener('pointerdown', (e) => {
    toLocal(e);
    mouse.down = true;
    mouse.clicked = true;
    if (onFirstInteraction) onFirstInteraction();
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
}

// Kontrol pemain dari keyboard; tahan klik mouse di layar = gas.
export function playerControl(state) {
  const up = keys.has('KeyW') || keys.has('ArrowUp') || (mouse.down && state.mode === 'race' && !state.pointerOnButton);
  const down = keys.has('KeyS') || keys.has('ArrowDown');
  const left = keys.has('KeyA') || keys.has('ArrowLeft');
  const right = keys.has('KeyD') || keys.has('ArrowRight');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space'),
  };
}

export function consumeClick() {
  const was = mouse.clicked;
  mouse.clicked = false;
  return was;
}

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
