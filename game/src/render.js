// render.js — everything the player sees, drawn on one canvas.
// The stage is a dock at dusk; the fighters are vector silhouettes with
// distinct builds and weapons, so each reads at a glance even shrunk.

import { ARENA, STAGE } from './config.js';
import { STATES } from './fighter.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
  }

  draw(engine, input) {
    const ctx = this.ctx;
    this.time++;
    ctx.save();
    // Screen shake: a few pixels of offset that decay in the engine.
    if (engine.shake > 0.4) {
      ctx.translate((Math.random() - 0.5) * engine.shake, (Math.random() - 0.5) * engine.shake);
    }
    this.drawStage(ctx, engine);
    if (engine.phase !== 'title') {
      this.drawFighter(ctx, engine.p2);
      this.drawFighter(ctx, engine.p1);
      this.drawSparks(ctx, engine);
      this.drawFloaters(ctx, engine);
      this.drawHud(ctx, engine);
      this.drawBanner(ctx, engine);
      if (engine.phase === 'matchEnd') this.drawWinnerPanel(ctx, engine, input);
    } else {
      this.drawFighter(ctx, engine.p2);
      this.drawFighter(ctx, engine.p1);
      this.drawSparks(ctx, engine);
      this.drawTitle(ctx, engine, input);
    }
    ctx.restore();
  }

  // ---- the stage ---------------------------------------------------------

  drawStage(ctx, engine) {
    // Dusk sky, sun low over the harbour.
    const sky = ctx.createLinearGradient(0, 0, 0, 460);
    sky.addColorStop(0, STAGE.skyTop);
    sky.addColorStop(0.55, STAGE.skyMid);
    sky.addColorStop(1, STAGE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1280, 460);
    // Sun.
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(1010, 330, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,179,71,0.25)';
    ctx.beginPath(); ctx.arc(1010, 330, 84, 0, Math.PI * 2); ctx.fill();
    // Cranes and warehouse roofs on the far shore.
    ctx.fillStyle = '#241633';
    ctx.fillRect(0, 380, 1280, 80);
    ctx.fillRect(120, 300, 26, 84); ctx.fillRect(120, 300, 150, 14);
    ctx.fillRect(560, 330, 20, 54); ctx.fillRect(560, 330, 110, 12);
    ctx.fillRect(1120, 320, 22, 64); ctx.fillRect(1080, 320, 96, 12);
    // Moored barges with lantern light.
    ctx.fillStyle = '#1a1030';
    ctx.fillRect(180, 420, 220, 26); ctx.fillRect(760, 428, 260, 22);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillRect(210, 404, 8, 16); ctx.fillRect(800, 412, 8, 16); ctx.fillRect(960, 412, 8, 16);
    // The sea, with a sun glitter path.
    ctx.fillStyle = STAGE.sea;
    ctx.fillRect(0, 446, 1280, 146);
    ctx.fillStyle = 'rgba(255,179,71,0.35)';
    for (let i = 0; i < 9; i++) {
      const w = 60 + i * 14;
      ctx.fillRect(1010 - w / 2, 452 + i * 15, w, 3);
    }
    // The pier deck.
    ctx.fillStyle = STAGE.deck;
    ctx.fillRect(0, ARENA.groundY, 1280, 128);
    ctx.fillStyle = STAGE.deckEdge;
    ctx.fillRect(0, ARENA.groundY, 1280, 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 1280; x += 96) {
      ctx.beginPath(); ctx.moveTo(x, ARENA.groundY + 8); ctx.lineTo(x, 720); ctx.stroke();
    }
    // Rope bollards at the deck ends.
    ctx.fillStyle = '#2c1f14';
    ctx.fillRect(46, ARENA.groundY - 26, 16, 26);
    ctx.fillRect(1218, ARENA.groundY - 26, 16, 26);
  }

  // ---- the fighters --------------------------------------------------------

  drawFighter(ctx, f) {
    const s = f.sheet;
    const pose = f.pose();
    const dir = f.facing;
    const h = s.height;
    const bob = f.state === STATES.IDLE ? Math.sin(this.time / 22 + f.side * 2) * 2 : 0;
    const x = f.x;
    const feetY = f.y + bob * (pose === 'idle' ? 1 : 0);

    ctx.save();
    ctx.translate(x, feetY);
    ctx.scale(dir, 1);

    // Shadow on the deck.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, s.width * 0.62, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pose === 'down') {
      this.drawDown(ctx, f, s);
      ctx.restore();
      return;
    }

    // Pose numbers: lean, crouch, arm reach and weapon angle.
    let lean = 0, crouch = 0, reach = 0, weaponAngle = -0.4, frontArm = 0;
    if (pose === 'walk') { lean = 0.08; frontArm = Math.sin(f.walkCycle) * 10; }
    if (pose === 'jump') { crouch = -14; lean = 0.12; }
    if (pose === 'hurt') { lean = -0.22; crouch = 4; }
    if (pose === 'block') { crouch = 12; lean = -0.08; weaponAngle = 0.5; }
    if (pose === 'win') { lean = -0.1; weaponAngle = -1.2; }
    if (pose.startsWith('windup')) { lean = -0.14; reach = -14; weaponAngle = -1.1; }
    if (pose.startsWith('strike')) {
      lean = 0.24;
      reach = pose.includes('jab') ? 34 : pose.includes('sweep') ? 44 : pose.includes('heavy') ? 52 : pose.includes('special') ? 62 : 48;
      weaponAngle = pose.includes('heavy') ? 1.15 : pose.includes('sweep') ? 0.15 : 0.35;
      if (pose.includes('sweep')) crouch = 16;
    }
    if (pose.startsWith('recover')) { lean = 0.1; reach = 8; weaponAngle = -0.1; }

    const hipY = -h * 0.52 + crouch;
    const shoulderY = -h * 0.86 + crouch;
    const headY = -h * 0.94 + crouch;

    // Back leg, front leg.
    ctx.strokeStyle = s.dark;
    ctx.lineWidth = s.id === 'brine' ? 11 : 15;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(-14, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(16 + frontArm * 0.4, 0); ctx.stroke();

    // Torso: long coat for BRINE, broad furnace apron for EMBER.
    ctx.fillStyle = s.color;
    ctx.beginPath();
    if (s.id === 'brine') {
      ctx.moveTo(-13, shoulderY); ctx.lineTo(13, shoulderY);
      ctx.lineTo(17, hipY + 26); ctx.lineTo(-17, hipY + 26); ctx.closePath();
    } else {
      ctx.moveTo(-17, shoulderY); ctx.lineTo(17, shoulderY);
      ctx.lineTo(15, hipY + 14); ctx.lineTo(-15, hipY + 14); ctx.closePath();
    }
    ctx.fill();
    // Belt / apron strap.
    ctx.fillStyle = s.dark;
    ctx.fillRect(-14, hipY - 2, 28, 6);

    // Back arm.
    ctx.strokeStyle = s.dark;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-4, shoulderY + 6); ctx.lineTo(-18, shoulderY + 26); ctx.stroke();

    // Head: BRINE wears a wide harbormaster hat; EMBER a furnace cap
    // and a heavy jaw. Different silhouettes on purpose.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(6 + lean * 30, headY, s.id === 'brine' ? 13 : 14, 0, Math.PI * 2); ctx.fill();
    if (s.id === 'brine') {
      ctx.fillStyle = '#123f3a';
      ctx.beginPath(); ctx.ellipse(6 + lean * 30, headY - 8, 22, 6, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-6 + lean * 30, headY - 22, 24, 14);
    } else {
      ctx.fillStyle = '#3a1c08';
      ctx.beginPath(); ctx.arc(6 + lean * 30, headY - 4, 15, Math.PI, 0); ctx.fill();
      ctx.fillStyle = s.dark;
      ctx.fillRect(0 + lean * 30, headY + 4, 16, 7); // jaw / beard block
    }

    // Front arm and weapon, extended by the pose.
    const handX = 16 + reach;
    const handY = shoulderY + 14 + (pose.includes('sweep') ? 18 : 0);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(4, shoulderY + 6); ctx.lineTo(handX, handY); ctx.stroke();
    this.drawWeapon(ctx, f, handX, handY, weaponAngle, pose);

    // Hit flash: a white silhouette for a few frames after a clean hit.
    if (f.state === STATES.HIT && f.stateFrame < 5) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(6 + lean * 30, headY, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-16, shoulderY, 32, hipY - shoulderY + 26);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Damage number above the fighter.
    if (f.lastDamageFrame >= 0 && f.lastDamageFrame < 55) {
      const a = 1 - f.lastDamageFrame / 55;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.lastDamageBlocked ? '#9fd8ff' : '#ffd23f';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 4;
      const label = f.lastDamageBlocked ? 'BLOCK' : `-${f.lastDamage}`;
      ctx.strokeText(label, f.x, f.y - s.height - 26 - f.lastDamageFrame * 0.7);
      ctx.fillText(label, f.x, f.y - s.height - 26 - f.lastDamageFrame * 0.7);
      ctx.restore();
    }
  }

  // BRINE's gaff hook, EMBER's furnace hammer: the weapon is the
  // silhouette's loudest difference.
  drawWeapon(ctx, f, handX, handY, angle, pose) {
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(angle);
    if (f.sheet.id === 'brine') {
      ctx.strokeStyle = '#d8d2c4';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(44, -6); ctx.stroke();
      ctx.strokeStyle = '#2fd6c8';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(44, -6); ctx.quadraticCurveTo(58, -2, 52, 12); ctx.stroke();
    } else {
      ctx.strokeStyle = '#5a3a1e';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, -4); ctx.stroke();
      ctx.fillStyle = '#8a8f98';
      ctx.beginPath(); ctx.arc(38, -6, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath(); ctx.arc(38, -6, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawDown(ctx, f, s) {
    // Flat on the deck, weapon dropped beside them.
    ctx.rotate(f.facing * 0.06);
    ctx.fillStyle = s.color;
    roundRect(ctx, -s.height * 0.5, -16, s.height * 0.62, 26, 12);
    ctx.fill();
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(s.height * 0.16, -8, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = s.dark;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-s.height * 0.32, 4); ctx.lineTo(-s.height * 0.5, 2); ctx.stroke();
  }

  // ---- sparks and floaters -------------------------------------------------

  drawSparks(ctx, engine) {
    for (const s of engine.sparks) {
      const a = 1 - s.frame / s.life;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * a + 1, 0, Math.PI * 2);
      ctx.fill();
      // Star spikes on the freshest sparks.
      if (s.frame < 5) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x - s.size * 2.4, s.y); ctx.lineTo(s.x + s.size * 2.4, s.y);
        ctx.moveTo(s.x, s.y - s.size * 2.4); ctx.lineTo(s.x, s.y + s.size * 2.4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawFloaters(ctx, engine) {
    for (const f of engine.floaters) {
      const a = 1 - f.frame / 55;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.blocked ? '#9fd8ff' : '#ffe066';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y - f.frame * 0.8);
      ctx.fillText(f.text, f.x, f.y - f.frame * 0.8);
      ctx.restore();
    }
  }

  // ---- HUD ------------------------------------------------------------------

  drawHud(ctx, engine) {
    const { p1, p2 } = engine;
    this.drawHealthBar(ctx, 60, 26, 480, 26, p1, true);
    this.drawHealthBar(ctx, 740, 26, 480, 26, p2, false);
    // Round timer in the middle.
    ctx.save();
    ctx.fillStyle = '#120d1a';
    ctx.strokeStyle = '#c9b8e8';
    ctx.lineWidth = 3;
    roundRect(ctx, 606, 18, 68, 44, 8);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(engine.clockSeconds), 640, 42);
    ctx.restore();
    // Round pips under each health bar.
    this.drawPips(ctx, 60, 62, p1);
    this.drawPips(ctx, 1220, 62, p2, true);
    // Meter bars.
    this.drawMeter(ctx, 60, 78, p1);
    this.drawMeter(ctx, 740, 78, p2);
    // Move list, small, at the bottom corners.
    ctx.save();
    ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(233,222,255,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('F jab · G sweep · H heavy · R special (full meter) · S block', 60, 700);
    ctx.textAlign = 'right';
    ctx.fillText('J jab · K sweep · L heavy · U special (full meter) · ↓ block', 1220, 700);
    ctx.restore();
  }

  drawHealthBar(ctx, x, y, w, h, fighter, left) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    const frac = Math.max(0, fighter.health / 100);
    const fillW = (w - 6) * frac;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, fighter.sheet.dark);
    grad.addColorStop(1, fighter.sheet.color);
    ctx.fillStyle = grad;
    if (left) {
      roundRect(ctx, x + 3, y + 3, fillW, h - 6, 4);
    } else {
      roundRect(ctx, x + 3 + (w - 6 - fillW), y + 3, fillW, h - 6, 4);
    }
    ctx.fill();
    ctx.strokeStyle = '#e9deff';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 6);
    ctx.stroke();
    // Name above the bar.
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.textAlign = left ? 'left' : 'right';
    ctx.fillStyle = fighter.sheet.accent;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    const nx = left ? x : x + w;
    ctx.strokeText(fighter.sheet.name, nx, y - 8);
    ctx.fillText(fighter.sheet.name, nx, y - 8);
    ctx.restore();
  }

  drawPips(ctx, x, y, fighter, right = false) {
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const px = right ? x - i * 26 : x + i * 26;
      ctx.beginPath();
      ctx.arc(px - (right ? 10 : -10) + (right ? 0 : 10), y, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < fighter.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.strokeStyle = '#e9deff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawMeter(ctx, x, y, fighter) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, 220, 10, 5);
    ctx.fill();
    const frac = fighter.meter / 100;
    ctx.fillStyle = fighter.meter >= 100 ? '#ffe066' : '#7a5fd0';
    roundRect(ctx, x + 2, y + 2, (220 - 4) * frac, 6, 3);
    ctx.fill();
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(233,222,255,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText(fighter.meter >= 100 ? 'SPECIAL READY' : 'METER', x + 228, y + 9);
    ctx.restore();
  }

  drawBanner(ctx, engine) {
    if (!engine.banner || engine.bannerFrame <= 0) return;
    const a = engine.bannerFrame < 20 ? engine.bannerFrame / 20 : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffe9b0';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 10;
    ctx.strokeText(engine.banner, 640, 300);
    ctx.fillText(engine.banner, 640, 300);
    if (engine.bannerSub) {
      ctx.font = '24px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#e9deff';
      ctx.lineWidth = 5;
      ctx.strokeText(engine.bannerSub, 640, 348);
      ctx.fillText(engine.bannerSub, 640, 348);
    }
    ctx.restore();
  }

  // ---- screens ---------------------------------------------------------------

  drawTitle(ctx, engine, input) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,20,0.45)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 96px "Trebuchet MS", sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 12;
    ctx.strokeText('EMBER QUAY', 640, 210);
    ctx.fillText('EMBER QUAY', 640, 210);
    ctx.fillStyle = '#e9deff';
    ctx.font = '26px "Trebuchet MS", sans-serif';
    ctx.fillText('A dockside duel — two fighters, one pier, best of three rounds', 640, 258);
    ctx.font = '20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#2fd6c8';
    ctx.fillText('BRINE — the harbormaster · long gaff, long reach', 640, 310);
    ctx.fillStyle = '#ff7a2f';
    ctx.fillText('EMBER — the stoker · fast hammer, heavy hands', 640, 342);
    // Buttons: the mouse path into the game.
    this.drawButton(ctx, input, 'start', 490, 390, 300, 58, 'START THE DUEL');
    this.drawButton(ctx, input, 'demo', 490, 460, 300, 58, 'WATCH A DEMO BOUT');
    ctx.font = '16px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(233,222,255,0.8)';
    ctx.fillText('P1: A/D move · W jump · S block · F/G/H strikes · R special', 640, 556);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · J/K/L strikes · U special', 640, 584);
    ctx.fillText('4 moves each + block + a meter special · 60 second rounds · first to 2 rounds', 640, 622);
    ctx.restore();
  }

  drawWinnerPanel(ctx, engine, input) {
    const w = engine.winner;
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,20,0.55)';
    ctx.fillRect(0, 380, 1280, 340);
    ctx.textAlign = 'center';
    ctx.fillStyle = w.sheet.accent;
    ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
    ctx.fillText(`${w.sheet.name} — ${w.sheet.title}`, 640, 470);
    ctx.fillStyle = '#e9deff';
    ctx.font = '22px "Trebuchet MS", sans-serif';
    ctx.fillText(`Rounds ${engine.p1.roundsWon} — ${engine.p2.roundsWon} · the quay has a new champion`, 640, 510);
    this.drawButton(ctx, input, 'rematch', 490, 540, 300, 58, 'REMATCH');
    ctx.restore();
  }

  drawButton(ctx, input, id, x, y, w, h, label) {
    const hover = input && input.mouseIn(id, x, y, w, h);
    ctx.save();
    ctx.fillStyle = hover ? '#ffe066' : '#2fd6c8';
    ctx.strokeStyle = '#120d1a';
    ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#120d1a';
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    if (input) input.registerButton(id, x, y, w, h);
  }
}
