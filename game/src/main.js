// Entry: canvas scaling, fixed-step loop, screenshot staging hook.
import { Game } from './state.js';
import { draw, cellAt, W, H } from './render.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const game = new Game(seed);
const shot = params.get('shot');
if (shot) stageShot(game, shot);

let scale = 1, offsetX = 0, offsetY = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / W, canvas.height / H);
  offsetX = (canvas.width - W * scale) / 2;
  offsetY = (canvas.height - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

const input = new Input(canvas, game, (cx, cy) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return { x: (cx * dpr - offsetX) / scale, y: (cy * dpr - offsetY) / scale };
}, cellAt);

let last = performance.now();
let announced = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) game.update(dt, input.dir, input.dash);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1622';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  draw(ctx, game, shot ? 2.4 : now / 1000);
  const line = `${game.level.name}. ${game.message} Time ${Math.floor(game.displayTime)} seconds, ${game.steps} steps, score ${game.score}.`;
  if (line !== announced) { announced = line; status.textContent = line; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__tidebell = game;
