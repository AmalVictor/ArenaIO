import { CONFIG } from './config.js';
import { startLoop } from './gameEngine.js';

// ─── In-memory state ───────────────────────────────────────────────────────────
const queue          = [];           // { socketId, sessionId, socket }[]
const matches        = new Map();    // matchId → matchState
const playerMatchMap = new Map();    // socketId → matchId

// ─── Entity factories ──────────────────────────────────────────────────────────

function createPlayerEntity(socketId, spawnIndex) {
  const spawn = CONFIG.SPAWN_POSITIONS[spawnIndex];
  return {
    id:    socketId,
    x:     spawn.x,
    y:     spawn.y,
    angle: 0,

    // Combat
    health:       CONFIG.PLAYER_MAX_HEALTH,
    alive:        true,
    shootCooldown: 0,

    // Respawn
    lives:        CONFIG.PLAYER_LIVES,
    respawnTimer: 0,

    // Power-ups
    speedBoostTimer: 0,
    shieldTimer:     0,

    // Input (server-authoritative mirror)
    inputs: { w: false, a: false, s: false, d: false, mouseAngle: 0, shooting: false },
  };
}

function createAnalyticsEntry() {
  return {
    shotsFired:       0,
    shotsHit:         0,
    damageDealt:      0,
    distanceTraveled: 0,
    kills:            0,
    damageHealed:     0,
  };
}

// ─── Match factory ─────────────────────────────────────────────────────────────

function startMatch(playerA, playerB, io) {
  const matchId = `match_${Date.now()}`;

  const entityA = createPlayerEntity(playerA.socketId, 0);
  const entityB = createPlayerEntity(playerB.socketId, 1);

  const matchState = {
    id:      matchId,
    status:  'active',
    tickCount: 0,

    players: new Map([
      [playerA.socketId, entityA],
      [playerB.socketId, entityB],
    ]),
    bullets:  new Map(),
    powerups: new Map(),
    events:   [],

    // Power-up spawn timer — first pack spawns after 10 s
    powerupSpawnTimer: CONFIG.POWERUP_SPAWN_INTERVAL_TICKS,

    replayFrames:     [],
    analytics: new Map([
      [playerA.socketId, createAnalyticsEntry()],
      [playerB.socketId, createAnalyticsEntry()],
    ]),
    gameLoopInterval: null,
  };

  matches.set(matchId, matchState);
  playerMatchMap.set(playerA.socketId, matchId);
  playerMatchMap.set(playerB.socketId, matchId);

  console.log(`[MATCH] Created ${matchId} — ${playerA.socketId} vs ${playerB.socketId}`);

  // Config slice sent to clients
  const sharedConfig = {
    ARENA_WIDTH:            CONFIG.ARENA_WIDTH,
    ARENA_HEIGHT:           CONFIG.ARENA_HEIGHT,
    PLAYER_RADIUS:          CONFIG.PLAYER_RADIUS,
    BULLET_RADIUS:          CONFIG.BULLET_RADIUS,
    PLAYER_MAX_HEALTH:      CONFIG.PLAYER_MAX_HEALTH,
    PLAYER_LIVES:           CONFIG.PLAYER_LIVES,
    POWERUP_RADIUS:         CONFIG.POWERUP_RADIUS,
    POWERUP_DURATION_TICKS: CONFIG.POWERUP_DURATION_TICKS,
    OBSTACLES:              CONFIG.OBSTACLES,
    POWERUP_POSITIONS:      CONFIG.POWERUP_POSITIONS,
  };

  playerA.socket.join(matchId);
  playerB.socket.join(matchId);

  playerA.socket.emit('match:start', { matchId, yourPlayerId: playerA.socketId, config: sharedConfig });
  playerB.socket.emit('match:start', { matchId, yourPlayerId: playerB.socketId, config: sharedConfig });

  matchState.gameLoopInterval = startLoop(matchState, io);
}

// ─── Exported API ──────────────────────────────────────────────────────────────

export function addToQueue(socket, sessionId, io) {
  if (queue.some(p => p.socketId === socket.id)) return;
  queue.push({ socketId: socket.id, sessionId, socket });

  if (queue.length >= CONFIG.PLAYERS_REQUIRED_TO_START) {
    const playerA = queue.shift();
    const playerB = queue.shift();
    startMatch(playerA, playerB, io);
  }
}

export function removePlayer(socketId, io) {
  // Remove from queue
  const qi = queue.findIndex(p => p.socketId === socketId);
  if (qi !== -1) { queue.splice(qi, 1); return; }

  // Forfeit active match
  const matchId = playerMatchMap.get(socketId);
  if (!matchId) return;
  const match = matches.get(matchId);
  if (!match || match.status === 'finished') return;

  if (match.gameLoopInterval) {
    clearInterval(match.gameLoopInterval);
    match.gameLoopInterval = null;
  }
  match.status = 'finished';

  match.players.forEach((_, pid) => {
    if (pid !== socketId) {
      io.to(pid).emit('match:over', { reason: 'opponent_disconnected', winnerId: pid });
    }
  });

  match.players.forEach((_, pid) => playerMatchMap.delete(pid));
  matches.delete(matchId);
}

export function handleInput(socketId, inputData) {
  const matchId = playerMatchMap.get(socketId);
  if (!matchId) return;
  const match = matches.get(matchId);
  if (!match || match.status !== 'active') return;
  const player = match.players.get(socketId);
  if (!player || !player.alive) return;

  const { w, a, s, d, mouseAngle, shooting } = inputData;
  player.inputs = {
    w: !!w, a: !!a, s: !!s, d: !!d,
    mouseAngle: typeof mouseAngle === 'number' ? mouseAngle : player.inputs.mouseAngle,
    shooting:   !!shooting,
  };
}

export { matches, playerMatchMap };
