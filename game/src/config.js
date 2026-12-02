// LANTERNFALL — tuning constants for the whole game.
// One place holds every number a designer would tweak: field size, player feel,
// lantern economy, wave scaling, enemy stats, power-up timers and scoring.
export const FIELD = { width: 960, height: 640 };
export const STEP = 1 / 60;
export const BEST_KEY = 'lanternfall-best-score-v1';
export const TOP_KEY = 'lanternfall-top-scores-v1';

export const PLAYER = {
  radius: 13,
  speed: 265,
  fireInterval: 0.16,
  bulletSpeed: 620,
  bulletRadius: 5,
  bulletDamage: 1,
  dashSpeed: 780,
  dashTime: 0.16,
  dashCooldown: 1.15,
  maxLives: 3,
  invulnerableTime: 1.6,
};

export const LANTERN = {
  x: FIELD.width / 2,
  y: FIELD.height / 2,
  radius: 34,
  maxLight: 100,
  drainPerSecond: 0.55,
  enemyReachCost: 12,
  emberRestore: 4,
  // Kills scored inside this ring of the lantern pay the RISK bonus.
  riskRadius: 170,
};

export const COMBO = {
  windowSeconds: 3.0,
  // Multiplier grows 1 + floor(combo / 8), capped here.
  maxMultiplier: 8,
  perKill: 1,
};

export const WAVES = {
  // Campaign length; after wave 12 the night loops endlessly, harder each loop.
  campaignLength: 12,
  intermissionSeconds: 3.2,
  // Base spawn budget grows with the wave; bosses land on every 5th wave.
  bossEvery: 5,
  baseBudget: 6,
  budgetPerWave: 3,
};

// Enemy roster: 8 kinds, each with its own movement, health, speed, score and
// behaviour tag the world uses to steer it. Names are original to this game.
export const ENEMY_KINDS = {
  wisp:    { hp: 1, speed: 46,  radius: 12, score: 50,  colour: '#b7a6ff', behaviour: 'seekLantern' },
  dart:    { hp: 1, speed: 132, radius: 10, score: 80,  colour: '#ff7ad9', behaviour: 'chasePlayer' },
  spitter: { hp: 2, speed: 52,  radius: 13, score: 120, colour: '#7dffb2', behaviour: 'keepDistance' },
  splitter:{ hp: 3, speed: 40,  radius: 17, score: 150, colour: '#ffd166', behaviour: 'seekLantern' },
  wisplet: { hp: 1, speed: 165, radius: 7,  score: 40,  colour: '#cdbfff', behaviour: 'chasePlayer' },
  gloom:   { hp: 6, speed: 28,  radius: 22, score: 250, colour: '#8d7bff', behaviour: 'seekLantern' },
  weaver:  { hp: 2, speed: 66,  radius: 12, score: 140, colour: '#5ee6e6', behaviour: 'orbitLantern' },
  phantom: { hp: 2, speed: 74,  radius: 12, score: 200, colour: '#e8e6ff', behaviour: 'blink' },
};

// Boss roster: one per 5th wave, cycling once the campaign loops.
export const BOSS_KINDS = {
  mothking:  { name: 'MOTH KING',  hp: 90,  radius: 46, speed: 62,  score: 2500, colour: '#ffb347', pattern: 'swoopSpawn' },
  krakens:  { name: 'INK KRAKEN', hp: 150, radius: 54, speed: 44,  score: 4000, colour: '#4d7cff', pattern: 'radialRings' },
  hollowmoon:{ name: 'HOLLOW MOON', hp: 220, radius: 58, speed: 36, score: 6000, colour: '#f2f0ff', pattern: 'spiralStorm' },
};
export const BOSS_ORDER = ['mothking', 'krakens', 'hollowmoon'];

// Power-ups: 6 kinds, dropped by slain enemies, floating for a few seconds.
export const POWERUP_KINDS = {
  spread:   { label: 'SPREAD SHOT', colour: '#ffd166', duration: 12 },
  rapid:    { label: 'RAPID FIRE',  colour: '#7dffb2', duration: 10 },
  shield:   { label: 'WARD SHIELD', colour: '#5ee6e6', duration: 0 },
  magnet:   { label: 'EMBER MAGNET', colour: '#ff7ad9', duration: 12 },
  nova:     { label: 'NOVA BOMB +1', colour: '#ff5d5d', duration: 0 },
  overdrive:{ label: 'OVERDRIVE x2', colour: '#fff3b0', duration: 8 },
};
export const POWERUP_DROP_CHANCE = 0.09;
export const POWERUP_LIFETIME = 9;

export const EMBER = { radius: 7, score: 25, magnetRadius: 220, lifetime: 12 };
export const NOVA = { maxStock: 3, damage: 6, radius: 9999 };
export const PARTICLE_LIMIT = 420;
