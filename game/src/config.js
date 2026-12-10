// When the Mountain Calls — every tuning number, tile and colour in one place.
// The map is a fixed 80x34 ASCII grid; the renderer scales it to the window, so no
// rule below depends on the screen size.

export const MAP_W = 80;
export const MAP_H = 34;

// The pass is nine regions in a 3x3 grid. Region numbers read like a map's grid:
// 7 8 9 across the north row, 4 5 6 in the middle, 1 2 3 along the south.
export const REGIONS = {
  1: { name: 'Base Camp', col: 0, row: 2, blurb: 'Smoke, tents, the last warm fire.' },
  2: { name: 'Pine Trail', col: 1, row: 2, blurb: 'Pines bent by the wind. Something glints.' },
  3: { name: 'Rope Crag', col: 2, row: 2, blurb: 'A crag climbers rope across.' },
  4: { name: 'Old Shrine', col: 0, row: 1, blurb: 'A shrine older than the trail.' },
  5: { name: 'Dark Hollow', col: 1, row: 1, blurb: 'Light goes in and does not come back.' },
  6: { name: 'Frozen Falls', col: 2, row: 1, blurb: 'Water frozen mid-fall. The cold bites.' },
  7: { name: 'Chasm Crossing', col: 0, row: 0, blurb: 'A cut in the mountain. Rope or the long way.' },
  8: { name: 'Icy Slope', col: 1, row: 0, blurb: 'Ice underfoot. Mind your step.' },
  9: { name: 'Summit Shrine', col: 2, row: 0, blurb: 'Where the mountain listens.' },
};

// Region rectangles (interior floor) and the wall lines between them.
export const COL_X = [[1, 24], [26, 51], [53, 78]];
export const ROW_Y = [[1, 10], [12, 21], [23, 32]];
export const WALL_V = [25, 52]; // vertical wall columns between region columns
export const WALL_H = [11, 22]; // horizontal wall rows between region rows

// Passes: the gaps in the wall lines, one per neighbouring pair. Each pass is
// two tiles wide. [wall, along, at] — for a vertical wall, `at` is the y pair;
// for a horizontal wall, `at` is the x pair.
export const PASSES = [
  // vertical walls (between columns), gap y pairs
  { wall: 25, vertical: true, at: [28, 29], a: 1, b: 2 }, // Base Camp <-> Pine Trail
  { wall: 25, vertical: true, at: [16, 17], a: 4, b: 5 }, // Old Shrine <-> Dark Hollow
  { wall: 25, vertical: true, at: [5, 6], a: 7, b: 8 }, // Chasm Crossing <-> Icy Slope
  { wall: 52, vertical: true, at: [28, 29], a: 2, b: 3 }, // Pine Trail <-> Rope Crag
  { wall: 52, vertical: true, at: [16, 17], a: 5, b: 6 }, // Dark Hollow <-> Frozen Falls
  { wall: 52, vertical: true, at: [5, 6], a: 8, b: 9 }, // Icy Slope <-> Summit Shrine
  // horizontal walls (between rows), gap x pairs
  { wall: 11, vertical: false, at: [12, 13], a: 4, b: 7 }, // Old Shrine <-> Chasm Crossing
  { wall: 11, vertical: false, at: [38, 39], a: 5, b: 8 }, // Dark Hollow <-> Icy Slope
  { wall: 11, vertical: false, at: [65, 66], a: 6, b: 9 }, // Frozen Falls <-> Summit Shrine
  { wall: 22, vertical: false, at: [12, 13], a: 1, b: 4 }, // Base Camp <-> Old Shrine
  { wall: 22, vertical: false, at: [38, 39], a: 2, b: 5 }, // Pine Trail <-> Dark Hollow
  { wall: 22, vertical: false, at: [65, 66], a: 3, b: 6 }, // Rope Crag <-> Frozen Falls
];

// The chasm band across Chasm Crossing (region 7): it cuts the region in two.
// Crossing it needs the rope; without it, the 4->7->8 shortcut is shut.
export const CHASM = { x0: 1, x1: 24, y0: 8, y1: 9 };

// Tiles. Every tile is one ASCII character; the map reads at a glance.
export const TILE = {
  WALL: '#',
  FLOOR: '.',
  SNOW: ',',
  TREE: 'T',
  ROCK: 'o',
  WATER: '~',
  CHASM: '=',
  TRAIL: ':',
  RUBBLE: '#',
  PASS: '+',
  CAMPFIRE: '^',
  CLUE: '?',
  LANTERN: 'L',
  ROPE: 'R',
  CLOAK: 'C',
  RATION: '%',
  RELIC: '*',
  BELL: 'O',
  WYRM: 'W',
  WOLF: 'w',
  CROW: 'c',
  GOAT: 'g',
  PLAYER: '@',
};

export const PLAYER = {
  hp: 20,
  swordMin: 3,
  swordMax: 5,
  wyrmSwordMin: 4,
  wyrmSwordMax: 6,
  startX: 8,
  startY: 28,
  campfireX: 6,
  campfireY: 28,
};

export const WOLF = { hp: 6, damage: 2, chase: 5, count: 6 };
export const WYRM = { hp: 16, damage: 4 };
export const CROW = { count: 3 };
export const GOAT = { count: 2 };
export const RATION = { heal: 5, count: 4 };

export const SIGHT = {
  normal: 7,
  darkHollowNoLantern: 1,
  storm: 5,
};

export const COLD_DAMAGE = 1; // per turn in the Frozen Falls without the cloak
export const SLIP_CHANCE = 0.25; // per move on the Icy Slope: slide one extra tile
export const SNEAK_CHANCE = 0.65; // slipping past a wolf unseen

export const PALETTE = {
  bg: '#0d1117',
  panel: '#121826',
  panelEdge: '#2a3348',
  text: '#e6e1d3',
  muted: '#8b93a3',
  dim: '#4a5568',
  gold: '#f2c94c',
  title: '#ffd97a',
  wall: '#5b6b82',
  floor: '#232c3d',
  snow: '#3a4a63',
  tree: '#4d7c4d',
  water: '#4f8fbf',
  chasm: '#1a1208',
  trail: '#8a6d3b',
  rubble: '#b3543f',
  fire: '#ff7a3c',
  player: '#ffd700',
  wolf: '#c96a5e',
  wyrm: '#d8d8f0',
  crow: '#9aa7bd',
  goat: '#cbb98a',
  relic: '#ffe066',
  bell: '#e8d9a0',
  gear: '#7fd4ff',
  ration: '#e08a4c',
  clue: '#a78bfa',
  hpGood: '#6fbf5a',
  hpBad: '#e5534b',
  storm: '#7d8aa5',
};

export const FONT = '"Courier New", ui-monospace, monospace';
export const CELL_W = 10;
export const CELL_H = 18;
export const FONT_PX = 16;
export const MAP_X = 10;
export const MAP_Y = 44;
export const PANEL_X = 830;
export const PANEL_W = 440;

export const CREDITS =
  'ASCII art drawn in code. No external assets. An original game, not a fork or port.';
