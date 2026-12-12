// Maze generation and topology: recursive-backtracker carving, a little
// braiding so there is more than one way home, BFS distances/paths, and the
// fog-of-war explored set that feeds the minimap.
import { makeRng, hashSeed } from './random.js';

// Wall bits per cell.
export const N = 1, E = 2, S = 4, W = 8;
export const DIRS = [
  { bit: N, dx: 0, dy: -1, opp: S },
  { bit: E, dx: 1, dy: 0, opp: W },
  { bit: S, dx: 0, dy: 1, opp: N },
  { bit: W, dx: -1, dy: 0, opp: E },
];

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(hashSeed(`emberwick-${seed}-${cols}x${rows}`));
  const walls = new Uint8Array(cols * rows).fill(N | E | S | W);
  const seen = new Uint8Array(cols * rows);
  const idx = (x, y) => y * cols + x;
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cx + d.dx, ny = cy + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[idx(nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = rng.pick(options);
    const nx = cx + d.dx, ny = cy + d.dy;
    walls[idx(cx, cy)] &= ~d.bit;
    walls[idx(nx, ny)] &= ~d.opp;
    seen[idx(nx, ny)] = 1;
    stack.push([nx, ny]);
  }
  // Braid: knock through a few extra walls so chases have escape loops.
  const extra = Math.floor(cols * rows * 0.06);
  for (let i = 0; i < extra; i++) {
    const x = rng.int(0, cols - 1), y = rng.int(0, rows - 1);
    const d = rng.pick(DIRS);
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[idx(x, y)] &= ~d.bit;
    walls[idx(nx, ny)] &= ~d.opp;
  }
  // Deterministic decoration seeds per cell (hedge tufts, pebbles, fireflies).
  const decor = new Float32Array(cols * rows * 3);
  for (let i = 0; i < decor.length; i++) decor[i] = rng.next();
  return { cols, rows, walls, decor, explored: new Set(), rng };
}

export const cellIndex = (maze, x, y) => y * maze.cols + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

export function openNeighbours(maze, x, y) {
  const w = maze.walls[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (w & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (inBounds(maze, nx, ny)) out.push([nx, ny]);
  }
  return out;
}

// BFS distance field from one cell; -1 where unreachable (never, in our mazes).
export function distanceField(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      const i = cellIndex(maze, nx, ny);
      if (dist[i] !== -1) continue;
      dist[i] = dist[cellIndex(maze, x, y)] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest cell path from a to b, inclusive of both ends.
export function findPath(maze, ax, ay, bx, by) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[ax, ay]];
  prev[cellIndex(maze, ax, ay)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === bx && y === by) break;
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      const i = cellIndex(maze, nx, ny);
      if (prev[i] !== -2) continue;
      prev[i] = cellIndex(maze, x, y);
      queue.push([nx, ny]);
    }
  }
  const path = [];
  let cur = cellIndex(maze, bx, by);
  if (prev[cur] === -2) return path;
  while (cur !== -1) {
    path.push([cur % maze.cols, Math.floor(cur / maze.cols)]);
    cur = prev[cur];
  }
  return path.reverse();
}

// Reveal cells around the keeper (line of sight is generous: lantern light
// spills through the hedge gaps) and return how many were newly seen.
export function revealAround(maze, cx, cy, radius = 2) {
  let fresh = 0;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!inBounds(maze, x, y)) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) > radius + 1) continue;
      const i = cellIndex(maze, x, y);
      if (!maze.explored.has(i)) { maze.explored.add(i); fresh++; }
    }
  }
  return fresh;
}
