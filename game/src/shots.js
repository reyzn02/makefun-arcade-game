// The screenshot scenes behind ?shot=start|play|boss|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// an autopilot that moves toward the nearest threat or ember, aims at the
// nearest enemy and fires — so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { FIELD, LANTERN, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 55;
const BOSS_SECONDS = 30;
const END_LIMIT_SECONDS = 420;
const END_SKILLED_SECONDS = 18;
const SAMPLE = 1 / 30;

/** Distance to the nearest living foe, for the autopilot's fire discipline. */
function nearestFoeDist(state) {
  let d = Infinity;
  const foes = state.boss ? [...state.enemies, state.boss] : state.enemies;
  for (const e of foes) {
    if (e.hp <= 0) continue;
    d = Math.min(d, Math.hypot(e.x - state.player.x, e.y - state.player.y));
  }
  return d;
}
function autopilotMove(state) {
  const p = state.player;
  // First duty: any shadow closing on the lantern is the target, wherever it is.
  let guard = null;
  let guardD = Infinity;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const dl = Math.hypot(e.x - LANTERN.x, e.y - LANTERN.y);
    if (dl < 150) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < guardD) { guardD = d; guard = e; }
    }
  }
  if (guard) {
    const dx = guard.x - p.x;
    const dy = guard.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
  let target = null;
  let bestD = Infinity;
  for (const em of state.embers) {
    const d = Math.hypot(em.x - p.x, em.y - p.y);
    if (d < bestD) { bestD = d; target = em; }
  }
  let prey = null;
  let preyD = Infinity;
  const foes = state.boss ? [...state.enemies, state.boss] : state.enemies;
  for (const e of foes) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < preyD) { preyD = d; prey = e; }
  }
  // Flee a foe that is about to touch the warden; otherwise hunt or collect.
  let danger = null;
  let dangerD = 85;
  for (const e of foes) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < dangerD) { dangerD = d; danger = e; }
  }
  let tx;
  let ty;
  if (danger) {
    tx = p.x + (p.x - danger.x);
    ty = p.y + (p.y - danger.y);
  } else if (target && (!prey || bestD < 120)) {
    tx = target.x;
    ty = target.y;
  } else if (prey) {
    // Hold a firing distance: close in when far, back off when too close.
    const d = Math.hypot(prey.x - p.x, prey.y - p.y) || 1;
    const want = 150;
    tx = p.x + ((prey.x - p.x) / d) * (d - want);
    ty = p.y + ((prey.y - p.y) / d) * (d - want);
  } else {
    tx = FIELD.width / 2 + 120;
    ty = FIELD.height / 2 + 80;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

function autopilotAim(state) {
  const p = state.player;
  let prey = null;
  let preyD = Infinity;
  const foes = state.boss ? [...state.enemies, state.boss] : state.enemies;
  for (const e of foes) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < preyD) { preyD = d; prey = e; }
  }
  if (prey) return { x: prey.x, y: prey.y };
  return { x: LANTERN.x, y: LANTERN.y - 160 };
}

/**
 * Set `world` to the named scene (start, play, boss or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 * The boss scene fast-forwards to wave 5 so the MOTH KING fills the frame.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'boss' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, { x: LANTERN.x, y: LANTERN.y - 160 }, false, false, false, null);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'boss') {
    state.wave = 5;
    state.waveState = 'intermission';
    state.intermission = 0.01;
    state.score = 12450;
    state.kills = 87;
    state.combo = 11;
    state.comboTimer = 2.5;
    state.multiplier = 2;
    state.novaStock = 2;
    state.fx.shield = true;
    let bossSeen = false;
    for (let i = 0; i < BOSS_SECONDS / STEP; i += 1) {
      // The boss wave fields a lean escort so the frame stays about the boss.
      if (state.waveState === 'fighting' && state.spawnQueue > 4) state.spawnQueue = 4;
      const move = autopilotMove(state);
      const aim = autopilotAim(state);
      // Dash away when anything closes in — the boss swoop is the killer.
      let nearestD = Infinity;
      const foes = state.boss ? [...state.enemies, state.boss] : state.enemies;
      for (const e of foes) {
        if (e.hp <= 0) continue;
        nearestD = Math.min(nearestD, Math.hypot(e.x - state.player.x, e.y - state.player.y));
      }
      const dash = state.player.dashCooldown <= 0 && nearestD < 120;
      if (world.step(STEP, move, aim, nearestFoeDist(state) < 420, dash, false, null) & EVENT_OVER) break;
      // Freeze the frame mid-fight: boss hurt, bar half gone, escort still swarming.
      if (state.boss) bossSeen = true;
      if (bossSeen && !state.boss) break;
      if (bossSeen && state.boss.hp < state.boss.maxHp * 0.6) break;
    }
    return { screen: state.player.lives === 0 || state.lanternLight <= 0 ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const careless = name === 'end';
  for (let i = 0; i < limit / STEP; i += 1) {
    // The end scene's pilot plays well for a while, then stops firing and
    // wanders — the night catches it, as it catches any hurried player who
    // forgets the lantern. The final score is a real one, earned in the sim.
    const goneCareless = careless && i > END_SKILLED_SECONDS / STEP;
    const move = goneCareless
      ? { x: Math.sin(i / 90), y: Math.cos(i / 70) }
      : autopilotMove(state);
    const aim = goneCareless ? { x: LANTERN.x, y: LANTERN.y - 160 } : autopilotAim(state);
    const fire = !goneCareless && nearestFoeDist(state) < 420;
    if (world.step(STEP, move, aim, fire, false, false, null) & EVENT_OVER) break;
  }
  if (name === 'play' && !overCheck(world)) {
    // Guarantee a busy cover: keep playing until at least five shadows are on screen.
    for (let i = 0; i < 20 / STEP && world.state.enemies.length + (world.state.boss ? 1 : 0) < 5; i += 1) {
      if (world.step(STEP, autopilotMove(state), autopilotAim(state), nearestFoeDist(state) < 420, false, false, null) & EVENT_OVER) break;
    }
  }
  const over = state.player.lives === 0 || state.lanternLight <= 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}

function overCheck(world) {
  return world.state.player.lives === 0 || world.state.lanternLight <= 0;
}
