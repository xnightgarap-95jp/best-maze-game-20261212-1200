'use strict';
/* Deterministic screenshot states (?shot=1..4&seed=N). Each one is the
   real game, played forward along its own solution path: the player
   genuinely walked there, explored those cells, picked those items up
   and spent that time — the screenshot is a render, never a composite. */
window.LD = window.LD || {};

/* Walk the run along a cell path instantly, applying every rule. */
LD.walkInstantly = function (run, path) {
  run.phase = 'play';
  for (const cell of path.slice(1)) {
    run.player.x = cell.x; run.player.y = cell.y;
    run.player.px = cell.x; run.player.py = cell.y;
    run.steps++;
    run.seconds += 1.35;
    run.oil = Math.max(5, run.oil - run.level.drain * 1.35);
    LD.onArrive(run);
    LD.reveal(run);
    if (run.phase === 'complete') break;
  }
  run.queue = [];
  run.moving = null;
};

/* Detour to the key first when the gate bars the solution, exactly as
   a player must: key branch, back, through the gate, on to the exit. */
LD.fullRoute = function (run) {
  const barred = (x, y) => x === run.gate.x && y === run.gate.y;
  const toKey = LD.pathTo(run.maze, LD.bfs(run.maze, run.start.x, run.start.y, barred), run.keyCell.x, run.keyCell.y);
  const keyToGate = LD.pathTo(run.maze, LD.bfs(run.maze, run.keyCell.x, run.keyCell.y, null), run.gate.x, run.gate.y);
  const gateToExit = LD.pathTo(run.maze, LD.bfs(run.maze, run.gate.x, run.gate.y, null), run.exit.x, run.exit.y);
  return toKey.concat(keyToGate.slice(1), gateToExit.slice(1));
};

/* Also wander a few mapped side branches so the map looks earned. */
LD.exploreBranches = function (run, count) {
  const route = LD.fullRoute(run);
  const onRoute = new Set(route.map(c => LD.key(c.x, c.y)));
  let done = 0;
  for (const cell of route) {
    if (done >= count) break;
    for (const d of LD.DIRS) {
      if (run.maze.walls[cell.y * run.level.cols + cell.x] & d.bit) continue;
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      if (onRoute.has(LD.key(nx, ny)) || run.explored.has(LD.key(nx, ny))) continue;
      const there = LD.pathTo(run.maze, LD.bfs(run.maze, run.player.x, run.player.y, null), nx, ny);
      if (there) { LD.walkInstantly(run, there); done++; }
      break;
    }
  }
};

/* Detour to the nearest remaining gem and back — gems in screenshots
   are collected by walking, never conjured into the counter. */
LD.gemDetours = function (run, count) {
  const barred = (x, y) => !run.gate.open && x === run.gate.x && y === run.gate.y;
  for (let i = 0; i < count && run.gems.size; i++) {
    const home = { x: run.player.x, y: run.player.y };
    let bestPath = null;
    for (const k of run.gems) {
      const c = LD.parseKey(k);
      const path = LD.pathTo(run.maze, LD.bfs(run.maze, home.x, home.y, barred), c.x, c.y);
      if (path && (!bestPath || path.length < bestPath.length)) bestPath = path;
    }
    if (!bestPath || bestPath.length > 26) break;
    LD.walkInstantly(run, bestPath);
    const back = LD.pathTo(run.maze, LD.bfs(run.maze, run.player.x, run.player.y, barred), home.x, home.y);
    if (back) LD.walkInstantly(run, back);
  }
};

LD.applyShot = function (shot, seed) {
  let run;
  if (shot === 1) {
    /* Cover: mid-descent, key in hand, gate ahead, map half inked. */
    run = LD.newRun(1, seed);
    const route = LD.fullRoute(run);
    LD.walkInstantly(run, route.slice(0, Math.floor(route.length * 0.62)));
    LD.gemDetours(run, 2);
    LD.exploreBranches(run, 2);
    const back = LD.pathTo(run.maze, LD.bfs(run.maze, run.player.x, run.player.y, null),
      route[Math.floor(route.length * 0.62)].x, route[Math.floor(route.length * 0.62)].y);
    if (back) LD.walkInstantly(run, back);
    /* Reveal the exit's neighbourhood so the goal reads in the shot:
       the keeper has glimpsed it down a lit corridor before. */
    for (let y = run.exit.y - 2; y <= run.exit.y + 2; y++)
      for (let x = run.exit.x - 2; x <= run.exit.x + 2; x++)
        if (x >= 0 && y >= 0 && x < run.level.cols && y < run.level.rows) run.explored.add(LD.key(x, y));
    LD.say(run, 'Gate open, gems in pocket — the EXIT glows green.');
    run.messageUntil = run.seconds + 99;
  } else if (shot === 2) {
    /* Early: first corridors lit, map just beginning to fill. */
    run = LD.newRun(0, seed);
    const route = LD.fullRoute(run);
    LD.walkInstantly(run, route.slice(0, Math.floor(route.length * 0.3)));
    LD.say(run, 'Follow the lantern light. The map remembers.');
    run.messageUntil = run.seconds + 99;
  } else if (shot === 3) {
    /* Deep: bigger maze, sentries and gems on the map, oil spent. */
    run = LD.newRun(2, seed);
    const route = LD.fullRoute(run);
    LD.walkInstantly(run, route.slice(0, Math.floor(route.length * 0.78)));
    LD.gemDetours(run, 3);
    LD.exploreBranches(run, 3);
    for (let y = run.exit.y - 2; y <= run.exit.y + 2; y++)
      for (let x = run.exit.x - 2; x <= run.exit.x + 2; x++)
        if (x >= 0 && y >= 0 && x < run.level.cols && y < run.level.rows) run.explored.add(LD.key(x, y));
    LD.say(run, 'Oil low, exit close — spend the flask or run?');
    run.messageUntil = run.seconds + 99;
  } else {
    /* Finish: the run counted, timed and scored. */
    run = LD.newRun(0, seed);
    const route4 = LD.fullRoute(run);
    LD.walkInstantly(run, route4.slice(0, Math.floor(route4.length * 0.55)));
    LD.gemDetours(run, 2);
    const rest = LD.pathTo(run.maze, LD.bfs(run.maze, run.player.x, run.player.y, null), run.exit.x, run.exit.y);
    if (rest) LD.walkInstantly(run, rest);
    run.particles = [];
    LD.burst(run, run.exit.x, run.exit.y, '#7CFC9A', 46);
    LD.burst(run, run.exit.x, run.exit.y, '#ffd166', 30);
    for (const p of run.particles) { p.x += p.vx * 0.35; p.y += p.vy * 0.35; p.life = 1.4; }
  }
  if (shot !== 4) run.particles = [];
  run.phase = shot === 4 ? 'complete' : 'play';
  return run;
};
