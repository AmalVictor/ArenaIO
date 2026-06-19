/**
 * Player3D.jsx — 3D player representation.
 *
 * - Capsule body (cylinder + dome) with neon emissive
 * - Per-frame smooth lerp toward server position
 * - Barrel rotates to match aim angle each frame
 * - Shield bubble, speed aura, floating health bar
 * - Dead state shows a ghost X on the floor
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const BODY_H = 30;  // total capsule visual height

// ── Reused vectors ─────────────────────────────────────────────────────────────
const _targetPos = new THREE.Vector3();

export default function Player3D({ player, isMe, config }) {
  const rootRef   = useRef();  // entire player group (position lerped here)
  const bodyRef   = useRef();  // capsule body — for idle bob
  const barrelRef = useRef();  // barrel group — rotated to match angle
  const shieldRef = useRef();  // shield sphere — pulse animation
  const glowRef   = useRef();  // speed aura — opacity pulse

  const primaryColor = isMe ? '#00d4ff' : '#e94560';
  const primaryDark  = isMe ? '#0c5a70' : '#6a1020';
  const emissiveInt  = isMe ? 0.9 : 0.75;

  const PR    = config.PLAYER_RADIUS ?? 18;
  const maxHp = config.PLAYER_MAX_HEALTH ?? 100;

  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime();

    // ── Smooth position interpolation ──
    if (rootRef.current) {
      _targetPos.set(player.x, 0, player.y);
      rootRef.current.position.lerp(_targetPos, Math.min(1, dt * 20));
    }

    // ── Barrel rotation (Y axis, inverted for Three convention) ──
    if (barrelRef.current) {
      barrelRef.current.rotation.y = -(player.angle ?? 0);
    }

    // ── Idle bob ──
    if (bodyRef.current && player.alive) {
      bodyRef.current.position.y = BODY_H / 2 + Math.sin(t * 2.6 + (isMe ? 0 : Math.PI)) * 2;
    }

    // ── Shield pulse ──
    if (shieldRef.current) {
      shieldRef.current.visible = !!player.shieldActive;
      if (player.shieldActive) {
        const pulse = 0.93 + 0.07 * Math.sin(t * 5.5);
        shieldRef.current.scale.setScalar(pulse);
        shieldRef.current.material.opacity = 0.25 + 0.15 * Math.sin(t * 5.5);
      }
    }

    // ── Speed aura pulse ──
    if (glowRef.current) {
      glowRef.current.visible = !!player.speedActive;
      if (player.speedActive) {
        glowRef.current.material.emissiveIntensity = 0.7 + 0.4 * Math.sin(t * 8);
      }
    }
  });

  // ── Dead ghost ──────────────────────────────────────────────────────────────
  if (!player.alive) {
    return (
      <group position={[player.x, 3, player.y]}>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
          <boxGeometry args={[PR * 1.6, 3.5, 3.5]} />
          <meshStandardMaterial color={primaryColor} transparent opacity={0.15} emissive={primaryColor} emissiveIntensity={0.4} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 4]}>
          <boxGeometry args={[PR * 1.6, 3.5, 3.5]} />
          <meshStandardMaterial color={primaryColor} transparent opacity={0.15} emissive={primaryColor} emissiveIntensity={0.4} />
        </mesh>
      </group>
    );
  }

  const hp      = player.health ?? 0;
  const hpRatio = Math.max(0, hp / maxHp);
  const hpColor = hpRatio > 0.5 ? '#00e676' : hpRatio > 0.25 ? '#ffeb3b' : '#f44336';
  const barW    = PR * 2.5;
  const barH    = 3.5;

  const barrelLen = PR + 18;

  return (
    <group ref={rootRef} position={[player.x, 0, player.y]}>

      {/* ── Floor glow disc ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.5, 0]}>
        <circleGeometry args={[PR + 12, 32]} />
        <meshBasicMaterial color={primaryColor} transparent opacity={0.1} side={THREE.DoubleSide} />
      </mesh>

      {/* ── Speed aura torus ── */}
      <mesh ref={glowRef} rotation={[Math.PI / 2, 0, 0]} visible={!!player.speedActive}>
        <torusGeometry args={[PR + 16, 3, 8, 32]} />
        <meshStandardMaterial color="#ffeb3b" emissive="#ffeb3b" emissiveIntensity={0.7} transparent opacity={0.5} />
      </mesh>

      {/* ── Shield bubble ── */}
      <mesh ref={shieldRef} position={[0, BODY_H / 2, 0]} visible={!!player.shieldActive}>
        <sphereGeometry args={[PR + 14, 24, 16]} />
        <meshStandardMaterial
          color="#a78bfa"
          emissive="#a78bfa"
          emissiveIntensity={0.5}
          transparent
          opacity={0.28}
          side={THREE.FrontSide}
          depthWrite={false}
        />
      </mesh>

      {/* ── Outer glow ring ── */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4, 0]}>
        <torusGeometry args={[PR + 5, 2, 8, 32]} />
        <meshStandardMaterial color={primaryColor} emissive={primaryColor} emissiveIntensity={0.45} transparent opacity={0.55} />
      </mesh>

      {/* ── Body capsule group (bobs up/down) ── */}
      <group ref={bodyRef} position={[0, BODY_H / 2, 0]}>
        {/* Cylinder torso */}
        <mesh castShadow>
          <cylinderGeometry args={[PR * 0.78, PR, BODY_H * 0.72, 18]} />
          <meshStandardMaterial
            color={primaryDark}
            emissive={primaryColor}
            emissiveIntensity={emissiveInt * 0.35}
            roughness={0.28}
            metalness={0.75}
          />
        </mesh>
        {/* Top dome */}
        <mesh castShadow position={[0, BODY_H * 0.36, 0]}>
          <sphereGeometry args={[PR * 0.78, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color={primaryColor}
            emissive={primaryColor}
            emissiveIntensity={emissiveInt}
            roughness={0.18}
            metalness={0.85}
          />
        </mesh>
        {/* Emissive point light */}
        <pointLight color={primaryColor} intensity={isMe ? 28 : 20} distance={100} decay={2} />
      </group>

      {/* ── Aiming barrel (rotated around Y to match server angle) ── */}
      <group ref={barrelRef} position={[0, BODY_H * 0.55, 0]}>
        {/* Barrel */}
        <mesh position={[PR + barrelLen / 2, 0, 0]}>
          <boxGeometry args={[barrelLen, 5, 5]} />
          <meshStandardMaterial
            color="#ddeeff"
            emissive={primaryColor}
            emissiveIntensity={0.7}
            roughness={0.1}
            metalness={1}
          />
        </mesh>
        {/* Muzzle tip */}
        <mesh position={[PR + barrelLen + 2, 0, 0]}>
          <sphereGeometry args={[4, 8, 8]} />
          <meshStandardMaterial color={primaryColor} emissive={primaryColor} emissiveIntensity={2.5} transparent opacity={0.85} />
        </mesh>
      </group>

      {/* ── Health bar (always faces +Z = toward camera) ── */}
      <group
        position={[0, BODY_H + 14, 0]}
        rotation={[0, Math.PI / 2 + (player.angle ?? 0), 0]}
      >
        {/* Track */}
        <mesh>
          <boxGeometry args={[barW, barH, 1]} />
          <meshBasicMaterial color="#0d1225" />
        </mesh>
        {/* Fill */}
        <mesh position={[(hpRatio - 1) * barW / 2, 0, 0.6]}>
          <boxGeometry args={[barW * hpRatio, barH, 1.5]} />
          <meshStandardMaterial color={hpColor} emissive={hpColor} emissiveIntensity={1.5} />
        </mesh>
      </group>

    </group>
  );
}
