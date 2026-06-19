import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

const DEFS = {
  health: { color: '#00e676', icon: '♥', label: 'HEALTH' },
  speed:  { color: '#ffeb3b', icon: '»', label: 'SPEED'  },
  shield: { color: '#a78bfa', icon: '◈', label: 'SHIELD' },
};

/**
 * Powerup3D — floating, spinning collectible orb.
 * Props: powerup — { id, type, x, y }
 */
export default function Powerup3D({ powerup }) {
  const groupRef = useRef();
  const ringRef  = useRef();
  const glowRef  = useRef();

  const def = DEFS[powerup.type] ?? DEFS.health;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      // Float up and down
      groupRef.current.position.y = 20 + Math.sin(t * 2.2) * 5;
      // Spin
      groupRef.current.rotation.y = t * 1.5;
    }
    if (ringRef.current) {
      // Expand / pulsate ring
      const pulse = 1 + 0.12 * Math.sin(t * 3);
      ringRef.current.scale.setScalar(pulse);
      ringRef.current.material.opacity = 0.3 + 0.2 * Math.sin(t * 3);
    }
    if (glowRef.current) {
      glowRef.current.material.emissiveIntensity = 1.5 + 0.8 * Math.sin(t * 4);
    }
  });

  return (
    <group ref={groupRef} position={[powerup.x, 20, powerup.y]}>
      {/* Outer pulse ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[18, 2, 8, 32]} />
        <meshStandardMaterial
          color={def.color}
          emissive={def.color}
          emissiveIntensity={1}
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>

      {/* Glow halo */}
      <mesh>
        <sphereGeometry args={[20, 8, 8]} />
        <meshStandardMaterial
          color={def.color}
          emissive={def.color}
          emissiveIntensity={0.3}
          transparent
          opacity={0.12}
          depthWrite={false}
        />
      </mesh>

      {/* Core gem */}
      <mesh ref={glowRef} castShadow>
        <dodecahedronGeometry args={[10, 0]} />
        <meshStandardMaterial
          color={def.color}
          emissive={def.color}
          emissiveIntensity={1.5}
          roughness={0.05}
          metalness={0.9}
        />
      </mesh>

      {/* Vertical beam of light */}
      <mesh position={[0, -15, 0]}>
        <cylinderGeometry args={[3, 0, 30, 6]} />
        <meshStandardMaterial
          color={def.color}
          emissive={def.color}
          emissiveIntensity={1}
          transparent
          opacity={0.2}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
