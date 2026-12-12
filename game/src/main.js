// Emberwick entry point: canvas scaling, the game loop, state transitions,
// click handling (buttons + waypoint) and sound-event routing.
import { VIEW_W, VIEW_H, HUD_H, MAZE_W, LEVELS } from './config.js';
import { createWorld, startLevel, updateWorld, setWaypoint, gateOpen } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld, cameraFor } from './render.js';
import { drawOverlay, buttonsFor } from './ui.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const world = createWorld(seed);
const audio = createAudio();

// Logical 1280x800 stage, letterboxed into whatever window we are given.
let scale = 1, offsetX = 0, offsetY = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  offsetX = (canvas.width - VIEW_W * scale) / 2;
  offsetY = (canvas.height - VIEW_H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

const input = createInput(canvas, (clientX, clientY) => {
  const rect = canvas.getBoundingClientRect();
  const px = (clientX - rect.left) * (canvas.width / rect.width);
  const py = (clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
});

function announce(msg) { if (status) status.textContent = msg; }

function beginRun() {
  world.totalScore = 0;
  world.stats = { lanterns: 0, wispHits: 0 };
  startLevel(world, 0);
  announce(`Level 1: ${LEVELS[0].name}. Gather three lanterns to unseal the gate.`);
}

// Start on the title over a live level-1 maze; staged shots jump straight in.
startLevel(world, 0);
world.state = 'title';
const shot = params.get('shot');
if (shot) stageShot(world, shot);

function handleClick(p) {
  audio.unlock();
  for (const b of buttonsFor(world)) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      audio.click();
      if (b.id === 'start' || b.id === 'again') beginRun();
      else if (b.id === 'next') {
        startLevel(world, world.level + 1);
        announce(`Level ${world.level + 1}: ${LEVELS[world.level].name}.`);
      }
      return;
    }
  }
  if (world.state === 'play' && p.x < MAZE_W && p.y > HUD_H) {
    const { camX, camY } = cameraFor(world);
    if (setWaypoint(world, p.x + camX, p.y - HUD_H + camY)) audio.click();
  }
}

function handleKey(k) {
  if (k === 'enter' || k === ' ') {
    audio.unlock();
    if (world.state === 'title' || world.state === 'complete') beginRun();
    else if (world.state === 'levelDone') startLevel(world, world.level + 1);
  }
  if (k === 'r' && world.state === 'play') {
    startLevel(world, world.level);
    announce('Level restarted.');
  }
  if (k === 'm') audio.unlock();
}

const SOUND_FOR = {
  step: () => audio.step(),
  pickup: () => audio.pickup(),
  gateOpen: () => { audio.pickup(); audio.gateOpen(); },
  sealed: () => audio.sealed(),
  wispHit: () => audio.wispHit(),
  levelDone: () => audio.levelDone(),
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  while (input.clickQueue.length) handleClick(input.clickQueue.shift());
  while (input.pressedQueue.length) handleKey(input.pressedQueue.shift());

  // Mouse aim: the lantern swings toward the cursor inside the maze view.
  let aim = null;
  if (world.state === 'play' && world.player) {
    const { camX, camY } = cameraFor(world);
    const sx = world.player.x - camX, sy = HUD_H + world.player.y - camY;
    if (Math.hypot(input.mouseX - sx, input.mouseY - sy) > 24) {
      aim = Math.atan2(input.mouseY - sy, input.mouseX - sx);
    }
  }
  const events = [];
  updateWorld(world, dt, input.direction(), aim, events);
  for (const e of events) if (SOUND_FOR[e]) SOUND_FOR[e]();
  if (world.state === 'play' && gateOpen(world)) {
    const d = Math.hypot(world.player.x - world.exit.x, world.player.y - world.exit.y);
    audio.setGateHum(Math.max(0, 1 - d / 620));
  } else audio.setGateHum(0);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#141021';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  drawWorld(ctx, world);
  drawOverlay(ctx, world, { x: input.mouseX, y: input.mouseY });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing; harmless in normal play.
window.__emberwick = { world, startLevel, setWaypoint };
