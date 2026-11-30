// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, game over and victory.
//
// ?seed=N fixes the treasure and island layout. ?shot=start|play|battle|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { SCORE_LOG } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CHEST, EVENT_COIN, EVENT_COMBO, EVENT_ENEMY_FIRE, EVENT_FIRE, EVENT_GHOST, EVENT_HIT, EVENT_KEG, EVENT_OVER, EVENT_RESCUE, EVENT_SPLASH, EVENT_SUNK, EVENT_WAVE_CLEAR, EVENT_WIN } from './world.js';
import { EVENT_DRIFTWOOD, EVENT_STORM, EVENT_THUNDER, EVENT_WHIRLPOOL } from './world.js';
import { EVENT_FLAGSHIP, EVENT_WANTED, EVENT_XMARK } from './world.js';
import { ACTION_CONFIRM, ACTION_FIRE, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { ACTION_CHAIN } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** The captain's log: the five best voyages, kept in localStorage as
 *  { score, gold, when } entries, best first. A torn or foreign entry is
 *  dropped rather than trusted. */
function readScores() {
  try {
    const raw = window.localStorage.getItem(SCORE_LOG.key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => entry && Number.isFinite(entry.score))
      .slice(0, SCORE_LOG.max);
  } catch {
    return [];
  }
}

function recordScore(score, gold) {
  const log = readScores();
  log.push({ score, gold, when: new Date().toISOString() });
  log.sort((a, b) => b.score - a.score);
  const kept = log.slice(0, SCORE_LOG.max);
  try {
    window.localStorage.setItem(SCORE_LOG.key, JSON.stringify(kept));
  } catch {
    // Storage can be off: the log then lasts this visit only.
  }
  return kept;
}

function playEvents(events) {
  if (events & EVENT_FIRE) audio.cannon();
  if (events & EVENT_ENEMY_FIRE) audio.enemyCannon();
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_SUNK) audio.sink();
  if (events & EVENT_SPLASH) audio.splash();
  if (events & EVENT_COIN) audio.coin();
  if (events & EVENT_CHEST) audio.chest();
  if (events & EVENT_KEG) audio.coin();
  if (events & EVENT_RESCUE) audio.chest();
  if (events & EVENT_GHOST) audio.ghostWail();
  if (events & EVENT_FLAGSHIP) audio.flagshipHorn();
  if (events & EVENT_XMARK) audio.chest();
  if (events & EVENT_COMBO) audio.comboChime(world.state.multiplier);
  if (events & EVENT_WAVE_CLEAR) audio.waveFanfare();
  if (events & EVENT_STORM) audio.thunder();
  if (events & EVENT_THUNDER) audio.thunder();
  if (events & EVENT_DRIFTWOOD) audio.repair();
  if (events & EVENT_WHIRLPOOL) audio.splash();
  if (events & EVENT_WIN) audio.victory();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.aim, 8, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let scores = readScores();
  let accumulator = 0;
  let last = performance.now();
  let muted = false;
  // The clock the sea runs on: it stops while paused, so clouds, gulls and fog
  // freeze with the ships instead of drifting on behind the PAUSED overlay.
  let visualTime = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather 200 gold to take the Crimson Treasure.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    scores = recordScore(world.state.score, world.state.gold);
    announce(won
      ? `Victory. The Crimson Treasure is yours. Score ${world.state.score}. Best ${best}.`
      : `Game over. Your ship has sunk. Score ${world.state.score}. Best ${best}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > MAX_FRAME) elapsed = MAX_FRAME;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
    }
    if (actions & ACTION_CHAIN && screen === SCREEN_PLAY) {
      const load = world.toggleShot();
      announce(load === 'chain'
        ? 'Chain shot loaded: half damage, but it shreds the rigging and slows the enemy.'
        : 'Round shot loaded.');
    }
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      audio.pauseBlip();
      announce(screen === SCREEN_PAUSED
        ? 'Paused. Press P to resume.'
        : 'Playing.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
        startGame();
      }
    }

    if (screen !== SCREEN_PAUSED) visualTime += elapsed;
    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      let fired = false;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const fire = !fired && (actions & ACTION_FIRE) !== 0;
        if (fire) fired = true;
        const events = world.step(
          STEP,
          input.sail(),
          input.turn(),
          fire,
          input.aim(),
        );
        playEvents(events);
        if (events & EVENT_COMBO) {
          announce(`Combo x${world.state.multiplier}. Sinking ships without a hit pays ${world.state.multiplier} times.`);
        }
        if (events & EVENT_WANTED) {
          announce(`Wanted level ${world.state.wanted} of 5. The navy is sending more frigates, and they shoot faster.`);
        }
        if (events & EVENT_OVER) {
          endGame(false);
          break;
        }
        if (events & EVENT_WIN) {
          endGame(true);
          break;
        }
      }
    }

    // The mouse aim is shown only while playing.
    const aim = screen === SCREEN_PLAY ? input.aim() : null;
    renderer.draw(world.state, screen, best, aim, visualTime, muted, scores);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
