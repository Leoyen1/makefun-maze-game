// Title, level-complete and finale overlays, drawn over the live maze so the
// labyrinth is always part of the picture. Buttons are plain rectangles the
// main loop hit-tests against mouse clicks.
import { VIEW_W, VIEW_H, LEVELS, LANTERNS_NEEDED, PALETTE as P } from './config.js';
import { roundRect, text, drawLanternIcon, fmtTime } from './render.js';

export function buttonsFor(world) {
  if (world.state === 'title') return [{ id: 'start', x: VIEW_W / 2 - 170, y: 566, w: 340, h: 68, label: '▶  ENTER THE MAZE' }];
  if (world.state === 'levelDone') return [{ id: 'next', x: VIEW_W / 2 - 190, y: 548, w: 380, h: 68, label: `▶  LEVEL ${world.level + 2}: ${LEVELS[world.level + 1].name.toUpperCase()}` }];
  if (world.state === 'complete') return [{ id: 'again', x: VIEW_W / 2 - 170, y: 566, w: 340, h: 68, label: '↻  WALK IT AGAIN' }];
  return [];
}

function panel(ctx, w, h) {
  const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(14,8,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(30,21,51,0.96)';
  roundRect(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,201,77,0.35)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x + 9, y + 9, w - 18, h - 18, 18); ctx.stroke();
  return { x, y };
}

function drawButtons(ctx, world, mouse) {
  for (const b of buttonsFor(world)) {
    const hover = mouse && mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
    ctx.fillStyle = hover ? '#ffb52e' : P.gold;
    roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.label.length > 24 ? 22 : 27, '#3a2400', 'center', 900);
  }
}

export function drawOverlay(ctx, world, mouse) {
  if (world.state === 'play') return;
  if (world.state === 'title') {
    const { y } = panel(ctx, 780, 560);
    drawLanternIcon(ctx, VIEW_W / 2 - 252, y + 92, 1.7, true, Math.sin(world.elapsed * 2.2) * 5);
    drawLanternIcon(ctx, VIEW_W / 2 + 252, y + 92, 1.7, true, Math.cos(world.elapsed * 2.2) * 5);
    text(ctx, 'EMBERWICK', VIEW_W / 2, y + 88, 76, P.goldBright, 'center', 900);
    text(ctx, "The Lantern Keeper's Maze", VIEW_W / 2, y + 142, 30, P.cream, 'center', 700);
    const lines = [
      'Dusk is falling on the shifting hedge labyrinth.',
      `Light ${LANTERNS_NEEDED} lost lanterns to unseal the exit gate,`,
      'then follow the green beacon home —',
      'but the wisps will steal your seconds if they catch you.',
    ];
    lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, y + 206 + i * 36, 24, '#e8dcff', 'center', 600));
    text(ctx, 'WASD / arrows walk · mouse aims your light · click to set a path', VIEW_W / 2, y + 376, 21, P.wisp, 'center', 700);
    text(ctx, `${LEVELS.length} levels · the maze grows, the wisps multiply`, VIEW_W / 2, y + 412, 21, '#b9a8d9', 'center', 600);
    drawButtons(ctx, world, mouse);
    text(ctx, 'or press Enter', VIEW_W / 2, 664, 19, '#b9a8d9', 'center', 600);
    return;
  }
  if (world.state === 'levelDone') {
    const spec = LEVELS[world.level];
    const { y } = panel(ctx, 720, 540);
    text(ctx, '★ LEVEL CLEAR ★', VIEW_W / 2, y + 76, 54, P.exit, 'center', 900);
    text(ctx, `${spec.name} — escaped at dusk`, VIEW_W / 2, y + 128, 26, P.cream, 'center', 700);
    const rows = [
      ['Time', `${fmtTime(world.time)}  (par ${fmtTime(spec.par)})`],
      ['Steps', String(world.steps)],
      ['Lanterns', `${LANTERNS_NEEDED} / ${LANTERNS_NEEDED} lit`],
      ['Level score', `+${world.levelScore}`],
      ['Total score', String(world.totalScore)],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, VIEW_W / 2 - 220, y + 196 + i * 44, 25, '#b9a8d9', 'left', 700);
      text(ctx, v, VIEW_W / 2 + 220, y + 196 + i * 44, 27, i >= 3 ? P.goldBright : '#ffffff', 'right', 900);
    });
    drawButtons(ctx, world, mouse);
    text(ctx, 'or press Enter', VIEW_W / 2, 644, 19, '#b9a8d9', 'center', 600);
    return;
  }
  if (world.state === 'complete') {
    const { y } = panel(ctx, 760, 540);
    drawLanternIcon(ctx, VIEW_W / 2, y + 84, 2, true, Math.sin(world.elapsed * 2.4) * 5);
    text(ctx, 'THE EMBER HEART IS LIT', VIEW_W / 2, y + 176, 48, P.goldBright, 'center', 900);
    text(ctx, 'Every lantern burns, every gate stands open.', VIEW_W / 2, y + 228, 26, P.cream, 'center', 700);
    text(ctx, 'The keeper walks home under a kind sky.', VIEW_W / 2, y + 266, 26, P.cream, 'center', 700);
    const rows = [
      ['Final score', String(world.totalScore)],
      ['Lanterns lit', String(world.stats.lanterns)],
      ['Wisp catches', String(world.stats.wispHits)],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, VIEW_W / 2 - 200, y + 336 + i * 42, 25, '#b9a8d9', 'left', 700);
      text(ctx, v, VIEW_W / 2 + 200, y + 336 + i * 42, 28, P.goldBright, 'right', 900);
    });
    drawButtons(ctx, world, mouse);
  }
}
