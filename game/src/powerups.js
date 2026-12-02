// Power-up drops in LANTERNFALL: what each kind does when the warden collects
// it, and how long its timed effects last. The world owns the list; this file
// owns the effect table and the random drop roll.
import { POWERUP_DROP_CHANCE, POWERUP_KINDS } from './config.js';

const DROP_TABLE = ['spread', 'rapid', 'shield', 'magnet', 'nova', 'overdrive'];

/** Roll a drop for a slain enemy: 9% chance, uniform across the six kinds. */
export function rollDrop(random) {
  if (!random.chance(POWERUP_DROP_CHANCE)) return null;
  return random.pick(DROP_TABLE);
}

export function powerupLabel(kind) {
  return POWERUP_KINDS[kind].label;
}

/** Apply a collected power-up to the player's timed effects. Mutates `fx`. */
export function applyPowerup(kind, fx, state) {
  if (kind === 'spread') fx.spread = POWERUP_KINDS.spread.duration;
  else if (kind === 'rapid') fx.rapid = POWERUP_KINDS.rapid.duration;
  else if (kind === 'shield') fx.shield = true;
  else if (kind === 'magnet') fx.magnet = POWERUP_KINDS.magnet.duration;
  else if (kind === 'nova') state.novaStock = Math.min(3, state.novaStock + 1);
  else if (kind === 'overdrive') fx.overdrive = POWERUP_KINDS.overdrive.duration;
}
