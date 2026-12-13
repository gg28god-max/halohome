"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { MoodId } from "@/lib/rooms";
import { InteractivePropInfo, PropActionId } from "@/lib/interactions";

interface CameraUnitProps {
  action: "cam_living" | "cam_entry" | "cam_kitchen";
  label: string;
  position: [number, number, number];
  /** Base wall-normal orientation [rx, ry, rz] where local +Z points straight out from the mount surface */
  mountRotation: [number, number, number];
  /** Resting aim offsets relative to mount surface normal */
  baseYaw: number;
  basePitch: number;
  sweepPhase: number;
  armed: boolean;
  mood: MoodId;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}

/**
 * Single Halo Cam Pro 4K indoor smart security camera with magnetic wall/pillar mount,
 * articulating swivel joint, gloss optical lens with IR night-vision ring, pulsing REC LED,
 * gentle pan-tilt patrol sweep when Armed, and motorized downward tilt in Privacy Mode.
 */
function HaloCamUnit({
  action,
  label,
  position,
  mountRotation,
  baseYaw,
  basePitch,
  sweepPhase,
  armed,
  mood,
  onPropHover,
  onPropAction,
}: CameraUnitProps) {
  const headRef = useRef<THREE.Group>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const armedColor = useMemo(() => new THREE.Color("#ef4444"), []);
  const privacyColor = useMemo(() => new THREE.Color("#f59e0b"), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = 1 - Math.exp(-4.5 * dt);

    if (headRef.current) {
      // Gentle patrol sweep when Armed; smoothly tilts straight down in Privacy Mode
      const sweep =
        armed && !reducedMotion
          ? Math.sin(state.clock.elapsedTime * 0.42 + sweepPhase) * 0.28
          : 0;
      const targetYaw = armed ? baseYaw + sweep : baseYaw;
      const targetPitch = armed ? basePitch : 0.92; // +X rotation tilts lens down toward floor

      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        targetYaw,
        t
      );
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        targetPitch,
        t
      );
    }

    if (ledMatRef.current) {
      const targetCol = armed ? armedColor : privacyColor;
      ledMatRef.current.color.lerp(targetCol, t);
      ledMatRef.current.emissive.lerp(targetCol, t);
      ledMatRef.current.emissiveIntensity = armed
        ? 1.35 + 0.65 * Math.sin(state.clock.elapsedTime * 2.8 + sweepPhase)
        : 0.28;
    }
  });

  const isNightIR = armed && (mood === "night" || mood === "golden");

  const hoverInfo: InteractivePropInfo = {
    action,
    label,
    hint: armed ? "Click → Privacy Mode" : "Click → Arm 4K Recording",
  };

  return (
    <group
      position={position}
      rotation={mountRotation}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction(action);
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
      {/* Flush circular magnetic wall / steel-pillar mounting plate */}
      <mesh position={[0, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.04, 0.012, 24]} />
        <meshStandardMaterial color="#20242c" roughness={0.34} metalness={0.72} />
      </mesh>
      {/* Brushed satin-aluminum mounting stem */}
      <mesh position={[0, 0, 0.026]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.011, 0.014, 0.032, 16]} />
        <meshStandardMaterial color="#3c424d" roughness={0.28} metalness={0.82} />
      </mesh>
      {/* Articulating spherical gimbal joint */}
      <mesh position={[0, 0, 0.044]}>
        <sphereGeometry args={[0.014, 16, 12]} />
        <meshStandardMaterial color="#181b21" roughness={0.3} metalness={0.75} />
      </mesh>

      {/* Motorized pan-tilt Halo Cam Pro capsule head */}
      <group ref={headRef} position={[0, 0, 0.046]}>
        {/* Matte-chalk rear rounded cap */}
        <mesh position={[0, 0, 0.012]} scale={[1, 1, 0.72]} castShadow>
          <sphereGeometry args={[0.033, 24, 16]} />
          <meshStandardMaterial color="#e6e8ec" roughness={0.34} metalness={0.12} />
        </mesh>

        {/* Main matte-chalk cylindrical capsule barrel */}
        <mesh position={[0, 0, 0.044]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.033, 0.033, 0.064, 28]} />
          <meshStandardMaterial color="#eceef2" roughness={0.32} metalness={0.1} />
        </mesh>

        {/* Subtle matte-charcoal weather/acoustic accent ring */}
        <mesh position={[0, 0, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0335, 0.0335, 0.006, 28]} />
          <meshStandardMaterial color="#1b1e25" roughness={0.35} metalness={0.5} />
        </mesh>

        {/* Recessed gloss-obsidian front optical faceplate */}
        <mesh position={[0, 0, 0.0785]}>
          <circleGeometry args={[0.031, 28]} />
          <meshStandardMaterial color="#090b0f" roughness={0.1} metalness={0.4} />
        </mesh>

        {/* Machined dark-titanium lens bezel ring */}
        <mesh position={[0, 0, 0.0805]}>
          <ringGeometry args={[0.014, 0.0185, 24]} />
          <meshStandardMaterial color="#2c313b" roughness={0.22} metalness={0.86} />
        </mesh>

        {/* Multi-coated optical wide-angle glass lens (subtle deep violet-indigo AR glint) */}
        <mesh position={[0, 0, 0.08]}>
          <sphereGeometry args={[0.014, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
          <meshStandardMaterial
            color="#101829"
            emissive="#1e3a8a"
            emissiveIntensity={armed ? 0.35 : 0.05}
            roughness={0.04}
            metalness={0.92}
          />
        </mesh>

        {/* Subtle 4-point IR night-vision emitter micro-dots (faint crimson glow in Night/Golden) */}
        {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((ang, i) => (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.023, Math.sin(ang) * 0.023, 0.0795]}
          >
            <circleGeometry args={[0.0022, 10]} />
            <meshStandardMaterial
              color={isNightIR ? "#dc2626" : "#1f1215"}
              emissive={isNightIR ? "#ef4444" : "#000000"}
              emissiveIntensity={isNightIR ? 1.4 : 0}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* Live Recording Status LED directly above lens (pulsing red REC when armed, dim amber in privacy) */}
        <mesh position={[0, 0.0245, 0.0798]}>
          <circleGeometry args={[0.0028, 12]} />
          <meshStandardMaterial
            ref={ledMatRef}
            color={armed ? "#ef4444" : "#f59e0b"}
            emissive={armed ? "#ef4444" : "#f59e0b"}
            emissiveIntensity={armed ? 1.5 : 0.25}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 3 synchronized Halo Cam Pro smart security cameras mounted cleanly on:
 * 1. Living Studio black steel I-beam pillar (beside PullUpBar & West brick wall, under mezzanine soffit)
 * 2. Entry / Staircase red brick wall (between South steel beam & concrete vinyl-art staircase wall)
 * 3. Center-Stair bolted steel I-beam pillar (overlooking Kitchen Bar & Entry)
 */
export default function SmartSecurityCameras({
  camLiving,
  camEntry,
  camKitchen,
  mood,
  onPropHover,
  onPropAction,
}: {
  camLiving: boolean;
  camEntry: boolean;
  camKitchen: boolean;
  mood: MoodId;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  return (
    <group>
      {/* 1. Living Studio Steel Pillar Camera (Photo 1: under wooden mezzanine soffit y=3.0, beside pull-up bar & brick wall) */}
      <HaloCamUnit
        action="cam_living"
        label="Halo Cam Pro · Living Studio"
        position={[-4.48, 2.74, 1.5]}
        mountRotation={[0, Math.PI, 0]}
        baseYaw={-0.38}
        basePitch={0.28}
        sweepPhase={0.0}
        armed={camLiving}
        mood={mood}
        onPropHover={onPropHover}
        onPropAction={onPropAction}
      />

      {/* 2. Entry & Staircase South Brick Wall Camera (Photo 2: flush on brick wall between steel beam & concrete vinyl wall) */}
      <HaloCamUnit
        action="cam_entry"
        label="Halo Cam Pro · Entry & Stairs"
        position={[0.62, 2.76, 4.613]}
        mountRotation={[0, Math.PI, 0]}
        baseYaw={-0.22}
        basePitch={0.3}
        sweepPhase={2.1}
        armed={camEntry}
        mood={mood}
        onPropHover={onPropHover}
        onPropAction={onPropAction}
      />

      {/* 3. Center-Stair Bolted Steel Pillar Camera (Photo 3: right beneath the bolted beam splice overlooking Kitchen & Entry) */}
      <HaloCamUnit
        action="cam_kitchen"
        label="Halo Cam Pro · Kitchen & Loft"
        position={[1.417, 2.48, 1.66]}
        mountRotation={[0, Math.PI / 2, 0]}
        baseYaw={0.28}
        basePitch={0.28}
        sweepPhase={4.2}
        armed={camKitchen}
        mood={mood}
        onPropHover={onPropHover}
        onPropAction={onPropAction}
      />
    </group>
  );
}
