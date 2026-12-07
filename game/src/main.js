// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between three screens: title, play and
// the ending. Clicking a hotspot sends Ember walking to it; the interaction
// fires when she arrives, so walking and using answer at once.
//
// ?seed=N fixes the fireflies, waves and clouds. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_DENIED, EVENT_MEOW, EVENT_PICKUP, EVENT_STEP, EVENT_UNLOCK, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const audio = createAudio();
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null, null, audio.isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.view);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function react(events) {
    if (events & EVENT_PICKUP) audio.pickup();
    else if (events & EVENT_UNLOCK) audio.creak();
    else if (events & EVENT_WIN) audio.success();
    else if (events & EVENT_MEOW) audio.meow();
    else if (events & EVENT_DENIED) audio.denied();
    else if (events & EVENT_STEP) audio.step();
  }

  function startGame() {
    world.startGame();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Relight the lighthouse before dark.');
  }

  function endGame() {
    screen = SCREEN_END;
    if (best === 0 || world.state.moves < best) {
      best = world.state.moves;
      saveBest(best);
    }
    announce(`The light is back. Finished in ${world.state.moves} moves.`);
  }

  function handleClicks() {
    const right = input.takeRightClick();
    if (right !== null && world.state.selected !== null) {
      world.state.selected = null;
      audio.click();
      return;
    }
    const point = input.takeClick();
    if (point === null) return;
    audio.unlock();
    audio.click();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_END) {
      startGame();
      return;
    }
    const slot = input.slotAt(point.x, point.y);
    if (slot !== null) {
      world.selectItem(slot);
      return;
    }
    const spot = input.hotspotAt(point.x, point.y);
    if (spot !== null) {
      world.clickHotspot(spot, world.state.selected);
      return;
    }
    world.clickGround(point.x);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_END)) startGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    while (accumulator >= STEP && screen !== SCREEN_TITLE) {
      const events = world.step(STEP);
      react(events);
      if (world.state.screen === SCREEN_END && screen === SCREEN_PLAY) endGame();
      accumulator -= STEP;
    }
    if (screen === SCREEN_TITLE) accumulator = 0;
    renderer.draw(world.state, screen, best, input.hover(), input.mouse(), audio.isMuted());
  }

  announce('Ember and the Last Lantern. Click to begin.');
  // A tiny read-only handle for automated play-testing (screenshots and the
  // local check script read it; it changes nothing about the game).
  window.__debug = () => ({
    screen,
    moves: world.state.moves,
    inventory: [...world.state.inventory],
    dialogue: world.state.dialogue.text,
    emberX: Math.round(world.state.ember.x),
    flags: { ...world.state.flags },
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
