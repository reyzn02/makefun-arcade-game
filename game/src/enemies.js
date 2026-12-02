// The enemy roster of LANTERNFALL: what spawns each wave, how each kind moves,
// and how the three bosses attack. The world owns the lists; this file owns the
// spawn tables and the steering for every behaviour tag in config.js.
import { BOSS_KINDS, BOSS_ORDER, ENEMY_KINDS, FIELD, LANTERN, WAVES } from './config.js';

let nextId = 1;

/** Pick a spawn point on a random field edge, outside the lantern's risk ring. */
export function edgeSpawn(random) {
  const side = Math.floor(random.next() * 4);
  const m = 26;
  if (side === 0) return { x: random.range(m, FIELD.width - m), y: m };
  if (side === 1) return { x: random.range(m, FIELD.width - m), y: FIELD.height - m };
  if (side === 2) return { x: m, y: random.range(m, FIELD.height - m) };
  return { x: FIELD.width - m, y: random.range(m, FIELD.height - m) };
}

export function makeEnemy(kind, random, wave) {
  const def = ENEMY_KINDS[kind];
  const p = edgeSpawn(random);
  const hpScale = 1 + Math.floor((wave - 1) / 4);
  return {
    id: nextId += 1, kind, x: p.x, y: p.y,
    vx: 0, vy: 0, hp: def.hp + (kind === 'gloom' || kind === 'splitter' ? hpScale - 1 : 0),
    maxHp: def.hp + (kind === 'gloom' || kind === 'splitter' ? hpScale - 1 : 0),
    radius: def.radius, speed: def.speed * (1 + Math.min(0.6, (wave - 1) * 0.03)),
    score: def.score, colour: def.colour, behaviour: def.behaviour,
    angle: random.range(0, Math.PI * 2), t: random.range(0, 10),
    shootTimer: random.range(1.2, 2.4), blinkTimer: random.range(1.5, 3),
    flash: 0, spawnShield: 0.5,
  };
}

export function makeBoss(kindKey, random) {
  const def = BOSS_KINDS[kindKey];
  return {
    id: nextId += 1, kind: kindKey, isBoss: true, name: def.name,
    x: FIELD.width / 2, y: 90, vx: 0, vy: 0,
    hp: def.hp, maxHp: def.hp, radius: def.radius, speed: def.speed,
    score: def.score, colour: def.colour, pattern: def.pattern,
    angle: 0, t: 0, attackTimer: 2.2, flash: 0, spawnShield: 1,
  };
}

/** Which kinds may appear on this wave, with weights — new kinds unlock as waves climb. */
export function waveTable(wave) {
  const table = [['wisp', 10]];
  if (wave >= 2) table.push(['dart', 6]);
  if (wave >= 3) table.push(['spitter', 4]);
  if (wave >= 4) table.push(['splitter', 4]);
  if (wave >= 6) table.push(['weaver', 4]);
  if (wave >= 7) table.push(['phantom', 4]);
  if (wave >= 8) table.push(['gloom', 3]);
  return table;
}

export function pickKind(random, wave) {
  const table = waveTable(wave);
  let total = 0;
  for (const [, w] of table) total += w;
  let roll = random.next() * total;
  for (const [kind, w] of table) {
    roll -= w;
    if (roll <= 0) return kind;
  }
  return 'wisp';
}

/** How many ordinary enemies a wave fields (boss waves field fewer, the boss is the wave). */
export function waveBudget(wave) {
  const base = WAVES.baseBudget + (wave - 1) * WAVES.budgetPerWave;
  return wave % WAVES.bossEvery === 0 ? Math.ceil(base * 0.55) : base;
}

export function bossForWave(wave) {
  const bossIndex = Math.floor(wave / WAVES.bossEvery) - 1;
  return BOSS_ORDER[((bossIndex % BOSS_ORDER.length) + BOSS_ORDER.length) % BOSS_ORDER.length];
}

function steerToward(e, tx, ty, speed, dt) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.vx = (dx / d) * speed;
  e.vy = (dy / d) * speed;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
}

/**
 * Move one enemy for a step. Returns an event string when it fires:
 * 'shoot' (spitter orb), 'spawnWisplet' (weaver), 'reachedLantern' (touched the
 * lantern — the world charges the light and removes the enemy).
 */
export function steerEnemy(e, state, dt) {
  e.t += dt;
  if (e.spawnShield > 0) e.spawnShield -= dt;
  if (e.flash > 0) e.flash -= dt;
  const player = state.player;
  const lx = LANTERN.x;
  const ly = LANTERN.y;
  switch (e.behaviour) {
    case 'seekLantern':
      steerToward(e, lx, ly, e.speed, dt);
      break;
    case 'chasePlayer': {
      // Darts weave side to side while they close in, so their path stays readable.
      const wobble = Math.sin(e.t * 5) * 0.7;
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      e.x += (nx * e.speed + -ny * wobble * e.speed * 0.6) * dt;
      e.y += (ny * e.speed + nx * wobble * e.speed * 0.6) * dt;
      break;
    }
    case 'keepDistance': {
      const d = Math.hypot(player.x - e.x, player.y - e.y) || 1;
      if (d < 210) steerToward(e, e.x + (e.x - player.x), e.y + (e.y - player.y), e.speed, dt);
      else steerToward(e, lx, ly, e.speed * 0.6, dt);
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 2.1 + state.random.next() * 0.8;
        return 'shoot';
      }
      break;
    }
    case 'orbitLantern': {
      e.angle += dt * 0.9;
      const r = 190 + Math.sin(e.t * 1.7) * 34;
      const tx = lx + Math.cos(e.angle) * r;
      const ty = ly + Math.sin(e.angle) * r;
      steerToward(e, tx, ty, e.speed * 1.4, dt);
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 4.5;
        return 'spawnWisplet';
      }
      break;
    }
    case 'blink': {
      e.blinkTimer -= dt;
      if (e.blinkTimer <= 0) {
        e.blinkTimer = 2.2 + state.random.next() * 1.4;
        const a = state.random.range(0, Math.PI * 2);
        const r = state.random.range(90, 260);
        e.x = Math.min(FIELD.width - 30, Math.max(30, player.x + Math.cos(a) * r));
        e.y = Math.min(FIELD.height - 30, Math.max(30, player.y + Math.sin(a) * r));
      } else {
        steerToward(e, player.x, player.y, e.speed, dt);
      }
      break;
    }
    default:
      steerToward(e, lx, ly, e.speed, dt);
  }
  if (Math.hypot(e.x - lx, e.y - ly) < LANTERN.radius + e.radius * 0.5) return 'reachedLantern';
  return null;
}

/**
 * Move a boss for a step. Returns a list of attack events for the world to
 * turn into enemy bullets or spawns: 'spawnWisp', 'ring', 'spiral'.
 */
export function steerBoss(boss, state, dt) {
  boss.t += dt;
  if (boss.flash > 0) boss.flash -= dt;
  if (boss.spawnShield > 0) boss.spawnShield -= dt;
  const events = [];
  const player = state.player;
  if (boss.pattern === 'swoopSpawn') {
    // Moth King: slow drift across the top, then a fast swoop at the player.
    const phase = boss.t % 4;
    if (phase < 2.6) {
      steerToward(boss, FIELD.width / 2 + Math.sin(boss.t * 0.8) * 300, 110, boss.speed, dt);
    } else {
      steerToward(boss, player.x, player.y, boss.speed * 2.7, dt);
    }
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = 2.6;
      events.push('spawnWisp', 'spawnWisp');
    }
  } else if (boss.pattern === 'radialRings') {
    // Ink Kraken: parks mid-field, pulses rings of ink orbs, drifts slowly.
    steerToward(boss, FIELD.width / 2 + Math.sin(boss.t * 0.5) * 180, FIELD.height / 2 - 120, boss.speed, dt);
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = 2.9;
      events.push('ring');
    }
  } else {
    // Hollow Moon: slow spiral drift, constant spiral bullet stream.
    boss.angle += dt * 1.1;
    const cx = FIELD.width / 2 + Math.cos(boss.t * 0.35) * 220;
    const cy = FIELD.height / 2 + Math.sin(boss.t * 0.35) * 130;
    steerToward(boss, cx, cy, boss.speed, dt);
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = 0.34;
      events.push('spiral');
    }
  }
  return events;
}
