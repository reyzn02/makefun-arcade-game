// The simulation of LANTERNFALL: player, bullets, enemies, embers, power-ups,
// particles, waves, combo scoring and the lantern's light. Pure fixed-step
// logic — no drawing, no sound here; the renderer and the audio module read
// this state, and main.js calls step() sixty times a second.
import {
  COMBO, EMBER, FIELD, LANTERN, NOVA, PARTICLE_LIMIT, PLAYER, POWERUP_LIFETIME, STEP, WAVES,
} from './config.js';
import { bossForWave, makeBoss, makeEnemy, pickKind, steerBoss, steerEnemy, waveBudget } from './enemies.js';
import { applyPowerup, rollDrop } from './powerups.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_BOSS_DOWN = 8;

export function createWorld(random) {
  const state = {
    random,
    time: 0,
    score: 0,
    best: 0,
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
    wave: 1,
    waveState: 'intermission',
    intermission: WAVES.intermissionSeconds,
    spawnQueue: 0,
    spawnTimer: 0,
    boss: null,
    bossSpawned: false,
    lanternLight: LANTERN.maxLight,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    novaStock: 1,
    novaFlash: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    floaters: [],
    particles: [],
    enemies: [],
    enemyBullets: [],
    bullets: [],
    embers: [],
    powerups: [],
    player: freshPlayer(),
    fx: freshFx(),
  };

  function freshPlayer() {
    return {
      x: FIELD.width / 2, y: FIELD.height - 90, vx: 0, vy: 0,
      angle: -Math.PI / 2, lives: PLAYER.maxLives,
      fireTimer: 0, dashTimer: 0, dashCooldown: 0, dashDirX: 0, dashDirY: -1,
      invulnerable: 0, alive: true,
    };
  }
  function freshFx() {
    return { spread: 0, rapid: 0, shield: false, magnet: 0, overdrive: 0 };
  }

  function addFloater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour, life: 1.1 });
    if (state.floaters.length > 24) state.floaters.shift();
  }
  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const s = random.range(speed * 0.3, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: random.range(0.35, 0.8), maxLife: 0.8, colour, size: random.range(2, 5) });
    }
    if (state.particles.length > PARTICLE_LIMIT) state.particles.splice(0, state.particles.length - PARTICLE_LIMIT);
  }
  function refreshMultiplier() {
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / 8));
  }
  function awardKill(e, risk) {
    state.kills += 1;
    state.combo += COMBO.perKill;
    state.comboTimer = COMBO.windowSeconds;
    refreshMultiplier();
    const points = e.score * state.multiplier * (risk ? 2 : 1);
    state.score += points;
    addFloater(e.x, e.y - 14, `+${points}${risk ? ' RISK x2' : ''}`, risk ? '#ffd166' : '#ffffff');
    burst(e.x, e.y, e.colour, e.isBoss ? 60 : 12, 190);
    // Embers: every kill drops 1, bosses drop a shower.
    const drops = e.isBoss ? 10 : 1;
    for (let i = 0; i < drops; i += 1) {
      state.embers.push({
        x: e.x + random.range(-14, 14), y: e.y + random.range(-14, 14),
        vx: random.range(-40, 40), vy: random.range(-40, 40), life: EMBER.lifetime,
      });
    }
    const drop = rollDrop(random);
    if (drop) state.powerups.push({ kind: drop, x: e.x, y: e.y, life: POWERUP_LIFETIME });
    if (e.kind === 'splitter') {
      for (let i = 0; i < 3; i += 1) {
        const w = makeEnemy('wisplet', random, state.wave);
        w.x = e.x + random.range(-18, 18);
        w.y = e.y + random.range(-18, 18);
        w.spawnShield = 0.2;
        state.enemies.push(w);
      }
    }
  }
  function hurtPlayer(reason) {
    const p = state.player;
    if (p.invulnerable > 0 || !p.alive) return 0;
    if (state.fx.shield) {
      state.fx.shield = false;
      p.invulnerable = 1.2;
      addFloater(p.x, p.y - 24, 'WARD BLOCKED IT!', '#5ee6e6');
      burst(p.x, p.y, '#5ee6e6', 18, 200);
      return EVENT_HIT;
    }
    p.lives -= 1;
    p.invulnerable = PLAYER.invulnerableTime;
    state.combo = 0;
    state.multiplier = 1;
    state.shake = 0.45;
    burst(p.x, p.y, '#ff5d5d', 26, 260);
    addFloater(p.x, p.y - 26, reason, '#ff5d5d');
    if (p.lives <= 0) {
      p.alive = false;
      burst(p.x, p.y, '#ffc94d', 50, 320);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }
  function damageLantern(amount, reason) {
    state.lanternLight = Math.max(0, state.lanternLight - amount);
    addFloater(LANTERN.x, LANTERN.y - LANTERN.radius - 10, `${reason} -${amount}`, '#ff8a5d');
    state.shake = Math.max(state.shake, 0.25);
    if (state.lanternLight <= 0) return EVENT_OVER;
    return 0;
  }
  function startWave(wave) {
    state.wave = wave;
    state.waveState = 'fighting';
    state.spawnQueue = waveBudget(wave);
    state.spawnTimer = 0.4;
    state.boss = null;
    state.bossSpawned = false;
    state.banner = wave % WAVES.bossEvery === 0
      ? `WAVE ${wave} — ${bossForWave(wave) === 'mothking' ? 'MOTH KING' : bossForWave(wave) === 'krakens' ? 'INK KRAKEN' : 'HOLLOW MOON'}`
      : `WAVE ${wave}`;
    state.bannerTimer = 2.4;
  }
  function fireNova() {
    if (state.novaStock <= 0) return;
    state.novaStock -= 1;
    state.novaFlash = 0.5;
    state.shake = 0.6;
    burst(state.player.x, state.player.y, '#fff3b0', 70, 420);
    for (const e of [...state.enemies]) {
      e.hp -= NOVA.damage;
      e.flash = 0.2;
      if (e.hp <= 0) awardKill(e, false);
    }
    if (state.boss) {
      state.boss.hp -= NOVA.damage;
      state.boss.flash = 0.2;
    }
    state.enemyBullets.length = 0;
  }

  function stepPlayer(dt, move, aim, firing, dash, wantNova) {
    const p = state.player;
    if (!p.alive) return 0;
    if (p.invulnerable > 0) p.invulnerable -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (dash && p.dashCooldown <= 0 && (move.x !== 0 || move.y !== 0)) {
      p.dashTimer = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      p.dashDirX = move.x;
      p.dashDirY = move.y;
      p.invulnerable = Math.max(p.invulnerable, PLAYER.dashTime + 0.05);
      burst(p.x, p.y, '#5ee6e6', 10, 120);
    }
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashDirX * PLAYER.dashSpeed * dt;
      p.y += p.dashDirY * PLAYER.dashSpeed * dt;
      burst(p.x, p.y, '#5ee6e6', 1, 40);
    } else {
      p.x += move.x * PLAYER.speed * dt;
      p.y += move.y * PLAYER.speed * dt;
    }
    p.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, p.x));
    p.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, p.y));
    p.angle = Math.atan2(aim.y - p.y, aim.x - p.x);
    if (wantNova) fireNova();
    p.fireTimer -= dt;
    const interval = state.fx.rapid > 0 ? PLAYER.fireInterval * 0.55 : PLAYER.fireInterval;
    if (firing && p.fireTimer <= 0) {
      p.fireTimer = interval;
      state.shotsFired += 1;
      const spreadAngles = state.fx.spread > 0 ? [-0.22, 0, 0.22] : [0];
      for (const off of spreadAngles) {
        state.bullets.push({
          x: p.x + Math.cos(p.angle) * 20, y: p.y + Math.sin(p.angle) * 20,
          vx: Math.cos(p.angle + off) * PLAYER.bulletSpeed,
          vy: Math.sin(p.angle + off) * PLAYER.bulletSpeed,
          damage: state.fx.overdrive > 0 ? PLAYER.bulletDamage * 2 : PLAYER.bulletDamage,
          life: 1.4,
        });
      }
      return 1; // fired — the caller plays the sound
    }
    return 0;
  }

  function stepBullets(dt) {
    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < FIELD.width + 20 && b.y > -20 && b.y < FIELD.height + 20);
    for (const b of state.enemyBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    state.enemyBullets = state.enemyBullets.filter((b) => b.life > 0 && b.x > -20 && b.x < FIELD.width + 20 && b.y > -20 && b.y < FIELD.height + 20);
  }

  function collideBullets() {
    let events = 0;
    for (const b of state.bullets) {
      if (b.life <= 0) continue;
      for (const e of state.enemies) {
        if (e.hp <= 0 || e.spawnShield > 0) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < PLAYER.bulletRadius + e.radius) {
          b.life = 0;
          e.hp -= b.damage;
          e.flash = 0.09;
          state.shotsHit += 1;
          burst(b.x, b.y, '#ffe9a8', 3, 90);
          if (e.hp <= 0) {
            const risk = Math.hypot(e.x - LANTERN.x, e.y - LANTERN.y) < LANTERN.riskRadius;
            awardKill(e, risk);
          }
          break;
        }
      }
      if (b.life <= 0) continue;
      const boss = state.boss;
      if (boss && boss.hp > 0 && boss.spawnShield <= 0 && Math.hypot(b.x - boss.x, b.y - boss.y) < PLAYER.bulletRadius + boss.radius) {
        b.life = 0;
        boss.hp -= b.damage;
        boss.flash = 0.09;
        state.shotsHit += 1;
        burst(b.x, b.y, '#ffe9a8', 4, 110);
        if (boss.hp <= 0) {
          const risk = Math.hypot(boss.x - LANTERN.x, boss.y - LANTERN.y) < LANTERN.riskRadius;
          awardKill(boss, risk);
          state.boss = null;
          events |= EVENT_BOSS_DOWN;
        }
      }
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    return events;
  }

  function collidePlayer() {
    let events = 0;
    const p = state.player;
    if (!p.alive) return events;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(p.x - e.x, p.y - e.y) < PLAYER.radius + e.radius - 2) {
        events |= hurtPlayer(e.kind === 'dart' ? 'DART SLAMMED YOU!' : 'SHADOW TOUCHED YOU!');
        e.hp -= 1;
        if (e.hp <= 0) awardKill(e, false);
        break;
      }
    }
    const boss = state.boss;
    if (boss && boss.hp > 0 && Math.hypot(p.x - boss.x, p.y - boss.y) < PLAYER.radius + boss.radius - 4) {
      events |= hurtPlayer('THE BOSS CRUSHED YOU!');
    }
    for (const b of state.enemyBullets) {
      if (b.life <= 0) continue;
      if (Math.hypot(p.x - b.x, p.y - b.y) < PLAYER.radius + 7) {
        b.life = 0;
        events |= hurtPlayer('INK ORB HIT YOU!');
        break;
      }
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    return events;
  }

  function stepPickups(dt) {
    const p = state.player;
    for (const em of state.embers) {
      em.life -= dt;
      const d = Math.hypot(p.x - em.x, p.y - em.y) || 1;
      const pull = state.fx.magnet > 0 ? EMBER.magnetRadius : 46;
      if (p.alive && d < pull) {
        em.x += ((p.x - em.x) / d) * 300 * dt;
        em.y += ((p.y - em.y) / d) * 300 * dt;
      } else {
        em.x += em.vx * dt;
        em.y += em.vy * dt;
        em.vx *= 0.96;
        em.vy *= 0.96;
      }
      if (p.alive && d < PLAYER.radius + EMBER.radius + 4) {
        em.life = 0;
        state.score += EMBER.score * state.multiplier;
        state.lanternLight = Math.min(LANTERN.maxLight, state.lanternLight + LANTERN.emberRestore);
        burst(em.x, em.y, '#ffc94d', 5, 110);
      }
    }
    state.embers = state.embers.filter((e) => e.life > 0);
    for (const pu of state.powerups) {
      pu.life -= dt;
      if (p.alive && Math.hypot(p.x - pu.x, p.y - pu.y) < PLAYER.radius + 16) {
        pu.life = 0;
        applyPowerup(pu.kind, state.fx, state);
        addFloater(p.x, p.y - 26, `${pu.kind.toUpperCase()}!`, '#7dffb2');
      }
    }
    state.powerups = state.powerups.filter((pu) => pu.life > 0);
  }

  function stepWaves(dt) {
    if (state.waveState === 'intermission') {
      state.intermission -= dt;
      if (state.intermission <= 0) startWave(state.wave);
      return 0;
    }
    if (!state.bossSpawned && state.wave % WAVES.bossEvery === 0) {
      state.boss = makeBoss(bossForWave(state.wave), random);
      state.bossSpawned = true;
    }
    if (state.spawnQueue > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = Math.max(0.35, 1.15 - state.wave * 0.05);
        state.enemies.push(makeEnemy(pickKind(random, state.wave), random, state.wave));
        state.spawnQueue -= 1;
      }
    }
    const cleared = state.spawnQueue <= 0 && state.enemies.length === 0 && !state.boss;
    if (cleared) {
      const bonus = 200 + state.wave * 50;
      state.score += bonus;
      addFloater(FIELD.width / 2, FIELD.height / 2 - 90, `WAVE ${state.wave} CLEAR! +${bonus}`, '#7dffb2');
      state.wave += 1;
      state.waveState = 'intermission';
      state.intermission = WAVES.intermissionSeconds;
      state.lanternLight = Math.min(LANTERN.maxLight, state.lanternLight + 12);
      return EVENT_WAVE_CLEAR;
    }
    return 0;
  }

  function step(dt, move, aim, firing, dash, wantNova, sounds) {
    state.time += dt;
    let events = 0;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        refreshMultiplier();
      }
    }
    if (state.fx.spread > 0) state.fx.spread -= dt;
    if (state.fx.rapid > 0) state.fx.rapid -= dt;
    if (state.fx.magnet > 0) state.fx.magnet -= dt;
    if (state.fx.overdrive > 0) state.fx.overdrive -= dt;
    if (state.novaFlash > 0) state.novaFlash -= dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake -= dt;
    // The lantern burns down slowly — feed it embers or the night wins.
    state.lanternLight = Math.max(0, state.lanternLight - LANTERN.drainPerSecond * dt);
    if (state.lanternLight <= 0) return EVENT_OVER;

    const fired = stepPlayer(dt, move, aim, firing, dash, wantNova);
    if (fired && sounds) sounds.shoot();
    stepBullets(dt);
    events |= collideBullets();

    for (const e of state.enemies) {
      const ev = steerEnemy(e, state, dt);
      if (ev === 'reachedLantern') {
        e.hp = 0;
        events |= damageLantern(LANTERN.enemyReachCost, 'SHADOW REACHED THE LANTERN!');
      } else if (ev === 'shoot') {
        const d = Math.hypot(state.player.x - e.x, state.player.y - e.y) || 1;
        state.enemyBullets.push({
          x: e.x, y: e.y,
          vx: ((state.player.x - e.x) / d) * 130, vy: ((state.player.y - e.y) / d) * 130,
          life: 6,
        });
      } else if (ev === 'spawnWisplet') {
        const w = makeEnemy('wisplet', random, state.wave);
        w.x = e.x; w.y = e.y; w.spawnShield = 0.2;
        state.enemies.push(w);
      }
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);

    if (state.boss && state.boss.hp > 0) {
      for (const ev of steerBoss(state.boss, state, dt)) {
        if (ev === 'spawnWisp') {
          const w = makeEnemy('wisp', random, state.wave);
          w.x = state.boss.x + random.range(-40, 40);
          w.y = state.boss.y + random.range(-20, 20);
          state.enemies.push(w);
        } else if (ev === 'ring') {
          for (let i = 0; i < 12; i += 1) {
            const a = (i / 12) * Math.PI * 2;
            state.enemyBullets.push({ x: state.boss.x, y: state.boss.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 6 });
          }
        } else if (ev === 'spiral') {
          const a = state.boss.angle;
          state.enemyBullets.push({ x: state.boss.x, y: state.boss.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: 5 });
        }
      }
    }

    events |= collidePlayer();
    stepPickups(dt);
    events |= stepWaves(dt);

    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.97;
      pt.vy *= 0.97;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floaters) {
      f.y -= 34 * dt;
      f.life -= dt;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    if (events & EVENT_OVER) return events;
    if (state.lanternLight <= 0) return events | EVENT_OVER;
    return events;
  }

  return {
    state,
    step,
    reset() {
      const keepBest = state.best;
      Object.assign(state, {
        time: 0, score: 0, kills: 0, shotsFired: 0, shotsHit: 0,
        wave: 1, waveState: 'intermission', intermission: WAVES.intermissionSeconds,
        spawnQueue: 0, spawnTimer: 0, boss: null, bossSpawned: false,
        lanternLight: LANTERN.maxLight, combo: 0, comboTimer: 0, multiplier: 1,
        novaStock: 1, novaFlash: 0, shake: 0, banner: 'DEFEND THE LANTERN', bannerTimer: 2.4,
        floaters: [], particles: [], enemies: [], enemyBullets: [], bullets: [],
        embers: [], powerups: [], player: freshPlayer(), fx: freshFx(),
      });
      state.best = keepBest;
    },
  };
}
