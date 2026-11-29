// demo.js — a scripted bout that plays the real game with no human at
// the keyboard. The demo feeds the same input queue the players use, so
// every hit it lands went through the engine's own strike checks, and
// the screenshots it freezes on are renders of real combat, not poses.
// Event frames count from the moment the FIGHT phase begins; freeze
// frames count from the match start (the 140-frame intro included).

import { STATES } from './fighter.js';

// Each shot is a list of timed actions plus the fight frame to freeze on.
// Walk-toward behaviour between actions is automatic (see drive).
export const DEMO_SHOTS = {
  // Both fighters close in and BRINE lands Anchor Drop: the hero frame
  // is a heavy strike connecting, sparks flying, both bars full.
  cover: {
    freeze: 198,   // fight frame 58: the heavy is connecting, sparks fresh
    events: [
      { frame: 32, player: 0, action: 'heavy' },
    ],
  },
  // A full exchange that ends with BRINE's Storm Surge knocking EMBER
  // out: the frozen frame shows the K.O. banner and EMBER down.
  ko: {
    freeze: 756,   // fight frame 616: the K.O. banner is up, EMBER is down, sparks fresh
    events: [
      { frame: 30, player: 0, action: 'heavy' },
      { frame: 95, player: 1, action: 'jab' },
      { frame: 120, player: 0, action: 'sweep' },
      { frame: 165, player: 1, action: 'jab' },
      { frame: 190, player: 0, action: 'jab' },
      { frame: 215, player: 0, action: 'jab' },
      { frame: 250, player: 0, action: 'heavy' },
      { frame: 320, player: 1, action: 'jab' },
      { frame: 345, player: 0, action: 'sweep' },
      { frame: 395, player: 0, action: 'heavy' },
      { frame: 465, player: 0, action: 'jab' },
      { frame: 490, player: 0, action: 'jab' },
      { frame: 530, player: 0, action: 'sweep' },
      { frame: 590, player: 0, action: 'special' },
    ],
  },
  // Meter built by trading jabs, then BRINE's Storm Surge bursts across
  // the pier: the frozen frame is the special at full stretch.
  special: {
    freeze: 610,   // fight frame 470: the special is mid-burst, sparks fresh
    events: [
      { frame: 30, player: 0, action: 'jab' },
      { frame: 60, player: 1, action: 'jab' },
      { frame: 90, player: 0, action: 'jab' },
      { frame: 120, player: 1, action: 'jab' },
      { frame: 150, player: 0, action: 'jab' },
      { frame: 180, player: 1, action: 'jab' },
      { frame: 210, player: 0, action: 'jab' },
      { frame: 240, player: 1, action: 'jab' },
      { frame: 270, player: 0, action: 'jab' },
      { frame: 300, player: 1, action: 'jab' },
      { frame: 330, player: 0, action: 'jab' },
      { frame: 360, player: 1, action: 'jab' },
      { frame: 390, player: 0, action: 'jab' },
      { frame: 420, player: 1, action: 'jab' },
      { frame: 450, player: 0, action: 'special' },
    ],
  },
};

export class DemoDriver {
  constructor(shotName) {
    const shot = DEMO_SHOTS[shotName] || DEMO_SHOTS.cover;
    this.shotName = shotName;
    this.events = shot.events;
    this.freeze = shot.freeze;
    this.fired = new Set();
  }

  // Drive one frame of the bout. Fighters walk toward each other when
  // they are free; scripted actions fire on their frame.
  drive(engine, input, fightFrame) {
    const fighters = [engine.p1, engine.p2];
    for (let p = 0; p < 2; p++) {
      const me = fighters[p];
      const foe = fighters[1 - p];
      // Walk toward the opponent while free and standing.
      if (!me.busy && me.state !== STATES.JUMP && me.state !== STATES.BLOCK) {
        input.setVirtualWalk(p, me.x < foe.x ? 1 : -1);
        me.setState(STATES.WALK);
        me.walkCycle += 0.3;
      } else {
        input.setVirtualWalk(p, 0);
      }
    }
    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i];
      if (ev.frame === fightFrame && !this.fired.has(i)) {
        this.fired.add(i);
        input.queue(ev.player, ev.action);
      }
    }
  }
}
