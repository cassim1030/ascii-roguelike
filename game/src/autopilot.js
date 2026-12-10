// The autopilot: plays the real rules forward from a fresh world, replanning a
// breadth-first path every turn. The screenshot scenes use it, and the headless
// tests use the same code to prove a full run can be won. DOM-free.
import { MAP_W, MAP_H } from './config.js';
import { regionOf, enemyAt, isWalkable, move, interact, eatRation, chooseEncounter } from './world.js';
import { encounterOptions } from './combat.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The cost of stepping onto a tile: a wolf or the Wyrm costs a fight,
 * walking beside a wolf costs a scare, and the Frozen Falls without the
 * cloak costs the cold — so the pilot takes the long way round instead of
 * the freezing shortcut. Dijkstra over the grid, so the pilot walks through
 * a foe that blocks the way instead of dancing around it forever — but only
 * when the detour is longer than the fight. */
function stepCost(game, x, y) {
  const foe = enemyAt(game, x, y);
  if (foe && (foe.kind === 'wolf' || foe.kind === 'wyrm')) return 10;
  let cost = 1;
  for (const [dx, dy] of DIRS) {
    const near = enemyAt(game, x + dx, y + dy);
    if (near && near.kind === 'wolf') cost += 4;
  }
  if (regionOf(x, y) === 6 && !game.player.gear.cloak) cost += 3;
  return cost;
}

/** Cheapest path from the player to `goal`, or null. Enemy tiles cost a fight. */
export function findPath(game, goal) {
  const start = { x: game.player.x, y: game.player.y };
  if (start.x === goal.x && start.y === goal.y) return [];
  const dist = new Map();
  const prev = new Map();
  const key = (x, y) => `${x},${y}`;
  dist.set(key(start.x, start.y), 0);
  prev.set(key(start.x, start.y), null);
  // A small binary heap for the open list: the grid is 80x34 and the pilot
  // replans every turn, so a linear scan is far too slow.
  const heap = [{ ...start, d: 0 }];
  const swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
  const push = (node) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].d <= heap[i].d) break;
      swap(i, parent);
      i = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < heap.length && heap[left].d < heap[smallest].d) smallest = left;
        if (right < heap.length && heap[right].d < heap[smallest].d) smallest = right;
        if (smallest === i) break;
        swap(i, smallest);
        i = smallest;
      }
    }
    return top;
  };
  while (heap.length > 0) {
    const cur = pop();
    if (cur.d !== dist.get(key(cur.x, cur.y))) continue; // a stale entry
    if (cur.x === goal.x && cur.y === goal.y) {
      const path = [];
      let at = cur;
      while (at) {
        path.unshift({ x: at.x, y: at.y });
        at = prev.get(key(at.x, at.y));
      }
      return path.slice(1);
    }
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) continue;
      const isGoal = nx === goal.x && ny === goal.y;
      if (!isGoal && !isWalkable(game, nx, ny) && !enemyAt(game, nx, ny)) continue;
      const nd = cur.d + stepCost(game, nx, ny);
      const k = key(nx, ny);
      if (dist.has(k) && dist.get(k) <= nd) continue;
      dist.set(k, nd);
      prev.set(k, cur);
      push({ x: nx, y: ny, d: nd });
    }
  }
  return null;
}

/** The nearest wolf or wyrm, if any. */
function nearestFoe(game) {
  let best = null;
  let bd = Infinity;
  for (const e of game.enemies) {
    if (e.kind !== 'wolf' && e.kind !== 'wyrm') continue;
    const d = Math.abs(e.x - game.player.x) + Math.abs(e.y - game.player.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** Where the pilot wants to go next, in order: gear, clue, summit, home. */
export function currentGoal(game) {
  const p = game.player;
  if (!p.gear.lantern && game.lanternAt) return { ...game.lanternAt, why: 'lantern' };
  if (!game.clueFound && game.clueAt) return { ...game.clueAt, why: 'clue' };
  if (!p.gear.rope && game.ropeAt) return { ...game.ropeAt, why: 'rope' };
  if (!p.gear.cloak && game.cloakAt) return { ...game.cloakAt, why: 'cloak' };
  if (!game.objectiveDone) {
    if (game.quest.id === 'curse' && game.bellAt) {
      // Stand beside the bell; the interact step rings it.
      const { x, y } = game.bellAt;
      for (const [dx, dy] of DIRS) {
        const s = { x: x + dx, y: y + dy };
        if (isWalkable(game, s.x, s.y)) return { ...s, why: 'bell', interact: true };
      }
      return { x, y, why: 'bell', interact: true };
    }
    return { ...game.summit, why: 'summit' };
  }
  return { x: 6, y: 28, why: 'home' };
}

/** The encounter choice the pilot makes: feed a wolf, blind the Wyrm, else fight. */
export function chooseFor(game, foe) {
  const options = encounterOptions(game, foe);
  const byLabel = (start) => options.findIndex((o) => o.label.startsWith(start)) + 1;
  if (foe.kind === 'wyrm') {
    if (game.player.gear.lantern && !foe.blindUsed) return byLabel('Blind');
    return byLabel('Fight');
  }
  if (game.player.rations > 0) return byLabel('Offer');
  if (game.player.hp > 10) return byLabel('Fight');
  const sneak = byLabel('Sneak');
  if (sneak > 0) return sneak;
  return byLabel('Step back');
}

/**
 * Play one pilot turn. Returns 'moved', 'encounter', 'interacted', 'waited' or 'stuck'.
 * The caller drives the loop and watches the phase (an encounter opens the modal;
 * the pilot answers it on the next call).
 */
export function pilotTurn(game) {
  if (game.phase === 'encounter' && game.encounter) {
    chooseEncounter(game, chooseFor(game, game.encounter.enemy));
    return 'encounter';
  }
  if (game.phase !== 'play') return game.phase;
  const p = game.player;
  // Hurt? Eat, before walking on.
  if (p.hp <= 10 && p.rations > 0 && p.hp < p.maxHp) {
    eatRation(game);
    return 'waited';
  }
  const goal = currentGoal(game);
  if (goal.interact && p.x === goal.x && p.y === goal.y) {
    interact(game);
    return 'interacted';
  }
  const path = findPath(game, goal);
  if (!path || path.length === 0) return 'stuck';
  const step = path[0];
  // Looping (the next tile is one we stood on recently) means a foe is
  // shadowing us and the detour is an illusion: stop dancing and fight it.
  const trail = game._pilotTrail ?? (game._pilotTrail = []);
  trail.push(`${p.x},${p.y}`);
  if (trail.length > 8) trail.shift();
  if (trail.slice(0, -1).includes(`${step.x},${step.y}`)) {
    const foe = nearestFoe(game);
    if (foe) {
      const wpath = findPath(game, { x: foe.x, y: foe.y });
      if (wpath && wpath.length > 0) {
        const s2 = wpath[0];
        move(game, Math.sign(s2.x - p.x), Math.sign(s2.y - p.y));
        return game.phase === 'encounter' ? 'encounter' : 'moved';
      }
    }
  }
  const dx = Math.sign(step.x - p.x);
  const dy = Math.sign(step.y - p.y);
  const foe = enemyAt(game, step.x, step.y);
  if (foe && (foe.kind === 'wolf' || foe.kind === 'wyrm')) {
    // Step into the foe: the engine opens the encounter; the next call answers it.
    move(game, dx, dy);
    return game.phase === 'encounter' ? 'encounter' : 'moved';
  }
  move(game, dx, dy);
  return 'moved';
}
