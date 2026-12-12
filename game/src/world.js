// World state and simulation: keeper movement with wall collision, lantern
// pickups, patrolling wisps, the locked exit gate, timer/steps/score.
import { CELL, LEVELS, LANTERNS_NEEDED, PLAYER_R, PLAYER_SPEED, WISP_R, WISP_TOUCH_PENALTY } from './config.js';
import { generateMaze, distanceField, findPath, revealAround, cellIndex, N, E, S, W } from './maze.js';

export const cellCenter = (cx, cy) => ({ x: (cx + 0.5) * CELL, y: (cy + 0.5) * CELL });
export const cellOf = (px, py) => [Math.floor(px / CELL), Math.floor(py / CELL)];

export function createWorld(seed) {
  return {
    seed, level: 0, state: 'title', // title | play | levelDone | complete
    maze: null, player: null, wisps: [], lanterns: [], exit: null,
    time: 0, steps: 0, totalScore: 0, levelScore: 0,
    message: '', messageT: 0, flashT: 0, shakeT: 0,
    waypoint: null, waypointPath: [], elapsed: 0,
    stats: { lanterns: 0, wispHits: 0 },
  };
}

export function startLevel(world, level) {
  const spec = LEVELS[level];
  world.level = level;
  world.maze = generateMaze(spec.cols, spec.rows, world.seed + level * 7919);
  const maze = world.maze;
  const start = [0, spec.rows - 1];
  const dist = distanceField(maze, start[0], start[1]);
  // Exit: the farthest reachable cell from the start.
  let exit = start, best = -1;
  for (let y = 0; y < spec.rows; y++) for (let x = 0; x < spec.cols; x++) {
    const d = dist[cellIndex(maze, x, y)];
    if (d > best) { best = d; exit = [x, y]; }
  }
  world.exit = { cx: exit[0], cy: exit[1], ...cellCenter(exit[0], exit[1]) };
  // Lanterns: three far-apart cells, spread by greedy max-min distance.
  const candidates = [];
  for (let y = 0; y < spec.rows; y++) for (let x = 0; x < spec.cols; x++) {
    const d = dist[cellIndex(maze, x, y)];
    if (d >= best * 0.35 && !(x === exit[0] && y === exit[1])) candidates.push([x, y, d]);
  }
  candidates.sort((a, b) => b[2] - a[2]);
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= LANTERNS_NEEDED) break;
    if (chosen.every(([x, y]) => Math.abs(x - c[0]) + Math.abs(y - c[1]) >= Math.floor(spec.cols / 3))) chosen.push(c);
  }
  while (chosen.length < LANTERNS_NEEDED && candidates.length) chosen.push(candidates[chosen.length * 7 % candidates.length]);
  world.lanterns = chosen.map(([x, y]) => ({ cx: x, cy: y, ...cellCenter(x, y), taken: false, bob: maze.rng.range(0, 6.28) }));
  const c = cellCenter(start[0], start[1]);
  world.player = {
    x: c.x, y: c.y, vx: 0, vy: 0, face: 1, walkPhase: 0, moving: false,
    cellX: start[0], cellY: start[1], invulnT: 0, lightAngle: -0.6,
  };
  // Wisps start far from the keeper, each with its own patrol rhythm.
  const far = candidates.filter(([, , d]) => d >= best * 0.55);
  world.wisps = [];
  for (let i = 0; i < spec.wisps; i++) {
    const spot = far.length ? far[(i * 13 + 5) % far.length] : [spec.cols - 1, 0];
    const p = cellCenter(spot[0], spot[1]);
    world.wisps.push({
      x: p.x, y: p.y, cx: spot[0], cy: spot[1], path: [], repathT: i * 0.4,
      speed: 88 + level * 9 + i * 4, phase: maze.rng.range(0, 6.28), chasing: false,
    });
  }
  world.time = 0; world.steps = 0; world.levelScore = 0;
  world.waypoint = null; world.waypointPath = [];
  world.message = `Gather ${LANTERNS_NEEDED} lanterns to unseal the gate`;
  world.messageT = 4;
  revealAround(maze, start[0], start[1], 2);
  world.state = 'play';
}

export const lanternsHeld = (world) => world.lanterns.filter((l) => l.taken).length;
export const gateOpen = (world) => lanternsHeld(world) >= LANTERNS_NEEDED;

// Circle-vs-wall collision: test the four cell edges the circle overlaps,
// respecting which sides of each touched cell are actually walled.
function collide(world, p, r) {
  const maze = world.maze;
  for (let pass = 0; pass < 2; pass++) {
    const [cx, cy] = cellOf(p.x, p.y);
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const walls = maze.walls[cellIndex(maze, x, y)];
      const left = x * CELL, top = y * CELL, right = left + CELL, bottom = top + CELL;
      const segs = [];
      if (walls & N) segs.push([left, top, right, top]);
      if (walls & S) segs.push([left, bottom, right, bottom]);
      if (walls & W) segs.push([left, top, left, bottom]);
      if (walls & E) segs.push([right, top, right, bottom]);
      for (const [x1, y1, x2, y2] of segs) {
        const dx = x2 - x1, dy = y2 - y1;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((p.x - x1) * dx + (p.y - y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const qx = x1 + dx * t, qy = y1 + dy * t;
        let ox = p.x - qx, oy = p.y - qy;
        const d2 = ox * ox + oy * oy;
        if (d2 < r * r && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          p.x = qx + (ox / d) * r;
          p.y = qy + (oy / d) * r;
        }
      }
    }
  }
  p.x = Math.max(r, Math.min(maze.cols * CELL - r, p.x));
  p.y = Math.max(r, Math.min(maze.rows * CELL - r, p.y));
}

function moveWisp(world, wisp, dt, events) {
  const maze = world.maze;
  const [pcx, pcy] = cellOf(world.player.x, world.player.y);
  const distToPlayer = Math.hypot(world.player.x - wisp.x, world.player.y - wisp.y);
  wisp.chasing = distToPlayer < CELL * 4.2;
  wisp.repathT -= dt;
  if (wisp.repathT <= 0 || !wisp.path.length) {
    wisp.repathT = wisp.chasing ? 0.45 : 1.6;
    const [wcx, wcy] = cellOf(wisp.x, wisp.y);
    let target;
    if (wisp.chasing) target = [pcx, pcy];
    else target = [maze.rng.int(0, maze.cols - 1), maze.rng.int(0, maze.rows - 1)];
    wisp.path = findPath(maze, wcx, wcy, target[0], target[1]).slice(1);
  }
  const next = wisp.path[0];
  if (next) {
    const goal = cellCenter(next[0], next[1]);
    const dx = goal.x - wisp.x, dy = goal.y - wisp.y;
    const d = Math.hypot(dx, dy);
    const step = wisp.speed * dt;
    if (d <= Math.max(step, 2)) { wisp.x = goal.x; wisp.y = goal.y; wisp.path.shift(); }
    else { wisp.x += (dx / d) * step; wisp.y += (dy / d) * step; }
  }
  wisp.phase += dt * 3;
  if (distToPlayer < PLAYER_R + WISP_R && world.player.invulnT <= 0) {
    world.player.invulnT = 1.6;
    world.time += WISP_TOUCH_PENALTY;
    world.stats.wispHits++;
    world.flashT = 0.45; world.shakeT = 0.35;
    world.message = `A wisp stole ${WISP_TOUCH_PENALTY} seconds!`;
    world.messageT = 2.2;
    // Knock the keeper back from the wisp.
    const dx = world.player.x - wisp.x, dy = world.player.y - wisp.y;
    const d = Math.hypot(dx, dy) || 1;
    world.player.x += (dx / d) * 34;
    world.player.y += (dy / d) * 34;
    collide(world, world.player, PLAYER_R);
    events.push('wispHit');
  }
}

// Advance the simulation. `input` = {x, y} desired direction (normalised-ish),
// `aim` = lantern aim angle from the mouse, or null.
export function updateWorld(world, dt, input, aim, events) {
  world.elapsed += dt;
  if (world.messageT > 0) world.messageT -= dt;
  if (world.flashT > 0) world.flashT -= dt;
  if (world.shakeT > 0) world.shakeT -= dt;
  if (world.state !== 'play') return;
  world.time += dt;
  const p = world.player;
  if (p.invulnT > 0) p.invulnT -= dt;
  if (aim !== null && aim !== undefined) p.lightAngle = aim;

  let mx = input.x, my = input.y;
  if ((mx || my)) { world.waypoint = null; world.waypointPath = []; }
  else if (world.waypointPath.length) {
    const [tx, ty] = world.waypointPath[0];
    const goal = cellCenter(tx, ty);
    const dx = goal.x - p.x, dy = goal.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) world.waypointPath.shift();
    else { mx = dx / d; my = dy / d; }
    if (!world.waypointPath.length) world.waypoint = null;
  }
  const mag = Math.hypot(mx, my);
  p.moving = mag > 0.01;
  if (p.moving) {
    mx /= mag; my /= mag;
    p.x += mx * PLAYER_SPEED * dt;
    p.y += my * PLAYER_SPEED * dt;
    if (mx) p.face = mx > 0 ? 1 : -1;
    p.walkPhase += dt * 11;
    collide(world, p, PLAYER_R);
    if (Math.floor(p.walkPhase / Math.PI) !== Math.floor((p.walkPhase - dt * 11) / Math.PI)) events.push('step');
  }
  const [cx, cy] = cellOf(p.x, p.y);
  if (cx !== p.cellX || cy !== p.cellY) {
    p.cellX = cx; p.cellY = cy;
    world.steps++;
    revealAround(world.maze, cx, cy, 2);
  }
  // Lantern pickups.
  for (const l of world.lanterns) {
    if (l.taken) continue;
    if (Math.hypot(p.x - l.x, p.y - l.y) < PLAYER_R + 20) {
      l.taken = true;
      world.stats.lanterns++;
      const held = lanternsHeld(world);
      world.message = gateOpen(world)
        ? 'The gate is unsealed — follow the green beacon!'
        : `Lantern lit (${held}/${LANTERNS_NEEDED})`;
      world.messageT = 2.6;
      events.push(gateOpen(world) ? 'gateOpen' : 'pickup');
    }
  }
  for (const wisp of world.wisps) moveWisp(world, wisp, dt, events);
  // Exit.
  if (Math.hypot(p.x - world.exit.x, p.y - world.exit.y) < PLAYER_R + 18) {
    if (gateOpen(world)) {
      const spec = LEVELS[world.level];
      world.levelScore = Math.max(100, Math.round(
        1000 + Math.max(0, spec.par - world.time) * 12 - world.steps * 2 + LANTERNS_NEEDED * 150));
      world.totalScore += world.levelScore;
      world.state = world.level >= LEVELS.length - 1 ? 'complete' : 'levelDone';
      events.push('levelDone');
    } else if (world.messageT <= 0) {
      world.message = `Sealed. ${LANTERNS_NEEDED - lanternsHeld(world)} lantern(s) still dark.`;
      world.messageT = 2;
      events.push('sealed');
    }
  }
}

export function setWaypoint(world, px, py) {
  const maze = world.maze;
  if (!maze || world.state !== 'play') return false;
  const [tx, ty] = cellOf(px, py);
  if (tx < 0 || ty < 0 || tx >= maze.cols || ty >= maze.rows) return false;
  const [sx, sy] = cellOf(world.player.x, world.player.y);
  const path = findPath(maze, sx, sy, tx, ty).slice(1);
  if (!path.length) return false;
  world.waypoint = { cx: tx, cy: ty, ...cellCenter(tx, ty) };
  world.waypointPath = path;
  revealAround(maze, sx, sy, 2);
  return true;
}
