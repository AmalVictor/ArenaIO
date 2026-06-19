import { useState, useEffect, useRef, useCallback } from 'react';
import AnalyticsDashboard from './AnalyticsDashboard.jsx';
import { drawFrame } from '../utils/renderer.js';
import './GameOverScreen.css';

/** Animated numeric counter — counts up from 0 to target over `duration` ms. */
function useAnimatedValue(target, duration = 900, deps = []) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target == null || isNaN(Number(target))) { setValue(target); return; }
    const num   = Number(target);
    const start = performance.now();
    let raf;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutQuart
      const ease = 1 - (1 - t) ** 4;
      setValue(Math.round(ease * num));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration, ...deps]);
  return value;
}

const FALLBACK_CONFIG = {
  ARENA_WIDTH: 1200, ARENA_HEIGHT: 800,
  PLAYER_RADIUS: 18, BULLET_RADIUS: 5,
  PLAYER_MAX_HEALTH: 100, PLAYER_LIVES: 3,
  POWERUP_RADIUS: 16, OBSTACLES: [],
};

export default function GameOverScreen({ result, onPlayAgain }) {
  const {
    winnerId,
    yourId,
    analytics,
    replayFrames = [],
    reason,
    config: matchConfig,
  } = result;

  const myId     = yourId;
  const isWinner = winnerId === myId;
  const isDraw   = !winnerId;

  const headline      = isDraw ? 'DRAW' : isWinner ? 'VICTORY' : 'DEFEAT';
  const headlineClass = isDraw ? 'draw' : isWinner ? 'win'     : 'lose';

  const replayConfig = matchConfig ?? FALLBACK_CONFIG;

  // ── Replay state ──────────────────────────────────────────────────────────────
  const [isReplaying,  setIsReplaying]  = useState(false);
  const [replayIdx,    setReplayIdx]    = useState(0);
  const [isPlaying,    setIsPlaying]    = useState(true); // auto-play vs scrub pause
  const replayCanvasRef = useRef(null);
  const intervalRef     = useRef(null);
  const totalFrames     = replayFrames.length;
  const progress        = totalFrames > 1 ? replayIdx / (totalFrames - 1) : 0;

  // Start / stop interval when isReplaying or isPlaying changes
  useEffect(() => {
    clearInterval(intervalRef.current);
    if (!isReplaying || !isPlaying) return;

    intervalRef.current = setInterval(() => {
      setReplayIdx(prev => {
        if (prev >= totalFrames - 1) {
          clearInterval(intervalRef.current);
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1000 / 60);

    return () => clearInterval(intervalRef.current);
  }, [isReplaying, isPlaying, totalFrames]);

  // Draw frame on canvas whenever index or replay mode changes
  useEffect(() => {
    if (!isReplaying) return;
    const canvas = replayCanvasRef.current;
    if (!canvas) return;
    const ctx   = canvas.getContext('2d');
    const frame = replayFrames[replayIdx];
    if (frame) drawFrame(ctx, frame, myId, replayConfig);
  }, [replayIdx, isReplaying, replayFrames, myId, replayConfig]);

  // Scrub via progress bar click
  const handleProgressClick = useCallback((e) => {
    const rect  = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx   = Math.round(ratio * (totalFrames - 1));
    setReplayIdx(idx);
    setIsPlaying(false);
  }, [totalFrames]);

  const handleWatchReplay = () => {
    setReplayIdx(0);
    setIsPlaying(true);
    setIsReplaying(true);
  };

  const handleStopReplay = () => {
    clearInterval(intervalRef.current);
    setIsReplaying(false);
    setReplayIdx(0);
    setIsPlaying(true);
  };

  return (
    <div className="gos-root">
      <div className="gos-bg" aria-hidden="true" />

      <div className="gos-card gos-card--wide">

        {/* ── Result banner ────────────────────────────────────────────────────── */}
        <div className="gos-banner">
          <h1 className={`gos-headline gos-headline--${headlineClass}`}>{headline}</h1>
          {reason && <p className="gos-subtitle">Opponent disconnected</p>}
        </div>

        {/* ── Analytics ────────────────────────────────────────────────────────── */}
        {analytics && (
          <div style={{ width: '100%' }}>
            <AnalyticsDashboard analytics={analytics} yourPlayerId={myId} animated />
          </div>
        )}

        {/* ── Replay player ────────────────────────────────────────────────────── */}
        {totalFrames > 0 && !isReplaying && (
          <button id="btn-watch-replay" className="gos-btn gos-btn--secondary" onClick={handleWatchReplay}>
            ▶  Watch Replay
          </button>
        )}

        {isReplaying && (
          <div className="gos-replay-container">
            <canvas
              ref={replayCanvasRef}
              width={replayConfig.ARENA_WIDTH}
              height={replayConfig.ARENA_HEIGHT}
              style={{
                display:   'block',
                width:     '100%',
                maxWidth:  replayConfig.ARENA_WIDTH,
                borderRadius: 10,
                border:    '1px solid rgba(0,212,255,0.2)',
                boxShadow: '0 0 32px rgba(0,0,0,0.7)',
              }}
            />

            {/* Progress bar — clickable for scrubbing */}
            <div
              className="gos-progress-track"
              onClick={handleProgressClick}
              title="Click to scrub"
              style={{ cursor: 'pointer' }}
            >
              <div className="gos-progress-fill" style={{ width: `${progress * 100}%` }} />
              {/* Scrub thumb */}
              <div className="gos-progress-thumb" style={{ left: `${progress * 100}%` }} />
            </div>

            <div className="gos-replay-meta">
              <span className="gos-frame-counter">
                {Math.floor(replayIdx / 60)}:{String(replayIdx % 60).padStart(2,'0')} / {Math.floor(totalFrames / 60)}:{String(totalFrames % 60).padStart(2,'0')}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="gos-btn gos-btn--ghost"
                  onClick={() => setIsPlaying(p => !p)}
                >
                  {isPlaying ? '⏸' : '▶'}
                </button>
                <button id="btn-stop-replay" className="gos-btn gos-btn--danger" onClick={handleStopReplay}>
                  ■ Stop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Action buttons ────────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 14, marginTop: 4 }}>
          <button id="btn-play-again" className="gos-btn" onClick={onPlayAgain}>
            ↺  Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
