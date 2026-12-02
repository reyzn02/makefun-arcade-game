// The renderer of LANTERNFALL: one canvas, everything drawn in code — the
// night field, the glowing lantern, the warden, shadows, embers, particles and
// the HUD. Screens: title, play, paused, game over. No images, no fonts loaded.
import { EMBER, FIELD, LANTERN, PLAYER, POWERUP_KINDS, WAVES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BG = '#0b1026';
const GOLD = '#ffc94d';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // A fixed starfield, seeded by index so it never flickers between frames.
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    const s = Math.sin(i * 127.1) * 43758.5453;
    const frac = s - Math.floor(s);
    stars.push({ x: frac * FIELD.width, y: ((i * 97) % FIELD.height), r: 0.6 + frac * 1.4, tw: (i % 5) * 0.7 });
  }

  function drawBackground(time) {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 1.4 + s.tw);
      ctx.fillStyle = '#cdd7ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Faint ground mist at the bottom of the night.
    const mist = ctx.createLinearGradient(0, FIELD.height - 120, 0, FIELD.height);
    mist.addColorStop(0, 'rgba(123,92,255,0)');
    mist.addColorStop(1, 'rgba(123,92,255,0.16)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, FIELD.height - 120, FIELD.width, 120);
  }

  function drawLantern(state, time) {
    const pulse = 1 + Math.sin(time * 2.2) * 0.06;
    const light = state.lanternLight;
    const glowR = 62 + (light / 100) * 68;
    const glow = ctx.createRadialGradient(LANTERN.x, LANTERN.y, 10, LANTERN.x, LANTERN.y, glowR);
    glow.addColorStop(0, `rgba(255,201,77,${0.34 + light / 300})`);
    glow.addColorStop(1, 'rgba(255,201,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, glowR, 0, Math.PI * 2);
    ctx.fill();
    // Stone plinth, iron cage, flame.
    ctx.fillStyle = '#3a3f5c';
    roundRect(ctx, LANTERN.x - 30, LANTERN.y + 16, 60, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#232743';
    roundRect(ctx, LANTERN.x - 22, LANTERN.y - 26, 44, 44, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffc94d';
    ctx.lineWidth = 2;
    ctx.strokeRect(LANTERN.x - 22, LANTERN.y - 26, 44, 44);
    ctx.fillStyle = light > 25 ? '#ffe9a8' : '#ff8a5d';
    ctx.beginPath();
    ctx.ellipse(LANTERN.x, LANTERN.y - 2, 9 * pulse, 14 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    // Light meter ring around the lantern.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, LANTERN.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = light > 25 ? GOLD : '#ff5d5d';
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, LANTERN.radius + 8, -Math.PI / 2, -Math.PI / 2 + (light / 100) * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LANTERN', LANTERN.x, LANTERN.y + 44);
  }

  function drawPlayer(state, time) {
    const p = state.player;
    if (!p.alive) return;
    if (p.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return; // blink while invulnerable
    ctx.save();
    ctx.translate(p.x, p.y);
    // Dash trail glow.
    ctx.shadowColor = '#5ee6e6';
    ctx.shadowBlur = 16;
    ctx.rotate(p.angle);
    // The warden: a firefly knight — gold body, wing arcs, lantern-tipped lance.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(4, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.fillStyle = '#ff7ad9';
    ctx.beginPath();
    ctx.arc(26, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, -8, 8, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-4, 8, 8, Math.PI * 1.1, Math.PI * 0.1);
    ctx.stroke();
    ctx.restore();
    if (state.fx.shield) {
      ctx.strokeStyle = 'rgba(94,230,230,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawEnemy(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = e.behaviour === 'blink' ? 0.75 + 0.25 * Math.sin(time * 6) : 1;
    ctx.shadowColor = e.colour;
    ctx.shadowBlur = 12;
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.colour;
    if (e.kind === 'dart') {
      ctx.rotate(Math.atan2(e.vy, e.vx));
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 9);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'gloom') {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#d9d2ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius - 6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'splitter') {
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + time;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'spitter') {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0b1026';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'weaver') {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        ctx.stroke();
      }
    } else {
      // wisp, wisplet, phantom: a flickering flame of shadow.
      ctx.beginPath();
      ctx.ellipse(0, 0, e.radius * 0.8, e.radius * (1.15 + Math.sin(time * 7 + e.id) * 0.15), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(11,16,38,0.85)';
      ctx.beginPath();
      ctx.arc(-3, -2, 2.4, 0, Math.PI * 2);
      ctx.arc(4, -2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (e.maxHp > 1 && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(e.x - 14, e.y - e.radius - 10, 28, 4);
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(e.x - 14, e.y - e.radius - 10, 28 * (e.hp / e.maxHp), 4);
    }
  }

  function drawBoss(boss, time) {
    if (!boss) return;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.shadowColor = boss.colour;
    ctx.shadowBlur = 26;
    ctx.fillStyle = boss.flash > 0 ? '#ffffff' : boss.colour;
    ctx.beginPath();
    ctx.arc(0, 0, boss.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b1026';
    ctx.beginPath();
    ctx.arc(-16, -8, 7, 0, Math.PI * 2);
    ctx.arc(16, -8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(-16, -8, 3, 0, Math.PI * 2);
    ctx.arc(16, -8, 3, 0, Math.PI * 2);
    ctx.fill();
    // Crown / horns per boss, drawn from the pattern name.
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (boss.pattern === 'swoopSpawn') {
      ctx.moveTo(-30, -24); ctx.lineTo(-44, -44); ctx.lineTo(-16, -30);
      ctx.moveTo(30, -24); ctx.lineTo(44, -44); ctx.lineTo(16, -30);
    } else if (boss.pattern === 'radialRings') {
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + time * 0.5;
        ctx.moveTo(Math.cos(a) * boss.radius, Math.sin(a) * boss.radius);
        ctx.lineTo(Math.cos(a) * (boss.radius + 14), Math.sin(a) * (boss.radius + 14));
      }
    } else {
      ctx.moveTo(-20, -boss.radius + 6); ctx.lineTo(0, -boss.radius - 18); ctx.lineTo(20, -boss.radius + 6);
    }
    ctx.stroke();
    ctx.restore();
    // The boss name rides above the boss — unless it would collide with the HUD.
    if (boss.y - boss.radius - 26 > 70) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(boss.name, boss.x, boss.y - boss.radius - 26);
    }
  }

  function drawHud(state) {
    const p = state.player;
    ctx.textBaseline = 'alphabetic';
    // Score — top centre, the biggest number on screen.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}`, FIELD.width / 2, 36);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#cdd7ff';
    ctx.fillText(`BEST ${Math.max(state.best, state.score).toLocaleString('en-US')}`, FIELD.width / 2, 56);
    // Lives — top-left corner, as lantern icons.
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffc94d';
    ctx.fillText('LIVES', 16, 24);
    for (let i = 0; i < PLAYER.maxLives; i += 1) {
      ctx.fillStyle = i < p.lives ? '#ffc94d' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(28 + i * 30, 44, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wave — top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 16, 30);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#cdd7ff';
    const waveLabel = state.wave > WAVES.campaignLength ? 'ENDLESS NIGHT' : `OF ${WAVES.campaignLength}`;
    ctx.fillText(waveLabel, FIELD.width - 16, 50);
    // Combo meter under the score.
    if (state.combo > 1) {
      ctx.textAlign = 'center';
      ctx.fillStyle = state.multiplier >= 4 ? '#ffd166' : '#7dffb2';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`COMBO x${state.multiplier}  (${state.combo} chain)`, FIELD.width / 2, 80);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(FIELD.width / 2 - 60, 88, 120, 5);
      ctx.fillStyle = '#7dffb2';
      ctx.fillRect(FIELD.width / 2 - 60, 88, 120 * Math.max(0, state.comboTimer / 3), 5);
    }
    // Nova stock + active power-ups, bottom-left.
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ff8a5d';
    ctx.fillText(`NOVA [E] x${state.novaStock}`, 16, FIELD.height - 16);
    let py = FIELD.height - 40;
    for (const [kind, label] of Object.entries(POWERUP_KINDS)) {
      const t = state.fx[kind === 'spread' ? 'spread' : kind === 'rapid' ? 'rapid' : kind === 'magnet' ? 'magnet' : kind === 'overdrive' ? 'overdrive' : ''];
      if (typeof t === 'number' && t > 0) {
        ctx.fillStyle = label.colour;
        ctx.fillText(`${label.label} ${Math.ceil(t)}s`, 16, py);
        py -= 20;
      }
    }
    if (state.fx.shield) {
      ctx.fillStyle = '#5ee6e6';
      ctx.fillText('WARD SHIELD READY', 16, py);
    }
    // Boss health bar, bottom centre.
    if (state.boss) {
      const w = 420;
      const x = (FIELD.width - w) / 2;
      const y = FIELD.height - 34;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, x - 6, y - 18, w + 12, 30, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x, y, w, 8);
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(x, y, w * Math.max(0, state.boss.hp / state.boss.maxHp), 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.boss.name, FIELD.width / 2, y - 4);
    }
  }

  function drawFloaters(state) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui, sans-serif';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(state) {
    if (state.bannerTimer <= 0 || !state.banner) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.bannerTimer);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.shadowColor = '#ffc94d';
    ctx.shadowBlur = 24;
    ctx.fillText(state.banner, FIELD.width / 2, 150);
    ctx.restore();
  }

  function drawWorld(state, time) {
    drawBackground(time);
    if (state.novaFlash > 0) {
      ctx.fillStyle = `rgba(255,243,176,${state.novaFlash * 0.55})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    drawLantern(state, time);
    for (const em of state.embers) {
      const flicker = 0.7 + 0.3 * Math.sin(time * 9 + em.x);
      ctx.globalAlpha = Math.min(1, em.life) * flicker;
      ctx.fillStyle = '#ffc94d';
      ctx.shadowColor = '#ffc94d';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(em.x, em.y, EMBER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    for (const pu of state.powerups) {
      const kind = POWERUP_KINDS[pu.kind];
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 5);
      ctx.fillStyle = kind.colour;
      ctx.beginPath();
      ctx.arc(pu.x, pu.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0b1026';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pu.kind[0].toUpperCase(), pu.x, pu.y + 5);
    }
    for (const e of state.enemies) drawEnemy(e, time);
    drawBoss(state.boss, time);
    for (const b of state.bullets) {
      ctx.fillStyle = '#ffe9a8';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    for (const b of state.enemyBullets) {
      ctx.fillStyle = '#b7a6ff';
      ctx.shadowColor = '#8d7bff';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.colour;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    drawPlayer(state, time);
    drawFloaters(state);
    drawBanner(state);
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(5,8,20,0.88)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 26;
    ctx.fillText(title, FIELD.width / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8ecff';
    ctx.font = '20px system-ui, sans-serif';
    let y = 250;
    for (const line of lines) {
      ctx.fillText(line, FIELD.width / 2, y);
      y += 34;
    }
    return y;
  }

  function draw(state, screen, best) {
    const time = state.time;
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    if (screen === SCREEN_TITLE) {
      drawWorld(state, time);
      const y = overlayPanel('LANTERNFALL', [
        'Defend the Last Lantern from the shadow tide.',
        'Move WASD / Arrows  •  Aim with the mouse  •  Hold click to fire',
        'SHIFT dash through danger  •  E nova bomb  •  P pause  •  M mute',
        'Slain shadows drop embers — feed the lantern or the night wins.',
        'Kills near the lantern pay RISK x2. Chain kills for combo multipliers.',
        `BEST SCORE ${best.toLocaleString('en-US')}`,
        '',
        'Press ENTER or CLICK to light the night',
      ], '#ffc94d');
      void y;
    } else if (screen === SCREEN_OVER) {
      drawWorld(state, time);
      const accuracy = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
      const isBest = state.score > 0 && state.score >= best;
      overlayPanel('THE LIGHT WENT OUT', [
        `FINAL SCORE  ${state.score.toLocaleString('en-US')}`,
        isBest ? '★ NEW BEST SCORE ★' : `BEST SCORE  ${best.toLocaleString('en-US')}`,
        `WAVE REACHED  ${state.wave}    •    SHADOWS SLAIN  ${state.kills}`,
        `ACCURACY  ${accuracy}%    •    EMBERS FED THE LANTERN`,
        '',
        'Press ENTER or CLICK to play again — instant restart',
      ], '#ff5d5d');
    } else if (screen === SCREEN_PAUSED) {
      drawWorld(state, time);
      overlayPanel('PAUSED', [
        'The lantern holds its breath.',
        'Press P or ENTER to keep fighting',
        'Press R to restart the night',
      ], '#5ee6e6');
    } else {
      drawWorld(state, time);
      drawHud(state);
    }
    ctx.restore();
  }

  return { draw, resize(width, height) {
    canvas.width = width;
    canvas.height = height;
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (width - FIELD.width * scale) / 2, (height - FIELD.height * scale) / 2);
  } };
}
