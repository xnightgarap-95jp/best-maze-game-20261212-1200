// Keyboard + mouse. Held direction is polled each frame so movement
// answers at once and never waits on key-repeat.
import { unlockAudio } from './audio.js';

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};

export class Input {
  constructor(canvas, game, toLogical, cellAtFn) {
    this.game = game;
    this.held = [];
    this.dash = false;
    window.addEventListener('keydown', (e) => {
      unlockAudio();
      if (e.code in KEY_DIRS) {
        e.preventDefault();
        const d = KEY_DIRS[e.code];
        if (!this.held.includes(d)) this.held.push(d);
        if (game.mode === 'title') game.mode = 'play';
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.dash = true;
      else if (e.code === 'Space' || e.code === 'KeyB') { e.preventDefault(); game.bomb(); }
      else if (e.code === 'Enter') {
        if (game.mode === 'title') game.mode = 'play';
        else if (game.mode === 'complete' || game.mode === 'won') game.nextLevel();
        else if (game.mode === 'lost') game.restart();
      } else if (e.code === 'KeyR') game.restart();
      else if (e.code === 'KeyN' && game.mode === 'play') game.say('Finish this maze first — the bell is waiting.');
    });
    window.addEventListener('keyup', (e) => {
      if (e.code in KEY_DIRS) this.held = this.held.filter((d) => d !== KEY_DIRS[e.code]);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.dash = false;
    });
    canvas.addEventListener('pointerdown', (e) => {
      unlockAudio();
      if (game.mode === 'title') { game.mode = 'play'; return; }
      if (game.mode === 'complete' || game.mode === 'won') { game.nextLevel(); return; }
      if (game.mode === 'lost') { game.restart(); return; }
      const p = toLogical(e.clientX, e.clientY);
      const cell = cellAtFn(game, p.x, p.y);
      if (cell) game.clickPath(cell.x, cell.y);
    });
  }
  get dir() { return this.held.length ? this.held[this.held.length - 1] : null; }
}
