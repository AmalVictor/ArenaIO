/**
 * renderer.js — shared draw utility.
 * Called by Canvas.jsx (live game) and GameOverScreen.jsx (replay).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object|null} frame  — { players, bullets, powerups, tickCount }
 * @param {string}      yourPlayerId
 * @param {object}      config — from match:start
 */
export function drawFrame(ctx, frame, yourPlayerId, config) {
  const W      = config.ARENA_WIDTH;
  const H      = config.ARENA_HEIGHT;
  const PR     = config.PLAYER_RADIUS;
  const BR     = config.BULLET_RADIUS;
  const MAX_HP = config.PLAYER_MAX_HEALTH;
  const LIVES  = config.PLAYER_LIVES ?? 3;
  const now    = Date.now();

  // ── 1. Background ──────────────────────────────────────────────────────────────
  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(0, 0, W, H);

  // Fine grid
  ctx.strokeStyle = 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let gx = 60; gx < W; gx += 60) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }
  for (let gy = 60; gy < H; gy += 60) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  // Vignette overlay
  const vign = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
  vign.addColorStop(0, 'rgba(0,0,0,0)');
  vign.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vign;
  ctx.fillRect(0, 0, W, H);

  // ── 2. Arena border ────────────────────────────────────────────────────────────
  ctx.shadowColor = '#e94560';
  ctx.shadowBlur  = 12;
  ctx.strokeStyle = '#e94560';
  ctx.lineWidth   = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.shadowBlur  = 0;

  if (!frame) return;

  const {
    players  = [],
    bullets  = [],
    powerups = [],
  } = frame;

  // ── 3. Obstacles ───────────────────────────────────────────────────────────────
  const obstacles = config.OBSTACLES ?? [];
  for (const obs of obstacles) {
    // Dark fill
    ctx.fillStyle = '#0a0e1e';
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

    // Neon top/bottom edges (cyan)
    ctx.shadowColor = '#00d4ff';
    ctx.shadowBlur  = 10;
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    ctx.shadowBlur  = 0;

    // Subtle inner highlight on top edge
    ctx.fillStyle = 'rgba(0,212,255,0.08)';
    ctx.fillRect(obs.x + 2, obs.y + 2, obs.w - 4, Math.min(6, obs.h - 4));
  }

  // ── 4. Power-ups ───────────────────────────────────────────────────────────────
  const puDefs = {
    health: { color: '#00e676', icon: '♥', label: 'HEALTH' },
    speed:  { color: '#ffeb3b', icon: '»', label: 'SPEED'  },
    shield: { color: '#a78bfa', icon: '◈', label: 'SHIELD' },
  };
  const puR = config.POWERUP_RADIUS ?? 16;

  for (const pu of powerups) {
    const def   = puDefs[pu.type] ?? puDefs.health;
    const pulse = 0.5 + 0.5 * Math.sin(now / 400);
    const outerR = puR * (1.6 + pulse * 0.4);

    // Outer glow
    const grd = ctx.createRadialGradient(pu.x, pu.y, 0, pu.x, pu.y, outerR);
    grd.addColorStop(0, def.color + '55');
    grd.addColorStop(1, def.color + '00');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(pu.x, pu.y, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Inner ring
    ctx.beginPath();
    ctx.arc(pu.x, pu.y, puR, 0, Math.PI * 2);
    ctx.fillStyle   = def.color + '25';
    ctx.fill();
    ctx.shadowColor = def.color;
    ctx.shadowBlur  = 14;
    ctx.strokeStyle = def.color;
    ctx.lineWidth   = 2;
    ctx.stroke();
    ctx.shadowBlur  = 0;

    // Icon
    ctx.fillStyle    = def.color;
    ctx.font         = `bold ${Math.round(puR * 0.9)}px monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, pu.x, pu.y);
    ctx.textBaseline = 'alphabetic';
  }

  // ── 5. Bullets (with motion trail) ────────────────────────────────────────────
  for (const bullet of bullets) {
    const trail = bullet.vx !== undefined;

    if (trail) {
      // Draw motion trail from previous position
      const tx = bullet.x - bullet.vx * 3;
      const ty = bullet.y - bullet.vy * 3;
      const trailGrad = ctx.createLinearGradient(tx, ty, bullet.x, bullet.y);
      trailGrad.addColorStop(0, 'rgba(245,166,35,0)');
      trailGrad.addColorStop(1, 'rgba(245,166,35,0.5)');
      ctx.beginPath();
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth   = BR * 1.4;
      ctx.lineCap     = 'round';
      ctx.moveTo(tx, ty);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
    }

    // Glow halo
    const grd = ctx.createRadialGradient(bullet.x, bullet.y, 0, bullet.x, bullet.y, BR * 4);
    grd.addColorStop(0, 'rgba(245,166,35,0.5)');
    grd.addColorStop(1, 'rgba(245,166,35,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, BR * 4, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, BR, 0, Math.PI * 2);
    ctx.fillStyle   = '#fff5e0';
    ctx.shadowColor = '#f5a623';
    ctx.shadowBlur  = 8;
    ctx.fill();
    ctx.shadowBlur  = 0;
  }

  // ── 6. Players ─────────────────────────────────────────────────────────────────
  for (const player of players) {
    const isMe = player.id === yourPlayerId;

    if (!player.alive) {
      // Dead ghost / tombstone
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = isMe ? '#00d4ff' : '#e94560';
      ctx.lineWidth   = 3;
      ctx.lineCap     = 'round';
      ctx.beginPath();
      ctx.moveTo(player.x - 12, player.y - 12); ctx.lineTo(player.x + 12, player.y + 12);
      ctx.moveTo(player.x + 12, player.y - 12); ctx.lineTo(player.x - 12, player.y + 12);
      ctx.stroke();
      ctx.restore();

      // Respawn countdown label (lives > 0 means they'll be back)
      if (player.lives > 0) {
        ctx.save();
        ctx.globalAlpha  = 0.6;
        ctx.fillStyle    = isMe ? '#00d4ff' : '#e94560';
        ctx.font         = '11px "Courier New"';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('RESPAWNING', player.x, player.y + 22);
        ctx.textBaseline = 'alphabetic';
        ctx.restore();
      }
      continue;
    }

    const primaryColor = isMe ? '#00d4ff' : '#e94560';
    const glowColor    = isMe ? 'rgba(0,212,255,0.2)' : 'rgba(233,69,96,0.2)';

    // Shield visual — animated ring
    if (player.shieldActive) {
      const shieldPulse  = 0.5 + 0.5 * Math.sin(now / 180);
      ctx.beginPath();
      ctx.arc(player.x, player.y, PR + 10 + shieldPulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth   = 2.5;
      ctx.globalAlpha = 0.6 + shieldPulse * 0.3;
      ctx.shadowColor = '#a78bfa';
      ctx.shadowBlur  = 16;
      ctx.stroke();
      ctx.shadowBlur  = 0;
      ctx.globalAlpha = 1;
    }

    // Speed aura — trailing glow
    if (player.speedActive) {
      const auraGrd = ctx.createRadialGradient(player.x, player.y, PR, player.x, player.y, PR + 14);
      auraGrd.addColorStop(0, 'rgba(255,235,59,0.25)');
      auraGrd.addColorStop(1, 'rgba(255,235,59,0)');
      ctx.fillStyle = auraGrd;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PR + 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer glow ring
    ctx.beginPath();
    ctx.arc(player.x, player.y, PR + 7, 0, Math.PI * 2);
    ctx.fillStyle = glowColor;
    ctx.fill();

    // Player body — radial gradient
    const bodyGrd = ctx.createRadialGradient(
      player.x - PR * 0.3, player.y - PR * 0.3, 0,
      player.x, player.y, PR
    );
    bodyGrd.addColorStop(0, isMe ? '#80eaff' : '#f47a8e');
    bodyGrd.addColorStop(1, primaryColor);
    ctx.beginPath();
    ctx.arc(player.x, player.y, PR, 0, Math.PI * 2);
    ctx.fillStyle   = bodyGrd;
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur  = 12;
    ctx.fill();
    ctx.shadowBlur  = 0;

    // Body outline
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    // Barrel / gun — rectangle pointing in aim direction
    const barrelLen = PR + 12;
    const barrelW   = 5;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.fillStyle   = '#ffffff';
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur  = 6;
    ctx.fillRect(0, -barrelW / 2, barrelLen, barrelW);
    ctx.shadowBlur  = 0;
    ctx.restore();

    // Health bar
    const barW  = PR * 2.4;
    const barH  = 5;
    const barX  = player.x - barW / 2;
    const barY  = player.y - PR - 16;
    const ratio = Math.max(0, player.health / MAX_HP);

    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(barX, barY, barW, barH);

    // Gradient health fill
    const hpGrd = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    const hpColor = ratio > 0.5 ? '#00e676' : ratio > 0.25 ? '#ffeb3b' : '#f44336';
    hpGrd.addColorStop(0, hpColor);
    hpGrd.addColorStop(1, hpColor + 'bb');
    ctx.fillStyle = hpGrd;
    ctx.fillRect(barX, barY, barW * ratio, barH);

    // Lives pips below health bar
    const pipR  = 4;
    const pipY  = barY + barH + 7;
    const pipGap = pipR * 2 + 3;
    const pipsW  = LIVES * pipGap - 3;
    const pipX0  = player.x - pipsW / 2;
    for (let i = 0; i < LIVES; i++) {
      const cx = pipX0 + i * pipGap + pipR;
      ctx.beginPath();
      ctx.arc(cx, pipY, pipR, 0, Math.PI * 2);
      const alive = i < (player.lives ?? 0);
      ctx.fillStyle   = alive ? primaryColor : 'rgba(255,255,255,0.1)';
      ctx.shadowColor = alive ? primaryColor : 'transparent';
      ctx.shadowBlur  = alive ? 6 : 0;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
}
