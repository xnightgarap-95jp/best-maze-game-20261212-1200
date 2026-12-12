'use strict';
/* Run state and rules. The maze is generated from a seed, then dressed:
   exit at the farthest cell, a locked gate across the solution path,
   its key on a branch you can reach without the gate, gems in dead
   ends worth the detour, oil flasks that change which route is safe,
   and sentries in dead ends that burn time and oil when stumbled on. */
window.LD = window.LD || {};

LD.newRun = function (levelIndex, seed) {
  const level = LD.LEVELS[levelIndex];
  const maze = LD.generateMaze(level.cols, level.rows, seed, level.braid);
  const rng = maze.rng;
  const start = { x: 0, y: 0 };
  const fromStart = LD.bfs(maze, start.x, start.y, null);

  /* Exit: the reachable cell farthest from the start. */
  let exit = start, best = -1;
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    const d = fromStart.dist[y * level.cols + x];
    if (d > best) { best = d; exit = { x, y }; }
  }
  const solution = LD.pathTo(maze, fromStart, exit.x, exit.y);

  /* Gate across the solution, a little past halfway. */
  const gateCell = solution[Math.floor(solution.length * 0.58)];
  const gate = { x: gateCell.x, y: gateCell.y, open: false };
  const barred = (x, y) => x === gate.x && y === gate.y;
  const reachable = LD.bfs(maze, start.x, start.y, barred);

  const taken = new Set([LD.key(start.x, start.y), LD.key(exit.x, exit.y), LD.key(gate.x, gate.y)]);
  const deadEnds = [], openCells = [];
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    if (taken.has(LD.key(x, y))) continue;
    if (LD.openDegree(maze, x, y) === 1) deadEnds.push({ x, y });
    else openCells.push({ x, y });
  }
  const shuffle = arr => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  shuffle(deadEnds); shuffle(openCells);
  const claim = cell => { taken.add(LD.key(cell.x, cell.y)); return cell; };
  const pickFrom = (pool, test) => {
    const i = pool.findIndex(c => !taken.has(LD.key(c.x, c.y)) && (!test || test(c)));
    return i < 0 ? null : claim(pool.splice(i, 1)[0]);
  };

  /* Key: a dead end reachable while the gate is still shut. */
  const keyCell = pickFrom(deadEnds, c => reachable.dist[c.y * level.cols + c.x] > 4)
    || pickFrom(openCells, c => reachable.dist[c.y * level.cols + c.x] > 4);

  const gems = new Set(), oilFlasks = new Set(), sentries = new Set();
  for (let i = 0; i < level.gems; i++) {
    const c = pickFrom(deadEnds) || pickFrom(openCells);
    if (c) gems.add(LD.key(c.x, c.y));
  }
  for (let i = 0; i < level.oilFlasks; i++) {
    const c = pickFrom(openCells) || pickFrom(deadEnds);
    if (c) oilFlasks.add(LD.key(c.x, c.y));
  }
  for (let i = 0; i < level.sentries; i++) {
    const c = pickFrom(deadEnds);
    if (c) sentries.add(LD.key(c.x, c.y));
  }

  const run = {
    levelIndex, level, seed, maze, start, exit, gate, solution,
    keyCell, hasKey: false, gems, oilFlasks, sentries,
    gemsTotal: gems.size, gemsGot: 0,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, facing: 1 },
    queue: [], moving: null,
    explored: new Set(), visible: new Set(),
    seconds: 0, steps: 0, oil: level.oil, score: 0,
    phase: 'title', message: '', messageUntil: 0,
    penaltyFlash: 0, particles: [], finishedAt: 0, totalScore: 0,
  };
  LD.reveal(run);
  return run;
};

/* Lantern light: cells within radius are seen now; seen cells stay on
   the map forever. Radius shrinks as oil runs low, so a dry lantern
   is a shrinking world, not an instant loss. */
LD.lanternRadius = function (run) {
  return run.oil > 45 ? 3.7 : run.oil > 18 ? 2.9 : 2.1;
};

LD.reveal = function (run) {
  const r = LD.lanternRadius(run);
  const { x, y } = run.player;
  run.visible = new Set();
  const x0 = Math.max(0, Math.floor(x - r - 1)), x1 = Math.min(run.level.cols - 1, Math.ceil(x + r + 1));
  const y0 = Math.max(0, Math.floor(y - r - 1)), y1 = Math.min(run.level.rows - 1, Math.ceil(y + r + 1));
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    if (Math.hypot(cx - x, cy - y) <= r) {
      run.visible.add(LD.key(cx, cy));
      run.explored.add(LD.key(cx, cy));
    }
  }
};

LD.canStep = function (run, x, y, dir) {
  const w = run.maze.walls[y * run.level.cols + x];
  if (w & dir.bit) return false;
  const nx = x + dir.dx, ny = y + dir.dy;
  if (nx === run.gate.x && ny === run.gate.y && !run.gate.open && !run.hasKey) return 'locked';
  return true;
};

/* Queue one step (keyboard) — returns false on a wall bump. */
LD.queueStep = function (run, dir) {
  if (run.phase !== 'play') return false;
  const tail = run.queue.length ? run.queue[run.queue.length - 1] : run.player;
  const verdict = LD.canStep(run, tail.x, tail.y, dir);
  if (verdict !== true) {
    if (verdict === 'locked') LD.say(run, 'Locked gate — find the brass key first.');
    LD.audio.bump();
    return false;
  }
  if (run.queue.length < 24) run.queue.push({ x: tail.x + dir.dx, y: tail.y + dir.dy });
  return true;
};

/* Click-to-walk: pathfind through corridors already on the map. */
LD.queuePathTo = function (run, tx, ty) {
  if (run.phase !== 'play') return false;
  if (!run.explored.has(LD.key(tx, ty))) { LD.say(run, 'That corridor is still dark — walk closer first.'); return false; }
  const barred = (x, y) => x === run.gate.x && y === run.gate.y && !run.gate.open && !run.hasKey;
  const from = run.queue.length ? run.queue[run.queue.length - 1] : run.player;
  const path = LD.pathTo(run.maze, LD.bfs(run.maze, from.x, from.y, barred), tx, ty);
  if (!path || path.length < 2) return false;
  run.queue = run.queue.concat(path.slice(1));
  return true;
};

LD.say = function (run, text) {
  run.message = text;
  run.messageUntil = run.seconds + 3.2;
  const el = document.getElementById('status');
  if (el) el.textContent = text;
};

LD.burst = function (run, x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4;
    run.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, life: 0.9 + Math.random() * 0.7, colour, size: 2 + Math.random() * 3 });
  }
};

/* Advance movement, timer, oil and pickups by dt seconds. */
LD.tick = function (run, dt) {
  run.particles = run.particles.filter(p => (p.life -= dt) > 0);
  for (const p of run.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; }
  if (run.phase !== 'play') return;
  run.seconds += dt;
  run.oil = Math.max(0, run.oil - run.level.drain * dt);
  if (run.penaltyFlash > 0) run.penaltyFlash -= dt;

  if (!run.moving && run.queue.length) {
    const next = run.queue.shift();
    run.moving = { fromX: run.player.px, fromY: run.player.py, toX: next.x, toY: next.y, t: 0 };
    if (next.x !== run.player.x) run.player.facing = next.x > run.player.x ? 1 : -1;
  }
  if (run.moving) {
    const m = run.moving;
    m.t += dt * 6.5;
    const k = Math.min(1, m.t);
    const ease = k * k * (3 - 2 * k);
    run.player.px = m.fromX + (m.toX - m.fromX) * ease;
    run.player.py = m.fromY + (m.toY - m.fromY) * ease;
    if (k >= 1) {
      run.player.x = m.toX; run.player.y = m.toY;
      run.moving = null;
      run.steps++;
      LD.audio.step();
      LD.onArrive(run);
      LD.reveal(run);
    }
  }
};

LD.onArrive = function (run) {
  const { x, y } = run.player;
  const k = LD.key(x, y);
  if (x === run.gate.x && y === run.gate.y && !run.gate.open) {
    run.gate.open = true;
    run.hasKey = false;
    LD.audio.gate();
    LD.burst(run, x, y, '#ffd166', 26);
    LD.say(run, 'The brass key turns. The gate grinds open.');
  }
  if (run.keyCell && x === run.keyCell.x && y === run.keyCell.y && !run.hasKey && !run.gate.open) {
    run.hasKey = true;
    LD.audio.key();
    LD.burst(run, x, y, '#ffe08a', 20);
    LD.say(run, 'Brass key in hand — now the gate.');
  }
  if (run.gems.has(k)) {
    run.gems.delete(k);
    run.gemsGot++;
    LD.audio.gem();
    LD.burst(run, x, y, '#6ee7ff', 16);
    LD.say(run, 'Gem ' + run.gemsGot + ' of ' + run.gemsTotal + ' — worth the detour.');
  }
  if (run.oilFlasks.has(k)) {
    run.oilFlasks.delete(k);
    run.oil = Math.min(100, run.oil + 42);
    LD.audio.oil();
    LD.burst(run, x, y, '#ffb454', 16);
    LD.say(run, 'Oil flask — the lantern flares back up.');
    LD.reveal(run);
  }
  if (run.sentries.has(k)) {
    run.sentries.delete(k);
    run.seconds += 8;
    run.oil = Math.max(0, run.oil - 10);
    run.penaltyFlash = 0.7;
    LD.audio.sting();
    LD.burst(run, x, y, '#ff5d73', 22);
    LD.say(run, 'A sentry eye! +8s and oil spilled. Dead ends bite.');
  }
  if (x === run.exit.x && y === run.exit.y) {
    run.phase = 'complete';
    run.score = LD.scoreRun(run.level, run.seconds, run.steps, run.gemsGot, run.oil);
    run.totalScore += run.score;
    LD.audio.finish();
    LD.burst(run, x, y, '#7CFC9A', 60);
    LD.burst(run, x, y, '#ffd166', 40);
    LD.say(run, 'Out! Level complete.');
  }
};
