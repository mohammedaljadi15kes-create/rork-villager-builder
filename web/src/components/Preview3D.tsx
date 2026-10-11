import { Component, ErrorInfo, ReactNode, memo, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { BLOCK_MAP, BLOCKS } from "@/lib/blocks";
import { Blueprint, parseBlockValue } from "@/lib/blueprint";

interface Props {
  blueprint: Blueprint;
  order: Array<[number, number, number, string]>;
  visibleCount: number;
  layer: number;
  showVillager: boolean;
}

const materialCache: Record<string, THREE.Material[]> = {};
function materialsFor(id: string): THREE.Material[] {
  if (materialCache[id]) return materialCache[id];
  const def = BLOCK_MAP[id] ?? BLOCKS[0];
  const side = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: 0.9,
    transparent: !!def.transparent,
    opacity: def.transparent ? 0.45 : 1,
    emissive: def.small ? new THREE.Color(def.color) : new THREE.Color("#000"),
    emissiveIntensity: def.small ? 1.4 : 0,
  });
  const top = def.top ? new THREE.MeshStandardMaterial({ color: def.top, roughness: 0.9 }) : side;
  materialCache[id] = [side, side, top, top, side, side];
  return materialCache[id];
}

/** Blueprint-space yaw so a local +x axis (east) points along `facing` in world space. */
const YAW: Record<string, number> = { east: 0, north: -Math.PI / 2, south: Math.PI / 2, west: Math.PI };

function Block({ pos, id, isNew }: { pos: [number, number, number]; id: string; isNew: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const born = useRef<number>(isNew ? 0 : 1);
  useFrame((_, dt) => {
    if (!ref.current || born.current >= 1) return;
    born.current = Math.min(1, born.current + dt * 5);
    const t = born.current;
    const s = 1 - Math.pow(1 - t, 3) * 1.0 + Math.sin(t * Math.PI) * 0.12;
    ref.current.scale.setScalar(s);
  });
  const st = parseBlockValue(id);
  const def = BLOCK_MAP[st.id];
  const mats = materialsFor(st.id);
  const scale = isNew ? 0.001 : 1;

  if (def?.kind === "stairs") {
    const yaw = YAW[st.props.facing ?? "east"] ?? 0;
    return (
      <group ref={ref} position={pos} rotation={[0, yaw, 0]} scale={scale}>
        <mesh position={[0, -0.25, 0]} material={mats} castShadow receiveShadow>
          <boxGeometry args={[1, 0.5, 1]} />
        </mesh>
        <mesh position={[0.25, 0.25, 0]} material={mats} castShadow receiveShadow>
          <boxGeometry args={[0.5, 0.5, 1]} />
        </mesh>
      </group>
    );
  }
  if (def?.kind === "slab") {
    const top = st.props.type === "top";
    return (
      <mesh
        ref={ref as never}
        position={[pos[0], pos[1] + (top ? 0.25 : -0.25), pos[2]]}
        material={mats}
        castShadow={!def.transparent}
        receiveShadow
        scale={scale}
      >
        <boxGeometry args={[1, 0.5, 1]} />
      </mesh>
    );
  }
  if (def?.kind === "ladder") {
    const yaw = YAW[st.props.facing ?? "south"] ?? 0;
    return (
      <group ref={ref} position={pos} rotation={[0, yaw, 0]} scale={scale}>
        <mesh position={[-0.46, 0, 0]} material={mats} castShadow receiveShadow>
          <boxGeometry args={[0.08, 1, 1]} />
        </mesh>
      </group>
    );
  }

  let geo: [number, number, number] = [1, 1, 1];
  let offset: [number, number, number] = [0, 0, 0];
  if (st.id === "oak_door") {
    geo = [0.9, 1.95, 0.18];
    offset = [0, 0.48, 0.38];
  } else if (st.id === "torch") {
    geo = [0.14, 0.6, 0.14];
    offset = [0, -0.2, 0];
  } else if (st.id === "lantern") {
    geo = [0.4, 0.45, 0.4];
    offset = [0, -0.27, 0];
  }
  return (
    <mesh
      ref={ref as never}
      position={[pos[0] + offset[0], pos[1] + offset[1], pos[2] + offset[2]]}
      material={mats}
      castShadow={!def?.transparent}
      receiveShadow
      scale={scale}
    >
      <boxGeometry args={geo} />
    </mesh>
  );
}

function Villager({ target }: { target: THREE.Vector3 }) {
  const group = useRef<THREE.Group>(null);
  const arms = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const goal = target.clone();
    g.position.lerp(goal, Math.min(1, dt * 3));
    const look = new THREE.Vector3(target.x, g.position.y, target.z + 0.0001);
    const dir = look.sub(g.position);
    if (dir.lengthSq() > 0.001) g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, Math.atan2(dir.x, dir.z), dt * 4);
    g.position.y = target.y + Math.abs(Math.sin(state.clock.elapsedTime * 8)) * 0.06;
    if (arms.current) arms.current.rotation.x = Math.sin(state.clock.elapsedTime * 12) * 0.35;
  });
  const robe = "#6b5a44";
  const skin = "#bd8b6a";
  return (
    <group ref={group} position={target.toArray()} scale={0.9}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.5, 1.1, 0.32]} />
        <meshStandardMaterial color={robe} roughness={1} />
      </mesh>
      <mesh position={[0, 0.4, 0.17]} castShadow>
        <boxGeometry args={[0.38, 0.62, 0.04]} />
        <meshStandardMaterial color="#8b5a2b" roughness={1} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[0.54, 0.08, 0.36]} />
        <meshStandardMaterial color="#5e3a18" roughness={1} />
      </mesh>
      <mesh position={[0, 1.37, 0]} castShadow>
        <boxGeometry args={[0.5, 0.56, 0.5]} />
        <meshStandardMaterial color={skin} roughness={1} />
      </mesh>
      <mesh position={[0, 1.6, 0]} castShadow>
        <boxGeometry args={[0.56, 0.2, 0.56]} />
        <meshStandardMaterial color="#f2c230" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.52, 0.04]}>
        <boxGeometry args={[0.66, 0.04, 0.72]} />
        <meshStandardMaterial color="#c9971b" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.27, 0.3]}>
        <boxGeometry args={[0.12, 0.24, 0.12]} />
        <meshStandardMaterial color="#a8775a" roughness={1} />
      </mesh>
      <mesh position={[-0.11, 1.42, 0.252]}>
        <boxGeometry args={[0.1, 0.06, 0.01]} />
        <meshStandardMaterial color="#2bd46b" emissive="#2bd46b" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0.11, 1.42, 0.252]}>
        <boxGeometry args={[0.1, 0.06, 0.01]} />
        <meshStandardMaterial color="#2bd46b" emissive="#2bd46b" emissiveIntensity={0.6} />
      </mesh>
      <group ref={arms} position={[0, 0.9, 0.2]}>
        <mesh position={[0, 0, 0.08]} castShadow>
          <boxGeometry args={[0.66, 0.2, 0.22]} />
          <meshStandardMaterial color="#5f8e3a" roughness={1} />
        </mesh>
        <mesh position={[0.28, 0.02, 0.28]}>
          <boxGeometry args={[0.08, 0.08, 0.4]} />
          <meshStandardMaterial color="#6b5132" />
        </mesh>
        <mesh position={[0.28, 0.02, 0.5]}>
          <boxGeometry args={[0.22, 0.14, 0.12]} />
          <meshStandardMaterial color="#9a9a9a" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/** Builder's Table workstation: blueprint-topped wooden block. */
function BuilderTable({ position }: { position: [number, number, number] }) {
  const mats = useMemo<THREE.Material[]>(() => {
    const side = new THREE.MeshStandardMaterial({ color: "#a8834f", roughness: 0.9 });
    const top = new THREE.MeshStandardMaterial({ color: "#1d4f91", roughness: 0.7, emissive: "#1d4f91", emissiveIntensity: 0.25 });
    return [side, side, top, side, side, side];
  }, []);
  return (
    <group position={position}>
      <mesh material={mats} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh position={[0, 0.33, 0.501]}>
        <boxGeometry args={[1, 0.12, 0.01]} />
        <meshStandardMaterial color="#f2b134" />
      </mesh>
      <mesh position={[0, 0.505, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.5, 0.4]} />
        <meshBasicMaterial color="#d8f0ff" transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

function Scene({ blueprint, order, visibleCount, layer, showVillager }: Props) {
  const { width, depth } = blueprint;
  const toWorld = useMemo(
    () => (x: number, y: number, z: number): [number, number, number] => [x - width / 2 + 0.5, y + 0.5, depth / 2 - z - 0.5],
    [width, depth],
  );
  const shown = order.slice(0, visibleCount);
  const last = shown[shown.length - 1];
  const prevCount = useRef<number>(visibleCount);
  const newFrom = visibleCount > prevCount.current && visibleCount - prevCount.current < 4 ? prevCount.current : visibleCount;
  prevCount.current = visibleCount;

  // In-game the house starts 2 blocks past the table, centered on it.
  const tablePos = useMemo<[number, number, number]>(
    () => [Math.floor(width / 2) - width / 2 + 0.5, 0.5, depth / 2 + 1.5],
    [width, depth],
  );

  const villagerTarget = useMemo<THREE.Vector3>(() => {
    if (!last || visibleCount >= order.length) return new THREE.Vector3(tablePos[0] + 1.1, 0, tablePos[2] + 0.4);
    const [wx, , wz] = toWorld(last[0], last[1], last[2]);
    const out = new THREE.Vector3(wx, 0, wz);
    const len = Math.hypot(wx, wz) || 1;
    out.x += (wx / len) * 1.6;
    out.z += (wz / len) * 1.6;
    out.y = 0;
    return out;
  }, [last, toWorld, tablePos, visibleCount, order.length]);

  return (
    <>
      <color attach="background" args={["#0a1e38"]} />
      <fog attach="fog" args={["#0a1e38", 28, 60]} />
      <hemisphereLight args={["#cfe8ff", "#24402a", 0.7]} />
      <directionalLight position={[10, 18, 8]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]}>
        <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 50]} />
      </directionalLight>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#3f6b2e" roughness={1} />
      </mesh>
      <gridHelper args={[Math.max(width, depth) + 6, Math.max(width, depth) + 6, "#8fd3ff", "#5a8a4a"]} position={[0, 0.01, 0]} />

      <mesh position={[0, layer + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color="#f2b134" transparent opacity={0.08} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments position={[0, layer + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <edgesGeometry args={[new THREE.PlaneGeometry(width, depth)]} />
        <lineBasicMaterial color="#f2b134" />
      </lineSegments>

      {shown.map(([x, y, z, id], i) => (
        <Block key={`${x},${y},${z}`} pos={toWorld(x, y, z)} id={id} isNew={i >= newFrom} />
      ))}
      {shown
        .filter(([, , , id]) => id === "torch" || id === "lantern")
        .slice(0, 6)
        .map(([x, y, z]) => (
          <pointLight key={`l${x},${y},${z}`} position={toWorld(x, y, z)} color="#ffb84a" intensity={3} distance={6} />
        ))}

      {showVillager && <BuilderTable position={tablePos} />}
      {showVillager && <Villager target={villagerTarget} />}
      <ContactShadows position={[0, 0.02, 0]} opacity={0.4} scale={30} blur={2} far={10} />
      <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI / 2.05} minDistance={6} maxDistance={45} target={[0, 2, 0]} />
    </>
  );
}

function detectWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    if (!gl) return false;
    (gl as WebGLRenderingContext).getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn("3D preview unavailable, using isometric fallback:", error.message, info.componentStack?.slice(0, 120));
  }
  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6).padEnd(6, "0"), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

/** 2D isometric renderer used when WebGL is unavailable. */
function IsoFallback({ blueprint, order, visibleCount }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 400, h: 300 });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = size.w * dpr;
    cv.height = size.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);

    const { width: W, depth: D, height: H } = blueprint;
    const s = Math.max(4, Math.min(size.w / ((W + D) * 1.8), size.h / ((W + D) * 0.55 + H * 1.1)));
    const hw = s * 0.87;
    const hh = s * 0.5;
    const ox = size.w / 2 + ((D - W) * hw) / 2;
    const oy = size.h / 2 - ((W + D) * hh) / 2 + (H * s) / 2;
    const iso = (x: number, y: number, z: number): [number, number] => [ox + (x - z) * hw, oy + (x + z) * hh - y * s];

    ctx.fillStyle = "rgba(63,107,46,0.85)";
    ctx.beginPath();
    [iso(0, 0, 0), iso(W, 0, 0), iso(W, 0, D), iso(0, 0, D)].forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();

    const shown = order.slice(0, visibleCount).slice().sort((a, b) => a[0] + a[2] - (b[0] + b[2]) || a[1] - b[1]);
    const poly = (pts: Array<[number, number]>, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 0.6;
      ctx.stroke();
    };
    for (const [x, y, z, value] of shown) {
      const c = BLOCK_MAP[parseBlockValue(value).id]?.color ?? "#888888";
      poly([iso(x, y + 1, z), iso(x + 1, y + 1, z), iso(x + 1, y + 1, z + 1), iso(x, y + 1, z + 1)], shade(c, 1.15));
      poly([iso(x, y, z + 1), iso(x + 1, y, z + 1), iso(x + 1, y + 1, z + 1), iso(x, y + 1, z + 1)], shade(c, 0.75));
      poly([iso(x + 1, y, z), iso(x + 1, y, z + 1), iso(x + 1, y + 1, z + 1), iso(x + 1, y + 1, z)], shade(c, 0.9));
    }
  }, [blueprint, order, visibleCount, size]);

  return (
    <div ref={wrap} className="relative h-full w-full">
      <canvas ref={ref} style={{ width: size.w, height: size.h }} className="block" />
      <span className="absolute bottom-2 left-2 text-[10px] uppercase tracking-wider text-muted-foreground">Isometric view (3D unavailable)</span>
    </div>
  );
}

function Preview3DImpl(props: Props) {
  const [glOk] = useState<boolean>(() => detectWebGL());
  const dist = Math.max(props.blueprint.width, props.blueprint.depth) * 1.5 + 6;
  const fallback = <IsoFallback {...props} />;
  if (!glOk) return fallback;
  return (
    <GLBoundary fallback={fallback}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [dist * 0.7, dist * 0.65, dist * 0.9], fov: 40 }}>
        <Scene {...props} />
      </Canvas>
    </GLBoundary>
  );
}

export const Preview3D = memo(Preview3DImpl);
