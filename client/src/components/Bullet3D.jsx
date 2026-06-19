/**
 * Bullet3D.jsx — neon glowing projectile with comet trail and point light.
 * Props: bullet — { id, x, y, vx, vy }
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export default function Bullet3D({ bullet }) {
  const coreRef  = useRef();

  const vx = bullet.vx ?? 0;
  const vy = bullet.vy ?? 0;
  const trailLen = Math.hypot(vx, vy) * 2.8;
  const angle    = Math.atan2(vy, vx);

  useFrame(() => {
    if (coreRef.current) coreRef.current.rotation.y += 0.22;
  });

  return (
    <group position={[bullet.x, 14, bullet.y]}>
      {/* Outer soft glow */}
      <mesh>
        <sphereGeometry args={[15, 8, 8]} />
        <meshStandardMaterial
          color="#f5a623"
          emissive="#f5a623"
          emissiveIntensity={0.4}
          transparent
          opacity={0.14}
          depthWrite={false}
        />
      </mesh>

      {/* Spinning octahedron core */}
      <mesh ref={coreRef} castShadow>
        <octahedronGeometry args={[5.5, 0]} />
        <meshStandardMaterial
          color="#fff8e0"
          emissive="#f5a623"
          emissiveIntensity={4}
          roughness={0}
          metalness={1}
        />
      </mesh>

      {/* Motion trail */}
      {trailLen > 2 && (
        <mesh
          position={[
            -Math.cos(angle) * trailLen / 2,
            0,
            -Math.sin(angle) * trailLen / 2,
          ]}
          rotation={[0, -angle + Math.PI / 2, Math.PI / 2]}
        >
          <cylinderGeometry args={[2.5, 0.2, trailLen, 6]} />
          <meshStandardMaterial
            color="#f5a623"
            emissive="#f5a623"
            emissiveIntensity={2.5}
            transparent
            opacity={0.5}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Point light for local scene illumination */}
      <pointLight color="#f5a623" intensity={18} distance={55} decay={2} />
    </group>
  );
}
