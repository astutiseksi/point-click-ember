// The game's rules and state, with no drawing and no browser in it: Ember's walk,
// the inventory, the puzzle chain and every line of dialogue. step() advances one
// fixed step; the caller reacts to the events it returns. The puzzle is a short
// chain, solved from the story rather than by trying everything on everything:
//
//   old boat  -> the keeper's rusty key
//   cottage window -> a can of lamp oil
//   key on the lighthouse door -> the lamp room opens
//   oil on the lamp -> the light comes back
//
// A brass coin in the tide pool is optional: give it to Miso the cat and she tells
// you to trim the wick first, which the lamp line then remembers.

import { EMBER, FIELD, HOTSPOTS, ITEMS, REACH, STEP } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_UNLOCK = 2;
export const EVENT_WIN = 4;
export const EVENT_MEOW = 8;
export const EVENT_DENIED = 16;
export const EVENT_STEP = 32;

function hotspotById(id) {
  for (const spot of HOTSPOTS) if (spot.id === id) return spot;
  return null;
}

export function createWorld(random) {
  const fireflies = [];
  for (let i = 0; i < 26; i += 1) {
    fireflies.push({
      x: random() * FIELD.width,
      y: 320 + random() * 180,
      phase: random() * Math.PI * 2,
      speed: 0.4 + random() * 0.8,
      size: 1.5 + random() * 2,
    });
  }
  const waves = [];
  for (let i = 0; i < 9; i += 1) waves.push({ x: random() * FIELD.width, y: 330 + random() * 110, len: 40 + random() * 90, speed: 12 + random() * 22, phase: random() * Math.PI * 2 });

  const state = {
    screen: 'title',
    ember: { x: EMBER.startX, targetX: EMBER.startX, walking: false, facing: 1, bob: 0 },
    inventory: [],
    selected: null,
    dialogue: { speaker: '', text: '' },
    flags: {
      keyTaken: false,
      oilTaken: false,
      coinTaken: false,
      windowPeeked: false,
      doorOpen: false,
      lampLit: false,
      catFed: false,
      wickKnown: false,
      won: false,
    },
    moves: 0,
    elapsed: 0,
    startedAt: 0,
    finishedAt: 0,
    pending: null,
    fireflies,
    waves,
    beamAngle: 0,
    catPurr: 0,
  };

  function reset() {
    state.screen = 'title';
    state.ember.x = EMBER.startX;
    state.ember.targetX = EMBER.startX;
    state.ember.walking = false;
    state.ember.facing = 1;
    state.ember.bob = 0;
    state.inventory = [];
    state.selected = null;
    state.dialogue = { speaker: '', text: '' };
    for (const key of Object.keys(state.flags)) state.flags[key] = false;
    state.moves = 0;
    state.elapsed = 0;
    state.startedAt = 0;
    state.finishedAt = 0;
    state.pending = null;
    state.beamAngle = 0;
    state.catPurr = 0;
  }

  function say(speaker, text) {
    state.dialogue = { speaker, text };
  }

  function hasItem(id) {
    return state.inventory.includes(id);
  }

  function takeItem(id) {
    if (!hasItem(id)) state.inventory.push(id);
  }

  function removeItem(id) {
    state.inventory = state.inventory.filter((item) => item !== id);
    if (state.selected === id) state.selected = null;
  }

  function startGame() {
    reset();
    state.screen = 'play';
    say('Ember', 'The lamp is dark, and night is coming. I have to relight it before the boats come home.');
  }

  function winGame() {
    state.flags.won = true;
    state.flags.lampLit = true;
    state.screen = 'end';
    state.finishedAt = state.elapsed;
    say('Ember', 'There it is — the light, sweeping home across the water.');
  }

  /** Click a hotspot: Ember walks to it first, then the interaction fires on arrival. */
  function clickHotspot(id, usedItem) {
    if (state.screen !== 'play') return EVENT_NONE;
    const spot = hotspotById(id);
    if (spot === null) return EVENT_NONE;
    state.moves += 1;
    state.selected = null;
    state.ember.targetX = spot.walkX;
    state.pending = { hotspot: id, item: usedItem ?? null };
    return EVENT_NONE;
  }

  /** Click empty ground: just walk there. */
  function clickGround(x) {
    if (state.screen !== 'play') return EVENT_NONE;
    state.ember.targetX = Math.max(40, Math.min(FIELD.width - 40, x));
    state.pending = null;
    return EVENT_NONE;
  }

  function selectItem(id) {
    if (state.screen !== 'play' || !hasItem(id)) return;
    state.selected = state.selected === id ? null : id;
  }

  function examine(id) {
    const f = state.flags;
    switch (id) {
      case 'lamp':
        if (f.lampLit) return { text: 'The lamp burns bright and steady. The boats will see it for miles.', event: EVENT_NONE };
        if (!f.doorOpen) return { text: 'The lamp room, high above. I can\u2019t reach it until the door is open.', event: EVENT_NONE };
        return { text: 'The lamp is cold and dry. It needs oil — and a trimmed wick.', event: EVENT_NONE };
      case 'door':
        if (f.doorOpen) return { text: 'The door stands open. Up the stairs, the lamp room waits.', event: EVENT_NONE };
        if (hasItem('key')) return { text: 'Locked tight. The key in my pocket should fit — select it, then click the door.', event: EVENT_NONE };
        return { text: 'Locked tight. The keeper hid his key somewhere around here.', event: EVENT_NONE };
      case 'boat':
        if (f.keyTaken) return { text: 'An old fishing boat, beached for the winter. Nothing left under the thwart now.', event: EVENT_NONE };
        takeItem('key');
        f.keyTaken = true;
        return { text: 'Something glints under the thwart… the keeper\u2019s rusty key!', event: EVENT_PICKUP };
      case 'pool':
        if (f.coinTaken) return { text: 'The tide pool, quiet now. Just seaweed and a curious crab.', event: EVENT_NONE };
        takeItem('coin');
        f.coinTaken = true;
        return { text: 'Something glints in the tide pool — a brass coin! Miso loves shiny things.', event: EVENT_PICKUP };
      case 'cat':
        if (f.catFed) return { text: 'Miso kneads the warm rock, purring. “The wick, human. Never forget the wick.”', event: EVENT_MEOW };
        return { text: 'Miso stares at the old boat, then back at you. “Mrrp.”', event: EVENT_MEOW };
      case 'window':
        if (f.oilTaken) return { text: 'The cottage window glows warm. The keeper would be glad the lamp burns again.', event: EVENT_NONE };
        if (!f.windowPeeked) {
          f.windowPeeked = true;
          return { text: 'Through the window: an oil can on the sill. The latch is stuck — one more tug should do it.', event: EVENT_NONE };
        }
        takeItem('oil');
        f.oilTaken = true;
        return { text: 'Got it — a full can of lamp oil, still warm from the window sun.', event: EVENT_PICKUP };
      case 'lantern':
        return { text: 'The pier lantern is dark too. One light at a time — the lighthouse first.', event: EVENT_NONE };
      default:
        return { text: '', event: EVENT_NONE };
    }
  }

  function useItemOn(item, id) {
    const f = state.flags;
    const name = ITEMS[item].name;
    if (item === 'key' && id === 'door') {
      if (f.doorOpen) return { text: 'The door is already open.', event: EVENT_NONE };
      f.doorOpen = true;
      removeItem('key');
      return { text: 'The key turns with a rusty groan… the lamp room is open!', event: EVENT_UNLOCK };
    }
    if (item === 'oil' && id === 'lamp') {
      if (!f.doorOpen) return { text: 'I can\u2019t reach the lamp with the door still locked.', event: EVENT_DENIED };
      removeItem('oil');
      if (f.wickKnown) {
        winGame();
        return { text: 'You trim the wick first, just like Miso said, then pour the oil. The match catches…', event: EVENT_WIN };
      }
      winGame();
      return { text: 'You pour the oil, strike the match — and the dark gives way to gold.', event: EVENT_WIN };
    }
    if (item === 'coin' && id === 'cat') {
      if (f.catFed) return { text: 'Miso already has your coin. She bats it back to you, unimpressed.', event: EVENT_MEOW };
      removeItem('coin');
      f.catFed = true;
      f.wickKnown = true;
      return { text: 'Miso bats the coin, purring. “The wick, human! Trim the wick before you light it.”', event: EVENT_MEOW };
    }
    if (item === 'key') return { text: `The ${name.toLowerCase()} doesn\u2019t belong here.`, event: EVENT_DENIED };
    if (item === 'oil') return { text: 'Oil won\u2019t help here. The lamp is the only thing thirsty.', event: EVENT_DENIED };
    return { text: 'Miso sniffs the coin, unimpressed — she wants it shiny, not spent.', event: EVENT_DENIED };
  }

  function arrive() {
    const pending = state.pending;
    state.pending = null;
    if (pending === null) return EVENT_NONE;
    let result;
    if (pending.item !== null && hasItem(pending.item)) result = useItemOn(pending.item, pending.hotspot);
    else result = examine(pending.hotspot);
    say(pending.item !== null && pending.hotspot === 'cat' ? 'Miso' : 'Ember', result.text);
    return result.event;
  }

  /** One fixed step. Returns event flags for the caller (sound, announcements). */
  function step(dt) {
    state.elapsed += dt;
    if (state.flags.lampLit) state.beamAngle += dt * 0.55;
    if (state.catPurr > 0) state.catPurr -= dt;
    const ember = state.ember;
    if (ember.walking) ember.bob += dt * 14;
    const dx = ember.targetX - ember.x;
    if (Math.abs(dx) > 2) {
      ember.walking = true;
      ember.facing = dx > 0 ? 1 : -1;
      const move = EMBER.speed * dt;
      ember.x += Math.abs(dx) <= move ? dx : Math.sign(dx) * move;
      if (Math.floor(state.elapsed / 0.28) !== Math.floor((state.elapsed - dt) / 0.28)) return EVENT_STEP;
    } else {
      // She has arrived — whether she walked here or was already standing here.
      if (ember.walking) {
        ember.walking = false;
        ember.bob = 0;
      }
      if (state.pending !== null) return arrive();
    }
    return EVENT_NONE;
  }

  /** Teleport Ember to a hotspot and run its interaction at once (used by staged shots). */
  function jumpTo(id, usedItem) {
    const spot = hotspotById(id);
    if (spot === null) return EVENT_NONE;
    state.moves += 1;
    state.ember.x = spot.walkX;
    state.ember.targetX = spot.walkX;
    state.ember.walking = false;
    state.pending = { hotspot: id, item: usedItem ?? null };
    return arrive();
  }

  reset();
  return { state, reset, startGame, winGame, clickHotspot, clickGround, selectItem, step, jumpTo, hasItem, say };
}
