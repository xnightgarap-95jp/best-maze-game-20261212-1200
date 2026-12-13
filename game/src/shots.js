// Deterministic screenshot staging (?shot=cover|bomb|frost|complete).
// Each shot is a real mid-run state reached by walking the solution path,
// collecting what lies on it — never a mock-up.
import { key } from './maze.js';

function walkSolution(game, fraction) {
  const sol = game.maze.solution;
  const idx = Math.min(sol.length - 1, Math.max(4, Math.floor(sol.length * fraction)));
  game.trail = [];
  game.trailSet = new Set();
  game.explored = new Set();
  for (let i = 0; i <= idx; i++) {
    game.trail.push(key(sol[i].x, sol[i].y));
    game.trailSet.add(key(sol[i].x, sol[i].y));
    game.reveal(sol[i].x, sol[i].y);
  }
  // detour to the first key so the gate story reads in the shot
  game.maze.keys.forEach((k, i) => {
    game.reveal(k.x, k.y);
    if (i === 0) { game.keysTaken.add(i); game.trailSet.add(key(k.x, k.y)); }
  });
  const p = sol[idx];
  game.player.x = p.x; game.player.y = p.y;
  game.player.px = p.x; game.player.py = p.y;
  const prev = sol[Math.max(0, idx - 1)];
  game.player.dir = p.x > prev.x ? 1 : p.x < prev.x ? 3 : p.y > prev.y ? 2 : 0;
  // wraith hunting a few cells behind on the same path
  const w = sol[Math.max(0, idx - 6)];
  game.wraith.x = w.x; game.wraith.y = w.y;
  game.wraith.px = w.x; game.wraith.py = w.y;
  // collect gems near the walked route
  game.maze.gems.forEach((gem, i) => {
    if (game.explored.has(key(gem.x, gem.y)) && i % 2 === 0) game.gemsTaken.add(i);
  });
  game.steps = idx + 14;
  game.score = game.gemsTaken.size * 150 + game.keysTaken.size * 100 + 260;
  return idx;
}

export function stageShot(game, name) {
  game.mode = 'play';
  if (name === 'cover') {
    game.loadLevel(1);
    game.mode = 'play';
    walkSolution(game, 0.58);
    // gate already opened with the key; one spare key in hand
    for (const d of game.maze.doors) game.doorsOpen.add(d.edge);
    game.keysHeld = 1;
    game.bombs = 2;
    game.time = 74; game.penalty = 5;
    game.hearts = 3;
    game.stamina = 0.72;
    game.say('Gate open, wraith behind you — follow the compass to the bell!');
    game.messageUntil = 999;
  } else if (name === 'bomb') {
    game.loadLevel(2);
    game.mode = 'play';
    walkSolution(game, 0.42);
    game.keysHeld = 1;
    game.bombs = 2;
    game.time = 96; game.penalty = 10;
    game.hearts = 2;
    game.stamina = 0.45;
    // stand beside a cracked wall and blow it for the shot
    const cxm = game.maze.cols / 2, cym = game.maze.rows / 2;
    const edge = [...game.maze.cracked]
      .map((e) => ({ e, cells: e.split('|').map((s) => s.split(',').map(Number)) }))
      .filter(({ cells }) => cells.every(([x, y]) => x > 1 && y > 1 && x < game.maze.cols - 2 && y < game.maze.rows - 3))
      .sort((p, q) => Math.hypot(p.cells[0][0] - cxm, p.cells[0][1] - cym) - Math.hypot(q.cells[0][0] - cxm, q.cells[0][1] - cym))[0]?.e
      || [...game.maze.cracked][0];
    if (edge) {
      const [a, b] = edge.split('|').map((s) => s.split(',').map(Number));
      game.player.x = a[0]; game.player.y = a[1];
      game.player.px = a[0]; game.player.py = a[1];
      game.player.dir = b[0] > a[0] ? 1 : b[0] < a[0] ? 3 : b[1] > a[1] ? 2 : 0;
      game.reveal(a[0], a[1]); game.reveal(b[0], b[1]);
      game.trailSet.add(key(a[0], a[1]));
      game.bomb();
      // freeze the blast mid-burst
      for (const p of game.particles) { p.t = p.life * 0.35; p.x += p.vx * 0.28; p.y += p.vy * 0.28; }
      game.shake = 0.25;
    }
    game.say('Boom — a shortcut the maze did not plan for.');
    game.messageUntil = 999;
  } else if (name === 'frost') {
    game.loadLevel(4);
    game.mode = 'play';
    walkSolution(game, 0.7);
    for (const d of game.maze.doors) game.doorsOpen.add(d.edge);
    game.keysHeld = 0;
    game.bombs = 3;
    game.time = 131; game.penalty = 15;
    game.hearts = 2;
    game.stamina = 0.9;
    // wraith close now: dash-or-portal moment
    const sol = game.maze.solution;
    const idx = sol.findIndex((c) => c.x === game.player.x && c.y === game.player.y);
    const w = sol[Math.max(0, idx - 3)];
    game.wraith.x = w.x; game.wraith.y = w.y;
    game.wraith.px = w.x; game.wraith.py = w.y;
    game.floater(game.player.x, game.player.y - 1.1, 'DASH!', '#06d6a0');
    game.say('Wraith three cells back — SHIFT to dash, or dive for the portal!');
    game.messageUntil = 999;
  } else if (name === 'complete') {
    game.loadLevel(3);
    game.mode = 'play';
    walkSolution(game, 1);
    for (const d of game.maze.doors) game.doorsOpen.add(d.edge);
    game.maze.keys.forEach((_, i) => game.keysTaken.add(i));
    game.player.x = game.maze.exit.x; game.player.y = game.maze.exit.y;
    game.player.px = game.maze.exit.x; game.player.py = game.maze.exit.y;
    game.reveal(game.maze.exit.x, game.maze.exit.y);
    game.time = 108; game.penalty = 5;
    game.hearts = 3;
    game.finishLevel();
    for (const p of game.particles) p.t = p.life * 0.3;
  }
}
