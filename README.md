# LANTERNFALL — Defend the Last Lantern

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/reyzn02/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/reyzn02/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**LANTERNFALL: 12 waves, 8 shadow kinds, 3 bosses, 6 power-ups, combo scoring, dash & nova — defend the last lantern.**

An original arcade game for make.fun's "Make the best arcade game" bounty ($100).
Static files under `game/`, no build step, no network requests, no libraries —
every sprite is drawn in code and every sound is synthesised with WebAudio.

## The game

You are the Warden, a firefly knight circling the Last Lantern in a night field.
Shadows crawl in from the dark to snuff it out. Shoot them, gather the embers
they drop, and feed the lantern — its light is a second health bar that burns
down on its own. Lose all 3 lives, or let the light die, and the night wins.

## Controls

| Input | Action |
|---|---|
| WASD / Arrow keys | Move |
| Mouse | Aim |
| Hold click / Z | Fire light bolts |
| Shift / X | Dash (brief invulnerability) |
| E | Nova bomb (clears the field, limited stock) |
| P / Esc | Pause |
| M | Mute |
| R | Instant restart |
| Enter / Click | Start / play again |

## Systems

- **12-wave campaign, then Endless Night** — waves escalate in budget and speed;
  every 5th wave is a boss: **Moth King** (wave 5), **Ink Kraken** (wave 10),
  **Hollow Moon** (wave 15). Wave-clear bonus + lantern refill.
- **8 enemy kinds**, each with distinct behaviour: Wisp (seeks lantern), Dart
  (fast zigzag chaser), Spitter (keeps distance, fires orbs), Splitter (bursts
  into 3 Wisplets), Wisplet (tiny fast), Gloom (armoured tank), Weaver (orbits
  the lantern, spawns Wisplets), Phantom (blinks around the player).
- **6 power-ups**: Spread Shot, Rapid Fire, Ward Shield, Ember Magnet,
  Nova Bomb +1, Overdrive (double damage).
- **Combo scoring**: chained kills raise a multiplier up to x8; kills inside
  the lantern's risk ring pay **RISK x2**. Embers restore lantern light.
- **Juice**: particles, screen shake, hit flashes, floating score text, dash
  trails, pulsing lantern glow, boss health bar, wave banners.
- **Sound**: synthesised SFX (shots, pickups, horns, boss roar) plus a looping
  bass arpeggio; M mutes.
- **Persistence**: best score and top-5 runs in localStorage; instant restart.

## How to play

1. `node serve.ts` and open http://localhost:8080, or serve `game/` with any
   static server. `game/index.html` plays offline in desktop Chrome.
2. Screenshots are staged deterministically: `?shot=start|play|boss|end&seed=7`.

## Test results

- Playtested in headless Chrome (`/opt/meta-chromium/chrome` failed on Hatch
  policy; the Playwright headless shell ran it instead): all four screenshot
  scenes render with zero console errors; HUD shows score (top), lives
  (top-left), wave (top-right), lantern light ring, combo meter and boss bar.
- Autopilot play scene reaches wave 4 (score 5,700, combo x2, 8-chain) with
  kills, embers and a splitter burst in frame; the boss scene freezes the
  Moth King fight mid-battle (wave 5, boss bar ~60%, combo x2); the
  careless-pilot end scene reaches a real game-over screen (final score 1,620,
  wave 3, 14 slain, 25% accuracy).
- `MAKEFUN_OUTPUT_DIR=out node main.ts` writes a valid dossier (see kit check).

## Layout

- `game/index.html` — page + canvas
- `game/src/config.js` — tuning, enemy/boss/power-up tables
- `game/src/random.js` — seeded RNG
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised SFX + music
- `game/src/enemies.js` — spawn tables, steering, boss attacks
- `game/src/powerups.js` — drop rolls and effects
- `game/src/world.js` — simulation: player, waves, scoring, lantern
- `game/src/render.js` — canvas drawing + HUD + screens
- `game/src/shots.js` — deterministic screenshot staging (autopilot)
- `game/src/main.js` — boot + fixed-step loop
- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier.json)
- `vendor/makefun-game.ts` — kit library, unchanged
- `screenshots/` — 4 real renders of the game's own code

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
