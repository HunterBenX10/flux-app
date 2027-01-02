"use client";

import { Environment, Html, Lightformer, Text } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { fmt, fmtShort, monthLabel } from "@/lib/format";
import type { CategoryTotal } from "@/lib/queries";

const BOLD = "/fonts/JUST%20Sans%20ExBold.otf";
const FONT = "/fonts/Inter.ttf";
const IN = "#2fae8f";
const FOAM = "#d3f2e6";
const INNER = 1.55;
const OUTER = 2.66;
export const LEFT_OVER = "Left over";

// One hue, dim to bright: the more spent in a category, the brighter the slice.
const gold = (t: number) => `#${new THREE.Color("#5a4016").lerp(new THREE.Color("#f0a024"), t).getHexString()}`;

interface Props {
  income: number;
  breakdown: CategoryTotal[];
  /** Coins drop through the middle. Otherwise the middle shows amounts. */
  coins?: boolean;
  selected?: string | null;
  onSelect?: (name: string | null) => void;
  /** Months around the rim, as YYYY-MM. */
  months?: string[];
  month?: string;
  onMonth?: (month: string) => void;
}

interface Motion {
  spin: number;
  velocity: number;
  dragging: boolean;
  still: boolean;
}

export default function MoneyDial(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const motion = useRef<Motion>({ spin: 0, velocity: 0, dragging: false, still: false });

  useEffect(() => {
    const m = motion.current;
    m.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = box.current!;
    // Nothing is drawn while the dial is off screen.
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    observer.observe(el);
    let last = 0;
    const down = (e: PointerEvent) => {
      m.dragging = true;
      last = e.clientX;
    };
    const move = (e: PointerEvent) => {
      if (!m.dragging) return;
      const step = (e.clientX - last) * 0.007;
      last = e.clientX;
      m.spin += step;
      m.velocity = step * 60;
    };
    const up = () => {
      m.dragging = false;
      if (m.still) m.velocity = 0;
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerdown", down);
      document.body.style.cursor = "";
    };
  }, []);

  return (
    <div ref={box} className={`scene h-full w-full cursor-grab transition-opacity duration-700 active:cursor-grabbing ${ready ? "" : "opacity-0"}`}>
      <NoWebGL>
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [0, 0, 15], fov: 32 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          frameloop={visible ? "always" : "never"}
          onCreated={() => setReady(true)}
          onPointerMissed={(e) => e.type === "click" && props.onSelect?.(null)}
        >
          <ambientLight intensity={0.35} />
          <directionalLight position={[-5, 7, 8]} intensity={1.6} />
          <Environment resolution={128} frames={1}>
            <Lightformer position={[0, 6, 4]} scale={[10, 1.2, 1]} intensity={1.3} color="#eafff7" />
            <Lightformer position={[-7, 0, 3]} rotation-y={Math.PI / 2} scale={[8, 1.4, 1]} intensity={1.6} color="#7be3c6" />
            <Lightformer position={[7, -2, 3]} rotation-y={-Math.PI / 2} scale={[6, 1.2, 1]} intensity={1.6} color="#ffc56b" />
          </Environment>
          <Dial {...props} motion={motion} />
        </Canvas>
      </NoWebGL>
    </div>
  );
}

/** The same numbers are on the page in 2D, so without WebGL the dial just isn't there. */
class NoWebGL extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Dial({ income, breakdown, coins, selected, onSelect, months, month, onMonth, motion }: Props & { motion: RefObject<Motion> }) {
  const tilt = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const [hover, setHover] = useState<string | null>(null);
  const { width, height } = useThree((s) => s.viewport);
  const fit = Math.min(coins ? 0.94 : 1.15, width / 8.2, height / 7.4);

  const slices = useMemo(() => {
    const spent = breakdown.reduce((s, c) => s + c.total, 0);
    const whole = Math.max(income, spent) || 1;
    const max = Math.max(1, ...breakdown.map((c) => c.total));
    const parts = breakdown.map((c) => ({ name: c.category, value: c.total, color: gold(Math.sqrt(c.total / max)), depth: 0.22 + Math.sqrt(c.total / max) * 0.42 }));
    if (income > spent) parts.unshift({ name: LEFT_OVER, value: income - spent, color: IN, depth: 0.45 });
    let start = Math.PI / 2;
    return parts.map((p) => {
      const sweep = (p.value / whole) * Math.PI * 2;
      const slice = { ...p, start, sweep, share: p.value / whole };
      start += sweep;
      return slice;
    });
  }, [income, breakdown]);

  const spent = breakdown.reduce((s, c) => s + c.total, 0);
  const active = slices.find((s) => s.name === (hover ?? selected));

  useFrame(({ pointer, clock }, dt) => {
    const m = motion.current;
    if (!tilt.current || !ring.current) return;
    if (!m.dragging) {
      m.spin += m.velocity * dt;
      const idle = m.still || hover || selected ? 0 : 0.07;
      m.velocity = THREE.MathUtils.damp(m.velocity, idle, 2, dt);
    }
    ring.current.rotation.z = m.spin;
    const lean = m.still ? 0 : 1;
    const sway = Math.sin(clock.elapsedTime * 0.5) * 0.03 * lean;
    tilt.current.rotation.x = THREE.MathUtils.damp(tilt.current.rotation.x, -0.66 - pointer.y * 0.16 * lean + sway, 4, dt);
    tilt.current.rotation.y = THREE.MathUtils.damp(tilt.current.rotation.y, 0.16 + pointer.x * 0.2 * lean, 4, dt);
  });

  return (
    <group scale={fit} position={[0, coins ? -0.5 * fit : 0, 0]}>
      <group ref={tilt} rotation={[-0.66, 0.16, 0]}>
        <Bezel months={months} month={month} onMonth={onMonth} />
        <group ref={ring}>
          {slices.map((s) => (
            <Slice
              key={s.name}
              {...s}
              active={active?.name === s.name}
              dimmed={!!active && active.name !== s.name}
              showLabel={hover === s.name || (!!coins && selected === s.name)}
              onHover={setHover}
              onSelect={() => onSelect?.(selected === s.name ? null : s.name)}
            />
          ))}
        </group>
        {coins ? (
          <Coins motion={motion} />
        ) : (
          <group position={[0, 0, 0.35]}>
            <Text font={BOLD} fontSize={0.66} color="#ffffff" anchorX="center" anchorY="middle" position={[0, 0.1, 0]}>
              {fmtShort(active?.value ?? spent)}
            </Text>
            <Text font={FONT} fontSize={0.25} color="#a3b9b3" anchorX="center" anchorY="middle" position={[0, -0.46, 0]}>
              {active?.name ?? "spent"}
            </Text>
          </group>
        )}
      </group>
    </group>
  );
}

const pointerOn = () => void (document.body.style.cursor = "pointer");
const pointerOff = () => void (document.body.style.cursor = "");

/* ------------------------------ The case ------------------------------ */

function Bezel({ months, month, onMonth }: Pick<Props, "months" | "month" | "onMonth">) {
  const ticks = useRef<THREE.InstancedMesh>(null);
  const body = useMemo(() => {
    // A machined ring, drawn as its cross-section and turned on a lathe.
    const profile = [
      [2.84, -0.3], [2.84, 0.02], [2.9, 0.1], [3.66, 0.1], [3.8, 0], [3.84, -0.14], [3.78, -0.36], [3.5, -0.48], [2.9, -0.4], [2.84, -0.3],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(profile, 128).rotateX(Math.PI / 2);
  }, []);
  useEffect(() => () => body.dispose(), [body]);

  const count = 72;
  useEffect(() => {
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const long = i % 6 === 0 && !months;
      o.position.set(Math.cos(a) * (long ? 3.5 : 3.58), Math.sin(a) * (long ? 3.5 : 3.58), 0.105);
      o.rotation.z = a;
      o.scale.set(long ? 0.24 : 0.09, long ? 0.035 : 0.018, 0.012);
      o.updateMatrix();
      ticks.current?.setMatrixAt(i, o.matrix);
    }
    if (ticks.current) ticks.current.instanceMatrix.needsUpdate = true;
  }, [months]);

  return (
    <group>
      <mesh geometry={body}>
        <meshPhysicalMaterial color="#38595a" metalness={0.8} roughness={0.36} clearcoat={0.6} clearcoatRoughness={0.25} side={THREE.DoubleSide} />
      </mesh>
      <instancedMesh ref={ticks} args={[undefined, undefined, count]}>
        <boxGeometry />
        <meshBasicMaterial color="#8fb3aa" />
      </instancedMesh>
      <mesh position={[0, 0, -0.32]}>
        <circleGeometry args={[2.9, 96]} />
        <meshPhysicalMaterial color="#0b1817" metalness={0.5} roughness={0.35} clearcoat={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <torusGeometry args={[INNER - 0.14, 0.022, 12, 128]} />
        <meshBasicMaterial color="#7be3c6" toneMapped={false} />
      </mesh>
      <Glow size={5} color={IN} opacity={0.5} z={-0.2} />
      <Glow size={8.6} color="#1f7a66" opacity={0.3} z={-1.2} />
      {months?.map((m) => <MonthMark key={m} month={m} on={m === month} onPick={() => onMonth?.(m)} />)}
    </group>
  );
}

/** January sits at one o'clock and December at twelve, so a month never changes place. */
function MonthMark({ month, on, onPick }: { month: string; on: boolean; onPick: () => void }) {
  const [hover, setHover] = useState(false);
  const a = Math.PI / 2 - (Number(month.slice(5, 7)) / 12) * Math.PI * 2;
  return (
    <group position={[Math.cos(a) * 3.27, Math.sin(a) * 3.27, 0.12]}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta < 6) onPick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          pointerOn();
        }}
        onPointerOut={() => {
          setHover(false);
          pointerOff();
        }}
      >
        <circleGeometry args={[0.44, 32]} />
        <meshBasicMaterial color={FOAM} transparent opacity={on ? 0.95 : hover ? 0.18 : 0} depthWrite={false} />
      </mesh>
      <Text font={FONT} fontSize={0.27} color={on ? "#0a1413" : hover ? "#ffffff" : "#b9cfc8"} anchorX="center" anchorY="middle" position={[0, 0, 0.02]} raycast={() => null}>
        {monthLabel(month, "short").slice(0, 3)}
      </Text>
    </group>
  );
}

function Glow({ size, color, opacity, z }: { size: number; color: string; opacity: number; z: number }) {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[0, 0, z]} raycast={() => null}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={map} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/* ------------------------------ The ring ------------------------------ */

interface SliceProps {
  name: string;
  value: number;
  share: number;
  start: number;
  sweep: number;
  color: string;
  depth: number;
  active: boolean;
  dimmed: boolean;
  showLabel: boolean;
  onHover: (name: string | null) => void;
  onSelect: () => void;
}

function Slice({ name, value, share, start, sweep, color, depth, active, dimmed, showLabel, onHover, onSelect }: SliceProps) {
  const group = useRef<THREE.Group>(null);
  const material = useRef<THREE.MeshPhysicalMaterial>(null);

  const geometry = useMemo(() => {
    const bevel = Math.min(0.05, sweep * INNER * 0.2);
    const gap = Math.min(0.018, sweep * 0.12);
    const from = start + gap;
    const to = start + Math.max(sweep - gap, gap * 2);
    // Keep the gap between slices even after the bevel widens them.
    const inset = (r: number) => bevel / r;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, OUTER - bevel, from + inset(OUTER), to - inset(OUTER), false);
    shape.absarc(0, 0, INNER + bevel, to - inset(INNER), from + inset(INNER), true);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: 0.06,
      bevelSegments: 4,
      curveSegments: Math.max(6, Math.ceil(sweep * 24)),
    });
  }, [start, sweep]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const mid = start + sweep / 2;
  useFrame((_, dt) => {
    const g = group.current;
    const m = material.current;
    if (!g || !m) return;
    const { damp } = THREE.MathUtils;
    const push = active ? 0.16 : 0;
    g.position.x = damp(g.position.x, Math.cos(mid) * push, 9, dt);
    g.position.y = damp(g.position.y, Math.sin(mid) * push, 9, dt);
    g.position.z = damp(g.position.z, active ? 0.3 : 0, 9, dt);
    g.scale.z = damp(g.scale.z, depth, 5, dt);
    m.emissiveIntensity = damp(m.emissiveIntensity, active ? 0.55 : dimmed ? 0.02 : 0.14, 8, dt);
  });

  return (
    <group ref={group} scale={[1, 1, 0.01]}>
      <mesh
        geometry={geometry}
        position={[0, 0, -0.2]}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta < 6) onSelect(); // a longer move was a spin
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(name);
          pointerOn();
        }}
        onPointerOut={() => {
          onHover(null);
          pointerOff();
        }}
      >
        <meshPhysicalMaterial ref={material} color={color} emissive={color} emissiveIntensity={0.14} metalness={0.35} roughness={0.38} clearcoat={0.5} clearcoatRoughness={0.2} />
      </mesh>
      {showLabel && (
        <Html center position={[Math.cos(mid) * 2.15, Math.sin(mid) * 2.15, 1.5]} style={{ pointerEvents: "none" }} zIndexRange={[20, 0]}>
          <div className="whitespace-nowrap rounded-lg bg-raised px-3 py-1.5 text-sm text-ink shadow-xl">
            <span className="font-semibold">{name}</span>
            <div className="text-soft">
              {fmt(value)}, {Math.round(share * 100) || "under 1"}%
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

/* ------------------------------ Money in ------------------------------ */

const COINS = 5;
const SECONDS = 9;

function Coins({ motion }: { motion: RefObject<Motion> }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const pulse = useRef<THREE.Mesh>(null);
  const time = useRef(3.4);
  const path = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.4, 3.6, 5.2),
        new THREE.Vector3(3, 2.6, 4.3),
        new THREE.Vector3(1, 1.1, 3.5),
        new THREE.Vector3(0.1, 0.1, 2.1),
        new THREE.Vector3(0, 0, -0.2),
      ]),
    [],
  );

  useFrame((_, dt) => {
    if (!motion.current.still) time.current += Math.min(dt, 0.1);
    let nearest = 1;
    refs.current.forEach((coin, i) => {
      if (!coin) return;
      const t = (time.current / SECONDS + i / COINS) % 1;
      path.getPointAt(t, coin.position);
      coin.rotation.set(0.5 + t * 5 + i, t * 7 + i * 2, 0);
      // Grow in from the distance, then shrink into the well.
      coin.scale.setScalar(Math.min(1, t * 6) * Math.min(1, (1 - t) * 9));
      nearest = Math.min(nearest, t);
    });
    if (pulse.current) {
      // A ripple leaves the well each time a coin lands.
      const wave = nearest * COINS;
      pulse.current.scale.setScalar(0.35 + wave * 0.6);
      (pulse.current.material as THREE.MeshBasicMaterial).opacity = (1 - wave) * 0.8;
    }
  });

  return (
    <>
      <mesh ref={pulse} position={[0, 0, 0.02]} raycast={() => null}>
        <ringGeometry args={[1.32, 1.4, 96]} />
        <meshBasicMaterial color={FOAM} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {Array.from({ length: COINS }, (_, i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)}>
          <Coin />
        </group>
      ))}
    </>
  );
}

function Coin() {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.47, 0.47, 0.09, 64]} />
        <meshPhysicalMaterial color="#1d6f5d" emissive={IN} emissiveIntensity={0.25} metalness={0.6} roughness={0.2} clearcoat={1} />
      </mesh>
      <mesh raycast={() => null}>
        <torusGeometry args={[0.47, 0.065, 16, 64]} />
        <meshPhysicalMaterial color="#8ff0d4" emissive="#4fd3b0" emissiveIntensity={0.55} metalness={0.5} roughness={0.15} clearcoat={1} />
      </mesh>
      {[1, -1].map((side) => (
        <Text key={side} font={BOLD} fontSize={0.52} color={FOAM} anchorX="center" anchorY="middle" position={[0, 0, side * 0.055]} rotation={[0, side > 0 ? 0 : Math.PI, 0]} raycast={() => null}>
          $
        </Text>
      ))}
    </group>
  );
}
