import { useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import Lobby          from './components/Lobby.jsx';
import ThreeCanvas    from './components/ThreeCanvas.jsx';
import GameOverScreen from './components/GameOverScreen.jsx';

// ── Persistent session ID ───────────────────────────────────────────────────────
let sessionId = localStorage.getItem('sessionId');
if (!sessionId) {
  sessionId = crypto.randomUUID();
  localStorage.setItem('sessionId', sessionId);
}

// ── Socket singleton ────────────────────────────────────────────────────────────
const socket = io('http://localhost:3001', { autoConnect: true });

// ── App ────────────────────────────────────────────────────────────────────────
function App() {
  const [connected,   setConnected]   = useState(false);
  const [matchInfo,   setMatchInfo]   = useState(null);  // { matchId, yourPlayerId, config }
  const [gameState,   setGameState]   = useState(null);  // latest server tick snapshot
  const [matchResult, setMatchResult] = useState(null);  // { winnerId, yourId, analytics, replayFrames }

  // Live inputs — ref so event handlers never go stale
  const inputsRef = useRef({
    w: false, a: false, s: false, d: false,
    mouseAngle: 0,
    shooting: false,
  });

  // Keep a ref to matchInfo so mouse handler can read it without re-registering
  const matchInfoRef = useRef(null);

  const emitInput = useCallback(() => {
    if (socket.connected) socket.emit('input:update', { ...inputsRef.current });
  }, []);

  // ── Socket events ─────────────────────────────────────────────────────────────
  useEffect(() => {
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('session:join', { sessionId });
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setMatchInfo(null);
      setGameState(null);
      setMatchResult(null);
      matchInfoRef.current = null;
    });

    socket.on('match:start', (data) => {
      matchInfoRef.current = data;
      setMatchInfo(data);
      setGameState(null);
      setMatchResult(null);
    });

    socket.on('game:state', (state) => {
      setGameState(state);
    });

    socket.on('match:end', (result) => {
      setMatchResult(result);
    });

    // Forfeit path (opponent disconnected mid-match)
    socket.on('match:over', (data) => {
      setMatchResult({
        winnerId:     data.winnerId,
        yourId:       socket.id,
        reason:       data.reason,
        analytics:    null,
        replayFrames: [],
        config:       matchInfoRef.current?.config,
      });
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('match:start');
      socket.off('game:state');
      socket.off('match:end');
      socket.off('match:over');
    };
  }, []);

  // ── Keyboard input ────────────────────────────────────────────────────────────
  useEffect(() => {
    const KEY_MAP = { w: 'w', a: 'a', s: 's', d: 'd', W: 'w', A: 'a', S: 's', D: 'd' };

    const onKeyDown = (e) => {
      const key = KEY_MAP[e.key];
      if (!key || inputsRef.current[key]) return; // ignore repeat events
      inputsRef.current[key] = true;
      emitInput();
    };

    const onKeyUp = (e) => {
      const key = KEY_MAP[e.key];
      if (!key) return;
      inputsRef.current[key] = false;
      emitInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup',   onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup',   onKeyUp);
    };
  }, [emitInput]);

  // ── Play again ────────────────────────────────────────────────────────────────
  const handlePlayAgain = useCallback(() => {
    setMatchResult(null);
    setMatchInfo(null);
    setGameState(null);
    matchInfoRef.current = null;
    socket.emit('session:join', { sessionId });
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────────
  if (!connected) {
    return <div className="status-screen">Arena — Connecting...</div>;
  }

  if (!matchInfo) {
    return <Lobby socketId={socket.id} />;
  }

  if (matchResult) {
    return (
      <GameOverScreen
        result={{
          ...matchResult,
          // Always supply config; matchResult may already have it (forfeit path),
          // otherwise pull from matchInfo which is still mounted here.
          config: matchResult.config ?? matchInfo?.config,
        }}
        onPlayAgain={handlePlayAgain}
      />
    );
  }

  return (
    <ThreeCanvas
      gameState={gameState}
      matchInfo={matchInfo}
      inputsRef={inputsRef}
      emitInput={emitInput}
      socket={socket}
    />
  );
}

export default App;
