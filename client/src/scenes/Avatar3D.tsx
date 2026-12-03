import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { HAIR_COLORS, SKIN_TONES } from '@shared/constants/index.ts';
import type { AvatarConfig } from '@shared/types/index.ts';
import type { AvatarReaction } from '../stores/gameStore';

const damp = THREE.MathUtils.damp;

interface Pose {
  y: number;
  spin: number;
  scale: number;
  headX: number;
  headZ: number;
  armLZ: number;
  armRZ: number;
  armRX: number;
  armLX: number;
}

function poseFor(reaction: AvatarReaction, t: number): Pose {
  const base: Pose = { y: Math.sin(t * 1.6) * 0.03, spin: 0, scale: 1, headX: 0, headZ: Math.sin(t * 0.8) * 0.05, armLZ: 0.18, armRZ: -0.18, armRX: 0, armLX: 0 };
  switch (reaction) {
    case 'thinking':
      return { ...base, headZ: 0.2, headX: -0.15, armRX: -2.1, armRZ: 0.35 };
    case 'celebrating':
      return { ...base, y: Math.abs(Math.sin(t * 6)) * 0.28, armLZ: 2.6, armRZ: -2.6, headX: -0.1 };
    case 'victory':
      return { ...base, y: 0.12 + Math.abs(Math.sin(t * 3)) * 0.12, spin: 1, armLZ: 2.8, armRZ: -2.8, scale: 1.06 };
    case 'laughing':
      return { ...base, y: Math.abs(Math.sin(t * 10)) * 0.05, headZ: Math.sin(t * 18) * 0.12, headX: -0.2, armLZ: 0.5, armRZ: -0.5 };
    case 'surprised':
      return { ...base, scale: 1.08, armLZ: 1.2, armRZ: -1.2, headX: -0.12 };
    case 'confused':
      return { ...base, headZ: Math.sin(t * 2) * 0.28, armRZ: -2.5, armRX: -0.4 };
    case 'facepalm':
      return { ...base, headX: 0.3, armRX: -2.3, armRZ: 0.55 };
    default:
      return base;
  }
}

function Hair({ style, color, capColor }: { style: number; color: string; capColor: string }) {
  const mat = <meshStandardMaterial color={color} roughness={0.8} />;
  const cap = (r = 0.385, rx = -0.35) => (
    <mesh position={[0, 0.02, -0.02]} rotation={[rx, 0, 0]}>
      <sphereGeometry args={[r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      {mat}
    </mesh>
  );
  switch (style) {
    case 0: // spiky
      return (
        <group>
          {cap(0.37)}
          {[-0.22, -0.11, 0, 0.11, 0.22].map((x, i) => (
            <mesh key={x} position={[x, 0.34 + (i % 2) * 0.04, -0.04]} rotation={[-0.3, 0, -x * 1.6]}>
              <coneGeometry args={[0.09, 0.3, 6]} />
              {mat}
            </mesh>
          ))}
        </group>
      );
    case 1: // bob
      return (
        <group>
          {cap(0.4, -0.2)}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.3, -0.08, -0.04]} scale={[0.5, 1, 0.9]}>
              <sphereGeometry args={[0.24, 14, 10]} />
              {mat}
            </mesh>
          ))}
        </group>
      );
    case 2: // bun
      return (
        <group>
          {cap(0.38)}
          <mesh position={[0, 0.38, -0.16]}>
            <sphereGeometry args={[0.16, 14, 10]} />
            {mat}
          </mesh>
        </group>
      );
    case 3: // mohawk
      return (
        <group>
          {[-0.2, -0.07, 0.06, 0.19].map((z, i) => (
            <mesh key={z} position={[0, 0.36 + (i === 1 || i === 2 ? 0.05 : 0), z]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.08, 0.26, 0.12]} />
              {mat}
            </mesh>
          ))}
        </group>
      );
    case 4: // curly
      return (
        <group>
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.26, 0.26 + (i % 2) * 0.06, Math.sin(a) * 0.22 - 0.04]}>
                <sphereGeometry args={[0.13, 10, 8]} />
                {mat}
              </mesh>
            );
          })}
        </group>
      );
    case 5: // long
      return (
        <group>
          {cap(0.39, -0.25)}
          <mesh position={[0, -0.3, -0.2]} scale={[1, 1, 0.55]}>
            <capsuleGeometry args={[0.32, 0.45, 4, 12]} />
            {mat}
          </mesh>
        </group>
      );
    case 6: // buzz
      return cap(0.372, -0.45);
    default: // cap
      return (
        <group>
          <mesh position={[0, 0.04, -0.02]} rotation={[-0.3, 0, 0]}>
            <sphereGeometry args={[0.39, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={capColor} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.13, 0.33]} rotation={[0.25, 0, 0]}>
            <cylinderGeometry args={[0.26, 0.26, 0.03, 20, 1, false, -Math.PI / 2, Math.PI]} />
            <meshStandardMaterial color={capColor} roughness={0.6} />
          </mesh>
        </group>
      );
  }
}

function Accessory({ kind }: { kind: number }) {
  switch (kind) {
    case 1: // glasses
      return (
        <group position={[0, 0.04, 0.34]}>
          {[-0.13, 0.13].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <torusGeometry args={[0.085, 0.016, 8, 20]} />
              <meshStandardMaterial color="#1b1033" />
            </mesh>
          ))}
          <mesh>
            <boxGeometry args={[0.08, 0.018, 0.018]} />
            <meshStandardMaterial color="#1b1033" />
          </mesh>
        </group>
      );
    case 2: // headphones
      return (
        <group>
          <mesh position={[0, 0.02, 0]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.4, 0.035, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#1f1235" />
          </mesh>
          {[-0.4, 0.4].map((x) => (
            <mesh key={x} position={[x, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.11, 0.11, 0.1, 16]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.6} />
            </mesh>
          ))}
        </group>
      );
    case 3: // crown
      return (
        <group position={[0, 0.42, 0]}>
          <mesh>
            <cylinderGeometry args={[0.2, 0.2, 0.12, 16, 1, true]} />
            <meshStandardMaterial color="#FBBF24" metalness={0.8} roughness={0.25} side={THREE.DoubleSide} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.19, 0.11, Math.sin(a) * 0.19]}>
                <coneGeometry args={[0.04, 0.1, 6]} />
                <meshStandardMaterial color="#FBBF24" metalness={0.8} roughness={0.25} />
              </mesh>
            );
          })}
        </group>
      );
    case 4: // cat ears
      return (
        <group>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.21, 0.36, -0.02]} rotation={[0, 0, -s * 0.35]}>
              <coneGeometry args={[0.1, 0.22, 4]} />
              <meshStandardMaterial color="#1f1235" />
            </mesh>
          ))}
        </group>
      );
    case 5: // halo
      return (
        <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.24, 0.03, 8, 32]} />
          <meshStandardMaterial color="#FDE68A" emissive="#FDE68A" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      );
    case 6: // star visor
      return (
        <mesh position={[0, 0.05, 0.31]}>
          <boxGeometry args={[0.5, 0.11, 0.08]} />
          <meshStandardMaterial color="#F472B6" emissive="#F472B6" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
      );
    default:
      return null;
  }
}

function Outfit({ kind, color }: { kind: number; color: string }) {
  const dark = useMemo(() => new THREE.Color(color).multiplyScalar(0.55).getStyle(), [color]);
  const light = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4).getStyle(), [color]);
  switch (kind) {
    case 0: // hoodie
      return (
        <mesh position={[0, 1.13, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.24, 0.08, 8, 20]} />
          <meshStandardMaterial color={dark} roughness={0.9} />
        </mesh>
      );
    case 1: // jacket
      return (
        <group>
          <mesh position={[0, 0.78, 0.3]}>
            <boxGeometry args={[0.18, 0.42, 0.06]} />
            <meshStandardMaterial color="#f4f1ff" />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.12, 1.02, 0.24]} rotation={[0.3, 0, s * 0.5]}>
              <boxGeometry args={[0.08, 0.2, 0.05]} />
              <meshStandardMaterial color={dark} />
            </mesh>
          ))}
        </group>
      );
    case 2: // robe
      return (
        <mesh position={[0, 0.38, 0]}>
          <coneGeometry args={[0.55, 0.85, 20, 1, true]} />
          <meshStandardMaterial color={dark} roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      );
    case 4: // armor
      return (
        <group>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.38, 1.0, 0]}>
              <sphereGeometry args={[0.16, 14, 10]} />
              <meshStandardMaterial color="#c7c9d9" metalness={0.85} roughness={0.25} />
            </mesh>
          ))}
          <mesh position={[0, 0.8, 0.28]}>
            <boxGeometry args={[0.36, 0.34, 0.08]} />
            <meshStandardMaterial color="#e5e7f0" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      );
    case 5: // sweater stripes
      return (
        <group>
          {[0.58, 0.82].map((y, i) => (
            <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.345, 0.03, 6, 28]} />
              <meshStandardMaterial color={i ? light : dark} />
            </mesh>
          ))}
        </group>
      );
    default: // tee
      return null;
  }
}

function Face({ expression }: { expression: number }) {
  const ink = '#1b1033';
  const eyeScale: [number, number, number] = expression === 3 ? [1, 0.3, 1] : expression === 2 ? [1.35, 1.35, 1] : [1, 1, 1];
  return (
    <group position={[0, 0.02, 0.33]}>
      {[-0.12, 0.12].map((x) => (
        <group key={x} position={[x, 0.04, 0]} scale={eyeScale}>
          {expression === 2 && (
            <mesh position={[0, 0, -0.01]}>
              <sphereGeometry args={[0.065, 12, 10]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          )}
          <mesh>
            <sphereGeometry args={[0.045, 12, 10]} />
            <meshStandardMaterial color={ink} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <mesh position={[expression === 1 ? 0.04 : 0, -0.12, 0]} rotation={[0, 0, Math.PI + (expression === 1 ? 0.3 : 0)]}>
        <torusGeometry args={[0.075, 0.018, 6, 16, Math.PI]} />
        <meshStandardMaterial color={ink} />
      </mesh>
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} position={[x, -0.06, -0.03]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#f472b6" transparent opacity={0.35} />
        </mesh>
      ))}
    </group>
  );
}

/** Stylised procedural character: a handful of primitives, no downloads, cheap on phones. */
export function Avatar3D({
  avatar,
  reaction,
  emote,
  position = [0, 0, 0],
  facing = 0,
  reduced,
}: {
  avatar: AvatarConfig;
  reaction: AvatarReaction;
  emote?: { reaction: AvatarReaction; until: number } | null;
  position?: [number, number, number];
  facing?: number;
  reduced?: boolean;
}) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const mouthOpen = useRef<THREE.Mesh>(null);
  const offset = useMemo(() => Math.random() * 10, []);
  const skin = SKIN_TONES[avatar.skin] ?? SKIN_TONES[1];
  const hairColor = HAIR_COLORS[avatar.hairColor] ?? HAIR_COLORS[0];

  useFrame((state, delta) => {
    if (!root.current || !head.current || !armL.current || !armR.current) return;
    const active = emote && emote.until > Date.now() ? emote.reaction : reaction;
    const t = reduced ? 0 : state.clock.elapsedTime + offset;
    const p = poseFor(reduced ? 'idle' : active, t);
    const k = reduced ? 30 : 7;
    const r = root.current;
    r.position.y = damp(r.position.y, position[1] + p.y, k, delta);
    const s = damp(r.scale.x, p.scale, k, delta);
    r.scale.setScalar(s);
    if (p.spin) r.rotation.y += delta * 2.6;
    else r.rotation.y = damp(r.rotation.y % (Math.PI * 2), facing, 4, delta);
    head.current.rotation.x = damp(head.current.rotation.x, p.headX, k, delta);
    head.current.rotation.z = damp(head.current.rotation.z, p.headZ, k, delta);
    armL.current.rotation.z = damp(armL.current.rotation.z, p.armLZ, k, delta);
    armR.current.rotation.z = damp(armR.current.rotation.z, p.armRZ, k, delta);
    armL.current.rotation.x = damp(armL.current.rotation.x, p.armLX, k, delta);
    armR.current.rotation.x = damp(armR.current.rotation.x, p.armRX, k, delta);
    if (mouthOpen.current) {
      const open = active === 'laughing' || active === 'surprised' || active === 'celebrating' || active === 'victory';
      mouthOpen.current.scale.y = damp(mouthOpen.current.scale.y, open ? 1 : 0.01, 12, delta);
    }
  });

  const arm = (side: 1 | -1, ref: RefObject<THREE.Group | null>) => (
    <group ref={ref} position={[side * 0.42, 1.04, 0]}>
      <mesh position={[0, -0.27, 0]}>
        <capsuleGeometry args={[0.085, 0.36, 4, 10]} />
        <meshStandardMaterial color={avatar.color} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.55, 0]}>
        <sphereGeometry args={[0.1, 12, 10]} />
        <meshStandardMaterial color={skin} roughness={0.6} />
      </mesh>
    </group>
  );

  return (
    <group ref={root} position={position}>
      {/* body */}
      <mesh position={[0, 0.66, 0]}>
        <capsuleGeometry args={[0.34, 0.5, 6, 16]} />
        <meshStandardMaterial color={avatar.color} roughness={0.65} />
      </mesh>
      <Outfit kind={avatar.outfit} color={avatar.color} />
      {arm(-1, armL)}
      {arm(1, armR)}
      {/* neck + head */}
      <mesh position={[0, 1.13, 0]}>
        <cylinderGeometry args={[0.1, 0.12, 0.14, 10]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      <group ref={head} position={[0, 1.44, 0]}>
        <mesh>
          <sphereGeometry args={[0.36, 24, 18]} />
          <meshStandardMaterial color={skin} roughness={0.55} />
        </mesh>
        <Face expression={avatar.expression} />
        <mesh ref={mouthOpen} position={[0, -0.12, 0.33]} scale={[1, 0.01, 1]}>
          <sphereGeometry args={[0.07, 12, 10]} />
          <meshStandardMaterial color="#3b0a2a" />
        </mesh>
        <Hair style={avatar.hair} color={hairColor} capColor={avatar.color} />
        <Accessory kind={avatar.accessory} />
      </group>
    </group>
  );
}

/** Placeholder silhouette while waiting for the second player. */
export function MysteryAvatar({ position = [0, 0, 0] as [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.y = position[1] + Math.sin(t * 1.4) * 0.06;
    ref.current.rotation.y = Math.sin(t * 0.6) * 0.4;
  });
  return (
    <group ref={ref} position={position}>
      <mesh position={[0, 0.66, 0]}>
        <capsuleGeometry args={[0.34, 0.5, 6, 16]} />
        <meshStandardMaterial color="#1e1736" emissive="#6d28d9" emissiveIntensity={0.35} transparent opacity={0.75} />
      </mesh>
      <mesh position={[0, 1.44, 0]}>
        <sphereGeometry args={[0.36, 20, 16]} />
        <meshStandardMaterial color="#1e1736" emissive="#38bdf8" emissiveIntensity={0.3} transparent opacity={0.75} />
      </mesh>
      <mesh position={[0, 1.44, 0]}>
        <sphereGeometry args={[0.4, 16, 12]} />
        <meshBasicMaterial color="#a78bfa" wireframe transparent opacity={0.25} />
      </mesh>
    </group>
  );
}
