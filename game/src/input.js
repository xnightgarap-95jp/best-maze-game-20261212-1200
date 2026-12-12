'use strict';
/* Keyboard walks cell to cell (held keys keep queueing, so movement
   feels continuous); mouse clicks pathfind through mapped corridors.
   Enter starts / advances; R restarts, N skips, M rolls a new maze. */
window.LD = window.LD || {};

LD.attachInput = function (canvas, game) {
  const KEY_DIRS = {
    ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
    ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
  };
  const held = new Set();

  window.addEventListener('keydown', e => {
    if (e.code in KEY_DIRS) {
      e.preventDefault();
      LD.audio.unlock();
      if (game.run.phase === 'title') game.start();
      held.add(e.code);
      LD.queueStep(game.run, LD.DIRS[KEY_DIRS[e.code]]);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      LD.audio.unlock();
      game.advance();
    } else if (e.code === 'KeyR') {
      game.restart();
    } else if (e.code === 'KeyN') {
      game.nextLevel();
    } else if (e.code === 'KeyM') {
      game.newMaze();
    }
  });
  window.addEventListener('keyup', e => held.delete(e.code));

  /* While a direction is held and the queue runs dry, keep walking. */
  game.pumpHeldKeys = function () {
    if (game.run.phase !== 'play' || game.run.queue.length > 1) return;
    for (const code of held) LD.queueStep(game.run, LD.DIRS[KEY_DIRS[code]]);
  };

  canvas.addEventListener('pointerdown', e => {
    LD.audio.unlock();
    if (game.run.phase !== 'play') { game.advance(); return; }
    const rect = canvas.getBoundingClientRect();
    const vx = (e.clientX - rect.left) / rect.width * LD.VIEW.w;
    const vy = (e.clientY - rect.top) / rect.height * LD.VIEW.h;
    const g = game.run.geometry || LD.mazeGeometry(game.run);
    const cx = Math.floor((vx - g.ox) / g.cell);
    const cy = Math.floor((vy - g.oy) / g.cell);
    if (cx >= 0 && cy >= 0 && cx < game.run.level.cols && cy < game.run.level.rows) {
      LD.queuePathTo(game.run, cx, cy);
    }
  });
};
