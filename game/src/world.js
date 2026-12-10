// The mountain itself: map generation and the turn engine. DOM-free, so the same
// rules run in the browser and in a headless test. Every roll comes from the seed.
import {
  MAP_W, MAP_H, REGIONS, COL_X, ROW_Y, WALL_V, WALL_H, PASSES, CHASM, TILE,
  PLAYER, WOLF, WYRM, CROW, GOAT, RATION, SIGHT, COLD_DAMAGE, SLIP_CHANCE,
} from './config.js';
import { createRandom, randInt, shuffled } from './rng.js';
import { questForSeed, clueForQuest } from './quest.js';
import { resolveEncounter, moveEnemies } from './combat.js';

/** The region number (1-9) of a tile, or 0 for the border/walls. Regions read
 * like a map's grid: 7 8 9 across the north row, 4 5 6 in the middle, 1 2 3
 * along the south. */
export function regionOf(x, y) {
  const col = x < WALL_V[0] ? 0 : x < WALL_V[1] ? 1 : 2;
  const row = y < WALL_H[0] ? 0 : y < WALL_H[1] ? 1 : 2;
  return (2 - row) * 3 + col + 1;
}

function inBounds(x, y) {
  return x >= 0 && x < MAP_W && y >= 0 && y < MAP_H;
}

/** Build a fresh game from a seed. */
export function createGame(seed) {
  const random = createRandom(seed);
  const quest = questForSeed(seed);
  const tiles = [];
  for (let y = 0; y < MAP_H; y += 1) tiles.push(new Array(MAP_W).fill(TILE.FLOOR));

  // Border walls.
  for (let x = 0; x < MAP_W; x += 1) { tiles[0][x] = TILE.WALL; tiles[MAP_H - 1][x] = TILE.WALL; }
  for (let y = 0; y < MAP_H; y += 1) { tiles[y][0] = TILE.WALL; tiles[y][MAP_W - 1] = TILE.WALL; }
  // Walls between the regions.
  for (const wx of WALL_V) for (let y = 1; y < MAP_H - 1; y += 1) tiles[y][wx] = TILE.WALL;
  for (const wy of WALL_H) for (let x = 1; x < MAP_W - 1; x += 1) tiles[wy][x] = TILE.WALL;
  // The passes: gaps in the walls, one per neighbouring pair.
  for (const p of PASSES) {
    if (p.vertical) for (const y of p.at) tiles[y][p.wall] = TILE.PASS;
    else for (const x of p.at) tiles[p.wall][x] = TILE.PASS;
  }
  // The chasm band across Chasm Crossing (region 7).
  for (let x = CHASM.x0; x <= CHASM.x1; x += 1) {
    for (let y = CHASM.y0; y <= CHASM.y1; y += 1) tiles[y][x] = TILE.CHASM;
  }
  // The Frozen Falls (region 6) are snow underfoot, with a frozen pond.
  const [fx0, fx1] = COL_X[2];
  const [fy0, fy1] = ROW_Y[1];
  for (let y = fy0; y <= fy1; y += 1) {
    for (let x = fx0; x <= fx1; x += 1) tiles[y][x] = TILE.SNOW;
  }
  for (let y = 15; y <= 16; y += 1) for (let x = 68; x <= 70; x += 1) tiles[y][x] = TILE.WATER;
  // Snow dusts the high regions too.
  for (const r of [7, 8, 9]) {
    const [x0, x1] = COL_X[REGIONS[r].col];
    const [y0, y1] = ROW_Y[REGIONS[r].row];
    for (let i = 0; i < 26; i += 1) {
      const x = randInt(random, x0, x1);
      const y = randInt(random, y0, y1);
      if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = TILE.SNOW;
    }
  }

  const occupied = new Set();
  const key = (x, y) => `${x},${y}`;
  const isFloorTile = (x, y) => {
    const t = tiles[y][x];
    return t === TILE.FLOOR || t === TILE.SNOW;
  };
  // A free floor tile inside a region, not on a pass, a feature or another thing.
  function freeTileIn(region) {
    const [x0, x1] = COL_X[REGIONS[region].col];
    const [y0, y1] = ROW_Y[REGIONS[region].row];
    for (let tries = 0; tries < 200; tries += 1) {
      const x = randInt(random, x0, x1);
      const y = randInt(random, y0, y1);
      if (isFloorTile(x, y) && !occupied.has(key(x, y))) {
        occupied.add(key(x, y));
        return { x, y };
      }
    }
    return null;
  }
  function scatter(char, regions, count) {
    for (let i = 0; i < count; i += 1) {
      const spot = freeTileIn(regions[i % regions.length]);
      if (spot) tiles[spot.y][spot.x] = char;
    }
  }

  // Scatter: pines in the low woods, rocks on the crags and the summit.
  scatter(TILE.TREE, [2, 4, 2, 4, 1], 34);
  scatter(TILE.ROCK, [3, 7, 9, 3, 7, 9], 24);

  const game = {
    seed,
    quest,
    tiles,
    random,
    player: {
      x: PLAYER.startX, y: PLAYER.startY,
      hp: PLAYER.hp, maxHp: PLAYER.hp,
      rations: 1, kills: 0,
      gear: { lantern: false, rope: false, cloak: false },
    },
    enemies: [],
    rubble: new Set(),
    log: [],
    turns: 0,
    phase: 'title', // title | play | encounter | won | dead
    encounter: null,
    objectiveDone: false,
    changed: false,
    clueFound: false,
    outcome: null,
    visited: new Set([1]),
    lastX: PLAYER.startX,
    lastY: PLAYER.startY,
  };

  // The campfire at Base Camp: step on it with the quest done and the run ends.
  tiles[PLAYER.campfireY][PLAYER.campfireX] = TILE.CAMPFIRE;
  occupied.add(key(PLAYER.campfireX, PLAYER.campfireY));
  occupied.add(key(PLAYER.startX, PLAYER.startY));

  // Gear and the clue, placed where the clue says they are.
  const place = (char, region) => {
    const spot = freeTileIn(region);
    if (!spot) return null;
    tiles[spot.y][spot.x] = char;
    return spot;
  };
  game.lanternAt = place(TILE.LANTERN, 2);
  game.ropeAt = place(TILE.ROPE, 3);
  game.cloakAt = place(TILE.CLOAK, 4);
  game.clueAt = place(TILE.CLUE, 2);
  game.rationSpots = [];
  for (const r of [2, 4, 5, 8]) {
    const spot = place(TILE.RATION, r);
    if (spot) game.rationSpots.push(spot);
  }

  // The summit: the quest's own thing waits in the Summit Shrine.
  const summit = { x: 71, y: 4 };
  if (quest.id === 'relic') {
    tiles[summit.y][summit.x] = TILE.RELIC;
    game.relicAt = summit;
  } else if (quest.id === 'curse') {
    tiles[summit.y][summit.x] = TILE.BELL;
    game.bellAt = summit;
  } else {
    game.enemies.push({ id: 'wyrm', kind: 'wyrm', x: summit.x, y: summit.y, hp: WYRM.hp, blinded: 0 });
  }
  game.summit = summit;

  // Wolves on the prowl, crows overhead, goats on the high ground.
  const wolfRegions = shuffled(random, [3, 5, 6, 7, 8, 9]);
  for (let i = 0; i < WOLF.count; i += 1) {
    const spot = freeTileIn(wolfRegions[i]);
    if (spot) game.enemies.push({ id: `wolf${i}`, kind: 'wolf', x: spot.x, y: spot.y, hp: WOLF.hp });
  }
  for (let i = 0; i < CROW.count; i += 1) {
    const spot = freeTileIn([2, 4, 8][i]);
    if (spot) game.enemies.push({ id: `crow${i}`, kind: 'crow', x: spot.x, y: spot.y, hp: 1 });
  }
  for (let i = 0; i < GOAT.count; i += 1) {
    const spot = freeTileIn([7, 8][i]);
    if (spot) game.enemies.push({ id: `goat${i}`, kind: 'goat', x: spot.x, y: spot.y, hp: 3 });
  }

  game.log.push(`Seed ${seed}. Quest: ${quest.name}.`);
  game.log.push('Find the carved stone in the Pine Trail — it tells the truth.');
  return game;
}

/** How far the player can see right now. */
export function sightRadius(game) {
  if (game.changed) return SIGHT.storm;
  if (regionOf(game.player.x, game.player.y) === 5 && !game.player.gear.lantern) {
    return SIGHT.darkHollowNoLantern;
  }
  return SIGHT.normal;
}

export function enemyAt(game, x, y) {
  return game.enemies.find((e) => e.x === x && e.y === y) ?? null;
}

export function tileAt(game, x, y) {
  if (!inBounds(x, y)) return TILE.WALL;
  return game.tiles[y][x];
}

function isRubble(game, x, y) {
  return game.rubble.has(`${x},${y}`);
}

/** Whether the player may step onto a tile (gear and foes considered). */
export function isWalkable(game, x, y) {
  if (!inBounds(x, y)) return false;
  const t = game.tiles[y][x];
  if (t === TILE.WALL || t === TILE.TREE || t === TILE.ROCK || t === TILE.WATER) return false;
  if (t === TILE.BELL) return false;
  if (t === TILE.CHASM && !game.player.gear.rope) return false;
  if (enemyAt(game, x, y)) return false;
  return true;
}

function log(game, message) {
  game.log.push(message);
  if (game.log.length > 40) game.log.splice(0, game.log.length - 40);
}

function die(game, cause) {
  game.phase = 'dead';
  game.outcome = {
    win: false,
    cause,
    turns: game.turns,
    kills: game.player.kills,
    region: regionOf(game.player.x, game.player.y),
    objectiveDone: game.objectiveDone,
    score: score(game),
  };
  log(game, cause);
}

export function score(game) {
  const p = game.player;
  let s = p.kills * 25 + (game.objectiveDone ? 200 : 0);
  if (game.phase === 'won') s += 500 + p.hp * 10 - game.turns;
  return Math.max(0, s);
}

/** The pass changes behind you: the mountain answers the summit. */
function changePass(game) {
  game.changed = true;
  // The summit approach collapses: the Frozen Falls <-> Summit Shrine pass is rubble.
  for (const x of [65, 66]) {
    game.tiles[WALL_H[0]][x] = TILE.RUBBLE;
    game.rubble.add(`${x},${WALL_H[0]}`);
  }
  // A goat trail opens between Rope Crag and the Frozen Falls.
  for (const x of [70, 71]) game.tiles[WALL_H[1]][x] = TILE.TRAIL;
  // The wolves grow bold in the storm.
  for (const e of game.enemies) if (e.kind === 'wolf') e.agitated = true;
  log(game, 'The mountain answers! Rockfall blocks the summit pass.');
  log(game, 'A goat trail opens below — and a storm rolls in.');
}

/** Mark the summit objective done and change the pass. */
function completeObjective(game, message) {
  game.objectiveDone = true;
  log(game, message);
  log(game, game.quest.done);
  changePass(game);
}

/** What stepping onto a tile does: pickups, the clue, the relic, the fire. */
function stepOn(game, x, y) {
  const t = game.tiles[y][x];
  const p = game.player;
  if (t === TILE.LANTERN) {
    p.gear.lantern = true;
    game.tiles[y][x] = TILE.FLOOR;
    log(game, 'You take the lantern. Its light pushes the dark back.');
  } else if (t === TILE.ROPE) {
    p.gear.rope = true;
    game.tiles[y][x] = TILE.FLOOR;
    log(game, 'You coil the rope. The chasm is crossable now.');
  } else if (t === TILE.CLOAK) {
    p.gear.cloak = true;
    game.tiles[y][x] = TILE.FLOOR;
    log(game, 'You wrap the warm cloak. The cold loses its bite.');
  } else if (t === TILE.RATION) {
    p.rations += 1;
    game.tiles[y][x] = TILE.FLOOR;
    log(game, 'You pocket a ration. (H to eat one.)');
  } else if (t === TILE.CLUE) {
    game.clueFound = true;
    game.tiles[y][x] = TILE.FLOOR;
    log(game, clueForQuest(game.quest));
  } else if (t === TILE.RELIC) {
    game.tiles[y][x] = TILE.FLOOR;
    completeObjective(game, 'You lift the Sun Relic from the shrine.');
  } else if (t === TILE.CAMPFIRE) {
    if (game.objectiveDone) {
      game.phase = 'won';
      game.outcome = {
        win: true,
        cause: game.quest.win,
        turns: game.turns,
        kills: p.kills,
        region: 1,
        objectiveDone: true,
        score: score(game),
      };
      log(game, game.quest.win);
    } else {
      log(game, 'The campfire warms you. The quest is not done yet.');
    }
  }
}

/** The cold of the Frozen Falls, and the storm, after each turn. */
function afterTurn(game) {
  const p = game.player;
  if (game.phase !== 'play') return;
  if (regionOf(p.x, p.y) === 6 && !p.gear.cloak) {
    p.hp -= COLD_DAMAGE;
    log(game, 'The cold bites: -1 HP. Find the warm cloak.');
    if (p.hp <= 0) {
      die(game, 'Frozen in the Frozen Falls — the cold took you.');
      return;
    }
  }
  game.visited.add(regionOf(p.x, p.y));
}

/** One enemy turn: every foe acts, then the cold is checked. */
function enemyTurn(game, skipId = null) {
  if (game.phase !== 'play') return;
  moveEnemies(game, skipId);
  if (game.player.hp <= 0) {
    die(game, game.lastKiller === 'wyrm'
      ? 'Slain by the White Wyrm at the summit.'
      : 'Slain by a wolf on the trail.');
    return;
  }
  if (game.phase === 'play') afterTurn(game);
}

/** Move the player one tile. Bumping a foe opens the encounter; bumping a wall does nothing. */
export function move(game, dx, dy) {
  if (game.phase !== 'play') return;
  const p = game.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const foe = enemyAt(game, nx, ny);
  if (foe) {
    if (foe.kind === 'crow') {
      // A crow startles off; a goat steps aside. It costs the turn.
      game.enemies = game.enemies.filter((e) => e !== foe);
      log(game, foe.kind === 'crow' ? 'A crow startles off into the pines.' : 'The goat steps aside, unimpressed.');
      game.turns += 1;
      enemyTurn(game);
      return;
    }
    if (foe.kind === 'goat') {
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([ox, oy]) => ({ x: foe.x + ox, y: foe.y + oy }))
        .filter((s) => isWalkable(game, s.x, s.y));
      if (spots.length > 0) {
        const s = spots[Math.floor(game.random() * spots.length)];
        foe.x = s.x;
        foe.y = s.y;
        log(game, 'The goat steps aside, unimpressed.');
      } else {
        log(game, 'The goat will not move. The way is blocked.');
      }
      game.turns += 1;
      enemyTurn(game);
      return;
    }
    game.encounter = { enemy: foe, fromX: p.x, fromY: p.y };
    game.phase = 'encounter';
    log(game, foe.kind === 'wyrm'
      ? 'The White Wyrm rears up, white as the snow. Choose!'
      : 'A wolf bars the way, teeth bared. Choose!');
    return;
  }
  if (!isWalkable(game, nx, ny)) {
    const t = tileAt(game, nx, ny);
    if (t === TILE.CHASM) log(game, 'The chasm gapes. You need a rope to cross.');
    else if (t === TILE.BELL) log(game, 'The cursed bell hangs here. Press E to ring it.');
    else if (t === TILE.WATER) log(game, 'Frozen water. No way across.');
    else log(game, 'Blocked.');
    return;
  }
  game.lastX = p.x;
  game.lastY = p.y;
  p.x = nx;
  p.y = ny;
  game.turns += 1;
  // The Icy Slope: one step in four, you slide on.
  if (regionOf(nx, ny) === 8 && game.random() < SLIP_CHANCE) {
    const sx = nx + dx;
    const sy = ny + dy;
    if (isWalkable(game, sx, sy)) {
      p.x = sx;
      p.y = sy;
      log(game, 'You slip on the ice and slide on!');
    }
  }
  stepOn(game, p.x, p.y);
  if (game.phase === 'play') enemyTurn(game);
}

/** Ring the bell, or say there is nothing to do. */
export function interact(game) {
  if (game.phase !== 'play') return;
  const p = game.player;
  if (game.bellAt) {
    const near = Math.abs(p.x - game.bellAt.x) + Math.abs(p.y - game.bellAt.y) === 1;
    if (near && game.quest.id === 'curse' && !game.objectiveDone) {
      game.tiles[game.bellAt.y][game.bellAt.x] = TILE.FLOOR;
      completeObjective(game, 'You ring the cursed bell. Its note runs clear across the pass!');
      game.turns += 1;
      enemyTurn(game);
      return;
    }
  }
  log(game, 'Nothing to do here.');
}

/** Eat a ration: +5 HP, costs a turn. */
export function eatRation(game) {
  if (game.phase !== 'play') return;
  const p = game.player;
  if (p.rations <= 0) {
    log(game, 'No rations left.');
    return;
  }
  if (p.hp >= p.maxHp) {
    log(game, 'Already hale. Save the ration.');
    return;
  }
  p.rations -= 1;
  p.hp = Math.min(p.maxHp, p.hp + RATION.heal);
  log(game, `You eat a ration. (+${RATION.heal} HP)`);
  game.turns += 1;
  enemyTurn(game);
}

/** Wait one turn. */
export function wait(game) {
  if (game.phase !== 'play') return;
  game.turns += 1;
  enemyTurn(game);
}

/** Answer the encounter's choice (1-4). The choice spends the turn. */
export function chooseEncounter(game, n) {
  if (game.phase !== 'encounter' || !game.encounter) return;
  const foe = game.encounter.enemy;
  const result = resolveEncounter(game, foe, n, game.encounter.fromX, game.encounter.fromY);
  game.encounter = null;
  if (result.objectiveDone) {
    // completeObjective logs the message and the quest's done line.
    completeObjective(game, result.message);
  } else if (result.message) {
    log(game, result.message);
  }
  if (game.player.hp <= 0) {
    die(game, foe.kind === 'wyrm'
      ? 'Slain by the White Wyrm at the summit.'
      : 'Slain by a wolf on the trail.');
    return;
  }
  game.phase = 'play';
  game.turns += 1;
  if (result.movedInto) {
    game.lastX = game.player.x;
    game.lastY = game.player.y;
    game.player.x = foe.x;
    game.player.y = foe.y;
    stepOn(game, game.player.x, game.player.y);
  }
  if (game.phase === 'play') enemyTurn(game, result.skipEnemyId ?? null);
}

/** Start a run from the title screen. */
export function startRun(game) {
  if (game.phase !== 'title') return;
  game.phase = 'play';
  log(game, 'You shoulder your pack and step onto the trail. (Arrows/WASD to move.)');
}

export { isRubble };
