export const CONFIG = {
  // Server
  PORT: 3001,
  TICK_RATE: 60,
  TICK_INTERVAL_MS: 1000 / 60,   // ~16.67 ms

  // Arena
  ARENA_WIDTH:  1200,
  ARENA_HEIGHT: 800,

  // Player
  PLAYER_SPEED:       4,           // px per tick
  PLAYER_RADIUS:      18,
  PLAYER_MAX_HEALTH:  100,
  PLAYER_LIVES:       3,           // respawn system
  RESPAWN_DELAY_TICKS: 120,        // 2 s at 60 Hz

  // Projectile
  BULLET_SPEED:          10,       // px per tick
  BULLET_RADIUS:         5,
  BULLET_DAMAGE:         10,
  BULLET_LIFETIME_TICKS: 120,      // 2 s at 60 Hz
  SHOOT_COOLDOWN_TICKS:  10,       // ~6 shots/s

  // Lobby
  PLAYERS_REQUIRED_TO_START: 2,

  // Replay
  MAX_REPLAY_FRAMES: 1800,         // 30 s at 60 Hz

  // Spawn positions (one per player slot)
  SPAWN_POSITIONS: [
    { x: 200, y: 400 },
    { x: 1000, y: 400 },
  ],

  // ── Obstacles ────────────────────────────────────────────────────────────────
  // Symmetric layout: 4 horizontal cover walls + 2 center pillars
  OBSTACLES: [
    { x: 160, y: 200, w: 140, h: 28 },  // top-left  cover
    { x: 900, y: 200, w: 140, h: 28 },  // top-right cover
    { x: 160, y: 572, w: 140, h: 28 },  // bot-left  cover
    { x: 900, y: 572, w: 140, h: 28 },  // bot-right cover
    { x: 555, y: 270, w: 90,  h: 80  }, // center-top    pillar
    { x: 555, y: 450, w: 90,  h: 80  }, // center-bottom pillar
  ],

  // ── Power-ups ────────────────────────────────────────────────────────────────
  POWERUP_RADIUS:               16,
  POWERUP_SPAWN_INTERVAL_TICKS: 600,  // 10 s between spawns
  POWERUP_DURATION_TICKS:       300,  // 5 s for speed / shield
  POWERUP_HEALTH_RESTORE:       50,   // HP restored by health pack

  // Three fixed positions (spread around the arena)
  POWERUP_POSITIONS: [
    { x: 600, y: 140 },   // top-center
    { x: 290, y: 660 },   // bot-left
    { x: 910, y: 660 },   // bot-right
  ],
};
