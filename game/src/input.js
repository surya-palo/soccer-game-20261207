// Striker Showdown — input.js
// Keyboard and mouse state, nothing else. The game reads this each frame:
// held keys, just-pressed edges, and the mouse position over the canvas.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edges, consumed once per frame
    this.mouse = { x: 0, y: 0, inside: false };
    this.mouseClicked = false;
    this.canvas = canvas;
    this.onFirstGesture = null;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pressed.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) this.mouseClicked = true;
      if (this.onFirstGesture) this.onFirstGesture();
    });
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  // Movement vector from WASD or the arrow keys, normalized.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y -= 1;
    if (this.down('KeyS', 'ArrowDown')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  // Aim from the controlled player toward the mouse when it is over the
  // canvas, otherwise toward the opponent goal. Returns a unit vector.
  aimVector(fromX, fromY, goalX, goalY) {
    if (this.mouse.inside) {
      const dx = this.mouse.x - fromX;
      const dy = this.mouse.y - fromY;
      const len = Math.hypot(dx, dy);
      if (len > 8) return { x: dx / len, y: dy / len };
    }
    const dx = goalX - fromX;
    const dy = goalY - fromY;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  endFrame() {
    this.pressed.clear();
    this.mouseClicked = false;
  }
}
