'use strict';
/* Five descents. Each is harder for a stated reason, not just bigger:
   more cells to cross, tighter oil, more sentries watching dead ends,
   and a gate that forces a detour for its key before the exit opens. */
window.LD = window.LD || {};

LD.LEVELS = [
  { name: 'The Shallow Stair', cols: 15, rows: 11, braid: 0.05, gems: 6,  oilFlasks: 2, sentries: 2, oil: 100, drain: 0.55, par: 75 },
  { name: 'Cistern Halls',     cols: 19, rows: 13, braid: 0.06, gems: 8,  oilFlasks: 3, sentries: 4, oil: 100, drain: 0.70, par: 110 },
  { name: 'The Gated Dark',    cols: 23, rows: 15, braid: 0.07, gems: 10, oilFlasks: 3, sentries: 6, oil: 100, drain: 0.85, par: 150 },
  { name: 'Sentry Rows',       cols: 27, rows: 17, braid: 0.08, gems: 12, oilFlasks: 4, sentries: 9, oil: 100, drain: 1.00, par: 200 },
  { name: 'Lantern Deep',      cols: 31, rows: 19, braid: 0.09, gems: 14, oilFlasks: 4, sentries: 12, oil: 100, drain: 1.15, par: 260 },
];

/* Score: finishing fast and lean beats wandering rich, but gems and
   leftover oil still pay — the route you choose is the score. */
LD.scoreRun = function (level, seconds, steps, gems, oilLeft) {
  const timeBonus = Math.max(0, Math.round((level.par - seconds) * 12));
  const stepBonus = Math.max(0, 600 - steps * 2);
  return 1000 + timeBonus + stepBonus + gems * 150 + Math.round(oilLeft) * 4;
};

LD.formatTime = function (seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
