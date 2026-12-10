// Keyboard turns: arrows, WASD and vi keys move; E interacts, H eats a ration,
// . waits. Keys are read once per press, never held down to repeat a turn.
export const ACTION_CONFIRM = 1;
export const ACTION_INTERACT = 2;
export const ACTION_EAT = 4;
export const ACTION_WAIT = 8;

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  // No capital vi keys: Shift+H eats a ration (see below), it does not move.
};

export function createInput(target) {
  let direction = null;
  let actions = 0;
  let choice = 0;
  target.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const move = MOVES[event.key];
    if (move) {
      direction = move;
      event.preventDefault();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') actions |= ACTION_CONFIRM;
    else if (event.key === 'e' || event.key === 'E') actions |= ACTION_INTERACT;
    else if (event.key === 'H') actions |= ACTION_EAT;
    else if (event.key === '.' || event.key === '5') actions |= ACTION_WAIT;
    else if (event.key >= '1' && event.key <= '4') choice = Number(event.key);
    if (event.key === ' ') event.preventDefault();
  });
  // Clicking the canvas also confirms (title and end screens).
  target.addEventListener('mousedown', () => {
    actions |= ACTION_CONFIRM;
  });
  return {
    takeDirection() {
      const d = direction;
      direction = null;
      return d;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeChoice() {
      const c = choice;
      choice = 0;
      return c;
    },
  };
}
