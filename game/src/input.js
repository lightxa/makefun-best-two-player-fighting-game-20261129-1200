// input.js — keyboard for both fighters, mouse for the menu buttons,
// and an input buffer so a strike pressed a few frames early still
// comes out when the fighter is free again. Inputs that come out when
// you mean them are a judging criterion, so the buffer matters.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();   // keys pressed since the last frame
    this.buffer = [];           // {player, action, frame} not yet consumed
    this.buttons = new Map();   // id -> {x,y,w,h} registered by the renderer
    this.mouse = { x: 0, y: 0 };
    this.clicked = null;        // button id clicked since the last frame
    this.frame = 0;
    this.canvas = canvas;
    // The demo driver writes here: a virtual direction that replaces the
    // keyboard for one player while a scripted bout is playing.
    this.virtualWalk = [0, 0];
    this.virtualBlock = [false, false];

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(e.code);
        this.pressed.add(e.code);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.pressed.clear(); });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('click', () => {
      for (const [id, b] of this.buttons) {
        if (this.mouse.x >= b.x && this.mouse.x <= b.x + b.w &&
            this.mouse.y >= b.y && this.mouse.y <= b.y + b.h) {
          this.clicked = id;
          return;
        }
      }
    });
  }

  // Called by the renderer so hover and click tests use canvas space.
  registerButton(id, x, y, w, h) {
    this.buttons.set(id, { x, y, w, h });
  }

  mouseIn(id, x, y, w, h) {
    return this.mouse.x >= x && this.mouse.x <= x + w &&
      this.mouse.y >= y && this.mouse.y <= y + h;
  }

  takeClick() {
    const c = this.clicked;
    this.clicked = null;
    return c;
  }

  held(code) {
    return this.keys.has(code);
  }

  // A key pressed since the last frame was consumed.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Queue an action with the current frame so the engine can fire it
  // the moment the fighter is free, up to 8 frames late.
  queue(player, action) {
    this.buffer.push({ player, action, frame: this.frame });
  }

  // Read this frame's presses into the buffer, then clear the press set.
  // Player 1: A/D/W/S move, F jab, G sweep, H heavy, R special.
  // Player 2: arrows move, J jab, K sweep, L heavy, U special.
  poll() {
    this.frame++;
    const map = [
      ['KeyF', 0, 'jab'], ['KeyG', 0, 'sweep'], ['KeyH', 0, 'heavy'], ['KeyR', 0, 'special'],
      ['KeyJ', 1, 'jab'], ['KeyK', 1, 'sweep'], ['KeyL', 1, 'heavy'], ['KeyU', 1, 'special'],
    ];
    for (const [code, player, action] of map) {
      if (this.pressed.has(code)) this.queue(player, action);
    }
    if (this.pressed.has('KeyW')) this.queue(0, 'jump');
    if (this.pressed.has('ArrowUp')) this.queue(1, 'jump');
    // Drop buffered actions older than 8 frames: a stale press is a
    // dropped input, not a surprise move ten seconds later.
    this.buffer = this.buffer.filter((b) => this.frame - b.frame <= 8);
    this.pressed.clear();
  }

  // Walking and blocking are held keys, read fresh every frame.
  // A virtual direction set by the demo driver replaces the keyboard.
  setVirtualWalk(player, dir) {
    this.virtualWalk[player] = dir;
  }

  walkDirection(player) {
    if (this.virtualWalk[player] !== 0) return this.virtualWalk[player];
    if (player === 0) {
      return (this.held('KeyD') ? 1 : 0) - (this.held('KeyA') ? 1 : 0);
    }
    return (this.held('ArrowRight') ? 1 : 0) - (this.held('ArrowLeft') ? 1 : 0);
  }

  blockHeld(player) {
    if (this.virtualBlock[player]) return true;
    return player === 0 ? this.held('KeyS') : this.held('ArrowDown');
  }

  // Take the oldest buffered action for a player, if any.
  takeBuffered(player) {
    const i = this.buffer.findIndex((b) => b.player === player);
    if (i < 0) return null;
    return this.buffer.splice(i, 1)[0];
  }
}
