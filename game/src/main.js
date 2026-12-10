// Boot and the one loop: the game is turn-based, so the loop only reads input
// and repaints after something happens. The game moves between three screens:
// title, play and over; an encounter is a modal over play.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createRandom } from './rng.js';
import {
  createGame, startRun, move, interact, eatRation, wait, chooseEncounter,
} from './world.js';
import { ACTION_CONFIRM, ACTION_INTERACT, ACTION_EAT, ACTION_WAIT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(seed);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;

  function describe() {
    if (screen === SCREEN_TITLE) return 'When the Mountain Calls. Press Enter to climb.';
    if (screen === SCREEN_OVER) {
      return game.outcome?.win
        ? `Quest complete. ${game.outcome.cause} Score ${game.outcome.score}. Press Enter for a new mountain.`
        : `The mountain claims you. ${game.outcome?.cause ?? ''} Press Enter for a new mountain.`;
    }
    const last = game.log[game.log.length - 1] ?? '';
    return game.phase === 'encounter' ? 'An encounter. Choose 1 to 4.' : last;
  }

  function newMountain() {
    const next = createGame(Math.floor(Math.random() * 4294967296));
    // Swap the fresh game's state in place, so the renderer keeps working on it.
    for (const key of Object.keys(game)) delete game[key];
    Object.assign(game, next);
    renderer.resetExplored();
    screen = SCREEN_TITLE;
    renderer.draw(game, screen);
    announce(describe());
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    const dir = input.takeDirection();
    const choice = input.takeChoice();
    let changed = false;

    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE) {
          startRun(game);
          screen = SCREEN_PLAY;
        } else {
          newMountain();
          return;
        }
        changed = true;
      }
    } else if (screen === SCREEN_PLAY) {
      if (game.phase === 'encounter') {
        if (choice >= 1 && choice <= 4) {
          chooseEncounter(game, choice);
          changed = true;
        }
      } else if (game.phase === 'play') {
        if (dir) {
          move(game, dir[0], dir[1]);
          changed = true;
        } else if (actions & ACTION_INTERACT) {
          interact(game);
          changed = true;
        } else if (actions & ACTION_EAT) {
          eatRation(game);
          changed = true;
        } else if (actions & ACTION_WAIT) {
          wait(game);
          changed = true;
        }
      }
      if (game.phase === 'won' || game.phase === 'dead') screen = SCREEN_OVER;
    }

    if (changed) {
      renderer.draw(game, screen);
      announce(describe());
    }
  }

  announce(describe());
  renderer.draw(game, SCREEN_TITLE);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
