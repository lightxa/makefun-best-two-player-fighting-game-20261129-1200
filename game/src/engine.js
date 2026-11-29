// engine.js — the match itself: phases, the round clock, hit resolution
// and everything a hit feels like (hitstop, sparks, shake, damage numbers).
// The engine owns no drawing and no keys; it only advances the fight.

import { ARENA, FIGHTERS, METER } from './config.js';
import { Fighter, STATES } from './fighter.js';
import { strikeBox, boxesOverlap } from './moves.js';

export const PHASES = {
  TITLE: 'title',       // attract screen; a demo bout plays behind it
  INTRO: 'intro',       // "ROUND 1" banner, fighters walk in
  FIGHT: 'fight',       // the clock runs, hits count
  ROUND_END: 'roundEnd',// "K.O." banner, then the next round
  MATCH_END: 'matchEnd',// winner screen, rematch offered
};

// A tiny seeded random so the demo bout and its sparks play out exactly
// the same way every time the page loads with the same seed.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// How close two fighters may stand: their hurtboxes just touching.
export function minBodyGap(a, b) {
  return (a.sheet.width + b.sheet.width) / 2 - 6;
}

export class Engine {
  constructor() {
    this.rng = makeRng(20261129);
    this.phase = PHASES.TITLE;
    this.phaseFrame = 0;
    this.round = 1;
    this.clockFrames = ARENA.roundSeconds * 60;
    this.hitstop = 0;          // frozen frames after a hit lands
    this.shake = 0;            // screen shake strength, decays per frame
    this.sparks = [];          // hit spark particles
    this.floaters = [];        // floating damage numbers
    this.banner = '';          // big centre text, '' when none
    this.bannerSub = '';
    this.bannerFrame = 0;
    this.winner = null;
    this.roundWinner = null;
    this.lastHit = null;       // {move, result, frame} of the latest landed hit
    this.frameCount = 0;       // total frames since the engine was built
    this.demo = false;         // a scripted bout is driving the inputs
    this.resetFighters();
  }

  resetFighters() {
    this.p1 = new Fighter(FIGHTERS.brine, 430, 1, 0);
    this.p2 = new Fighter(FIGHTERS.ember, 850, -1, 1);
  }

  // ---- match flow -----------------------------------------------------

  startMatch(demo = false) {
    this.demo = demo;
    this.resetFighters();
    this.round = 1;
    this.winner = null;
    this.startRound();
  }

  startRound() {
    this.p1.healForRound();
    this.p2.healForRound();
    this.p1.x = 430; this.p2.x = 850;
    this.p1.facing = 1; this.p2.facing = -1;
    this.clockFrames = ARENA.roundSeconds * 60;
    this.sparks = [];
    this.floaters = [];
    this.hitstop = 0;
    this.shake = 0;
    this.roundWinner = null;
    this.phase = PHASES.INTRO;
    this.phaseFrame = 0;
    this.setBanner(`ROUND ${this.round}`, 'first to two rounds takes the quay', 110);
  }

  setBanner(text, sub, frames) {
    this.banner = text;
    this.bannerSub = sub || '';
    this.bannerFrame = frames;
  }

  endRound(winner, reason) {
    this.roundWinner = winner;
    winner.roundsWon++;
    this.phase = PHASES.ROUND_END;
    this.phaseFrame = 0;
    const loser = winner === this.p1 ? this.p2 : this.p1;
    if (reason === 'ko') loser.setState(STATES.KO);
    this.setBanner(reason === 'ko' ? 'K.O.' : 'TIME UP',
      `${winner.sheet.name} takes round ${this.round}`, 150);
    if (winner.roundsWon >= ARENA.roundsToWin) {
      this.winner = winner;
    }
  }

  nextAfterRound() {
    if (this.winner) {
      this.phase = PHASES.MATCH_END;
      this.phaseFrame = 0;
      this.winner.setState(STATES.WIN);
      const loser = this.winner === this.p1 ? this.p2 : this.p1;
      loser.setState(STATES.KO);
      this.setBanner(`${this.winner.sheet.name} WINS THE QUAY`,
        `${this.winner.sheet.title} — click REMATCH or press Enter`, 99999);
    } else {
      this.round++;
      this.startRound();
    }
  }

  // ---- combat -----------------------------------------------------------

  // Called by the input layer when a player presses an attack key.
  // Returns true when a strike actually started.
  tryMove(fighter, key) {
    if (this.phase !== PHASES.FIGHT) return false;
    return fighter.startMove(key);
  }

  tryJump(fighter) {
    if (this.phase !== PHASES.FIGHT) return false;
    fighter.jump();
    return true;
  }

  // One strike connecting: resolve it, freeze the action for a beat,
  // throw sparks, and let the loser of the exchange know it.
  resolveHit(attacker, defender, move) {
    const result = defender.takeHit(move, attacker);
    const box = strikeBox(attacker, move);
    const hx = attacker.facing === 1 ? box.x + box.w : box.x;
    const hy = box.y + box.h / 2;
    this.hitstop = move.hitstop;
    this.shake = Math.max(this.shake, move.shake);
    this.spawnSparks(hx, hy, move, result === 'blocked');
    this.floaters.push({
      x: hx, y: hy - 30, text: result === 'blocked' ? 'BLOCK' : `-${move.damage}`,
      frame: 0, blocked: result === 'blocked',
    });
    this.lastHit = { move, result, frame: this.frameCount };
    if (defender.health <= 0) this.endRound(attacker, 'ko');
    return result;
  }

  spawnSparks(x, y, move, blocked) {
    const count = blocked ? 6 : 10 + move.damage;
    const color = blocked ? '#9fd8ff' : (move.key === 'special' ? '#ffe066' : '#ffd23f');
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const speed = 2 + this.rng() * (4 + move.damage / 3);
      this.sparks.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1,
        life: 14 + Math.floor(this.rng() * 12), frame: 0,
        size: 2 + this.rng() * 4, color,
      });
    }
  }

  // ---- per-frame update --------------------------------------------------

  update() {
    this.frameCount++;
    this.phaseFrame++;
    if (this.bannerFrame > 0) this.bannerFrame--;
    if (this.bannerFrame === 0) { this.banner = ''; this.bannerSub = ''; }

    // Hitstop freezes the fighters but not the particles, so a landed
    // hit reads as an impact instead of a blur.
    if (this.hitstop > 0) {
      this.hitstop--;
      this.updateParticles();
      return;
    }
    if (this.shake > 0) this.shake *= 0.86;

    // Fighters always face each other while both are standing.
    if (this.p1.state !== STATES.KO && this.p2.state !== STATES.KO) {
      this.p1.facing = this.p1.x < this.p2.x ? 1 : -1;
      this.p2.facing = this.p2.x < this.p1.x ? 1 : -1;
    }

    this.p1.update();
    this.p2.update();
    this.separateBodies();
    this.updateParticles();

    if (this.phase === PHASES.INTRO) {
      if (this.phaseFrame === 100) this.setBanner('FIGHT!', '', 40);
      if (this.phaseFrame >= 140) { this.phase = PHASES.FIGHT; this.phaseFrame = 0; }
      return;
    }

    if (this.phase === PHASES.FIGHT) {
      this.clockFrames--;
      this.checkActiveStrikes();
      if (this.clockFrames <= 0) {
        const winner = this.p1.health === this.p2.health
          ? (this.p1.meter >= this.p2.meter ? this.p1 : this.p2)
          : (this.p1.health > this.p2.health ? this.p1 : this.p2);
        this.endRound(winner, 'time');
      }
      return;
    }

    if (this.phase === PHASES.ROUND_END && this.phaseFrame >= 170) {
      this.nextAfterRound();
    }
  }

  // A strike lands during its active frames: one check per frame, and a
  // strike that already connected cannot hit twice.
  checkActiveStrikes() {
    for (const [attacker, defender] of [[this.p1, this.p2], [this.p2, this.p1]]) {
      if (attacker.state !== STATES.ATTACK || !attacker.move || attacker.moveDidHit) continue;
      const m = attacker.move;
      const inActive = attacker.stateFrame >= m.startup &&
        attacker.stateFrame < m.startup + m.active;
      if (!inActive) continue;
      if (boxesOverlap(strikeBox(attacker, m), defender.hurtBox)) {
        attacker.moveDidHit = true;
        this.resolveHit(attacker, defender, m);
      }
    }
  }

  // Fighters cannot stand inside each other: push them apart.
  separateBodies() {
    const minGap = minBodyGap(this.p1, this.p2);
    const gap = this.p2.x - this.p1.x;
    if (Math.abs(gap) < minGap && this.p1.state !== STATES.KO && this.p2.state !== STATES.KO) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.p1.x = Math.max(ARENA.leftWall, this.p1.x - push * dir);
      this.p2.x = Math.min(ARENA.rightWall, this.p2.x + push * dir);
    }
  }

  updateParticles() {
    for (const s of this.sparks) {
      s.frame++;
      s.x += s.vx; s.y += s.vy; s.vy += 0.25; s.vx *= 0.96;
    }
    this.sparks = this.sparks.filter((s) => s.frame < s.life && s.y < ARENA.groundY + 4);
    for (const f of this.floaters) f.frame++;
    this.floaters = this.floaters.filter((f) => f.frame < 55);
  }

  // Seconds left on the round clock, for the HUD.
  get clockSeconds() {
    return Math.max(0, Math.ceil(this.clockFrames / 60));
  }
}
