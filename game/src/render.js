'use strict';
/* Rendering: stone corridors lit by the lantern. Explored cells stay
   dimly readable, lit cells are warm, the dark is only a silhouette —
   so the maze, the glowing exit and the filling map all read at a
   glance, even shrunk to a thumbnail. */
window.LD = window.LD || {};

LD.VIEW = { w: 1280, h: 800, maze: { x: 24, y: 88, w: 856, h: 644 }, panelX: 904, panelW: 352 };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
LD.roundRect = rr;

function hash2(x, y) {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

LD.mazeGeometry = function (run) {
  const box = LD.VIEW.maze;
  const cell = Math.min(box.w / run.level.cols, box.h / run.level.rows);
  return {
    cell,
    ox: box.x + (box.w - cell * run.level.cols) / 2,
    oy: box.y + (box.h - cell * run.level.rows) / 2,
  };
};

LD.draw = function (ctx, run, now) {
  const V = LD.VIEW;
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, V.w, V.h);
  const bg = ctx.createRadialGradient(450, 400, 80, 450, 400, 760);
  bg.addColorStop(0, '#101830'); bg.addColorStop(1, '#070a12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, V.w, V.h);

  LD.drawHeader(ctx, run);
  LD.drawMaze(ctx, run, now);
  LD.drawPanel(ctx, run, now);
  if (run.phase === 'title') LD.drawTitle(ctx, run);
  if (run.phase === 'complete') LD.drawComplete(ctx, run);
  if (run.penaltyFlash > 0) {
    ctx.fillStyle = 'rgba(255,60,90,' + (run.penaltyFlash * 0.22) + ')';
    ctx.fillRect(0, 0, V.w, V.h);
  }
};

LD.drawHeader = function (ctx, run) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 30px Georgia, serif';
  ctx.fillText('LANTERN DEEP', 24, 42);
  ctx.fillStyle = '#9db4e4';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Level ' + (run.levelIndex + 1) + ' of 5 · ' + run.level.name, 26, 64);

  const chips = [
    ['TIME', LD.formatTime(run.seconds)],
    ['STEPS', String(run.steps)],
    ['GEMS', run.gemsGot + '/' + run.gemsTotal],
    ['KEY', run.gate.open ? 'gate open' : run.hasKey ? 'in hand' : 'find it'],
    ['SCORE', String(run.totalScore + (run.phase === 'complete' ? 0 : 0))],
  ];
  let x = 470;
  for (const [label, value] of chips) {
    const w = label === 'KEY' ? 128 : 104;
    ctx.fillStyle = 'rgba(20,30,58,0.92)';
    rr(ctx, x, 14, w, 52, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(143,176,232,0.4)'; ctx.stroke();
    ctx.fillStyle = '#8fb0e8'; ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(label, x + 12, 33);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(value, x + 12, 58);
    x += w + 10;
  }
  /* Oil bar under the chips: the run's clock you can see draining. */
  ctx.fillStyle = '#8fb0e8'; ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('LANTERN OIL', 470, 80);
  ctx.fillStyle = 'rgba(20,30,58,0.92)';
  rr(ctx, 560, 70, 320, 12, 6); ctx.fill();
  const oilColour = run.oil > 45 ? '#ffb454' : run.oil > 18 ? '#ff8a3d' : '#ff5d5d';
  ctx.fillStyle = oilColour;
  if (run.oil > 0) { rr(ctx, 560, 70, 320 * run.oil / 100, 12, 6); ctx.fill(); }
  ctx.fillStyle = '#ffffff'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(Math.round(run.oil) + '%', 888, 81);
};

LD.drawMaze = function (ctx, run, now) {
  const { cols, rows } = run.level;
  const g = LD.mazeGeometry(run);
  const { cell, ox, oy } = g;
  run.geometry = g;

  ctx.fillStyle = '#04060c';
  rr(ctx, ox - 10, oy - 10, cell * cols + 20, cell * rows + 20, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(143,176,232,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();

  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = ox + x * cell, py = oy + y * cell;
    const k = LD.key(x, y);
    const explored = run.explored.has(k), lit = run.visible.has(k);
    const shade = hash2(x, y);
    ctx.fillStyle = !explored ? '#0a0f1e' : lit
      ? 'rgb(' + (44 + shade * 14) + ',' + (52 + shade * 12) + ',' + (84 + shade * 16) + ')'
      : 'rgb(' + (24 + shade * 8) + ',' + (32 + shade * 8) + ',' + (56 + shade * 10) + ')';
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    if (explored && shade > 0.72) { /* worn flagstone crack */
      ctx.strokeStyle = 'rgba(10,14,28,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + cell * 0.2, py + cell * 0.8);
      ctx.lineTo(px + cell * 0.5, py + cell * 0.45);
      ctx.lineTo(px + cell * 0.82, py + cell * 0.62);
      ctx.stroke();
    }
  }

  /* Items first, walls over their edges. */
  const centre = (x, y) => [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell];
  const seenCell = (x, y) => run.explored.has(LD.key(x, y));

  if (seenCell(run.exit.x, run.exit.y)) {
    const [cx, cy] = centre(run.exit.x, run.exit.y);
    const pulse = 1 + Math.sin(now * 3.2) * 0.1;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.5 * pulse);
    glow.addColorStop(0, 'rgba(61,255,142,0.85)');
    glow.addColorStop(0.45, 'rgba(61,255,142,0.32)');
    glow.addColorStop(1, 'rgba(61,255,142,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 1.5 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3dff8e'; ctx.lineWidth = Math.max(2.5, cell * 0.1);
    ctx.beginPath(); ctx.ellipse(cx, cy, cell * 0.3 * pulse, cell * 0.42 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '800 ' + Math.max(11, cell * 0.36) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labelY = run.exit.y === 0 ? cy + cell * 0.78 : cy - cell * 0.52;
    const labelW = ctx.measureText('EXIT').width + 14;
    ctx.fillStyle = 'rgba(4,26,14,0.88)';
    rr(ctx, cx - labelW / 2, labelY - cell * 0.34, labelW, cell * 0.44, 6); ctx.fill();
    ctx.fillStyle = '#eafff1';
    ctx.fillText('EXIT', cx, labelY);
  }
  for (const k of run.gems) {
    const c = LD.parseKey(k);
    if (!seenCell(c.x, c.y)) continue;
    const [cx, cy] = centre(c.x, c.y);
    const r = cell * 0.24, bob = Math.sin(now * 2.6 + c.x) * cell * 0.04;
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r + bob); ctx.lineTo(cx + r * 0.75, cy + bob);
    ctx.lineTo(cx, cy + r + bob); ctx.lineTo(cx - r * 0.75, cy + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.3 + bob, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  for (const k of run.oilFlasks) {
    const c = LD.parseKey(k);
    if (!seenCell(c.x, c.y)) continue;
    const [cx, cy] = centre(c.x, c.y);
    ctx.fillStyle = '#ffb454';
    rr(ctx, cx - cell * 0.16, cy - cell * 0.1, cell * 0.32, cell * 0.36, cell * 0.08); ctx.fill();
    ctx.fillStyle = '#7a4a12';
    ctx.fillRect(cx - cell * 0.07, cy - cell * 0.26, cell * 0.14, cell * 0.16);
    ctx.fillStyle = '#fff1d6';
    ctx.font = '800 ' + Math.max(8, cell * 0.24) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OIL', cx, cy + cell * 0.18);
  }
  for (const k of run.sentries) {
    const c = LD.parseKey(k);
    if (!seenCell(c.x, c.y)) continue;
    const [cx, cy] = centre(c.x, c.y);
    ctx.fillStyle = '#2a0f1c';
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff5d73'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.13 + Math.sin(now * 4 + c.y) * 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  if (run.keyCell && !run.hasKey && !run.gate.open && seenCell(run.keyCell.x, run.keyCell.y)) {
    const [cx, cy] = centre(run.keyCell.x, run.keyCell.y);
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = Math.max(2.5, cell * 0.09);
    ctx.beginPath(); ctx.arc(cx - cell * 0.14, cy, cell * 0.16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cell * 0.34, cy);
    ctx.moveTo(cx + cell * 0.24, cy); ctx.lineTo(cx + cell * 0.24, cy + cell * 0.16);
    ctx.moveTo(cx + cell * 0.34, cy); ctx.lineTo(cx + cell * 0.34, cy + cell * 0.2);
    ctx.stroke();
  }
  if (seenCell(run.gate.x, run.gate.y)) {
    const px = ox + run.gate.x * cell, py = oy + run.gate.y * cell;
    ctx.fillStyle = run.gate.open ? 'rgba(255,159,67,0.18)' : 'rgba(255,159,67,0.9)';
    ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
    ctx.strokeStyle = '#5c3405'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + cell * i / 4, py + 3);
      ctx.lineTo(px + cell * i / 4, py + cell - 3);
      ctx.stroke();
    }
    if (!run.gate.open) {
      ctx.fillStyle = '#2b1a02';
      ctx.font = '800 ' + Math.max(8, cell * 0.26) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GATE', px + cell / 2, py + cell * 0.62);
    }
  }

  /* Stone walls: thick, bevelled, instantly readable. */
  const wallW = Math.max(3, cell * 0.17);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = LD.key(x, y);
    const explored = run.explored.has(k), lit = run.visible.has(k);
    const px = ox + x * cell, py = oy + y * cell;
    const w = run.maze.walls[y * cols + x];
    ctx.lineCap = 'round';
    const segs = [];
    if (w & 1) segs.push([px, py, px + cell, py]);
    if (w & 2) segs.push([px + cell, py, px + cell, py + cell]);
    if (w & 4) segs.push([px, py + cell, px + cell, py + cell]);
    if (w & 8) segs.push([px, py, px, py + cell]);
    for (const [x1, y1, x2, y2] of segs) {
      ctx.strokeStyle = !explored ? 'rgba(70,92,150,0.20)' : lit ? '#c7d6f5' : '#5f76ab';
      ctx.lineWidth = wallW;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (explored) {
        ctx.strokeStyle = lit ? 'rgba(255,255,255,0.75)' : 'rgba(180,200,240,0.35)';
        ctx.lineWidth = Math.max(1, wallW * 0.32);
        ctx.beginPath(); ctx.moveTo(x1, y1 - wallW * 0.18); ctx.lineTo(x2, y2 - wallW * 0.18); ctx.stroke();
      }
    }
  }

  /* Lantern glow over the lit area. */
  const [pcx, pcy] = centre(run.player.px, run.player.py);
  const glowR = cell * LD.lanternRadius(run);
  const glow = ctx.createRadialGradient(pcx, pcy, cell * 0.4, pcx, pcy, glowR);
  glow.addColorStop(0, 'rgba(255,190,90,0.30)');
  glow.addColorStop(0.7, 'rgba(255,170,70,0.10)');
  glow.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ox, oy, cell * cols, cell * rows);

  /* The keeper: hooded figure, lantern in the leading hand. */
  const bob = run.moving ? Math.abs(Math.sin(now * 14)) * cell * 0.05 : Math.sin(now * 2.2) * cell * 0.02;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(pcx, pcy + cell * 0.34, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#274b8f';
  ctx.beginPath();
  ctx.moveTo(pcx - cell * 0.3, pcy + cell * 0.36 - bob);
  ctx.quadraticCurveTo(pcx - cell * 0.34, pcy - cell * 0.2 - bob, pcx, pcy - cell * 0.42 - bob);
  ctx.quadraticCurveTo(pcx + cell * 0.34, pcy - cell * 0.2 - bob, pcx + cell * 0.3, pcy + cell * 0.36 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(pcx, pcy - cell * 0.18 - bob, cell * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17335f';
  ctx.beginPath(); ctx.arc(pcx, pcy - cell * 0.26 - bob, cell * 0.19, Math.PI, Math.PI * 2); ctx.fill();
  const lx = pcx + run.player.facing * cell * 0.42, ly = pcy + cell * 0.08 - bob;
  ctx.strokeStyle = '#f2c99a'; ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.beginPath(); ctx.moveTo(pcx + run.player.facing * cell * 0.18, pcy - bob); ctx.lineTo(lx, ly - cell * 0.1); ctx.stroke();
  ctx.fillStyle = '#3a2a08';
  rr(ctx, lx - cell * 0.13, ly - cell * 0.1, cell * 0.26, cell * 0.34, 3); ctx.fill();
  ctx.fillStyle = '#ffcf6e';
  const flicker = 0.85 + Math.sin(now * 11) * 0.15;
  ctx.beginPath(); ctx.arc(lx, ly + cell * 0.07, cell * 0.1 * flicker, 0, Math.PI * 2); ctx.fill();

  for (const p of run.particles) {
    const [x, y] = centre(p.x, p.y);
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (run.message && run.seconds < run.messageUntil) {
    ctx.font = '700 17px system-ui, sans-serif';
    const w = ctx.measureText(run.message).width + 36;
    ctx.fillStyle = 'rgba(8,12,26,0.92)';
    rr(ctx, ox + (cell * cols - w) / 2, oy + cell * rows - 46, w, 36, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.stroke();
    ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center';
    ctx.fillText(run.message, ox + cell * cols / 2, oy + cell * rows - 22);
  }
};

LD.drawPanel = function (ctx, run, now) {
  const x = LD.VIEW.panelX, w = LD.VIEW.panelW;
  LD.drawMinimap(ctx, run, { x, y: 116, w, h: 252 });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('FIND THE WAY OUT', x, 404);
  ctx.fillStyle = '#c9d8ff'; ctx.font = '15px system-ui, sans-serif';
  const lines = [
    'Grab the brass key, open the gate,',
    'reach the green EXIT. Oil drains as',
    'you walk — flasks refill it, sentries',
    'in dead ends cost +8s and oil.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x, 428 + i * 21));

  const legend = [
    ['#3dff8e', 'EXIT — the way out'],
    ['#ffe08a', 'Brass key for the gate'],
    ['#ff9f43', 'Locked gate'],
    ['#6ee7ff', 'Gem — +150, worth a detour'],
    ['#ffb454', 'Oil flask — +42% lantern'],
    ['#ff5d73', 'Sentry eye — +8s, oil spilled'],
  ];
  ctx.font = '600 14.5px system-ui, sans-serif';
  legend.forEach(([colour, label], i) => {
    const ly = 530 + i * 26;
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(x + 8, ly - 5, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dbe6ff';
    ctx.fillText(label, x + 26, ly);
  });

  ctx.fillStyle = 'rgba(20,30,58,0.92)';
  rr(ctx, x, 700, w, 76, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(143,176,232,0.4)'; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — walk', x + 16, 728);
  ctx.fillText('Click a mapped corridor — pathfind', x + 16, 752);
  ctx.fillStyle = '#8fb0e8'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('R restart · N next level · M new maze', x + 16, 770);
};

LD.drawTitle = function (ctx, run) {
  ctx.fillStyle = 'rgba(5,8,18,0.62)';
  ctx.fillRect(0, 0, LD.VIEW.w, LD.VIEW.h);
  const cx = 452;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '800 64px Georgia, serif';
  ctx.fillText('LANTERN DEEP', cx, 300);
  ctx.fillStyle = '#dbe6ff'; ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('Five stone mazes. One lantern. Oil is time.', cx, 342);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = '#9db4e4';
  ctx.fillText('Find the brass key, open the gate, reach the green EXIT.', cx, 378);
  ctx.fillText('The map fills in as you explore — dead ends bite.', cx, 404);
  ctx.fillStyle = '#3dff8e'; ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to descend', cx, 462);
  ctx.fillStyle = '#8fb0e8'; ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to walk · click a mapped corridor to pathfind', cx, 494);
};

LD.drawComplete = function (ctx, run) {
  ctx.fillStyle = 'rgba(5,8,18,0.55)';
  ctx.fillRect(0, 0, LD.VIEW.w, LD.VIEW.h);
  const cx = 452, top = 190;
  ctx.fillStyle = 'rgba(12,20,42,0.97)';
  rr(ctx, cx - 250, top, 500, 372, 18); ctx.fill();
  ctx.strokeStyle = '#3dff8e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3dff8e'; ctx.font = '800 40px Georgia, serif';
  ctx.fillText('LEVEL COMPLETE', cx, top + 62);
  ctx.fillStyle = '#9db4e4'; ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(run.level.name + ' · par ' + LD.formatTime(run.level.par), cx, top + 92);
  const rows = [
    ['Time', LD.formatTime(run.seconds)],
    ['Steps', String(run.steps)],
    ['Gems', run.gemsGot + ' / ' + run.gemsTotal],
    ['Oil left', Math.round(run.oil) + '%'],
    ['Map explored', Math.round(run.explored.size / (run.level.cols * run.level.rows) * 100) + '%'],
  ];
  ctx.font = '600 19px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = top + 136 + i * 32;
    ctx.textAlign = 'left'; ctx.fillStyle = '#8fb0e8';
    ctx.fillText(label, cx - 170, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
    ctx.fillText(value, cx + 170, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('Score  ' + run.score, cx, top + 136 + rows.length * 32 + 14);
  ctx.fillStyle = '#3dff8e'; ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText(run.levelIndex < 4 ? 'Press ENTER for the next descent' : 'You cleared Lantern Deep — ENTER to play again', cx, top + 136 + rows.length * 32 + 48);
};
