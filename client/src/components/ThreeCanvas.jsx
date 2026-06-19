/**
 * ThreeCanvas.jsx — Main 3D game view.
 *
 * Server coords (2D):  x → Three X,  y → Three Z,  height → Three Y
 * Camera:  Isometric-style top-down angled camera that follows the local player.
 * Aim:     Mouse raycasts onto the y=14 horizontal plane → angle sent to server.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';

import Arena3D   from './Arena3D.jsx';
import Player3D  from './Player3D.jsx';
import Bullet3D  from './Bullet3D.jsx';
import Powerup3D from './Powerup3D.jsx';
import HUD       from './HUD.jsx';
import * as sound from '../utils/soundManager.js';

// ── Shared raycasting plane at bullet-height y=14 ─────────────────────────────
const _aimPlane   = new THREE.Plane(new THREE.Vector3(0, 1, 0), -14);
const _raycaster  = new THREE.Raycaster();
const _hitPt      = new THREE.Vector3();

// ── Camera rig — smooth isometric follow ──────────────────────────────────────
const CAM_Y    = 620;   // height above floor
const CAM_TILT = 400;   // backward tilt distance

function CameraRig({ targetRef }) {
  const { camera } = useThree();
  const smoothed    = useRef(new THREE.Vector3());
  const initialized = useRef(false);

  useFrame((_, dt) => {
    const t = targetRef.current;
    if (!t) return;

    if (!initialized.current) {
      smoothed.current.set(t.x, 0, t.z);
      initialized.current = true;
    }

    smoothed.current.lerp(new THREE.Vector3(t.x, 0, t.z), Math.min(1, dt * 5));

    camera.position.set(
      smoothed.current.x,
      CAM_Y,
      smoothed.current.z + CAM_TILT,
    );
    camera.lookAt(smoothed.current.x, 0, smoothed.current.z - 20);
  });

  return null;
}

// ── Camera-shake controller ───────────────────────────────────────────────────
function ShakeController({ shakeRef }) {
  useFrame(() => {
    const mag = shakeRef.current;
    if (mag > 0.5) shakeRef.current *= 0.82;
    else           shakeRef.current = 0;
  });
  return null;
}

// ── Aim raycaster — fires on mousemove inside the Canvas ─────────────────────
function AimController({ yourPlayerId, gameStateRef, inputsRef, emitInput }) {
  const { camera, gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx   =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
      const ny   = -((e.clientY - rect.top)  / rect.height) * 2 + 1;

      _raycaster.setFromCamera({ x: nx, y: ny }, camera);
      _raycaster.ray.intersectPlane(_aimPlane, _hitPt);

      const me = gameStateRef.current?.players?.find(p => p.id === yourPlayerId);
      if (!me) return;

      inputsRef.current.mouseAngle = Math.atan2(
        _hitPt.z - me.y,
        _hitPt.x - me.x,
      );
      emitInput();
    };

    canvas.addEventListener('mousemove', onMove);
    return () => canvas.removeEventListener('mousemove', onMove);
  }, [camera, gl, yourPlayerId, gameStateRef, inputsRef, emitInput]);

  return null;
}

// ── Scene root (needs useThree context) ──────────────────────────────────────
function Scene({
  gameStateRef,
  yourPlayerId,
  config,
  inputsRef,
  emitInput,
  targetRef,
  shakeRef,
}) {
  // Update camera target every frame
  useFrame(() => {
    const me = gameStateRef.current?.players?.find(p => p.id === yourPlayerId);
    if (me) targetRef.current = { x: me.x, z: me.y };
  });

  // Live snapshot for rendering (read from ref to avoid re-renders)
  const [snap, setSnap] = useState(null);
  // We still receive gameState as a prop from the parent and pass it through
  // via a ref for raycasting.  For React rendering we mirror it in snap.

  return null; // actual objects rendered at parent level with state
}

// ── Root export ───────────────────────────────────────────────────────────────
export default function ThreeCanvas({ gameState, matchInfo, inputsRef, emitInput, socket }) {
  const { yourPlayerId, config } = matchInfo;
  const W = config.ARENA_WIDTH;
  const H = config.ARENA_HEIGHT;

  // Refs
  const gameStateRef = useRef(null);
  const targetRef    = useRef({ x: W / 2, z: H / 2 });
  const shakeRef     = useRef(0);

  // HUD state
  const [killFeed,      setKillFeed]      = useState([]);
  const [myLives,       setMyLives]       = useState(null);
  const [activePowerup, setActivePowerup] = useState(null);

  // Sync gameStateRef
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);

  // Process server events → HUD + sounds
  useEffect(() => {
    if (!gameState) return;
    const now    = Date.now();
    const events = gameState.events ?? [];

    const me = gameState.players?.find(p => p.id === yourPlayerId);
    if (me) {
      setMyLives(me.lives ?? config.PLAYER_LIVES ?? 3);
      setActivePowerup(me.activePowerupType
        ? { type: me.activePowerupType, timer: me.powerupTimer, max: config.POWERUP_DURATION_TICKS ?? 300 }
        : null
      );
    }

    for (const ev of events) {
      if (ev.type === 'hit') {
        sound.playHit();
        if (ev.targetId === yourPlayerId) shakeRef.current = Math.max(shakeRef.current, 10);

      } else if (ev.type === 'kill') {
        sound.playDeath();
        if (ev.targetId === yourPlayerId) shakeRef.current = Math.max(shakeRef.current, 18);
        const isKiller = ev.killerId === yourPlayerId;
        const isVictim = ev.targetId === yourPlayerId;
        setKillFeed(prev => [
          ...prev.slice(-4),
          { text: `${isKiller ? 'YOU' : 'ENEMY'}  ›  ${isVictim ? 'YOU' : 'ENEMY'}`, expireAt: now + 3500, isVictim },
        ]);

      } else if (ev.type === 'pickup') {
        if (ev.playerId === yourPlayerId) sound.playPickup();

      } else if (ev.type === 'respawn') {
        if (ev.playerId === yourPlayerId) sound.playRespawn();

      } else if (ev.type === 'shield_break') {
        sound.playShieldBreak?.();
      }
    }
  }, [gameState, yourPlayerId, config]);

  // Mouse shoot on the wrapper div (Canvas intercepts clicks for R3F)
  const onMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    inputsRef.current.shooting = true;
    emitInput();
    sound.playShoot();
  }, [inputsRef, emitInput]);

  const onMouseUp = useCallback((e) => {
    if (e.button !== 0) return;
    inputsRef.current.shooting = false;
    emitInput();
  }, [inputsRef, emitInput]);

  // Expire kill-feed entries
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setKillFeed(prev => prev.filter(e => e.expireAt > now));
    }, 500);
    return () => clearInterval(id);
  }, []);

  const players  = gameState?.players  ?? [];
  const bullets  = gameState?.bullets  ?? [];
  const powerups = gameState?.powerups ?? [];

  return (
    <div
      style={{
        width:    '100vw',
        height:   '100vh',
        background: '#020510',
        position: 'relative',
        overflow: 'hidden',
        userSelect: 'none',
        cursor:   'crosshair',
      }}
      onMouseDown={onMouseDown}
      onMouseUp={onMouseUp}
    >
      <Canvas
        shadows
        gl={{
          antialias:           true,
          toneMapping:         THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
          outputColorSpace:    THREE.SRGBColorSpace,
        }}
        camera={{
          fov:      42,
          near:     1,
          far:      4000,
          position: [W / 2, CAM_Y, H / 2 + CAM_TILT],
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        {/* ── Camera + shake ── */}
        <CameraRig    targetRef={targetRef} />
        <ShakeController shakeRef={shakeRef} />

        {/* ── Aim raycaster (must be inside Canvas) ── */}
        <AimController
          yourPlayerId={yourPlayerId}
          gameStateRef={gameStateRef}
          inputsRef={inputsRef}
          emitInput={emitInput}
        />

        {/* ── Camera target updater (runs in R3F render loop) ── */}
        <CamUpdater
          gameStateRef={gameStateRef}
          yourPlayerId={yourPlayerId}
          targetRef={targetRef}
        />

        {/* ── Lighting ── */}
        <ambientLight intensity={0.12} color="#060a18" />
        <hemisphereLight skyColor="#102050" groundColor="#000000" intensity={0.35} />

        {/* Main directional (shadow caster) */}
        <directionalLight
          position={[W / 2, 900, H / 2 + 300]}
          intensity={0.55}
          color="#c8d8ff"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={2000}
          shadow-camera-left={-W * 0.7}
          shadow-camera-right={W * 0.7}
          shadow-camera-top={H * 0.7}
          shadow-camera-bottom={-H * 0.7}
        />

        {/* Neon fill lights */}
        <pointLight position={[120,  180, 120]}  color="#00d4ff" intensity={15000} distance={700} decay={2} />
        <pointLight position={[W - 120, 180, H - 120]} color="#e94560" intensity={15000} distance={700} decay={2} />
        <pointLight position={[W / 2, 250, H / 2]} color="#7c3aed" intensity={8000}  distance={500} decay={2} />

        {/* ── Arena ── */}
        <Arena3D config={config} gameState={gameState} />

        {/* ── Players ── */}
        {players.map(p => (
          <Player3D
            key={p.id}
            player={p}
            isMe={p.id === yourPlayerId}
            config={config}
          />
        ))}

        {/* ── Bullets ── */}
        {bullets.map((b, i) => (
          <Bullet3D key={b.id ?? i} bullet={b} />
        ))}

        {/* ── Power-up orbs ── */}
        {powerups.map((pu, i) => (
          <Powerup3D key={pu.id ?? i} powerup={pu} />
        ))}

        {/* ── Post-processing ── */}
        <EffectComposer>
          <Bloom
            intensity={1.2}
            luminanceThreshold={0.2}
            luminanceSmoothing={0.85}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.25} darkness={0.65} />
        </EffectComposer>
      </Canvas>

      {/* ── HUD DOM overlay ── */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <HUD
          socket={socket}
          gameState={gameState}
          yourPlayerId={yourPlayerId}
          config={config}
          killFeed={killFeed}
          myLives={myLives}
          activePowerup={activePowerup}
        />
      </div>
    </div>
  );
}

// ── Helper: update targetRef from gameState each frame ────────────────────────
function CamUpdater({ gameStateRef, yourPlayerId, targetRef }) {
  useFrame(() => {
    const me = gameStateRef.current?.players?.find(p => p.id === yourPlayerId);
    if (me) targetRef.current = { x: me.x, z: me.y };
  });
  return null;
}
