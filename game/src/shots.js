// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, so the frame is what real play looks like
// and the same seed always gives the same frame:
//   start — the title panel over the dusk harbour, lamp dark;
//   play  — mid-puzzle: Ember has the key and the oil, stands at the lighthouse
//           door, and the dialogue line is showing, with two objects in the pack;
//   end   — the lamp lit, the beam sweeping, the ending panel over the scene.

import { STEP } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;

function idle(world, seconds) {
  for (let index = 0; index < seconds / STEP; index += 1) world.step(STEP);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    idle(world, START_SECONDS);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.startGame();
  idle(world, 1);
  // The play scene: the key from the boat, the oil from the cottage window
  // (peek, then take), then walk to the lighthouse door.
  world.jumpTo('boat');
  world.jumpTo('window');
  world.jumpTo('window');
  world.jumpTo('door');
  world.say('Ember', 'Locked tight. The key in my pocket should fit — select it, then click the door.');
  world.state.selected = 'key';
  idle(world, 0.5);
  if (name !== 'end') return { screen: SCREEN_PLAY, best: 0 };
  // The end scene: unlock the door, light the lamp, and let the beam sweep.
  world.jumpTo('door', 'key');
  idle(world, 40);
  world.jumpTo('lamp', 'oil');
  idle(world, 3);
  // Freeze the beam mid-sweep to the right, where the frame shows it best.
  world.state.beamAngle = -0.5;
  return { screen: SCREEN_END, best: world.state.moves };
}
