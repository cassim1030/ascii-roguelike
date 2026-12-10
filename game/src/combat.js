// Encounters and enemy turns. Every ordinary meeting is a real choice: fight,
// sneak, offer food, or step back — and the choice changes how it ends.
// Pure rules over the game state; no DOM here.
import { TILE, WOLF, WYRM, PLAYER, SNEAK_CHANCE } from './config.js';
import { randInt } from './rng.js';

/** The encounter's options for a foe, in the order the modal shows them. */
export function encounterOptions(game, foe) {
  if (foe.kind === 'wyrm') {
    const options = [
      { key: '1', label: 'Fight with your sword', hint: `4-6 damage; the Wyrm hits back for ${WYRM.damage}` },
    ];
    if (game.player.gear.lantern && !foe.blindUsed) {
      options.push({ key: '2', label: 'Blind it with the lantern', hint: 'Lantern-light sears it; it loses its next turns (once only)' });
    }
    options.push({ key: String(options.length + 1), label: 'Step back', hint: 'Give ground, live to try again' });
    return options;
  }
  // Wolf: the ordinary encounter, and the game's first measure.
  const options = [
    { key: '1', label: 'Fight with your sword', hint: `3-5 damage; the wolf hits back for ${WOLF.damage}` },
    { key: '2', label: 'Sneak past', hint: '65% unseen; caught, it bites' },
  ];
  if (game.player.rations > 0) {
    options.push({ key: '3', label: 'Offer a ration', hint: 'It eats and trots off, no blood' });
  }
  options.push({ key: String(options.length + 1), label: 'Step back', hint: 'Give ground, live to try again' });
  return options;
}

function removeEnemy(game, foe) {
  game.enemies = game.enemies.filter((e) => e !== foe);
}

/**
 * Resolve one encounter choice. Returns what the engine needs:
 *   message — a log line (or ''), movedInto — the player steps onto the foe's tile,
 *   skipEnemyId — the foe already acted this turn, objectiveDone — the summit is settled.
 */
export function resolveEncounter(game, foe, n, fromX, fromY) {
  const p = game.player;
  const options = encounterOptions(game, foe);
  const choice = options[n - 1];
  if (!choice) return { message: 'Choose 1-' + options.length + '.' };

  if (foe.kind === 'wyrm') {
    if (choice.label.startsWith('Fight')) {
      const dmg = randInt(game.random, PLAYER.wyrmSwordMin, PLAYER.wyrmSwordMax);
      foe.hp -= dmg;
      if (foe.hp <= 0) {
        removeEnemy(game, foe);
        p.kills += 1;
        return { message: `Your sword finds the Wyrm (${dmg}). It shrieks and flees into the storm!`, movedInto: true, objectiveDone: true };
      }
      if (foe.blinded > 0) {
        // The blind buys a turn: it flails and cannot answer.
        foe.blinded -= 1;
        return { message: `You strike the Wyrm (${dmg}). It flails blindly, unable to answer.`, skipEnemyId: foe.id };
      }
      p.hp -= WYRM.damage;
      return { message: `You strike the Wyrm (${dmg}). It lashes back (-${WYRM.damage} HP).`, skipEnemyId: foe.id };
    }
    if (choice.label.startsWith('Blind')) {
      foe.blinded = 2;
      foe.blindUsed = true;
      foe.hp -= 2;
      if (foe.hp <= 0) {
        removeEnemy(game, foe);
        p.kills += 1;
        return { message: 'Lantern-light sears the Wyrm — it shrieks and flees!', movedInto: true, objectiveDone: true };
      }
      return { message: 'The lantern flares. The Wyrm recoils, blinded (-2 HP). It will not be fooled twice.', skipEnemyId: foe.id };
    }
    // Step back.
    p.x = fromX;
    p.y = fromY;
    return { message: 'You step back from the Wyrm.' };
  }

  // Wolf.
  if (choice.label.startsWith('Fight')) {
    const dmg = randInt(game.random, PLAYER.swordMin, PLAYER.swordMax);
    foe.hp -= dmg;
    if (foe.hp <= 0) {
      removeEnemy(game, foe);
      p.kills += 1;
      return { message: `You cut the wolf down (${dmg}).`, movedInto: true };
    }
    p.hp -= WOLF.damage;
    return { message: `You wound the wolf (${dmg}). It snaps back (-${WOLF.damage} HP).`, skipEnemyId: foe.id };
  }
  if (choice.label.startsWith('Sneak')) {
    if (game.random() < SNEAK_CHANCE) {
      return { message: 'You slip past, quiet as snowfall.', movedInto: true };
    }
    p.hp -= WOLF.damage;
    return { message: `It catches your scent and bites (-${WOLF.damage} HP).`, skipEnemyId: foe.id };
  }
  if (choice.label.startsWith('Offer')) {
    p.rations -= 1;
    removeEnemy(game, foe);
    return { message: 'The wolf wolfs the ration down and trots off, tail low.', movedInto: true };
  }
  // Step back.
  p.x = fromX;
  p.y = fromY;
  return { message: 'You step back from the wolf.' };
}

// ---------------------------------------------------------------- enemy turns

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Where a foe may step: like the player's rules, but a chasm is never crossable. */
function foeWalkable(game, x, y) {
  const t = game.tiles[y]?.[x];
  if (t === undefined) return false;
  if (t === TILE.WALL || t === TILE.TREE || t === TILE.ROCK || t === TILE.WATER) return false;
  if (t === TILE.BELL || t === TILE.CHASM) return false;
  if (game.enemies.some((e) => e.x === x && e.y === y)) return false;
  return true;
}

/** One greedy step toward the player (Manhattan, walls respected). */
function stepToward(game, e) {
  const p = game.player;
  const options = DIRS
    .map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy, d: Math.abs(e.x + dx - p.x) + Math.abs(e.y + dy - p.y) }))
    .filter((s) => foeWalkable(game, s.x, s.y) && !(s.x === p.x && s.y === p.y));
  if (options.length === 0) return;
  options.sort((a, b) => a.d - b.d);
  const best = options[0];
  if (best.d < Math.abs(e.x - p.x) + Math.abs(e.y - p.y)) {
    e.x = best.x;
    e.y = best.y;
  }
}

function wander(game, e) {
  const options = DIRS
    .map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy }))
    .filter((s) => foeWalkable(game, s.x, s.y) && !(s.x === game.player.x && s.y === game.player.y));
  if (options.length === 0) return;
  const s = options[Math.floor(game.random() * options.length)];
  e.x = s.x;
  e.y = s.y;
}

function adjacent(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

/** A bite: damage, and a note of what killed the player, for the death screen. */
function bite(game, kind, damage) {
  const p = game.player;
  p.hp -= damage;
  if (p.hp <= 0) game.lastKiller = kind;
}

/**
 * Every foe acts once. `skipId` is a foe that already acted inside an encounter
 * this turn. A wolf next to the player bites; one in range closes in; the rest
 * wander. The Wyrm holds the shrine and only stirs when you are close.
 */
export function moveEnemies(game, skipId = null) {
  const p = game.player;
  for (const e of [...game.enemies]) {
    if (game.phase !== 'play') return;
    if (e.id === skipId) continue;
    if (e.kind === 'wolf') {
      if (adjacent(e, p)) {
        bite(game, 'wolf', WOLF.damage);
        game.log.push(`A wolf bites you (-${WOLF.damage} HP).`);
        if (p.hp <= 0) return;
        continue;
      }
      const range = e.agitated ? 9 : WOLF.chase;
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (dist <= range) stepToward(game, e);
      else if (game.random() < 0.5) wander(game, e);
      // A wolf that closed in snaps on its next turn, not at once: the player
      // gets one turn to answer. (An adjacent wolf bites below.)
    } else if (e.kind === 'wyrm') {
      if (e.blinded > 0) {
        e.blinded -= 1;
        continue;
      }
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (adjacent(e, p)) {
        bite(game, 'wyrm', WYRM.damage);
        game.log.push(`The Wyrm lashes you (-${WYRM.damage} HP).`);
        if (p.hp <= 0) return;
      } else if (dist <= 4) {
        stepToward(game, e);
      }
    } else if (e.kind === 'crow') {
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (dist <= 2) wander(game, e);
      else if (game.random() < 0.3) wander(game, e);
    } else if (e.kind === 'goat') {
      if (game.random() < 0.4) wander(game, e);
    }
  }
}
