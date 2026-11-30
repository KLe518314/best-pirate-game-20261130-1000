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
import { DRIFTWOOD, STORM, WHIRLPOOL } from './config.js';
import { CHAINSHOT, FLAGSHIP, WANTED, XMARK } from './config.js';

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
/** A storm is rolling in over the chart. */
export const EVENT_STORM = 16384;
/** Lightning struck inside the storm. */
export const EVENT_THUNDER = 32768;
/** Driftwood was fished aboard and patched the hull. */
export const EVENT_DRIFTWOOD = 65536;
/** A whirlpool opened up on the water. */
export const EVENT_WHIRLPOOL = 131072;
/** A Man-O-War flagship has sailed in on the horizon. */
export const EVENT_FLAGSHIP = 262144;
/** A buried chest was dug up at the X on the chart. */
export const EVENT_XMARK = 524288;
/** A navy frigate went down and the wanted level rose. */
export const EVENT_WANTED = 1048576;

export const KIND_COIN = 'coin';
export const KIND_CHEST = 'chest';
export const KIND_KEG = 'keg';
export const KIND_SAILOR = 'sailor';
export const KIND_DRIFTWOOD = 'driftwood';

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
    /** The wanted level: stars earned by sinking navy frigates, 0 to 5. */
    wanted: 0,
    /** Round shot or chain shot: what the guns are loaded with. */
    shotType: 'round',
    /** The buried chest's mark on the chart, or null while it is hidden. */
    xmark: null,
    /** Seconds until the next X mark appears, while none is on the chart. */
    xmarkTimer: 0,
    /** True while this wave still owes its flagship (every fifth wave). */
    flagshipDue: false,
    /** Consecutive sinkings since the last hit, and the prize multiplier they earn. */
    combo: 0,
    multiplier: 1,
    /** Seconds left of the red damage flash; 0 when the hull is unhurt. */
    flash: 0,
    /** The wave-clear banner on screen, or null. { text, sub, timer, max } */
    banner: null,
    /** Whirlpools turning on the water right now. */
    whirlpools: [],
    /** Seconds until the next storm; 0 and falling while one is overhead. */
    stormIn: 0,
    /** Seconds the storm overhead has left, and how long it lasts in all. */
    stormLeft: 0,
    stormTotal: 0,
    /** The storm wind's heading, and how hard it is blowing right now, 0 to 1. */
    stormWind: 0,
    stormStrength: 0,
    /** Seconds left of the lightning flash; 0 when the sky is dark again. */
    stormFlash: 0,
    /** Seconds until the next lightning strike inside the storm. */
    stormStrikes: 0,
    /** Seconds until the next driftwood plank and the next whirlpool arrive. */
    driftwoodTimer: 0,
    whirlTimer: 0,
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
      /** Seconds until the next island strike can bite: scraping along a shore
       *  is one long graze, not sixty separate wrecks a second. */
      ramCooldown: 0,
    };
  }

  function startWave(n) {
    state.wave = n;
    state.toSpawn = Math.min(2 + n, WAVE.maxEnemies);
    state.flagshipDue = n % FLAGSHIP.everyWave === 0;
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
    state.wanted = 0;
    state.shotType = 'round';
    state.xmark = null;
    state.xmarkTimer = XMARK.firstDelay;
    state.flagshipDue = false;
    state.combo = 0;
    state.multiplier = 1;
    state.flash = 0;
    state.banner = null;
    state.whirlpools = [];
    state.stormIn = STORM.firstDelayMin + random() * STORM.firstDelaySpan;
    state.stormLeft = 0;
    state.stormTotal = 0;
    state.stormWind = 0;
    state.stormStrength = 0;
    state.stormFlash = 0;
    state.stormStrikes = 0;
    state.driftwoodTimer = DRIFTWOOD.firstDelay;
    state.whirlTimer = WHIRLPOOL.firstDelay + random() * WHIRLPOOL.firstDelaySpan;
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

  /** Swap the guns between round shot and chain shot; returns the new load. */
  function toggleShot() {
    state.shotType = state.shotType === 'chain' ? 'round' : 'chain';
    return state.shotType;
  }

  /** Put a new X on the chart: open water, clear of the islands, drifting
   *  slowly on the current until the captain sails onto it. */
  function spawnXMark() {
    let x = 90 + random() * (FIELD.width - 180);
    let y = 100 + random() * (FIELD.height - 200);
    for (let tries = 0; tries < 10; tries += 1) {
      let clear = true;
      for (const isle of state.islands) {
        if (Math.hypot(x - isle.x, y - isle.y) < isle.r + 70) { clear = false; break; }
      }
      if (clear) break;
      x = 90 + random() * (FIELD.width - 180);
      y = 100 + random() * (FIELD.height - 200);
    }
    const driftAngle = random() * TAU;
    state.xmark = {
      x,
      y,
      vx: Math.cos(driftAngle) * XMARK.drift,
      vy: Math.sin(driftAngle) * XMARK.drift,
      phase: random() * TAU,
    };
  }

  /** The captain's boots hit the mark: the chest comes up, the gold is counted
   *  flat (the combo already pays on coins and chests), and a fresh mark
   *  appears somewhere else on the chart at once. */
  function digXMark() {
    const mark = state.xmark;
    state.xmark = null;
    const p = state.player;
    p.gold += XMARK.digGold;
    state.gold += XMARK.digGold;
    state.score += XMARK.digScore;
    burst(mark.x, mark.y, 'spark', 20, 130);
    burst(mark.x, mark.y, 'splash', 8, 80);
    state.banner = {
      text: 'BURIED CHEST!',
      sub: `+${XMARK.digGold} gold dug up at the X`,
      timer: WAVE.bannerSeconds,
      max: WAVE.bannerSeconds,
    };
    spawnXMark();
    return EVENT_XMARK;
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
    // Every fifth wave the first arrival is the boss: a Man-O-War flagship with
    // triple hull, slow and heavy, answering with three-ball broadsides.
    if (state.flagshipDue) {
      state.flagshipDue = false;
      state.enemies.push({
        kind: 'flagship',
        x,
        y,
        heading: angleTo(x, y, state.player.x, state.player.y),
        speed: FLAGSHIP.speed,
        hull: FLAGSHIP.hull + bonus,
        maxHull: FLAGSHIP.hull + bonus,
        radius: FLAGSHIP.radius,
        fireTimer: 2.5 + random() * 1.5,
        weavePhase: random() * TAU,
        tackTimer: 0,
        tackSide: 1,
        slowTimer: 0,
        active: true,
      });
      state.banner = {
        text: 'MAN-O-WAR FLAGSHIP',
        sub: 'Sink her for a fat bounty — mind the broadside',
        timer: WAVE.bannerSeconds + 0.8,
        max: WAVE.bannerSeconds + 0.8,
      };
      burst(x, y, 'smoke', 16, 90);
      return EVENT_FLAGSHIP;
    }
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
        slowTimer: 0,
        active: true,
      });
      burst(x, y, 'mist', 14, 60);
      return EVENT_GHOST;
    }
    // The wanted level tilts the spawn mix toward navy frigates: the more stars
    // on the captain's head, the more of the King's ships come looking for him.
    const navyBias = WANTED.navyBiasPerStar * state.wanted;
    const rival = random() < Math.max(0.05, 0.45 - navyBias);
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
      slowTimer: 0,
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

  function fireBall(fromX, fromY, angle, from, kind = 'round') {
    // A ball fired while its ship is still sailing in from the horizon must not
    // be born outside the chart and die before it flies: the muzzle is clamped
    // to the water the game actually plays on.
    const mx = clamp(fromX + Math.cos(angle) * (PLAYER.radius + 6), -20, FIELD.width + 20);
    const my = clamp(fromY + Math.sin(angle) * (PLAYER.radius + 6), -20, FIELD.height + 20);
    state.balls.push({
      x: mx,
      y: my,
      vx: Math.cos(angle) * BALL.speed,
      vy: Math.sin(angle) * BALL.speed,
      from,
      kind,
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
    fireBall(p.x, p.y, angle, 'player', state.shotType);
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
    const flagship = enemy.kind === 'flagship';
    if (ghost) state.ghostsSunk += 1;
    // The prize is paid at the current multiplier, then the streak grows: sink ships
    // without taking a hit and the next one pays more. The gold itself comes from
    // the wreck's spilled coins and from treasure, both paid at the multiplier.
    const mult = state.multiplier;
    const baseScore = flagship ? FLAGSHIP.sinkScore : ghost ? GHOST.sinkScore : ENEMY.sinkScore;
    state.score += baseScore * mult;
    state.combo += 1;
    let raised = 0;
    const next = Math.min(state.multiplier + 1, COMBO.max);
    if (next > state.multiplier) {
      state.multiplier = next;
      raised = EVENT_COMBO;
    }
    // Sinking a navy frigate puts another star on the captain's head, up to
    // five: the navy sends more ships after him, and they shoot faster.
    if (enemy.kind === 'navy' && state.wanted < WANTED.maxStars) {
      state.wanted += 1;
      raised |= EVENT_WANTED;
    }
    burst(enemy.x, enemy.y, 'fire', 22, 150);
    burst(enemy.x, enemy.y, 'smoke', 16, 100);
    burst(enemy.x, enemy.y, 'splash', 12, 120);
    if (ghost) burst(enemy.x, enemy.y, 'mist', 18, 90);
    // The wreck spills its gold: coins scatter on the water. A ghost's wreck
    // spills double — twice the coins of a living ship.
    const coins = flagship ? FLAGSHIP.spillCoins : ghost ? GHOST.spillCoins : 2 + Math.floor(random() * 2);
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
    // A flagship's wreck gives up a whole chest on top of the spilled coins.
    if (flagship) spawnTreasure(KIND_CHEST);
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
    if (t.kind === KIND_DRIFTWOOD) {
      // The crew fishes the plank aboard and nails it over the worst of the
      // holes: ten hull back, never more than the ship was built with.
      p.hull = Math.min(PLAYER.maxHull, p.hull + DRIFTWOOD.heal);
      burst(t.x, t.y, 'spark', 10, 80);
      return EVENT_DRIFTWOOD;
    }
    p.crew = Math.min(PLAYER.maxCrew, p.crew + TREASURE.sailorCrew);
    burst(t.x, t.y, 'spark', 8, 70);
    return EVENT_RESCUE;
  }

  /** Roll the clock for the next storm: a squall every minute or so, on the
   *  seeded dice, so the same seed always brings the same weather. */
  function rollStormClock() {
    state.stormIn = STORM.gapMin + random() * STORM.gapSpan;
  }

  /** A squall arrives: it lasts a dozen seconds or so, blows from a random
   *  quarter, and opens with a lightning strike to announce itself. */
  function openStorm() {
    state.stormTotal = STORM.durationMin + random() * STORM.durationSpan;
    state.stormLeft = state.stormTotal;
    state.stormWind = random() * TAU;
    state.stormFlash = 0.25;
    state.stormStrikes = 1 + random() * 2;
    state.stormStrength = 0;
    burst(state.player.x, state.player.y, 'mist', 10, 60);
    return EVENT_STORM;
  }

  /** A plank of driftwood rides in on the current, drifting slowly across the
   *  chart until the captain fishes it aboard or it washes away. */
  function spawnDriftwood() {
    let x = 60 + random() * (FIELD.width - 120);
    let y = 60 + random() * (FIELD.height - 120);
    for (let tries = 0; tries < 8; tries += 1) {
      let clear = true;
      for (const isle of state.islands) {
        const apart = Math.hypot(x - isle.x, y - isle.y);
        if (apart < isle.r + 46) { clear = false; break; }
      }
      if (clear) break;
      x = 60 + random() * (FIELD.width - 120);
      y = 60 + random() * (FIELD.height - 120);
    }
    state.treasures.push({
      kind: KIND_DRIFTWOOD,
      x,
      y,
      bob: random() * TAU,
      vx: (random() - 0.5) * 26,
      vy: (random() - 0.5) * 26,
      active: true,
    });
  }

  /** A whirlpool opens on open water, well clear of the player's ship and the
   *  islands, and turns there for half a minute before it spends itself. */
  function openWhirlpool() {
    const p = state.player;
    let x = 120 + random() * (FIELD.width - 240);
    let y = 120 + random() * (FIELD.height - 240);
    for (let tries = 0; tries < 10; tries += 1) {
      const farFromShip = Math.hypot(x - p.x, y - p.y) > 280;
      let offLand = true;
      for (const isle of state.islands) {
        if (Math.hypot(x - isle.x, y - isle.y) < isle.r + WHIRLPOOL.radius + 30) { offLand = false; break; }
      }
      if (farFromShip && offLand) break;
      x = 120 + random() * (FIELD.width - 240);
      y = 120 + random() * (FIELD.height - 240);
    }
    state.whirlpools.push({
      x,
      y,
      r: WHIRLPOOL.radius,
      spin: random() < 0.5 ? -1 : 1,
      life: WHIRLPOOL.life,
      maxLife: WHIRLPOOL.life,
      phase: random() * TAU,
    });
    burst(x, y, 'splash', 14, 110);
    return EVENT_WHIRLPOOL;
  }

  function step(dt, sail, turn, fire, aim) {
    let events = 0;
    if (state.over || state.won) return events;
    state.time += dt;
    // --- storms roll in on a seeded clock ---
    if (state.stormLeft > 0) {
      state.stormLeft -= dt;
      state.stormFlash = Math.max(0, state.stormFlash - dt);
      // The wind rises over the first two seconds and dies over the last two,
      // so a squall arrives and leaves instead of switching on and off.
      const rampIn = (state.stormTotal - state.stormLeft) / 2;
      const rampOut = state.stormLeft / 2;
      state.stormStrength = Math.max(0, Math.min(1, rampIn, rampOut));
      if (random() < STORM.rainRate * dt) {
        state.particles.push({
          x: random() * FIELD.width,
          y: -12,
          vx: Math.cos(state.stormWind) * 60 - 40,
          vy: 640 + random() * 160,
          life: 1.1,
          maxLife: 1.1,
          kind: 'rain',
          size: 14 + random() * 10,
        });
      }
      state.stormStrikes -= dt;
      if (state.stormStrikes <= 0) {
        state.stormFlash = 0.22;
        state.stormStrikes = STORM.strikeGap + random() * STORM.strikeSpan;
        events |= EVENT_THUNDER;
      }
      if (state.stormLeft <= 0) {
        state.stormStrength = 0;
        rollStormClock();
      }
    } else {
      state.stormIn -= dt;
      if (state.stormIn <= 0) {
        events |= openStorm();
      }
    }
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
      // A storm overhead shoves the ship downwind, sails or no sails.
      if (state.stormStrength > 0) {
        p.x += Math.cos(state.stormWind) * STORM.windPush * state.stormStrength * dt;
        p.y += Math.sin(state.stormWind) * STORM.windPush * state.stormStrength * dt;
        p.x = clamp(p.x, 30, FIELD.width - 30);
        p.y = clamp(p.y, 30, FIELD.height - 30);
      }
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
      if (p.ramCooldown > 0) p.ramCooldown -= dt;
      if (fire) events |= playerFire(aim);
      // Ramming an island hurts and bounces the ship off. The ship is pushed
      // back out every step it touches land, but the strike itself — the hull
      // damage, the spray and the sound — only fires once per graze: pressed
      // against a shore by wind and sail, the hull scrapes instead of
      // shattering sixty times a second.
      for (const island of state.islands) {
        const dx = p.x - island.x;
        const dy = p.y - island.y;
        const d = Math.hypot(dx, dy);
        const min = island.r + PLAYER.radius - 6;
        if (d < min && d > 0.01) {
          p.x = island.x + (dx / d) * min;
          p.y = island.y + (dy / d) * min;
          p.speed *= 0.4;
          if (p.ramCooldown <= 0) {
            p.ramCooldown = 0.5;
            events |= damagePlayer(ISLAND.ramDamage);
            burst(p.x, p.y, 'splash', 10, 100);
            events |= EVENT_SPLASH;
          }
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
      } else if (e.kind === 'flagship') {
        // The flagship holds a slow, straight course at the player and trusts
        // her broadside to do the talking: no tacking, no weaving, no running.
        want = angleTo(e.x, e.y, p.x, p.y);
        cruise = e.speed;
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
      // Chain shot shreds the rigging: a slowed ship crawls until her crew
      // clears the wreckage, whatever course she was holding.
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        cruise *= CHAINSHOT.speedFactor;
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
          const min = island.r + (e.radius || ENEMY.radius) - 4;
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
        if (dist < (e.radius || ENEMY.radius) + PLAYER.radius - 4) {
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
        if (e.kind === 'flagship') {
          // A flagship's broadside: three balls fanned across the player's course.
          for (let v = 0; v < FLAGSHIP.volley; v += 1) {
            const off = (v - 1) * FLAGSHIP.volleySpread;
            fireBall(e.x, e.y, shotAngle + off, 'enemy');
            puff(e.x + Math.cos(shotAngle + off) * (FLAGSHIP.radius + 4), e.y + Math.sin(shotAngle + off) * (FLAGSHIP.radius + 4), shotAngle + off);
          }
        } else {
          fireBall(e.x, e.y, shotAngle, 'enemy');
          puff(e.x + Math.cos(shotAngle) * (ENEMY.radius + 4), e.y + Math.sin(shotAngle) * (ENEMY.radius + 4), shotAngle);
        }
        // A flagship takes her time between broadsides; a wanted captain finds
        // the frigates shooting back faster with every star on his head.
        if (e.kind === 'flagship') {
          e.fireTimer = FLAGSHIP.fireInterval * (0.8 + random() * 0.5);
        } else {
          const wantedFactor = e.kind === 'navy'
            ? Math.max(WANTED.minFireFactor, 1 - WANTED.fireFactorPerStar * state.wanted)
            : 1;
          e.fireTimer = ENEMY.fireInterval * (0.8 + random() * 0.5) * wantedFactor;
        }
        events |= EVENT_ENEMY_FIRE;
      }
    }

    // --- whirlpools drag at the ship ---
    for (const w of state.whirlpools) {
      w.life -= dt;
      w.phase += dt * 2.2;
      if (!p.alive) continue;
      const dx = w.x - p.x;
      const dy = w.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < WHIRLPOOL.grip && dist > 4) {
        // The pull bites harder the closer the ship gets to the middle, and the
        // spin turns her heading round, so the rudder stops answering cleanly.
        const grip = 1 - dist / WHIRLPOOL.grip;
        const pull = WHIRLPOOL.pull * (0.35 + grip);
        p.x += (dx / dist) * pull * dt;
        p.y += (dy / dist) * pull * dt;
        p.heading += WHIRLPOOL.spin * grip * dt * w.spin;
        if (random() < dt * 6) {
          state.particles.push({
            x: p.x + (random() - 0.5) * 30,
            y: p.y + (random() - 0.5) * 30,
            vx: (random() - 0.5) * 30,
            vy: (random() - 0.5) * 30,
            life: 0.6,
            maxLife: 0.6,
            kind: 'foam',
            size: 3 + random() * 3,
          });
        }
      }
    }
    state.whirlpools = state.whirlpools.filter((w) => w.life > 0);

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
          if (dx * dx + dy * dy < ((e.radius || ENEMY.radius) + BALL.radius) * ((e.radius || ENEMY.radius) + BALL.radius)) {
            b.active = false;
            // Chain shot hits half as hard but shreds the rigging: the enemy
            // crawls for a few seconds while her crew clears the wreckage.
            if (b.kind === 'chain') {
              e.hull -= CHAINSHOT.damage;
              e.slowTimer = CHAINSHOT.slowSeconds;
              burst(b.x, b.y, 'spark', 6, 70);
            } else {
              e.hull -= BALL.damage;
            }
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

    // --- driftwood floats by, and whirlpools open on the water ---
    state.driftwoodTimer -= dt;
    if (state.driftwoodTimer <= 0) {
      const afloat = state.treasures.filter((t) => t.active && t.kind === KIND_DRIFTWOOD).length;
      if (afloat < DRIFTWOOD.maxAfloat) spawnDriftwood();
      state.driftwoodTimer = DRIFTWOOD.interval + random() * DRIFTWOOD.intervalSpan;
    }
    state.whirlTimer -= dt;
    if (state.whirlTimer <= 0) {
      if (state.whirlpools.length < WHIRLPOOL.maxActive) events |= openWhirlpool();
      state.whirlTimer = WHIRLPOOL.gapMin + random() * WHIRLPOOL.gapSpan;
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
    // --- the X on the chart: a buried chest, drifting on the current ---
    if (!state.xmark) {
      state.xmarkTimer -= dt;
      if (state.xmarkTimer <= 0) spawnXMark();
    } else {
      const mark = state.xmark;
      mark.x += mark.vx * dt;
      mark.y += mark.vy * dt;
      if (mark.x < 40 || mark.x > FIELD.width - 40) mark.vx = -mark.vx;
      if (mark.y < 50 || mark.y > FIELD.height - 50) mark.vy = -mark.vy;
      mark.x = clamp(mark.x, 40, FIELD.width - 40);
      mark.y = clamp(mark.y, 50, FIELD.height - 50);
      if (p.alive) {
        const dx = mark.x - p.x;
        const dy = mark.y - p.y;
        if (dx * dx + dy * dy < XMARK.pickup * XMARK.pickup) {
          events |= digXMark();
        }
      }
    }
    if (p.alive) {
      for (const t of state.treasures) {
        if (!t.active) continue;
        t.bob += dt * 2;
        // Driftwood rides the current, slow and steady, and turns back off the
        // shallows at the chart's edge instead of washing out of the game.
        if (t.kind === KIND_DRIFTWOOD) {
          t.x += (t.vx || 0) * dt;
          t.y += (t.vy || 0) * dt;
          if (t.x < 24 || t.x > FIELD.width - 24) t.vx = -(t.vx || 0);
          if (t.y < 24 || t.y > FIELD.height - 24) t.vy = -(t.vy || 0);
        }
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

  return { state, reset, step, startWave, toggleShot };
}
