// Labirin Lentera — keyboard and mouse input.
// One job: turn key presses and canvas clicks into game intents.
// It knows nothing about maze rules; game.js decides what a move means.

const KEY_DIRS = {
  ArrowUp: 'N', KeyW: 'N',
  ArrowRight: 'E', KeyD: 'E',
  ArrowDown: 'S', KeyS: 'S',
  ArrowLeft: 'W', KeyA: 'W',
};

/**
 * Attach input handlers to the canvas.
 * callbacks: { onMove(dir), onConfirm(), onRestart(), onMute(), onClickTile(x, y),
 *              onClickButton(name) } — the game wires each to its own logic.
 * Returns { detach(), heldDir() }.
 */
export function attachInput(canvas, callbacks) {
  let held = null; // currently held movement direction, if any
  const heldKeys = new Set();

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onKeyDown(event) {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!heldKeys.has(event.code)) {
        heldKeys.add(event.code);
        held = dir;
        callbacks.onMove(dir);
      }
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      callbacks.onConfirm();
      return;
    }
    if (event.code === 'KeyR') {
      callbacks.onRestart();
      return;
    }
    if (event.code === 'KeyM') {
      callbacks.onMute();
    }
  }

  function onKeyUp(event) {
    heldKeys.delete(event.code);
    if (held && KEY_DIRS[event.code] === held) {
      // Fall back to another held movement key, if one is still down.
      held = null;
      for (const code of heldKeys) {
        if (KEY_DIRS[code]) {
          held = KEY_DIRS[code];
          callbacks.onMove(held);
          break;
        }
      }
    }
  }

  function onClick(event) {
    const pos = canvasPos(event);
    callbacks.onClick(pos.x, pos.y);
  }

  function onBlur() {
    heldKeys.clear();
    held = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  return {
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('click', onClick);
    },
    heldDir() {
      return held;
    },
  };
}

/** Direction from one cell to an adjacent cell, or null when not adjacent. */
export function dirTo(from, to) {
  if (to.x === from.x && to.y === from.y - 1) return 'N';
  if (to.x === from.x + 1 && to.y === from.y) return 'E';
  if (to.x === from.x && to.y === from.y + 1) return 'S';
  if (to.x === from.x - 1 && to.y === from.y) return 'W';
  return null;
}
