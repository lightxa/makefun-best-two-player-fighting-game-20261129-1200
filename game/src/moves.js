// moves.js — resolves a fighter's named move into one concrete strike.
// The shared MOVES table in config.js is the base; each fighter's sheet
// overrides the numbers that make their kit feel different.

import { MOVES } from './config.js';

// Every move a fighter can throw, in the order the HUD lists them.
export const MOVE_KEYS = ['jab', 'sweep', 'heavy', 'lunge', 'special'];

// Merge the shared move with the fighter's own overrides.
export function resolveMove(fighterSheet, key) {
  const base = MOVES[key];
  const over = fighterSheet.moves[key] || {};
  return { ...base, ...over, key, label: fighterSheet.moveNames[key] || base.name };
}

// How long a strike takes from press to fully recovered, in frames.
export function moveTotalFrames(move) {
  return move.startup + move.active + move.recovery;
}

// Chip damage when the strike is blocked: a third of the clean hit,
// at least 1, so blocking forever still loses the round.
export function chipDamage(move) {
  return Math.max(1, Math.round(move.damage / 3));
}

// The rectangle a strike threatens while it is active, in arena space.
// The fighter's facing decides which side the box extends to. The box is
// anchored to the ground, not to the attacker's height: a low sweep must
// still catch a shorter opponent, and a tall fighter's jab must still
// reach a crouching one.
export function strikeBox(fighter, move) {
  const front = fighter.facing === 1
    ? fighter.x + fighter.sheet.width / 2
    : fighter.x - fighter.sheet.width / 2;
  const x0 = fighter.facing === 1 ? front : front - move.reach;
  const top = fighter.y - move.height - 30;
  return { x: x0, y: top, w: move.reach, h: move.height + 40 };
}

// True when two axis-aligned boxes overlap.
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
