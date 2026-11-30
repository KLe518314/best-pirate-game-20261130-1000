// The game itself: a pirate galleon on a charted sea. The player steers with the sails and
// the rudder, aims the cannons with the mouse, and fires. Enemy ships sail in from the horizon
// and shoot back — navy frigates tack to cut the player off, rival pirates break and run when
// their hull is nearly gone, and Ghost Ships drift out of the fog from wave 2, worth double.
// Treasure drifts on the water; sailing over it fills the hold. The crew works
// the guns, so a fuller crew reloads faster. Sinking ships without taking a hit builds a combo
// multiplier that pays more gold and score on every prize, until a hit breaks the streak.
// Collect WIN_GOLD gold to take the Crimson Treasure
// and win; lose the hull and the ship goes down.
import { BALL, COMBO, ENEMY, FIELD, GHOST, HIT_FLASH, ISLAND, PLAYER, STEP, TREASURE, WAVE, WIN_GOLD } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_SUNK = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_COIN = 16;
export const EVENT_CHEST = 32;
export const EVENT_FIRE = 64;
export const EVENT_ENEMY_FIRE = 128;
export const EVENT_SPLASH = 256;
export const EVENT_KEG = 512;
export const EVENT_RESCUE = 1024;
/** A Ghost Ship has drifted out of the fog. */
export const EVENT_GHOST = 2048;
/** The combo multiplier rose after a sinking with no hit in between. */
export const EVENT_COMBO = 4096;
/** A wave was cleared and its bonus paid. */
export const EVENT_WAVE_CLEAR = 8192;

export const KIND_COIN = 'coin';
export const KIND_CHEST = 'chest';
export const KIND_KEG = 'keg';
export const KIND_SAILOR = 'sailor';

const TAU = Math.PI * 2;

function angleTo(fromX, fromY, toX, toY) {
  return Math.atan2(toY - fromY, toX - fromX);
}

/** Shortest turn from `from` toward `to`, in (-PI, PI]. */
function angleDelta(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function createWorld(random) {
  const state = {
    player: null,
    enemies: [],
    balls: [],
    treasures: [],
    islands: [],
    particles: [],
    wave: 1,
    toSpawn: 0,
    spawnTimer: 0,
    waveBreak: 0,
    score: 0,
    gold: 0,
    sunk: 0,
    ghostsSunk: 0,
    /** Consecutive sinkings since the last hit, and the prize multiplier they earn. */
    combo: 0,
    multiplier: 1,
    /** Seconds left of the red damage flash; 0 when the hull is unhurt. */
    flash: 0,
    /** The wave-clear banner on screen, or null. { text, sub, timer, max } */
    banner: null,
    time: 0,
    coinTimer: 0,
    chestTimer: 0,
    kegTimer: 0,
    sailorTimer: 0,
    over: false,
    won: false,
  };

  function placeIslands() {
    state.islands = [];
    // Keep the middle of the chart clear for the opening fight; islands sit off-centre.
    const spots = [
      [0.16, 0.22], [0.84, 0.2], [0.14, 0.78], [0.86, 0.76],
    ];
    for (let i = 0; i < ISLAND.count; i += 1) {
      const [fx, fy] = spots[i % spots.length];
      const jitter = 40;
      state.islands.push({
        x: fx * FIELD.width + (random() - 0.5) * jitter,
        y: fy * FIELD.height + (random() - 0.5) * jitter,
        r: ISLAND.minR + random() * (ISLAND.maxR - ISLAND.minR),
        palms: 2 + Math.floor(random() * 3),
        seed: random() * TAU,
      });
    }
  }

  function resetPlayer() {
    state.player = {
      x: FIELD.width / 2,
      y: FIELD.height * 0.62,
      heading: -Math.PI / 2,
      speed: 0,
      hull: PLAYER.hull,
      gold: 0,
      balls: PLAYER.balls,
      crew: PLAYER.crew,
      reload: 0,
      invuln: 0,
      alive: true,
      wake: 0,
    };
  }

  function startWave(n) {
    state.wave = n;
    state.toSpawn = Math.min(2 + n, WAVE.maxEnemies);
    state.spawnTimer = 1.2;
    state.waveBreak = 0;
  }

  function reset() {
    state.enemies = [];
    state.balls = [];
    state.treasures = [];
    state.particles = [];
    state.score = 0;
    state.gold = 0;
    state.sunk = 0;
    state.ghostsSunk = 0;
    state.combo = 0;
    state.multiplier = 1;
    state.flash = 0;
    state.banner = null;
    state.time = 0;
    state.coinTimer = 1.0;
    state.chestTimer = TREASURE.chestInterval * 0.6;
    state.kegTimer = TREASURE.kegInterval * 0.7;
    state.sailorTimer = TREASURE.sailorInterval;
    state.over = false;
    state.won = false;
    placeIslands();
    resetPlayer();
    startWave(1);
    // A little treasure is already drifting when the game opens.
    for (let i = 0; i < 3; i += 1) spawnTreasure(KIND_COIN);
  }

  function spawnTreasure(kind) {
    let x;
    let y;
    for (let tries = 0; tries < 12; tries += 1) {
      x = 70 + random() * (FIELD.width - 140);
      y = 90 + random() * (FIELD.height - 180);
      let clear = true;
      for (const island of state.islands) {
        const dx = x - island.x;
        const dy = y - island.y;
        if (dx * dx + dy * dy < (island.r + 50) * (island.r + 50)) { clear = false; break; }
      }
      if (clear) break;
    }
    state.treasures.push({
      kind,
      x: x ?? FIELD.width / 2,
      y: y ?? FIELD.height / 2,
      bob: random() * TAU,
      active: true,
    });
  }

  function spawnEnemy() {
    // Enemies arrive from the horizon: a random edge, just outside the field.
    const edge = Math.floor(random() * 4);
    let x;
    let y;
    if (edge === 0) { x = -40; y = random() * FIELD.height; }
    else if (edge === 1) { x = FIELD.width + 40; y = random() * FIELD.height; }
    else if (edge === 2) { x = random() * FIELD.width; y = -40; }
    else { x = random() * FIELD.width; y = FIELD.height + 40; }
    const bonus = Math.floor((state.wave - 1) / 3);
    // From wave 2 on, some arrivals are Ghost Ships: pale, fast, and worth double.
    if (state.wave >= GHOST.minWave && random() < GHOST.spawnChance) {
      state.enemies.push({
        kind: 'ghost',
        x,
        y,
        heading: angleTo(x, y, state.player.x, state.player.y),
        speed: Math.min(GHOST.speed + state.wave * GHOST.speedPerWave, GHOST.maxSpeed),
        hull: GHOST.hull + bonus,
        maxHull: GHOST.hull + bonus,
        fireTimer: 2.0 + random() * 1.5,
        // The ghost weaves as it drifts, so its course never quite holds still.
        weavePhase: random() * TAU,
        tackTimer: 0,
        tackSide: 1,
        active: true,
      });
      burst(x, y, 'mist', 14, 60);
      return EVENT_GHOST;
    }
    const rival = random() < 0.45;
    state.enemies.push({
      kind: rival ? 'rival' : 'navy',
      x,
      y,
      heading: angleTo(x, y, state.player.x, state.player.y),
      speed: ENEMY.speed + state.wave * ENEMY.speedPerWave * 0.5,
      hull: (rival ? ENEMY.rivalHull : ENEMY.navyHull) + bonus,
      maxHull: (rival ? ENEMY.rivalHull : ENEMY.navyHull) + bonus,
      fireTimer: 1.5 + random() * 1.5,
      weavePhase: random() * TAU,
      // Navy frigates tack: every couple of seconds they swing to the other side
      // of their course, which is what makes an interception look like sailing.
      tackTimer: 1 + random() * 2,
      tackSide: random() < 0.5 ? -1 : 1,
      active: true,
    });
    return 0;
  }

  /** A slow grey puff that hangs where a cannon just fired. */
  function puff(x, y, angle) {
    for (let i = 0; i < 5; i += 1) {
      const spread = (random() - 0.5) * 1.1;
      const back = 30 + random() * 40;
      state.particles.push({
        x: x + (random() - 0.5) * 10,
        y: y + (random() - 0.5) * 10,
        vx: -Math.cos(angle + spread) * back,
        vy: -Math.sin(angle + spread) * back,
        life: 0.9 + random() * 0.7,
        maxLife: 1.6,
        kind: 'puff',
        size: 7 + random() * 6,
      });
    }
  }

  function burst(x, y, kind, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TAU;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5 + random() * 0.5,
        maxLife: 1,
        kind,
        size: 2 + random() * 4,
      });
    }
  }

  function fireBall(fromX, fromY, angle, from) {
    state.balls.push({
      x: fromX + Math.cos(angle) * (PLAYER.radius + 6),
      y: fromY + Math.sin(angle) * (PLAYER.radius + 6),
      vx: Math.cos(angle) * BALL.speed,
      vy: Math.sin(angle) * BALL.speed,
      from,
      life: BALL.life,
      active: true,
    });
  }

  function playerFire(aim) {
    const p = state.player;
    if (!p.alive || p.reload > 0 || p.balls <= 0) return 0;
    const angle = aim
      ? angleTo(p.x, p.y, aim.x, aim.y)
      : p.heading;
    fireBall(p.x, p.y, angle, 'player');
    puff(p.x + Math.cos(angle) * (PLAYER.radius + 4), p.y + Math.sin(angle) * (PLAYER.radius + 4), angle);
    p.balls -= 1;
    // A fuller crew works the guns faster.
    p.reload = PLAYER.reload * (PLAYER.crew / Math.max(p.crew, PLAYER.minCrew));
    return EVENT_FIRE;
  }

  function damagePlayer(amount) {
    const p = state.player;
    if (!p.alive || p.invuln > 0) return 0;
    p.hull -= amount;
    p.invuln = PLAYER.invulnerable;
    // A hit breaks the streak: the combo multiplier falls back to x1.
    state.combo = 0;
    state.multiplier = 1;
    // The screen flashes red with the blow.
    state.flash = HIT_FLASH;
    if (p.crew > PLAYER.minCrew) p.crew -= 1;
    burst(p.x, p.y, 'smoke', 10, 90);
    if (p.hull <= 0) {
      p.hull = 0;
      p.alive = false;
      state.over = true;
      burst(p.x, p.y, 'fire', 26, 160);
      burst(p.x, p.y, 'smoke', 20, 110);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function sinkEnemy(enemy) {
    enemy.active = false;
    state.sunk += 1;
    const ghost = enemy.kind === 'ghost';
    if (ghost) state.ghostsSunk += 1;
    // The prize is paid at the current multiplier, then the streak grows: sink ships
    // without taking a hit and the next one pays more. The gold itself comes from
    // the wreck's spilled coins and from treasure, both paid at the multiplier.
    const mult = state.multiplier;
    const baseScore = ghost ? GHOST.sinkScore : ENEMY.sinkScore;
    state.score += baseScore * mult;
    state.combo += 1;
    let raised = 0;
    const next = Math.min(state.multiplier + 1, COMBO.max);
    if (next > state.multiplier) {
      state.multiplier = next;
      raised = EVENT_COMBO;
    }
    burst(enemy.x, enemy.y, 'fire', 22, 150);
    burst(enemy.x, enemy.y, 'smoke', 16, 100);
    burst(enemy.x, enemy.y, 'splash', 12, 120);
    if (ghost) burst(enemy.x, enemy.y, 'mist', 18, 90);
    // The wreck spills its gold: coins scatter on the water. A ghost's wreck
    // spills double — twice the coins of a living ship.
    const coins = ghost ? GHOST.spillCoins : 2 + Math.floor(random() * 2);
    for (let i = 0; i < coins; i += 1) {
      state.treasures.push({
        kind: KIND_COIN,
        x: clamp(enemy.x + (random() - 0.5) * 90, 40, FIELD.width - 40),
        y: clamp(enemy.y + (random() - 0.5) * 90, 50, FIELD.height - 40),
        bob: random() * TAU,
        active: true,
      });
    }
    if (random() < 0.35) spawnTreasure(KIND_KEG);
    return EVENT_SUNK | raised;
  }

  function collectTreasure(t) {
    const p = state.player;
    t.active = false;
    if (t.kind === KIND_COIN) {
      const value = TREASURE.coinValue * state.multiplier;
      p.gold += value;
      state.gold += value;
      state.score += value;
      burst(t.x, t.y, 'spark', 8, 70);
      return EVENT_COIN;
    }
    if (t.kind === KIND_CHEST) {
      const value = TREASURE.chestValue * state.multiplier;
      p.gold += value;
      state.gold += value;
      state.score += value;
      burst(t.x, t.y, 'spark', 16, 110);
      return EVENT_CHEST;
    }
    if (t.kind === KIND_KEG) {
      p.balls = Math.min(PLAYER.maxBalls, p.balls + TREASURE.kegBalls);
      burst(t.x, t.y, 'spark', 8, 70);
      return EVENT_KEG;
    }
    p.crew = Math.min(PLAYER.maxCrew, p.crew + TREASURE.sailorCrew);
    burst(t.x, t.y, 'spark', 8, 70);
    return EVENT_RESCUE;
  }

  function step(dt, sail, turn, fire, aim) {
    let events = 0;
    if (state.over || state.won) return events;
    state.time += dt;
    const p = state.player;

    // --- the player's ship ---
    if (p.alive) {
      p.heading += turn * PLAYER.turn * dt;
      if (sail > 0) p.speed = Math.min(PLAYER.maxSpeed, p.speed + PLAYER.accel * dt);
      else if (sail < 0) p.speed = Math.max(0, p.speed - PLAYER.accel * 1.6 * dt);
      else p.speed = Math.max(0, p.speed - PLAYER.drag * PLAYER.maxSpeed * dt * 0.35);
      p.x += Math.cos(p.heading) * p.speed * dt;
      p.y += Math.sin(p.heading) * p.speed * dt;
      // The chart's edge is shallow water: the ship holds off it.
      if (p.x < 30) { p.x = 30; p.speed *= 0.5; }
      if (p.x > FIELD.width - 30) { p.x = FIELD.width - 30; p.speed *= 0.5; }
      if (p.y < 30) { p.y = 30; p.speed *= 0.5; }
      if (p.y > FIELD.height - 30) { p.y = FIELD.height - 30; p.speed *= 0.5; }
      p.wake = Math.max(0, p.wake - dt);
      // The wake: foam flecks at the stern, and a spreading white trail that
      // widens and fades behind the ship as it sails.
      if (p.speed > 40 && random() < dt * 14) {
        const sternX = p.x - Math.cos(p.heading) * PLAYER.radius;
        const sternY = p.y - Math.sin(p.heading) * PLAYER.radius;
        state.particles.push({
          x: sternX,
          y: sternY,
          vx: (random() - 0.5) * 20,
          vy: (random() - 0.5) * 20,
          life: 0.7,
          maxLife: 0.7,
          kind: 'foam',
          size: 3 + random() * 4,
        });
        state.particles.push({
          x: sternX + (random() - 0.5) * 14,
          y: sternY + (random() - 0.5) * 14,
          vx: -Math.cos(p.heading) * p.speed * 0.15,
          vy: -Math.sin(p.heading) * p.speed * 0.15,
          life: 1.1 + random() * 0.4,
          maxLife: 1.5,
          kind: 'wake',
          size: 5 + random() * 5,
        });
      }
      if (p.reload > 0) p.reload -= dt;
      if (p.invuln > 0) p.invuln -= dt;
      if (fire) events |= playerFire(aim);
      // Ramming an island hurts and bounces the ship off.
      for (const island of state.islands) {
        const dx = p.x - island.x;
        const dy = p.y - island.y;
        const d = Math.hypot(dx, dy);
        const min = island.r + PLAYER.radius - 6;
        if (d < min && d > 0.01) {
          p.x = island.x + (dx / d) * min;
          p.y = island.y + (dy / d) * min;
          p.speed *= 0.4;
          events |= damagePlayer(ISLAND.ramDamage);
          burst(p.x, p.y, 'splash', 10, 100);
          events |= EVENT_SPLASH;
        }
      }
    }

    // --- enemies sail in and shoot ---
    if (state.toSpawn > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        events |= spawnEnemy();
        state.toSpawn -= 1;
        state.spawnTimer = WAVE.spawnInterval;
      }
    }
    for (const e of state.enemies) {
      if (!e.active) continue;
      // A rival pirate whose hull is nearly gone breaks off and runs for it.
      const fleeing = e.kind === 'rival' && e.hull <= 1;
      let want;
      let cruise;
      if (fleeing) {
        want = angleTo(p.x, p.y, e.x, e.y);
        cruise = Math.min(e.speed * 1.35, ENEMY.maxSpeed + 30);
        if (random() < dt * 2) burst(e.x, e.y, 'puff', 1, 20);
      } else if (e.kind === 'navy') {
        // A navy frigate does not chase where the player is: it sails to where the
        // player will be, leading the target by the closing time, and tacks across
        // its course as it closes, like a real interception.
        const dist = Math.hypot(p.x - e.x, p.y - e.y);
        const closing = Math.max(e.speed + p.speed, 60);
        const lead = dist / closing;
        const px = p.x + Math.cos(p.heading) * p.speed * lead;
        const py = p.y + Math.sin(p.heading) * p.speed * lead;
        want = angleTo(e.x, e.y, px, py);
        e.tackTimer -= dt;
        if (e.tackTimer <= 0) {
          e.tackSide = -e.tackSide;
          e.tackTimer = 2 + random() * 1.5;
        }
        want += 0.35 * e.tackSide;
        cruise = Math.min(e.speed, ENEMY.speed + state.wave * ENEMY.speedPerWave);
      } else if (e.kind === 'ghost') {
        // The Ghost Ship drifts through the fog on a weaving course, never quite
        // holding still, and it sails straight through islands: there is nothing
        // solid left in it to run aground on.
        want = angleTo(e.x, e.y, p.x, p.y);
        want += Math.sin(state.time * 0.8 + e.weavePhase) * 0.3;
        cruise = e.speed;
      } else {
        want = angleTo(e.x, e.y, p.x, p.y);
        cruise = Math.min(e.speed, ENEMY.speed + state.wave * ENEMY.speedPerWave);
      }
      const d = angleDelta(e.heading, want);
      const maxTurn = 1.5 * dt;
      e.heading += clamp(d, -maxTurn, maxTurn);
      e.x += Math.cos(e.heading) * cruise * dt;
      e.y += Math.sin(e.heading) * cruise * dt;
      e.x = clamp(e.x, -60, FIELD.width + 60);
      e.y = clamp(e.y, -60, FIELD.height + 60);
      // Islands turn an enemy aside — except a ghost, which drifts through them.
      if (e.kind !== 'ghost') {
        for (const island of state.islands) {
          const dx = e.x - island.x;
          const dy = e.y - island.y;
          const dist = Math.hypot(dx, dy);
          const min = island.r + ENEMY.radius - 4;
          if (dist < min && dist > 0.01) {
            e.x = island.x + (dx / dist) * min;
            e.y = island.y + (dy / dist) * min;
            e.heading += Math.PI / 2;
          }
        }
      }
      // Ramming the player hurts both ships.
      if (p.alive) {
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < ENEMY.radius + PLAYER.radius - 4) {
          e.hull -= 1;
          events |= damagePlayer(10);
          burst(e.x, e.y, 'splash', 8, 90);
          if (e.hull <= 0) events |= sinkEnemy(e);
        }
      }
      // Fire when the player is in range and roughly ahead. A fleeing pirate
      // has no stomach for a fight and holds its fire while it runs.
      e.fireTimer -= dt;
      const range = Math.hypot(p.x - e.x, p.y - e.y);
      if (!fleeing && p.alive && e.fireTimer <= 0 && range < ENEMY.fireRange && Math.abs(angleDelta(e.heading, want)) < 0.5) {
        const spread = (random() - 0.5) * 0.3;
        const shotAngle = want + spread;
        fireBall(e.x, e.y, shotAngle, 'enemy');
        puff(e.x + Math.cos(shotAngle) * (ENEMY.radius + 4), e.y + Math.sin(shotAngle) * (ENEMY.radius + 4), shotAngle);
        e.fireTimer = ENEMY.fireInterval * (0.8 + random() * 0.5);
        events |= EVENT_ENEMY_FIRE;
      }
    }

    // --- cannonballs fly ---
    for (const b of state.balls) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        b.active = false;
        if (b.life > 0) {
          burst(b.x, b.y, 'splash', 5, 60);
          events |= EVENT_SPLASH;
        } else {
          burst(clamp(b.x, 10, FIELD.width - 10), clamp(b.y, 10, FIELD.height - 10), 'splash', 6, 70);
          events |= EVENT_SPLASH;
        }
        continue;
      }
      // A player ball can sink an enemy; an enemy ball can hole the player.
      if (b.from === 'player') {
        for (const e of state.enemies) {
          if (!e.active) continue;
          const dx = b.x - e.x;
          const dy = b.y - e.y;
          if (dx * dx + dy * dy < (ENEMY.radius + BALL.radius) * (ENEMY.radius + BALL.radius)) {
            b.active = false;
            e.hull -= BALL.damage;
            burst(b.x, b.y, 'fire', 8, 90);
            if (e.hull <= 0) events |= sinkEnemy(e);
            break;
          }
        }
        if (b.active) {
          for (const island of state.islands) {
            const dx = b.x - island.x;
            const dy = b.y - island.y;
            if (dx * dx + dy * dy < island.r * island.r) {
              b.active = false;
              burst(b.x, b.y, 'splash', 6, 70);
              events |= EVENT_SPLASH;
              break;
            }
          }
        }
      } else if (p.alive) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        if (dx * dx + dy * dy < (PLAYER.radius + BALL.radius) * (PLAYER.radius + BALL.radius)) {
          b.active = false;
          events |= damagePlayer(BALL.enemyDamage);
        }
      }
    }

    // --- treasure drifts in and is picked up ---
    state.coinTimer -= dt;
    if (state.coinTimer <= 0) {
      const coins = state.treasures.filter((t) => t.active && t.kind === KIND_COIN).length;
      if (coins < TREASURE.maxCoins) spawnTreasure(KIND_COIN);
      state.coinTimer = TREASURE.coinInterval;
    }
    state.chestTimer -= dt;
    if (state.chestTimer <= 0) {
      spawnTreasure(KIND_CHEST);
      state.chestTimer = TREASURE.chestInterval;
    }
    state.kegTimer -= dt;
    if (state.kegTimer <= 0) {
      spawnTreasure(KIND_KEG);
      state.kegTimer = TREASURE.kegInterval;
    }
    state.sailorTimer -= dt;
    if (state.sailorTimer <= 0) {
      spawnTreasure(KIND_SAILOR);
      state.sailorTimer = TREASURE.sailorInterval;
    }
    if (p.alive) {
      for (const t of state.treasures) {
        if (!t.active) continue;
        t.bob += dt * 2;
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        if (dx * dx + dy * dy < TREASURE.pickup * TREASURE.pickup) {
          events |= collectTreasure(t);
        }
      }
    }

    // --- particles fade ---
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    state.balls = state.balls.filter((b) => b.active);
    state.enemies = state.enemies.filter((e) => e.active);
    state.treasures = state.treasures.filter((t) => t.active);

    // --- the wave ends when its ships are all sunk ---
    const anyEnemy = state.enemies.length > 0;
    if (state.toSpawn === 0 && !anyEnemy && !state.over && !state.won) {
      if (state.waveBreak <= 0) {
        state.waveBreak = 2.0;
        // The clear bonus is flat, on purpose: the combo multiplier already
        // doubles coin and chest gold, and paying the wave bonus at x5 as well
        // would hand over a fifth of the win in a single banner. The streak
        // still pays on every prize it touches — just not twice over here.
        const goldBonus = WAVE.clearBonus;
        const scoreBonus = WAVE.clearScore;
        state.score += scoreBonus;
        p.gold += goldBonus;
        state.gold += goldBonus;
        state.banner = {
          text: 'WAVE CLEARED',
          sub: `+${goldBonus} gold  ·  +${scoreBonus} score`,
          timer: WAVE.bannerSeconds,
          max: WAVE.bannerSeconds,
        };
        events |= EVENT_WAVE_CLEAR;
      } else {
        state.waveBreak -= dt;
        if (state.waveBreak <= 0) startWave(state.wave + 1);
      }
    }

    // --- the damage flash and the banner fade on their own clocks ---
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.banner) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }

    // --- the win: the hold is full of gold ---
    if (p.alive && state.gold >= WIN_GOLD && !state.won) {
      state.won = true;
      state.score += 500;
      burst(p.x, p.y, 'spark', 30, 150);
      events |= EVENT_WIN;
    }
    return events;
  }

  reset();

  return { state, reset, step, startWave };
}
