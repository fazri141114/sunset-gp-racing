// input.js — keyboard (arrows or WASD, Space to drift, R to restart,
// M to mute, P/Esc to pause) and mouse (click the menu buttons). One
// object holds the current driving input; clicks are delivered as events
// the game loop consumes.
export function makeInput(canvas) {
  const keys = new Set();
  const clicks = [];
  const state = { steer: 0, throttle: false, brake: false, handbrake: false };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'drift',
    KeyR: 'restart', KeyM: 'mute', KeyP: 'pause', Escape: 'pause',
    Enter: 'enter',
  };

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) keys.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({ x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    // Recomputed every frame from the held keys.
    poll() {
      state.steer = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      state.throttle = keys.has('up');
      state.brake = keys.has('down');
      state.handbrake = keys.has('drift');
      return state;
    },
    pressed(action) {
      if (keys.has(action)) { keys.delete(action); return true; }
      return false;
    },
    has(action) { return keys.has(action); },
    takeClicks() { return clicks.splice(0, clicks.length); },
    // A click inside a rectangle (canvas coordinates).
    clickedIn(x, y, w, h) {
      const list = this.takeClicks();
      return list.some((c) => c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h);
    },
  };
}
