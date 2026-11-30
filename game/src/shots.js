// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so the
// frame is what a short game really looks like and the same seed always gives the same frame.
// The pilot sails toward the nearest treasure but weaves (so enemy shots aimed at where it was
// miss), turns away from islands, and fires at the nearest enemy in range. The start scene keeps
// the title screen and is restored to full health afterwards; the end scene lets a careless
// pilot sail straight and get sunk, as a hurried player is.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 16;
const BATTLE_SECONDS = 24;
const END_LIMIT_SECONDS = 600;

/** Steer toward the nearest treasure and fire at the nearest enemy in range. */
function autopilot(state, stepCount, reckless) {
  const p = state.player;
  if (!p.alive) return { sail: 0, turn: 0, fire: false, aim: null };
  // Nearest treasure to chase.
  let target = null;
  let bestD = Infinity;
  for (const t of state.treasures) {
    const d = (t.x - p.x) * (t.x - p.x) + (t.y - p.y) * (t.y - p.y);
    if (d < bestD) {
      bestD = d;
      target = t;
    }
  }
  // Nearest enemy to shoot at.
  let enemy = null;
  let enemyD = Infinity;
  for (const e of state.enemies) {
    const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
    if (d < enemyD) {
      enemyD = d;
      enemy = e;
    }
  }
  // The heading wanted: toward the treasure, blended toward the middle of the chart so the
  // ship stays in view, with a slow weave so shots aimed at where it was go wide.
  const tx = target ? target.x : FIELD.width / 2;
  const ty = target ? target.y : FIELD.height / 2;
  const blendX = tx * 0.7 + (FIELD.width / 2) * 0.3;
  const blendY = ty * 0.7 + (FIELD.height / 2) * 0.3;
  let want = Math.atan2(blendY - p.y, blendX - p.x);
  if (!reckless) {
    want += Math.sin(stepCount * STEP * 1.1) * 0.45;
  }
  // Turn away from an island dead ahead.
  let turn = 0;
  let dh = want - p.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  turn = dh > 0.15 ? 1 : dh < -0.15 ? -1 : 0;
  if (!reckless) {
    for (const island of state.islands) {
      const dx = island.x - p.x;
      const dy = island.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < island.r + 130) {
        const toIsland = Math.atan2(dy, dx);
        let di = toIsland - p.heading;
        while (di > Math.PI) di -= Math.PI * 2;
        while (di < -Math.PI) di += Math.PI * 2;
        if (Math.abs(di) < 0.9) turn = di > 0 ? -1 : 1;
      }
    }
  }
  const aim = enemy && enemyD < 430 * 430 ? { x: enemy.x, y: enemy.y } : null;
  const fire = aim !== null && p.balls > 0;
  return { sail: 1, turn, fire, aim };
}

/**
 * Set `world` to the named scene (start, play, battle or end; any other name is start) and
 * return the screen to draw over it, the best score to show, and the cannon aim to draw.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, 0, 0, false, null);
    }
    // The title screen shows a fresh ship, not one the opening enemies have already holed.
    const p = world.state.player;
    p.hull = PLAYER.hull;
    p.crew = PLAYER.crew;
    p.balls = PLAYER.balls;
    world.state.balls = [];
    world.state.score = 0;
    world.state.gold = 0;
    return { screen: SCREEN_TITLE, best: 0, aim: null };
  }
  const seconds = name === 'play' ? PLAY_SECONDS : name === 'battle' ? BATTLE_SECONDS : END_LIMIT_SECONDS;
  const reckless = name === 'end';
  let lastAim = null;
  let steps = 0;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const c = autopilot(world.state, steps, reckless);
    steps += 1;
    if (c.aim) lastAim = c.aim;
    const events = world.step(STEP, c.sail, c.turn, c.fire, c.aim);
    if (events & EVENT_OVER) break;
    if (events & EVENT_WIN) break;
  }
  if (world.state.won) return { screen: SCREEN_WIN, best: world.state.score, aim: lastAim };
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, aim: lastAim };
}
