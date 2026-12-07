// Keyboard and pointer input. The mouse position is tracked in playfield
// coordinates (the renderer owns the scale), hover is resolved against the
// hotspot rectangles, and one-shot presses (confirm, mute, restart) are queued
// as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice.

import { FIELD, HOTSPOTS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_MUTE = 2;
export const ACTION_RESTART = 4;

const CONFIRM = new Set(['Space', 'Enter']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

const INVENTORY_SLOTS = [
  { id: 'key', x: 86, y: 656, w: 56, h: 40 },
  { id: 'oil', x: 152, y: 656, w: 56, h: 40 },
  { id: 'coin', x: 218, y: 656, w: 56, h: 40 },
];

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

export function createInput(canvas, view) {
  let actions = 0;
  let mouse = { x: FIELD.width / 2, y: FIELD.height / 2 };
  let hoverId = null;
  let click = null;
  let rightClick = null;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function hotspotAt(x, y) {
    for (const spot of HOTSPOTS) if (inside(spot, x, y)) return spot.id;
    return null;
  }

  function slotAt(x, y) {
    for (const slot of INVENTORY_SLOTS) if (inside(slot, x, y)) return slot.id;
    return null;
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing here is held.
  canvas.addEventListener('pointermove', (event) => {
    mouse = toField(event);
    hoverId = hotspotAt(mouse.x, mouse.y);
    canvas.style.cursor = hoverId !== null || slotAt(mouse.x, mouse.y) !== null ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event);
    if (event.button === 2) {
      rightClick = point;
      return;
    }
    click = point;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerleave', () => {
    hoverId = null;
  });

  return {
    mouse() {
      return mouse;
    },
    hover() {
      return hoverId;
    },
    /** The hotspot under the mouse, if any. */
    hotspotAt,
    /** The inventory slot under the mouse, if any. */
    slotAt,
    /** The last click point since the last call, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** A right-click since the last call, or null (deselects the held item). */
    takeRightClick() {
      const taken = rightClick;
      rightClick = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
