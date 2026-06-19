import { useEffect, useRef, useState, useCallback } from 'react';
import { drawFrame } from '../utils/renderer.js';
import { ParticleSystem } from '../utils/particles.js';
import * as sound from '../utils/soundManager.js';
import HUD from './HUD.jsx';

export default function Canvas({ gameState, matchInfo, inputsRef, emitInput, socket }) {
  const canvasRef      = useRef(null);
  const gameStateRef   = useRef(null);   // latest state for RAF loop
  const psRef          = useRef(new ParticleSystem());
  const shakeMagRef    = useRef(0);      // current shake magnitude (px)

  const [killFeed, setKillFeed]         = useState([]);    // [{ text, expireAt, isVictim }]
  const [myLives, setMyLives]           = useState(null);
  const [activePowerup, setActivePowerup] = useState(null); // { type, timer, max }

  const { yourPlayerId, config } = matchInfo;

  // ── Mouse / aim / shoot ───────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const getPlayerPos = () => {
      const gs = gameStateRef.current;
      if (!gs) return { x: config.ARENA_WIDTH / 2, y: config.ARENA_HEIGHT / 2 };
      const me = gs.players.find(p => p.id === yourPlayerId);
      return me ?? { x: config.ARENA_WIDTH / 2, y: config.ARENA_HEIGHT / 2 };
    };

    const onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const { x, y } = getPlayerPos();
      inputsRef.current.mouseAngle = Math.atan2(
        e.clientY - rect.top  - y,
        e.clientX - rect.left - x,
      );
      emitInput();
    };

    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      inputsRef.current.shooting = true;
      emitInput();
      sound.playShoot(); // optimistic immediate audio
    };

    const onMouseUp = (e) => {
      if (e.button !== 0) return;
      inputsRef.current.shooting = false;
      emitInput();
    };

    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mouseup',   onMouseUp);
    window.addEventListener('mouseup',   onMouseUp);

    return () => {
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mouseup',   onMouseUp);
      window.removeEventListener('mouseup',   onMouseUp);
    };
  }, [yourPlayerId, config, inputsRef, emitInput]);

  // ── Process incoming game state + server events ───────────────────────────────
  useEffect(() => {
    if (!gameState) return;
    gameStateRef.current = gameState;

    const ps      = psRef.current;
    const now     = Date.now();
    const events  = gameState.events ?? [];

    // Sync my lives + active power-up from player state
    const me = gameState.players?.find(p => p.id === yourPlayerId);
    if (me) {
      setMyLives(me.lives ?? config.PLAYER_LIVES ?? 3);
      if (me.activePowerupType) {
        setActivePowerup({
          type:  me.activePowerupType,
          timer: me.powerupTimer,
          max:   config.POWERUP_DURATION_TICKS ?? 300,
        });
      } else {
        setActivePowerup(null);
      }
    }

    // Process events
    for (const ev of events) {
      if (ev.type === 'hit') {
        const isVictim = ev.targetId === yourPlayerId;
        const color = isVictim ? '#00d4ff' : '#e94560';
        ps.spawnHit(ev.x, ev.y, color);
        ps.spawnDamageNumber(ev.x, ev.y - 12, `-${ev.damage}`, color);
        sound.playHit();
        if (isVictim) shakeMagRef.current = Math.max(shakeMagRef.current, 10);

      } else if (ev.type === 'kill') {
        const isVictim  = ev.targetId  === yourPlayerId;
        const isKiller  = ev.killerId  === yourPlayerId;
        const color     = isVictim ? '#00d4ff' : '#e94560';
        ps.spawnDeath(ev.x, ev.y, color);
        sound.playDeath();
        if (isVictim) shakeMagRef.current = Math.max(shakeMagRef.current, 18);

        // Kill feed entry
        const killerLabel = isKiller ? 'YOU'   : 'ENEMY';
        const victimLabel = isVictim ? 'YOU'   : 'ENEMY';
        setKillFeed(prev => [
          ...prev.slice(-4),
          { text: `${killerLabel}  ›  ${victimLabel}`, expireAt: now + 3500, isVictim },
        ]);

      } else if (ev.type === 'pickup') {
        const isMe = ev.playerId === yourPlayerId;
        ps.spawnPickup(ev.x, ev.y);
        if (isMe) sound.playPickup();

      } else if (ev.type === 'respawn') {
        const isMe = ev.playerId === yourPlayerId;
        ps.spawnRespawn(ev.x, ev.y);
        if (isMe) sound.playRespawn();

      } else if (ev.type === 'shield_break') {
        ps.spawnShieldBreak(ev.x, ev.y);
        sound.playShieldBreak();
      }
    }
  }, [gameState, yourPlayerId, config]);

  // ── RAF render loop — independent of React renders for smooth 60fps ───────────
  useEffect(() => {
    let animId;

    const loop = () => {
      const canvas = canvasRef.current;
      if (!canvas) { animId = requestAnimationFrame(loop); return; }
      const ctx = canvas.getContext('2d');

      // Decay screen shake
      if (shakeMagRef.current > 0.5) {
        shakeMagRef.current *= 0.80;
      } else {
        shakeMagRef.current = 0;
      }
      const mag = shakeMagRef.current;
      const sx  = mag > 0 ? (Math.random() - 0.5) * mag : 0;
      const sy  = mag > 0 ? (Math.random() - 0.5) * mag : 0;

      ctx.save();
      if (sx || sy) ctx.translate(sx, sy);

      // Draw game scene
      drawFrame(ctx, gameStateRef.current, yourPlayerId, config);

      // Draw particles on top
      psRef.current.draw(ctx);

      ctx.restore();

      // Advance particle simulation
      psRef.current.update();

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [yourPlayerId, config]); // stable — never re-creates

  // Expire stale kill-feed entries
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setKillFeed(prev => prev.filter(e => e.expireAt > now));
    }, 500);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100vw',
        height: '100vh',
        background: '#04060f',
        userSelect: 'none',
      }}
    >
      {/* Relative container so HUD sits pixel-perfectly on top of canvas */}
      <div style={{ position: 'relative', display: 'inline-block' }}>
        <canvas
          ref={canvasRef}
          id="game-canvas"
          width={config.ARENA_WIDTH}
          height={config.ARENA_HEIGHT}
          style={{ display: 'block', cursor: 'crosshair' }}
        />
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
