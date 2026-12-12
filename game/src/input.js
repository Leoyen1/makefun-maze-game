// Keyboard + mouse input. WASD/arrows glide the keeper; the mouse aims the
// lantern light and a click drops a waypoint the keeper walks to on its own.
export function createInput(canvas, toLogical) {
  const keys = new Set();
  const input = {
    mouseX: 640, mouseY: 400, mouseInMaze: false,
    clickQueue: [], pressedQueue: [],
    direction() {
      let x = 0, y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      return { x, y };
    },
  };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) input.pressedQueue.push(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouseX = p.x; input.mouseY = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouseX = p.x; input.mouseY = p.y;
    input.clickQueue.push(p);
  });
  return input;
}
