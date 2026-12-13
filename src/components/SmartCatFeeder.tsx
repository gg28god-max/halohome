"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { InteractivePropInfo, PropActionId } from "@/lib/interactions";

const KIBBLE_COUNT = 115;

// Deterministic PRNG so the kibble pile is 100% stable across renders
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createKibbleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#8c5f3a";
    ctx.fillRect(0, 0, 128, 128);
    const rand = seededRand(4242);
    // Baked porous grain speckles (toasted dark + warm cereal highlights)
    for (let i = 0; i < 650; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const r = 0.8 + rand() * 2.2;
      const tone = rand();
      ctx.fillStyle =
        tone < 0.35
          ? "rgba(68, 40, 20, 0.45)"
          : tone < 0.72
            ? "rgba(176, 128, 82, 0.42)"
            : "rgba(116, 76, 44, 0.5)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createHopperKibbleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#5a3a21";
    ctx.fillRect(0, 0, 256, 128);
    const rand = seededRand(9001);
    // Dense packed oval kibble nuggets visible through the tinted hopper window
    for (let i = 0; i < 380; i++) {
      const x = rand() * 256;
      const y = rand() * 128;
      const rx = 5 + rand() * 3.5;
      const ry = 3.5 + rand() * 2.8;
      const ang = rand() * Math.PI;
      const palette = ["#8f6039", "#a37248", "#774d2c", "#976840", "#694123"];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(38, 20, 10, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

interface KibbleInstance {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  color: THREE.Color;
  layer: number; // 0..1 normalized fill threshold
}

const FALLING_PELLETS: Array<{
  ox: number;
  phase: number;
  oz: number;
  spinX: number;
  spinZ: number;
}> = [
  { ox: -0.016, phase: 0.0, oz: 0.004, spinX: 6.2, spinZ: 4.1 },
  { ox: 0.012, phase: 0.11, oz: -0.003, spinX: -5.4, spinZ: 7.0 },
  { ox: -0.004, phase: 0.22, oz: 0.007, spinX: 7.1, spinZ: -5.2 },
  { ox: 0.017, phase: 0.34, oz: -0.002, spinX: -6.8, spinZ: -4.4 },
  { ox: -0.011, phase: 0.45, oz: 0.002, spinX: 5.5, spinZ: 6.3 },
  { ox: 0.005, phase: 0.56, oz: 0.006, spinX: -7.4, spinZ: 4.8 },
  { ox: -0.015, phase: 0.67, oz: -0.005, spinX: 6.0, spinZ: -6.5 },
  { ox: 0.014, phase: 0.78, oz: 0.005, spinX: -5.9, spinZ: 5.1 },
  { ox: -0.002, phase: 0.89, oz: -0.001, spinX: 6.7, spinZ: -4.9 },
];

/**
 * Halo Pet Pro — sleek modern Wi-Fi Smart Cat Feeder resting flush on the grey slate tile
 * backed against the black kitchen island end-panel (worldZ = -1.518, facing +Z).
 */
export default function SmartCatFeeder({
  dispensing,
  mealsToday,
  onPropHover,
  onPropAction,
}: {
  dispensing: boolean;
  mealsToday: number;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const kibbleInstancedRef = useRef<THREE.InstancedMesh>(null);
  const kibbleBaseRef = useRef<THREE.Mesh>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pelletRefs = useRef<Array<THREE.Mesh | null>>([]);
  const dropClockRef = useRef(0);

  const kibbleTex = useMemo(() => createKibbleTexture(), []);
  const hopperKibbleTex = useMemo(() => createHopperKibbleTexture(), []);

  // Precompute 115 organically piled disc-shaped cat kibble nuggets inside the stainless bowl
  const kibbleData = useMemo<KibbleInstance[]>(() => {
    const rand = seededRand(1337);
    const palette = [
      new THREE.Color("#a8784e"),
      new THREE.Color("#94643c"),
      new THREE.Color("#855632"),
      new THREE.Color("#b08156"),
      new THREE.Color("#764b29"),
    ];
    const list: KibbleInstance[] = [];

    for (let i = 0; i < KIBBLE_COUNT; i++) {
      // Layer 0 (bottom fill) to 1 (top crown of mound)
      const layer = i / KIBBLE_COUNT;
      // Tighter radius for higher nuggets so they form a realistic natural heap inside the bowl
      const maxR = 0.056 * (1 - layer * 0.42);
      const r = Math.sqrt(rand()) * maxR;
      const theta = rand() * Math.PI * 2;
      // Slightly shifted back toward the chute opening (-z in bowl coords)
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r - 0.004 * (1 - r / 0.06);

      // Gentle realistic mound height staying neatly inside the bowl rim (y = 0.041..0.057)
      const radialFalloff = Math.max(0, 1 - (r / 0.06) * (r / 0.06));
      const y = 0.0415 + layer * 0.0125 + radialFalloff * 0.0055 + (rand() - 0.5) * 0.002;

      const scale = 0.84 + rand() * 0.34;
      list.push({
        x,
        y,
        z,
        rx: (rand() - 0.5) * 1.35,
        ry: rand() * Math.PI * 2,
        rz: (rand() - 0.5) * 1.35,
        sx: scale * (0.92 + rand() * 0.16),
        sy: scale * (0.85 + rand() * 0.3),
        sz: scale * (0.92 + rand() * 0.16),
        color: palette[Math.floor(rand() * palette.length)],
        layer,
      });
    }
    return list;
  }, []);

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 160;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
      kibbleTex.dispose();
      hopperKibbleTex.dispose();
    };
  }, [texture, kibbleTex, hopperKibbleTex]);

  // Populate instanced kibble nuggets whenever meal count changes (1 single draw call!)
  useEffect(() => {
    const mesh = kibbleInstancedRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    // Show 68% of nuggets at 1 meal, up to 100% at 3-4 meals
    const visibleRatio = Math.min(1, 0.56 + Math.max(1, mealsToday) * 0.14);

    for (let i = 0; i < KIBBLE_COUNT; i++) {
      const k = kibbleData[i];
      const show = k.layer <= visibleRatio;
      dummy.position.set(k.x, k.y, 0.132 + k.z);
      dummy.rotation.set(k.rx, k.ry, k.rz);
      if (show) {
        dummy.scale.set(k.sx, k.sy, k.sz);
      } else {
        dummy.scale.set(0.0001, 0.0001, 0.0001);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, k.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [kibbleData, mealsToday]);

  useEffect(() => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const accent = dispensing ? "#ffb163" : "#6ee7b7";

    ctx.fillStyle = "#0b0d12";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = dispensing
      ? "rgba(255, 177, 99, 0.5)"
      : "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Header
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f5a96b";
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText("HALO PET", 18, 30);

    // Status dot top-right
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w - 24, 30, 6, 0, Math.PI * 2);
    ctx.fill();

    // Main readout
    ctx.textAlign = "center";
    ctx.fillStyle = dispensing ? "#ffd2a1" : "rgba(250, 250, 252, 0.96)";
    ctx.font = "700 28px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(
      dispensing ? "DISPENSING" : `${mealsToday}/3 MEALS`,
      w * 0.5,
      82
    );

    // Footer subline
    ctx.fillStyle = "rgba(255, 255, 255, 0.56)";
    ctx.font = "500 16px Inter, system-ui, sans-serif";
    ctx.fillText(
      dispensing ? "+25g KIBBLE · 12W" : "NEXT 6:00 PM · 85% FULL",
      w * 0.5,
      126
    );

    texture.needsUpdate = true;
  }, [canvas, texture, dispensing, mealsToday]);

  const targetLedColor = useMemo(
    () => new THREE.Color(dispensing ? "#ff9f54" : "#34d399"),
    [dispensing]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = 1 - Math.exp(-5 * dt);

    if (ledMatRef.current) {
      ledMatRef.current.color.lerp(targetLedColor, t);
      ledMatRef.current.emissive.lerp(targetLedColor, t);
      ledMatRef.current.emissiveIntensity = dispensing
        ? 1.5 + 0.5 * Math.sin(state.clock.elapsedTime * 8)
        : 0.9;
    }

    if (kibbleBaseRef.current) {
      const targetY = 0.04 + Math.min(mealsToday, 4) * 0.0012;
      kibbleBaseRef.current.position.y = THREE.MathUtils.lerp(
        kibbleBaseRef.current.position.y,
        targetY,
        t
      );
    }

    // Animate tumbling disc-shaped kibble nuggets sliding out of the chute into the bowl
    if (dispensing) {
      dropClockRef.current = (dropClockRef.current + dt * 2.3) % 1;
    }
    for (let i = 0; i < FALLING_PELLETS.length; i++) {
      const p = pelletRefs.current[i];
      if (!p) continue;
      p.visible = dispensing;
      if (!dispensing) continue;
      const spec = FALLING_PELLETS[i];
      const life = (dropClockRef.current + spec.phase) % 1;
      // Parabolic chute slide + gravity drop into the stainless bowl
      const y = 0.118 - life * life * 0.068 - life * 0.012;
      const z = 0.088 + life * 0.044 + spec.oz;
      p.position.set(spec.ox, y, z);
      p.rotation.set(
        life * spec.spinX,
        life * 3.1,
        life * spec.spinZ
      );
    }
  });

  const hoverInfo: InteractivePropInfo = {
    action: "cat_feeder",
    label: "Halo Smart Cat Feeder",
    hint: dispensing ? "Dispensing 25g meal…" : "Click to dispense 25g portion",
  };

  return (
    <group
      position={[1.72, 0, -1.36]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("cat_feeder");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover(hoverInfo, "mesh");
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover(hoverInfo, "mesh");
      }}
      onPointerOut={() => {
        onPropHover(null, "mesh");
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Weighted matte-charcoal anti-slip base plinth flush on tile floor */}
      <mesh position={[0, 0.012, 0.03]} castShadow receiveShadow>
        <boxGeometry args={[0.215, 0.024, 0.31]} />
        <meshStandardMaterial color="#1a1d23" roughness={0.55} metalness={0.28} />
      </mesh>

      {/* Main sculptural matte-chalk feeder body */}
      <mesh
        position={[0, 0.175, -0.025]}
        scale={[1, 1, 0.92]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.098, 0.104, 0.31, 28]} />
        <meshStandardMaterial color="#e6e7ea" roughness={0.38} metalness={0.08} />
      </mesh>

      {/* Tinted smoke-glass kibble hopper band on upper third */}
      <mesh position={[0, 0.258, -0.025]} scale={[1, 1, 0.92]}>
        <cylinderGeometry args={[0.1005, 0.1005, 0.085, 28]} />
        <meshStandardMaterial
          color="#262930"
          roughness={0.18}
          metalness={0.22}
          transparent
          opacity={0.62}
        />
      </mesh>
      {/* Textured dry kibble pellets visible inside hopper */}
      <mesh position={[0, 0.246, -0.025]} scale={[1, 1, 0.92]}>
        <cylinderGeometry args={[0.091, 0.093, 0.064, 24]} />
        <meshStandardMaterial
          map={hopperKibbleTex}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Brushed dark-charcoal freshness twist-lock lid */}
      <mesh position={[0, 0.338, -0.025]} scale={[1, 1, 0.92]} castShadow>
        <cylinderGeometry args={[0.102, 0.102, 0.022, 28]} />
        <meshStandardMaterial color="#232730" roughness={0.32} metalness={0.58} />
      </mesh>
      {/* Subtle silver lid handle recess */}
      <mesh position={[0, 0.351, -0.025]}>
        <boxGeometry args={[0.055, 0.006, 0.016]} />
        <meshStandardMaterial color="#adb4be" roughness={0.28} metalness={0.78} />
      </mesh>

      {/* Front glossy-black OLED display bezel + live status screen */}
      <mesh position={[0, 0.168, 0.068]} rotation={[-0.12, 0, 0]}>
        <boxGeometry args={[0.096, 0.062, 0.01]} />
        <meshStandardMaterial color="#0d0f14" roughness={0.16} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.168, 0.074]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[0.088, 0.054]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.68}
          roughness={0.18}
          metalness={0.08}
        />
      </mesh>

      {/* Glowing thin LED status bar beneath OLED */}
      <mesh position={[0, 0.128, 0.073]}>
        <boxGeometry args={[0.044, 0.004, 0.004]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color={dispensing ? "#ff9f54" : "#34d399"}
          emissive={dispensing ? "#ff9f54" : "#34d399"}
          emissiveIntensity={1.0}
          toneMapped={false}
        />
      </mesh>

      {/* Recessed dark kibble dispensing chute opening + angled stainless slide */}
      <mesh position={[0, 0.102, 0.072]} rotation={[0.42, 0, 0]}>
        <boxGeometry args={[0.066, 0.036, 0.042]} />
        <meshStandardMaterial color="#12141a" roughness={0.48} metalness={0.42} />
      </mesh>
      <mesh position={[0, 0.094, 0.086]} rotation={[0.62, 0, 0]}>
        <planeGeometry args={[0.056, 0.034]} />
        <meshStandardMaterial color="#2a2e36" roughness={0.28} metalness={0.72} />
      </mesh>

      {/* Tumbling disc-shaped kibble nuggets sliding out during dispense */}
      {FALLING_PELLETS.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pelletRefs.current[idx] = el;
          }}
          visible={false}
        >
          <cylinderGeometry args={[0.0052, 0.0052, 0.0036, 10]} />
          <meshStandardMaterial
            map={kibbleTex}
            color="#a27147"
            roughness={0.88}
            metalness={0.02}
          />
        </mesh>
      ))}

      {/* Front matte-charcoal bowl tray cradle */}
      <mesh position={[0, 0.036, 0.132]} castShadow receiveShadow>
        <cylinderGeometry args={[0.084, 0.09, 0.036, 32]} />
        <meshStandardMaterial color="#20232a" roughness={0.42} metalness={0.25} />
      </mesh>

      {/* Recessed stainless-steel bowl outer wall (open top so kibble sits INSIDE) */}
      <mesh position={[0, 0.05, 0.132]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.066, 0.028, 32, 1, true]} />
        <meshStandardMaterial
          color="#c8cdd5"
          roughness={0.22}
          metalness={0.86}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Brushed stainless-steel bowl floor */}
      <mesh position={[0, 0.037, 0.132]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.066, 32]} />
        <meshStandardMaterial color="#8d949e" roughness={0.28} metalness={0.82} />
      </mesh>
      {/* Rolled stainless-steel top rim */}
      <mesh position={[0, 0.064, 0.132]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.074, 0.0032, 10, 32]} />
        <meshStandardMaterial color="#dce1e8" roughness={0.18} metalness={0.9} />
      </mesh>

      {/* Subtle dark-roasted granular under-bed inside bowl so zero gaps show through */}
      <mesh
        ref={kibbleBaseRef}
        position={[0, 0.042, 0.132]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[0.058, 24]} />
        <meshStandardMaterial
          map={hopperKibbleTex}
          color="#784f2e"
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {/* 115 instanced chunky disc-shaped cat kibble nuggets piled inside the bowl (1 draw call!) */}
      <instancedMesh
        ref={kibbleInstancedRef}
        args={[undefined, undefined, KIBBLE_COUNT]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.0054, 0.0054, 0.0038, 10]} />
        <meshStandardMaterial
          map={kibbleTex}
          roughness={0.88}
          metalness={0.02}
        />
      </instancedMesh>
    </group>
  );
}
