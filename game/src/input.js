// Keyboard + mouse input for LANTERNFALL.
// WASD / arrows move, mouse aims, hold click (or Z) to fire, Shift / X to dash,
// Space or E for a nova bomb, P or Esc to pause, M to mute, R to restart instantly.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_NOVA = 16;

export function createInput(canvas) {
  const keys = new Set();
  let queued = 0;
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2 - 120, down: false };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === 'Enter' || event.key === ' ') queued |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') queued |= ACTION_PAUSE;
    if (event.key === 'r' || event.key === 'R') queued |= ACTION_RESTART;
    if (event.key === 'm' || event.key === 'M') queued |= ACTION_MUTE;
    if (event.key === 'e' || event.key === 'E') queued |= ACTION_NOVA;
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * FIELD.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * FIELD.height;
  }
  function onMouseDown(event) {
    trackMouse(event);
    mouse.down = true;
    if (event.button === 0) queued |= ACTION_CONFIRM;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    firing() {
      return mouse.down || keys.has('z');
    },
    dashPressed() {
      return keys.has('shift') || keys.has('x');
    },
    takeActions() {
      const out = queued;
      queued = 0;
      return out;
    },
  };
}
