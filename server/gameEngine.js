import { CONFIG } from './config.js';

// ─── Loop control ──────────────────────────────────────────────────────────────

export function startLoop(match, io) {
  match.gameLoopInterval = setInterval(() => tick(match, io), CONFIG.TICK_INTERVAL_MS);
}

export function stopLoop(match) {
  if (match.gameLoopInterval) {
    clearInterval(match.gameLoopInterval);
    match.gameLoopInterval = null;
  }
}

// ─── Obstacle helpers ──────────────────────────────────────────────────────────

/** Push a circular player out of all rectangular obstacles (AABB vs circle). */
function resolvePlayerObstacles(player) {
  const r = CONFIG.PLAYER_RADIUS;
  for (const obs of CONFIG.OBSTACLES) {
    const nearX = Math.max(obs.x, Math.min(player.x, obs.x + obs.w));
    const nearY = Math.max(obs.y, Math.min(player.y, obs.y + obs.h));
    const dx = player.x - nearX;
    const dy = player.y - nearY;
    const distSq = dx * dx + dy * dy;
    if (distSq === 0) {
      // Centre exactly on wall edge — push up by radius
      player.y -= r;
    } else if (distSq < r * r) {
      const dist = Math.sqrt(distSq);
      player.x = nearX + (dx / dist) * r;
      player.y = nearY + (dy / dist) * r;
    }
  }
}

/** Returns true if a bullet's position is inside any obstacle. */
function bulletHitsObstacle(bx, by) {
  for (const obs of CONFIG.OBSTACLES) {
    if (bx >= obs.x && bx <= obs.x + obs.w &&
        by >= obs.y && by <= obs.y + obs.h) return true;
  }
  return false;
}

// ─── Power-up helpers ──────────────────────────────────────────────────────────

let puIdCounter = 0;
const TYPES = ['health', 'speed', 'shield'];

function trySpawnPowerup(match) {
  if (match.powerups.size > 0) return; // only one active at a time
  const usedPositions = new Set([...match.powerups.values()].map(p => p.posIdx));
  const available = CONFIG.POWERUP_POSITIONS
    .map((_, i) => i)
    .filter(i => !usedPositions.has(i));
  if (available.length === 0) return;

  const posIdx = available[Math.floor(Math.random() * available.length)];
  const pos    = CONFIG.POWERUP_POSITIONS[posIdx];
  const type   = TYPES[Math.floor(Math.random() * TYPES.length)];
  const id     = `pu_${++puIdCounter}`;

  match.powerups.set(id, { id, type, x: pos.x, y: pos.y, posIdx });
}

function applyPowerup(player, type, match) {
  const analytics = match.analytics.get(player.id);
  if (type === 'health') {
    const healed = Math.min(CONFIG.POWERUP_HEALTH_RESTORE, CONFIG.PLAYER_MAX_HEALTH - player.health);
    player.health = Math.min(CONFIG.PLAYER_MAX_HEALTH, player.health + CONFIG.POWERUP_HEALTH_RESTORE);
    if (analytics) analytics.damageHealed = (analytics.damageHealed ?? 0) + healed;
  } else if (type === 'speed') {
    player.speedBoostTimer = CONFIG.POWERUP_DURATION_TICKS;
  } else if (type === 'shield') {
    player.shieldTimer = CONFIG.POWERUP_DURATION_TICKS;
  }
}

// ─── Main tick ────────────────────────────────────────────────────────────────

function tick(match, io) {
  // Clear per-tick events
  match.events = [];

  // ── 0. Respawn timers ────────────────────────────────────────────────────────
  for (const player of match.players.values()) {
    if (player.respawnTimer > 0) {
      player.respawnTimer--;
      if (player.respawnTimer === 0 && player.lives > 0) {
        const spawnIdx = [...match.players.keys()].indexOf(player.id);
        const spawn = CONFIG.SPAWN_POSITIONS[spawnIdx] ?? CONFIG.SPAWN_POSITIONS[0];
        player.x      = spawn.x;
        player.y      = spawn.y;
        player.health = CONFIG.PLAYER_MAX_HEALTH;
        player.alive  = true;
        player.angle  = 0;
        match.events.push({ type: 'respawn', playerId: player.id, x: player.x, y: player.y });
      }
    }
  }

  // ── 1. Power-up spawn timer ──────────────────────────────────────────────────
  match.powerupSpawnTimer--;
  if (match.powerupSpawnTimer <= 0) {
    trySpawnPowerup(match);
    match.powerupSpawnTimer = CONFIG.POWERUP_SPAWN_INTERVAL_TICKS;
  }

  // ── 2. Player movement + power-up timers ─────────────────────────────────────
  for (const player of match.players.values()) {
    if (!player.alive) continue;

    // Decrement cooldowns / power-up timers
    if (player.shootCooldown   > 0) player.shootCooldown--;
    if (player.speedBoostTimer > 0) player.speedBoostTimer--;
    if (player.shieldTimer     > 0) player.shieldTimer--;

    const { w, a, s, d, mouseAngle, shooting } = player.inputs;
    let dx = 0, dy = 0;
    if (w) dy -= 1;
    if (s) dy += 1;
    if (a) dx -= 1;
    if (d) dx += 1;

    // Normalize diagonal
    if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }

    const speed = CONFIG.PLAYER_SPEED * (player.speedBoostTimer > 0 ? 1.5 : 1);
    const prevX = player.x, prevY = player.y;

    // Apply movement + arena clamp
    const r = CONFIG.PLAYER_RADIUS;
    player.x = Math.max(r, Math.min(CONFIG.ARENA_WIDTH  - r, player.x + dx * speed));
    player.y = Math.max(r, Math.min(CONFIG.ARENA_HEIGHT - r, player.y + dy * speed));

    // Push out of obstacles
    resolvePlayerObstacles(player);

    // Update aim angle
    if (typeof mouseAngle === 'number') player.angle = mouseAngle;

    // Track distance
    const dist = Math.hypot(player.x - prevX, player.y - prevY);
    const analytics = match.analytics.get(player.id);
    if (analytics) analytics.distanceTraveled += dist;

    // ── Shooting ────────────────────────────────────────────────────────────────
    if (shooting && player.shootCooldown <= 0) {
      const bx = player.x + Math.cos(player.angle) * (r + 2);
      const by = player.y + Math.sin(player.angle) * (r + 2);
      const vx = Math.cos(player.angle) * CONFIG.BULLET_SPEED;
      const vy = Math.sin(player.angle) * CONFIG.BULLET_SPEED;
      const bid = `b_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      match.bullets.set(bid, {
        id: bid, ownerId: player.id,
        x: bx, y: by, vx, vy,
        ticksRemaining: CONFIG.BULLET_LIFETIME_TICKS,
      });
      if (analytics) analytics.shotsFired++;
      player.shootCooldown = CONFIG.SHOOT_COOLDOWN_TICKS;
      match.events.push({ type: 'shoot', playerId: player.id, x: bx, y: by, angle: player.angle });
    }
  }

  // ── 3. Move bullets + obstacle collision ─────────────────────────────────────
  for (const [id, bullet] of match.bullets) {
    bullet.x += bullet.vx;
    bullet.y += bullet.vy;
    bullet.ticksRemaining--;

    const oob =
      bullet.x < 0 || bullet.x > CONFIG.ARENA_WIDTH ||
      bullet.y < 0 || bullet.y > CONFIG.ARENA_HEIGHT;

    if (bullet.ticksRemaining <= 0 || oob || bulletHitsObstacle(bullet.x, bullet.y)) {
      match.bullets.delete(id);
    }
  }

  // ── 4. Bullet–player collision ───────────────────────────────────────────────
  for (const [bid, bullet] of match.bullets) {
    for (const player of match.players.values()) {
      if (!player.alive || bullet.ownerId === player.id) continue;

      const dx = bullet.x - player.x;
      const dy = bullet.y - player.y;
      if (dx * dx + dy * dy < (CONFIG.BULLET_RADIUS + CONFIG.PLAYER_RADIUS) ** 2) {
        match.bullets.delete(bid);

        // Shield absorbs the hit
        if (player.shieldTimer > 0) {
          player.shieldTimer = 0; // shield broken
          match.events.push({ type: 'shield_break', targetId: player.id, x: player.x, y: player.y });
          break;
        }

        player.health -= CONFIG.BULLET_DAMAGE;
        const ownerAnalytics = match.analytics.get(bullet.ownerId);
        if (ownerAnalytics) {
          ownerAnalytics.shotsHit++;
          ownerAnalytics.damageDealt += CONFIG.BULLET_DAMAGE;
        }

        if (player.health <= 0) {
          player.health = 0;
          player.alive  = false;
          player.lives--;

          match.events.push({
            type: 'kill', killerId: bullet.ownerId, targetId: player.id,
            x: player.x, y: player.y,
          });
          if (ownerAnalytics) ownerAnalytics.kills = (ownerAnalytics.kills ?? 0) + 1;

          if (player.lives > 0) {
            player.respawnTimer = CONFIG.RESPAWN_DELAY_TICKS;
          }
        } else {
          match.events.push({
            type: 'hit', targetId: player.id,
            x: player.x, y: player.y, damage: CONFIG.BULLET_DAMAGE,
          });
        }
        break;
      }
    }
  }

  // ── 5. Power-up pickup ───────────────────────────────────────────────────────
  const puR = CONFIG.POWERUP_RADIUS + CONFIG.PLAYER_RADIUS;
  for (const [puId, pu] of match.powerups) {
    for (const player of match.players.values()) {
      if (!player.alive) continue;
      const dx = player.x - pu.x, dy = player.y - pu.y;
      if (dx * dx + dy * dy < puR * puR) {
        applyPowerup(player, pu.type, match);
        match.powerups.delete(puId);
        match.events.push({ type: 'pickup', playerId: player.id, powerupType: pu.type, x: pu.x, y: pu.y });
        break;
      }
    }
  }

  // ── 6. Win condition — player out of lives ───────────────────────────────────
  const eliminated = [...match.players.values()].find(p => !p.alive && p.lives === 0);
  if (eliminated && match.status === 'active') {
    match.status = 'finished';

    // Broadcast final game:state WITH death events before ending
    broadcastState(match, io);
    endMatch(match, io);
    return;
  }

  // ── 7. Record replay frame ────────────────────────────────────────────────────
  if (match.replayFrames.length < CONFIG.MAX_REPLAY_FRAMES) {
    match.replayFrames.push(buildStateSnapshot(match));
  }

  // ── 8. Broadcast game:state ───────────────────────────────────────────────────
  broadcastState(match, io);
  match.tickCount++;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildPlayerSnapshot(p) {
  return {
    id: p.id,
    x: p.x, y: p.y, angle: p.angle,
    health: p.health, alive: p.alive, lives: p.lives,
    shieldActive: p.shieldTimer > 0,
    speedActive:  p.speedBoostTimer > 0,
    powerupTimer: Math.max(p.shieldTimer, p.speedBoostTimer),
    activePowerupType: p.shieldTimer > 0 ? 'shield' : p.speedBoostTimer > 0 ? 'speed' : null,
  };
}

function buildStateSnapshot(match) {
  return {
    players:  [...match.players.values()].map(buildPlayerSnapshot),
    bullets:  [...match.bullets.values()].map(b => ({ id: b.id, x: b.x, y: b.y, vx: b.vx, vy: b.vy })),
    powerups: [...match.powerups.values()].map(p => ({ id: p.id, type: p.type, x: p.x, y: p.y })),
    tickCount: match.tickCount,
    events: match.events,
  };
}

function broadcastState(match, io) {
  io.to(match.id).emit('game:state', buildStateSnapshot(match));
}

// ─── Match end ────────────────────────────────────────────────────────────────

function endMatch(match, io) {
  stopLoop(match);

  const alive    = [...match.players.values()].filter(p => p.alive);
  const winnerId = alive.length === 1 ? alive[0].id : null;
  for (const player of match.players.values()) {
    io.to(player.id).emit('match:end', {
      winnerId,
      yourId:       player.id,
      analytics:    Object.fromEntries(match.analytics),
      replayFrames: match.replayFrames,
    });
  }
}
