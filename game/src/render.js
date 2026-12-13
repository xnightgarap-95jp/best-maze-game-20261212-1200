// Rendering: chunky extruded walls, a gold trail of where you have been,
// a minimap that fills as you explore, and HUD that shows every system.
import { DIRS, fmtTime } from './config.js';
import { key, edgeKey } from './maze.js';

export const W = 1280, H = 800;
const MAZE = { x: 24, y: 112, w: 884, h: 664 };
const SIDE = { x: 928, w: 328 };

export function mazeGeometry(game) {
  const cell = Math.min(MAZE.w / game.maze.cols, MAZE.h / game.maze.rows);
  const w = cell * game.maze.cols, h = cell * game.maze.rows;
  return { cell, x: MAZE.x + (MAZE.w - w) / 2, y: MAZE.y + (MAZE.h - h) / 2, w, h };
}
export function cellAt(game, px, py) {
  const g = mazeGeometry(game);
  const x = Math.floor((px - g.x) / g.cell), y = Math.floor((py - g.y) / g.cell);
  if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) return null;
  return { x, y };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 700, font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

export function draw(ctx, game, t) {
  const th = game.level.theme;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, th.bg0); grad.addColorStop(1, th.bg1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // faint bell arcs behind everything: identity, not noise
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 26;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(1180, -60, 180 + i * 110, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawHeader(ctx, game, th);
  const shakeX = game.shake > 0 ? Math.sin(t * 70) * game.shake * 7 : 0;
  const shakeY = game.shake > 0 ? Math.cos(t * 61) * game.shake * 5 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawMaze(ctx, game, th, t);
  ctx.restore();
  drawSide(ctx, game, th, t);
  if (game.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,40,60,${game.hurtFlash * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (game.mode === 'title') drawTitle(ctx, game, th, t);
  if (game.mode === 'complete' || game.mode === 'won') drawComplete(ctx, game, th);
  if (game.mode === 'lost') drawLost(ctx, game, th);
}

function chip(ctx, x, label, value, th, accent) {
  rr(ctx, x, 18, 128, 62, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + 14, 36, 12, th.muted, 'left', 800);
  text(ctx, value, x + 14, 61, 27, accent || th.panelInk, 'left', 900);
}

function drawHeader(ctx, game, th) {
  text(ctx, 'TIDEBELL', 26, 42, 44, th.panelInk, 'left', 900, 'Georgia, serif');
  text(ctx, `Level ${game.levelIndex + 1} of 6 · ${game.level.name} · par ${fmtTime(game.level.par)}`, 28, 78, 17, th.muted, 'left', 600);
  chip(ctx, 372, 'TIME', fmtTime(game.displayTime), th);
  chip(ctx, 512, 'STEPS', String(game.steps), th);
  chip(ctx, 652, 'SCORE', String(game.score + (game.mode === 'play' ? game.totalScore : 0)), th, '#ffd60a');
  // hearts + keys + bombs as one inventory chip
  rr(ctx, 792, 18, 116, 62, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
  for (let i = 0; i < 3; i++) drawHeart(ctx, 816 + i * 30, 40, 11, i < game.hearts ? '#ff5964' : 'rgba(255,255,255,0.18)');
  drawKeyIcon(ctx, 812, 66, 9, game.keysHeld > 0 ? '#ffd60a' : 'rgba(255,255,255,0.3)');
  text(ctx, `×${game.keysHeld}`, 826, 67, 16, th.panelInk, 'left', 800);
  drawBombIcon(ctx, 862, 66, 9);
  text(ctx, `×${game.bombs}`, 876, 67, 16, th.panelInk, 'left', 800);
  // dash stamina
  text(ctx, 'DASH', 928, 32, 12, th.muted, 'left', 800);
  rr(ctx, 928, 44, 328, 14, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
  rr(ctx, 928, 44, 328 * game.stamina, 14, 7);
  ctx.fillStyle = '#06d6a0'; ctx.fill();
  text(ctx, 'SHIFT dash · SPACE bomb · click = pathfind', 928, 78, 14.5, th.muted, 'left', 600);
}

function drawMaze(ctx, game, th, t) {
  const m = game.maze;
  const g = mazeGeometry(game);
  const { cell } = g;
  // board shadow + frame
  rr(ctx, g.x - 10, g.y - 6, g.w + 20, g.h + 24, 18);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  rr(ctx, g.x - 10, g.y - 12, g.w + 20, g.h + 24, 18);
  ctx.fillStyle = th.wallSide; ctx.fill();

  // floor tiles; unexplored dimmed so the filled map means something
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const explored = game.explored.has(key(x, y));
    ctx.fillStyle = (x + y) % 2 ? th.floorA : th.floorB;
    ctx.globalAlpha = explored ? 1 : 0.78;
    ctx.fillRect(g.x + x * cell, g.y + y * cell, cell + 0.5, cell + 0.5);
    ctx.globalAlpha = 1;
    if (!explored) {
      ctx.fillStyle = 'rgba(10,18,32,0.16)';
      ctx.fillRect(g.x + x * cell, g.y + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // gold trail: the route you actually took
  ctx.fillStyle = 'rgba(255,170,0,0.85)';
  for (const k of game.trailSet) {
    const [x, y] = k.split(',').map(Number);
    ctx.beginPath();
    ctx.arc(g.x + (x + 0.5) * cell, g.y + (y + 0.5) * cell, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  drawItems(ctx, game, th, g, t);
  drawWalls(ctx, game, th, g, t);
  if (m.portals) {
    const colors = ['#00c2ff', '#f72585'];
    m.portals.forEach((p, i) => {
      const lx = g.x + (p.x + 0.5) * cell;
      const ly = g.y + (p.y + 0.5) * cell + (p.y >= m.rows - 2 ? -cell * 0.58 : cell * 0.55);
      rr(ctx, lx - 26, ly - 9, 52, 18, 9);
      ctx.fillStyle = 'rgba(8,16,28,0.82)'; ctx.fill();
      text(ctx, 'PORTAL', lx, ly + 1, 10, colors[i], 'center', 900);
    });
  }
  drawExit(ctx, game, th, g, t);
  drawWraith(ctx, game, g, t);
  drawPlayer(ctx, game, g, t);
  // particles + floaters
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(g.x + (p.x + 0.5) * cell, g.y + (p.y + 0.5) * cell, p.r * cell, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,16,28,0.85)';
    const fx = g.x + (f.x + 0.5) * cell, fy = g.y + (f.y + 0.1) * cell - f.t * 34;
    ctx.strokeText(f.text, fx, fy);
    text(ctx, f.text, fx, fy, 19, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  // toast message
  if (game.mode === 'play' && game.time < game.messageUntil) {
    ctx.font = '700 19px system-ui, sans-serif';
    const w = ctx.measureText(game.message).width + 44;
    rr(ctx, g.x + g.w / 2 - w / 2, g.y + g.h - 52, w, 40, 20);
    ctx.fillStyle = 'rgba(8,16,28,0.88)'; ctx.fill();
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, game.message, g.x + g.w / 2, g.y + g.h - 31, 19, '#fff7dd', 'center', 700);
  }
}

function wallSegment(ctx, x1, y1, x2, y2, thick, th, cracked, t) {
  ctx.lineCap = 'round';
  // side/shadow pass offset down = extruded block look
  ctx.strokeStyle = th.wallSide;
  ctx.lineWidth = thick;
  ctx.beginPath(); ctx.moveTo(x1, y1 + thick * 0.34); ctx.lineTo(x2, y2 + thick * 0.34); ctx.stroke();
  ctx.strokeStyle = cracked ? '#b07a3f' : th.wall;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = cracked ? '#e0a458' : th.wallTop;
  ctx.lineWidth = thick * 0.42;
  ctx.beginPath(); ctx.moveTo(x1, y1 - thick * 0.16); ctx.lineTo(x2, y2 - thick * 0.16); ctx.stroke();
  if (cracked) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const pulse = 0.65 + Math.sin(t * 4) * 0.35;
    ctx.strokeStyle = `rgba(255,170,0,${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mx - 7, my - 8); ctx.lineTo(mx - 1, my - 1); ctx.lineTo(mx - 6, my + 5); ctx.lineTo(mx + 2, my + 9);
    ctx.moveTo(mx + 8, my - 7); ctx.lineTo(mx + 2, my); ctx.lineTo(mx + 7, my + 7);
    ctx.stroke();
  }
}

function drawWalls(ctx, game, th, g, t) {
  const m = game.maze, { cell } = g;
  const thick = Math.max(9, cell * 0.3);
  // border
  ctx.strokeStyle = th.wallSide; ctx.lineWidth = thick + 4; ctx.lineCap = 'round';
  ctx.strokeRect(g.x, g.y + 3, g.w, g.h);
  ctx.strokeStyle = th.wall;
  ctx.strokeRect(g.x, g.y, g.w, g.h);
  ctx.strokeStyle = th.wallTop; ctx.lineWidth = thick * 0.42;
  ctx.strokeRect(g.x, g.y - thick * 0.16, g.w, g.h);
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    // right wall
    if (x + 1 < m.cols && m.walls.has(edgeKey(x, y, 1)))
      wallSegment(ctx, g.x + (x + 1) * cell, g.y + y * cell, g.x + (x + 1) * cell, g.y + (y + 1) * cell, thick, th, m.cracked.has(edgeKey(x, y, 1)), t);
    if (y + 1 < m.rows && m.walls.has(edgeKey(x, y, 2)))
      wallSegment(ctx, g.x + x * cell, g.y + (y + 1) * cell, g.x + (x + 1) * cell, g.y + (y + 1) * cell, thick, th, m.cracked.has(edgeKey(x, y, 2)), t);
  }
  // locked gates: barred doors on solution-path edges
  for (const d of m.doors) {
    if (game.doorsOpen.has(d.edge)) continue;
    const cx = g.x + (d.x + 0.5 + DIRS[d.dir].dx / 2) * cell;
    const cy = g.y + (d.y + 0.5 + DIRS[d.dir].dy / 2) * cell;
    const vert = DIRS[d.dir].dx !== 0;
    ctx.save();
    ctx.translate(cx, cy);
    if (!vert) ctx.rotate(Math.PI / 2);
    rr(ctx, -cell * 0.16, -cell * 0.52, cell * 0.32, cell * 1.04, 5);
    ctx.fillStyle = '#5b3a1a'; ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * cell * 0.1 - 2.5, -cell * 0.52, 5, cell * 1.04);
    ctx.beginPath(); ctx.arc(0, 0, cell * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd60a'; ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -cell * 0.04, cell * 0.055, 0, Math.PI * 2);
    ctx.fillStyle = '#5b3a1a'; ctx.fill();
    ctx.fillRect(-2, -cell * 0.04, 4, cell * 0.12);
    ctx.restore();
  }
}

function drawItems(ctx, game, th, g, t) {
  const m = game.maze, { cell } = g;
  const cx = (x) => g.x + (x + 0.5) * cell, cy = (y) => g.y + (y + 0.5) * cell;
  // start marker
  ctx.beginPath(); ctx.arc(cx(m.start.x), cy(m.start.y), cell * 0.3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20,90,60,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, 'START', cx(m.start.x), cy(m.start.y) + cell * 0.42, 10, th.ink, 'center', 900);
  // spikes
  for (const s of m.spikes) {
    ctx.fillStyle = '#39424e';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx(s.x) + i * cell * 0.24 - cell * 0.1, cy(s.y) + cell * 0.26);
      ctx.lineTo(cx(s.x) + i * cell * 0.24, cy(s.y) - cell * 0.28);
      ctx.lineTo(cx(s.x) + i * cell * 0.24 + cell * 0.1, cy(s.y) + cell * 0.26);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ff5964';
    ctx.beginPath(); ctx.arc(cx(s.x), cy(s.y) - cell * 0.28, 3, 0, Math.PI * 2); ctx.fill();
  }
  // gems: spinning stars worth a detour
  m.gems.forEach((gem, i) => {
    if (game.gemsTaken.has(i)) return;
    const bob = Math.sin(t * 3 + i * 1.7) * cell * 0.05;
    drawStar(ctx, cx(gem.x), cy(gem.y) + bob, cell * 0.3, '#00b4d8', '#caf0f8');
  });
  m.keys.forEach((k, i) => {
    if (game.keysTaken.has(i)) return;
    const bob = Math.sin(t * 3.4 + i * 2.1) * cell * 0.06;
    ctx.save();
    ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 16;
    drawKeyIcon(ctx, cx(k.x), cy(k.y) + bob, cell * 0.3, '#f5b301');
    ctx.restore();
  });
  m.bombPickups.forEach((b, i) => {
    if (game.bombsTaken.has(i)) return;
    drawBombIcon(ctx, cx(b.x), cy(b.y) + Math.sin(t * 2.6 + i) * 2, cell * 0.26);
  });
  if (m.portals) {
    const colors = ['#00c2ff', '#f72585'];
    m.portals.forEach((p, i) => {
      ctx.save();
      ctx.shadowColor = colors[i]; ctx.shadowBlur = 20;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.arc(cx(p.x), cy(p.y), cell * (0.42 - r * 0.11), t * (1.6 + r * 0.7) * (i ? -1 : 1), t * (1.6 + r * 0.7) * (i ? -1 : 1) + Math.PI * 1.45);
        ctx.strokeStyle = colors[i]; ctx.lineWidth = 4.5 - r; ctx.lineCap = 'round'; ctx.stroke();
      }
      ctx.restore();
    });
  }
}

function drawExit(ctx, game, th, g, t) {
  const m = game.maze, { cell } = g;
  const x = g.x + (m.exit.x + 0.5) * cell, y = g.y + (m.exit.y + 0.5) * cell;
  const open = game.doorsLeft === 0;
  const pulse = 0.75 + Math.sin(t * 3.2) * 0.25;
  // beacon beam so the way out is findable from anywhere
  const beam = ctx.createLinearGradient(0, y - cell * 3.2, 0, y);
  beam.addColorStop(0, 'rgba(6,214,160,0)');
  beam.addColorStop(1, `rgba(6,214,160,${0.34 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - cell * 0.16, y); ctx.lineTo(x - cell * 0.5, y - cell * 3.2);
  ctx.lineTo(x + cell * 0.5, y - cell * 3.2); ctx.lineTo(x + cell * 0.16, y);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.shadowColor = open ? '#06d6a0' : '#ffd60a';
  ctx.shadowBlur = 30 * pulse;
  // arch door
  rr(ctx, x - cell * 0.36, y - cell * 0.46, cell * 0.72, cell * 0.92, cell * 0.36);
  ctx.fillStyle = open ? '#06d6a0' : '#8a6d1a'; ctx.fill();
  rr(ctx, x - cell * 0.27, y - cell * 0.38, cell * 0.54, cell * 0.84, cell * 0.27);
  ctx.fillStyle = open ? '#d8fff2' : '#5c4a12'; ctx.fill();
  ctx.restore();
  // the bell itself
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.arc(x, y - cell * 0.1, cell * 0.17, Math.PI, 0);
  ctx.lineTo(x + cell * 0.22, y + cell * 0.14);
  ctx.lineTo(x - cell * 0.22, y + cell * 0.14);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y + cell * 0.2, cell * 0.06, 0, Math.PI * 2); ctx.fill();
  // label pill, clamped inside the board
  const pillX = Math.max(g.x + 38, Math.min(g.x + g.w - 38, x));
  const pillY = m.exit.y === 0 ? y + cell * 0.78 : y - cell * 0.46 - 18;
  rr(ctx, pillX - 34, pillY - 12, 68, 24, 12);
  ctx.fillStyle = open ? '#06d6a0' : '#3a2c07'; ctx.fill();
  text(ctx, open ? 'EXIT' : 'EXIT 🔒', pillX, pillY + 1, 15, open ? '#04382a' : '#ffd60a', 'center', 900);
}

function drawPlayer(ctx, game, g, t) {
  const { cell } = g;
  const x = g.x + (game.player.px + 0.5) * cell;
  const y = g.y + (game.player.py + 0.5) * cell;
  const bob = game.player.moving ? Math.abs(Math.sin(t * 18)) * cell * 0.06 : Math.sin(t * 2.4) * cell * 0.02;
  const flip = game.player.dir === 3 ? -1 : 1;
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(flip * 1.28, 1.28);
  // shadow
  ctx.beginPath(); ctx.ellipse(0, cell * 0.42 + bob, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill();
  // tail
  ctx.beginPath();
  ctx.moveTo(-cell * 0.24, cell * 0.3);
  ctx.quadraticCurveTo(-cell * 0.55, cell * 0.18, -cell * 0.42, -cell * 0.12);
  ctx.quadraticCurveTo(-cell * 0.2, cell * 0.05, -cell * 0.14, cell * 0.28);
  ctx.closePath(); ctx.fillStyle = '#e76f51'; ctx.fill();
  ctx.beginPath(); ctx.arc(-cell * 0.43, -cell * 0.1, cell * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3e2'; ctx.fill();
  // body cloak
  ctx.beginPath();
  ctx.moveTo(-cell * 0.26, cell * 0.44);
  ctx.quadraticCurveTo(-cell * 0.3, -cell * 0.05, 0, -cell * 0.12);
  ctx.quadraticCurveTo(cell * 0.3, -cell * 0.05, cell * 0.26, cell * 0.44);
  ctx.closePath(); ctx.fillStyle = '#0e9594'; ctx.fill();
  // scarf
  rr(ctx, -cell * 0.24, -cell * 0.16, cell * 0.48, cell * 0.15, cell * 0.07);
  ctx.fillStyle = '#ffd60a'; ctx.fill();
  // head + fox ears
  ctx.fillStyle = '#f4a261';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * cell * 0.1, -cell * 0.42);
    ctx.lineTo(s * cell * 0.3, -cell * 0.72);
    ctx.lineTo(s * cell * 0.34, -cell * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * cell * 0.17, -cell * 0.42);
    ctx.lineTo(s * cell * 0.28, -cell * 0.6);
    ctx.lineTo(s * cell * 0.3, -cell * 0.36);
    ctx.closePath(); ctx.fillStyle = '#7a3b12'; ctx.fill();
    ctx.fillStyle = '#f4a261';
  }
  ctx.beginPath(); ctx.arc(0, -cell * 0.3, cell * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#f4a261'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cell * 0.05, -cell * 0.16, cell * 0.19, cell * 0.14, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3e2'; ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(cell * 0.12, -cell * 0.36, cell * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-cell * 0.13, -cell * 0.36, cell * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cell * 0.14, -cell * 0.2, cell * 0.05, 0, Math.PI * 2); ctx.fill();
  // lantern in paw
  ctx.save();
  ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 18;
  rr(ctx, cell * 0.26, cell * 0.08, cell * 0.2, cell * 0.26, 4);
  ctx.fillStyle = '#ffe66d'; ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#5b3a1a'; ctx.lineWidth = 2.5;
  rr(ctx, cell * 0.26, cell * 0.08, cell * 0.2, cell * 0.26, 4); ctx.stroke();
  ctx.restore();
  // facing tick for bombing
  const d = DIRS[game.player.dir];
  ctx.fillStyle = 'rgba(255,214,10,0.9)';
  ctx.beginPath();
  ctx.arc(x + d.dx * cell * 0.52, y + d.dy * cell * 0.52, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawWraith(ctx, game, g, t) {
  const { cell } = g;
  const x = g.x + (game.wraith.px + 0.5) * cell;
  const y = g.y + (game.wraith.py + 0.5) * cell + Math.sin(t * 3.1) * cell * 0.05;
  ctx.save();
  ctx.shadowColor = '#9d4edd'; ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(x, y - cell * 0.08, cell * 0.34, Math.PI, 0);
  const waves = 5;
  for (let i = 0; i <= waves; i++) {
    const wx = x + cell * 0.34 - (i / waves) * cell * 0.68;
    const wy = y + cell * 0.34 + Math.sin(t * 6 + i * 1.9) * cell * 0.06;
    ctx.lineTo(wx, wy);
  }
  ctx.closePath();
  ctx.fillStyle = game.wraith.stun > 0 ? 'rgba(157,78,221,0.45)' : 'rgba(123,44,191,0.92)';
  ctx.fill();
  ctx.restore();
  // eyes track the player
  const dx = Math.sign(game.player.x - game.wraith.x) * cell * 0.05;
  const dy = Math.sign(game.player.y - game.wraith.y) * cell * 0.04;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(x + s * cell * 0.14, y - cell * 0.12, cell * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * cell * 0.14 + dx, y - cell * 0.12 + dy, cell * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = '#ff006e'; ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(x, y + cell * 0.1, cell * 0.07, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2a0a45'; ctx.fill();
  rr(ctx, x - 30, y - cell * 0.72, 60, 18, 9);
  ctx.fillStyle = 'rgba(42,10,69,0.9)'; ctx.fill();
  text(ctx, 'WRAITH', x, y - cell * 0.72 + 10, 10.5, '#e0aaff', 'center', 900);
}

function drawSide(ctx, game, th, t) {
  const m = game.maze;
  // minimap card
  rr(ctx, SIDE.x, 112, SIDE.w, 300, 16);
  ctx.fillStyle = th.panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'MAP — fills as you walk', SIDE.x + 16, 136, 15, th.panelInk, 'left', 900);
  text(ctx, `${game.exploredPct}%`, SIDE.x + SIDE.w - 16, 136, 20, '#06d6a0', 'right', 900);
  const mw = SIDE.w - 32, mh = 228;
  const cell = Math.min(mw / m.cols, mh / m.rows);
  const ox = SIDE.x + (SIDE.w - cell * m.cols) / 2, oy = 156 + (mh - cell * m.rows) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(ox - 4, oy - 4, cell * m.cols + 8, cell * m.rows + 8);
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    if (!game.explored.has(key(x, y))) continue;
    ctx.fillStyle = game.trailSet.has(key(x, y)) ? '#ffb703' : 'rgba(255,255,255,0.75)';
    ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
  }
  // minimap walls only where explored
  ctx.strokeStyle = th.wallTop; ctx.lineWidth = Math.max(1.6, cell * 0.16); ctx.lineCap = 'round';
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    if (!game.explored.has(key(x, y))) continue;
    if (x + 1 < m.cols && m.walls.has(edgeKey(x, y, 1))) {
      ctx.beginPath(); ctx.moveTo(ox + (x + 1) * cell, oy + y * cell); ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell); ctx.stroke();
    }
    if (y + 1 < m.rows && m.walls.has(edgeKey(x, y, 2))) {
      ctx.beginPath(); ctx.moveTo(ox + x * cell, oy + (y + 1) * cell); ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell); ctx.stroke();
    }
  }
  const dot = (cx, cy, r, color) => {
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  };
  if (game.explored.has(key(m.exit.x, m.exit.y))) dot(m.exit.x, m.exit.y, 6, '#06d6a0');
  m.keys.forEach((k, i) => { if (!game.keysTaken.has(i) && game.explored.has(key(k.x, k.y))) dot(k.x, k.y, 4.5, '#ffd60a'); });
  dot(game.wraith.x, game.wraith.y, 5, '#c77dff');
  dot(game.player.x, game.player.y, 6.5, '#ff7b00');
  text(ctx, '● you   ● wraith   ● exit   ● key', SIDE.x + 16, 398, 13.5, th.muted, 'left', 700);

  // compass + objective card
  rr(ctx, SIDE.x, 428, SIDE.w, 150, 16);
  ctx.fillStyle = th.panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  const ccx = SIDE.x + 62, ccy = 503;
  ctx.beginPath(); ctx.arc(ccx, ccy, 46, 0, Math.PI * 2);
  ctx.fillStyle = '#fff7dd'; ctx.fill();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'N', ccx, ccy - 34, 13, '#8a5a2b', 'center', 900);
  const ang = Math.atan2(m.exit.y - game.player.y, m.exit.x - game.player.x);
  ctx.save();
  ctx.translate(ccx, ccy); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(36, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath();
  ctx.fillStyle = '#06d6a0'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath();
  ctx.fillStyle = '#c0392b'; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(ccx, ccy, 6, 0, Math.PI * 2); ctx.fillStyle = '#263238'; ctx.fill();
  text(ctx, 'COMPASS → EXIT', SIDE.x + 124, 462, 15, th.panelInk, 'left', 900);
  const distCells = Math.abs(m.exit.x - game.player.x) + Math.abs(m.exit.y - game.player.y);
  text(ctx, `${distCells} cells as the crow flies`, SIDE.x + 124, 488, 15, th.muted, 'left', 600);
  text(ctx, game.doorsLeft ? `🔒 ${game.doorsLeft} gate${game.doorsLeft > 1 ? 's' : ''} still locked` : '✓ every gate open — go!', SIDE.x + 124, 518, 16, game.doorsLeft ? '#ffd60a' : '#06d6a0', 'left', 800);
  text(ctx, `★ ${game.gemsTaken.size}/${m.gems.length} stars collected`, SIDE.x + 124, 546, 14, th.muted, 'left', 600);

  // tools card
  rr(ctx, SIDE.x, 594, SIDE.w, 182, 16);
  ctx.fillStyle = th.panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, 'TOOLS THAT CHANGE THE ROUTE', SIDE.x + 16, 620, 14.5, th.panelInk, 'left', 900);
  const rows = [
    ['🗝', `Brass key ×${game.keysHeld}`, 'opens a barred gate on the true path'],
    ['💣', `Bomb ×${game.bombs} — SPACE`, 'blasts amber cracked walls into shortcuts'],
    ['🌀', m.portals ? 'Portal pair' : 'Portal pair (level 2+)', 'cyan ⇄ magenta: teleport across the maze'],
    ['⚡', 'Dash — SHIFT', 'outrun the wraith, stamina refills'],
  ];
  rows.forEach((r, i) => {
    const y = 646 + i * 36;
    text(ctx, r[0], SIDE.x + 24, y, 19, th.panelInk, 'center', 700);
    text(ctx, r[1], SIDE.x + 48, y - 7, 15.5, th.panelInk, 'left', 800);
    text(ctx, r[2], SIDE.x + 48, y + 11, 12.5, th.muted, 'left', 600);
  });
}

function drawStar(ctx, x, y, r, fill, inner) {
  ctx.save();
  ctx.shadowColor = fill; ctx.shadowBlur = 12;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.48 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = inner; ctx.fill();
}
function drawHeart(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 10, s / 10);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-11, -2, -7, -10, 0, -4);
  ctx.bezierCurveTo(7, -10, 11, -2, 0, 7);
  ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}
function drawKeyIcon(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(2.5, s * 0.22); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.45, 0, s * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.05, 0); ctx.lineTo(s * 0.85, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.55, 0); ctx.lineTo(s * 0.55, s * 0.42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.85, 0); ctx.lineTo(s * 0.85, s * 0.5); ctx.stroke();
  ctx.restore();
}
function drawBombIcon(ctx, x, y, s) {
  ctx.beginPath(); ctx.arc(x, y + s * 0.12, s * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = '#263238'; ctx.fill();
  ctx.beginPath(); ctx.arc(x - s * 0.28, y - s * 0.18, s * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - s * 0.6); ctx.quadraticCurveTo(x + s * 0.3, y - s * 1.05, x + s * 0.62, y - s * 0.9); ctx.stroke();
  drawStar(ctx, x + s * 0.68, y - s * 0.92, s * 0.34, '#ffb703', '#fff3b0');
}

function overlay(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,12,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  rr(ctx, x, y, w, h, 24);
  ctx.fillStyle = 'rgba(10,24,38,0.96)'; ctx.fill();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, game, th, t) {
  const { x, y } = overlay(ctx, 720, 470);
  text(ctx, 'TIDEBELL', W / 2, y + 78, 74, '#ffd60a', 'center', 900, 'Georgia, serif');
  text(ctx, 'Six flooded bell-mazes. One fox keeper. One wraith that hunts by the shortest path.', W / 2, y + 132, 19, '#e6fff6', 'center', 600);
  const lines = [
    '🗝  Keys hide in dead ends — gates bar the true path until you detour.',
    '💣  Bombs blast amber cracked walls into shortcuts the maze never planned.',
    '🌀  Portals teleport you across the board. Spikes and the wraith cost time.',
    '🗺  Your map fills as you walk; the compass always points at the bell.',
  ];
  lines.forEach((l, i) => text(ctx, l, x + 56, y + 190 + i * 40, 19, '#fdf6dd', 'left', 600));
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  rr(ctx, W / 2 - 190, y + 372, 380, 58, 29);
  ctx.fillStyle = `rgba(6,214,160,${pulse})`; ctx.fill();
  text(ctx, 'PRESS ENTER — RING THE WAY OUT', W / 2, y + 402, 20, '#04382a', 'center', 900);
}

function drawComplete(ctx, game, th) {
  const won = game.mode === 'won';
  const { x, y } = overlay(ctx, 640, 520);
  text(ctx, won ? '🔔 THE BELLHEART RINGS!' : '🔔 LEVEL COMPLETE', W / 2, y + 66, 44, '#06d6a0', 'center', 900, 'Georgia, serif');
  text(ctx, `${game.level.name} · par ${fmtTime(game.level.par)}`, W / 2, y + 108, 19, th.muted, 'center', 600);
  const rows = [
    ['Time (with penalties)', fmtTime(game.displayTime)],
    ['Steps', String(game.steps)],
    ['Stars', `${game.gemsTaken.size} / ${game.maze.gems.length}`],
    ['Map filled', `${game.exploredPct}%`],
    ['Hearts left', '♥'.repeat(game.hearts) || '—'],
    ['Par bonus', `+${game.parBonus ?? 0}`],
    ['Heart bonus', `+${game.heartBonus ?? 0}`],
  ];
  rows.forEach((r, i) => {
    text(ctx, r[0], x + 90, y + 158 + i * 36, 20, '#b7d8b0', 'left', 600);
    text(ctx, r[1], x + 550, y + 158 + i * 36, 21, '#fff7dd', 'right', 900);
  });
  text(ctx, `Score  ${game.totalScore}`, W / 2, y + 430, 38, '#ffd60a', 'center', 900);
  text(ctx, won ? 'Press ENTER to play again from Dawn Garden' : `Press ENTER for level ${game.levelIndex + 2} — ${'harder, for a reason'}`, W / 2, y + 478, 19, '#06d6a0', 'center', 800);
}

function drawLost(ctx, game, th) {
  const { y } = overlay(ctx, 620, 400);
  text(ctx, 'THE WRAITH PREVAILS', W / 2, y + 80, 42, '#c77dff', 'center', 900, 'Georgia, serif');
  text(ctx, `Caught three times in ${game.level.name}.`, W / 2, y + 134, 20, '#e6fff6', 'center', 600);
  text(ctx, `Time ${fmtTime(game.displayTime)} · Steps ${game.steps} · Map ${game.exploredPct}% · Score ${game.totalScore + game.score}`, W / 2, y + 182, 20, '#ffd60a', 'center', 800);
  text(ctx, 'Dash past it, bomb a shortcut, or take a portal — it only knows the shortest path.', W / 2, y + 232, 18, th.muted, 'center', 600);
  rr(ctx, W / 2 - 170, y + 286, 340, 56, 28);
  ctx.fillStyle = '#06d6a0'; ctx.fill();
  text(ctx, 'PRESS R — TRY AGAIN', W / 2, y + 315, 20, '#04382a', 'center', 900);
}
