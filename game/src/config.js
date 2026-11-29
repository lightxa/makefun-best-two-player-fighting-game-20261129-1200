// config.js — every number that tunes EMBER QUAY lives here, so a balance
// change is one edit in one file and never a hunt through the engine.

export const ARENA = {
  width: 1280,
  height: 720,
  groundY: 592,          // the pier deck fighters stand on
  leftWall: 70,          // fighters cannot walk past these
  rightWall: 1210,
  roundSeconds: 60,      // clock per round
  roundsToWin: 2,        // best of three
};

export const PHYSICS = {
  gravity: 0.9,          // pixels per frame squared, falling
  jumpVelocity: -16.5,   // upward speed on jump
  walkSpeed: 4.6,        // pixels per frame walking
  pushback: 2.2,         // how far a blocked hit shoves the defender
  knockback: 7.5,        // how far a clean hit shoves the defender
  cornerPush: 1.6,       // shove the attacker back when the defender is cornered
};

export const METER = {
  max: 100,
  gainOnHit: 9,          // meter earned for landing a hit
  gainOnHurt: 7,         // meter earned for taking a hit
  gainOnBlock: 4,        // meter earned for blocking a hit
  specialCost: 100,      // a full bar buys the special
};

// A move is one entry of a fighter's kit. Frames are 60fps ticks.
//   reach: how far in front of the fighter the strike lands
//   damage: health lost on a clean hit (chip is a third of this when blocked)
//   startup / active / recovery: the three beats of every strike; a slow
//   move hits harder but leaves its user open longer, which is the read.
export const MOVES = {
  jab:    { name: 'Jab',    startup: 5,  active: 4, recovery: 9,  reach: 62,  height: 46, damage: 5,  hitstop: 3, shake: 0, meter: 0 },
  sweep:  { name: 'Sweep',  startup: 11, active: 5, recovery: 17, reach: 92,  height: 34, damage: 8,  hitstop: 4, shake: 2, meter: 0 },
  heavy:  { name: 'Heavy',  startup: 19, active: 5, recovery: 27, reach: 104, height: 58, damage: 14, hitstop: 6, shake: 5, meter: 0 },
  lunge:  { name: 'Lunge',  startup: 13, active: 6, recovery: 20, reach: 66,  height: 50, damage: 10, hitstop: 5, shake: 3, meter: 0, lungeSpeed: 13 },
  special:{ name: 'Special',startup: 16, active: 8, recovery: 30, reach: 150, height: 70, damage: 22, hitstop: 9, shake: 9, meter: 100 },
};

// Fighter sheets. BRINE is tall and long-limbed with a gaff hook: his
// strikes reach further but recover slower. EMBER is short and stocky with
// a furnace hammer: she hits harder up close and recovers faster. The
// match-up is a range game against a speed game, and the player who reads
// the other's range wins the round.
export const FIGHTERS = {
  brine: {
    id: 'brine',
    name: 'BRINE',
    title: 'Harbormaster of Ember Quay',
    color: '#2fd6c8',       // teal
    dark: '#0f6f66',
    accent: '#bff5ee',
    height: 168,            // standing height in pixels
    width: 52,
    walk: 4.2,
    // per-move tuning on top of the shared MOVES table
    moves: {
      jab:    { reach: 74, damage: 5,  startup: 6,  recovery: 10 },
      sweep:  { reach: 104, damage: 8, startup: 12, recovery: 18 },
      heavy:  { reach: 118, damage: 14, startup: 21, recovery: 29 },
      lunge:  { reach: 70, damage: 10, startup: 14, recovery: 21, lungeSpeed: 12 },
      special:{ reach: 158, damage: 22, startup: 17, recovery: 31 },
    },
    moveNames: {
      jab: 'Gaff Tap', sweep: 'Tide Sweep', heavy: 'Anchor Drop',
      lunge: 'Harbor Rush', special: 'Storm Surge',
    },
  },
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Stoker of the Furnace Barges',
    color: '#ff7a2f',       // furnace orange
    dark: '#a83c08',
    accent: '#ffd9b0',
    height: 138,
    width: 62,
    walk: 5.0,
    moves: {
      jab:    { reach: 56, damage: 6,  startup: 4,  recovery: 8 },
      sweep:  { reach: 84, damage: 9,  startup: 10, recovery: 16 },
      heavy:  { reach: 88, damage: 16, startup: 18, recovery: 26 },
      lunge:  { reach: 60, damage: 11, startup: 12, recovery: 19, lungeSpeed: 14 },
      special:{ reach: 128, damage: 24, startup: 15, recovery: 29 },
    },
    moveNames: {
      jab: 'Spark Punch', sweep: 'Coal Kick', heavy: 'Furnace Slam',
      lunge: 'Bellows Charge', special: 'Molten Burst',
    },
  },
};

export const STAGE = {
  name: 'EMBER QUAY',
  subtitle: 'Pier Nine at dusk — the last ferry has gone',
  skyTop: '#2b1745',
  skyMid: '#7a2e4d',
  skyLow: '#e2703a',
  sea: '#1d2f4d',
  deck: '#4a3223',
  deckEdge: '#6b4a2f',
};
