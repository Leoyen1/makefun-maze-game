// Staged scenes for screenshots: ?shot=cover|chase|gate|done&seed=1 drives
// the real game into a representative mid-run state (explored minimap,
// elapsed timer, steps taken, lanterns lit) so screenshots show actual play.
import { CELL } from './config.js';
import { findPath, revealAround } from './maze.js';
import { startLevel, cellCenter } from './world.js';

function placeKeeper(world, cx, cy) {
  const c = cellCenter(cx, cy);
  world.player.x = c.x; world.player.y = c.y;
  world.player.cellX = cx; world.player.cellY = cy;
  world.player.face = 1;
  world.player.lightAngle = -0.45;
}

// Walk the fog along the true route from the start to a cell, so the minimap
// shows an honest explored trail rather than a filled rectangle.
function exploreRoute(world, cx, cy) {
  const start = [0, world.maze.rows - 1];
  const path = findPath(world.maze, start[0], start[1], cx, cy);
  for (const [x, y] of path) revealAround(world.maze, x, y, 0);
  return path;
}

function routeToExit(world) {
  const start = [0, world.maze.rows - 1];
  return findPath(world.maze, start[0], start[1], world.exit.cx, world.exit.cy);
}

function setRun(world, { time, steps, lanterns, message }) {
  world.player.invulnT = 30; // a parked wisp must not steal seconds mid-shot
  world.time = time;
  world.steps = steps;
  world.lanterns.forEach((l, i) => { l.taken = i < lanterns; });
  world.message = message;
  world.messageT = 30;
}

function parkWispNear(world, index, cx, cy, chasing) {
  const wisp = world.wisps[index % world.wisps.length];
  if (!wisp) return;
  const c = cellCenter(cx, cy);
  wisp.x = c.x; wisp.y = c.y; wisp.path = []; wisp.chasing = chasing;
  wisp.speed = 0; wisp.repathT = 30; // hold the pose for the shutter
}

// Freeze every wisp at a spread-out far cell first, so no random wanderer
// drifts into the frame (or into the keeper) while the shutter waits.
function parkAllFar(world) {
  world.wisps.forEach((wisp, i) => {
    const cx = Math.min(world.maze.cols - 1, 2 + i * 5);
    parkWispNear(world, i, cx, 0, false);
  });
}

export function stageShot(world, name) {
  if (name === 'cover') {
    startLevel(world, 1);
    parkAllFar(world);
    const path = routeToExit(world);
    const spot = path[Math.max(0, path.length - 6)];
    placeKeeper(world, spot[0], spot[1]);
    exploreRoute(world, spot[0], spot[1]);
    // A detour of explored cells, as if hunting the third lantern.
    const l = world.lanterns[2];
    const detour = findPath(world.maze, spot[0], spot[1], l.cx, l.cy);
    for (const [x, y] of detour.slice(0, 7)) revealAround(world.maze, x, y, 0);
    setRun(world, { time: 83.4, steps: 142, lanterns: 2, message: 'One lantern still dark — the gate stays sealed' });
    const behind = path[Math.max(0, path.length - 10)];
    parkWispNear(world, 0, behind[0], behind[1], false);
    return true;
  }
  if (name === 'chase') {
    startLevel(world, 2);
    parkAllFar(world);
    const target = world.lanterns[1];
    const start = [0, world.maze.rows - 1];
    const path = findPath(world.maze, start[0], start[1], target.cx, target.cy);
    const spot = path[Math.max(0, path.length - 4)];
    placeKeeper(world, spot[0], spot[1]);
    for (const [x, y] of path.slice(0, path.length - 3)) revealAround(world.maze, x, y, 0);
    setRun(world, { time: 64.7, steps: 98, lanterns: 1, message: 'A wisp is on your trail — keep moving!' });
    const behind = path[Math.max(0, path.length - 7)];
    parkWispNear(world, 0, behind[0], behind[1], true);
    return true;
  }
  if (name === 'gate') {
    startLevel(world, 2);
    parkAllFar(world);
    const path = routeToExit(world);
    let spot = path[Math.max(0, path.length - 5)];
    for (let i = path.length - 5; i >= Math.max(0, path.length - 18); i--) {
      if (path[i][1] <= world.maze.rows - 5) { spot = path[i]; break; }
    }
    placeKeeper(world, spot[0], spot[1]);
    exploreRoute(world, spot[0], spot[1]);
    for (const l of world.lanterns) exploreRoute(world, l.cx, l.cy);
    setRun(world, { time: 121.9, steps: 186, lanterns: 3, message: 'The gate is unsealed — follow the green beacon!' });
    const behind = path[Math.max(0, path.length - 15)];
    parkWispNear(world, 0, behind[0], behind[1], true);
    return true;
  }
  if (name === 'done') {
    startLevel(world, 1);
    parkAllFar(world);
    const path = routeToExit(world);
    const spot = path[path.length - 1];
    placeKeeper(world, spot[0], spot[1]);
    exploreRoute(world, spot[0], spot[1]);
    for (const l of world.lanterns) exploreRoute(world, l.cx, l.cy);
    setRun(world, { time: 96.3, steps: 154, lanterns: 3, message: '' });
    world.messageT = 0;
    world.levelScore = 1480;
    world.totalScore = 3120;
    world.state = 'levelDone';
    return true;
  }
  return false;
}

export { CELL };
