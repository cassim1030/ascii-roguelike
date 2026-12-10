// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh world with the autopilot, so the frame is what
// a short game really looks like and the same seed always gives the same frame.
import { pilotTurn, findPath, chooseFor } from './autopilot.js';
import { move, chooseEncounter, startRun } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_TURNS = 3000;

/** Drive the pilot until `stop` says so, or the run ends, or the cap hits. */
function drive(game, stop) {
  startRun(game);
  let turns = 0;
  while (turns < MAX_TURNS) {
    if (game.phase === 'won' || game.phase === 'dead') return game.phase;
    if (stop(game)) return 'stopped';
    pilotTurn(game);
    turns += 1;
  }
  return 'cap';
}

/** Walk the pilot to one tile, answering encounters on the way. */
function driveTo(game, x, y) {
  let turns = 0;
  while (turns < MAX_TURNS) {
    if (game.phase === 'won' || game.phase === 'dead') return game.phase;
    if (game.player.x === x && game.player.y === y) return 'arrived';
    if (game.phase === 'encounter' && game.encounter) {
      chooseEncounter(game, chooseFor(game, game.encounter.enemy));
      turns += 1;
      continue;
    }
    const path = findPath(game, { x, y });
    if (!path || path.length === 0) return 'stuck';
    const step = path[0];
    move(game, Math.sign(step.x - game.player.x), Math.sign(step.y - game.player.y));
    turns += 1;
  }
  return 'cap';
}

/**
 * Set `game` to the named scene and return the screen to draw over it.
 * start: the title over a fresh mountain. play: the first ordinary (wolf)
 * encounter, its choice open — the Wyrm is the summit, not an ordinary meeting,
 * so the pilot answers it and walks on. return: the summit settled, the pilot
 * turned back to the foot of the collapsed pass, the rockfall in view and the
 * storm in. end: the run's end, its outcome shown.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    drive(game, (g) => g.phase === 'encounter' && g.encounter.enemy.kind === 'wolf');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    drive(game, (g) => g.objectiveDone);
    // The collapsed pass, seen from the summit side: (65,11) is rubble now.
    driveTo(game, 65, 10);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    drive(game, () => false);
    return { screen: SCREEN_OVER };
  }
  // start (and any other name): the title screen over the fresh mountain.
  return { screen: SCREEN_TITLE };
}
