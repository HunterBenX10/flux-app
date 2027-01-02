"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Billboard, Html, OrbitControls, Text } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { CategoryTotal, MonthSummary } from "@/lib/queries";
import { fmt, fmtShort, monthLabel } from "@/lib/format";

const FONT = "/fonts/Inter.ttf";
const IN = "#2fae8f";
const OUT = "#c9851a";
const PANEL = "#11201f";
// Below this width-to-height ratio the months sit closer together.
const COMPACT = 1.4;

// One hue, dim to bright: the more spent in a category, the brighter the slice.
const ramp = (t: number) => `#${new THREE.Color("#5f4a24").lerp(new THREE.Color("#e39b2c"), t).getHexString()}`;

export type SceneMode = "months" | "categories";

interface Props {
  mode: SceneMode;
  summary: MonthSummary[];
  breakdown: CategoryTotal[];
  selectedMonth: string;
  onSelectMonth: (m: string) => void;
  selectedCategory: string | null;
  onSelectCategory: (c: string | null) => void;
}

export default function SpendingScene(props: Props) {
  const isMonths = props.mode === "months";
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: isMonths ? [0, 6.5, 15] : [0, 10.5, 8.5], fov: 42 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onPointerMissed={() => !isMonths && props.onSelectCategory(null)}
      key={props.mode}
    >
      <color attach="background" args={[PANEL]} />
      <fog attach="fog" args={[PANEL, 26, 60]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 12, 8]} intensity={1.4} />
      <pointLight position={[-8, 6, -6]} intensity={30} color="#9fe8d2" />
      <gridHelper args={[40, 40, "#26403d", "#1a2d2b"]} position={[0, -0.01, 0]} />
      {isMonths ? (
        <MonthBars {...props} />
      ) : (
        <CategoryRing {...props} />
      )}
      <FitCamera mode={props.mode} />
      <OrbitControls
        enablePan={false}
        enableZoom={false} // the wheel scrolls the page
        maxPolarAngle={Math.PI / 2.15}
        autoRotate={!isMonths && !matchMedia("(prefers-reduced-motion: reduce)").matches}
        autoRotateSpeed={0.6}
        target={[0, isMonths ? 2.8 : 0, 0]}
      />
    </Canvas>
  );
}

// Pull the camera back on narrow (phone) viewports so the whole chart fits.
function FitCamera({ mode }: { mode: SceneMode }) {
  const { camera, size } = useThree();
  const aspect = size.width / size.height;
  useEffect(() => {
    const base = mode === "months" ? new THREE.Vector3(0, 6.5, 15) : new THREE.Vector3(0, 10.5, 8.5);
    const k = mode === "months" ? Math.min(1.9, Math.max(1, (aspect < COMPACT ? 1.25 : 1.75) / aspect)) : Math.min(1.8, Math.max(1, 1.3 / aspect));
    camera.position.copy(base.multiplyScalar(k));
    camera.updateProjectionMatrix();
  }, [camera, aspect, mode]);
  return null;
}

/* ---------------------------- Monthly bars ---------------------------- */

function MonthBars({ summary, selectedMonth, onSelectMonth }: Props) {
  const compact = useThree((s) => s.size.width / s.size.height < COMPACT);
  const max = Math.max(1, ...summary.flatMap((s) => [s.income, s.expenses]));
  const spacing = compact ? 1.06 : 1.45;
  const tall = compact ? 9 : 6;
  const offset = ((summary.length - 1) * spacing) / 2;
  const selectedIndex = summary.findIndex((s) => s.month === selectedMonth);

  return (
    <group>
      {summary.map((s, i) => {
        const x = i * spacing - offset;
        const selected = s.month === selectedMonth;
        return (
          <group key={s.month} position={[x, 0, 0]}>
            <Bar
              x={compact ? -0.22 : -0.27}
              height={(s.income / max) * tall}
              color={IN}
              dim={!selected}
              label={`${monthLabel(s.month)} income`}
              value={s.income}
              onClick={() => onSelectMonth(s.month)}
            />
            <Bar
              x={compact ? 0.22 : 0.27}
              height={(s.expenses / max) * tall}
              color={OUT}
              dim={!selected}
              label={`${monthLabel(s.month)} spending`}
              value={s.expenses}
              onClick={() => onSelectMonth(s.month)}
            />
            <Text
              font={FONT}
              position={[0, 0.02, 0.9]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={compact ? 0.66 : 0.4}
              color={selected ? "#eaf3ef" : "#a3b9b3"}
              anchorX="center"
            >
              {/* No room for every name when compact: show alternate months. */}
              {compact && !selected && (i - selectedIndex) % 2 ? "" : monthLabel(s.month, "short")}
            </Text>
            {selected && (
              <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[compact ? 1 : 1.25, 1.25]} />
                <meshBasicMaterial color="#d3f2e6" transparent opacity={0.14} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

function Bar({
  x,
  height,
  color,
  dim,
  label,
  value,
  onClick,
}: {
  x: number;
  height: number;
  color: string;
  dim: boolean;
  label: string;
  value: number;
  onClick: () => void;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const target = Math.max(height, 0.02);

  // Grow bars smoothly on first render and whenever data changes.
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    m.scale.y = THREE.MathUtils.damp(m.scale.y, target, 6, dt);
    m.position.y = m.scale.y / 2;
  });

  return (
    <mesh
      ref={ref}
      position={[x, 0, 0]}
      scale={[1, 0.001, 1]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      <boxGeometry args={[0.4, 1, 0.46]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={hover ? 0.7 : dim ? 0.05 : 0.3}
        transparent
        opacity={dim && !hover ? 0.55 : 1}
        roughness={0.35}
        metalness={0.2}
      />
      {hover && (
        <Html center position={[0, 0.5, 0]} style={{ pointerEvents: "none" }} zIndexRange={[20, 0]}>
          <div className="whitespace-nowrap rounded-lg bg-raised px-3 py-1.5 text-xs text-ink shadow-xl">
            <div className="text-soft">{label}</div>
            <div className="font-semibold">{fmt(value)}</div>
          </div>
        </Html>
      )}
    </mesh>
  );
}

/* --------------------------- Category ring ---------------------------- */

function CategoryRing({ breakdown, selectedCategory, onSelectCategory }: Props) {
  const total = breakdown.reduce((s, c) => s + c.total, 0);
  const max = Math.max(1, ...breakdown.map((c) => c.total));

  const segments = useMemo(() => {
    let start = 0;
    return breakdown.map((c) => {
      const sweep = total ? (c.total / total) * Math.PI * 2 : 0;
      const seg = { ...c, start, sweep };
      start += sweep;
      return seg;
    });
  }, [breakdown, total]);

  return (
    <group>
      {segments.map((s) => (
        <Segment
          key={s.category}
          category={s.category}
          total={s.total}
          share={total ? s.total / total : 0}
          start={s.start}
          sweep={s.sweep}
          color={ramp(Math.sqrt(s.total / max))}
          height={0.35 + Math.sqrt(s.total / max) * 1.9}
          selected={selectedCategory === s.category}
          dimmed={!!selectedCategory && selectedCategory !== s.category}
          onSelect={() => onSelectCategory(selectedCategory === s.category ? null : s.category)}
        />
      ))}
      <Text font={FONT} position={[0, 0.05, -0.15]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.62} color="#ffffff" anchorX="center">
        {fmtShort(total)}
      </Text>
      <Text font={FONT} position={[0, 0.05, 0.55]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.28} color="#a3b9b3" anchorX="center">
        spent this month
      </Text>
    </group>
  );
}

function Segment({
  category,
  total,
  share,
  start,
  sweep,
  height,
  color,
  selected,
  dimmed,
  onSelect,
}: {
  category: string;
  total: number;
  share: number;
  start: number;
  sweep: number;
  height: number;
  color: string;
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const inner = 2.1;
  const outer = 4.2;
  const gap = 0.03;

  const geometry = useMemo(() => {
    const a0 = start + gap;
    const a1 = start + Math.max(sweep - gap, 0.005);
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer, a0, a1, false);
    shape.absarc(0, 0, inner, a1, a0, true);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 48 });
    g.rotateX(-Math.PI / 2); // lay flat, extrude upward
    return g;
  }, [start, sweep]);

  const mid = start + sweep / 2;
  const dir = new THREE.Vector3(Math.cos(mid), 0, -Math.sin(mid));
  const lifted = selected || hover;

  useFrame((_, dt) => {
    const g = group.current;
    const b = body.current;
    if (!g || !b) return;
    const push = lifted ? 0.45 : 0;
    g.position.x = THREE.MathUtils.damp(g.position.x, dir.x * push, 8, dt);
    g.position.z = THREE.MathUtils.damp(g.position.z, dir.z * push, 8, dt);
    b.scale.y = THREE.MathUtils.damp(b.scale.y, height, 5, dt);
  });

  const labelR = outer + 0.9;
  return (
    <group ref={group}>
      <group ref={body} scale={[1, 0.001, 1]}>
      <mesh
        geometry={geometry}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "";
        }}
      >
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={lifted ? 0.55 : 0.2}
          transparent
          opacity={dimmed && !hover ? 0.35 : 1}
          roughness={0.4}
          metalness={0.15}
        />
      </mesh>
      </group>
      {(lifted || share > 0.07) && (
        <Billboard position={[Math.cos(mid) * labelR, height * 0.6 + 0.3, -Math.sin(mid) * labelR]}>
          <Text
            font={FONT}
            fontSize={lifted ? 0.36 : 0.3}
            color="#ffffff"
            outlineWidth={0.025}
            outlineColor="#000000"
            anchorX="center"
            anchorY="bottom"
          >
            {category}
          </Text>
          {lifted && (
            <Text font={FONT} fontSize={0.28} color="#cbd5e1" outlineWidth={0.02} outlineColor="#000000" anchorX="center" anchorY="top" position={[0, -0.05, 0]}>
              {`${fmt(total)} · ${(share * 100).toFixed(1)}%`}
            </Text>
          )}
        </Billboard>
      )}
    </group>
  );
}
