import { useEffect, useState } from 'react';
import './Lobby.css';

const TIPS = [
  'Use cover to dodge bullets — walls absorb shots.',
  'Hold mouse button to maintain fire pressure.',
  'Speed power-up (») lets you flank around cover.',
  'Shield (◈) absorbs one burst of damage — grab it low HP.',
  'Health pack (♥) restores 50 HP — prioritise if hurt.',
  'Your barrel shows exactly where you are aiming.',
  '3 lives each — first to deplete opponent wins.',
];

export default function Lobby({ socketId }) {
  const [dots, setDots]     = useState('');
  const [tipIdx, setTipIdx] = useState(0);
  const [tipVisible, setTipVisible] = useState(true);

  // Animated ellipsis
  useEffect(() => {
    const id = setInterval(() => setDots(p => p.length >= 3 ? '' : p + '.'), 500);
    return () => clearInterval(id);
  }, []);

  // Tip carousel with fade transition
  useEffect(() => {
    const id = setInterval(() => {
      setTipVisible(false);
      setTimeout(() => {
        setTipIdx(i => (i + 1) % TIPS.length);
        setTipVisible(true);
      }, 400);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="lobby-root">
      <div className="lobby-grid" aria-hidden="true" />

      <div className="lobby-card">
        {/* Radar */}
        <div className="radar-ring" aria-hidden="true">
          <div className="radar-sweep" />
          <div className="radar-dot center" />
          {[0, 72, 144, 216, 288].map(deg => (
            <div key={deg} className="radar-dot orbit" style={{ '--deg': `${deg}deg` }} />
          ))}
        </div>

        {/* Title */}
        <h1 className="lobby-title">ARENA</h1>

        {/* Game rules badge */}
        <div className="lobby-rules">
          <span className="lobby-rule">3 Lives</span>
          <span className="lobby-rule-sep">·</span>
          <span className="lobby-rule">Power-ups</span>
          <span className="lobby-rule-sep">·</span>
          <span className="lobby-rule">Cover</span>
        </div>

        {/* Waiting status */}
        <p className="lobby-status">Searching for opponent{dots}</p>

        <div className="lobby-divider" />

        {/* Tip carousel */}
        <div className="lobby-tip-container">
          <span className="lobby-tip-label">TIP</span>
          <p className={`lobby-tip ${tipVisible ? 'lobby-tip--visible' : 'lobby-tip--hidden'}`}>
            {TIPS[tipIdx]}
          </p>
        </div>

        <div className="lobby-divider" />

        <p className="lobby-session-label">SESSION ID</p>
        <code className="lobby-session-id">{socketId}</code>
      </div>
    </div>
  );
}
