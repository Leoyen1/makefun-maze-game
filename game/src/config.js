// Emberwick tuning: canvas geometry, palette, level table and feel constants.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const HUD_H = 72;
export const SIDE_W = 344;               // right-hand panel (minimap + objective)
export const MAZE_W = VIEW_W - SIDE_W;   // 936 px of maze viewport
export const MAZE_H = VIEW_H - HUD_H;    // 728 px
export const CELL = 58;                  // world pixels per maze cell
export const PLAYER_R = 15;
export const PLAYER_SPEED = 215;         // px per second, smooth gliding
export const WISP_R = 14;
export const WISP_TOUCH_PENALTY = 5;     // seconds added when a wisp catches you
export const LANTERNS_NEEDED = 3;

// Each level grows the labyrinth, adds wisps and tightens the par time.
export const LEVELS = [
  { cols: 17, rows: 13, wisps: 2, par: 75,  name: 'The Outer Hedge' },
  { cols: 21, rows: 15, wisps: 3, par: 105, name: 'Stonewater Court' },
  { cols: 25, rows: 17, wisps: 4, par: 140, name: 'The Bramble Deep' },
  { cols: 29, rows: 19, wisps: 5, par: 180, name: 'Widowglass Rows' },
  { cols: 33, rows: 21, wisps: 6, par: 225, name: 'The Ember Heart' },
];

export const PALETTE = {
  skyTop: '#241735', skyBottom: '#3b2145',
  floorA: '#4a3a5e', floorB: '#433356', floorEdge: '#2c2044',
  hedge: '#1f4d3a', hedgeLight: '#2e7d55', hedgeDark: '#143325',
  stone: '#5d5470', stoneLight: '#7d7396',
  gold: '#ffc94d', goldBright: '#ffe9a8', ember: '#ff8a3d',
  cream: '#fff3d6', ink: '#1b1230', panel: '#1e1533', panelEdge: '#57437e',
  wisp: '#8fe8ff', wispCore: '#e8fbff', danger: '#ff5d73',
  exit: '#7dffb0', exitDark: '#0d5c33',
};
