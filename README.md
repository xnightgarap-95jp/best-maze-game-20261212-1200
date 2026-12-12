# Lantern Deep

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/xnightgarap-95jp/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/xnightgarap-95jp/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Bounty: https://make.fun/bounty/best-maze-game-20261212-1200

Five stone mazes, one lantern, and oil that drains as you walk. Find the
brass key, open the locked gate, and reach the glowing green EXIT. The
map on the right fills in cell by cell as you explore; dead ends hide
gems worth the detour — and sentry eyes that cost +8 seconds and spilled
oil. Every run is timed and step-counted, and the score rewards a fast,
lean route with gems and leftover oil on top.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

- **WASD / arrow keys** — walk (hold to keep moving)
- **Click a mapped corridor** — pathfind there
- **Enter** — start / next level · **R** restart · **N** next level · **M** new maze

Levels grow from 15×11 to 31×19 with tighter oil and more sentries.
Mazes are seeded, so a seed always builds the same maze
(`game/index.html?seed=42`). Screenshot states: `?shot=1..4&seed=20261212`.

## Structure

- `game/src/maze-gen.js` — seeded generation (backtracker + braiding), BFS
- `game/src/levels.js` — the five descents and scoring
- `game/src/state.js` — run rules: gate, key, oil, sentries, pickups
- `game/src/render.js` — lantern-lit stone, HUD, overlays
- `game/src/minimap.js` — the map that fills as you go
- `game/src/input.js` — keyboard + click pathfinding
- `game/src/audio.js` — WebAudio oscillator sounds, no audio files
- `game/src/shots.js` — deterministic screenshot states, played for real
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes `dossier.json`

No libraries, no network requests, no build step. MIT licensed.
