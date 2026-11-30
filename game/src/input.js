// Keyboard and pointer input. Held keys steer the ship and set the sails; one-shot presses
// (start or restart, fire, pause, mute) are queued as bit flags and taken once by the loop, so
// a press between two frames is never lost and never counted twice. The mouse sets the cannon
// aim; a click fires. A key released while the tab is hidden never sends keyup: letting go of
// everything on blur keeps the ship from sailing on by itself.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;
export const ACTION_MUTE = 8;
/** Swap the guns between round shot and chain shot. */
export const ACTION_CHAIN = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const FIRE = new Set(['Space']);
// P and Esc pause; the Pause/Break key does the same on keyboards that have one.
const PAUSE = new Set(['KeyP', 'Escape', 'Pause']);
const MUTE = new Set(['KeyM']);
// C swaps the load between round shot and chain shot.
const CHAIN = new Set(['KeyC']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  // Aim in canvas pixels, updated from pointer position; null until the pointer moves.
  let aimX = null;
  let aimY = null;

  function scaleEvent(event) {
    const rect = target.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (FIRE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_FIRE;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (CHAIN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CHAIN;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  target.addEventListener('pointermove', (event) => {
    const p = scaleEvent(event);
    aimX = p.x;
    aimY = p.y;
  });
  target.addEventListener('pointerdown', (event) => {
    const p = scaleEvent(event);
    aimX = p.x;
    aimY = p.y;
    actions |= ACTION_FIRE;
  });

  return {
    /** -1 to slow the sails, 1 to fill them, 0 to hold speed. */
    sail() {
      return (up ? 1 : 0) - (down ? 1 : 0);
    },
    /** -1 to turn to port, 1 to starboard, 0 to hold course. */
    turn() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The aim point in canvas pixels, or null before the pointer has moved. */
    aim() {
      return aimX === null ? null : { x: aimX, y: aimY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
