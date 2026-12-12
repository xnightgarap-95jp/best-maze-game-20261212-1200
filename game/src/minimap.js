'use strict';
/* The map that fills as you go: only explored cells are inked in,
   walls drawn where they were seen. Exit, gate and key appear once
   their cell has been explored; the player is always a gold dot. */
window.LD = window.LD || {};

LD.drawMinimap = function (ctx, run, box) {
  const { cols, rows } = run.level;
  const cell = Math.min(box.w / cols, box.h / rows);
  const ox = box.x + (box.w - cell * cols) / 2;
  const oy = box.y + (box.h - cell * rows) / 2;

  ctx.fillStyle = '#0b1020';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.strokeStyle = 'rgba(148,178,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);

  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = LD.key(x, y);
    if (!run.explored.has(k)) continue;
    const px = ox + x * cell, py = oy + y * cell;
    ctx.fillStyle = run.visible.has(k) ? '#2b3d63' : '#1b2745';
    ctx.fillRect(px, py, cell, cell);
    const w = run.maze.walls[y * cols + x];
    ctx.strokeStyle = '#8fb0e8';
    ctx.lineWidth = Math.max(1, cell * 0.16);
    ctx.beginPath();
    if (w & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (w & 2) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (w & 4) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (w & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    ctx.stroke();
  }

  const marker = (cellPos, colour, draw) => {
    if (!run.explored.has(LD.key(cellPos.x, cellPos.y))) return;
    const cx = ox + (cellPos.x + 0.5) * cell, cy = oy + (cellPos.y + 0.5) * cell;
    ctx.fillStyle = colour;
    draw(cx, cy, Math.max(2.4, cell * 0.34));
  };
  marker(run.exit, '#3dff8e', (cx, cy, r) => {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d6ffe2'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  if (!run.gate.open) marker(run.gate, '#ff9f43', (cx, cy, r) => ctx.fillRect(cx - r, cy - r, r * 2, r * 2));
  if (run.keyCell && !run.hasKey && !run.gate.open) marker(run.keyCell, '#ffe08a', (cx, cy, r) => {
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); ctx.fill();
  });

  const px = ox + (run.player.px + 0.5) * cell, py = oy + (run.player.py + 0.5) * cell;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, cell * 0.36), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 1.4; ctx.stroke();

  const pct = Math.round((run.explored.size / (cols * rows)) * 100);
  ctx.fillStyle = '#c9d8ff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('MAP  ' + pct + '% explored', box.x + 2, box.y - 8);
  return { ox, oy, cell };
};
