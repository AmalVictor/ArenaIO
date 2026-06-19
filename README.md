# ⚔️ Arena — Multiplayer 3D Shooter

A real-time, browser-based 1v1 shooter built with **React**, **Three.js**, and **Socket.IO**. The server runs authoritative 2D physics at 60 Hz; the client renders everything in a stunning 3D neon-lit arena using `@react-three/fiber` and post-processing bloom.

---

## ✨ Features

| Category | Details |
|---|---|
| **Multiplayer** | Real-time 1v1 matches via WebSocket (Socket.IO) |
| **Server authority** | All physics, collisions, and hit detection run on the server |
| **3D rendering** | Three.js scene with isometric camera, bloom, and vignette |
| **Players** | Capsule meshes with aim barrel, shield bubble, speed aura, floating HP bar |
| **Projectiles** | Spinning neon bullets with comet trails and per-bullet point lights |
| **Power-ups** | Floating gem orbs — Health ♥ · Speed » · Shield ◈ |
| **Obstacles** | Neon-capped cover walls that block movement and bullets |
| **Respawn system** | 3 lives per player; 2-second respawn delay |
| **HUD** | HP bar, lives pips, kill-feed, match timer, ping indicator, power-up timer |
| **Post-match** | Analytics dashboard (accuracy, damage, distance) + 30-second replay |
| **Audio** | Procedural Web Audio synthesis — no audio files needed |

---

## 🗂 Project Structure

```
arena/
├── server/                  # Node.js authoritative game server
│   ├── index.js             # HTTP + Socket.IO entry point
│   ├── matchManager.js      # Queue, match creation, player map
│   ├── gameEngine.js        # 60 Hz game loop, physics, collision
│   └── config.js            # All tunable constants (speeds, arena size…)
│
└── client/                  # Vite + React front-end
    └── src/
        ├── App.jsx              # Socket connection, match state machine
        ├── components/
        │   ├── ThreeCanvas.jsx  # R3F Canvas, camera rig, aim raycaster
        │   ├── Arena3D.jsx      # Floor, boundary walls, obstacles, spawn pads
        │   ├── Player3D.jsx     # 3D player capsule with all visual effects
        │   ├── Bullet3D.jsx     # Spinning bullet with comet trail + point light
        │   ├── Powerup3D.jsx    # Floating, spinning collectible gem orb
        │   ├── HUD.jsx          # DOM overlay — HP, lives, timer, kill-feed, ping
        │   ├── Lobby.jsx        # Waiting-room screen
        │   ├── GameOverScreen.jsx  # Victory/defeat + replay viewer
        │   └── AnalyticsDashboard.jsx  # Post-match stats with animated counters
        └── utils/
            ├── soundManager.js  # Procedural Web Audio effects
            └── particles.js     # 2D canvas particle system (legacy, unused in 3D)
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9

### 1 — Install dependencies

```bash
# Server
cd arena/server
npm install

# Client
cd arena/client
npm install
```

### 2 — Start the server

```bash
cd arena/server
npm run dev          # starts nodemon on port 3001
```

You should see:
```
[SERVER] Running on port 3001
```

### 3 — Start the client

```bash
cd arena/client
npm run dev          # starts Vite on http://localhost:5173
```

### 4 — Play

Open **two separate browser tabs** (or windows) at `http://localhost:5173`. Both clients will be matched together automatically.

---

## 🎮 Controls

| Input | Action |
|---|---|
| `W A S D` | Move |
| Mouse | Aim |
| Left Click (hold) | Shoot |

---

## ⚙️ Configuration

All server-side tuning is in [`server/config.js`](server/config.js):

```js
// Arena
ARENA_WIDTH:  1200,   ARENA_HEIGHT: 800,

// Player
PLAYER_SPEED:      4,        // px per tick  (60 Hz)
PLAYER_RADIUS:     18,
PLAYER_MAX_HEALTH: 100,
PLAYER_LIVES:      3,
RESPAWN_DELAY_TICKS: 120,   // 2 s

// Projectiles
BULLET_SPEED:          10,
BULLET_DAMAGE:         10,
SHOOT_COOLDOWN_TICKS:  10,  // ~6 shots / s

// Power-ups
POWERUP_SPAWN_INTERVAL_TICKS: 600,  // 10 s
POWERUP_DURATION_TICKS:       300,  // 5 s
POWERUP_HEALTH_RESTORE:        50,
```

---

## 🏗 Architecture

### Server → Client: authoritative tick

```
Client keypress / mouse move
        │
        ▼
  socket.emit('input:update')
        │
        ▼
  server: handleInput() stores latest inputs
        │
        ▼
  setInterval tick() @ 60 Hz
    ├─ move players, resolve obstacles
    ├─ advance bullets, detect hits
    ├─ apply power-ups
    └─ socket.emit('game:state', snapshot)
        │
        ▼
  Client: React state → R3F scene renders 3D frame
```

### 2D physics → 3D rendering

The server works entirely in 2D (`x`, `y`). The client maps these to Three.js coordinates:

```
server x  →  Three.js X
server y  →  Three.js Z
height    →  Three.js Y  (computed per-mesh)
```

The camera sits at `(playerX, 620, playerZ + 400)` and looks toward the player, giving an isometric top-down view.

### Mouse aiming in 3D

A `THREE.Raycaster` intersects a horizontal plane at `y = 14` (bullet height). The resulting world-space `(x, z)` intersection is used with `Math.atan2` to compute the aim angle, which is sent to the server as `mouseAngle`.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Server | Node.js, Express, Socket.IO |
| Client framework | React 19, Vite 5 |
| 3D rendering | Three.js, `@react-three/fiber` |
| Post-processing | `@react-three/postprocessing` (Bloom, Vignette) |
| Real-time | Socket.IO client |
| Audio | Web Audio API (procedural, no files) |

---

## 📦 Scripts

```bash
# Server
npm run dev          # nodemon — auto-restart on changes

# Client
npm run dev          # Vite dev server with HMR
npm run build        # Production bundle → client/dist/
npm run preview      # Serve the production build locally
```

---

## 🔮 Potential Improvements

- [ ] Add player names / usernames
- [ ] Scoreboard / leaderboard across sessions
- [ ] More power-up types (rapid-fire, triple-shot)
- [ ] Sound toggle in HUD
- [ ] Mobile touch controls
- [ ] Room codes for private matches
- [ ] GLTF character models to replace the capsule meshes
- [ ] WebRTC for lower latency
