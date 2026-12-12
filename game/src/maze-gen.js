'use strict';
/* Lantern Deep — seeded maze generation.
   Grid of cells; each cell stores wall bits N=1 E=2 S=4 W=8.
   A recursive-backtracker carves a perfect maze, then a few extra
   walls are knocked through (braiding) so wrong turns can loop
   back instead of always dead-ending: route choice, not just memory. */
window.LD = window.LD || {};

LD.DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opp: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opp: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opp: 2, name: 'west' },
];

/* Small fast seeded PRNG (mulberry32): same seed, same maze, every run. */
LD.makeRng = function (seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

LD.key = function (x, y) { return x + ',' + y; };
LD.parseKey = function (k) { const p = k.split(','); return { x: +p[0], y: +p[1] }; };

LD.generateMaze = function (cols, rows, seed, braid) {
  const rng = LD.makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const at = (x, y) => y * cols + x;
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = LD.DIRS.filter(d => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[at(nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = cur.x + d.dx, ny = cur.y + d.dy;
    walls[at(cur.x, cur.y)] &= ~d.bit;
    walls[at(nx, ny)] &= ~d.opp;
    seen[at(nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
  /* Braid: remove a share of remaining interior walls to add loops. */
  let loops = Math.floor(cols * rows * braid);
  let guard = loops * 30;
  while (loops > 0 && guard-- > 0) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    const d = LD.DIRS[Math.floor(rng() * 4)];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (!(walls[at(x, y)] & d.bit)) continue;
    walls[at(x, y)] &= ~d.bit;
    walls[at(nx, ny)] &= ~d.opp;
    loops--;
  }
  return { cols, rows, walls, rng };
};

/* Breadth-first distances / path. blocked(x,y) may bar cells (a shut gate). */
LD.bfs = function (maze, sx, sy, blocked) {
  const { cols, rows, walls } = maze;
  const dist = new Int32Array(cols * rows).fill(-1);
  const prev = new Int32Array(cols * rows).fill(-1);
  const queue = [sy * cols + sx];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head], x = idx % cols, y = (idx / cols) | 0;
    for (const d of LD.DIRS) {
      if (walls[idx] & d.bit) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const n = ny * cols + nx;
      if (dist[n] !== -1) continue;
      if (blocked && blocked(nx, ny)) continue;
      dist[n] = dist[idx] + 1;
      prev[n] = idx;
      queue.push(n);
    }
  }
  return { dist, prev };
};

LD.pathTo = function (maze, bfsResult, tx, ty) {
  const { cols } = maze;
  let idx = ty * cols + tx;
  if (bfsResult.dist[idx] < 0) return null;
  const path = [];
  while (idx !== -1) {
    path.push({ x: idx % cols, y: (idx / cols) | 0 });
    idx = bfsResult.prev[idx];
  }
  return path.reverse();
};

LD.openDegree = function (maze, x, y) {
  const w = maze.walls[y * maze.cols + x];
  return LD.DIRS.filter(d => !(w & d.bit)).length;
};
