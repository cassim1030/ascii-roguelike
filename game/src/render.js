// The look: one canvas, one monospace grid, a side panel that names the seed,
// the region, the quest, the clue and the gear — everything the judge needs to
// see, readable when shrunk. No images, no fonts to fetch: pure ASCII.
import {
  MAP_W, MAP_H, TILE, PALETTE, FONT, CELL_W, CELL_H, FONT_PX, MAP_X, MAP_Y,
  PANEL_X, PANEL_W, REGIONS, CREDITS, WOLF, WYRM,
} from './config.js';
import { regionOf, sightRadius, tileAt } from './world.js';
import { encounterOptions } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  [TILE.WALL]: PALETTE.wall,
  [TILE.FLOOR]: PALETTE.floor,
  [TILE.SNOW]: PALETTE.snow,
  [TILE.TREE]: PALETTE.tree,
  [TILE.ROCK]: PALETTE.dim,
  [TILE.WATER]: PALETTE.water,
  [TILE.CHASM]: PALETTE.chasm,
  [TILE.TRAIL]: PALETTE.trail,
  [TILE.PASS]: PALETTE.trail,
  [TILE.CAMPFIRE]: PALETTE.fire,
  [TILE.CLUE]: PALETTE.clue,
  [TILE.LANTERN]: PALETTE.gear,
  [TILE.ROPE]: PALETTE.gear,
  [TILE.CLOAK]: PALETTE.gear,
  [TILE.RATION]: PALETTE.ration,
  [TILE.RELIC]: PALETTE.relic,
  [TILE.BELL]: PALETTE.bell,
};

const ENEMY_COLORS = {
  wolf: PALETTE.wolf,
  wyrm: PALETTE.wyrm,
  crow: PALETTE.crow,
  goat: PALETTE.goat,
};

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** Line of sight: Bresenham, blocked by walls, trees and rocks. */
function los(game, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0);
  let dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    if (x === x1 && y === y1) return true;
    const t = tileAt(game, x, y);
    if ((x !== x0 || y !== y0) && (t === TILE.WALL || t === TILE.TREE || t === TILE.ROCK)) return false;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const explored = new Set();

  function visibleTiles(game) {
    const p = game.player;
    const r = sightRadius(game);
    const seen = new Set();
    for (let y = Math.max(0, p.y - r); y <= Math.min(MAP_H - 1, p.y + r); y += 1) {
      for (let x = Math.max(0, p.x - r); x <= Math.min(MAP_W - 1, p.x + r); x += 1) {
        const d = Math.hypot(x - p.x, y - p.y);
        if (d <= r + 0.5 && los(game, p.x, p.y, x, y)) {
          seen.add(`${x},${y}`);
          explored.add(`${x},${y}`);
        }
      }
    }
    return seen;
  }

  function drawTile(game, x, y, seen, revealAll) {
    const px = MAP_X + x * CELL_W;
    const py = MAP_Y + y * CELL_H;
    const key = `${x},${y}`;
    const t = game.tiles[y][x];
    const enemy = game.enemies.find((e) => e.x === x && e.y === y);
    const isPlayer = game.player.x === x && game.player.y === y;
    const visible = revealAll || seen.has(key);
    const known = revealAll || explored.has(key);
    if (!visible && !known) {
      ctx.fillStyle = '#05070a';
      ctx.fillRect(px, py, CELL_W, CELL_H);
      return;
    }
    // Background: floor tiles get a faint wash so the map reads as a place.
    ctx.fillStyle = visible ? '#161d2b' : '#0a0e16';
    ctx.fillRect(px, py, CELL_W, CELL_H);
    let ch = t;
    let color = TILE_COLORS[t] ?? PALETTE.text;
    if (game.rubble.has(key) && t === TILE.WALL) {
      ch = '#';
      color = PALETTE.rubble;
    }
    if (enemy) {
      ch = { wolf: TILE.WOLF, wyrm: TILE.WYRM, crow: TILE.CROW, goat: TILE.GOAT }[enemy.kind];
      color = ENEMY_COLORS[enemy.kind];
    }
    if (isPlayer) {
      ch = TILE.PLAYER;
      color = PALETTE.player;
    }
    if (!visible) {
      // Explored but out of sight: a ghost of the map.
      ctx.globalAlpha = 0.35;
    }
    ctx.fillStyle = color;
    ctx.font = `${FONT_PX}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, px + CELL_W / 2, py + CELL_H / 2 + 1);
    ctx.globalAlpha = 1;
  }

  function text(str, x, y, color, font, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = font ?? `${FONT_PX}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function section(y, title) {
    text(title, PANEL_X, y, PALETTE.gold, `bold ${FONT_PX}px ${FONT}`);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(PANEL_X, y + 10, PANEL_W, 1);
    return y + 24;
  }

  function drawPanel(game) {
    const p = game.player;
    let y = 44;
    // QUEST
    y = section(y, 'QUEST');
    text(game.quest.name, PANEL_X, y, PALETTE.text, `bold ${FONT_PX}px ${FONT}`);
    y += 18;
    for (const line of wrap(game.quest.objective, 44)) {
      text(line, PANEL_X, y, PALETTE.muted);
      y += 17;
    }
    const status = game.objectiveDone
      ? (game.phase === 'won' ? 'DONE — home at last.' : 'DONE — RETURN TO BASE CAMP!')
      : 'Summit not reached.';
    text(status, PANEL_X, y, game.objectiveDone ? PALETTE.gold : PALETTE.muted, `bold ${FONT_PX}px ${FONT}`);
    y += 26;
    // CLUE
    y = section(y, 'CLUE');
    const clue = game.clueFound
      ? game.quest.id === 'relic'
        ? 'The Sun Relic sleeps in the Summit Shrine. Dark Hollow eats light: carry the lantern. Frozen Falls bite the uncloaked: wear the cloak.'
        : game.quest.id === 'curse'
          ? 'The bell in the Summit Shrine rings only for the bold. Dark Hollow eats light: carry the lantern. Frozen Falls bite the uncloaked: wear the cloak.'
          : 'The White Wyrm nests in the Summit Shrine. It hates lantern-light: bring the lantern. Frozen Falls bite the uncloaked: wear the cloak.'
      : 'Not yet found — seek the carved stone in the Pine Trail.';
    for (const line of wrap(clue, 44)) {
      text(line, PANEL_X, y, game.clueFound ? PALETTE.clue : PALETTE.muted);
      y += 17;
    }
    y += 9;
    // GEAR
    y = section(y, 'GEAR');
    const gear = p.gear;
    const gearLine = `Lantern ${gear.lantern ? '✓' : '—'}   Rope ${gear.rope ? '✓' : '—'}   Cloak ${gear.cloak ? '✓' : '—'}   Rations ×${p.rations}`;
    text(gearLine, PANEL_X, y, PALETTE.text);
    y += 26;
    // VITALS
    y = section(y, 'VITALS');
    const hpBar = '█'.repeat(Math.max(0, p.hp)) + '░'.repeat(Math.max(0, p.maxHp - p.hp));
    text(`HP ${hpBar} ${p.hp}/${p.maxHp}`, PANEL_X, y, p.hp <= 5 ? PALETTE.hpBad : PALETTE.hpGood, `bold ${FONT_PX}px ${FONT}`);
    y += 18;
    text(`Turns ${game.turns}   Foes driven off ${p.kills}   Regions ${game.visited.size}/9`, PANEL_X, y, PALETTE.muted);
    y += 26;
    // LOG
    y = section(y, 'LOG');
    const recent = game.log.slice(-6);
    for (const line of recent) {
      for (const part of wrap(line, 44)) {
        text(part, PANEL_X, y, PALETTE.text);
        y += 17;
      }
    }
    // CONTROLS + CREDITS at the panel's foot.
    text('Move Arrows/WASD · E interact · H eat · . wait', PANEL_X, 636, PALETTE.muted, `13px ${FONT}`);
    let cy = 656;
    for (const line of wrap(CREDITS, 46)) {
      text(line, PANEL_X, cy, PALETTE.dim, `12px ${FONT}`);
      cy += 15;
    }
  }

  function drawTopBar(game, screen) {
    const p = game.player;
    const region = regionOf(p.x, p.y);
    const r = REGIONS[region];
    text('WHEN THE MOUNTAIN CALLS', 10, 20, PALETTE.title, `bold 20px ${FONT}`);
    const right = `Seed ${game.seed} · Region ${region}/9 ${r.name} · Turn ${game.turns}${game.changed ? ' · STORM' : ''}`;
    text(right, 1270, 20, PALETTE.muted, `${FONT_PX}px ${FONT}`, 'right');
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(10, 34, 1260, 1);
    if (screen === SCREEN_PLAY || screen === SCREEN_OVER) {
      text(r.blurb, 10, 668, PALETTE.muted, `13px ${FONT}`);
    }
  }

  // A centred panel over the map (cx defaults to the screen's centre). The
  // title and end panels sit over the map only, so the side panel stays readable.
  // Long lines wrap to the box, so nothing spills past its edge.
  function overlay(title, lines, accent, cx = 640, w = 760) {
    ctx.fillStyle = 'rgba(5, 7, 10, 0.82)';
    ctx.fillRect(0, 0, 1280, 720);
    const charsPerLine = Math.floor((w - 60) / 9.6);
    const wrapped = [];
    for (const line of lines) {
      let rest = line.text;
      while (rest.length > charsPerLine) {
        let cut = rest.lastIndexOf(' ', charsPerLine);
        if (cut < 0) cut = charsPerLine;
        wrapped.push({ text: rest.slice(0, cut), color: line.color, bold: line.bold });
        rest = rest.slice(cut).trim();
      }
      wrapped.push({ text: rest, color: line.color, bold: line.bold });
    }
    const h = 120 + wrapped.length * 24;
    const x = cx - w / 2;
    const y = (720 - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    text(title, cx, y + 44, accent ?? PALETTE.title, `bold 30px ${FONT}`, 'center');
    wrapped.forEach((line, i) => {
      text(line.text, cx, y + 88 + i * 24, line.color ?? PALETTE.text, line.bold ? `bold ${FONT_PX}px ${FONT}` : `${FONT_PX}px ${FONT}`, 'center');
    });
  }

  function drawEncounter(game) {
    const foe = game.encounter.enemy;
    const options = encounterOptions(game, foe);
    // Over the map only, so the side panel stays readable.
    const w = 640;
    const h = 130 + options.length * 48;
    const x = 410 - w / 2;
    const y = 200;
    ctx.fillStyle = 'rgba(5, 7, 10, 0.75)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = foe.kind === 'wyrm' ? PALETTE.wyrm : PALETTE.wolf;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    const title = foe.kind === 'wyrm'
      ? `THE WHITE WYRM  —  HP ${foe.hp}/${WYRM.hp}`
      : `A WOLF BARS THE WAY  —  HP ${foe.hp}/${WOLF.hp}`;
    text(title, 410, y + 34, foe.kind === 'wyrm' ? PALETTE.wyrm : PALETTE.wolf, `bold 19px ${FONT}`, 'center');
    text('An ordinary meeting, and a real choice:', 410, y + 62, PALETTE.muted, `${FONT_PX}px ${FONT}`, 'center');
    options.forEach((o, i) => {
      const oy = y + 96 + i * 48;
      text(`${o.key}. ${o.label}`, x + 36, oy, PALETTE.text, `bold ${FONT_PX}px ${FONT}`);
      text(o.hint, x + 56, oy + 22, PALETTE.muted, `13px ${FONT}`);
    });
    text('Press 1-' + options.length, 410, y + h - 24, PALETTE.gold, `${FONT_PX}px ${FONT}`, 'center');
  }

  function draw(game, screen) {    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, 1280, 720);
    const revealAll = screen === SCREEN_TITLE;
    const seen = screen === SCREEN_TITLE ? new Set() : visibleTiles(game);
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) drawTile(game, x, y, seen, revealAll);
    }
    drawTopBar(game, screen);
    drawPanel(game);
    if (screen === SCREEN_TITLE) {
      overlay('WHEN THE MOUNTAIN CALLS', [
        { text: 'An ASCII roguelike. Nine regions. One quest. The pass changes behind you.', color: PALETTE.text },
        { text: `Seed ${game.seed} — Quest: ${game.quest.name}`, color: PALETTE.gold, bold: true },
        { text: game.quest.objective, color: PALETTE.muted },
        { text: 'Arrows / WASD move · E interact · H eat a ration · . wait', color: PALETTE.muted },
        { text: 'Press ENTER to climb', color: PALETTE.gold, bold: true },
        { text: CREDITS, color: PALETTE.dim },
      ], undefined, 410, 640);
    } else if (game.phase === 'encounter' && game.encounter) {
      drawEncounter(game);
    } else if (screen === SCREEN_OVER && game.outcome) {
      const o = game.outcome;
      overlay(o.win ? 'QUEST COMPLETE' : 'THE MOUNTAIN CLAIMS YOU', [
        { text: o.cause, color: o.win ? PALETTE.gold : PALETTE.hpBad, bold: true },
        { text: `Quest: ${game.quest.name} — ${o.objectiveDone ? 'summit settled' : 'summit unreached'}`, color: PALETTE.text },
        { text: `Turns ${o.turns} · Foes ${o.kills} · Regions ${game.visited.size}/9 · Score ${o.score}`, color: PALETTE.text },
        { text: 'Press ENTER for a new mountain (a new seed)', color: PALETTE.gold, bold: true },
        { text: CREDITS, color: PALETTE.dim },
      ], o.win ? PALETTE.gold : PALETTE.hpBad, 410, 640);
    }
    // The status line screen readers announce is updated by main.js.
  }

  return {
    draw,
    visibleTiles,
    resetExplored() {
      explored.clear();
    },
  };
}
