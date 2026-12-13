# Tidebell — ring the way out

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/xnightgarap-95jp/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/xnightgarap-95jp/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete, original maze game that plays offline in a desktop browser.
You are the fox keeper of six flooded bell-mazes. The way out is a glowing
bell gate — but barred gates block the true path, their brass keys hide in
dead ends, and the Tide Wraith hunts you by the shortest route.

![Tidebell mid-run: gate open, wraith behind, compass pointing at the bell](screenshots/1-cover.jpg)

## How to play

- **WASD / arrows** — walk (hold to keep moving; movement answers at once)
- **Click a mapped corridor** — pathfind there; any key takes back control
- **SHIFT** — dash (stamina refills; outrun the wraith)
- **SPACE / B** — bomb the amber cracked wall you are facing into a shortcut
- **R** — restart the level · **ENTER** — start / next level

## The systems (every one changes your route)

- **Keys & barred gates** — doors sit on the solution path; keys sit in dead
  ends off it, so you must detour before the exit opens.
- **Bombs & cracked walls** — blast a shortcut the maze never planned.
- **Portal pair** — cyan ⇄ magenta teleport across the board (level 2+).
- **The Tide Wraith** — a pursuer that pathfinds to you; a catch costs a
  heart and +10 seconds. Three catches end the run.
- **Spikes** — wrong turns cost +5 seconds, shown the moment you step on them.
- **Map that fills** — explored corridors light up on the minimap, your gold
  trail marks where you have been, and the compass always points at the exit.
- **Timed & counted** — time (with penalties), steps, stars, hearts, map %,
  par bonus and a live score on every screen.

Six seeded procedural levels — Dawn Garden, Sunspire Court, Ember Foundry,
Tide Vault, Frost Observatory, Bellheart Deep — each bigger, with more keys,
a faster wraith and more cracked shortcuts: harder for a reason, not just
longer. Same seed, same maze, every run.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # dossier hand-in
```

No build step, no network requests, no dependencies: `game/index.html` plus
plain ES modules under `game/src/` (one job each: `config`, `random`,
`maze`, `state`, `render`, `input`, `audio`, `shots`, `main`), sounds
synthesised with WebAudio. Screenshots are real renders staged with
`?shot=cover|bomb|frost|complete&seed=20261212`.

MIT licensed — see `LICENSE`.
