// Game state + rules. One job: what is true right now and what a move costs.
import { LEVELS, DIRS } from './config.js';
import { generate, key, edgeKey, pathTo } from './maze.js';
import { sfx } from './audio.js';

export class Game {
  constructor(seed = 20261212) {
    this.seed = seed;
    this.levelIndex = 0;
    this.totalScore = 0;
    this.mode = 'title'; // title | play | complete | lost | won
    this.loadLevel(0, seed);
  }

  loadLevel(index, seed = this.seed + index * 7919) {
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.maze = generate(this.level, seed);
    const m = this.maze;
    this.player = { x: m.start.x, y: m.start.y, px: m.start.x, py: m.start.y, dir: 1, moving: null };
    this.wraith = { x: m.wraithHome.x, y: m.wraithHome.y, px: m.wraithHome.x, py: m.wraithHome.y, timer: 1.2, stun: 0 };
    this.keysHeld = 0;
    this.keysTaken = new Set();
    this.doorsOpen = new Set();
    this.gemsTaken = new Set();
    this.bombsTaken = new Set();
    this.bombs = 1;
    this.hearts = 3;
    this.steps = 0;
    this.time = 0;
    this.penalty = 0;
    this.score = 0;
    this.stamina = 1;
    this.explored = new Set();
    this.trail = [key(m.start.x, m.start.y)];
    this.trailSet = new Set(this.trail);
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.portalCooldown = 0;
    this.hurtFlash = 0;
    this.message = `Find ${m.keys.length} key${m.keys.length > 1 ? 's' : ''}, open the gate, ring the bell.`;
    this.messageUntil = 6;
    this.pathQueue = [];
    this.reveal(this.player.x, this.player.y);
  }

  get doorsLeft() { return this.maze.doors.length - this.doorsOpen.size; }
  get exploredPct() { return Math.round((this.explored.size / (this.maze.cols * this.maze.rows)) * 100); }
  get displayTime() { return this.time + this.penalty; }

  reveal(x, y) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < this.maze.cols && ny < this.maze.rows && Math.abs(dx) + Math.abs(dy) <= 3)
        this.explored.add(key(nx, ny));
    }
  }

  blockedEdges() {
    const blocked = new Set();
    for (const d of this.maze.doors) if (!this.doorsOpen.has(d.edge)) blocked.add(d.edge);
    return blocked;
  }

  canStep(x, y, dir) {
    const nx = x + DIRS[dir].dx, ny = y + DIRS[dir].dy;
    if (nx < 0 || ny < 0 || nx >= this.maze.cols || ny >= this.maze.rows) return 'wall';
    const e = edgeKey(x, y, dir);
    if (this.maze.walls.has(e)) return this.maze.cracked.has(e) ? 'cracked' : 'wall';
    if (this.maze.doorEdges.has(e) && !this.doorsOpen.has(e)) return 'door';
    return 'open';
  }

  tryMove(dir, dashing = false) {
    if (this.mode !== 'play' || this.player.moving) return false;
    this.player.dir = dir;
    const what = this.canStep(this.player.x, this.player.y, dir);
    if (what === 'door') {
      const e = edgeKey(this.player.x, this.player.y, dir);
      if (this.keysHeld > 0) {
        this.keysHeld--;
        this.doorsOpen.add(e);
        this.score += 100;
        this.say(this.doorsLeft ? `Gate open — ${this.doorsLeft} still locked.` : 'Last gate open — the bell is yours to reach!');
        this.burst(this.player.x + DIRS[dir].dx / 2, this.player.y + DIRS[dir].dy / 2, '#ffd60a', 16);
        sfx.door();
      } else {
        this.say('Locked gate — a brass key opens it. Check the dead ends.');
        sfx.bump();
      }
      return false;
    }
    if (what !== 'open') {
      this.say(what === 'cracked' ? 'Cracked wall — press SPACE to bomb through it.' : this.bumpLine());
      this.shake = Math.max(this.shake, 0.12);
      sfx.bump();
      return false;
    }
    const speed = dashing && this.stamina > 0.15 ? 0.085 : 0.16;
    if (dashing && this.stamina > 0.15) { this.stamina -= 0.22; sfx.dash(); }
    this.player.moving = {
      fromX: this.player.x, fromY: this.player.y,
      toX: this.player.x + DIRS[dir].dx, toY: this.player.y + DIRS[dir].dy,
      t: 0, dur: speed,
    };
    return true;
  }

  bumpLine() {
    const lines = ['Solid stone. The compass still points true.', 'Dead end felt coming — backtrack the gold trail.', 'No way through here. Trust the map you have filled.'];
    return lines[this.steps % lines.length];
  }

  bomb() {
    if (this.mode !== 'play' || this.player.moving) return;
    const dir = this.player.dir;
    const e = edgeKey(this.player.x, this.player.y, dir);
    if (!this.maze.cracked.has(e) || !this.maze.walls.has(e)) {
      this.say('Face a cracked wall, then bomb it. Cracks glow amber.');
      return;
    }
    if (this.bombs <= 0) { this.say('No bombs left — pickups hide in dead ends.'); return; }
    this.bombs--;
    this.maze.walls.delete(e);
    this.maze.cracked.delete(e);
    this.score += 60;
    this.shake = 0.45;
    this.burst(this.player.x + DIRS[dir].dx / 2, this.player.y + DIRS[dir].dy / 2, '#ff9f1c', 34);
    this.burst(this.player.x + DIRS[dir].dx / 2, this.player.y + DIRS[dir].dy / 2, '#8d6e63', 22);
    this.floater(this.player.x + DIRS[dir].dx / 2, this.player.y + DIRS[dir].dy / 2 - 0.9, 'SHORTCUT +60', '#ffb703');
    this.say('Boom — a shortcut the maze did not plan for.');
    sfx.bomb();
  }

  clickPath(tx, ty) {
    if (this.mode !== 'play') return;
    if (!this.explored.has(key(tx, ty))) { this.say('That corridor is still unmapped — walk it first.'); return; }
    const path = pathTo(this.maze.cols, this.maze.rows, this.maze.walls, this.player, { x: tx, y: ty }, this.blockedEdges());
    if (path.length > 1) {
      this.pathQueue = path.slice(1);
      this.say(`Pathfinding ${path.length - 1} steps — any key takes back control.`);
    }
  }

  arrive() {
    const p = this.player, m = this.maze;
    this.steps++;
    this.trail.push(key(p.x, p.y));
    this.trailSet.add(key(p.x, p.y));
    this.reveal(p.x, p.y);
    sfx.step();

    m.keys.forEach((k, i) => {
      if (k.x === p.x && k.y === p.y && !this.keysTaken.has(i)) {
        this.keysTaken.add(i); this.keysHeld++; this.score += 100;
        this.floater(p.x, p.y, 'KEY +100', '#ffd60a');
        this.burst(p.x, p.y, '#ffd60a', 18);
        this.say('Brass key in hand — a locked gate will open now.');
        sfx.key();
      }
    });
    m.gems.forEach((g, i) => {
      if (g.x === p.x && g.y === p.y && !this.gemsTaken.has(i)) {
        this.gemsTaken.add(i); this.score += 150;
        this.floater(p.x, p.y, '+150', '#4cc9f0');
        this.burst(p.x, p.y, '#4cc9f0', 14);
        sfx.gem();
      }
    });
    m.bombPickups.forEach((b, i) => {
      if (b.x === p.x && b.y === p.y && !this.bombsTaken.has(i)) {
        this.bombsTaken.add(i); this.bombs++;
        this.floater(p.x, p.y, 'BOMB +1', '#ff9f1c');
        this.say('Bomb picked up — cracked walls fear you now.');
        sfx.key();
      }
    });
    if (m.spikes.some((s) => s.x === p.x && s.y === p.y)) {
      this.penalty += 5;
      this.hurtFlash = 0.5;
      this.floater(p.x, p.y, '+5s SPIKES', '#ff5964');
      this.say('Spikes! Wrong turns cost time here — +5 seconds.');
      sfx.hurt();
    }
    if (m.portals && this.portalCooldown <= 0) {
      const [a, b] = m.portals;
      const dest = (a.x === p.x && a.y === p.y) ? b : (b.x === p.x && b.y === p.y) ? a : null;
      if (dest) {
        this.burst(p.x, p.y, '#4cc9f0', 24);
        p.x = dest.x; p.y = dest.y; p.px = dest.x; p.py = dest.y;
        this.portalCooldown = 1.2;
        this.pathQueue = [];
        this.reveal(p.x, p.y);
        this.trail.push(key(p.x, p.y)); this.trailSet.add(key(p.x, p.y));
        this.burst(p.x, p.y, '#f72585', 24);
        this.say('Portal! The route just changed under your feet.');
        sfx.portal();
      }
    }
    if (p.x === m.exit.x && p.y === m.exit.y) {
      if (this.doorsLeft > 0) {
        this.say('The bell gate is sealed — open every locked gate first.');
      } else {
        this.finishLevel();
      }
    }
  }

  finishLevel() {
    const parBonus = Math.max(0, Math.round((this.level.par - this.displayTime) * 8));
    const heartBonus = this.hearts * 200;
    this.score += 500 + parBonus + heartBonus;
    this.parBonus = parBonus;
    this.heartBonus = heartBonus;
    this.totalScore += this.score;
    this.mode = this.levelIndex >= LEVELS.length - 1 ? 'won' : 'complete';
    this.burst(this.maze.exit.x, this.maze.exit.y, '#ffd60a', 60);
    this.burst(this.maze.exit.x, this.maze.exit.y, '#06d6a0', 40);
    sfx.bell();
  }

  nextLevel() {
    if (this.mode === 'won') { this.totalScore = 0; this.loadLevel(0); }
    else this.loadLevel(Math.min(this.levelIndex + 1, LEVELS.length - 1));
    this.mode = 'play';
  }

  restart() {
    const keep = this.totalScore - (this.mode === 'complete' || this.mode === 'won' ? this.score : 0);
    this.totalScore = Math.max(0, keep);
    this.loadLevel(this.levelIndex);
    this.mode = 'play';
  }

  say(text) { this.message = text; this.messageUntil = this.time + 4.5; }
  floater(x, y, text, color) { this.floaters.push({ x, y, text, color, t: 0 }); }
  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 5) * 0.37;
      const sp = 1.2 + (i % 7) * 0.35;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, t: 0, life: 0.7 + (i % 4) * 0.15, color, r: 0.05 + (i % 3) * 0.025 });
    }
  }

  update(dt, heldDir, dashing) {
    if (this.mode !== 'play') { this.updateFx(dt); return; }
    this.time += dt;
    this.stamina = Math.min(1, this.stamina + dt * 0.35);
    this.portalCooldown = Math.max(0, this.portalCooldown - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);

    const p = this.player;
    if (!p.moving) {
      if (heldDir !== null && heldDir !== undefined) { this.pathQueue = []; this.tryMove(heldDir, dashing); }
      else if (this.pathQueue.length) {
        const next = this.pathQueue[0];
        const dir = DIRS.findIndex((d) => p.x + d.dx === next.x && p.y + d.dy === next.y);
        if (dir >= 0 && this.tryMove(dir, dashing)) this.pathQueue.shift();
        else this.pathQueue = [];
      }
    }
    if (p.moving) {
      p.moving.t += dt / p.moving.dur;
      const t = Math.min(1, p.moving.t);
      const ease = t * t * (3 - 2 * t);
      p.px = p.moving.fromX + (p.moving.toX - p.moving.fromX) * ease;
      p.py = p.moving.fromY + (p.moving.toY - p.moving.fromY) * ease;
      if (t >= 1) {
        p.x = p.moving.toX; p.y = p.moving.toY; p.px = p.x; p.py = p.y;
        p.moving = null;
        this.arrive();
      }
    }
    this.updateWraith(dt);
    this.updateFx(dt);
  }

  updateWraith(dt) {
    const w = this.wraith;
    w.px += (w.x - w.px) * Math.min(1, dt * 7);
    w.py += (w.y - w.py) * Math.min(1, dt * 7);
    if (w.stun > 0) { w.stun -= dt; return; }
    w.timer -= dt;
    if (w.timer > 0) return;
    w.timer = this.level.wraithEvery;
    const path = pathTo(this.maze.cols, this.maze.rows, this.maze.walls, w, this.player, this.blockedEdges());
    if (path.length > 1) { w.x = path[1].x; w.y = path[1].y; }
    if (w.x === this.player.x && w.y === this.player.y) {
      this.hearts--;
      this.penalty += 10;
      this.hurtFlash = 0.8;
      this.shake = 0.5;
      this.floater(this.player.x, this.player.y, 'WRAITH! +10s', '#c77dff');
      sfx.hurt();
      if (this.hearts <= 0) {
        this.mode = 'lost';
        sfx.lose();
      } else {
        this.say(`The Tide Wraith caught you — ${this.hearts} heart${this.hearts > 1 ? 's' : ''} left, +10s.`);
        w.x = this.maze.wraithHome.x; w.y = this.maze.wraithHome.y;
        w.px = w.x; w.py = w.y; w.stun = 2.5;
      }
    }
  }

  updateFx(dt) {
    this.shake = Math.max(0, this.shake - dt * 1.6);
    for (const pt of this.particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 3.2 * dt; }
    this.particles = this.particles.filter((pt) => pt.t < pt.life);
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < 1.4);
  }
}
