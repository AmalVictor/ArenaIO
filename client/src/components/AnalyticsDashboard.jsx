import { useState, useEffect } from 'react';

/** Counts up from 0 to target over ~800ms. Returns numeric display string. */
function useCountUp(target) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (target == null || isNaN(Number(target))) { setVal(target); return; }
    const num   = Number(target);
    if (num === 0) { setVal(0); return; }
    const start = performance.now();
    let raf;
    const step = (now) => {
      const t    = Math.min(1, (now - start) / 850);
      const ease = 1 - (1 - t) ** 3;
      setVal(Math.round(ease * num));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return val;
}

/**
 * AnalyticsDashboard
 * Props:
 *   analytics    — { [playerId]: { shotsFired, shotsHit, damageDealt, distanceTraveled, kills, damageHealed } }
 *   yourPlayerId — string
 *   animated     — boolean (enable counter animation, default false for replay preview)
 */
export default function AnalyticsDashboard({ analytics, yourPlayerId, animated = false }) {
  if (!analytics) return null;

  const entries = Object.entries(analytics);
  entries.sort(([idA]) => (idA === yourPlayerId ? -1 : 1));

  return (
    <div style={S.grid}>
      {entries.map(([playerId, stats]) => (
        <PlayerCard
          key={playerId}
          playerId={playerId}
          stats={stats}
          isYou={playerId === yourPlayerId}
          animated={animated}
        />
      ))}
    </div>
  );
}

function PlayerCard({ playerId, stats, isYou, animated }) {
  const accentColor = isYou ? '#00d4ff' : '#e94560';
  const glowColor   = isYou ? 'rgba(0,212,255,0.08)' : 'rgba(233,69,96,0.05)';
  const borderColor = isYou ? 'rgba(0,212,255,0.35)' : 'rgba(233,69,96,0.25)';

  const accuracy = stats.shotsFired > 0
    ? `${((stats.shotsHit / stats.shotsFired) * 100).toFixed(1)}%`
    : '—';

  return (
    <div style={{ ...S.card, borderColor, boxShadow: `0 0 28px ${glowColor}` }}>
      {/* Header */}
      <div style={S.cardHeader}>
        <span style={{ ...S.playerLabel, color: accentColor, textShadow: `0 0 12px ${accentColor}99` }}>
          {isYou ? 'YOU' : 'OPPONENT'}
        </span>
        <span style={S.playerIdChip}>{playerId.slice(0, 8)}…</span>
      </div>

      {/* Divider */}
      <div style={{ width: '100%', height: 1, background: borderColor, marginBottom: 10 }} />

      {/* Stats */}
      <AnimStat label="Kills"             value={stats.kills ?? 0}                             isYou={isYou} animated={animated} highlight />
      <AnimStat label="Shots Fired"       value={stats.shotsFired}                             isYou={isYou} animated={animated} />
      <AnimStat label="Shots Hit"         value={stats.shotsHit}                               isYou={isYou} animated={animated} />
      <AnimStat label="Accuracy"          value={accuracy}                                     isYou={isYou} animated={false}   highlight />
      <AnimStat label="Damage Dealt"      value={stats.damageDealt}                            isYou={isYou} animated={animated} />
      {(stats.damageHealed ?? 0) > 0 && (
        <AnimStat label="HP Healed"       value={stats.damageHealed ?? 0}                      isYou={isYou} animated={animated} />
      )}
      <AnimStat label="Distance Traveled" value={`${Math.round(stats.distanceTraveled)} px`}  isYou={isYou} animated={false}   />
    </div>
  );
}

function AnimStat({ label, value, isYou, animated, highlight }) {
  const accentColor = isYou ? '#00d4ff' : '#e94560';
  const isNumeric   = typeof value === 'number';
  const animated_   = animated && isNumeric;
  const displayed   = animated_ ? useCountUp(value) : value; // eslint-disable-line

  return (
    <div style={S.statRow}>
      <span style={S.statLabel}>{label}</span>
      <span style={{
        ...S.statValue,
        color:      highlight ? accentColor : '#e2e8f0',
        fontWeight: highlight ? 800 : 700,
      }}>
        {displayed}
      </span>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = {
  grid: {
    display:        'flex',
    gap:            20,
    width:          '100%',
    justifyContent: 'center',
    flexWrap:       'wrap',
  },
  card: {
    flex:            '1 1 200px',
    maxWidth:        280,
    display:         'flex',
    flexDirection:   'column',
    padding:         '18px 20px',
    background:      'rgba(10,12,26,0.9)',
    border:          '1px solid',
    borderRadius:    14,
    backdropFilter:  'blur(8px)',
    animation:       'cardEnter 0.4s cubic-bezier(0.34,1.56,0.64,1) both',
  },
  cardHeader: {
    display:        'flex',
    justifyContent: 'space-between',
    alignItems:     'center',
    marginBottom:   10,
  },
  playerLabel: {
    fontSize:      13,
    fontWeight:    800,
    letterSpacing: '0.22em',
    textTransform: 'uppercase',
    fontFamily:    "'Rajdhani', 'Courier New', monospace",
  },
  playerIdChip: {
    fontFamily:    "'Courier New', monospace",
    fontSize:      9,
    color:         'rgba(148,163,184,0.3)',
    letterSpacing: '0.05em',
  },
  statRow: {
    display:        'flex',
    justifyContent: 'space-between',
    alignItems:     'center',
    padding:        '6px 0',
    borderBottom:   '1px solid rgba(255,255,255,0.04)',
  },
  statLabel: {
    fontFamily:    'system-ui, -apple-system, sans-serif',
    fontSize:      11,
    color:         'rgba(148,163,184,0.6)',
    letterSpacing: '0.04em',
  },
  statValue: {
    fontFamily: "'Courier New', Courier, monospace",
    fontSize:   14,
    color:      '#e2e8f0',
    minWidth:   60,
    textAlign:  'right',
  },
};
