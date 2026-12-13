"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { InteractivePropInfo, PropActionId } from "@/lib/interactions";

const PELLET_OFFSETS: Array<[number, number, number]> = [
  [-0.012, 0, 0.005],
  [0.01, 0.028, -0.004],
  [-0.003, 0.056, 0.008],
  [0.014, 0.084, -0.002],
  [-0.01, 0.112, 0.003],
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
  const kibbleMoundRef = useRef<THREE.Mesh>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pelletRefs = useRef<Array<THREE.Mesh | null>>([]);
  const dropClockRef = useRef(0);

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
    };
  }, [texture]);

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

    // Fill kibble mound slightly higher with each meal dispensed
    if (kibbleMoundRef.current) {
      const targetScaleY = 0.65 + Math.min(mealsToday, 4) * 0.14 + (dispensing ? 0.12 : 0);
      kibbleMoundRef.current.scale.y = THREE.MathUtils.lerp(
        kibbleMoundRef.current.scale.y,
        targetScaleY,
        t
      );
    }

    // Animate falling kibble pellets from chute into stainless bowl while dispensing
    if (dispensing) {
      dropClockRef.current = (dropClockRef.current + dt * 2.4) % 1;
    }
    for (let i = 0; i < PELLET_OFFSETS.length; i++) {
      const p = pelletRefs.current[i];
      if (!p) continue;
      p.visible = dispensing;
      if (!dispensing) continue;
      const [ox, phase, oz] = PELLET_OFFSETS[i];
      const life = (dropClockRef.current + phase * 3.5) % 1;
      p.position.set(ox, 0.125 - life * 0.088, 0.125 + oz + life * 0.015);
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
          opacity={0.72}
        />
      </mesh>
      {/* Visible golden-brown dry kibble level inside hopper */}
      <mesh position={[0, 0.246, -0.025]} scale={[1, 1, 0.92]}>
        <cylinderGeometry args={[0.091, 0.093, 0.064, 24]} />
        <meshStandardMaterial color="#7b5434" roughness={0.9} metalness={0.02} />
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

      {/* Recessed matte-charcoal kibble dispensing chute */}
      <mesh position={[0, 0.102, 0.072]} rotation={[0.45, 0, 0]}>
        <boxGeometry args={[0.064, 0.036, 0.042]} />
        <meshStandardMaterial color="#16181e" roughness={0.52} metalness={0.35} />
      </mesh>

      {/* Falling kibble pellets during dispense animation */}
      {PELLET_OFFSETS.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pelletRefs.current[idx] = el;
          }}
          visible={false}
        >
          <dodecahedronGeometry args={[0.007, 0]} />
          <meshStandardMaterial color="#875a35" roughness={0.85} />
        </mesh>
      ))}

      {/* Front bowl tray cradle */}
      <mesh position={[0, 0.034, 0.132]} castShadow receiveShadow>
        <cylinderGeometry args={[0.082, 0.088, 0.032, 28]} />
        <meshStandardMaterial color="#dfe2e6" roughness={0.4} metalness={0.1} />
      </mesh>

      {/* Brushed stainless-steel cat feeding bowl */}
      <mesh position={[0, 0.046, 0.132]} castShadow receiveShadow>
        <cylinderGeometry args={[0.074, 0.064, 0.026, 28]} />
        <meshStandardMaterial color="#c8cdd5" roughness={0.22} metalness={0.86} />
      </mesh>
      {/* Inner stainless bowl rim */}
      <mesh position={[0, 0.059, 0.132]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.064, 0.074, 28]} />
        <meshStandardMaterial color="#dce0e7" roughness={0.2} metalness={0.88} />
      </mesh>

      {/* Golden-brown kibble mound inside stainless bowl */}
      <mesh ref={kibbleMoundRef} position={[0, 0.046, 0.132]} scale={[1, 0.9, 1]}>
        <sphereGeometry args={[0.056, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshStandardMaterial color="#855a36" roughness={0.92} metalness={0.02} />
      </mesh>
    </group>
  );
}
