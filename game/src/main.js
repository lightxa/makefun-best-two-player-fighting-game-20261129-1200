// main.js — the bootstrap: reads the URL, owns the frame loop, and
// translates player input (keyboard, mouse, or the scripted demo) into
// engine calls. No game rules live here; the engine owns those.

import { Engine, PHASES, minBodyGap } from './engine.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { DemoDriver, DEMO_SHOTS } from './demo.js';
import { STATES } from './fighter.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const freezeAt = params.has('freeze') ? Number(params.get('freeze')) : null;

const canvas = document.getElementById('game');
const engine = new Engine();
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();

let demo = null;
let fightFrame = -1;      // frames since FIGHT began (-1 before it)
let demoFrame = -1;       // frames since the match started (intro included)
let frozen = false;
let prevPhase = engine.phase;
let prevHealth = [100, 100];
let lastHitSeen = -1;

// A ?shot= URL starts a scripted bout at once and freezes it on the
// frame the shot asks for, so a screenshot is a render of real combat.
if (shotName && DEMO_SHOTS[shotName]) {
  demo = new DemoDriver(shotName);
  engine.startMatch(true);
} else if (shotName === 'title') {
  engine.phase = PHASES.TITLE;
}

function applyPlayerInput(player, fighter, opponent) {
  if (engine.phase !== PHASES.FIGHT) return;
  // Walking: a held direction moves the fighter while they are free,
  // but never through the opponent: the walk stops at body contact.
  const dir = input.walkDirection(player);
  if (!fighter.busy && fighter.state !== STATES.JUMP && dir !== 0) {
    let nextX = fighter.x + dir * fighter.sheet.walk;
    const gap = minBodyGap(fighter, opponent);
    if (fighter.x < opponent.x) nextX = Math.min(nextX, opponent.x - gap);
    else nextX = Math.max(nextX, opponent.x + gap);
    fighter.x = nextX;
    if (fighter.state !== STATES.WALK) fighter.setState(STATES.WALK);
    fighter.walkCycle += 0.32;
  } else if (fighter.state === STATES.WALK && dir === 0) {
    fighter.setState(STATES.IDLE);
  }
  // Blocking: held key, released the moment the key lifts.
  if (input.blockHeld(player)) {
    if (!fighter.busy && fighter.state !== STATES.BLOCK) fighter.startBlock();
  } else if (fighter.state === STATES.BLOCK) {
    fighter.endBlock();
  }
  // Buffered strikes and jumps fire the moment the fighter is free.
  const buffered = input.takeBuffered(player);
  if (buffered) {
    if (buffered.action === 'jump') engine.tryJump(fighter);
    else if (engine.tryMove(fighter, buffered.action)) sounds.whiff();
  }
}

function playHitSounds() {
  const fighters = [engine.p1, engine.p2];
  for (let i = 0; i < 2; i++) {
    if (fighters[i].health < prevHealth[i] && engine.lastHit && engine.lastHit.frame !== lastHitSeen) {
      lastHitSeen = engine.lastHit.frame;
      const move = engine.lastHit.move;
      if (engine.lastHit.result === 'blocked') sounds.block();
      else if (move.key === 'special') sounds.specialHit();
      else if (move.key === 'heavy') sounds.heavyHit();
      else sounds.hit();
    }
    prevHealth[i] = fighters[i].health;
  }
  if (engine.phase !== prevPhase) {
    if (engine.phase === PHASES.FIGHT) sounds.bell();
    if (engine.phase === PHASES.ROUND_END) sounds.ko();
    prevPhase = engine.phase;
  }
}

function handleClicks() {
  const clicked = input.takeClick();
  if (clicked) sounds.unlock();
  if (clicked === 'start') engine.startMatch(false);
  if (clicked === 'demo') engine.startMatch(true);
  if (clicked === 'rematch') engine.startMatch(false);
  // Enter also starts or rematches, for the keyboard-only player.
  if (input.wasPressed('Enter')) {
    sounds.unlock();
    if (engine.phase === PHASES.TITLE) engine.startMatch(false);
    else if (engine.phase === PHASES.MATCH_END) engine.startMatch(false);
  }
  if (input.wasPressed('KeyM')) sounds.toggleMute();
}

function frame() {
  input.poll();
  handleClicks();

  const freezeFrame = freezeAt !== null ? freezeAt : (demo ? demo.freeze : null);
  if (!frozen) {
    stepFrame();
    // Freeze counts demo frames (intro included), so a KO frozen after
    // the round ends still stops inside the K.O. banner.
    if (freezeFrame !== null && demoFrame >= freezeFrame) {
      frozen = true;
    }
    // A demo bout that ends its round restarts itself, so the title
    // screen always has a live fight behind it.
    if (demo && engine.phase === PHASES.MATCH_END) {
      engine.startMatch(true);
      fightFrame = -1;
      demoFrame = -1;
    }
  }
  renderer.draw(engine, input);
  requestAnimationFrame(frame);
}

// One frame of the whole game: demo driving, player input, engine.
function stepFrame() {
  if (demo) demoFrame++;
  if (engine.phase === PHASES.FIGHT) {
    fightFrame++;
    if (demo) demo.drive(engine, input, fightFrame);
  }
  applyPlayerInput(0, engine.p1, engine.p2);
  applyPlayerInput(1, engine.p2, engine.p1);
  engine.update();
  playHitSounds();
}

// A ?shot= run steps the bout synchronously to its freeze frame before
// the first paint, so a headless screenshot shows the staged moment
// instead of depending on how fast the browser ticks animation frames.
if (demo) {
  const target = freezeAt !== null ? freezeAt : demo.freeze;
  while (demoFrame < target) stepFrame();
  frozen = true;
}

// Exposed for headless play-testing: the page's own state, read-only
// through the console, never sent anywhere.
window.__emberQuay = { engine, input, sounds };
requestAnimationFrame(frame);
