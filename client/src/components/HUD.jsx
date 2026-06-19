import { useEffect, useState } from 'react';

const POWERUP_COLORS = {
  health: '#00e676',
  speed:  '#ffeb3b',
  shield: '#a78bfa',
};
const POWERUP_ICONS = {
  health: '♥',
  speed:  '»',
  shield: '◈',
};

/**
 * HUD — absolute overlay rendered on top of the game canvas.
 * Props:
 *   socket, gameState, yourPlayerId, config — game data
 *   killFeed     — [{ text, expireAt, isVictim }]
 *   myLives      — number
 *   activePowerup — { type, timer, max } | null
 */
export default function HUD({
  socket,
  gameState,
  yourPlayerId,
  config,
  killFeed = [],
  myLives,
  activePowerup,
}) {
  const [ping, setPing]         = useState(null);
  const [pingStatus, setPingStatus] = useState('good');

  // ── Ping / pong every 2 s ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const sendPing = () => socket.emit('ping', Date.now());
    const onPong   = (t) => {
      const rtt = Date.now() - t;
      setPing(rtt);
      setPingStatus(rtt < 80 ? 'good' : rtt < 150 ? 'ok' : 'bad');
    };

    socket.on('pong', onPong);
    sendPing();
    const iv = setInterval(sendPing, 2000);
    return () => { socket.off('pong', onPong); clearInterval(iv); };
  }, [socket]);

  // ── Derived ───────────────────────────────────────────────────────────────────
  const tickCount = gameState?.tickCount ?? 0;
  const totalSecs = Math.floor(tickCount / 60);
  const timerStr  = `${String(Math.floor(totalSecs / 60)).padStart(2,'0')}:${String(totalSecs % 60).padStart(2,'0')}`;

  const me     = gameState?.players?.find(p => p.id === yourPlayerId);
  const hp     = me?.health ?? 0;
  const maxHp  = config?.PLAYER_MAX_HEALTH ?? 100;
  const hpRatio = Math.max(0, hp / maxHp);
  const hpColor = hpRatio > 0.5 ? '#00e676' : hpRatio > 0.25 ? '#ffeb3b' : '#f44336';

  const totalLives = config?.PLAYER_LIVES ?? 3;
  const livesCount = myLives ?? totalLives;

  const pingColor = { good: '#00e676', ok: '#ffeb3b', bad: '#f44336' }[pingStatus];

  // Power-up progress
  const puMax   = activePowerup?.max   ?? 300;
  const puTimer = activePowerup?.timer ?? 0;
  const puColor = activePowerup ? (POWERUP_COLORS[activePowerup.type] ?? '#fff') : '#fff';
  const puIcon  = activePowerup ? (POWERUP_ICONS[activePowerup.type]  ?? '?')   : '';

  return (
    <div style={S.root}>

      {/* ── TOP-LEFT: Kill feed ─────────────────────────────────────────────────── */}
      <div style={S.killFeedContainer}>
        {killFeed.map((entry, i) => (
          <div key={i} style={{
            ...S.killFeedEntry,
            opacity: Math.max(0, Math.min(1, (entry.expireAt - Date.now()) / 800)),
            background: entry.isVictim
              ? 'rgba(233,69,96,0.18)'
              : 'rgba(0,212,255,0.12)',
            borderLeft: `2px solid ${entry.isVictim ? '#e94560' : '#00d4ff'}`,
          }}>
            {entry.text}
          </div>
        ))}
      </div>

      {/* ── TOP-CENTER: Match timer ─────────────────────────────────────────────── */}
      <div style={S.timerContainer}>
        <span style={S.label}>TIME</span>
        <span style={S.timerValue}>{timerStr}</span>
      </div>

      {/* ── TOP-RIGHT: Ping ─────────────────────────────────────────────────────── */}
      <div style={S.pingContainer}>
        <span style={S.label}>PING</span>
        <span style={{ ...S.pingValue, color: pingColor, textShadow: `0 0 8px ${pingColor}` }}>
          {ping !== null ? `${ping}ms` : '—'}
        </span>
      </div>

      {/* ── BOTTOM-LEFT: HP + Lives ─────────────────────────────────────────────── */}
      <div style={S.healthContainer}>
        {/* Lives pips */}
        <div style={S.livesPips}>
          {Array.from({ length: totalLives }, (_, i) => (
            <div key={i} style={{
              ...S.pip,
              background: i < livesCount ? '#00d4ff' : 'rgba(255,255,255,0.1)',
              boxShadow:  i < livesCount ? '0 0 6px #00d4ff' : 'none',
            }} />
          ))}
        </div>

        {/* HP number */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span style={S.label}>HP</span>
          <span style={{ ...S.hpValue, color: hpColor, textShadow: `0 0 10px ${hpColor}80` }}>
            {hp}
          </span>
          <span style={S.hpMax}>/ {maxHp}</span>
        </div>

        {/* Health bar */}
        <div style={S.barTrack}>
          <div style={{
            ...S.barFill,
            width:      `${hpRatio * 100}%`,
            background: hpColor,
            boxShadow:  `0 0 8px ${hpColor}`,
          }} />
        </div>
      </div>

      {/* ── BOTTOM-CENTER: Power-up status ──────────────────────────────────────── */}
      {activePowerup && (
        <div style={S.powerupContainer}>
          <span style={{ ...S.powerupIcon, color: puColor }}>{puIcon}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
            <span style={{ ...S.label, color: puColor, letterSpacing: '0.15em' }}>
              {activePowerup.type.toUpperCase()}
            </span>
            <div style={S.barTrack}>
              <div style={{
                ...S.barFill,
                width:      `${(puTimer / puMax) * 100}%`,
                background: puColor,
                boxShadow:  `0 0 8px ${puColor}`,
                transition: 'width 0.1s linear',
              }} />
            </div>
          </div>
        </div>
      )}

      {/* ── BOTTOM-RIGHT: Controls ──────────────────────────────────────────────── */}
      <div style={S.controls}>
        <div>WASD Move</div>
        <div>Mouse Aim</div>
        <div>Click Shoot</div>
      </div>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = {
  root: {
    position:    'absolute',
    inset:       0,
    pointerEvents: 'none',
    userSelect:  'none',
    fontFamily:  "'Courier New', monospace",
  },
  label: {
    fontSize:      9,
    letterSpacing: '0.12em',
    color:         'rgba(148,163,184,0.5)',
    textTransform: 'uppercase',
    fontFamily:    'system-ui, sans-serif',
  },

  // Kill feed
  killFeedContainer: {
    position:       'absolute',
    top:            10,
    left:           12,
    display:        'flex',
    flexDirection:  'column',
    gap:            4,
    maxWidth:       220,
  },
  killFeedEntry: {
    padding:       '4px 8px',
    borderRadius:  4,
    fontSize:      11,
    fontWeight:    600,
    letterSpacing: '0.06em',
    color:         '#e2e8f0',
    backdropFilter: 'blur(4px)',
    transition:    'opacity 0.3s ease',
    fontFamily:    'system-ui, sans-serif',
  },

  // Timer
  timerContainer: {
    position:      'absolute',
    top:           10,
    left:          '50%',
    transform:     'translateX(-50%)',
    display:       'flex',
    flexDirection: 'column',
    alignItems:    'center',
    gap:           2,
  },
  timerValue: {
    fontSize:      24,
    fontWeight:    700,
    letterSpacing: '0.1em',
    color:         '#e2e8f0',
    textShadow:    '0 0 14px rgba(0,212,255,0.45)',
    fontFamily:    "'Rajdhani', 'Courier New', monospace",
  },

  // Ping
  pingContainer: {
    position:    'absolute',
    top:         12,
    right:       14,
    display:     'flex',
    alignItems:  'center',
    gap:         6,
  },
  pingValue: {
    fontSize:   13,
    fontWeight: 700,
    minWidth:   48,
    textAlign:  'right',
  },

  // Health
  healthContainer: {
    position:       'absolute',
    bottom:         14,
    left:           14,
    display:        'flex',
    flexDirection:  'column',
    gap:            5,
  },
  livesPips: {
    display: 'flex',
    gap:     5,
    marginBottom: 2,
  },
  pip: {
    width:        8,
    height:       8,
    borderRadius: '50%',
    transition:   'background 0.3s ease, box-shadow 0.3s ease',
  },
  hpValue: {
    fontSize:   28,
    fontWeight: 700,
    lineHeight: 1,
    fontFamily: "'Rajdhani', 'Courier New', monospace",
  },
  hpMax: {
    fontSize: 11,
    color:    'rgba(148,163,184,0.4)',
  },
  barTrack: {
    width:        150,
    height:       5,
    background:   'rgba(255,255,255,0.08)',
    borderRadius: 3,
    overflow:     'hidden',
    border:       '1px solid rgba(255,255,255,0.05)',
  },
  barFill: {
    height:       '100%',
    borderRadius: 3,
    transition:   'width 0.12s ease, background 0.3s ease',
  },

  // Power-up
  powerupContainer: {
    position:    'absolute',
    bottom:      14,
    left:        '50%',
    transform:   'translateX(-50%)',
    display:     'flex',
    alignItems:  'center',
    gap:         10,
    background:  'rgba(0,0,0,0.4)',
    border:      '1px solid rgba(255,255,255,0.08)',
    borderRadius: 8,
    padding:     '6px 12px',
    backdropFilter: 'blur(6px)',
    minWidth:    140,
  },
  powerupIcon: {
    fontSize:   22,
    lineHeight: 1,
    fontFamily: 'monospace',
  },

  // Controls
  controls: {
    position:      'absolute',
    bottom:        14,
    right:         14,
    textAlign:     'right',
    fontSize:      10,
    lineHeight:    1.7,
    color:         'rgba(148,163,184,0.28)',
    letterSpacing: '0.06em',
    fontFamily:    'system-ui, sans-serif',
  },
};
