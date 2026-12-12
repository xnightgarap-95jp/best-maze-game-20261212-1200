'use strict';
/* Every sound is a WebAudio oscillator shaped by an envelope — no
   audio files, no network. Created lazily on the first key/click so
   the browser autoplay policy is never tripped. */
window.LD = window.LD || {};

LD.audio = (function () {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo, delay) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain || 0.08, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  return {
    unlock: ensure,
    step:  function () { tone(180 + Math.random() * 40, 0.07, 'triangle', 0.025, 120); },
    bump:  function () { tone(90, 0.12, 'square', 0.05, 60); },
    gem:   function () { tone(880, 0.14, 'sine', 0.07); tone(1318, 0.2, 'sine', 0.06, null, 0.07); },
    key:   function () { tone(659, 0.12, 'triangle', 0.08); tone(988, 0.22, 'triangle', 0.08, null, 0.1); },
    gate:  function () { tone(140, 0.5, 'sawtooth', 0.045, 70); tone(523, 0.3, 'sine', 0.05, null, 0.35); },
    oil:   function () { tone(392, 0.16, 'sine', 0.07, 587); },
    sting: function () { tone(220, 0.35, 'sawtooth', 0.07, 110); tone(233, 0.35, 'sawtooth', 0.05, 117, 0.02); },
    finish:function () { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.08, null, i * 0.11)); },
  };
})();
