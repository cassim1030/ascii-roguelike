# When the Mountain Calls — an ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/cassim1030/ascii-roguelike/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/cassim1030/ascii-roguelike/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

make.fun entry for **When the Mountain Calls: The ASCII Roguelike**
([bounty page](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890),
`u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890`).

One `@` adventurer crosses a seeded mountain pass of nine connected regions,
one keyboard turn at a time. Each seed sets one quest — recover the Sun Relic,
break the curse, or drive out the White Wyrm — and the carved stone in the
Pine Trail tells the truth about what waits at the summit and what gear the
pass demands. The lantern lights the Dark Hollow, the warm cloak beats the
Frozen Falls, the rope crosses the chasm. Settle the summit and the mountain
answers: rockfall blocks the pass behind you, a goat trail opens, a storm
rolls in — and you still have to walk home.

## How it plays

- **Move** Arrows / WASD / vi keys, one turn each. **E** interact, **H** eat a
  ration, **.** wait. **1–4** answer an encounter.
- **Ordinary encounters are a real choice.** A wolf bars the way: fight it
  with your sword, sneak past (65%), offer a ration and watch it trot off, or
  step back. The lantern buys a turn against the Wyrm — once only.
- **Gear gates danger.** No lantern, the Dark Hollow is pitch dark. No cloak,
  the Frozen Falls bite 1 HP a turn. No rope, the chasm is a wall.
- **Death ends the run**, and the run reports its outcome: quest, turns, foes
  driven off, regions visited, score.

## Run

```sh
node serve.ts            # play at http://localhost:8080
node serve.ts --port 8901
```

`?seed=N` fixes the mountain. `?shot=start|play|return|end&seed=11` stages the
four screenshots (see `shots.json`).

## Hand in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # Node 22.18+
```

Copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's `buildDossier`. Re-running produces
byte-identical output.

## Files

- `main.ts` — the entrypoint; writes `game/`, `screenshots/`, `dossier.json`
- `game/index.html` — the page; `game/src/` is the game, one job per file:
  `config` (numbers, tiles, colours), `rng` (seeded rolls), `quest` (the
  seed's one quest and its true clue), `world` (map generation and the turn
  engine), `combat` (encounters and enemy turns), `autopilot` (the pilot that
  plays the real rules forward for screenshots and tests), `render` (the ASCII
  canvas and the side panel), `input` (keyboard turns), `shots` (the four
  screenshot scenes), `main` (boot and the loop)
- `screenshots/` — four real renders of the game's own code: the title and
  quest (cover), a wolf encounter with its choice, the changed pass on the way
  back, the run's end with its outcome
- `.makefun/owner.json` — wallet claim file
- `LICENSE` — MIT

ASCII art is drawn in code. No external assets, no network requests, no
library — an original game, not a fork or port of an existing roguelike.
