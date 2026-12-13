// Level table + palettes. Difficulty grows for a reason each level:
// bigger grid, more keys, a faster wraith, then portals and cracked shortcuts.
export const LEVELS = [
  { name: 'Dawn Garden', cols: 15, rows: 11, keys: 1, gems: 6, spikes: 3, bombs: 1, cracked: 2, portals: false, wraithEvery: 0.62, par: 75,
    theme: { bg0: '#17351f', bg1: '#0d2417', floorA: '#f3e5bd', floorB: '#ecd9a8', wall: '#2e7d4f', wallTop: '#57b877', wallSide: '#1d5535', ink: '#17351f', accent: '#ffb703', panel: '#12301f', panelInk: '#fdf6dd', muted: '#b7d8b0' } },
  { name: 'Sunspire Court', cols: 17, rows: 12, keys: 1, gems: 8, spikes: 5, bombs: 2, cracked: 3, portals: true, wraithEvery: 0.56, par: 95,
    theme: { bg0: '#7a3b12', bg1: '#3d1e08', floorA: '#ffe9c4', floorB: '#f7d9a0', wall: '#c65d21', wallTop: '#f08a3c', wallSide: '#8a3d12', ink: '#4a2408', accent: '#0e9594', panel: '#472208', panelInk: '#fff3da', muted: '#f2c894' } },
  { name: 'Ember Foundry', cols: 19, rows: 13, keys: 2, gems: 9, spikes: 7, bombs: 2, cracked: 4, portals: true, wraithEvery: 0.5, par: 115,
    theme: { bg0: '#2b1214', bg1: '#160a0c', floorA: '#4a3436', floorB: '#3e2b2e', wall: '#8c3b2e', wallTop: '#e07a4a', wallSide: '#5c241b', ink: '#ffe8d6', accent: '#ffb703', panel: '#241114', panelInk: '#ffe8d6', muted: '#d8a48f' } },
  { name: 'Tide Vault', cols: 21, rows: 14, keys: 2, gems: 10, spikes: 9, bombs: 3, cracked: 5, portals: true, wraithEvery: 0.45, par: 135,
    theme: { bg0: '#07303e', bg1: '#041c26', floorA: '#cfe8dd', floorB: '#b9dccf', wall: '#0e6e7e', wallTop: '#2fb3a3', wallSide: '#084a57', ink: '#06303e', accent: '#ff6b5e', panel: '#062a36', panelInk: '#e6fff6', muted: '#9fd4c5' } },
  { name: 'Frost Observatory', cols: 23, rows: 15, keys: 2, gems: 11, spikes: 11, bombs: 3, cracked: 6, portals: true, wraithEvery: 0.4, par: 155,
    theme: { bg0: '#1b2a52', bg1: '#0e1730', floorA: '#e8f0ff', floorB: '#d3e2fb', wall: '#3d5a99', wallTop: '#7ea6e8', wallSide: '#273e6e', ink: '#16264d', accent: '#ff8fab', panel: '#16224a', panelInk: '#eef4ff', muted: '#aec6f2' } },
  { name: 'Bellheart Deep', cols: 25, rows: 16, keys: 3, gems: 12, spikes: 14, bombs: 4, cracked: 7, portals: true, wraithEvery: 0.35, par: 180,
    theme: { bg0: '#2a1745', bg1: '#150a26', floorA: '#e9ddff', floorB: '#d8c6f7', wall: '#6d3bbf', wallTop: '#a678f0', wallSide: '#47247f', ink: '#2a1745', accent: '#ffd60a', panel: '#221138', panelInk: '#f3ebff', muted: '#c4aef0' } },
];
export const DIRS = [
  { dx: 0, dy: -1, name: 'up' },
  { dx: 1, dy: 0, name: 'right' },
  { dx: 0, dy: 1, name: 'down' },
  { dx: -1, dy: 0, name: 'left' },
];
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
