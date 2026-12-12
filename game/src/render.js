// Canvas rendering: dusk hedge maze with a following camera, glowing exit
// beacon, lantern pickups, wisps, big legible HUD and a fog-of-war minimap.
import { VIEW_W, VIEW_H, HUD_H, SIDE_W, MAZE_W, MAZE_H, CELL, LEVELS, LANTERNS_NEEDED, PALETTE as P } from './config.js';
import { cellIndex, N, E, S, W } from './maze.js';
import { lanternsHeld, gateOpen } from './world.js';

export const fmtTime = (t) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function cameraFor(world) {
  const maze = world.maze;
  const worldW = maze.cols * CELL, worldH = maze.rows * CELL;
  let camX = world.player.x - MAZE_W / 2;
  let camY = world.player.y - MAZE_H / 2;
  camX = worldW <= MAZE_W ? (worldW - MAZE_W) / 2 : Math.max(0, Math.min(worldW - MAZE_W, camX));
  camY = worldH <= MAZE_H ? (worldH - MAZE_H) / 2 : Math.max(0, Math.min(worldH - MAZE_H, camY));
  if (world.shakeT > 0) {
    camX += Math.sin(world.elapsed * 70) * 5 * world.shakeT;
    camY += Math.cos(world.elapsed * 63) * 5 * world.shakeT;
  }
  return { camX, camY };
}

function drawLanternIcon(ctx, x, y, scale, lit, bob = 0) {
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    glow.addColorStop(0, 'rgba(255,201,77,0.55)');
    glow.addColorStop(1, 'rgba(255,201,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -15, 6, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#3a2a18';
  roundRect(ctx, -11, -14, 22, 6, 2); ctx.fill();
  roundRect(ctx, -11, 12, 22, 6, 2); ctx.fill();
  ctx.fillStyle = lit ? P.gold : '#6b5a72';
  roundRect(ctx, -9, -8, 18, 20, 4); ctx.fill();
  ctx.fillStyle = lit ? '#fff6d8' : '#8d7d99';
  ctx.beginPath(); ctx.ellipse(0, 2, 4.5, 7, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(43,29,18,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(-9, 12); ctx.moveTo(9, -8); ctx.lineTo(9, 12); ctx.stroke();
  ctx.restore();
}

function drawExitGate(ctx, world, sx, sy) {
  const open = gateOpen(world);
  const t = world.elapsed;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  // Beacon beam shooting up so the gate reads from anywhere on screen.
  const beam = ctx.createLinearGradient(sx, sy - 260, sx, sy);
  const col = open ? '125,255,176' : '255,201,77';
  beam.addColorStop(0, `rgba(${col},0)`);
  beam.addColorStop(1, `rgba(${col},${0.34 + pulse * 0.2})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(sx - 9, sy); ctx.lineTo(sx - 26, sy - 260);
  ctx.lineTo(sx + 26, sy - 260); ctx.lineTo(sx + 9, sy);
  ctx.closePath(); ctx.fill();
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 92);
  glow.addColorStop(0, `rgba(${col},${0.5 + pulse * 0.25})`);
  glow.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, 92, 0, 6.29); ctx.fill();
  // Pulsing ground rings.
  ctx.strokeStyle = `rgba(${col},${0.75 - pulse * 0.35})`;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(sx, sy + 16, 26 + pulse * 16, 10 + pulse * 6, 0, 0, 6.29); ctx.stroke();
  // Stone arch.
  ctx.fillStyle = P.stone;
  roundRect(ctx, sx - 27, sy - 34, 13, 52, 5); ctx.fill();
  roundRect(ctx, sx + 14, sy - 34, 13, 52, 5); ctx.fill();
  ctx.fillStyle = P.stoneLight;
  roundRect(ctx, sx - 31, sy - 46, 62, 16, 7); ctx.fill();
  // Doorway light / sealed bars.
  ctx.fillStyle = open ? '#c9ffe0' : '#57436e';
  roundRect(ctx, sx - 14, sy - 30, 28, 48, 12); ctx.fill();
  if (!open) {
    ctx.strokeStyle = P.gold; ctx.lineWidth = 4;
    for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(sx + dx, sy - 28); ctx.lineTo(sx + dx, sy + 16); ctx.stroke(); }
    ctx.fillStyle = P.gold;
    ctx.beginPath(); ctx.arc(sx, sy - 4, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.arc(sx, sy - 6, 3, 0, 6.29); ctx.fill();
    ctx.fillRect(sx - 1.6, sy - 5, 3.2, 7);
  } else {
    ctx.fillStyle = P.exitDark;
    ctx.beginPath();
    ctx.moveTo(sx - 7, sy - 16); ctx.lineTo(sx + 8, sy - 2); ctx.lineTo(sx - 7, sy + 12);
    ctx.closePath(); ctx.fill();
  }
  // EXIT label with a dark backing so it survives shrinking.
  const label = open ? 'EXIT — OPEN!' : 'EXIT — SEALED';
  ctx.font = '800 21px Georgia, serif';
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = 'rgba(20,12,36,0.88)';
  roundRect(ctx, sx - w / 2, sy - 84, w, 32, 9); ctx.fill();
  ctx.strokeStyle = open ? P.exit : P.gold; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, label, sx, sy - 67, 21, open ? P.exit : P.goldBright, 'center', 800);
}

function drawKeeper(ctx, world, sx, sy) {
  const p = world.player;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.5 : Math.sin(world.elapsed * 2) * 1.2;
  const blink = p.invulnT > 0 && p.invulnT < 1.6 && Math.floor(world.elapsed * 14) % 2 === 0;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.14, 1.14);
  ctx.globalAlpha = blink ? 0.45 : 1;
  // Shadow.
  ctx.fillStyle = 'rgba(10,6,20,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 17, 17, 6.5, 0, 0, 6.29); ctx.fill();
  // Cloak.
  const sway = p.moving ? Math.sin(p.walkPhase) * 3 : 0;
  ctx.fillStyle = '#7a2e4f';
  ctx.beginPath();
  ctx.moveTo(0, -20 - bob);
  ctx.quadraticCurveTo(17, -8 - bob, 15 + sway, 17);
  ctx.quadraticCurveTo(0, 22, -15 + sway, 17);
  ctx.quadraticCurveTo(-17, -8 - bob, 0, -20 - bob);
  ctx.fill();
  ctx.fillStyle = '#93395f';
  ctx.beginPath();
  ctx.moveTo(0, -20 - bob);
  ctx.quadraticCurveTo(11, -6 - bob, 9 + sway, 16);
  ctx.quadraticCurveTo(0, 19, -9 + sway, 16);
  ctx.quadraticCurveTo(-11, -6 - bob, 0, -20 - bob);
  ctx.fill();
  // Face + hood.
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(0, -15 - bob, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#5c2140';
  ctx.beginPath(); ctx.arc(0, -18 - bob, 11.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-11.5, -19 - bob, 23, 4);
  ctx.fillStyle = P.ink;
  ctx.beginPath(); ctx.arc(-3.4 + p.face * 1.6, -14 - bob, 1.7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(3.4 + p.face * 1.6, -14 - bob, 1.7, 0, 6.29); ctx.fill();
  // Scarf.
  ctx.fillStyle = P.gold;
  roundRect(ctx, -8, -7 - bob, 16, 6, 3); ctx.fill();
  // Held lantern, swung toward the mouse aim.
  const lx = Math.cos(p.lightAngle) * 24, ly = Math.sin(p.lightAngle) * 15 + 2 - bob;
  ctx.strokeStyle = '#f2c99a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.face * 7, -2 - bob); ctx.lineTo(lx, ly - 12); ctx.stroke();
  drawLanternIcon(ctx, lx, ly, 0.85, true);
  ctx.restore();
}

function drawWisp(ctx, world, wisp, sx, sy) {
  const bob = Math.sin(wisp.phase) * 4;
  const glow = ctx.createRadialGradient(sx, sy + bob, 2, sx, sy + bob, 46);
  glow.addColorStop(0, wisp.chasing ? 'rgba(255,93,115,0.5)' : 'rgba(143,232,255,0.45)');
  glow.addColorStop(1, 'rgba(143,232,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy + bob, 46, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.fillStyle = wisp.chasing ? '#ffd3da' : P.wispCore;
  ctx.beginPath();
  ctx.moveTo(-13, 12);
  ctx.quadraticCurveTo(-16, -12, 0, -17);
  ctx.quadraticCurveTo(16, -12, 13, 12);
  for (let i = 0; i < 4; i++) {
    const x = 13 - i * 6.5;
    ctx.quadraticCurveTo(x - 3.2, 12 + Math.sin(wisp.phase * 2 + i) * 5 + 5, x - 6.5, 12);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = wisp.chasing ? '#c81e3a' : '#14607a';
  ctx.beginPath(); ctx.ellipse(-5, -4, 3, 4.6, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, -4, 3, 4.6, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 5, 3.4, 4.4, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  if (wisp.chasing) text(ctx, '!', sx, sy + bob - 34, 26, P.danger, 'center', 900);
}

function drawMaze(ctx, world) {
  const maze = world.maze;
  const { camX, camY } = cameraFor(world);
  const ox = -camX, oy = HUD_H - camY;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, HUD_H, MAZE_W, MAZE_H); ctx.clip();
  // Dusk backdrop beyond the maze.
  const bg = ctx.createLinearGradient(0, HUD_H, 0, VIEW_H);
  bg.addColorStop(0, P.skyTop); bg.addColorStop(1, P.skyBottom);
  ctx.fillStyle = bg; ctx.fillRect(0, HUD_H, MAZE_W, MAZE_H);
  const x0 = Math.max(0, Math.floor(camX / CELL)), x1 = Math.min(maze.cols - 1, Math.ceil((camX + MAZE_W) / CELL));
  const y0 = Math.max(0, Math.floor(camY / CELL)), y1 = Math.min(maze.rows - 1, Math.ceil((camY + MAZE_H) / CELL));
  // Floor tiles with pebbles and grass tufts from the decor seeds.
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = ox + x * CELL, py = oy + y * CELL;
    ctx.fillStyle = (x + y) % 2 ? P.floorA : P.floorB;
    ctx.fillRect(px, py, CELL, CELL);
    const d = cellIndex(maze, x, y) * 3;
    const explored = maze.explored.has(cellIndex(maze, x, y));
    if (explored) {
      ctx.fillStyle = 'rgba(255,243,214,0.07)';
      ctx.fillRect(px, py, CELL, CELL);
    }
    ctx.fillStyle = 'rgba(20,14,38,0.35)';
    ctx.beginPath();
    ctx.arc(px + 10 + maze.decor[d] * 38, py + 10 + maze.decor[d + 1] * 38, 2.4, 0, 6.29);
    ctx.arc(px + 8 + maze.decor[d + 2] * 42, py + 34 + maze.decor[d] * 16, 1.8, 0, 6.29);
    ctx.fill();
    if (maze.decor[d + 1] > 0.72) {
      ctx.strokeStyle = 'rgba(46,125,85,0.8)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      const gx = px + 12 + maze.decor[d] * 34, gy = py + 44;
      for (const lean of [-4, 0, 4]) {
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + lean, gy - 7, gx + lean * 1.6, gy - 12); ctx.stroke();
      }
    }
  }
  // Waypoint path dots.
  if (world.waypoint) {
    ctx.fillStyle = 'rgba(255,201,77,0.85)';
    for (const [cx, cy] of world.waypointPath) {
      ctx.beginPath();
      ctx.arc(ox + (cx + 0.5) * CELL, oy + (cy + 0.5) * CELL, 4, 0, 6.29);
      ctx.fill();
    }
    const wx = ox + world.waypoint.x, wy = oy + world.waypoint.y;
    ctx.strokeStyle = P.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx, wy, 13 + Math.sin(world.elapsed * 5) * 3, 0, 6.29); ctx.stroke();
    text(ctx, '✦', wx, wy, 18, P.goldBright, 'center', 900);
  }
  // Hedge walls: thick rounded strokes, dark base then leafy top.
  const segments = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const walls = maze.walls[cellIndex(maze, x, y)];
    const px = ox + x * CELL, py = oy + y * CELL;
    if (walls & N) segments.push([px, py, px + CELL, py]);
    if (walls & W) segments.push([px, py, px, py + CELL]);
    if (x === maze.cols - 1 && (walls & E)) segments.push([px + CELL, py, px + CELL, py + CELL]);
    if (y === maze.rows - 1 && (walls & S)) segments.push([px, py + CELL, px + CELL, py + CELL]);
  }
  ctx.lineCap = 'round';
  for (const [wdt, col] of [[19, P.hedgeDark], [14, P.hedge], [6, P.hedgeLight]]) {
    ctx.strokeStyle = col; ctx.lineWidth = wdt;
    ctx.beginPath();
    for (const [ax, ay, bx, by] of segments) { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
    ctx.stroke();
  }
  // Leaf sparkle on the hedges.
  ctx.fillStyle = 'rgba(140,230,170,0.5)';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = cellIndex(maze, x, y) * 3;
    if (maze.decor[d + 2] < 0.45) continue;
    const walls = maze.walls[cellIndex(maze, x, y)];
    const px = ox + x * CELL, py = oy + y * CELL;
    if (walls & N) { ctx.beginPath(); ctx.arc(px + 8 + maze.decor[d] * 42, py - 2, 3, 0, 6.29); ctx.fill(); }
    if (walls & W) { ctx.beginPath(); ctx.arc(px - 2, py + 8 + maze.decor[d + 1] * 42, 3, 0, 6.29); ctx.fill(); }
  }
  // Lantern pickups and the exit gate sit proud of the hedges so their
  // labels and beacon are never swallowed by a wall.
  for (const l of world.lanterns) {
    if (l.taken) continue;
    const sx = ox + l.x, sy = oy + l.y;
    if (sx < -60 || sy < HUD_H - 60 || sx > MAZE_W + 60 || sy > VIEW_H + 60) continue;
    const bob = Math.sin(world.elapsed * 2.4 + l.bob) * 4;
    ctx.fillStyle = 'rgba(10,6,20,0.35)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 20, 15, 5, 0, 0, 6.29); ctx.fill();
    drawLanternIcon(ctx, sx, sy, 1.3, true, bob);
    ctx.font = '800 15px Georgia, serif';
    const lw = ctx.measureText('LANTERN').width + 14;
    ctx.fillStyle = 'rgba(20,12,36,0.82)';
    roundRect(ctx, sx - lw / 2, sy + 27, lw, 22, 7); ctx.fill();
    text(ctx, 'LANTERN', sx, sy + 39, 15, P.goldBright, 'center', 800);
  }
  drawExitGate(ctx, world, ox + world.exit.x, oy + world.exit.y);
  // Wisps and keeper.
  for (const wisp of world.wisps) drawWisp(ctx, world, wisp, ox + wisp.x, oy + wisp.y);
  drawKeeper(ctx, world, ox + world.player.x, oy + world.player.y);
  // Lantern light: warm pool around the keeper, gentle dusk vignette.
  const px = ox + world.player.x, py = oy + world.player.y;
  const light = ctx.createRadialGradient(px, py, 60, px, py, 430);
  light.addColorStop(0, 'rgba(255,190,90,0.13)');
  light.addColorStop(0.55, 'rgba(20,12,40,0)');
  light.addColorStop(1, 'rgba(16,9,34,0.42)');
  ctx.fillStyle = light; ctx.fillRect(0, HUD_H, MAZE_W, MAZE_H);
  // Fireflies.
  ctx.fillStyle = 'rgba(255,233,168,0.8)';
  for (let i = 0; i < 26; i++) {
    const fx = ((i * 173 + world.elapsed * (9 + i % 5)) % (MAZE_W + 40)) - 20;
    const fy = HUD_H + ((i * 97) % MAZE_H) + Math.sin(world.elapsed * 1.7 + i * 2.1) * 12;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(world.elapsed * 1.3 + i));
    ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Off-screen exit arrow: always point home.
  const ex = ox + world.exit.x, ey = oy + world.exit.y;
  if (ex < 30 || ex > MAZE_W - 30 || ey < HUD_H + 30 || ey > VIEW_H - 30) {
    const ax = Math.max(46, Math.min(MAZE_W - 46, ex));
    const ay = Math.max(HUD_H + 46, Math.min(VIEW_H - 46, ey));
    const ang = Math.atan2(ey - ay, ex - ax);
    const cells = Math.abs(world.exit.cx - world.player.cellX) + Math.abs(world.exit.cy - world.player.cellY);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.fillStyle = 'rgba(20,12,36,0.88)';
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.fill();
    ctx.strokeStyle = gateOpen(world) ? P.exit : P.gold; ctx.lineWidth = 3; ctx.stroke();
    ctx.rotate(ang);
    ctx.fillStyle = gateOpen(world) ? P.exit : P.gold;
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-8, -11); ctx.lineTo(-2, 0); ctx.lineTo(-8, 11); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, `EXIT ${cells}`, ax, ay > VIEW_H - 120 ? ay - 50 : ay + 50, 17, gateOpen(world) ? P.exit : P.goldBright, 'center', 800);
  }
  if (world.flashT > 0) {
    ctx.fillStyle = `rgba(255,93,115,${world.flashT * 0.35})`;
    ctx.fillRect(0, HUD_H, MAZE_W, MAZE_H);
  }
  ctx.restore();
}

function drawMinimap(ctx, world, x, y, w, h) {
  const maze = world.maze;
  ctx.fillStyle = '#150e28';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  const pad = 12;
  const cw = (w - pad * 2) / maze.cols, ch = (h - pad * 2) / maze.rows;
  const cell = Math.min(cw, ch);
  const ox = x + (w - cell * maze.cols) / 2, oy = y + (h - cell * maze.rows) / 2;
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    const px = ox + cx * cell, py = oy + cy * cell;
    if (!maze.explored.has(cellIndex(maze, cx, cy))) {
      ctx.fillStyle = '#241842';
      ctx.fillRect(px, py, cell, cell);
      continue;
    }
    ctx.fillStyle = '#6a568f';
    ctx.fillRect(px, py, cell, cell);
    const walls = maze.walls[cellIndex(maze, cx, cy)];
    ctx.strokeStyle = '#1f4d3a'; ctx.lineWidth = Math.max(2, cell * 0.22); ctx.lineCap = 'round';
    ctx.beginPath();
    if (walls & N) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (walls & W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (cx === maze.cols - 1 && (walls & E)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (cy === maze.rows - 1 && (walls & S)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
  }
  // Exit star is always charted: the beacon can be seen over the hedge.
  const ex = ox + (world.exit.cx + 0.5) * cell, ey = oy + (world.exit.cy + 0.5) * cell;
  const pulse = 0.5 + 0.5 * Math.sin(world.elapsed * 3.2);
  ctx.fillStyle = `rgba(125,255,176,${0.35 + pulse * 0.3})`;
  ctx.beginPath(); ctx.arc(ex, ey, cell * (1.1 + pulse * 0.5), 0, 6.29); ctx.fill();
  text(ctx, '★', ex, ey + 1, Math.max(20, cell * 1.7), P.exit, 'center', 900);
  text(ctx, 'EXIT', ex, ey - cell * 1.15, 14, P.exit, 'center', 800);
  for (const l of world.lanterns) {
    if (l.taken || !maze.explored.has(cellIndex(maze, l.cx, l.cy))) continue;
    const lx = ox + (l.cx + 0.5) * cell, ly = oy + (l.cy + 0.5) * cell;
    ctx.fillStyle = P.gold;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-cell * 0.34, -cell * 0.34, cell * 0.68, cell * 0.68);
    ctx.restore();
  }
  for (const wisp of world.wisps) {
    const [wcx, wcy] = [Math.floor(wisp.x / CELL), Math.floor(wisp.y / CELL)];
    if (!maze.explored.has(cellIndex(maze, wcx, wcy))) continue;
    ctx.fillStyle = P.wisp;
    ctx.beginPath();
    ctx.arc(ox + (wisp.x / CELL) * cell, oy + (wisp.y / CELL) * cell, Math.max(3.5, cell * 0.3), 0, 6.29);
    ctx.fill();
  }
  const px = ox + (world.player.x / CELL) * cell, py = oy + (world.player.y / CELL) * cell;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(px, py, Math.max(6, cell * 0.52), 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c81e5a';
  ctx.beginPath(); ctx.arc(px, py, Math.max(4, cell * 0.36), 0, 6.29); ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function drawHud(ctx, world) {
  const spec = LEVELS[world.level];
  ctx.fillStyle = P.panel;
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = P.gold;
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  text(ctx, '🏮 EMBERWICK', 20, 37, 30, P.goldBright, 'left', 900);
  text(ctx, `LEVEL ${world.level + 1}/${LEVELS.length} · ${spec.name}`, 330, 37, 22, P.cream, 'left', 700);
  // Time / steps / par / score blocks, big enough to read at thumbnail size.
  const blocks = [
    ['TIME', fmtTime(world.time), world.time > spec.par ? P.danger : '#ffffff'],
    ['STEPS', String(world.steps), '#ffffff'],
    ['PAR', fmtTime(spec.par), P.cream],
    ['SCORE', String(world.totalScore), P.goldBright],
  ];
  let bx = 760;
  for (const [label, value, color] of blocks) {
    text(ctx, label, bx, 20, 15, '#b9a8d9', 'left', 800);
    text(ctx, value, bx, 48, 30, color, 'left', 900);
    bx += label === 'SCORE' ? 128 : 112;
  }
}

function drawSidebar(ctx, world) {
  const x = MAZE_W;
  ctx.fillStyle = '#1a1230';
  ctx.fillRect(x, HUD_H, SIDE_W, MAZE_H);
  ctx.fillStyle = P.panelEdge;
  ctx.fillRect(x, HUD_H, 3, MAZE_H);
  text(ctx, '🗺  LABYRINTH MAP', x + SIDE_W / 2, HUD_H + 30, 23, P.cream, 'center', 900);
  const exploredPct = Math.round((world.maze.explored.size / (world.maze.cols * world.maze.rows)) * 100);
  text(ctx, `${exploredPct}% explored · ★ = exit gate`, x + SIDE_W / 2, HUD_H + 58, 16, '#b9a8d9', 'center', 600);
  drawMinimap(ctx, world, x + 18, HUD_H + 74, SIDE_W - 36, 262);
  text(ctx, '● you    ◆ lantern    ● wisp', x + SIDE_W / 2, HUD_H + 356, 16, '#b9a8d9', 'center', 700);
  const held = lanternsHeld(world);
  const gy = HUD_H + 392;
  text(ctx, 'LANTERNS TO UNSEAL THE GATE', x + SIDE_W / 2, gy, 17, '#b9a8d9', 'center', 800);
  for (let i = 0; i < LANTERNS_NEEDED; i++) {
    drawLanternIcon(ctx, x + SIDE_W / 2 + (i - 1) * 74, gy + 52, 1.5, i < held);
  }
  text(ctx, `${held} / ${LANTERNS_NEEDED} lit`, x + SIDE_W / 2, gy + 102, 26, held >= LANTERNS_NEEDED ? P.exit : P.goldBright, 'center', 900);
  const open = gateOpen(world);
  ctx.fillStyle = open ? 'rgba(13,92,51,0.85)' : 'rgba(87,67,110,0.85)';
  roundRect(ctx, x + 34, gy + 124, SIDE_W - 68, 44, 11); ctx.fill();
  ctx.strokeStyle = open ? P.exit : P.gold; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, open ? '★ GATE OPEN — RUN!' : '🔒 GATE SEALED', x + SIDE_W / 2, gy + 147, 23, open ? '#d8ffe9' : P.goldBright, 'center', 900);
  text(ctx, 'WASD / arrows — walk', x + SIDE_W / 2, VIEW_H - 74, 18, P.cream, 'center', 600);
  text(ctx, 'Mouse aims light · click sets a path', x + SIDE_W / 2, VIEW_H - 46, 18, P.cream, 'center', 600);
  text(ctx, 'Wisps steal 5 seconds!', x + SIDE_W / 2, VIEW_H - 18, 18, P.wisp, 'center', 700);
}

export function drawWorld(ctx, world) {
  ctx.fillStyle = P.ink;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (!world.maze) return;
  drawMaze(ctx, world);
  drawSidebar(ctx, world);
  drawHud(ctx, world);
  // Message banner over the maze foot.
  if (world.messageT > 0 && world.message) {
    ctx.font = '800 25px Georgia, serif';
    const w = ctx.measureText(world.message).width + 44;
    const bx = (MAZE_W - w) / 2, by = VIEW_H - 66;
    ctx.fillStyle = 'rgba(20,12,36,0.9)';
    roundRect(ctx, bx, by, w, 48, 13); ctx.fill();
    ctx.strokeStyle = P.gold; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, world.message, MAZE_W / 2, by + 25, 25, P.goldBright, 'center', 800);
  }
}

export { roundRect, text, drawLanternIcon };
