import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ── Helpers ────────────────────────────────────────────────────────────────────
function NeonMaterial({ color, intensity = 2 }) {
  return (
    <meshStandardMaterial
      color={color}
      emissive={color}
      emissiveIntensity={intensity}
      roughness={0.2}
      metalness={0.5}
    />
  );
}

// ── Animated floor ─────────────────────────────────────────────────────────────
function Floor({ W, H }) {
  const pulseRef = useRef();

  useFrame(({ clock }) => {
    if (pulseRef.current) {
      pulseRef.current.material.emissiveIntensity =
        0.04 + 0.02 * Math.sin(clock.getElapsedTime() * 0.8);
    }
  });

  return (
    <group>
      {/* Base floor */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[W / 2, 0, H / 2]}>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial color="#040810" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Glowing inner floor panel */}
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[W / 2, 0.2, H / 2]}>
        <planeGeometry args={[W * 0.96, H * 0.96]} />
        <meshStandardMaterial
          color="#001840"
          emissive="#002060"
          emissiveIntensity={0.04}
          transparent
          opacity={0.5}
          roughness={1}
        />
      </mesh>

      {/* Grid */}
      <gridHelper
        args={[Math.max(W, H) * 1.1, Math.floor(Math.max(W, H) / 60), '#0d2040', '#091530']}
        position={[W / 2, 0.5, H / 2]}
      />
    </group>
  );
}

// ── Arena boundary walls ───────────────────────────────────────────────────────
function BorderWalls({ W, H }) {
  const wallH = 32;
  const t = 6;
  const color = '#e94560';

  const walls = [
    { pos: [W / 2, wallH / 2, 0],     size: [W + t * 2, wallH, t] },
    { pos: [W / 2, wallH / 2, H],     size: [W + t * 2, wallH, t] },
    { pos: [0,     wallH / 2, H / 2], size: [t, wallH, H] },
    { pos: [W,     wallH / 2, H / 2], size: [t, wallH, H] },
  ];

  return (
    <>
      {walls.map((w, i) => (
        <group key={i} position={w.pos}>
          {/* Dark body */}
          <mesh castShadow>
            <boxGeometry args={w.size} />
            <meshStandardMaterial color="#08040e" roughness={0.3} metalness={0.9} />
          </mesh>
          {/* Top neon cap */}
          <mesh position={[0, w.size[1] / 2 + 1.5, 0]}>
            <boxGeometry args={[w.size[0], 3, w.size[2]]} />
            <NeonMaterial color={color} intensity={2.5} />
          </mesh>
          {/* Bottom neon trim */}
          <mesh position={[0, -w.size[1] / 2 + 0.5, 0]}>
            <boxGeometry args={[w.size[0], 1, w.size[2]]} />
            <NeonMaterial color={color} intensity={0.8} />
          </mesh>
          <pointLight position={[0, w.size[1] / 2 + 5, 0]} color={color} intensity={20} distance={80} decay={2} />
        </group>
      ))}
    </>
  );
}

// ── Single obstacle block ──────────────────────────────────────────────────────
function ObstacleBlock({ obs }) {
  const cx = obs.x + obs.w / 2;
  const cz = obs.y + obs.h / 2;
  const h = 36;

  return (
    <group position={[cx, h / 2, cz]}>
      {/* Rough concrete body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[obs.w, h, obs.h]} />
        <meshStandardMaterial color="#070c1a" roughness={0.55} metalness={0.7} />
      </mesh>
      {/* Cyan neon top cap */}
      <mesh position={[0, h / 2 + 1.5, 0]}>
        <boxGeometry args={[obs.w + 2, 3, obs.h + 2]} />
        <NeonMaterial color="#00d4ff" intensity={2.5} />
      </mesh>
      {/* Thin side neon strips */}
      <mesh position={[obs.w / 2 + 1, 0, 0]}>
        <boxGeometry args={[1, h * 0.6, obs.h * 0.8]} />
        <NeonMaterial color="#00d4ff" intensity={0.5} />
      </mesh>
      <mesh position={[-obs.w / 2 - 1, 0, 0]}>
        <boxGeometry args={[1, h * 0.6, obs.h * 0.8]} />
        <NeonMaterial color="#00d4ff" intensity={0.5} />
      </mesh>
      <pointLight position={[0, h / 2 + 4, 0]} color="#00d4ff" intensity={25} distance={80} decay={2} />
    </group>
  );
}

// ── Power-up spawn pads ────────────────────────────────────────────────────────
const PU_COLORS = { health: '#00e676', speed: '#ffeb3b', shield: '#a78bfa' };

function PowerupPad({ pos, activePu }) {
  const ringRef = useRef();
  const glowRef = useRef();

  const color = activePu ? (PU_COLORS[activePu.type] ?? '#ffffff') : '#1a2840';
  const intensity = activePu ? 2.5 : 0.2;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) ringRef.current.rotation.y = t * 1.8;
    if (glowRef.current) {
      glowRef.current.material.emissiveIntensity = intensity * (0.8 + 0.2 * Math.sin(t * 3));
    }
  });

  return (
    <group position={[pos.x, 0.3, pos.y]}>
      {/* Spinning ring decal */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[10, 14, 32]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={intensity}
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Center pad */}
      <mesh ref={glowRef} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[8, 32]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={intensity}
          transparent
          opacity={0.35}
          side={THREE.DoubleSide}
        />
      </mesh>
      {activePu && <pointLight color={color} intensity={18} distance={60} decay={2} />}
    </group>
  );
}

// ── Root export ────────────────────────────────────────────────────────────────
export default function Arena3D({ config, gameState }) {
  const W = config.ARENA_WIDTH;
  const H = config.ARENA_HEIGHT;

  return (
    <group>
      <Floor W={W} H={H} />
      <BorderWalls W={W} H={H} />
      {(config.OBSTACLES ?? []).map((obs, i) => (
        <ObstacleBlock key={i} obs={obs} />
      ))}
      {(config.POWERUP_POSITIONS ?? []).map((pos, i) => {
        const activePu = gameState?.powerups?.find(
          pu => Math.abs(pu.x - pos.x) < 30 && Math.abs(pu.y - pos.y) < 30
        ) ?? null;
        return <PowerupPad key={i} pos={pos} activePu={activePu} />;
      })}
    </group>
  );
}
