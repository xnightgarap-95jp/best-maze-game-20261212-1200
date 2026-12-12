'use strict';
/* Boot and frame loop. The canvas is a fixed 1280x800 stage scaled to
   fit the window, so layout, screenshots and clicks agree everywhere. */
window.LD = window.LD || {};

(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed')) || 20261212;
  const shot = Number(params.get('shot')) || 0;

  const game = {
    run: shot >= 1 && shot <= 4 ? LD.applyShot(shot, seed) : LD.newRun(0, seed),
    pumpHeldKeys: function () {},
    start: function () {
      if (this.run.phase === 'title') {
        this.run.phase = 'play';
        LD.say(this.run, 'Find the brass key. The green EXIT is the way out.');
      }
    },
    advance: function () {
      if (this.run.phase === 'title') this.start();
      else if (this.run.phase === 'complete') this.nextLevel();
    },
    restart: function () {
      const total = this.run.totalScore - (this.run.phase === 'complete' ? this.run.score : 0);
      this.run = LD.newRun(this.run.levelIndex, this.run.seed);
      this.run.totalScore = total;
      this.run.phase = 'play';
    },
    nextLevel: function () {
      const total = this.run.totalScore;
      const next = (this.run.levelIndex + 1) % LD.LEVELS.length;
      this.run = LD.newRun(next, seed + next * 7919);
      this.run.totalScore = next === 0 ? 0 : total;
      this.run.phase = 'play';
      LD.say(this.run, this.run.level.name + ' — deeper, darker, tighter oil.');
    },
    newMaze: function () {
      const total = this.run.totalScore;
      this.run = LD.newRun(this.run.levelIndex, (Math.random() * 1e9) | 0);
      this.run.totalScore = total;
      this.run.phase = 'play';
      LD.say(this.run, 'A fresh maze, same dark.');
    },
  };

  LD.attachInput(canvas, game);

  function resize() {
    const scale = Math.min(innerWidth / LD.VIEW.w, innerHeight / LD.VIEW.h);
    canvas.width = LD.VIEW.w;
    canvas.height = LD.VIEW.h;
    canvas.style.width = (LD.VIEW.w * scale) + 'px';
    canvas.style.height = (LD.VIEW.h * scale) + 'px';
    canvas.style.left = ((innerWidth - LD.VIEW.w * scale) / 2) + 'px';
    canvas.style.top = ((innerHeight - LD.VIEW.h * scale) / 2) + 'px';
    canvas.style.position = 'fixed';
  }
  addEventListener('resize', resize);
  resize();

  let last = performance.now();
  function frame(nowMs) {
    const dt = Math.min(0.05, (nowMs - last) / 1000);
    last = nowMs;
    game.pumpHeldKeys();
    LD.tick(game.run, dt);
    LD.draw(ctx, game.run, nowMs / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
