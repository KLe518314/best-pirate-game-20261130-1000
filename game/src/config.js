// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The sea is a chart: faint lat/long lines, a compass rose, dotted routes and X marks.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gold needed to win the Crimson Treasure. */
export const WIN_GOLD = 200;

export const PLAYER = {
  radius: 26,
  /** Top sailing speed, px/s. */
  maxSpeed: 210,
  /** How fast the sails pick up / drop speed, px/s^2. */
  accel: 150,
  drag: 0.55,
  /** Turning speed, radians/s. */
  turn: 2.1,
  hull: 100,
  maxHull: 100,
  /** Cannonballs carried at the start and the most that fit in the hold. */
  balls: 14,
  maxBalls: 24,
  crew: 12,
  maxCrew: 16,
  minCrew: 4,
  /** Base seconds between cannon shots; a fuller crew reloads faster. */
  reload: 0.85,
  /** Brief protection after a hit, seconds. */
  invulnerable: 1.5,
};

export const BALL = {
  speed: 560,
  /** Seconds a cannonball flies before it splashes out. */
  life: 1.5,
  radius: 5,
  /** Hull damage a player ball does to an enemy ship. */
  damage: 1,
  /** Hull damage an enemy ball does to the player. */
  enemyDamage: 8,
};

export const ENEMY = {
  /** Hull of a navy frigate / rival pirate at wave 1; +1 every 3 waves. */
  navyHull: 2,
  rivalHull: 3,
  speed: 95,
  speedPerWave: 6,
  maxSpeed: 165,
  /** How close an enemy gets before it opens fire, px. */
  fireRange: 430,
  /** Seconds between enemy shots. */
  fireInterval: 3.2,
  /** Gold dropped when one sinks, before the coins scatter. */
  sinkGold: 15,
  /** Score for sinking one. */
  sinkScore: 50,
  radius: 24,
};

/** The Ghost Ship: a pale, half-seen raider that drifts out of the fog from wave 2 on.
 *  Faster than a frigate, worth double gold when sunk, and it sails straight through
 *  islands — there is nothing solid left in it to run aground on. */
export const GHOST = {
  hull: 2,
  /** Base speed; it outruns a frigate and nearly keeps up with the player. */
  speed: 185,
  speedPerWave: 4,
  maxSpeed: 220,
  /** Chance that a spawned enemy is a ghost, once the wave allows it. */
  spawnChance: 0.16,
  minWave: 2,
  /** Score for sinking one, before the combo multiplier. */
  sinkScore: 100,
  /** Coins spilled when one goes down (a normal wreck spills 2-3). */
  spillCoins: 5,
  radius: 24,
};

/** The combo multiplier: sink ships without taking a hit and every prize pays more.
 *  The first sinking pays at x1; each further sinking in the streak raises the
 *  multiplier by one, up to the cap. Any hull damage resets the streak to x1. */
export const COMBO = {
  max: 5,
};

/** The little chart in the corner: where the ship, the islands, the treasure and
 *  the trouble are, all at a glance. Drawn live, so it never goes stale. */
export const MINIMAP = {
  x: 1096,
  y: 556,
  width: 172,
  height: 148,
};

/** Storms: the sea turns on the captain on a seeded clock. The first squall
 *  arrives early in a voyage, then one rolls through every minute or so, darkens
 *  the chart, hammers rain down and shoves the ship with its wind. */
export const STORM = {
  firstDelayMin: 12,
  firstDelaySpan: 6,
  gapMin: 42,
  gapSpan: 22,
  durationMin: 12,
  durationSpan: 6,
  /** How hard the wind shoves the ship while the squall is overhead, px/s. */
  windPush: 46,
  /** How dark the squall makes the chart at its worst, 0 to 1. */
  gloom: 0.42,
  /** Rain streaks spawned each second while it rains. */
  rainRate: 48,
  /** Seconds between lightning strikes inside a storm. */
  strikeGap: 3.5,
  strikeSpan: 2.5,
};

/** Driftwood: broken spars and planks that float by on the current. Sail over one
 *  and the crew fishes it aboard to patch the hull. */
export const DRIFTWOOD = {
  heal: 10,
  firstDelay: 8,
  interval: 14,
  intervalSpan: 6,
  maxAfloat: 3,
  pickup: 40,
};

/** Whirlpools: a swirling hole in the chart that drags a ship toward its middle
 *  and spins her round. Sail clear of the rim and she lets go; dawdle and the
 *  spin takes the rudder out of the captain's hands. */
export const WHIRLPOOL = {
  firstDelay: 12,
  firstDelaySpan: 6,
  gapMin: 30,
  gapSpan: 20,
  life: 26,
  maxActive: 2,
  radius: 64,
  /** The distance inside which the pull takes hold, px. */
  grip: 170,
  /** Pull at the rim, px/s; it grows stronger toward the middle. */
  pull: 150,
  /** How fast the spin turns the ship's heading, radians/s. */
  spin: 1.4,
};

/** The captain's log: the five best voyages, kept between visits. */
export const SCORE_LOG = {
  key: 'blacksail.scores',
  max: 5,
};

export const TREASURE = {
  coinValue: 5,
  chestValue: 25,
  kegBalls: 6,
  sailorCrew: 2,
  /** Seconds between coin spawns; a chest every ~24 s, a keg ~18 s, a sailor ~30 s. */
  coinInterval: 2.2,
  chestInterval: 24,
  kegInterval: 18,
  sailorInterval: 30,
  maxCoins: 7,
  /** How close the ship must sail to pick a treasure up, px. */
  pickup: 36,
};

export const ISLAND = {
  /** Islands are placed by seed; each has a radius in this range. */
  minR: 46,
  maxR: 78,
  count: 4,
  /** Hull damage for ramming an island. */
  ramDamage: 8,
};

/** Waves: wave N fields 2+N enemies (capped), spawned one at a time. */
export const WAVE = {
  spawnInterval: 2.4,
  maxEnemies: 9,
  /** Gold bonus for clearing a wave. */
  clearBonus: 20,
  clearScore: 100,
  /** Seconds the WAVE CLEARED banner stays on the water. */
  bannerSeconds: 2.2,
};

/** How long the red damage flash lingers after the hull is hit, in seconds. */
export const HIT_FLASH = 0.45;

export const PALETTE = {
  seaDeep: '#0b3d66',
  seaShallow: '#14608f',
  seaLine: '#1d7fb5',
  foam: '#cfeef7',
  chartLine: 'rgba(210, 235, 245, 0.13)',
  chartInk: 'rgba(220, 240, 250, 0.55)',
  sand: '#d9c27a',
  palm: '#2f7d4f',
  palmDark: '#256b42',
  hull: '#6b4423',
  hullDark: '#4e2f16',
  deck: '#a9804f',
  sail: '#f4ead2',
  sailShadow: '#d9c9a3',
  navySail: '#eef1f5',
  rivalSail: '#3a3f4a',
  flag: '#14181f',
  flagRed: '#b03030',
  gold: '#f2c94c',
  goldDark: '#c79a2e',
  chest: '#7a4a21',
  keg: '#5d3a1e',
  ball: '#1a1d22',
  panel: 'rgba(10, 26, 40, 0.78)',
  panelEdge: 'rgba(210, 235, 245, 0.35)',
  text: '#eef6fa',
  muted: '#9fc3d4',
  hurt: '#e5534b',
  heal: '#58c98a',
  arc: '#ffe9a8',
  /** The Ghost Ship's pale, half-seen green. */
  ghostSail: '#cfe8c9',
  ghostSailShadow: '#9dbf9a',
  ghostHull: '#8fae94',
  ghostHullDark: '#5f7d66',
  ghostGlow: 'rgba(160, 220, 170, 0.30)',
  /** Cannon smoke and the fog the Ghost Ship drifts through. */
  smokePuff: 'rgba(205, 210, 215, 0.85)',
  mist: 'rgba(220, 235, 240, 0.16)',
  /** The red edge of the damage vignette. */
  flashRed: 'rgba(229, 83, 75, 0.55)',
  bannerGold: '#ffd76a',
  /** Storm gloom, rain streaks and the lightning flash. */
  stormGloom: 'rgba(8, 16, 30, 0.42)',
  rainStreak: 'rgba(200, 220, 235, 0.45)',
  lightning: 'rgba(240, 246, 255, 0.85)',
  /** The little chart's dark box and pale edge. */
  chartBox: 'rgba(10, 26, 40, 0.72)',
  chartEdge: 'rgba(210, 235, 245, 0.4)',
  /** The whirlpool's cold swirl and the driftwood's wet timber. */
  whirl: '#7fd4c0',
  whirlDeep: '#2e7d6e',
  driftwood: '#9a6b3f',
  driftwoodDark: '#6e4a26',
  /** The flagship's dark-red sails, near-black hull and gold trim. */
  flagshipSail: '#7a1f1f',
  flagshipSailShadow: '#4a1212',
  flagshipHull: '#33201a',
  flagshipHullDark: '#1c0f08',
  flagshipTrim: '#c79a2e',
  /** The red X of a buried chest and its pulsing gold ring. */
  xmarkRed: '#d43d2a',
  xmarkGold: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'blacksail.best';

/** The Man-O-War flagship: the boss that sails in on every fifth wave. Triple
 *  hull, slow and heavy, and she answers with a three-ball broadside; sinking
 *  her pays a fat bounty in gold and score. */
export const FLAGSHIP = {
  /** Hull at wave 5, before the +1 per 3 waves bonus every enemy shares. */
  hull: 9,
  /** She is slow: a frigate can outrun her, but she does not need to chase. */
  speed: 70,
  /** Her drawn size is larger than a frigate's, and her shot comes from it. */
  radius: 32,
  /** Seconds between broadsides; each broadside is three balls at once. */
  fireInterval: 4.6,
  /** Balls in one broadside. */
  volley: 3,
  /** The spread between the three balls of a broadside, in radians. */
  volleySpread: 0.14,
  /** Score for sinking her, before the combo multiplier. */
  sinkScore: 300,
  /** Coins spilled from the wreck, on top of the chest she drops. */
  spillCoins: 8,
  /** Waves a flagship sails in on: every fifth wave. */
  everyWave: 5,
};

/** X marks the spot: a buried chest marked on the chart. Sail onto the mark
 *  to dig it up, and a fresh mark appears somewhere else on the chart at once. */
export const XMARK = {
  /** Gold in the buried chest. */
  digGold: 40,
  /** Score for digging one up. */
  digScore: 40,
  /** Seconds before the first mark appears on the chart. */
  firstDelay: 10,
  /** How close the ship must sail to dig the chest up, px. */
  pickup: 46,
  /** How fast the mark drifts on the current, px/s. */
  drift: 9,
};

/** Chain shot: two balls joined by a chain, loaded with the C key. It hits
 *  half as hard as round shot, but it shreds the enemy's rigging and slows
 *  her sharply for a few seconds. */
export const CHAINSHOT = {
  /** Hull damage of one chain-shot hit (round shot does 1). */
  damage: 0.5,
  /** Seconds an enemy stays slowed after a chain-shot hit. */
  slowSeconds: 3,
  /** The enemy's speed while slowed, as a fraction of her normal speed. */
  speedFactor: 0.45,
};

/** The wanted level: sinking navy frigates puts a price on the captain's head.
 *  More stars mean more frigates on the water, and they shoot faster. */
export const WANTED = {
  /** The most stars on the captain's head. */
  maxStars: 5,
  /** How much each star shifts the spawn mix toward navy frigates. */
  navyBiasPerStar: 0.08,
  /** How much each star shortens a frigate's time between shots. */
  fireFactorPerStar: 0.07,
  /** A frigate never shoots faster than this fraction of her base interval. */
  minFireFactor: 0.6,
};
