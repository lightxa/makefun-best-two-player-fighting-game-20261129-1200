// fighter.js — one fighter: position, health, meter and the state machine
// that turns button presses into motion. A fighter is always in exactly
// one state, and every state has a fixed length, so a move that is thrown
// can always be punished and a blocked move can always be answered.

import { ARENA, PHYSICS } from './config.js';
import { resolveMove, moveTotalFrames } from './moves.js';

export const STATES = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  ATTACK: 'attack',
  BLOCK: 'block',
  HIT: 'hit',        // reeling from a clean hit
  BLOCKSTUN: 'blockstun',
  KO: 'ko',          // down for the round
  WIN: 'win',        // victory pose at the end of a match
};

export class Fighter {
  constructor(sheet, x, facing, side) {
    this.sheet = sheet;
    this.side = side;                 // 0 = left player, 1 = right player
    this.x = x;                       // feet position, arena space
    this.y = ARENA.groundY;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;             // 1 = faces right, -1 = faces left
    this.state = STATES.IDLE;
    this.stateFrame = 0;              // frames spent in this state
    this.health = 100;
    this.meter = 0;
    this.roundsWon = 0;
    this.move = null;                 // the strike currently being thrown
    this.moveDidHit = false;          // so one strike lands at most once
    this.walkCycle = 0;               // drives the walk animation
    this.lastDamage = 0;              // damage number shown by the renderer
    this.lastDamageFrame = -999;
    this.flashFrame = -999;           // white flash on a clean hit
    this.blocking = false;            // holding block this frame
    this.jumpHeld = false;
  }

  // ---- state helpers -------------------------------------------------

  setState(state) {
    this.state = state;
    this.stateFrame = 0;
    if (state !== STATES.ATTACK) this.move = null;
  }

  get busy() {
    // A busy fighter cannot start a new action: their move is still
    // playing out, or they are reeling, or the round is over for them.
    return this.state === STATES.ATTACK || this.state === STATES.HIT ||
      this.state === STATES.BLOCKSTUN || this.state === STATES.KO ||
      this.state === STATES.WIN;
  }

  get airborne() {
    return this.y < ARENA.groundY || this.vy !== 0;
  }

  get hurtBox() {
    const crouch = this.state === STATES.BLOCK ? 0.82 : 1;
    return {
      x: this.x - this.sheet.width / 2,
      y: this.y - this.sheet.height * crouch,
      w: this.sheet.width,
      h: this.sheet.height * crouch,
    };
  }

  // ---- actions -------------------------------------------------------

  // Start a strike. Returns false when the fighter cannot act (busy,
  // airborne, or the special with an empty meter).
  startMove(key) {
    if (this.busy || this.airborne) return false;
    const move = resolveMove(this.sheet, key);
    if (key === 'special' && this.meter < 100) return false;
    if (key === 'special') this.meter = 0;
    this.move = move;
    this.moveDidHit = false;
    this.setState(STATES.ATTACK);
    // A lunge carries the fighter forward through its startup.
    if (key === 'lunge') this.vx = this.facing * (move.lungeSpeed || 11);
    return true;
  }

  startBlock() {
    if (this.busy || this.airborne) return;
    this.blocking = true;
    this.setState(STATES.BLOCK);
  }

  endBlock() {
    this.blocking = false;
    if (this.state === STATES.BLOCK) this.setState(STATES.IDLE);
  }

  jump() {
    if (this.busy || this.airborne) return;
    this.vy = PHYSICS.jumpVelocity;
    this.setState(STATES.JUMP);
  }

  // ---- damage ----------------------------------------------------------

  // Take a strike. Returns 'hit' or 'blocked'. A blocked strike chips
  // a little health and pushes the defender back; a clean one hurts,
  // builds the attacker's meter and leaves the defender reeling.
  takeHit(move, attacker) {
    const blocked = this.state === STATES.BLOCK || this.blocking;
    if (blocked) {
      const chip = Math.max(1, Math.round(move.damage / 3));
      this.health = Math.max(0, this.health - chip);
      this.meter = Math.min(100, this.meter + 4);
      this.setState(STATES.BLOCKSTUN);
      this.vx = -this.facing * PHYSICS.pushback;
      this.showDamage(chip, true);
      return 'blocked';
    }
    this.health = Math.max(0, this.health - move.damage);
    this.meter = Math.min(100, this.meter + 7);
    attacker.meter = Math.min(100, attacker.meter + 9);
    this.stunFrames = 12 + Math.round(move.damage / 2); // harder hits reel longer
    this.setState(STATES.HIT);
    this.vx = -this.facing * PHYSICS.knockback;
    this.flashFrame = this.stateFrame;
    this.showDamage(move.damage, false);
    if (this.health <= 0) this.setState(STATES.KO);
    return 'hit';
  }

  showDamage(amount, blocked) {
    this.lastDamage = amount;
    this.lastDamageFrame = 0;
    this.lastDamageBlocked = blocked;
  }

  healForRound() {
    this.health = 100;
    this.meter = Math.min(this.meter, 50); // keep half a bar between rounds
    this.vx = 0;
    this.vy = 0;
    this.y = ARENA.groundY;
    this.setState(STATES.IDLE);
  }

  // ---- per-frame update ------------------------------------------------

  update() {
    this.stateFrame++;
    this.lastDamageFrame++;
    if (this.state === STATES.KO || this.state === STATES.WIN) return;

    // Attack timeline: startup, active, recovery, then free again.
    if (this.state === STATES.ATTACK && this.move) {
      const total = moveTotalFrames(this.move);
      if (this.move.key === 'lunge' && this.stateFrame <= this.move.startup) {
        this.x += this.vx;
      } else {
        this.vx = 0;
      }
      if (this.stateFrame >= total) this.setState(STATES.IDLE);
    }

    // Hitstun lasts a fixed number of frames, scaled by how hard the
    // strike was, so a heavy hit is a real opening.
    if (this.state === STATES.HIT) {
      if (this.stateFrame >= (this.stunFrames || 16)) this.setState(STATES.IDLE);
    }
    if (this.state === STATES.BLOCKSTUN && this.stateFrame >= 9) {
      this.setState(STATES.IDLE);
    }

    // Gravity and landing.
    if (this.airborne || this.vy !== 0) {
      this.vy += PHYSICS.gravity;
      this.y += this.vy;
      if (this.y >= ARENA.groundY) {
        this.y = ARENA.groundY;
        this.vy = 0;
        if (this.state === STATES.JUMP) this.setState(STATES.IDLE);
      }
    }

    // Friction on the ground, then clamp inside the arena.
    if (!this.airborne) this.vx *= 0.6;
    this.x += this.vx;
    if (this.x < ARENA.leftWall) this.x = ARENA.leftWall;
    if (this.x > ARENA.rightWall) this.x = ARENA.rightWall;
  }

  // The pose the renderer draws: a single word that picks a silhouette.
  pose() {
    if (this.state === STATES.KO) return 'down';
    if (this.state === STATES.WIN) return 'win';
    if (this.state === STATES.ATTACK && this.move) {
      if (this.stateFrame < this.move.startup) return `windup-${this.move.key}`;
      if (this.stateFrame < this.move.startup + this.move.active) return `strike-${this.move.key}`;
      return `recover-${this.move.key}`;
    }
    if (this.state === STATES.HIT) return 'hurt';
    if (this.state === STATES.BLOCK || this.state === STATES.BLOCKSTUN) return 'block';
    if (this.state === STATES.JUMP) return 'jump';
    if (this.state === STATES.WALK) return 'walk';
    return 'idle';
  }
}
