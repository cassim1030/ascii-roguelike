// The seed's one quest: recover a relic, break a curse or drive out a beast.
// The clue carved in the Pine Trail is always true: it names the summit's truth
// and the gear the pass demands, so a player who reads it is never lied to.

export const QUESTS = [
  {
    id: 'relic',
    name: 'Recover the Sun Relic',
    short: 'RELIC',
    objective: 'Take the Sun Relic from the Summit Shrine, then return to Base Camp.',
    summit: 'The Sun Relic * glints on the shrine. Take it.',
    done: 'The Sun Relic is yours. The mountain stirs — get back to Base Camp!',
    win: 'The Sun Relic is home. The mountain lets you go.',
  },
  {
    id: 'curse',
    name: 'Break the Curse',
    short: 'CURSE',
    objective: 'Ring the cursed bell in the Summit Shrine, then return to Base Camp.',
    summit: 'The cursed bell O hangs in the shrine. Stand by it and ring it (E).',
    done: 'The bell rings clear! The curse breaks — get back to Base Camp!',
    win: 'The curse is broken. The mountain lets you go.',
  },
  {
    id: 'beast',
    name: 'Drive Out the White Wyrm',
    short: 'BEAST',
    objective: 'Drive the White Wyrm from the Summit Shrine, then return to Base Camp.',
    summit: 'The White Wyrm W coils around the shrine. Drive it out.',
    done: 'The Wyrm flees into the storm! The mountain stirs — get back to Base Camp!',
    win: 'The Wyrm is gone. The mountain lets you go.',
  },
];

/** The quest a seed sets: seed % 3, so every seed has exactly one. */
export function questForSeed(seed) {
  return QUESTS[((seed % 3) + 3) % 3];
}

/** The true clue, carved on the stone in the Pine Trail. */
export function clueForQuest(quest) {
  if (quest.id === 'relic') {
    return (
      'CLUE — "The Sun Relic sleeps in the Summit Shrine. ' +
      'The Dark Hollow eats light: carry the lantern. ' +
      'The Frozen Falls bite the uncloaked: wear the cloak."'
    );
  }
  if (quest.id === 'curse') {
    return (
      'CLUE — "The bell in the Summit Shrine rings only for the bold. ' +
      'The Dark Hollow eats light: carry the lantern. ' +
      'The Frozen Falls bite the uncloaked: wear the cloak."'
    );
  }
  return (
    'CLUE — "The White Wyrm nests in the Summit Shrine. ' +
    'It hates lantern-light: bring the lantern. ' +
    'The Frozen Falls bite the uncloaked: wear the cloak."'
  );
}
