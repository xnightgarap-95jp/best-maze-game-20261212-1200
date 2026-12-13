// Maze generation: recursive backtracker + braiding (loops), then placement
// of exit / keys / doors / gems / spikes / bombs / cracked walls / portals
// by BFS distance so every detour is a real decision, never decoration.
import { DIRS } from './config.js';
import { makeRng, shuffle, randInt } from './random.js';

export const key = (x, y) => `${x},${y}`;
export const edgeKey = (x, y, d) => {
  const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
  return x < nx || (x === nx && y < ny) ? `${x},${y}|${nx},${ny}` : `${nx},${ny}|${x},${y}`;
};

export function generate(level, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = level;
  const walls = new Set(); // edgeKey set of standing walls between cells (+ border implicit)
  const allEdges = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (x + 1 < cols) allEdges.push(edgeKey(x, y, 1));
    if (y + 1 < rows) allEdges.push(edgeKey(x, y, 2));
  }
  for (const e of allEdges) walls.add(e);

  // Recursive backtracker carve.
  const seen = new Set([key(0, rows - 1)]);
  const stack = [[0, rows - 1]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = [];
    DIRS.forEach((d, i) => {
      const nx = x + d.dx, ny = y + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen.has(key(nx, ny))) options.push(i);
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[randInt(rng, options.length)];
    walls.delete(edgeKey(x, y, d));
    const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
    seen.add(key(nx, ny));
    stack.push([nx, ny]);
  }
  // Braid: knock out ~14% of remaining walls so routes loop and the
  // wraith can be dodged; a perfect maze would make chase unfair.
  const standing = shuffle(rng, [...walls]);
  const braid = Math.floor(standing.length * 0.14);
  for (let i = 0; i < braid; i++) walls.delete(standing[i]);

  const start = { x: 0, y: rows - 1 };
  const dist = bfs(cols, rows, walls, start);
  // Exit: farthest reachable cell in the top half — worth finding.
  let exit = { x: cols - 1, y: 0 }, best = -1;
  for (let y = 0; y < Math.ceil(rows / 2); y++) for (let x = 0; x < cols; x++) {
    const d = dist.get(key(x, y)) ?? 0;
    if (d > best) { best = d; exit = { x, y }; }
  }
  const solution = pathTo(cols, rows, walls, start, exit);
  const onSolution = new Set(solution.map((c) => key(c.x, c.y)));
  const used = new Set([key(start.x, start.y), key(exit.x, exit.y)]);
  const freeCells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    if (!used.has(key(x, y))) freeCells.push({ x, y, d: dist.get(key(x, y)) ?? 0, sol: onSolution.has(key(x, y)) });
  const deadEnds = shuffle(rng, freeCells.filter((c) => degree(cols, rows, walls, c) === 1));
  const offPath = shuffle(rng, freeCells.filter((c) => !c.sol && c.d > 4));
  const anywhere = shuffle(rng, [...freeCells]);
  const take = (pool, n) => {
    const out = [];
    // prefer interior cells so icons/labels never clip on the border
    const ordered = [...pool.filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1), ...pool];
    for (const c of ordered) {
      if (out.length >= n) break;
      if (used.has(key(c.x, c.y))) continue;
      used.add(key(c.x, c.y));
      out.push({ x: c.x, y: c.y });
    }
    return out;
  };

  // Doors sit ON the solution path; their keys hide in dead ends off it,
  // so the player must detour before the way out opens.
  const doors = [];
  const doorEdges = new Set();
  const solEdges = [];
  for (let i = 2; i < solution.length - 2; i++) {
    const a = solution[i], b = solution[i + 1];
    const d = DIRS.findIndex((dd) => a.x + dd.dx === b.x && a.y + dd.dy === b.y);
    solEdges.push({ at: i, edge: edgeKey(a.x, a.y, d), x: a.x, y: a.y, dir: d });
  }
  shuffle(rng, solEdges);
  for (const e of solEdges) {
    if (doors.length >= level.keys) break;
    if (doors.some((o) => Math.abs(o.at - e.at) < 6)) continue;
    doors.push(e); doorEdges.add(e.edge);
  }
  // Keys are placed in gate order: key i must be reachable while gates
  // i..end are still locked (earlier gates already opened with earlier
  // keys), otherwise a level could lock its own key behind its gate.
  doors.sort((a, b) => a.at - b.at);
  const keys = [];
  doors.forEach((door, i) => {
    const blocked = new Set(doors.slice(i).map((d) => d.edge));
    const reach = bfs(cols, rows, walls, start, blocked);
    const pool = [...deadEnds, ...offPath, ...anywhere].filter((c) => reach.has(key(c.x, c.y)));
    keys.push(...take(pool, 1));
  });
  const gems = take([...deadEnds, ...offPath, ...anywhere], level.gems);
  const spikes = take([...offPath, ...anywhere], level.spikes);
  const bombPickups = take([...deadEnds, ...anywhere], level.bombs);

  // Cracked walls: standing walls whose removal creates a shortcut.
  const cracked = new Set();
  const wallList = shuffle(rng, [...walls].filter((e) => !doorEdges.has(e)));
  for (const e of wallList) {
    if (cracked.size >= level.cracked) break;
    cracked.add(e);
  }

  // Portal pair: one near the start side, one deep — a route changer.
  let portals = null;
  if (level.portals) {
    const near = take(anywhere.filter((c) => c.d >= 3 && c.d <= 9), 1);
    const far = take(anywhere.filter((c) => c.d > best * 0.55), 1);
    if (near.length && far.length) portals = [near[0], far[0]];
  }

  // Wraith spawns far from the start but not on the exit.
  const wraithHome = take(anywhere.filter((c) => c.d > best * 0.6), 1)[0] || { x: cols - 1, y: rows - 1 };

  return { cols, rows, walls, cracked, doorEdges, doors, start, exit, solution, keys, gems, spikes, bombPickups, portals, wraithHome, par: level.par };
}

export function degree(cols, rows, walls, c) {
  let n = 0;
  DIRS.forEach((d, i) => {
    const nx = c.x + d.dx, ny = c.y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return;
    if (!walls.has(edgeKey(c.x, c.y, i))) n++;
  });
  return n;
}

export function neighbors(cols, rows, walls, blocked, x, y) {
  const out = [];
  DIRS.forEach((d, i) => {
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return;
    const e = edgeKey(x, y, i);
    if (walls.has(e) || (blocked && blocked.has(e))) return;
    out.push({ x: nx, y: ny, dir: i });
  });
  return out;
}

export function bfs(cols, rows, walls, from, blocked = null) {
  const dist = new Map([[key(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift();
    for (const n of neighbors(cols, rows, walls, blocked, c.x, c.y)) {
      if (!dist.has(key(n.x, n.y))) {
        dist.set(key(n.x, n.y), dist.get(key(c.x, c.y)) + 1);
        queue.push(n);
      }
    }
  }
  return dist;
}

export function pathTo(cols, rows, walls, from, to, blocked = null) {
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift();
    if (c.x === to.x && c.y === to.y) break;
    for (const n of neighbors(cols, rows, walls, blocked, c.x, c.y)) {
      if (!prev.has(key(n.x, n.y))) {
        prev.set(key(n.x, n.y), c);
        queue.push(n);
      }
    }
  }
  if (!prev.has(key(to.x, to.y))) return [];
  const path = [];
  let cur = to;
  while (cur) { path.unshift({ x: cur.x, y: cur.y }); cur = prev.get(key(cur.x, cur.y)); }
  return path;
}
