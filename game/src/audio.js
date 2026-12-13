// Tiny WebAudio synth: no files, no network. Starts on first input.
let ctx = null;
export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
export const sfx = {
  step: () => tone(220, 0.05, 'triangle', 0.03),
  bump: () => tone(90, 0.09, 'square', 0.05),
  gem: () => { tone(880, 0.12, 'sine', 0.1); tone(1320, 0.16, 'sine', 0.08, null, 0.06); },
  key: () => { tone(660, 0.1, 'triangle', 0.12); tone(990, 0.18, 'triangle', 0.12, null, 0.08); },
  door: () => tone(180, 0.35, 'sawtooth', 0.06, 70),
  bomb: () => tone(140, 0.4, 'sawtooth', 0.16, 40),
  portal: () => tone(400, 0.3, 'sine', 0.12, 1200),
  hurt: () => tone(320, 0.25, 'square', 0.1, 110),
  dash: () => tone(500, 0.14, 'triangle', 0.06, 900),
  bell: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, null, i * 0.13)); },
  lose: () => { [392, 330, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.16)); },
};
