import { Grid, PerformanceMonitor, Sparkles } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { DEFAULT_AVATAR } from '@shared/constants/index.ts';
import type { AvatarConfig } from '@shared/types/index.ts';
import type { RenderTier } from '../hooks/useDevice';
import { reactionFor } from '../hooks/useAvatarReactions';
import { useGame, type AvatarReaction } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';
import { Avatar3D, MysteryAvatar } from './Avatar3D';

export type SceneMode = 'menu' | 'lobby' | 'game' | 'reveal' | 'final';

const damp = THREE.MathUtils.damp;

interface SeatInfo {
  id: string;
  avatar: AvatarConfig;
  reaction: AvatarReaction;
  score: number;
  color: string;
}

// ───────────── camera ─────────────

function CameraRig({ mode, winnerSide, reduced }: { mode: SceneMode; winnerSide: number; reduced: boolean }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 1, 0));
  useFrame((state, delta) => {
    const portrait = size.width / size.height < 0.9;
    const t = state.clock.elapsedTime;
    let pos: [number, number, number];
    let target: [number, number, number];
    switch (mode) {
      case 'menu': {
        const a = reduced ? 0 : Math.sin(t * 0.12) * 0.45;
        const r = portrait ? 11 : 8.6;
        pos = [Math.sin(a) * r, portrait ? 2.6 : 2.4, Math.cos(a) * r];
        target = [0, portrait ? 0.1 : 0.9, 0];
        break;
      }
      case 'lobby':
        pos = portrait ? [0, 2.4, 10.4] : [0, 2.4, 8.4];
        target = portrait ? [0, 0.1, 0] : [0, 0.9, 0];
        break;
      case 'game':
        pos = portrait ? [0, 2.3, 10.2] : [0, 2.2, 8];
        target = portrait ? [0, -0.6, 0] : [0, 0.5, 0];
        break;
      case 'reveal':
        pos = portrait ? [0, 2.0, 9.0] : [0, 1.9, 7.2];
        target = portrait ? [0, -0.4, 0] : [0, 0.6, 0];
        break;
      case 'final':
        pos = portrait ? [winnerSide * 0.6, 2.6, 10] : [winnerSide * 0.8, 2.5, 8];
        target = portrait ? [winnerSide * 0.4, 0.2, 0] : [winnerSide * 0.6, 1.0, 0];
        break;
    }
    const k = reduced ? 50 : 2.2;
    camera.position.set(damp(camera.position.x, pos[0], k, delta), damp(camera.position.y, pos[1], k, delta), damp(camera.position.z, pos[2], k, delta));
    look.current.set(damp(look.current.x, target[0], k, delta), damp(look.current.y, target[1], k, delta), damp(look.current.z, target[2], k, delta));
    camera.lookAt(look.current);
  });
  return null;
}

// ───────────── environment ─────────────

function Floor({ tier }: { tier: RenderTier }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[16, 48]} />
        <meshStandardMaterial color="#0d0a1c" roughness={0.9} metalness={0.1} />
      </mesh>
      <Grid
        position={[0, 0.005, 0]}
        args={[30, 30]}
        cellSize={0.6}
        cellThickness={0.6}
        cellColor="#3b2a6b"
        sectionSize={3}
        sectionThickness={1.1}
        sectionColor="#7c3aed"
        fadeDistance={tier === 'high' ? 24 : 16}
        fadeStrength={1.4}
        infiniteGrid
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[3.6, 3.68, 96]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} transparent opacity={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[5.2, 5.24, 96]} />
        <meshBasicMaterial color="#9333ea" toneMapped={false} transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

function NeonStructures({ reduced }: { reduced: boolean }) {
  const rings = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (rings.current && !reduced) rings.current.rotation.y += delta * 0.15;
  });
  const neon = (color: string, intensity = 2.4) => (
    <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} toneMapped={false} />
  );
  return (
    <group>
      <mesh position={[0, 0, -6.5]}>
        <torusGeometry args={[6.2, 0.06, 8, 96, Math.PI]} />
        {neon('#9333ea')}
      </mesh>
      <mesh position={[0, 0, -7.4]}>
        <torusGeometry args={[7.4, 0.05, 8, 96, Math.PI]} />
        {neon('#f472b6', 1.8)}
      </mesh>
      {[-1, 1].map((s) =>
        [0, 1, 2].map((i) => (
          <mesh key={`${s}-${i}`} position={[s * (6.6 + i * 0.9), 1.6 + i * 0.3, -3 - i * 1.4]}>
            <boxGeometry args={[0.08, 3.2 + i * 0.6, 0.08]} />
            {neon(i % 2 ? '#38bdf8' : '#a78bfa', 2)}
          </mesh>
        )),
      )}
      <group ref={rings} position={[0, 4.6, -3]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[Math.PI / 2 + i * 0.35, i * 0.8, 0]}>
            <torusGeometry args={[1.4 + i * 0.35, 0.015, 6, 64]} />
            <meshBasicMaterial color={['#38bdf8', '#a78bfa', '#f472b6'][i]} toneMapped={false} transparent opacity={0.55} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function CenterOrb({ mode, reduced }: { mode: SceneMode; reduced: boolean }) {
  const shell = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);
  const group = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const hyped = mode === 'reveal';
    const speed = reduced ? 0 : hyped ? 2.4 : 0.4;
    if (shell.current) {
      shell.current.rotation.y += delta * speed;
      shell.current.rotation.x += delta * speed * 0.4;
    }
    if (core.current) {
      const pulse = reduced ? 1 : 1 + Math.sin(t * (hyped ? 8 : 2)) * (hyped ? 0.18 : 0.06);
      core.current.scale.setScalar(pulse);
    }
    if (group.current) {
      const s = mode === 'final' ? 0.001 : hyped ? 1.25 : 1;
      group.current.scale.setScalar(damp(group.current.scale.x, s, 4, delta));
      group.current.position.y = 2.7 + (reduced ? 0 : Math.sin(t * 0.9) * 0.08);
    }
  });
  return (
    <group ref={group} position={[0, 2.7, -0.6]}>
      <mesh ref={shell}>
        <icosahedronGeometry args={[0.62, 1]} />
        <meshBasicMaterial color="#38bdf8" wireframe toneMapped={false} transparent opacity={0.7} />
      </mesh>
      <mesh ref={core}>
        <sphereGeometry args={[0.3, 24, 16]} />
        <meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={2.5} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Podium({ x, color, score, maxScore, reduced }: { x: number; color: string; score: number; maxScore: number; reduced: boolean }) {
  const bar = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state, delta) => {
    const ratio = maxScore > 0 ? Math.min(1, score / maxScore) : 0;
    if (bar.current) {
      const h = 0.05 + ratio * 1.6;
      bar.current.scale.y = damp(bar.current.scale.y, h, 3, delta);
      bar.current.position.y = bar.current.scale.y / 2;
    }
    if (ring.current && !reduced) ring.current.emissiveIntensity = 1.8 + Math.sin(state.clock.elapsedTime * 2 + x) * 0.5;
  });
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.82, 0.95, 0.6, 32]} />
        <meshStandardMaterial color="#17112e" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.61, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.82, 0.035, 8, 48]} />
        <meshStandardMaterial ref={ring} color={color} emissive={color} emissiveIntensity={2} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.96, 0.025, 8, 48]} />
        <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.6} />
      </mesh>
      {/* score pillar */}
      <group position={[x < 0 ? -1.15 : 1.15, 0, 0.2]}>
        <mesh ref={bar} scale={[1, 0.05, 1]}>
          <boxGeometry args={[0.12, 1, 0.12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function Trophy({ x }: { x: number }) {
  const ref = useRef<THREE.Group>(null);
  const points = useMemo(
    () => [
      [0, 0],
      [0.32, 0.02],
      [0.3, 0.1],
      [0.08, 0.16],
      [0.07, 0.42],
      [0.16, 0.5],
      [0.34, 0.68],
      [0.4, 1.0],
      [0.36, 1.02],
      [0.3, 0.72],
      [0, 0.62],
    ].map(([a, b]) => new THREE.Vector2(a, b)),
    [],
  );
  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * 0.9;
    ref.current.position.y = damp(ref.current.position.y, 2.55 + Math.sin(state.clock.elapsedTime * 1.5) * 0.08, 3, delta);
  });
  const gold = <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.18} emissive="#b45309" emissiveIntensity={0.35} />;
  return (
    <group ref={ref} position={[x, 6, 0]} scale={0.85}>
      <mesh>
        <latheGeometry args={[points, 28]} />
        {gold}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.42, 0.78, 0]} rotation={[0, 0, s * 0.2]}>
          <torusGeometry args={[0.13, 0.03, 8, 20]} />
          {gold}
        </mesh>
      ))}
      <pointLight color="#fbbf24" intensity={6} distance={4} decay={2} position={[0, 0.8, 0.6]} />
    </group>
  );
}

function Lights({ reduced }: { reduced: boolean }) {
  const a = useRef<THREE.PointLight>(null);
  const b = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    if (reduced) return;
    const t = state.clock.elapsedTime;
    if (a.current) a.current.intensity = 26 + Math.sin(t * 0.8) * 6;
    if (b.current) b.current.intensity = 26 + Math.cos(t * 0.7) * 6;
  });
  return (
    <>
      <ambientLight intensity={0.55} color="#c4b5fd" />
      <hemisphereLight args={['#6d28d9', '#0b0820', 0.7]} />
      <directionalLight position={[2, 6, 6]} intensity={1.3} color="#ffffff" />
      <pointLight ref={a} position={[-4, 3, 2.5]} color="#9333ea" intensity={26} distance={16} decay={2} />
      <pointLight ref={b} position={[4, 3, 2.5]} color="#38bdf8" intensity={26} distance={16} decay={2} />
      <pointLight position={[0, 2, 5]} color="#f472b6" intensity={8} distance={10} decay={2} />
    </>
  );
}

function Seats({ seats, mode, reduced, emotes }: { seats: (SeatInfo | null)[]; mode: SceneMode; reduced: boolean; emotes: ReturnType<typeof useGame.getState>['emotes'] }) {
  const { size } = useThree();
  const portrait = size.width / size.height < 0.9;
  const spread = portrait ? 1.3 : 1.9;
  const maxScore = Math.max(30, ...seats.map((s) => s?.score ?? 0));
  const final = mode === 'final';
  const winnerX = (() => {
    if (!final || !seats[0] || !seats[1]) return null;
    if (seats[0].reaction === 'victory') return -spread;
    if (seats[1].reaction === 'victory') return spread;
    return null;
  })();
  return (
    <group>
      {seats.map((seat, i) => {
        const x = (i === 0 ? -1 : 1) * spread;
        return (
          <group key={i}>
            <Podium x={x} color={seat?.color ?? '#6d28d9'} score={seat?.score ?? 0} maxScore={maxScore} reduced={reduced} />
            {seat ? (
              <Avatar3D
                avatar={seat.avatar}
                reaction={seat.reaction}
                emote={emotes[seat.id] ?? null}
                position={[x, 0.62, 0]}
                facing={(i === 0 ? 1 : -1) * 0.25}
                reduced={reduced}
              />
            ) : (
              <MysteryAvatar position={[x, 0.62, 0]} />
            )}
          </group>
        );
      })}
      {winnerX !== null && <Trophy x={winnerX} />}
    </group>
  );
}

/** The persistent 3D game-show arena rendered behind every screen. */
export default function Arena({ mode, tier, reduced }: { mode: SceneMode; tier: RenderTier; reduced: boolean }) {
  const room = useGame((s) => s.room);
  const emotes = useGame((s) => s.emotes);
  const profile = useUi((s) => s.profile);
  const [dpr, setDpr] = useState(tier === 'high' ? 1.75 : 1.25);

  const seats = useMemo<(SeatInfo | null)[]>(() => {
    if (room) {
      const meP = room.players.find((p) => p.id === room.youId);
      const opp = room.players.find((p) => p.id !== room.youId);
      const seat = (p: typeof meP): SeatInfo | null =>
        p ? { id: p.id, avatar: p.avatar, reaction: reactionFor(room, p.id), score: p.score, color: p.avatar.color } : null;
      return [seat(meP), seat(opp)];
    }
    const avatar = profile?.avatar ?? DEFAULT_AVATAR;
    return [{ id: 'me', avatar: { ...DEFAULT_AVATAR, ...avatar }, reaction: 'idle', score: 0, color: avatar.color }, null];
  }, [room, profile]);

  const winnerSide = room?.summary?.winnerId ? (room.summary.winnerId === room.youId ? -1 : 1) : 0;

  return (
    <Canvas
      dpr={[1, dpr]}
      gl={{ antialias: tier === 'high', powerPreference: 'high-performance', alpha: false }}
      camera={{ fov: 45, position: [0, 2.6, 11], near: 0.1, far: 80 }}
      aria-hidden
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(tier === 'high' ? 1.75 : 1.25)} />
      <color attach="background" args={['#090714']} />
      <fog attach="fog" args={['#090714', 10, 30]} />
      <Lights reduced={reduced} />
      <CameraRig mode={mode} winnerSide={winnerSide} reduced={reduced} />
      <Floor tier={tier} />
      <NeonStructures reduced={reduced} />
      <CenterOrb mode={mode} reduced={reduced} />
      <Seats seats={seats} mode={mode} reduced={reduced} emotes={emotes} />
      {!reduced && (
        <Sparkles
          count={tier === 'high' ? 90 : 36}
          scale={[14, 6, 10]}
          position={[0, 3, -1]}
          size={tier === 'high' ? 3 : 2.4}
          speed={0.35}
          opacity={0.7}
          color="#c4b5fd"
        />
      )}
    </Canvas>
  );
}
