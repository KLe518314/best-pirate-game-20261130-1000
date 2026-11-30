// Paints the charted sea and everything on it. The sea is a chart: deep blue water, faint
// lat/long lines, a compass rose, dotted routes and X marks, with islands, ships, treasure and
// cannon fire on top. The crew and cargo panel sits across the top: hull, gold, cannonballs,
// crew, wave and score. Four screens: title, play, paused, and over (sunk or victorious).
import { FIELD, FONT, HIT_FLASH, PALETTE, PLAYER, WIN_GOLD } from './config.js';
import { MINIMAP, STORM } from './config.js';
import { WANTED } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TAU = Math.PI * 2;
const BALL_RADIUS = 5;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, Math.floor(rect.width * dpr));
    height = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    scale = Math.min(width / FIELD.width, height / FIELD.height);
    offsetX = (width - FIELD.width * scale) / 2;
    offsetY = (height - FIELD.height * scale) / 2;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** The sea itself: gradient water, slow wave lines, the chart's grid and marks. */
  function drawSea(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.seaShallow);
    gradient.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // The chart's lat/long lines.
    ctx.strokeStyle = PALETTE.chartLine;
    ctx.lineWidth = 1;
    for (let x = 80; x < FIELD.width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.height);
      ctx.stroke();
    }
    for (let y = 80; y < FIELD.height; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
      ctx.stroke();
    }
    // Dotted sailing routes between the islands and the X marks.
    ctx.strokeStyle = 'rgba(230, 244, 250, 0.28)';
    ctx.setLineDash([2, 9]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(150, 620);
    ctx.quadraticCurveTo(640, 420, 1130, 580);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(180, 130);
    ctx.quadraticCurveTo(640, 300, 1100, 140);
    ctx.stroke();
    ctx.setLineDash([]);

    // X marks the spot, twice.
    ctx.strokeStyle = PALETTE.chartInk;
    ctx.lineWidth = 3;
    for (const [x, y] of [[1130, 580], [180, 130]]) {
      ctx.beginPath();
      ctx.moveTo(x - 11, y - 11);
      ctx.lineTo(x + 11, y + 11);
      ctx.moveTo(x + 11, y - 11);
      ctx.lineTo(x - 11, y + 11);
      ctx.stroke();
    }

    // Slow wave lines drifting across the water.
    ctx.strokeStyle = 'rgba(190, 225, 240, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const y = 60 + i * 95 + Math.sin(time * 0.5 + i * 1.7) * 8;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.width; x += 32) {
        const yy = y + Math.sin(x * 0.012 + time * 0.8 + i) * 6;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }

    // A sea serpent doodled at the chart's edge, as old charts do.
    ctx.strokeStyle = 'rgba(220, 240, 250, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const sx = 1180;
    const sy = 660;
    ctx.moveTo(sx, sy);
    ctx.bezierCurveTo(sx + 20, sy - 26, sx - 16, sy - 34, sx + 6, sy - 52);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx + 6, sy - 56, 5, 0, TAU);
    ctx.stroke();

    // Clouds drifting high above the water.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + time * 6) % (FIELD.width + 240)) - 120;
      const cy = 46 + i * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 15, 0, 0, TAU);
      ctx.ellipse(cx + 34, cy + 5, 44, 12, 0, 0, TAU);
      ctx.fill();
    }

    // Seagulls: small moving chevrons.
    ctx.strokeStyle = 'rgba(240, 248, 252, 0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const gx = ((i * 260 + time * 24) % (FIELD.width + 120)) - 60;
      const gy = 90 + ((i * 53) % 130);
      const flap = Math.sin(time * 6 + i * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(gx - 8, gy);
      ctx.quadraticCurveTo(gx - 3, gy - 5 - flap, gx, gy);
      ctx.quadraticCurveTo(gx + 3, gy - 5 - flap, gx + 8, gy);
      ctx.stroke();
    }

    // Fog banks drifting low over the water — the Ghost Ship sails out of these.
    ctx.fillStyle = PALETTE.mist;
    for (let i = 0; i < 3; i += 1) {
      const fx = ((i * 470 + time * 9) % (FIELD.width + 360)) - 180;
      const fy = 210 + i * 170 + Math.sin(time * 0.3 + i * 2.1) * 14;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 150, 26, 0, 0, TAU);
      ctx.ellipse(fx + 90, fy + 12, 110, 20, 0, 0, TAU);
      ctx.ellipse(fx - 80, fy + 10, 90, 18, 0, 0, TAU);
      ctx.fill();
    }

    drawCompass(1200, 66, time);
  }

  function drawCompass(x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = PALETTE.chartInk;
    ctx.fillStyle = 'rgba(10, 26, 40, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // The rose: a four-point star that turns very slowly with the wind.
    ctx.rotate(Math.sin(time * 0.1) * 0.06);
    ctx.fillStyle = PALETTE.chartInk;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(4, -4);
      ctx.lineTo(0, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -40);
    ctx.restore();
  }

  function drawIsland(island, time) {
    const { x, y, r } = island;
    // Wet sand ring, then dry sand.
    ctx.fillStyle = '#c9ae62';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.arc(x, y, r - 7, 0, TAU);
    ctx.fill();
    // Foam lapping the shore.
    ctx.strokeStyle = 'rgba(207, 238, 247, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 2 + Math.sin(time * 1.4 + island.seed) * 2, 0, TAU);
    ctx.stroke();
    // Palm trees.
    for (let i = 0; i < island.palms; i += 1) {
      const a = island.seed + (i / island.palms) * TAU;
      const px = x + Math.cos(a) * (r * 0.45);
      const py = y + Math.sin(a) * (r * 0.4);
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 3, py - 16);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.palm;
      ctx.lineWidth = 3;
      for (let f = 0; f < 4; f += 1) {
        const fa = (f / 4) * TAU + 0.4;
        ctx.beginPath();
        ctx.moveTo(px + 3, py - 16);
        ctx.quadraticCurveTo(px + 3 + Math.cos(fa) * 12, py - 16 + Math.sin(fa) * 8 - 4, px + 3 + Math.cos(fa) * 17, py - 16 + Math.sin(fa) * 12 + 3);
        ctx.stroke();
      }
    }
  }

  /** A galleon seen from above: hull, deck, sail, flag and wake. A ghost ship is
   *  drawn half-seen: pale green, semi-transparent, with a cold glow around it. */
  function drawShip(x, y, heading, opts) {
    const bob = Math.sin(opts.time * 2 + (opts.phase || 0)) * 1.5;
    const ghost = !!opts.ghost;
    // A ghost flickers as it drifts, never quite solid.
    const ghostAlpha = ghost ? 0.52 + Math.sin(opts.time * 3 + (opts.phase || 0)) * 0.12 : 1;
    ctx.save();
    if (ghost) {
      ctx.globalAlpha = ghostAlpha;
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 62);
      glow.addColorStop(0, PALETTE.ghostGlow);
      glow.addColorStop(1, 'rgba(160, 220, 170, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 62, 0, TAU);
      ctx.fill();
    }
    ctx.translate(x, y + bob * 0.4);
    ctx.rotate(heading);
    // A flagship sails larger than a frigate: her hull, sails and flag are all
    // drawn at one-and-a-third scale so she looms over the fight.
    if (opts.scale && opts.scale !== 1) ctx.scale(opts.scale, opts.scale);
    // Wake: foam trailing behind the stern.
    ctx.fillStyle = 'rgba(207, 238, 247, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-PLAYER.radius - 8, 0, 22 + opts.speed * 0.12, 9, 0, 0, TAU);
    ctx.fill();
    // Hull: a pointed leaf shape.
    ctx.fillStyle = opts.hullColor;
    ctx.strokeStyle = opts.hullDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PLAYER.radius + 8, 0);
    ctx.bezierCurveTo(PLAYER.radius * 0.4, -PLAYER.radius * 0.85, -PLAYER.radius * 0.7, -PLAYER.radius * 0.8, -PLAYER.radius - 4, 0);
    ctx.bezierCurveTo(-PLAYER.radius * 0.7, PLAYER.radius * 0.8, PLAYER.radius * 0.4, PLAYER.radius * 0.85, PLAYER.radius + 8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Deck.
    ctx.fillStyle = opts.deckColor;
    ctx.beginPath();
    ctx.moveTo(PLAYER.radius - 2, 0);
    ctx.bezierCurveTo(PLAYER.radius * 0.3, -PLAYER.radius * 0.55, -PLAYER.radius * 0.6, -PLAYER.radius * 0.5, -PLAYER.radius + 4, 0);
    ctx.bezierCurveTo(-PLAYER.radius * 0.6, PLAYER.radius * 0.5, PLAYER.radius * 0.3, PLAYER.radius * 0.55, PLAYER.radius - 2, 0);
    ctx.closePath();
    ctx.fill();
    // The sail, seen from above: a broad cream sheet across the deck, billowing.
    const billow = Math.sin(opts.time * 1.8 + (opts.phase || 0)) * 2;
    ctx.fillStyle = opts.sailColor;
    ctx.strokeStyle = opts.sailShadow;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, -PLAYER.radius * 0.62 + billow);
    ctx.lineTo(16, 0);
    ctx.lineTo(8, PLAYER.radius * 0.62 - billow);
    ctx.lineTo(-14, PLAYER.radius * 0.5 - billow);
    ctx.lineTo(-18, 0);
    ctx.lineTo(-14, -PLAYER.radius * 0.5 + billow);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Mast and crow's nest.
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, TAU);
    ctx.fill();
    // Flag at the stern, waving.
    const wave = Math.sin(opts.time * 5 + (opts.phase || 0)) * 3;
    ctx.strokeStyle = '#2a1f14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-PLAYER.radius - 2, 0);
    ctx.lineTo(-PLAYER.radius - 14, 0);
    ctx.stroke();
    ctx.fillStyle = opts.flagColor;
    ctx.beginPath();
    ctx.moveTo(-PLAYER.radius - 14, 0);
    ctx.lineTo(-PLAYER.radius - 26, -6 + wave * 0.4);
    ctx.lineTo(-PLAYER.radius - 26, 6 + wave * 0.4);
    ctx.closePath();
    ctx.fill();
    // A skull dot on the black flag.
    if (opts.skull) {
      ctx.fillStyle = '#f4ead2';
      ctx.beginPath();
      ctx.arc(-PLAYER.radius - 21, 0 + wave * 0.3, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Driftwood: a couple of broken spars, riding low in the water with a rope
   *  still knotted round them and a scrap of sail caught on one end. */
  function drawDriftwoodPlank(t, y) {
    const tilt = Math.sin(t.bob) * 0.2;
    ctx.save();
    ctx.translate(t.x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = PALETTE.driftwoodDark;
    ctx.fillRect(-14, -3, 28, 7);
    ctx.fillStyle = PALETTE.driftwood;
    ctx.fillRect(-14, -5, 28, 6);
    ctx.strokeStyle = PALETTE.driftwoodDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(14, -2);
    ctx.moveTo(-4, -5);
    ctx.lineTo(-4, 2);
    ctx.moveTo(5, -5);
    ctx.lineTo(5, 2);
    ctx.stroke();
    ctx.fillStyle = '#d9c27a';
    ctx.beginPath();
    ctx.arc(10, -6, 2.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** A whirlpool: rings of cold water turning round a dark middle, with spray
   *  thrown off the rim as it spins. It fades in as it opens and out as it dies. */
  function drawWhirlpool(w, time) {
    const age = 1 - w.life / w.maxLife;
    const fade = age < 0.15 ? age / 0.15 : w.life < 3 ? w.life / 3 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));
    ctx.translate(w.x, w.y);
    for (let ring = 0; ring < 3; ring += 1) {
      const rr = w.r * (0.35 + ring * 0.3);
      const start = time * 2.4 * w.spin + w.phase + ring * 1.1;
      ctx.strokeStyle = ring === 0 ? PALETTE.whirlDeep : PALETTE.whirl;
      ctx.lineWidth = ring === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, rr, start, start + Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#0a2536';
    ctx.beginPath();
    ctx.arc(0, 0, w.r * 0.22, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(207, 238, 247, 0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const a = w.phase + (i / 6) * TAU + time * 1.6 * w.spin;
      const rx = Math.cos(a) * w.r * 0.98;
      const ry = Math.sin(a) * w.r * 0.98;
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The X on the chart: a big red cross over a pulsing gold ring, with a
   *  glint where the chest lies buried — sail onto it to dig the chest up. */
  function drawXMark(mark, time) {
    const pulse = 1 + Math.sin(time * 3 + mark.phase) * 0.15;
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.strokeStyle = PALETTE.xmarkGold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30 * pulse, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 38 * pulse, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.xmarkRed;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(14, 14);
    ctx.moveTo(14, -14);
    ctx.lineTo(-14, 14);
    ctx.stroke();
    const glint = 0.5 + Math.sin(time * 5 + mark.phase) * 0.5;
    ctx.fillStyle = `rgba(255, 243, 196, ${0.35 + glint * 0.5})`;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawTreasure(t, time) {
    const bob = Math.sin(t.bob + time * 1.5) * 2;
    const y = t.y + bob;
    if (t.kind === 'coin') {
      ctx.fillStyle = PALETTE.goldDark;
      ctx.beginPath();
      ctx.arc(t.x, y, 10, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(t.x, y, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(t.x - 2, y - 2, 3, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = PALETTE.goldDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(t.x, y, 5, 0, TAU);
      ctx.stroke();
    } else if (t.kind === 'chest') {
      ctx.fillStyle = PALETTE.chest;
      roundRect(t.x - 13, y - 9, 26, 18, 3);
      ctx.fill();
      ctx.strokeStyle = '#4e2f16';
      ctx.lineWidth = 2;
      roundRect(t.x - 13, y - 9, 26, 18, 3);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(t.x - 3, y - 3, 6, 6);
      ctx.beginPath();
      ctx.moveTo(t.x - 13, y);
      ctx.lineTo(t.x + 13, y);
      ctx.stroke();
    } else if (t.kind === 'keg') {
      ctx.fillStyle = PALETTE.keg;
      roundRect(t.x - 8, y - 10, 16, 20, 6);
      ctx.fill();
      ctx.strokeStyle = '#2a1a0c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(t.x - 8, y - 4);
      ctx.lineTo(t.x + 8, y - 4);
      ctx.moveTo(t.x - 8, y + 4);
      ctx.lineTo(t.x + 8, y + 4);
      ctx.stroke();
    } else if (t.kind === 'driftwood') {
      drawDriftwoodPlank(t, y);
    } else {
      // A rescued sailor, waving from a barrel.
      ctx.fillStyle = '#8a5a2e';
      roundRect(t.x - 8, y - 4, 16, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#f0c8a0';
      ctx.beginPath();
      ctx.arc(t.x, y - 10, 6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#f0c8a0';
      ctx.lineWidth = 3;
      const w = Math.sin(time * 6) * 4;
      ctx.beginPath();
      ctx.moveTo(t.x + 6, y - 8);
      ctx.lineTo(t.x + 13, y - 16 + w);
      ctx.stroke();
    }
  }

  /** The dotted cannon arc from the ship toward the aim point, drawn on the water. */
  function drawAimArc(player, aim, time, shotType = 'round') {
    if (!aim) return;
    const dx = aim.x - player.x;
    const dy = aim.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) return;
    const range = Math.min(dist, 420);
    const nx = player.x + (dx / dist) * range;
    const ny = player.y + (dy / dist) * range;
    // A gentle arc: the control point bows away from the ship's heading.
    const mx = (player.x + nx) / 2;
    const my = (player.y + ny) / 2;
    const px = -(ny - player.y);
    const py = nx - player.x;
    const plen = Math.hypot(px, py) || 1;
    const bow = range * 0.12;
    const cx = mx + (px / plen) * bow;
    const cy = my + (py / plen) * bow;
    // Chain shot flies on a paler arc than round shot, so the load shows in
    // the aim as well as in the panel.
    ctx.strokeStyle = shotType === 'chain' ? '#bcd6e2' : PALETTE.arc;
    ctx.lineWidth = 3;
    ctx.setLineDash([1, 12]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.quadraticCurveTo(cx, cy, nx, ny);
    ctx.stroke();
    ctx.setLineDash([]);
    // A ring where the shot will land.
    const pulse = 1 + Math.sin(time * 4) * 0.12;
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nx, ny, 10 * pulse, 0, TAU);
    ctx.stroke();
  }

  function drawBall(b) {
    if (b.kind === 'chain') {
      // Chain shot: two small balls joined by a short length of chain, spinning
      // end over end as they fly.
      const angle = Math.atan2(b.vy, b.vx);
      const px = Math.cos(angle + Math.PI / 2) * 6;
      const py = Math.sin(angle + Math.PI / 2) * 6;
      ctx.strokeStyle = '#8a8f96';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x - px, b.y - py);
      ctx.lineTo(b.x + px, b.y + py);
      ctx.stroke();
      ctx.fillStyle = PALETTE.ball;
      ctx.beginPath();
      ctx.arc(b.x - px, b.y - py, 3.5, 0, TAU);
      ctx.arc(b.x + px, b.y + py, 3.5, 0, TAU);
      ctx.fill();
      return;
    }
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_RADIUS, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(b.x - 1.5, b.y - 1.5, 1.5, 0, TAU);
    ctx.fill();
  }

  function drawParticles(particles) {
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'fire') {
        ctx.fillStyle = `rgba(230, 120, 40, ${a})`;
      } else if (pt.kind === 'smoke') {
        ctx.fillStyle = `rgba(90, 95, 105, ${a * 0.8})`;
      } else if (pt.kind === 'spark') {
        ctx.fillStyle = `rgba(242, 201, 76, ${a})`;
      } else if (pt.kind === 'foam') {
        ctx.fillStyle = `rgba(207, 238, 247, ${a * 0.7})`;
      } else if (pt.kind === 'puff') {
        // Cannon smoke: grey, slow, and swelling as it thins out.
        ctx.fillStyle = `rgba(205, 210, 215, ${a * 0.55})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.6 - a * 0.6), 0, TAU);
        ctx.fill();
        continue;
      } else if (pt.kind === 'wake') {
        // The widening white trail behind a sailing ship.
        ctx.fillStyle = `rgba(207, 238, 247, ${a * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, pt.size * (2.2 - a), pt.size * (1.3 - a * 0.5), 0, 0, TAU);
        ctx.fill();
        continue;
      } else if (pt.kind === 'mist') {
        // Cold fog where a Ghost Ship arrived or went down.
        ctx.fillStyle = `rgba(200, 225, 205, ${a * 0.5})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.8 - a * 0.8), 0, TAU);
        ctx.fill();
        continue;
      } else if (pt.kind === 'rain') {
        // Rain: a slanted streak, falling fast with the storm wind behind it.
        ctx.strokeStyle = PALETTE.rainStreak;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - pt.vx * 0.035, pt.y - pt.vy * 0.035);
        ctx.stroke();
        continue;
      } else {
        ctx.fillStyle = `rgba(190, 225, 240, ${a})`;
      }
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.6 + (1 - a) * 0.6), 0, TAU);
      ctx.fill();
    }
  }

  /** The little chart in the corner: islands to scale, treasure and whirlpools
   *  as dots, enemies in red, and the player's own ship in white and gold with
   *  a heading tick, all updating live as the voyage goes on. */
  function drawMinimap(state, time) {
    const m = MINIMAP;
    const sx = m.width / FIELD.width;
    const sy = m.height / FIELD.height;
    ctx.save();
    ctx.fillStyle = PALETTE.chartBox;
    ctx.strokeStyle = PALETTE.chartEdge;
    ctx.lineWidth = 1.5;
    roundRect(m.x, m.y, m.width, m.height, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210, 235, 245, 0.18)';
    ctx.lineWidth = 1;
    for (let gx = m.x + m.width / 4; gx < m.x + m.width; gx += m.width / 4) {
      ctx.beginPath();
      ctx.moveTo(gx, m.y);
      ctx.lineTo(gx, m.y + m.height);
      ctx.stroke();
    }
    for (const isle of state.islands) {
      ctx.fillStyle = 'rgba(217, 194, 122, 0.85)';
      ctx.beginPath();
      ctx.arc(m.x + isle.x * sx, m.y + isle.y * sy, Math.max(3, isle.r * sx), 0, TAU);
      ctx.fill();
    }
    for (const w of state.whirlpools) {
      ctx.strokeStyle = PALETTE.whirl;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(m.x + w.x * sx, m.y + w.y * sy, 5 + Math.sin(time * 3 + w.phase) * 1.2, 0, TAU);
      ctx.stroke();
    }
    for (const t of state.treasures) {
      const tx = m.x + t.x * sx;
      const ty = m.y + t.y * sy;
      if (t.kind === 'coin') {
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(tx, ty, 2.5, 0, TAU);
        ctx.fill();
      } else if (t.kind === 'chest') {
        ctx.fillStyle = PALETTE.bannerGold;
        ctx.fillRect(tx - 3, ty - 3, 6, 6);
      } else if (t.kind === 'driftwood') {
        ctx.fillStyle = PALETTE.driftwood;
        ctx.fillRect(tx - 3, ty - 1.5, 6, 3);
      } else {
        ctx.fillStyle = '#f0c8a0';
        ctx.beginPath();
        ctx.arc(tx, ty, 2, 0, TAU);
        ctx.fill();
      }
    }
    // The buried chest's mark: a gold X on the little chart, so the captain can
    // steer for it without hunting across the whole sea.
    if (state.xmark) {
      const mx = m.x + state.xmark.x * sx;
      const my = m.y + state.xmark.y * sy;
      ctx.strokeStyle = PALETTE.xmarkGold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx - 4, my - 4);
      ctx.lineTo(mx + 4, my + 4);
      ctx.moveTo(mx + 4, my - 4);
      ctx.lineTo(mx - 4, my + 4);
      ctx.stroke();
    }
    for (const e of state.enemies) {
      ctx.fillStyle = e.kind === 'ghost' ? PALETTE.ghostSail : e.kind === 'flagship' ? PALETTE.flagshipSail : '#e5534b';
      ctx.beginPath();
      ctx.arc(m.x + e.x * sx, m.y + e.y * sy, e.kind === 'flagship' ? 4.5 : 3, 0, TAU);
      ctx.fill();
    }
    const p = state.player;
    if (p.alive) {
      const px = m.x + p.x * sx;
      const py = m.y + p.y * sy;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(p.heading) * 9, py + Math.sin(p.heading) * 9);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 10px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CHART', m.x + 7, m.y + 5);
    ctx.restore();
  }

  /** The crew and cargo panel across the top of the screen. */
  function drawPanel(state, best) {
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(12, 10, FIELD.width - 24, 46, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const p = state.player;
    let x = 28;
    // Hull.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('HULL', x, 33);
    x += 46;
    const hullW = 150;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    roundRect(x, 22, hullW, 16, 6);
    ctx.fill();
    const hullFrac = Math.max(0, p.hull / 100);
    ctx.fillStyle = hullFrac > 0.5 ? PALETTE.heal : hullFrac > 0.25 ? PALETTE.gold : PALETTE.hurt;
    if (hullFrac > 0) {
      roundRect(x, 22, hullW * hullFrac, 16, 6);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText(`${Math.ceil(p.hull)}`, x + hullW + 10, 33);
    x += hullW + 52;
    // Gold, with the winning total.
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x + 8, 30, 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(x + 6, 28, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText(`${state.gold} / ${WIN_GOLD}`, x + 22, 31);
    x += 108;
    // Cannonballs.
    ctx.fillStyle = '#dfe6ea';
    ctx.beginPath();
    ctx.arc(x + 8, 30, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${p.balls}`, x + 22, 31);
    // The load in the guns: ROUND shot, or CHAIN shot when the C key has
    // swapped it — half the punch, but it shreds the enemy's rigging.
    ctx.font = 'bold 11px ' + FONT;
    ctx.fillStyle = state.shotType === 'chain' ? PALETTE.bannerGold : PALETTE.muted;
    ctx.fillText(state.shotType === 'chain' ? 'CHAIN' : 'ROUND', x + 48, 31);
    ctx.font = 'bold 15px ' + FONT;
    x += 96;
    // Crew.
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath();
    ctx.arc(x + 8, 26, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3a6ea5';
    ctx.fillRect(x + 1, 31, 14, 8);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${p.crew}`, x + 22, 31);
    x += 62;
    // Wave and score.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('WAVE', x, 33);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText(`${state.wave}`, x + 46, 31);
    x += 92;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('SCORE', x, 33);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText(`${state.score}`, x + 52, 31);
    x += 52 + String(state.score).length * 10 + 24;
    // The wanted level: gold stars for every navy frigate sunk, up to five.
    // More stars mean more frigates on the water, and they shoot faster.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('WANTED', x, 33);
    ctx.font = 'bold 15px ' + FONT;
    for (let i = 0; i < WANTED.maxStars; i += 1) {
      ctx.fillStyle = i < state.wanted ? PALETTE.bannerGold : 'rgba(238, 246, 250, 0.25)';
      ctx.fillText('★', x + 58 + i * 17, 31);
    }
    x += 58 + WANTED.maxStars * 17 + 14;
    // The combo multiplier: a gold badge that only shows while a streak is alive.
    // Sinking ships without taking a hit raises it; a hit drops it back to x1.
    if (state.multiplier > 1) {
      const label = `x${state.multiplier} COMBO`;
      ctx.font = 'bold 14px ' + FONT;
      const labelW = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(242, 201, 76, 0.22)';
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.5;
      roundRect(x - 4, 17, labelW, 26, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.bannerGold;
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 6, 31);
      x += labelW + 12;
    }
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '12px ' + FONT;
      ctx.fillText(`BEST ${best}`, x, 33);
    }
    ctx.restore();
  }

  /** The captain's log on the end screens: the five best voyages, best first,
   *  each with the gold it carried home and the date it was sailed. */
  function drawHistory(history) {
    if (!history || history.length === 0) return;
    const w = 420;
    const h = 40 + history.length * 26;
    const x = (FIELD.width - w) / 2;
    const y = FIELD.height / 2 + 66;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 26, 40, 0.72)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.bannerGold;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText("CAPTAIN'S LOG — BEST VOYAGES", FIELD.width / 2, y + 20);
    ctx.font = '14px ' + FONT;
    history.forEach((entry, i) => {
      const when = new Date(entry.when);
      const dated = Number.isNaN(when.getTime())
        ? ''
        : when.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      ctx.textAlign = 'left';
      ctx.fillStyle = i === 0 ? PALETTE.bannerGold : PALETTE.text;
      ctx.fillText(`${i + 1}.  ${entry.score} pts`, x + 26, y + 46 + i * 26);
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${entry.gold} gold  ·  ${dated}`, x + w - 26, y + 46 + i * 26);
    });
    ctx.restore();
  }

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6, 18, 30, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent || PALETTE.text;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 96);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, FIELD.height / 2 - 36 + i * 30);
    });
  }

  /** The WAVE CLEARED banner: big gold letters across the middle of the chart,
   *  fading out over the last half second of its life. */
  function drawBanner(banner) {
    const fade = banner.timer < 0.5 ? Math.max(0, banner.timer / 0.5) : 1;
    const rise = (1 - banner.timer / banner.max) * -12;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.bannerGold;
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillText(banner.text, FIELD.width / 2, 190 + rise);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px ' + FONT;
    ctx.fillText(banner.sub, FIELD.width / 2, 232 + rise);
    ctx.restore();
  }

  /** A storm overhead: the chart darkens with the squall, and a lightning
   *  strike whites the whole sea out for a blink. The rain itself is drawn
   *  with the particles; this is the gloom and the flash over them. */
  function drawStorm(state) {
    if (state.stormLeft <= 0 && state.stormFlash <= 0) return;
    const gloom = state.stormLeft > 0 ? STORM.gloom * state.stormStrength : 0;
    if (gloom > 0) {
      ctx.fillStyle = `rgba(8, 16, 30, ${gloom.toFixed(3)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (state.stormFlash > 0) {
      const flash = Math.min(1, state.stormFlash / 0.22);
      ctx.fillStyle = `rgba(240, 246, 255, ${(0.55 * flash).toFixed(3)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  /** The red vignette that closes in when the hull takes a hit. */
  function drawFlash(flash) {
    if (flash <= 0) return;
    const strength = flash / HIT_FLASH;
    const gradient = ctx.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.28,
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.75,
    );
    gradient.addColorStop(0, 'rgba(229, 83, 75, 0)');
    gradient.addColorStop(1, `rgba(229, 83, 75, ${0.55 * strength})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  /** The How to Play panel on the title screen: every control, in one place. */
  function drawHowTo() {
    const rows = [
      ['↑ ↓  /  W S', 'Fill the sails · spill them to slow'],
      ['← →  /  A D', 'Turn the rudder to port and starboard'],
      ['Mouse', 'Aim the cannons — the dotted arc shows the shot'],
      ['Space / Click', 'Fire a broadside'],
      ['C', 'Swap round shot and chain shot — chain slows the enemy'],
      ['P / Esc', 'Pause the voyage'],
      ['M', 'Mute the sea shanty of cannon fire'],
    ];
    const w = 560;
    const h = 34 + rows.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = FIELD.height / 2 + 80;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 26, 40, 0.72)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.bannerGold;
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('HOW TO PLAY', FIELD.width / 2, y + 20);
    ctx.font = '15px ' + FONT;
    rows.forEach((row, i) => {
      const ry = y + 46 + i * 30;
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(row[0], x + 26, ry);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(row[1], x + 190, ry);
    });
    ctx.restore();
  }

  function draw(state, screen, best, aim, time, muted, history = []) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.seaDeep;
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawSea(time);
    for (const island of state.islands) drawIsland(island, time);
    for (const t of state.treasures) drawTreasure(t, time);
    if (state.xmark) drawXMark(state.xmark, time);
    for (const w of state.whirlpools) drawWhirlpool(w, time);
    const p = state.player;
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawAimArc(p, aim, time, state.shotType);
    }
    for (const e of state.enemies) {
      const navy = e.kind === 'navy';
      const ghost = e.kind === 'ghost';
      const flagship = e.kind === 'flagship';
      drawShip(e.x, e.y, e.heading, {
        time,
        phase: e.x * 0.01,
        speed: 60,
        scale: flagship ? 1.35 : 1,
        ghost,
        hullColor: flagship ? PALETTE.flagshipHull : ghost ? PALETTE.ghostHull : navy ? '#7a6a4f' : '#5d4030',
        hullDark: flagship ? PALETTE.flagshipHullDark : ghost ? PALETTE.ghostHullDark : navy ? '#4e4433' : '#3a2818',
        deckColor: flagship ? '#7a5a38' : ghost ? '#a9c4a4' : navy ? '#b09a6a' : '#8a6a42',
        sailColor: flagship ? PALETTE.flagshipSail : ghost ? PALETTE.ghostSail : navy ? PALETTE.navySail : PALETTE.rivalSail,
        sailShadow: flagship ? PALETTE.flagshipSailShadow : ghost ? PALETTE.ghostSailShadow : navy ? '#c8ccd2' : '#22262e',
        flagColor: flagship ? PALETTE.flagshipTrim : ghost ? PALETTE.ghostSail : navy ? PALETTE.flagRed : PALETTE.flag,
        skull: !navy,
      });
      // Enemy hull pips.
      ctx.fillStyle = 'rgba(10, 26, 40, 0.7)';
      // A flagship's hull bar is wider and rides higher, clear of her big sails.
      const pipW = flagship ? 68 : 40;
      const pipY = flagship ? e.y - 52 : e.y - 40;
      roundRect(e.x - pipW / 2, pipY, pipW, 6, 3);
      ctx.fill();
      ctx.fillStyle = e.hull > 1 ? PALETTE.hurt : PALETTE.gold;
      roundRect(e.x - pipW / 2, pipY, pipW * (e.hull / e.maxHull), 6, 3);
      ctx.fill();
    }
    if (p.alive) {
      // A brief flash while invulnerable after a hit.
      if (p.invuln <= 0 || Math.floor(time * 12) % 2 === 0) {
        drawShip(p.x, p.y, p.heading, {
          time,
          phase: 0,
          speed: p.speed,
          hullColor: PALETTE.hull,
          hullDark: PALETTE.hullDark,
          deckColor: PALETTE.deck,
          sailColor: PALETTE.sail,
          sailShadow: PALETTE.sailShadow,
          flagColor: PALETTE.flag,
          skull: true,
        });
      }
    }
    for (const b of state.balls) drawBall(b);
    drawParticles(state.particles);
    drawStorm(state);
    drawFlash(state.flash);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawMinimap(state, time);
    drawPanel(state, best);
    if (state.banner) drawBanner(state.banner);

    if (screen === SCREEN_TITLE) {
      drawOverlay('BLACKSAIL', [
        'Treasure of the Crimson Tide',
        'Sink enemy ships, gather 200 gold, and take the Crimson Treasure.',
        'Press Enter or click to set sail',
        best > 0 ? `Best score: ${best}` : '',
      ], '#f2c94c');
      drawHowTo();
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', [
        '— press P to resume —',
        '',
        'Arrows / WASD steer  ·  mouse aims  ·  Space fires',
        'P / Esc resumes  ·  M toggles sound' + (muted ? ' (muted)' : ''),
        '',
        'The sea waits for no captain, but it will wait for you.',
      ]);
    } else if (screen === SCREEN_OVER) {
      drawOverlay('YOUR SHIP HAS SUNK', [
        `Score ${state.score}  ·  Gold ${state.gold}  ·  Waves cleared ${state.wave - 1}  ·  Ships sunk ${state.sunk}`,
        '',
        'Press Enter or click to sail again',
        best > 0 ? `Best score: ${best}` : '',
      ], PALETTE.hurt);
    } else if (screen === SCREEN_WIN) {
      drawOverlay('THE CRIMSON TREASURE IS YOURS', [
        `Score ${state.score}  ·  Gold ${state.gold}  ·  Waves cleared ${state.wave - 1}  ·  Ships sunk ${state.sunk}`,
        '',
        'Press Enter or click to sail again',
        best > 0 ? `Best score: ${best}` : '',
      ], PALETTE.gold);
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) drawHistory(history);

    // A small hint along the bottom while playing.
    if (screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(238, 246, 250, 0.6)';
      ctx.font = '12px ' + FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Arrows / WASD steer  ·  mouse aims  ·  Space fires  ·  C chain shot  ·  P pauses  ·  M mutes', 16, FIELD.height - 14);
    }
  }

  return { draw, resize };
}
