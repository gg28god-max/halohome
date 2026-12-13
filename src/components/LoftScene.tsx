"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  useGLTF,
  useProgress,
  useTexture,
} from "@react-three/drei";
import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  DOLLHOUSE_PINS,
  MOOD_MAP,
  MoodId,
  QualityTier,
  ROOM_MAP,
  RoomId,
  ViewId,
} from "@/lib/rooms";
import {
  DEVICE_FOCUS_PRESETS,
  getDeviceCardData,
  InteractivePropInfo,
  matchInteractiveProp,
  PropActionId,
} from "@/lib/interactions";
import {
  HomeTelemetry,
  SMART_SCENES,
  SmartHomeState,
  SmartLights,
} from "@/lib/smarthome";
import SmartCatFeeder from "@/components/SmartCatFeeder";
import SmartSecurityCameras from "@/components/SmartSecurityCameras";

const MODEL_PATH = "/models/FocusRoom_Clean.glb";
const DRACO_PATH = "/draco/";

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uDayTex;
  uniform sampler2D uGoldenTex;
  uniform sampler2D uNightTex;
  uniform vec3 uWeights;
  uniform float uExposure;

  varying vec2 vUv;

  void main() {
    // Repeat 3x around the 360 cylinder with seamless mirroring to keep 16:9 proportions crisp
    float u = vUv.x * 3.0;
    float tile = floor(u);
    float f = fract(u);
    float mirroredU = mod(tile, 2.0) < 0.5 ? f : 1.0 - f;
    vec2 sampleUv = vec2(mirroredU, clamp(vUv.y, 0.002, 0.998));

    vec3 dayCol = texture2D(uDayTex, sampleUv).rgb;
    vec3 goldenCol = texture2D(uGoldenTex, sampleUv).rgb;
    vec3 nightCol = texture2D(uNightTex, sampleUv).rgb;

    vec3 col = dayCol * uWeights.x + goldenCol * uWeights.y + nightCol * uWeights.z;
    gl_FragColor = vec4(col * uExposure, 1.0);
  }
`;

const SKY_PRESETS: Record<
  MoodId,
  {
    horizon: string;
    skyExposure: number;
    lampColor: string;
    lampIntensity: number;
    bloomIntensity: number;
    moteColor: string;
    moteOpacity: number;
  }
> = {
  day: {
    horizon: "#d8e4f0",
    skyExposure: 1.18,
    lampColor: "#fff2df",
    lampIntensity: 1.5,
    bloomIntensity: 0.32,
    moteColor: "#fffdf7",
    moteOpacity: 0.24,
  },
  golden: {
    horizon: "#f29d5e",
    skyExposure: 1.15,
    lampColor: "#ffba6b",
    lampIntensity: 3.4,
    bloomIntensity: 0.48,
    moteColor: "#ffd699",
    moteOpacity: 0.38,
  },
  night: {
    horizon: "#1c2a48",
    skyExposure: 0.95,
    lampColor: "#ffaa52",
    lampIntensity: 4.8,
    bloomIntensity: 0.62,
    moteColor: "#ffe0b2",
    moteOpacity: 0.2,
  },
};

function ExteriorSkyDome({ mood }: { mood: MoodId }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const [dayTex, goldenTex, nightTex] = useTexture([
    "/textures/sky_day.jpg",
    "/textures/sky_golden.jpg",
    "/textures/sky_night.jpg",
  ]);

  useEffect(() => {
    for (const tex of [dayTex, goldenTex, nightTex]) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    }
  }, [dayTex, goldenTex, nightTex]);

  const uniforms = useMemo(
    () => ({
      uDayTex: { value: dayTex },
      uGoldenTex: { value: goldenTex },
      uNightTex: { value: nightTex },
      uWeights: { value: new THREE.Vector3(1, 0, 0) },
      uExposure: { value: SKY_PRESETS.day.skyExposure },
    }),
    [dayTex, goldenTex, nightTex]
  );

  const targetWeights = useMemo(
    () =>
      new THREE.Vector3(
        mood === "day" ? 1 : 0,
        mood === "golden" ? 1 : 0,
        mood === "night" ? 1 : 0
      ),
    [mood]
  );

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const t = 1 - Math.exp(-3.2 * Math.min(delta, 0.05));
    mat.uniforms.uWeights.value.lerp(targetWeights, t);
    mat.uniforms.uExposure.value = THREE.MathUtils.lerp(
      mat.uniforms.uExposure.value,
      SKY_PRESETS[mood].skyExposure,
      t
    );
  });

  return (
    <mesh
      position={[0, 3.2, 0]}
      rotation={[0, -Math.PI * 0.22, 0]}
      frustumCulled={false}
    >
      <cylinderGeometry args={[24, 24, 24, 64, 1, true]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={SKY_VERTEX_SHADER}
        fragmentShader={SKY_FRAGMENT_SHADER}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

interface LoftModelProps {
  mood: MoodId;
  quality: QualityTier;
  isOverview: boolean;
  lights: SmartLights;
  bathroomDoorOpen: boolean;
  focusedDevice: PropActionId | null;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
  onExitDeviceFocus: () => void;
}

/**
 * Per-material PBR polish for the KB3D loft (all materials ship base + MR +
 * normal maps). Applied exactly once per shared material (guarded by userData,
 * safe under StrictMode double effects). Pure uniform tweaks: zero GPU cost.
 */
const LOFT_PBR_TUNING: Array<{
  match: RegExp;
  normal?: number;
  roughness?: number;
  env?: number;
}> = [
  // Deep mortar joints / chipped faces catch the raking sun
  { match: /BrickworkRedWorn/, normal: 1.75, roughness: 1, env: 0.85 },
  // Board-formed concrete: tie holes & form seams read under grazing light
  { match: /RawBareConcreteWall|ConcreteWallA/, normal: 1.55, roughness: 0.95, env: 0.95 },
  // Reclaimed floor planks: satin varnish sheen (see clearcoat swap below)
  { match: /WoodFlPlanksLoft/, normal: 1.4, roughness: 0.78, env: 1.45 },
  // Black steel I-beams, rails, frames: tighter lobe → crisp edge highlights
  { match: /MetalTrimA/, normal: 1.2, roughness: 0.78, env: 1.75 },
  { match: /SteelGalvan/, normal: 1.15, roughness: 0.85, env: 1.6 },
  { match: /WoodTrim|FurnitureWood|WoodVarnishe/, normal: 1.25, roughness: 0.92, env: 1.2 },
  { match: /CeramicTiles|CeramicRndTiles/, normal: 1.2, roughness: 0.9, env: 1.3 },
  { match: /SofaTrim|ClothTrim|Carpets|BlanketA|BedClothA/, normal: 1.3, env: 0.75 },
];

// Original glTF floor material → physical replacement (survives effect re-runs).
const floorMatCache = new WeakMap<THREE.Material, THREE.MeshPhysicalMaterial>();

function getLampZoneForMesh(
  name: string
): "living" | "kitchen" | "mezzanine" | "bathroom" | null {
  if (/RusticLights|TallCeilingLight[DE]/i.test(name)) return "living";
  if (/CableLights|TallCeilingLight[ABC]/i.test(name)) return "kitchen";
  if (/SimpleWallLight|TrackLightingBar/i.test(name)) return "mezzanine";
  if (/CeilingLightA|BldgPartBathLamp/i.test(name)) return "bathroom";
  return null;
}

function LoftModel({
  mood,
  quality,
  isOverview,
  lights,
  bathroomDoorOpen,
  focusedDevice,
  onPropHover,
  onPropAction,
  onExitDeviceFocus,
}: LoftModelProps) {
  const { scene } = useGLTF(MODEL_PATH, DRACO_PATH);
  const ceilingRef = useRef<THREE.Object3D | null>(null);
  const floorMatsRef = useRef(new Set<THREE.MeshPhysicalMaterial>());
  const doorPivotRef = useRef<THREE.Group | null>(null);
  const lampZoneMatsRef = useRef<
    Record<
      "living" | "kitchen" | "mezzanine" | "bathroom",
      THREE.MeshStandardMaterial[]
    >
  >({
    living: [],
    kitchen: [],
    mezzanine: [],
    bathroom: [],
  });

  useEffect(() => {
    const zoneSets: Record<
      "living" | "kitchen" | "mezzanine" | "bathroom",
      Set<THREE.MeshStandardMaterial>
    > = {
      living: new Set(),
      kitchen: new Set(),
      mezzanine: new Set(),
      bathroom: new Set(),
    };
    const box = new THREE.Box3();
    const size = new THREE.Vector3();

    let doorObj: THREE.Object3D | null = null;

    scene.traverse((obj) => {
      // Track main ceiling for Dollhouse cutaway mode
      if (obj.name === "KB3D_API_Loft_A_CeilingA") {
        ceilingRef.current = obj;
      }

      // Track bathroom door to re-pivot around its right-hand (-X) hinge
      if (obj.name === "KB3D_API_Loft_A_BldgPartDoorA") {
        doorObj = obj;
      }

      // Shift right speaker slightly along the North wall to make room for the corner floor lamp
      if (obj.name === "KB3D_API_Loft_A_SpeakerStackA") {
        obj.position.set(-4.42, 0.54, -3.94);
      }

      // Hide stock white refrigerator so our Brushed Stainless-Steel Smart French-Door Fridge takes its place
      if (/^KB3D_API_Loft_A_RefrigeratorA/i.test(obj.name)) {
        obj.visible = false;
      }

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;

        // Optimize shadows: skip castShadow on tiny decorative props (< 0.25m)
        mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox) {
          box.copy(mesh.geometry.boundingBox);
          box.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z);
          mesh.castShadow = maxDim >= 0.25;
        } else {
          mesh.castShadow = true;
        }
        mesh.receiveShadow = true;

        const isArray = Array.isArray(mesh.material);
        const materials = Array.isArray(mesh.material)
          ? [...mesh.material]
          : [mesh.material];
        const lampZone = getLampZoneForMesh(mesh.name);
        let replaced = false;

        for (let i = 0; i < materials.length; i++) {
          const mat = materials[i];
          if (!mat) continue;

          if (mat.name === "KB3D_API_WindowGlassTrim") {
            const physMat = mat as THREE.MeshPhysicalMaterial;
            physMat.transmission = 0;
            physMat.transparent = true;
            physMat.opacity = 0.14;
            physMat.roughness = 0.06;
            physMat.metalness = 0.12;
            physMat.color.set("#ffffff");
            physMat.envMapIntensity = 1.4;
            physMat.depthWrite = false;
            physMat.needsUpdate = true;
            // GLTFLoader splits multi-material primitives into separate
            // meshes (e.g. WallsB_4 = glass only), so panes skip the shadow
            // pass while brick piers + steel mullions (WallsB_1/_3) cast the
            // window-grid light shafts.
            mesh.castShadow = false;
            continue;
          }

          if (
            mat.name === "KB3D_API_LightPropTransl" ||
            mat.name === "KB3D_API_LightPropA"
          ) {
            const cloned = (mat as THREE.MeshStandardMaterial).clone();
            if ("transmission" in cloned) {
              (cloned as THREE.MeshPhysicalMaterial).transmission = 0;
            }
            cloned.toneMapped = false;
            materials[i] = cloned;
            replaced = true;
            zoneSets[lampZone ?? "living"].add(cloned);
            continue;
          }

          if (mat.name === "KB3D_API_GraphicsAtlas") {
            if (mesh.name.includes("LargeTVA")) {
              materials[i] = new THREE.MeshStandardMaterial({
                color: "#090b0f",
                roughness: 0.16,
                metalness: 0.18,
                envMapIntensity: 0.65,
              });
              replaced = true;
              continue;
            }
            const stdMat = mat as THREE.MeshStandardMaterial;
            stdMat.emissiveIntensity = 0.55;
            stdMat.needsUpdate = true;
            continue;
          }

          if (mat.name === "KB3D_API_ScreenElectronicsAtlas") {
            const stdMat = mat as THREE.MeshStandardMaterial;
            stdMat.emissiveIntensity = 0.55;
            stdMat.needsUpdate = true;
            continue;
          }

          // Reclaimed wood floor → physical material with a thin satin
          // clearcoat: directional sheen that picks up the bright baked
          // window Lightformers. One shared instance for FloorB + mezzanine.
          if (mat.name === "KB3D_API_WoodFlPlanksLoft") {
            // Already swapped on a previous run (StrictMode / HMR): just track it.
            if ((mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
              floorMatsRef.current.add(mat as THREE.MeshPhysicalMaterial);
              continue;
            }
            let floorMat = floorMatCache.get(mat);
            if (!floorMat) {
              floorMat = new THREE.MeshPhysicalMaterial();
              THREE.MeshStandardMaterial.prototype.copy.call(floorMat, mat);
              floorMat.defines = { STANDARD: "", PHYSICAL: "" };
              floorMat.name = mat.name;
              floorMat.normalScale.multiplyScalar(1.4);
              floorMat.roughness = 0.78;
              floorMat.envMapIntensity = 1.45;
              floorMat.clearcoatRoughness = 0.32;
              floorMat.userData.loftPbrTuned = true;
              floorMatCache.set(mat, floorMat);
            }
            floorMatsRef.current.add(floorMat);
            materials[i] = floorMat;
            replaced = true;
            continue;
          }

          if ("envMapIntensity" in mat && !mat.userData.loftPbrTuned) {
            const stdMat = mat as THREE.MeshStandardMaterial;
            const tune = LOFT_PBR_TUNING.find((t) => t.match.test(mat.name));
            if (tune) {
              if (tune.normal && stdMat.normalMap) {
                stdMat.normalScale.multiplyScalar(tune.normal);
              }
              if (tune.roughness !== undefined) stdMat.roughness = tune.roughness;
              stdMat.envMapIntensity = tune.env ?? 1;
            } else {
              stdMat.envMapIntensity = 1.05;
            }
            stdMat.userData.loftPbrTuned = true;
            stdMat.needsUpdate = true;
          }
        }

        if (replaced) {
          mesh.material = isArray ? materials : materials[0];
        }
      }
    });

    // Re-pivot bathroom door around its -X hinge so positive Y rotation swings it into the Living Studio (-Z)
    if (doorObj && !doorPivotRef.current) {
      const targetDoor = doorObj as THREE.Object3D;
      const parent = targetDoor.parent;
      if (parent && parent.name !== "BathroomDoorHingePivot") {
        const hingeOffsetX = -0.45;
        const pivot = new THREE.Group();
        pivot.name = "BathroomDoorHingePivot";
        pivot.position.set(
          targetDoor.position.x + hingeOffsetX,
          targetDoor.position.y,
          targetDoor.position.z
        );
        parent.add(pivot);
        pivot.add(targetDoor);
        targetDoor.position.set(-hingeOffsetX, 0, 0);
        doorPivotRef.current = pivot;
      } else if (parent && parent.name === "BathroomDoorHingePivot") {
        doorPivotRef.current = parent as THREE.Group;
      }
    }

    lampZoneMatsRef.current = {
      living: Array.from(zoneSets.living),
      kitchen: Array.from(zoneSets.kitchen),
      mezzanine: Array.from(zoneSets.mezzanine),
      bathroom: Array.from(zoneSets.bathroom),
    };
  }, [scene]);

  useEffect(() => {
    if (ceilingRef.current) {
      ceilingRef.current.visible = !isOverview;
    }
  }, [isOverview]);

  // Floor varnish sheen only where we can afford the extra clearcoat lobe.
  useEffect(() => {
    const coat = quality === "perf" ? 0 : quality === "high" ? 0.32 : 0.26;
    for (const m of floorMatsRef.current) {
      if (m.clearcoat !== coat) m.clearcoat = coat;
    }
  }, [quality, scene]);

  const targetLampColor = useMemo(
    () => new THREE.Color(SKY_PRESETS[mood].lampColor),
    [mood]
  );

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-3.6 * Math.min(delta, 0.05));
    const baseIntensity = SKY_PRESETS[mood].lampIntensity;
    const zones: Array<"living" | "kitchen" | "mezzanine" | "bathroom"> = [
      "living",
      "kitchen",
      "mezzanine",
      "bathroom",
    ];

    for (const zone of zones) {
      const level = lights[zone] / 100;
      const targetIntensity = level > 0.01 ? 0.2 + baseIntensity * level : 0.04;
      for (const mat of lampZoneMatsRef.current[zone]) {
        mat.emissive.lerp(targetLampColor, t);
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetIntensity,
          t
        );
      }
    }

    // Smoothly swing bathroom door open (+86 deg toward Living Studio / -Z) or closed (0)
    if (doorPivotRef.current) {
      const targetAngle = bathroomDoorOpen ? 1.5 : 0;
      doorPivotRef.current.rotation.y = THREE.MathUtils.lerp(
        doorPivotRef.current.rotation.y,
        targetAngle,
        t
      );
    }
  });

  // Offset +0.804 on X to re-center KB3D_API_Loft_A_grp around origin
  return (
    <primitive
      object={scene}
      position={[0.804, 0, 0]}
      onPointerMove={(e: {
        stopPropagation: () => void;
        object: THREE.Object3D;
        intersections?: Array<{ object: THREE.Object3D }>;
      }) => {
        // Never steal hover from procedural smart devices positioned in front of loft walls/furniture
        if (
          e.intersections &&
          e.intersections.length > 0 &&
          e.intersections[0].object !== e.object
        ) {
          return;
        }
        const info = matchInteractiveProp(e.object.name);
        if (info) {
          e.stopPropagation();
          onPropHover(info);
          if (typeof document !== "undefined") {
            document.body.style.cursor = "pointer";
          }
        } else {
          onPropHover(null);
          if (typeof document !== "undefined") {
            document.body.style.cursor = "auto";
          }
        }
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") {
          document.body.style.cursor = "auto";
        }
      }}
      onClick={(e: { stopPropagation: () => void; delta: number; object: THREE.Object3D }) => {
        // Ignore orbit drags (only fire on crisp clicks)
        if (e.delta > 5) return;
        const info = matchInteractiveProp(e.object.name);
        if (info) {
          e.stopPropagation();
          onPropAction(info.action);
        } else if (focusedDevice) {
          e.stopPropagation();
          onExitDeviceFocus();
        }
      }}
    />
  );
}

interface CameraRigProps {
  activeView: ViewId;
  focusedDevice: PropActionId | null;
  resetCounter: number;
  idleDrift: boolean;
}

function CameraRig({
  activeView,
  focusedDevice,
  resetCounter,
  idleDrift,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const isTransitioning = useRef(true);
  const userInteracting = useRef(false);
  const desiredPos = useRef(new THREE.Vector3(...ROOM_MAP[activeView].position));
  const desiredTarget = useRef(new THREE.Vector3(...ROOM_MAP[activeView].target));
  const desiredFov = useRef(ROOM_MAP[activeView].fov);
  const driftAnchor = useRef(new THREE.Vector3(...ROOM_MAP[activeView].position));
  const driftClock = useRef(0);
  const reducedMotion = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      reducedMotion.current = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }
  }, []);

  useEffect(() => {
    const focusCam = focusedDevice ? DEVICE_FOCUS_PRESETS[focusedDevice] : null;
    const preset = ROOM_MAP[activeView];

    if (focusCam) {
      desiredPos.current.set(...focusCam.position);
      desiredTarget.current.set(...focusCam.target);
      desiredFov.current = focusCam.fov;
      driftAnchor.current.set(...focusCam.position);
    } else {
      desiredPos.current.set(...preset.position);
      desiredTarget.current.set(...preset.target);
      desiredFov.current = preset.fov;
      driftAnchor.current.set(...preset.position);
    }
    driftClock.current = 0;

    if (reducedMotion.current && controlsRef.current) {
      camera.position.copy(desiredPos.current);
      controlsRef.current.target.copy(desiredTarget.current);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = desiredFov.current;
        camera.updateProjectionMatrix();
      }
      controlsRef.current.update();
      isTransitioning.current = false;
    } else {
      isTransitioning.current = true;
    }
  }, [activeView, focusedDevice, resetCounter, camera]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const isOverview = activeView === "overview" && !focusedDevice;

    if (isTransitioning.current) {
      const speed = focusedDevice ? 5.2 : 4.2;
      const alpha = 1 - Math.exp(-speed * Math.min(delta, 0.05));
      camera.position.lerp(desiredPos.current, alpha);
      controls.target.lerp(desiredTarget.current, alpha);

      let fovSettled = true;
      if (camera instanceof THREE.PerspectiveCamera) {
        if (Math.abs(camera.fov - desiredFov.current) > 0.05) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov.current, alpha);
          camera.updateProjectionMatrix();
          fovSettled = false;
        } else if (camera.fov !== desiredFov.current) {
          camera.fov = desiredFov.current;
          camera.updateProjectionMatrix();
        }
      }

      if (
        fovSettled &&
        camera.position.distanceTo(desiredPos.current) < 0.018 &&
        controls.target.distanceTo(desiredTarget.current) < 0.018
      ) {
        camera.position.copy(desiredPos.current);
        controls.target.copy(desiredTarget.current);
        driftAnchor.current.copy(camera.position);
        driftClock.current = 0;
        isTransitioning.current = false;
      }
    } else if (
      idleDrift &&
      !focusedDevice &&
      !userInteracting.current &&
      !reducedMotion.current
    ) {
      // Ultra-gentle sinusoidal breathing drift (auto-pauses on user drag or device close-up)
      driftClock.current += Math.min(delta, 0.05);
      const swayX = Math.sin(driftClock.current * 0.34) * (isOverview ? 0.35 : 0.075);
      const swayY = Math.sin(driftClock.current * 0.22) * (isOverview ? 0.14 : 0.025);
      camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        driftAnchor.current.x + swayX,
        0.04
      );
      camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        driftAnchor.current.y + swayY,
        0.04
      );
    }

    if (!isOverview && !isTransitioning.current) {
      // Softly keep interior camera inside the loft volume while allowing wall-mounted device targets
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -4.62, 4.62);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.1, 4.95);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -4.45, 4.55);

      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -4.48, 4.48);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.35, 5.4);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -4.28, 4.35);
    }

    controls.update();
  });

  const preset = ROOM_MAP[activeView];
  const isOverview = activeView === "overview" && !focusedDevice;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={focusedDevice ? 0.52 : 0.62}
      zoomSpeed={0.75}
      panSpeed={0.55}
      minDistance={focusedDevice ? 0.36 : preset.minDistance}
      maxDistance={focusedDevice ? 3.8 : preset.maxDistance}
      minPolarAngle={isOverview ? 0.18 : 0.22}
      maxPolarAngle={isOverview ? Math.PI * 0.46 : Math.PI * 0.62}
      onStart={() => {
        isTransitioning.current = false;
        userInteracting.current = true;
      }}
      onEnd={() => {
        userInteracting.current = false;
        driftAnchor.current.copy(camera.position);
        driftClock.current = 0;
      }}
    />
  );
}

// Loft interior receivers (inner brick faces, floor → ceiling) after the +0.804 X re-centre.
// The single sun's orthographic shadow frustum is fitted to this box every frame.
const LOFT_SHADOW_MIN = new THREE.Vector3(-4.85, 0, -4.65);
const LOFT_SHADOW_MAX = new THREE.Vector3(4.85, 5.82, 4.65);
const LOFT_SHADOW_CENTER = new THREE.Vector3(0, 2.9, 0);
const SUN_DISTANCE = 12;
const SHADOW_FIT_PAD = 0.12;

/**
 * Fit the directional light's ortho shadow camera tightly around the loft box
 * in light space. With the angled sun the interior projects to roughly
 * ±6.3 × ±5.8 m, so a fixed ±5.5 frustum would leave far corners (TV wall,
 * NW kitchen) unshadowed; fitting keeps 2048-texel shadows crisp (~6 mm/texel)
 * without leaks. Cost: 8 tiny vector transforms per frame.
 */
function fitSunShadowFrustum(
  sun: THREE.DirectionalLight,
  view: THREE.Matrix4,
  corner: THREE.Vector3
) {
  const cam = sun.shadow.camera as THREE.OrthographicCamera;
  view.lookAt(sun.position, LOFT_SHADOW_CENTER, THREE.Object3D.DEFAULT_UP);
  view.setPosition(sun.position);
  view.invert();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minD = Infinity;
  let maxD = -Infinity;
  for (let i = 0; i < 8; i++) {
    corner
      .set(
        i & 1 ? LOFT_SHADOW_MAX.x : LOFT_SHADOW_MIN.x,
        i & 2 ? LOFT_SHADOW_MAX.y : LOFT_SHADOW_MIN.y,
        i & 4 ? LOFT_SHADOW_MAX.z : LOFT_SHADOW_MIN.z
      )
      .applyMatrix4(view);
    minX = Math.min(minX, corner.x);
    maxX = Math.max(maxX, corner.x);
    minY = Math.min(minY, corner.y);
    maxY = Math.max(maxY, corner.y);
    minD = Math.min(minD, -corner.z);
    maxD = Math.max(maxD, -corner.z);
  }
  const left = minX - SHADOW_FIT_PAD;
  const right = maxX + SHADOW_FIT_PAD;
  const bottom = minY - SHADOW_FIT_PAD;
  const top = maxY + SHADOW_FIT_PAD;
  // Pull near back so exterior wall faces / window frames still cast.
  const near = Math.max(0.5, minD - 1.5);
  const far = maxD + 1;
  if (
    Math.abs(cam.left - left) > 1e-3 ||
    Math.abs(cam.right - right) > 1e-3 ||
    Math.abs(cam.top - top) > 1e-3 ||
    Math.abs(cam.bottom - bottom) > 1e-3 ||
    Math.abs(cam.near - near) > 1e-3 ||
    Math.abs(cam.far - far) > 1e-3
  ) {
    cam.left = left;
    cam.right = right;
    cam.top = top;
    cam.bottom = bottom;
    cam.near = near;
    cam.far = far;
    cam.updateProjectionMatrix();
  }
}

function sunWorldPosition(dir: [number, number, number]): [number, number, number] {
  const d = new THREE.Vector3(...dir).normalize();
  return [
    LOFT_SHADOW_CENTER.x + d.x * SUN_DISTANCE,
    LOFT_SHADOW_CENTER.y + d.y * SUN_DISTANCE,
    LOFT_SHADOW_CENTER.z + d.z * SUN_DISTANCE,
  ];
}

interface LoftLightingProps {
  mood: MoodId;
  lights: SmartLights;
  shadesClosed: number;
  quality: QualityTier;
}

function LoftLighting({
  mood,
  lights,
  shadesClosed,
  quality,
}: LoftLightingProps) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const windowFillRef = useRef<THREE.PointLight>(null);
  const lightLivingRef = useRef<THREE.PointLight>(null);
  const lightKitchenBarRef = useRef<THREE.PointLight>(null);
  const lightKitchenCounterRef = useRef<THREE.PointLight>(null);
  const lightMezzRef = useRef<THREE.PointLight>(null);
  const lightBathRef = useRef<THREE.PointLight>(null);
  const sunDirRef = useRef(
    new THREE.Vector3(...MOOD_MAP[mood].sunPosition).normalize()
  );
  const shadowScratch = useMemo(
    () => ({ view: new THREE.Matrix4(), corner: new THREE.Vector3() }),
    []
  );

  const targets = useMemo(() => {
    const m = MOOD_MAP[mood];
    const sky = SKY_PRESETS[mood];
    // Closing motorized window shades smoothly dims exterior daylight & window fill
    const shadeFactor = 1 - 0.82 * Math.max(0, Math.min(1, shadesClosed / 100));
    // "perf" renders without shadow maps or AO, so an unshadowed high-contrast
    // sun would wash through walls: soften it and lift the fill instead.
    const unshadowed = quality === "perf";
    return {
      ambient: new THREE.Color(m.ambientColor),
      ambientIntensity:
        m.ambientIntensity * (0.45 + 0.55 * shadeFactor) * (unshadowed ? 2.4 : 1),
      hemiSky: new THREE.Color(m.hemiSky),
      hemiGround: new THREE.Color(m.hemiGround),
      hemiIntensity:
        m.hemiIntensity * (0.5 + 0.5 * shadeFactor) * (unshadowed ? 1.8 : 1),
      sun: new THREE.Color(m.sunColor),
      sunIntensity: m.sunIntensity * shadeFactor * (unshadowed ? 0.24 : 1),
      // Mood sunPosition is treated as a direction toward the sun.
      sunDir: new THREE.Vector3(...m.sunPosition).normalize(),
      practical: new THREE.Color(m.practicalColor),
      windowFillColor: new THREE.Color(
        mood === "night" ? "#5a86d6" : sky.horizon
      ),
      // Kept low in day/golden: the baked window Lightformers now carry the
      // sky fill, so this only adds a soft cool/warm lift near the North window.
      windowFillIntensity:
        (mood === "golden" ? 0.9 : mood === "day" ? 0.55 : 1.05) *
        (0.2 + 0.8 * shadeFactor),
      cfg: m,
    };
  }, [mood, shadesClosed, quality]);

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-3.2 * Math.min(delta, 0.05));

    if (ambientRef.current) {
      ambientRef.current.color.lerp(targets.ambient, t);
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        targets.ambientIntensity,
        t
      );
    }

    if (hemiRef.current) {
      hemiRef.current.color.lerp(targets.hemiSky, t);
      hemiRef.current.groundColor.lerp(targets.hemiGround, t);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        targets.hemiIntensity,
        t
      );
    }

    if (sunRef.current) {
      sunRef.current.color.lerp(targets.sun, t);
      sunRef.current.intensity = THREE.MathUtils.lerp(
        sunRef.current.intensity,
        targets.sunIntensity,
        t
      );
      const sun = sunRef.current;
      sunDirRef.current.lerp(targets.sunDir, t).normalize();
      sun.position
        .copy(LOFT_SHADOW_CENTER)
        .addScaledVector(sunDirRef.current, SUN_DISTANCE);
      if (!sun.target.position.equals(LOFT_SHADOW_CENTER)) {
        sun.target.position.copy(LOFT_SHADOW_CENTER);
      }
      sun.target.updateMatrixWorld();
      if (sun.castShadow) {
        fitSunShadowFrustum(sun, shadowScratch.view, shadowScratch.corner);
      }
    }

    if (windowFillRef.current) {
      windowFillRef.current.color.lerp(targets.windowFillColor, t);
      windowFillRef.current.intensity = THREE.MathUtils.lerp(
        windowFillRef.current.intensity,
        targets.windowFillIntensity,
        t
      );
    }

    const practicals = [
      { ref: lightLivingRef, mult: (lights.living / 100) * 1.0 },
      { ref: lightKitchenBarRef, mult: (lights.kitchen / 100) * 1.05 },
      { ref: lightKitchenCounterRef, mult: (lights.kitchen / 100) * 0.9 },
      { ref: lightMezzRef, mult: (lights.mezzanine / 100) * 0.85 },
      { ref: lightBathRef, mult: (lights.bathroom / 100) * 0.85 },
    ];

    for (const p of practicals) {
      if (p.ref.current) {
        p.ref.current.color.lerp(targets.practical, t);
        p.ref.current.intensity = THREE.MathUtils.lerp(
          p.ref.current.intensity,
          targets.cfg.practicalIntensity * p.mult,
          t
        );
      }
    }
  });

  const initial = MOOD_MAP[mood];

  return (
    <>
      <ambientLight
        ref={ambientRef}
        color={initial.ambientColor}
        intensity={initial.ambientIntensity}
      />
      <hemisphereLight
        ref={hemiRef}
        args={[initial.hemiSky, initial.hemiGround, initial.hemiIntensity]}
      />
      {/* The ONLY shadow-casting light. Orthographic frustum hugs the loft
          interior (fitted every frame in light space) so a 2048 map gives
          ~6 mm texels: crisp window mullion shafts without acne or leaks.
          Aimed at the loft centre (0, 2.9, 0). */}
      <directionalLight
        ref={sunRef}
        position={sunWorldPosition(initial.sunPosition)}
        color={initial.sunColor}
        intensity={initial.sunIntensity}
        castShadow={quality !== "perf"}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.00018}
        shadow-normalBias={0.028}
        shadow-radius={quality === "high" ? 2 : 1.5}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-6.4}
        shadow-camera-right={6.4}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />

      {/* Soft bounce light spilling through the tall North loft window (cool twilight-blue in Midnight, warm horizon in Golden Hour) */}
      <pointLight
        ref={windowFillRef}
        position={[-1.4, 2.35, -3.75]}
        color={SKY_PRESETS[mood].horizon}
        intensity={1.2}
        distance={8.5}
        decay={1.8}
      />

      {/* Practical interior lights aligned to actual loft light fixtures */}
      <pointLight
        ref={lightLivingRef}
        position={[-1.51, 3.2, -2.72]}
        color={initial.practicalColor}
        intensity={initial.practicalIntensity}
        distance={9}
        decay={1.8}
      />
      <pointLight
        ref={lightKitchenBarRef}
        position={[2.9, 2.75, 0.26]}
        color={initial.practicalColor}
        intensity={initial.practicalIntensity}
        distance={8.5}
        decay={1.8}
      />
      <pointLight
        ref={lightKitchenCounterRef}
        position={[3.22, 3.0, -2.3]}
        color={initial.practicalColor}
        intensity={initial.practicalIntensity * 0.9}
        distance={8}
        decay={1.8}
      />
      <pointLight
        ref={lightMezzRef}
        position={[-1.75, 4.15, 1.35]}
        color={initial.practicalColor}
        intensity={initial.practicalIntensity * 0.85}
        distance={7.5}
        decay={1.8}
      />
      {/* Warm bathroom ceiling light under CeilingLightA so the open bathroom interior is clearly lit */}
      <pointLight
        ref={lightBathRef}
        position={[-2.91, 2.7, 3.05]}
        color="#ffe4c4"
        intensity={mood === "night" ? 1.85 : 1.35}
        distance={5.5}
        decay={1.8}
      />

      {/* Baked "GI" probe: window-aligned Lightformers rendered ONCE into a
          cube map (frames={1}; re-baked only when mood/lighting props change,
          never per frame). Bright cool sky panels at the East + North window
          walls, a warm sun-patch / wood-floor bounce from below, dim warm brick
          walls and a dark concrete ceiling, so brick, concrete and black steel
          pick up directional bounce light instead of a flat wash. */}
      <Environment
        resolution={256}
        frames={1}
        environmentIntensity={initial.envIntensity}
      >
        {/* Dark board-formed concrete ceiling (reference ceilings read dark, not sky-lit) */}
        <Lightformer
          form="rect"
          intensity={mood === "night" ? 0.18 : 0.32}
          color={mood === "night" ? "#36476a" : "#c9c4bc"}
          position={[0, 6.5, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[12, 12, 1]}
        />
        {/* Tall North window wall — cool open skylight */}
        <Lightformer
          form="rect"
          intensity={mood === "night" ? 0.7 : mood === "golden" ? 2.4 : 3.6}
          color={
            mood === "golden"
              ? "#ffb57a"
              : mood === "night"
                ? "#5b82c8"
                : "#dcebff"
          }
          position={[0, 3.1, -6.2]}
          rotation={[0, 0, 0]}
          scale={[8.5, 4.6, 1]}
        />
        {/* Tall East window wall — sun side: cool sky + hot core */}
        <Lightformer
          form="rect"
          intensity={mood === "night" ? 0.65 : mood === "golden" ? 2.8 : 3.3}
          color={
            mood === "golden"
              ? "#ffa45e"
              : mood === "night"
                ? "#5278bd"
                : "#e6f0ff"
          }
          position={[6.2, 3.1, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8.5, 4.6, 1]}
        />
        {mood !== "night" && (
          <Lightformer
            form="circle"
            intensity={mood === "golden" ? 7 : 6}
            color={mood === "golden" ? "#ffb070" : "#fff4e2"}
            position={[6.0, 3.6, -2.6]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[1.6, 1.6, 1]}
          />
        )}
        {/* Warm sunlit wood-floor bounce from below (the key indirect term in the refs) */}
        <Lightformer
          form="rect"
          intensity={mood === "night" ? 0.22 : mood === "golden" ? 1.25 : 1.05}
          color={mood === "night" ? "#5a4636" : mood === "golden" ? "#d08a52" : "#c79a6c"}
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[10, 10, 1]}
        />
        {/* Dim warm brick bounce from the West + South walls */}
        <Lightformer
          form="rect"
          intensity={mood === "night" ? 0.25 : 0.42}
          color="#9a5a40"
          position={[-6, 2.4, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[8, 4.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={mood === "night" ? 0.2 : 0.34}
          color="#8a5640"
          position={[0, 2.4, 6]}
          rotation={[0, Math.PI, 0]}
          scale={[8, 4.5, 1]}
        />
      </Environment>
    </>
  );
}

function AtmosphereEffects({
  mood,
  quality,
}: {
  mood: MoodId;
  quality: QualityTier;
}) {
  if (quality === "perf") return null;
  const sky = SKY_PRESETS[mood];
  return (
    <EffectComposer multisampling={0}>
      {/* Contact occlusion: radius sized to furniture scale (sofa skirts, TV
          console, island legs, speaker stacks), half-res + depth-aware
          upsampling on both tiers to stay cheap. */}
      <N8AO
        halfRes
        depthAwareUpsampling
        aoRadius={0.7}
        distanceFalloff={0.6}
        intensity={mood === "night" ? 1.9 : 2.5}
        // Presets set sample counts: balanced 8/4, high 16/8 (both half-res;
        // high used to run full-res, so it is now cheaper than before).
        quality={quality === "high" ? "medium" : "performance"}
      />
      {/* Photographic halation only on true HDR highlights (sunlit window
          sky, Edison filaments, screens) — threshold > 1.0 keeps lit walls clean */}
      <Bloom
        mipmapBlur
        luminanceThreshold={1.08}
        luminanceSmoothing={0.22}
        intensity={sky.bloomIntensity}
        radius={0.72}
      />
      <Vignette eskil={false} offset={0.26} darkness={0.32} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}

function DollhousePins({
  telemetry,
  onSelectRoom,
}: {
  telemetry: HomeTelemetry;
  onSelectRoom: (room: RoomId) => void;
}) {
  return (
    <group>
      {DOLLHOUSE_PINS.map((pin) => {
        const roomStats = telemetry.rooms[pin.room];
        return (
          <Html
            key={pin.room}
            position={pin.position}
            center
            distanceFactor={12}
            zIndexRange={[10, 0]}
          >
            <button
              type="button"
              onClick={() => onSelectRoom(pin.room)}
              className="spatial-matte spatial-pill-btn flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap text-white/95 hover:scale-105 hover:bg-white/20"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  roomStats.activeLights > 0
                    ? "bg-amber-200/95 shadow-[0_0_8px_rgba(253,230,138,0.85)]"
                    : "bg-white/30"
                }`}
                aria-hidden="true"
              />
              <span>{pin.label}</span>
              <span className="text-[10px] text-white/55 tabular-nums">
                {roomStats.temp}°F · {roomStats.activeLights} on
              </span>
              <kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px] text-white/65">
                {pin.keyHint}
              </kbd>
            </button>
          </Html>
        );
      })}
    </group>
  );
}

function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active && progress >= 100) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[#0f1116]/75 backdrop-blur-md transition-opacity duration-500"
      role="status"
      aria-live="polite"
    >
      <div className="spatial-matte flex flex-col items-center gap-3 rounded-3xl px-8 py-6 text-center">
        <div className="text-xs font-medium tracking-[0.22em] text-white/60 uppercase">
          HaloHome Loft
        </div>
        <div className="font-mono text-2xl font-light tracking-tight text-white">
          {Math.round(progress)}%
        </div>
        <div className="h-1 w-44 overflow-hidden rounded-full bg-white/12">
          <div
            className="h-full rounded-full bg-white/85 transition-[width] duration-200 ease-out"
            style={{ width: `${Math.max(8, progress)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

interface LoftTVDisplayProps {
  home: SmartHomeState;
  telemetry: HomeTelemetry;
  onPropHover: (info: InteractivePropInfo | null) => void;
  onPropAction: (action: PropActionId) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function LoftTVDisplay({
  home,
  telemetry,
  onPropHover,
  onPropAction,
}: LoftTVDisplayProps) {
  const [photosReady, setPhotosReady] = useState(0);
  const photosRef = useRef<{
    day: HTMLImageElement | null;
    golden: HTMLImageElement | null;
    night: HTMLImageElement | null;
  }>({ day: null, golden: null, night: null });

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 696;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const sources: Array<["day" | "golden" | "night", string]> = [
      ["day", "/textures/sky_day.jpg"],
      ["golden", "/textures/sky_golden.jpg"],
      ["night", "/textures/sky_night.jpg"],
    ];
    for (const [key, src] of sources) {
      const img = new window.Image();
      img.onload = () => {
        if (cancelled) return;
        photosRef.current[key] = img;
        setPhotosReady((n) => n + 1);
      };
      img.src = src;
    }
    return () => {
      cancelled = true;
      texture.dispose();
    };
  }, [texture]);

  useEffect(() => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const { mood, tvPower, tvMode, activeScene, climate, security } = home;
    const sceneLabel =
      SMART_SCENES.find((s) => s.id === activeScene)?.label ?? "Custom";

    // TV Off — pure dark reflective OLED glass (no standby text)
    if (!tvPower) {
      ctx.fillStyle = "#030406";
      ctx.fillRect(0, 0, w, h);
      texture.needsUpdate = true;
      return;
    }

    if (tvMode === "dashboard") {
      // === HALOHOME LIVE WALL DASHBOARD ===
      const bg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.35,
        40,
        w * 0.5,
        h * 0.5,
        w * 0.72
      );
      bg.addColorStop(
        0,
        mood === "golden" ? "#1c1714" : mood === "night" ? "#111622" : "#161a21"
      );
      bg.addColorStop(1, "#08090c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
      ctx.lineWidth = 2;
      ctx.strokeRect(32, 32, w - 64, h - 64);

      // Header
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(110, 231, 183, 0.9)";
      ctx.beginPath();
      ctx.arc(76, 80, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
      ctx.font = "600 22px Inter, system-ui, sans-serif";
      ctx.fillText("HALOHOME", 98, 80);

      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.font = "400 20px Inter, system-ui, sans-serif";
      ctx.fillText(`·  ${sceneLabel.toUpperCase()} SCENE`, 234, 80);

      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.font = "500 20px 'JetBrains Mono', ui-monospace, monospace";
      ctx.fillText(MOOD_MAP[mood].label.toUpperCase(), w - 68, 80);

      // 3 Large Telemetry Tiles
      const tiles = [
        {
          label: "CLIMATE",
          value: `${climate.targetTemp}°F`,
          sub: `${climate.mode.toUpperCase()} · ${climate.humidity}% RH`,
          accent: "#f2b278",
        },
        {
          label: "LIVE POWER",
          value: `${telemetry.totalWatts} W`,
          sub: `${telemetry.activeDevices} active devices`,
          accent: "#93c5fd",
        },
        {
          label: "SECURITY",
          value: security.entryLocked ? "LOCKED" : "OPEN",
          sub: security.bathroomDoorOpen ? "Bath door open" : "All doors shut",
          accent: security.entryLocked ? "#6ee7b7" : "#fbbf24",
        },
      ];

      const tileGap = 24;
      const tileW = Math.floor((w - 136 - tileGap * 2) / 3);
      const tileH = 220;
      const tileY = 160;

      tiles.forEach((tile, i) => {
        const tx = 68 + i * (tileW + tileGap);
        drawRoundedRect(ctx, tx, tileY, tileW, tileH, 18);
        ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = tile.accent;
        ctx.font = "600 15px Inter, system-ui, sans-serif";
        ctx.fillText(tile.label, tx + 26, tileY + 42);

        ctx.fillStyle = "rgba(248, 246, 242, 0.94)";
        ctx.font = "300 56px 'JetBrains Mono', ui-monospace, monospace";
        ctx.fillText(tile.value, tx + 26, tileY + 118);

        ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
        ctx.font = "400 16px Inter, system-ui, sans-serif";
        ctx.fillText(tile.sub, tx + 26, tileY + 178);
      });

      // Bottom Zone Summary Bar
      const barY = 438;
      drawRoundedRect(ctx, 68, barY, w - 136, 178, 18);
      ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.font = "600 15px Inter, system-ui, sans-serif";
      ctx.fillText("LOFT LIGHTING ZONES", 96, barY + 38);

      const zones: Array<{ name: string; pct: number }> = [
        { name: "Living", pct: home.lights.living },
        { name: "Corner Lamp", pct: home.lights.corner },
        { name: "Kitchen", pct: home.lights.kitchen },
        { name: "Mezzanine", pct: home.lights.mezzanine },
      ];

      const zW = Math.floor((w - 192 - 48) / 4);
      zones.forEach((z, i) => {
        const zx = 96 + i * (zW + 16);
        const zy = barY + 76;
        ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
        ctx.font = "500 18px Inter, system-ui, sans-serif";
        ctx.fillText(z.name, zx, zy);

        ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
        ctx.font = "500 16px 'JetBrains Mono', ui-monospace, monospace";
        ctx.fillText(`${z.pct}%`, zx, zy + 30);

        ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
        ctx.fillRect(zx, zy + 54, zW - 12, 6);
        ctx.fillStyle =
          z.pct > 0 ? "rgba(242, 178, 120, 0.82)" : "rgba(255, 255, 255, 0.1)";
        ctx.fillRect(zx, zy + 54, ((zW - 12) * z.pct) / 100, 6);
      });

      texture.needsUpdate = true;
      return;
    }

    // === HALOHOME CINEMA OS UI ===
    ctx.fillStyle = "#090a0d";
    ctx.fillRect(0, 0, w, h);

    const heroH = Math.round(h * 0.67);
    const heroImg =
      mood === "night"
        ? photosRef.current.night ?? photosRef.current.golden
        : photosRef.current.golden ?? photosRef.current.day;

    if (heroImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, heroH);
      ctx.clip();
      ctx.globalAlpha = 0.82;
      ctx.drawImage(heroImg, w * 0.14, -24, w * 0.92, heroH + 64);
      ctx.restore();
    } else {
      const fallback = ctx.createLinearGradient(0, 0, w, heroH);
      fallback.addColorStop(0, "#090a0d");
      fallback.addColorStop(1, mood === "night" ? "#192642" : "#3a2518");
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, w, heroH);
    }

    const leftFade = ctx.createLinearGradient(0, 0, w * 0.78, 0);
    leftFade.addColorStop(0, "rgba(9, 10, 13, 0.98)");
    leftFade.addColorStop(0.42, "rgba(9, 10, 13, 0.84)");
    leftFade.addColorStop(0.72, "rgba(9, 10, 13, 0.25)");
    leftFade.addColorStop(1, "rgba(9, 10, 13, 0.08)");
    ctx.fillStyle = leftFade;
    ctx.fillRect(0, 0, w, heroH);

    const topFade = ctx.createLinearGradient(0, 0, 0, 110);
    topFade.addColorStop(0, "rgba(9, 10, 13, 0.86)");
    topFade.addColorStop(1, "rgba(9, 10, 13, 0)");
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, w, 110);

    const botFade = ctx.createLinearGradient(0, heroH - 130, 0, heroH);
    botFade.addColorStop(0, "rgba(9, 10, 13, 0)");
    botFade.addColorStop(1, "rgba(9, 10, 13, 1)");
    ctx.fillStyle = botFade;
    ctx.fillRect(0, heroH - 130, w, 130);

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle =
      mood === "golden" ? "#f2b278" : mood === "night" ? "#93b4f5" : "#e5eaf2";
    ctx.font = "700 20px Inter, system-ui, sans-serif";
    ctx.fillText("HALOHOME", 48, 44);

    const navItems = ["Cinema", "Scenes", "Climate", "Energy"];
    ctx.font = "500 17px Inter, system-ui, sans-serif";
    let navX = 204;
    navItems.forEach((item, idx) => {
      ctx.fillStyle =
        idx === 0 ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 255, 255, 0.45)";
      ctx.fillText(item, navX, 44);
      navX += ctx.measureText(item).width + 32;
    });

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.84)";
    ctx.font = "500 18px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`${climate.targetTemp}°F · ${telemetry.totalWatts}W`, w - 48, 44);

    ctx.textAlign = "left";
    ctx.fillStyle =
      mood === "golden"
        ? "rgba(245, 185, 128, 0.85)"
        : "rgba(170, 198, 245, 0.82)";
    ctx.font = "600 14px Inter, system-ui, sans-serif";
    ctx.fillText(`${sceneLabel.toUpperCase()} SCENE · LIVING STUDIO`, 48, 144);

    const heroTitle =
      mood === "night"
        ? "MIDNIGHT LOFT"
        : mood === "day"
          ? "NORDIC DAYLIGHT"
          : "BROOKLYN DUSK";

    ctx.fillStyle = "rgba(248, 246, 242, 0.95)";
    ctx.font = "700 54px Inter, system-ui, sans-serif";
    ctx.fillText(heroTitle, 48, 196);

    ctx.fillStyle = "rgba(226, 232, 240, 0.62)";
    ctx.font = "400 17px Inter, system-ui, sans-serif";
    ctx.fillText(
      "Spatial lighting, climate & ambient cinema synchronized across all 3 rooms.",
      48,
      244
    );

    drawRoundedRect(ctx, 48, 282, 134, 40, 8);
    ctx.fillStyle = "rgba(218, 214, 208, 0.88)";
    ctx.fill();
    ctx.fillStyle = "#0b0c10";
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("▶  Cinema", 48 + 67, 303);

    drawRoundedRect(ctx, 196, 282, 162, 40, 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.fillText("Home Dashboard", 196 + 81, 303);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
    ctx.font = "600 16px Inter, system-ui, sans-serif";
    ctx.fillText("Smart Scenes", 48, heroH + 14);

    const cards = [
      { title: "Morning", sub: "Daylight + Brew", img: photosRef.current.day, sx: 0.05, tint: "rgba(180,202,228,0.12)" },
      { title: "Work", sub: "Balanced Loft", img: photosRef.current.day, sx: 0.35, tint: "rgba(160,192,225,0.12)" },
      { title: "Cinema", sub: "Midnight Dim", img: photosRef.current.night, sx: 0.2, tint: "rgba(92,138,225,0.15)" },
      { title: "Hosting", sub: "Golden Hour", img: photosRef.current.golden, sx: 0.1, tint: "rgba(242,157,94,0.14)" },
      { title: "Goodnight", sub: "Secured & Low", img: photosRef.current.night, sx: 0.55, tint: "rgba(110,145,230,0.16)" },
    ];

    const cardGap = 16;
    const cardW = Math.floor((w - 96 - cardGap * 4) / 5);
    const cardH = 148;
    const cardY = heroH + 36;

    cards.forEach((card, i) => {
      const cx = 48 + i * (cardW + cardGap);
      ctx.save();
      drawRoundedRect(ctx, cx, cardY, cardW, cardH, 10);
      ctx.clip();

      if (card.img) {
        const cropW = card.img.width * 0.48;
        const cropX = card.img.width * card.sx;
        ctx.drawImage(
          card.img,
          cropX,
          card.img.height * 0.12,
          cropW,
          card.img.height * 0.72,
          cx,
          cardY,
          cardW,
          cardH
        );
      } else {
        ctx.fillStyle = "#161922";
        ctx.fillRect(cx, cardY, cardW, cardH);
      }

      ctx.fillStyle = card.tint;
      ctx.fillRect(cx, cardY, cardW, cardH);

      const scrim = ctx.createLinearGradient(cx, cardY + 30, cx, cardY + cardH);
      scrim.addColorStop(0, "rgba(8, 9, 12, 0.12)");
      scrim.addColorStop(1, "rgba(8, 9, 12, 0.92)");
      ctx.fillStyle = scrim;
      ctx.fillRect(cx, cardY, cardW, cardH);

      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.font = "600 14px Inter, system-ui, sans-serif";
      ctx.fillText(card.title, cx + 12, cardY + cardH - 32);

      ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
      ctx.font = "400 11px Inter, system-ui, sans-serif";
      ctx.fillText(card.sub, cx + 12, cardY + cardH - 14);

      ctx.restore();

      drawRoundedRect(ctx, cx, cardY, cardW, cardH, 10);
      const isCardActive = card.title.toLowerCase() === activeScene;
      ctx.strokeStyle = isCardActive
        ? "rgba(255, 255, 255, 0.42)"
        : "rgba(255, 255, 255, 0.10)";
      ctx.lineWidth = isCardActive ? 1.5 : 1;
      ctx.stroke();
    });

    texture.needsUpdate = true;
  }, [canvas, texture, home, telemetry, photosReady]);

  return (
    <mesh
      position={[-4.531, 1.298, -2.617]}
      rotation={[0, Math.PI / 2, 0]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("tv");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "tv",
          label: "Smart OLED TV",
          hint: !home.tvPower
            ? "Power on TV"
            : home.tvMode === "dashboard"
              ? "Switch to Cinema OS"
              : "Switch to Home Dashboard",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "tv",
          label: "Smart OLED TV",
          hint: !home.tvPower
            ? "Power on TV"
            : home.tvMode === "dashboard"
              ? "Switch to Cinema OS"
              : "Switch to Home Dashboard",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      <planeGeometry args={[1.268, 0.862]} />
      {home.tvPower ? (
        <meshBasicMaterial map={texture} toneMapped={true} />
      ) : (
        <meshStandardMaterial
          color="#040507"
          roughness={0.08}
          metalness={0.22}
          envMapIntensity={1.15}
        />
      )}
    </mesh>
  );
}

const LED_STRIP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LED_STRIP_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform vec2 uHalfSize;
  uniform float uSoftness;

  varying vec2 vUv;

  void main() {
    // Centered coordinates in [-0.5, 0.5]
    vec2 p = vUv - 0.5;
    // Signed distance to a rounded inner rectangle (emulates an even LED strip perimeter)
    vec2 q = abs(p) - uHalfSize;
    float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);

    // Smooth exponential falloff outside the rectangle with zero circular bulb hotspots
    float glow = exp(-max(dist, 0.0) * uSoftness);
    // Gentle edge fade so the quad borders are completely invisible
    float edgeFade =
      smoothstep(0.0, 0.16, vUv.x) *
      smoothstep(1.0, 0.84, vUv.x) *
      smoothstep(0.0, 0.16, vUv.y) *
      smoothstep(1.0, 0.84, vUv.y);

    float alpha = glow * edgeFade * uIntensity;
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;

/**
 * Zero-lag diffused linear LED bias strip behind LargeTVA + subtle under-console cove strip.
 * Uses 2-triangle additive SDF shaders instead of close-range point lights (no round bulb hotspots, zero GPU lag).
 */
function TVBiasBacklight({
  mood,
  level,
}: {
  mood: MoodId;
  level: number;
}) {
  const tvMatRef = useRef<THREE.ShaderMaterial>(null);
  const consoleMatRef = useRef<THREE.ShaderMaterial>(null);

  const tvUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color("#f0a464") },
      uIntensity: { value: 0.14 },
      uHalfSize: { value: new THREE.Vector2(0.28, 0.25) },
      uSoftness: { value: 11.5 },
    }),
    []
  );

  const consoleUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color("#eda060") },
      uIntensity: { value: 0.1 },
      uHalfSize: { value: new THREE.Vector2(0.36, 0.04) },
      uSoftness: { value: 13.0 },
    }),
    []
  );

  const targets = useMemo(() => {
    const scale = Math.max(0, Math.min(1, level / 100));
    if (mood === "night") {
      return {
        color: new THREE.Color("#f0a05c"),
        tvIntensity: 0.44 * scale,
        consoleIntensity: 0.3 * scale,
      };
    }
    if (mood === "golden") {
      return {
        color: new THREE.Color("#f2a868"),
        tvIntensity: 0.34 * scale,
        consoleIntensity: 0.22 * scale,
      };
    }
    return {
      color: new THREE.Color("#f5dec4"),
      tvIntensity: 0.14 * scale,
      consoleIntensity: 0.09 * scale,
    };
  }, [mood, level]);

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-3.2 * Math.min(delta, 0.05));
    if (tvMatRef.current) {
      tvMatRef.current.uniforms.uColor.value.lerp(targets.color, t);
      tvMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.lerp(
        tvMatRef.current.uniforms.uIntensity.value,
        targets.tvIntensity,
        t
      );
    }
    if (consoleMatRef.current) {
      consoleMatRef.current.uniforms.uColor.value.lerp(targets.color, t);
      consoleMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.lerp(
        consoleMatRef.current.uniforms.uIntensity.value,
        targets.consoleIntensity,
        t
      );
    }
  });

  return (
    <group>
      {/* Evenly diffused linear LED perimeter halo tucked flush against the brick wall behind LargeTVA */}
      <mesh position={[-4.598, 1.298, -2.617]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.05, 1.48]} />
        <shaderMaterial
          ref={tvMatRef}
          vertexShader={LED_STRIP_VERTEX}
          fragmentShader={LED_STRIP_FRAGMENT}
          uniforms={tvUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Subtle warm linear LED strip glow behind the TV media console */}
      <mesh position={[-4.598, 0.46, -2.612]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.35, 0.48]} />
        <shaderMaterial
          ref={consoleMatRef}
          vertexShader={LED_STRIP_VERTEX}
          fragmentShader={LED_STRIP_FRAGMENT}
          uniforms={consoleUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

/**
 * Mid-century minimalist matte-black floor lamp with warm translucent cream-linen drum shade,
 * tucked squarely into the Living Studio brick corner (clickable to toggle on/off).
 */
function CornerFloorLamp({
  mood,
  level,
  onPropHover,
  onPropAction,
}: {
  mood: MoodId;
  level: number;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const shadeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const isOn = level > 0;
  const scale = Math.max(0, Math.min(1, level / 100));

  const targets = useMemo(() => {
    if (!isOn) {
      return {
        shadeEmissive: 0.02,
        bulbEmissive: 0.02,
        lightIntensity: 0,
      };
    }
    if (mood === "night") {
      return {
        shadeEmissive: 0.2 + 0.9 * scale,
        bulbEmissive: 0.4 + 1.8 * scale,
        lightIntensity: 2.35 * scale,
      };
    }
    if (mood === "golden") {
      return {
        shadeEmissive: 0.18 + 0.72 * scale,
        bulbEmissive: 0.35 + 1.45 * scale,
        lightIntensity: 1.65 * scale,
      };
    }
    return {
      shadeEmissive: 0.12 + 0.35 * scale,
      bulbEmissive: 0.25 + 0.75 * scale,
      lightIntensity: 0.75 * scale,
    };
  }, [mood, isOn, scale]);

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-4.0 * Math.min(delta, 0.05));
    if (shadeMatRef.current) {
      shadeMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        shadeMatRef.current.emissiveIntensity,
        targets.shadeEmissive,
        t
      );
    }
    if (bulbMatRef.current) {
      bulbMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        bulbMatRef.current.emissiveIntensity,
        targets.bulbEmissive,
        t
      );
    }
    if (lightRef.current) {
      lightRef.current.intensity = THREE.MathUtils.lerp(
        lightRef.current.intensity,
        targets.lightIntensity,
        t
      );
    }
  });

  return (
    <group
      position={[-4.32, 0, -4.04]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("lamp_corner");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "lamp_corner",
          label: "Corner Floor Lamp",
          hint: isOn ? "Turn off corner lamp" : "Turn on corner lamp",
        });
        if (typeof document !== "undefined") document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "lamp_corner",
          label: "Corner Floor Lamp",
          hint: isOn ? "Turn off corner lamp" : "Turn on corner lamp",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Weighted matte-black circular base */}
      <mesh position={[0, 0.014, 0]} receiveShadow>
        <cylinderGeometry args={[0.165, 0.175, 0.028, 28]} />
        <meshStandardMaterial color="#18191d" roughness={0.55} metalness={0.35} />
      </mesh>

      {/* Slim matte-black vertical stem */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.014, 1.4, 16]} />
        <meshStandardMaterial color="#18191d" roughness={0.45} metalness={0.45} />
      </mesh>

      {/* Brushed brass collar accent under shade */}
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.019, 0.019, 0.045, 16]} />
        <meshStandardMaterial color="#b98a52" roughness={0.32} metalness={0.78} />
      </mesh>

      {/* Inner warm frosted bulb */}
      <mesh position={[0, 1.49, 0]}>
        <sphereGeometry args={[0.042, 16, 12]} />
        <meshStandardMaterial
          ref={bulbMatRef}
          color="#fff4e0"
          emissive="#ffbd73"
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </mesh>

      {/* Warm cream-linen cylindrical drum shade (open top & bottom) */}
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.195, 0.21, 0.28, 32, 1, true]} />
        <meshStandardMaterial
          ref={shadeMatRef}
          color="#e8dcc8"
          emissive="#ffbc70"
          emissiveIntensity={0.88}
          roughness={0.86}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Subtle warm fabric trim rings on top & bottom of drum */}
      <mesh position={[0, 1.64, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.195, 0.004, 8, 32]} />
        <meshStandardMaterial color="#c8baa4" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.21, 0.004, 8, 32]} />
        <meshStandardMaterial color="#c8baa4" roughness={0.8} />
      </mesh>

      {/* Single non-shadow warm pool light illuminating brick corner, speaker & floor */}
      <pointLight
        ref={lightRef}
        position={[0.14, 1.48, 0.14]}
        color="#ffbe78"
        intensity={1.65}
        distance={6.2}
        decay={1.85}
      />
    </group>
  );
}

interface WindowBaySpec {
  id: string;
  position: [number, number, number];
  rotY: number;
  width: number;
  dropHeight: number;
}

/**
 * Exact Draco-measured window bays across WallsC (North) and WallsB (East).
 */
const WINDOW_BAYS: WindowBaySpec[] = [
  // North wall (WallsC, inner brick face z ≈ -4.32, facing +Z)
  { id: "north_living", position: [-3.148, 4.68, -4.305], rotY: 0, width: 1.38, dropHeight: 4.08 },
  { id: "north_center", position: [-0.165, 4.68, -4.305], rotY: 0, width: 1.38, dropHeight: 4.08 },
  { id: "north_kitchen_high", position: [2.993, 4.78, -4.305], rotY: 0, width: 1.88, dropHeight: 1.54 },
  // East wall (WallsB, inner brick face x ≈ 4.60, facing -X)
  { id: "east_kitchen_north", position: [4.585, 4.68, -2.858], rotY: -Math.PI / 2, width: 1.38, dropHeight: 4.08 },
  { id: "east_kitchen_center", position: [4.585, 4.68, 0.126], rotY: -Math.PI / 2, width: 1.38, dropHeight: 4.08 },
  { id: "east_entry_south", position: [4.585, 4.68, 3.11], rotY: -Math.PI / 2, width: 1.38, dropHeight: 4.08 },
];

function createWovenShadeTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#25282f";
    ctx.fillRect(0, 0, 128, 128);
    // Horizontal woven solar-fabric ribs
    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? "rgba(255,255,255,0.065)" : "rgba(0,0,0,0.16)";
      ctx.fillRect(0, y, 128, 2);
    }
    // Subtle vertical cross-weave threads
    for (let x = 0; x < 128; x += 6) {
      ctx.fillStyle = "rgba(255,255,255,0.025)";
      ctx.fillRect(x, 0, 1, 128);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function RollerShadeBay({
  bay,
  shadesClosed,
  mood,
  baseTexture,
}: {
  bay: WindowBaySpec;
  shadesClosed: number;
  mood: MoodId;
  baseTexture: THREE.CanvasTexture;
}) {
  const fabricMeshRef = useRef<THREE.Mesh>(null);
  const hemBarRef = useRef<THREE.Mesh>(null);
  const rollerCoreRef = useRef<THREE.Mesh>(null);
  const currentProgressRef = useRef(shadesClosed / 100);

  // Clone texture handle per bay so UV vertical repeat scales independently without stretching ribs
  const fabricTex = useMemo(() => {
    const t = baseTexture.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(2, bay.width * 2.2), 1);
    t.needsUpdate = true;
    return t;
  }, [baseTexture, bay.width]);

  useEffect(() => {
    return () => {
      fabricTex.dispose();
    };
  }, [fabricTex]);

  const backlitColor = useMemo(() => {
    if (mood === "golden") return new THREE.Color("#6b4a33");
    if (mood === "day") return new THREE.Color("#4f5b6b");
    return new THREE.Color("#131926");
  }, [mood]);

  const backlitIntensity = mood === "night" ? 0.08 : mood === "golden" ? 0.24 : 0.28;

  useFrame((_, delta) => {
    const target = Math.max(0, Math.min(1, shadesClosed / 100));
    const prev = currentProgressRef.current;
    // Realistic motorized blind speed (~1.4s full roll)
    const speed = 0.72 * Math.min(delta, 0.05);
    const diff = target - prev;
    const next =
      Math.abs(diff) <= speed ? target : prev + Math.sign(diff) * speed;
    currentProgressRef.current = next;

    const drop = Math.max(0.04, bay.dropHeight * next);
    const deltaDrop = (next - prev) * bay.dropHeight;

    if (fabricMeshRef.current) {
      fabricMeshRef.current.scale.y = drop;
      fabricMeshRef.current.position.y = -0.042 - drop * 0.5;
    }
    if (hemBarRef.current) {
      hemBarRef.current.position.y = -0.042 - drop;
    }
    if (rollerCoreRef.current && Math.abs(deltaDrop) > 0.00005) {
      // Spin the cylindrical roller core realistically as fabric unrolls
      rollerCoreRef.current.rotation.x += deltaDrop * 18;
    }

    // Keep horizontal woven ribs true-to-scale as the blind lengthens
    fabricTex.repeat.y = Math.max(0.5, drop * 3.8);
  });

  return (
    <group position={bay.position} rotation={[0, bay.rotY, 0]}>
      {/* Matte-black extruded aluminum cassette valance */}
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[bay.width + 0.08, 0.082, 0.072]} />
        <meshStandardMaterial color="#17191d" roughness={0.42} metalness={0.55} />
      </mesh>
      {/* Left & Right machined end-caps */}
      <mesh position={[-(bay.width * 0.5 + 0.042), 0, 0.02]}>
        <boxGeometry args={[0.016, 0.088, 0.078]} />
        <meshStandardMaterial color="#121418" roughness={0.35} metalness={0.65} />
      </mesh>
      <mesh position={[bay.width * 0.5 + 0.042, 0, 0.02]}>
        <boxGeometry args={[0.016, 0.088, 0.078]} />
        <meshStandardMaterial color="#121418" roughness={0.35} metalness={0.65} />
      </mesh>

      {/* Spinning cylindrical roller tube visible along the underside of the cassette */}
      <mesh
        ref={rollerCoreRef}
        position={[0, -0.032, 0.016]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.024, 0.024, bay.width + 0.02, 16]} />
        <meshStandardMaterial
          map={baseTexture}
          color="#262930"
          roughness={0.85}
          metalness={0.05}
        />
      </mesh>

      {/* Unrolling woven charcoal-graphite roller shade fabric */}
      <mesh ref={fabricMeshRef} position={[0, -0.06, 0.006]} receiveShadow>
        <planeGeometry args={[bay.width, 1]} />
        <meshStandardMaterial
          map={fabricTex}
          color="#2b2f37"
          emissive={backlitColor}
          emissiveIntensity={backlitIntensity}
          roughness={0.88}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Weighted satin-silver / matte-charcoal bottom hem bar */}
      <mesh
        ref={hemBarRef}
        position={[0, -0.08, 0.008]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.013, 0.013, bay.width + 0.01, 14]} />
        <meshStandardMaterial color="#cfd3da" roughness={0.34} metalness={0.62} />
      </mesh>
    </group>
  );
}

function MotorizedWindowShades({
  shadesClosed,
  mood,
}: {
  shadesClosed: number;
  mood: MoodId;
}) {
  const baseTexture = useMemo(() => createWovenShadeTexture(), []);

  useEffect(() => {
    return () => {
      baseTexture.dispose();
    };
  }, [baseTexture]);

  return (
    <group>
      {WINDOW_BAYS.map((bay) => (
        <RollerShadeBay
          key={bay.id}
          bay={bay}
          shadesClosed={shadesClosed}
          mood={mood}
          baseTexture={baseTexture}
        />
      ))}
    </group>
  );
}

/**
 * Wall-mounted RF Smart Shades Remote mounted on the red-brick wall right beside
 * the Living Studio tall loft window, with live backlit LCD percentage display.
 */
function SmartShadesRemote({
  shadesClosed,
  onPropHover,
  onPropAction,
}: {
  shadesClosed: number;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 640;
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

    // Clean satin matte-white remote shell
    ctx.fillStyle = "#eceef2";
    ctx.fillRect(0, 0, w, h);

    // Subtle inset edge
    ctx.strokeStyle = "rgba(0, 0, 0, 0.09)";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Backlit sage-green LCD screen at top (inspired by user's RF remote reference)
    drawRoundedRect(ctx, 26, 30, w - 52, 134, 14);
    ctx.fillStyle = "#a9d6ad";
    ctx.fill();
    ctx.strokeStyle = "#2b3036";
    ctx.lineWidth = 6;
    ctx.stroke();

    // LCD live percentage readout
    ctx.fillStyle = "#172019";
    ctx.font = "700 62px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${shadesClosed}%`, w * 0.5 - 6, 98);

    // Tiny RF signal arcs in top-right of LCD
    ctx.strokeStyle = "#172019";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w - 56, 66, 9, -Math.PI * 0.75, -Math.PI * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w - 56, 66, 15, -Math.PI * 0.75, -Math.PI * 0.15);
    ctx.stroke();

    // Tactile engraved horizontal button dividers (Up / Stop / Down / Channel)
    ctx.strokeStyle = "rgba(30, 35, 42, 0.18)";
    ctx.lineWidth = 3;
    const rows = [208, 294, 380, 466, 552];
    rows.forEach((ry) => {
      ctx.beginPath();
      ctx.moveTo(22, ry);
      ctx.lineTo(w - 22, ry);
      ctx.stroke();
    });
    // Vertical split in bottom row
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 466);
    ctx.lineTo(w * 0.5, 552);
    ctx.stroke();

    // Button glyphs: Up chevron, Stop bar, Down chevron, < and >
    ctx.strokeStyle = "#3c424d";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Up chevron
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 16, 258);
    ctx.lineTo(w * 0.5, 242);
    ctx.lineTo(w * 0.5 + 16, 258);
    ctx.stroke();

    // Stop bar
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 16, 337);
    ctx.lineTo(w * 0.5 + 16, 337);
    ctx.stroke();

    // Down chevron
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 16, 416);
    ctx.lineTo(w * 0.5, 432);
    ctx.lineTo(w * 0.5 + 16, 416);
    ctx.stroke();

    // Left / Right channel chevrons
    ctx.beginPath();
    ctx.moveTo(w * 0.28 + 8, 498);
    ctx.lineTo(w * 0.28 - 6, 510);
    ctx.lineTo(w * 0.28 + 8, 522);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w * 0.72 - 8, 498);
    ctx.lineTo(w * 0.72 + 6, 510);
    ctx.lineTo(w * 0.72 - 8, 522);
    ctx.stroke();

    // Tiny HALOHOME wordmark at bottom
    ctx.fillStyle = "rgba(40, 46, 56, 0.45)";
    ctx.font = "600 16px Inter, system-ui, sans-serif";
    ctx.fillText("HALOHOME", w * 0.5, 594);

    texture.needsUpdate = true;
  }, [canvas, texture, shadesClosed]);

  return (
    <group
      position={[-2.2, 1.32, -4.305]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("shades_remote");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "shades_remote",
          label: "Smart Shades Remote",
          hint: "Cycle shades (0% → 50% → 100%)",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "shades_remote",
          label: "Smart Shades Remote",
          hint: "Cycle shades (0% → 50% → 100%)",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Matte-black magnetic wall mount cradle */}
      <mesh position={[0, 0, 0.005]} castShadow>
        <boxGeometry args={[0.092, 0.222, 0.012]} />
        <meshStandardMaterial color="#181a1f" roughness={0.48} metalness={0.45} />
      </mesh>
      {/* Satin-white slim RF remote body */}
      <mesh position={[0, 0.002, 0.016]} castShadow>
        <boxGeometry args={[0.078, 0.204, 0.016]} />
        <meshStandardMaterial color="#eceef2" roughness={0.38} metalness={0.08} />
      </mesh>
      {/* Live LCD & tactile button faceplate */}
      <mesh position={[0, 0.002, 0.025]}>
        <planeGeometry args={[0.074, 0.196]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.28}
          roughness={0.35}
          metalness={0.05}
        />
      </mesh>
    </group>
  );
}

/**
 * Nest-inspired circular brushed-steel Smart Wall Thermostat mounted on the East brick pillar
 * between the white Refrigerator and Kitchen window Bay 1, with live circular OLED display.
 */
function SmartWallThermostat({
  home,
  onPropHover,
  onPropAction,
}: {
  home: SmartHomeState;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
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
    const cx = w * 0.5;
    const cy = h * 0.5;
    const { targetTemp, mode, humidity } = home.climate;

    // Color-coded circular OLED dial background
    const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, w * 0.5);
    if (mode === "heat") {
      grad.addColorStop(0, "#4a220e");
      grad.addColorStop(0.75, "#221008");
      grad.addColorStop(1, "#0b0706");
    } else if (mode === "cool") {
      grad.addColorStop(0, "#12325c");
      grad.addColorStop(0.75, "#0a1930");
      grad.addColorStop(1, "#060a12");
    } else {
      grad.addColorStop(0, "#123026");
      grad.addColorStop(0.75, "#0a1915");
      grad.addColorStop(1, "#070b0a");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle perimeter radial tick marks (64°F to 78°F sweep)
    const startAng = Math.PI * 0.78;
    const endAng = Math.PI * 2.22;
    const normTemp = Math.max(0, Math.min(1, (targetTemp - 64) / 14));
    const activeAng = startAng + (endAng - startAng) * normTemp;
    const accent =
      mode === "heat" ? "#ff9e52" : mode === "cool" ? "#60a5fa" : "#6ee7b7";

    const tickCount = 36;
    for (let i = 0; i <= tickCount; i++) {
      const a = startAng + ((endAng - startAng) * i) / tickCount;
      const isLit = a <= activeAng + 0.02;
      const rIn = i % 6 === 0 ? 186 : 196;
      const rOut = 216;
      ctx.strokeStyle = isLit ? accent : "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = isLit ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }

    // Glowing active temp indicator dot on the dial ring
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(activeAng) * 204,
      cy + Math.sin(activeAng) * 204,
      8,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Mode header
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent;
    ctx.font = "600 28px Inter, system-ui, sans-serif";
    ctx.fillText(
      mode === "heat" ? "HEATING" : mode === "cool" ? "COOLING" : "ECO LEAF",
      cx,
      cy - 92
    );

    // Large crisp temperature readout
    ctx.fillStyle = "rgba(250, 250, 252, 0.96)";
    ctx.font = "300 156px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`${targetTemp}°`, cx + 10, cy + 8);

    // Humidity + HaloHome mark
    ctx.fillStyle = "rgba(255, 255, 255, 0.56)";
    ctx.font = "500 24px Inter, system-ui, sans-serif";
    ctx.fillText(`${humidity}% RH`, cx, cy + 104);

    ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
    ctx.font = "600 18px Inter, system-ui, sans-serif";
    ctx.fillText("HALO", cx, cy + 148);

    texture.needsUpdate = true;
  }, [canvas, texture, home.climate]);

  return (
    <group
      position={[4.595, 1.44, -0.88]}
      rotation={[0, -Math.PI / 2, 0]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("thermostat");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "thermostat",
          label: "Smart Wall Thermostat",
          hint: "Click to cycle Eco / Cool / Heat",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "thermostat",
          label: "Smart Wall Thermostat",
          hint: "Click to cycle Eco / Cool / Heat",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Matte-black wall mounting base plate */}
      <mesh position={[0, 0, 0.005]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.064, 0.068, 0.01, 32]} />
        <meshStandardMaterial color="#16181d" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Brushed dark-steel circular knurled outer dial */}
      <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.062, 0.064, 0.028, 36]} />
        <meshStandardMaterial color="#3c424d" roughness={0.26} metalness={0.84} />
      </mesh>

      {/* Chamfered glossy black glass front bezel ring */}
      <mesh position={[0, 0, 0.034]}>
        <ringGeometry args={[0.049, 0.06, 36]} />
        <meshStandardMaterial color="#0b0c10" roughness={0.14} metalness={0.35} />
      </mesh>

      {/* Live circular OLED screen */}
      <mesh position={[0, 0, 0.035]}>
        <circleGeometry args={[0.05, 36]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.62}
          roughness={0.18}
          metalness={0.08}
        />
      </mesh>
    </group>
  );
}

const ROOMBA_DOCK_POS: [number, number, number] = [-2.98, 0, -4.16];
const ROOMBA_PARKED_POS: [number, number, number] = [-2.98, 0, -3.96];
const ROOMBA_WAYPOINTS: Array<[number, number]> = [
  [-2.98, -3.42],
  [-3.35, -2.55],
  [-3.35, -1.48],
  [-2.78, -1.68],
  [-2.78, -3.32],
];

/**
 * Halo Bot S9 Smart Robot Vacuum + Self-Emptying Charging Dock tucked cleanly
 * against the baseboard beneath the Living Studio window, with smooth autonomous floor patrol.
 */
function HaloRoomba({
  cleaning,
  onPropHover,
  onPropAction,
}: {
  cleaning: boolean;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const botRef = useRef<THREE.Group>(null);
  const brushRef = useRef<THREE.Group>(null);
  const lidarRef = useRef<THREE.Mesh>(null);
  const waypointIdxRef = useRef(0);
  const posRef = useRef(new THREE.Vector3(...ROOMBA_PARKED_POS));
  const headingRef = useRef(0);
  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const bot = botRef.current;
    if (!bot) return;

    if (cleaning && !reducedMotion) {
      const [tx, tz] = ROOMBA_WAYPOINTS[waypointIdxRef.current];
      const dx = tx - posRef.current.x;
      const dz = tz - posRef.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.08) {
        waypointIdxRef.current =
          (waypointIdxRef.current + 1) % ROOMBA_WAYPOINTS.length;
      } else {
        const speed = 0.42; // Calm realistic robot vacuum cruise speed (m/s)
        const step = Math.min(dist, speed * dt);
        posRef.current.x += (dx / dist) * step;
        posRef.current.z += (dz / dist) * step;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - headingRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        headingRef.current += diff * Math.min(1, dt * 4.5);
      }

      if (brushRef.current) {
        brushRef.current.rotation.y += dt * 11;
      }
      if (lidarRef.current) {
        lidarRef.current.rotation.y += dt * 6;
      }
    } else {
      // Smoothly return home and park neatly on the charging dock
      const dx = ROOMBA_PARKED_POS[0] - posRef.current.x;
      const dz = ROOMBA_PARKED_POS[2] - posRef.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.015) {
        const speed = 0.55;
        const step = Math.min(dist, speed * dt);
        posRef.current.x += (dx / dist) * step;
        posRef.current.z += (dz / dist) * step;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - headingRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        headingRef.current += diff * Math.min(1, dt * 5);
      } else {
        posRef.current.set(...ROOMBA_PARKED_POS);
        // Face cleanly outward (+Z) when docked
        let diff = 0 - headingRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        headingRef.current += diff * Math.min(1, dt * 4);
      }
    }

    bot.position.copy(posRef.current);
    bot.rotation.y = headingRef.current;
  });

  const bindEvents = {
    onClick: (e: { delta: number; stopPropagation: () => void }) => {
      if (e.delta > 5) return;
      e.stopPropagation();
      onPropAction("roomba");
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onPropHover({
        action: "roomba",
        label: "Halo Bot S9 Vacuum",
        hint: cleaning ? "Click to return to dock" : "Click to start cleaning",
      });
      if (typeof document !== "undefined")
        document.body.style.cursor = "pointer";
    },
    onPointerMove: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onPropHover({
        action: "roomba",
        label: "Halo Bot S9 Vacuum",
        hint: cleaning ? "Click to return to dock" : "Click to start cleaning",
      });
    },
    onPointerOut: () => {
      onPropHover(null);
      if (typeof document !== "undefined") document.body.style.cursor = "auto";
    },
  };

  return (
    <group>
      {/* Self-Emptying Charging Dock tucked flush against North baseboard */}
      <group position={ROOMBA_DOCK_POS} {...bindEvents}>
        {/* Floor charging ramp tray */}
        <mesh position={[0, 0.008, 0.14]} receiveShadow>
          <boxGeometry args={[0.34, 0.016, 0.34]} />
          <meshStandardMaterial color="#181a1f" roughness={0.55} metalness={0.35} />
        </mesh>
        {/* Auto-empty vertical matte-charcoal canister tower */}
        <mesh position={[0, 0.175, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.34, 0.16]} />
          <meshStandardMaterial color="#1c1f25" roughness={0.46} metalness={0.32} />
        </mesh>
        {/* Brushed top lid */}
        <mesh position={[0, 0.348, -0.02]}>
          <boxGeometry args={[0.244, 0.014, 0.164]} />
          <meshStandardMaterial color="#2a2e37" roughness={0.32} metalness={0.55} />
        </mesh>
        {/* Subtle glowing status LED bar on dock front */}
        <mesh position={[0, 0.29, 0.062]}>
          <boxGeometry args={[0.07, 0.007, 0.004]} />
          <meshStandardMaterial
            color={cleaning ? "#ffb163" : "#6ee7b7"}
            emissive={cleaning ? "#ff9e52" : "#34d399"}
            emissiveIntensity={1.35}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Animated Halo Bot S9 Robot Vacuum */}
      <group ref={botRef} position={ROOMBA_PARKED_POS} {...bindEvents}>
        {/* Main cylindrical matte-black body */}
        <mesh position={[0, 0.044, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.165, 0.168, 0.072, 32]} />
          <meshStandardMaterial color="#181a20" roughness={0.36} metalness={0.45} />
        </mesh>
        {/* Brushed dark-titanium top plate */}
        <mesh position={[0, 0.081, 0]}>
          <cylinderGeometry args={[0.152, 0.158, 0.008, 32]} />
          <meshStandardMaterial color="#2a2f38" roughness={0.28} metalness={0.72} />
        </mesh>
        {/* Front rubberized bumper arc */}
        <mesh position={[0, 0.04, 0.008]}>
          <cylinderGeometry args={[0.168, 0.168, 0.048, 28, 1, true, -Math.PI * 0.45, Math.PI * 0.9]} />
          <meshStandardMaterial color="#111317" roughness={0.62} metalness={0.2} />
        </mesh>
        {/* Glowing top circular status LED ring */}
        <mesh position={[0, 0.086, 0.068]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.017, 0.023, 24]} />
          <meshStandardMaterial
            color={cleaning ? "#ffbb73" : "#6ee7b7"}
            emissive={cleaning ? "#ff9e52" : "#34d399"}
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
        {/* LiDAR Navigation Turret */}
        <mesh ref={lidarRef} position={[0, 0.098, -0.022]} castShadow>
          <cylinderGeometry args={[0.046, 0.048, 0.028, 24]} />
          <meshStandardMaterial color="#232730" roughness={0.28} metalness={0.68} />
        </mesh>
        {/* Spinning 3-arm side sweeper brush peeking out front-right */}
        <group ref={brushRef} position={[0.12, 0.012, 0.11]}>
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
            <mesh key={i} rotation={[0, ang, 0]} position={[0, 0, 0]}>
              <boxGeometry args={[0.005, 0.004, 0.11]} />
              <meshStandardMaterial color="#3c434f" roughness={0.7} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

function createMistPuffTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46);
    g.addColorStop(0, "rgba(235, 246, 255, 0.85)");
    g.addColorStop(0.35, "rgba(220, 238, 255, 0.45)");
    g.addColorStop(0.72, "rgba(205, 228, 252, 0.14)");
    g.addColorStop(1, "rgba(205, 228, 252, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MIST_PUFF_COUNT = 14;

/**
 * Halo Mist Smart Ultrasonic Humidifier resting flush on Mezzanine NightstandB
 * beside the water glass, with a silky rising cool-mist plume animation.
 */
function HaloHumidifier({
  isOn,
  onPropHover,
  onPropAction,
}: {
  isOn: boolean;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const mistTexture = useMemo(() => createMistPuffTexture(), []);
  const spriteRefs = useRef<Array<THREE.Sprite | null>>([]);
  const mistStrengthRef = useRef(isOn ? 1 : 0);
  const clockRef = useRef(0);
  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const puffSeeds = useMemo(
    () =>
      Array.from({ length: MIST_PUFF_COUNT }, (_, i) => ({
        phase: i / MIST_PUFF_COUNT,
        driftX: (Math.sin(i * 2.7) * 0.055),
        driftZ: (Math.cos(i * 1.9) * 0.055),
        swirlSpeed: 1.4 + (i % 4) * 0.35,
      })),
    []
  );

  useEffect(() => {
    return () => {
      mistTexture.dispose();
    };
  }, [mistTexture]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    mistStrengthRef.current = THREE.MathUtils.lerp(
      mistStrengthRef.current,
      isOn ? 1 : 0,
      1 - Math.exp(-3.5 * dt)
    );

    if (!reducedMotion) {
      clockRef.current += dt * 0.38;
    }

    const strength = mistStrengthRef.current;
    for (let i = 0; i < MIST_PUFF_COUNT; i++) {
      const sprite = spriteRefs.current[i];
      if (!sprite) continue;

      if (strength < 0.01) {
        sprite.visible = false;
        continue;
      }

      sprite.visible = true;
      const seed = puffSeeds[i];
      const life = (clockRef.current + seed.phase) % 1; // 0 -> 1 rising cycle

      // Rise smoothly from top nozzle (y = 0.205) up to 0.68m while gently swirling & expanding
      const y = 0.205 + life * 0.48;
      const swirl = Math.sin(life * Math.PI * 2 + seed.phase * 8) * 0.024 * life;
      const x = seed.driftX * life + swirl;
      const z = seed.driftZ * life + Math.cos(life * Math.PI * 2 + seed.phase * 6) * 0.018 * life;
      sprite.position.set(x, y, z);

      const scale = 0.045 + life * 0.22;
      sprite.scale.set(scale, scale * 1.15, 1);

      // Silky fade in at nozzle and soft fade out at top
      const fadeIn = Math.min(1, life * 4.5);
      const fadeOut = Math.pow(1 - life, 1.35);
      const mat = sprite.material as THREE.SpriteMaterial;
      mat.opacity = fadeIn * fadeOut * 0.42 * strength;
    }
  });

  return (
    <group
      position={[-0.58, 3.407, 1.44]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("humidifier");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "humidifier",
          label: "Halo Mist Humidifier",
          hint: isOn ? "Click to stop mist" : "Click to start cool mist",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "humidifier",
          label: "Halo Mist Humidifier",
          hint: isOn ? "Click to stop mist" : "Click to start cool mist",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Brushed-brass weighted pedestal ring */}
      <mesh position={[0, 0.008, 0]} receiveShadow>
        <cylinderGeometry args={[0.078, 0.082, 0.016, 28]} />
        <meshStandardMaterial color="#b98a52" roughness={0.34} metalness={0.76} />
      </mesh>

      {/* Glowing sky-cyan / standby LED ring right above base */}
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.0805, 0.0805, 0.006, 28]} />
        <meshStandardMaterial
          color={isOn ? "#a5e4ff" : "#555a66"}
          emissive={isOn ? "#5cc8ff" : "#22262e"}
          emissiveIntensity={isOn ? 1.55 : 0.12}
          toneMapped={false}
        />
      </mesh>

      {/* Sculptural tapered matte-ceramic body */}
      <mesh position={[0, 0.112, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.068, 0.08, 0.178, 32]} />
        <meshStandardMaterial color="#e5e0d8" roughness={0.62} metalness={0.05} />
      </mesh>

      {/* Recessed matte-charcoal top diffuser collar & nozzle */}
      <mesh position={[0, 0.202, 0]}>
        <cylinderGeometry args={[0.064, 0.068, 0.01, 28]} />
        <meshStandardMaterial color="#24272f" roughness={0.44} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.209, 0]}>
        <cylinderGeometry args={[0.018, 0.022, 0.01, 20]} />
        <meshStandardMaterial color="#121418" roughness={0.4} metalness={0.5} />
      </mesh>

      {/* Rising animated ultrasonic cool-mist wisps */}
      {puffSeeds.map((_, idx) => (
        <sprite
          key={idx}
          ref={(el) => {
            spriteRefs.current[idx] = el;
          }}
          position={[0, 0.24, 0]}
        >
          <spriteMaterial
            map={mistTexture}
            transparent
            opacity={0}
            depthWrite={false}
            color="#e8f4ff"
          />
        </sprite>
      ))}
    </group>
  );
}

function createBrushedSteelTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, "#aeb4bc");
    g.addColorStop(0.5, "#c2c7ce");
    g.addColorStop(1, "#9aa0a8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle horizontal brushed stainless micro-grain
    for (let y = 0; y < 256; y++) {
      const alpha = (Math.sin(y * 1.7) * 0.5 + 0.5) * 0.045;
      ctx.fillStyle = y % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 0.85})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * HaloHub Brushed Stainless-Steel French-Door Smart Refrigerator with 21.5" Portrait Touchscreen
 * & Recessed Water/Ice Dispenser, replacing stock RefrigeratorA in the exact Kitchen Bar footprint.
 */
function SmartRefrigerator({
  home,
  onPropHover,
  onPropAction,
}: {
  home: SmartHomeState;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const steelTex = useMemo(() => createBrushedSteelTexture(), []);
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 720;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    return () => {
      steelTex.dispose();
      texture.dispose();
    };
  }, [steelTex, texture]);

  useEffect(() => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const powerCool = home.appliances.fridgePowerCool;
    const fridgeTemp = powerCool ? 34 : 37;
    const freezerTemp = powerCool ? -2 : 0;

    // Deep dark-glass OLED touchscreen backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, powerCool ? "#0f1c2e" : "#12151c");
    bg.addColorStop(1, "#080a0e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle top glow
    const glow = ctx.createRadialGradient(w * 0.5, 90, 10, w * 0.5, 90, 210);
    glow.addColorStop(
      0,
      powerCool ? "rgba(96, 165, 250, 0.24)" : "rgba(245, 169, 107, 0.16)"
    );
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Header
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = powerCool ? "#93c5fd" : "#f5a96b";
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText("HALOHUB", 28, 42);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.font = "500 16px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`${home.climate.targetTemp}°F LOFT`, w - 28, 42);

    // Status pill
    drawRoundedRect(ctx, 28, 74, w - 56, 44, 12);
    ctx.fillStyle = powerCool
      ? "rgba(59, 130, 246, 0.24)"
      : "rgba(255, 255, 255, 0.07)";
    ctx.fill();
    ctx.strokeStyle = powerCool
      ? "rgba(147, 197, 253, 0.45)"
      : "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = powerCool ? "#dbeafe" : "rgba(255, 255, 255, 0.85)";
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.fillText(
      powerCool ? "❄  POWER COOL ACTIVE · 42W" : "●  ECO COOLING · 18W",
      w * 0.5,
      97
    );

    // Fridge & Freezer Twin Temp Tiles
    const tileY = 142;
    const tileW = (w - 72) / 2;
    const tileH = 142;

    [
      { label: "FRIDGE", temp: `${fridgeTemp}°F`, sub: "Crisper Fresh", accent: "#93c5fd" },
      { label: "FREEZER", temp: `${freezerTemp}°F`, sub: "Ice Maker On", accent: "#a5b4fc" },
    ].forEach((t, i) => {
      const tx = 28 + i * (tileW + 16);
      drawRoundedRect(ctx, tx, tileY, tileW, tileH, 16);
      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = t.accent;
      ctx.font = "600 13px Inter, system-ui, sans-serif";
      ctx.fillText(t.label, tx + 18, tileY + 30);

      ctx.fillStyle = "rgba(248, 250, 252, 0.96)";
      ctx.font = "300 44px 'JetBrains Mono', ui-monospace, monospace";
      ctx.fillText(t.temp, tx + 18, tileY + 80);

      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.font = "400 13px Inter, system-ui, sans-serif";
      ctx.fillText(t.sub, tx + 18, tileY + 118);
    });

    // Fresh Inventory List Card
    const invY = 308;
    drawRoundedRect(ctx, 28, invY, w - 56, 266, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
    ctx.font = "600 13px Inter, system-ui, sans-serif";
    ctx.fillText("SMART INVENTORY", 48, invY + 30);

    const items = [
      { name: "Oat Barista Milk", fresh: "5d left", dot: "#6ee7b7" },
      { name: "Cold Brew Carafe", fresh: "Fresh", dot: "#6ee7b7" },
      { name: "Organic Berries", fresh: "2d left", dot: "#fbbf24" },
      { name: "Sourdough & Butter", fresh: "4d left", dot: "#6ee7b7" },
      { name: "Sparkling Water", fresh: "6 cans", dot: "#93c5fd" },
    ];

    items.forEach((it, idx) => {
      const iy = invY + 72 + idx * 38;
      ctx.fillStyle = it.dot;
      ctx.beginPath();
      ctx.arc(52, iy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
      ctx.font = "500 15px Inter, system-ui, sans-serif";
      ctx.fillText(it.name, 68, iy);

      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.font = "400 13px Inter, system-ui, sans-serif";
      ctx.fillText(it.fresh, w - 48, iy);
    });

    // Bottom Water Filter & Door Seal Footer
    drawRoundedRect(ctx, 28, 598, w - 56, 92, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.font = "500 13px Inter, system-ui, sans-serif";
    ctx.fillText("WATER FILTER", 48, 626);
    ctx.textAlign = "right";
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "600 14px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText("92% GOOD", w - 48, 626);

    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(48, 652, w - 96, 6);
    ctx.fillStyle = "#6ee7b7";
    ctx.fillRect(48, 652, (w - 96) * 0.92, 6);

    texture.needsUpdate = true;
  }, [canvas, texture, home.appliances.fridgePowerCool, home.climate.targetTemp]);

  // Centered in the exact footprint of RefrigeratorA: X[3.78..4.60], Y[0..1.96], Z[-2.13..-1.25], facing -X
  return (
    <group
      position={[4.2, 0, -1.69]}
      rotation={[0, -Math.PI / 2, 0]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("fridge");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "fridge",
          label: "HaloHub Smart Fridge",
          hint: home.appliances.fridgePowerCool
            ? "Switch to Eco Cool (37°F)"
            : "Enable Power Cool (34°F)",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "fridge",
          label: "HaloHub Smart Fridge",
          hint: home.appliances.fridgePowerCool
            ? "Switch to Eco Cool (37°F)"
            : "Enable Power Cool (34°F)",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Main dark-charcoal cabinet carcass (sits flush against East brick wall at local z = -0.38) */}
      <mesh position={[0, 0.99, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[0.87, 1.94, 0.68]} />
        <meshStandardMaterial color="#2a2e36" roughness={0.45} metalness={0.55} />
      </mesh>

      {/* Levelling feet / matte-black base plinth */}
      <mesh position={[0, 0.018, 0.02]}>
        <boxGeometry args={[0.84, 0.036, 0.72]} />
        <meshStandardMaterial color="#14161a" roughness={0.65} metalness={0.3} />
      </mesh>

      {/* Bottom Freezer Pull-Out Drawer (brushed stainless steel) */}
      <mesh position={[0, 0.36, 0.32]} castShadow receiveShadow>
        <boxGeometry args={[0.875, 0.63, 0.075]} />
        <meshStandardMaterial
          map={steelTex}
          color="#c8cdd4"
          roughness={0.28}
          metalness={0.8}
          envMapIntensity={1.35}
        />
      </mesh>
      {/* Dark horizontal recessed pull-channel between freezer drawer & upper French doors */}
      <mesh position={[0, 0.695, 0.315]}>
        <boxGeometry args={[0.875, 0.036, 0.06]} />
        <meshStandardMaterial color="#17191e" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Left Upper French Door (local x = -0.222, Water & Ice Dispenser side) */}
      <mesh position={[-0.222, 1.34, 0.32]} castShadow receiveShadow>
        <boxGeometry args={[0.43, 1.24, 0.075]} />
        <meshStandardMaterial
          map={steelTex}
          color="#c8cdd4"
          roughness={0.28}
          metalness={0.8}
          envMapIntensity={1.35}
        />
      </mesh>

      {/* Right Upper French Door (local x = +0.222, 21.5" Family Hub Touchscreen side) */}
      <mesh position={[0.222, 1.34, 0.32]} castShadow receiveShadow>
        <boxGeometry args={[0.43, 1.24, 0.075]} />
        <meshStandardMaterial
          map={steelTex}
          color="#c8cdd4"
          roughness={0.28}
          metalness={0.8}
          envMapIntensity={1.35}
        />
      </mesh>

      {/* Twin Vertical Brushed-Steel French Door Handles */}
      <mesh position={[-0.038, 1.35, 0.382]} castShadow>
        <boxGeometry args={[0.02, 0.72, 0.022]} />
        <meshStandardMaterial color="#dce0e6" roughness={0.22} metalness={0.88} />
      </mesh>
      <mesh position={[0.038, 1.35, 0.382]} castShadow>
        <boxGeometry args={[0.02, 0.72, 0.022]} />
        <meshStandardMaterial color="#dce0e6" roughness={0.22} metalness={0.88} />
      </mesh>
      {/* Handle standoffs */}
      {[-0.038, 0.038].map((hx) =>
        [1.04, 1.66].map((hy) => (
          <mesh key={`${hx}-${hy}`} position={[hx, hy, 0.365]}>
            <boxGeometry args={[0.016, 0.024, 0.028]} />
            <meshStandardMaterial color="#8f96a0" roughness={0.3} metalness={0.8} />
          </mesh>
        ))
      )}

      {/* Recessed Matte-Dark Water & Ice Dispenser Alcove on Left French Door */}
      <group position={[-0.245, 1.28, 0.354]}>
        <mesh position={[0, 0, 0.004]}>
          <boxGeometry args={[0.19, 0.33, 0.018]} />
          <meshStandardMaterial color="#1f2228" roughness={0.42} metalness={0.5} />
        </mesh>
        {/* Metallic water dispenser paddle */}
        <mesh position={[0, -0.02, 0.015]}>
          <boxGeometry args={[0.075, 0.16, 0.008]} />
          <meshStandardMaterial color="#adb4be" roughness={0.25} metalness={0.82} />
        </mesh>
        {/* Subtle dispenser top LED strip */}
        <mesh position={[0, 0.12, 0.015]}>
          <boxGeometry args={[0.11, 0.01, 0.006]} />
          <meshStandardMaterial
            color="#d8ecff"
            emissive="#93c5fd"
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Gloss-Black 21.5" Portrait Smart Touchscreen Bezel & Live OLED Display on Right French Door */}
      <group position={[0.235, 1.33, 0.356]}>
        {/* Outer gloss-black glass bezel */}
        <mesh position={[0, 0, 0.004]}>
          <boxGeometry args={[0.31, 0.64, 0.012]} />
          <meshStandardMaterial color="#0c0d11" roughness={0.14} metalness={0.35} />
        </mesh>
        {/* Live Portrait Family Hub OLED Display */}
        <mesh position={[0, 0.024, 0.0115]}>
          <planeGeometry args={[0.275, 0.515]} />
          <meshBasicMaterial map={texture} toneMapped={true} />
        </mesh>
        {/* Subtle bottom speaker grille bar under touchscreen */}
        <mesh position={[0, -0.272, 0.011]}>
          <boxGeometry args={[0.24, 0.018, 0.003]} />
          <meshStandardMaterial color="#1d2026" roughness={0.55} metalness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Smart Range Hood (front touch LED speed strip + under-hood task light) and
 * Smart Induction Range & Oven (glowing ceramic induction rings, live digital OLED control bar,
 * and warm oven interior light visible through the glass oven door).
 */
function SmartRangeAndHood({
  home,
  onPropHover,
  onPropAction,
}: {
  home: SmartHomeState;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const { hoodSpeed, stoveMode } = home.appliances;
  const hoodLightRef = useRef<THREE.PointLight>(null);
  const burnerMat1Ref = useRef<THREE.MeshStandardMaterial>(null);
  const burnerMat2Ref = useRef<THREE.MeshStandardMaterial>(null);
  const ovenGlowRef = useRef<THREE.MeshStandardMaterial>(null);
  const pulseRef = useRef(0);

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 72;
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
    ctx.fillStyle = "#0a0b0f";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle =
      stoveMode === "off"
        ? "rgba(255,255,255,0.12)"
        : "rgba(255,152,82,0.48)";
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (stoveMode === "bake") {
      ctx.fillStyle = "#ffae62";
      ctx.font = "700 28px 'JetBrains Mono', ui-monospace, monospace";
      ctx.fillText("375°F · BAKE", w * 0.5, h * 0.5);
    } else if (stoveMode === "simmer") {
      ctx.fillStyle = "#ff8c52";
      ctx.font = "700 26px 'JetBrains Mono', ui-monospace, monospace";
      ctx.fillText("SIMMER · LVL 4", w * 0.5, h * 0.5);
    } else {
      ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
      ctx.font = "500 22px 'JetBrains Mono', ui-monospace, monospace";
      ctx.fillText("HALO · STANDBY", w * 0.5, h * 0.5);
    }
    texture.needsUpdate = true;
  }, [canvas, texture, stoveMode]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    pulseRef.current += dt * 2.2;
    const t = 1 - Math.exp(-4.0 * dt);

    if (hoodLightRef.current) {
      const targetHood = hoodSpeed === 2 ? 1.25 : hoodSpeed === 1 ? 0.78 : 0;
      hoodLightRef.current.intensity = THREE.MathUtils.lerp(
        hoodLightRef.current.intensity,
        targetHood,
        t
      );
    }

    const shimmer = 0.88 + 0.12 * Math.sin(pulseRef.current);
    const burnerTarget =
      stoveMode === "bake"
        ? 1.75 * shimmer
        : stoveMode === "simmer"
          ? 2.2 * shimmer
          : 0.02;

    if (burnerMat1Ref.current) {
      burnerMat1Ref.current.emissiveIntensity = THREE.MathUtils.lerp(
        burnerMat1Ref.current.emissiveIntensity,
        burnerTarget,
        t
      );
    }
    if (burnerMat2Ref.current) {
      burnerMat2Ref.current.emissiveIntensity = THREE.MathUtils.lerp(
        burnerMat2Ref.current.emissiveIntensity,
        stoveMode === "bake" ? 1.45 * shimmer : stoveMode === "simmer" ? 0.9 * shimmer : 0.02,
        t
      );
    }
    if (ovenGlowRef.current) {
      ovenGlowRef.current.opacity = THREE.MathUtils.lerp(
        ovenGlowRef.current.opacity,
        stoveMode === "bake" ? 0.42 : 0,
        t
      );
    }
  });

  return (
    <group>
      {/* === SMART RANGE HOOD OVERLAYS === */}
      <group
        position={[3.235, 1.578, -3.878]}
        onClick={(e) => {
          if (e.delta > 5) return;
          e.stopPropagation();
          onPropAction("range_hood");
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onPropHover({
            action: "range_hood",
            label: "Smart Range Hood",
            hint: "Cycle fan (Off → Low → Boost)",
          });
          if (typeof document !== "undefined")
            document.body.style.cursor = "pointer";
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          onPropHover({
            action: "range_hood",
            label: "Smart Range Hood",
            hint: "Cycle fan (Off → Low → Boost)",
          });
        }}
        onPointerOut={() => {
          onPropHover(null);
          if (typeof document !== "undefined")
            document.body.style.cursor = "auto";
        }}
      >
        {/* Front lip glass touch panel */}
        <mesh position={[0, 0, 0.002]}>
          <boxGeometry args={[0.22, 0.032, 0.006]} />
          <meshStandardMaterial color="#0d0e12" roughness={0.18} metalness={0.4} />
        </mesh>
        {/* 3 Fan-Speed LED Touch Indicators */}
        {[-0.045, 0, 0.045].map((lx, idx) => {
          const isLit =
            (hoodSpeed === 1 && idx <= 1) || (hoodSpeed === 2 && idx <= 2);
          const color = hoodSpeed === 2 ? "#ffae62" : "#7dd3fc";
          return (
            <mesh key={idx} position={[lx, 0, 0.006]}>
              <circleGeometry args={[0.006, 16]} />
              <meshStandardMaterial
                color={isLit ? color : "#3a3f4a"}
                emissive={isLit ? color : "#111318"}
                emissiveIntensity={isLit ? 1.8 : 0.1}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>

      {/* Under-hood warm LED task bar + soft localized cooktop light */}
      <mesh position={[3.235, 1.542, -4.08]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.52, 0.028]} />
        <meshStandardMaterial
          color={hoodSpeed > 0 ? "#fff1d9" : "#22252c"}
          emissive="#ffcf96"
          emissiveIntensity={hoodSpeed === 2 ? 2.2 : hoodSpeed === 1 ? 1.3 : 0}
          toneMapped={false}
        />
      </mesh>
      <pointLight
        ref={hoodLightRef}
        position={[3.235, 1.46, -4.02]}
        color="#ffdfb5"
        intensity={0}
        distance={2.6}
        decay={2}
      />

      {/* === SMART INDUCTION STOVE & OVEN OVERLAYS === */}
      <group
        onClick={(e) => {
          if (e.delta > 5) return;
          e.stopPropagation();
          onPropAction("smart_stove");
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onPropHover({
            action: "smart_stove",
            label: "Induction Range & Oven",
            hint: "Cycle Off → Simmer → Bake 375°F",
          });
          if (typeof document !== "undefined")
            document.body.style.cursor = "pointer";
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          onPropHover({
            action: "smart_stove",
            label: "Induction Range & Oven",
            hint: "Cycle Off → Simmer → Bake 375°F",
          });
        }}
        onPointerOut={() => {
          onPropHover(null);
          if (typeof document !== "undefined")
            document.body.style.cursor = "auto";
        }}
      >
        {/* Front digital OLED touch control bar */}
        <mesh position={[3.29, 0.875, -3.726]}>
          <planeGeometry args={[0.21, 0.046]} />
          <meshBasicMaterial map={texture} toneMapped={true} />
        </mesh>

        {/* Glowing ceramic induction burner rings on top surface */}
        <mesh position={[3.14, 0.946, -3.94]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.068, 0.095, 28]} />
          <meshStandardMaterial
            ref={burnerMat1Ref}
            color="#261410"
            emissive="#ff5e2b"
            emissiveIntensity={0.02}
            toneMapped={false}
            transparent
            opacity={stoveMode === "off" ? 0.15 : 0.92}
          />
        </mesh>
        <mesh position={[3.44, 0.946, -4.14]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.052, 0.074, 28]} />
          <meshStandardMaterial
            ref={burnerMat2Ref}
            color="#261410"
            emissive="#ff6b35"
            emissiveIntensity={0.02}
            toneMapped={false}
            transparent
            opacity={stoveMode === "off" ? 0.15 : 0.85}
          />
        </mesh>

        {/* Warm glowing oven interior cavity wash visible behind the glass oven door */}
        <mesh position={[3.29, 0.455, -3.765]}>
          <planeGeometry args={[0.42, 0.25]} />
          <meshStandardMaterial
            ref={ovenGlowRef}
            color="#ffba6b"
            emissive="#ff9c42"
            emissiveIntensity={1.65}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Live analog wall clock hands mounted flush over AnalogWallClockA on the South wall.
 */
function LiveWallClock() {
  const hourRef = useRef<THREE.Group>(null);
  const minRef = useRef<THREE.Group>(null);
  const secRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;

    if (hourRef.current) hourRef.current.rotation.z = -(h / 12) * Math.PI * 2;
    if (minRef.current) minRef.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (secRef.current) secRef.current.rotation.z = -(s / 60) * Math.PI * 2;
  });

  return (
    <group position={[3.097, 2.611, 4.59]} rotation={[0, Math.PI, 0]}>
      {/* Clean warm-ivory dial face */}
      <mesh position={[0, 0, -0.002]}>
        <circleGeometry args={[0.175, 40]} />
        <meshStandardMaterial color="#ece8df" roughness={0.65} metalness={0.05} />
      </mesh>
      {/* Hour hand */}
      <group ref={hourRef}>
        <mesh position={[0, 0.045, 0.002]}>
          <boxGeometry args={[0.011, 0.095, 0.003]} />
          <meshStandardMaterial color="#18191d" roughness={0.4} />
        </mesh>
      </group>
      {/* Minute hand */}
      <group ref={minRef}>
        <mesh position={[0, 0.064, 0.004]}>
          <boxGeometry args={[0.007, 0.132, 0.003]} />
          <meshStandardMaterial color="#18191d" roughness={0.4} />
        </mesh>
      </group>
      {/* Brass second hand */}
      <group ref={secRef}>
        <mesh position={[0, 0.055, 0.006]}>
          <boxGeometry args={[0.003, 0.145, 0.002]} />
          <meshStandardMaterial color="#c9793a" roughness={0.35} metalness={0.5} />
        </mesh>
      </group>
      {/* Center pin */}
      <mesh position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.009, 0.009, 0.005, 16]} />
        <meshStandardMaterial color="#18191d" roughness={0.3} metalness={0.4} />
      </mesh>
    </group>
  );
}

/**
 * Halo Arc Smart Soundbar (Dolby Atmos acoustic bar) centered on the white TV media console
 * cleanly between the stacked books and the gaming PC/controllers.
 */
function HaloArcSoundbar({
  isOn,
  onPropHover,
  onPropAction,
}: {
  isOn: boolean;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const grilleTexture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#14161b";
      ctx.fillRect(0, 0, c.width, c.height);
      // Micro-perforated acoustic grille dot matrix
      ctx.fillStyle = "rgba(255, 255, 255, 0.065)";
      for (let y = 8; y < c.height - 6; y += 6) {
        for (let x = 8; x < c.width - 8; x += 6) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Subtle horizontal brushed acoustic weave
      ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
      for (let y = 5; y < c.height; y += 6) {
        ctx.fillRect(0, y, c.width, 1);
      }
      // Micro metallic badge centered near top
      ctx.fillStyle = "rgba(220, 226, 236, 0.36)";
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("HALO ARC  ·  DOLBY ATMOS", c.width * 0.5, 18);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      grilleTexture.dispose();
    };
  }, [grilleTexture]);

  useFrame((state) => {
    if (!ledMatRef.current) return;
    if (isOn) {
      const pulse = 1.25 + 0.35 * Math.sin(state.clock.elapsedTime * 2.2);
      ledMatRef.current.emissiveIntensity = pulse;
    } else {
      ledMatRef.current.emissiveIntensity = 0.08;
    }
  });

  return (
    <group
      position={[-4.555, 0.745, -2.617]}
      rotation={[0, Math.PI / 2, 0]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("soundbar");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "soundbar",
          label: "Halo Arc Soundbar",
          hint: isOn ? "Click → Standby" : "Click → Dolby Atmos On",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "soundbar",
          label: "Halo Arc Soundbar",
          hint: isOn ? "Click → Standby" : "Click → Dolby Atmos On",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Hidden matte-black steel wall-mount brackets anchored flush to the brick wall */}
      <mesh position={[-0.24, 0.032, -0.044]}>
        <boxGeometry args={[0.045, 0.042, 0.014]} />
        <meshStandardMaterial color="#111317" roughness={0.55} metalness={0.65} />
      </mesh>
      <mesh position={[0.24, 0.032, -0.044]}>
        <boxGeometry args={[0.045, 0.042, 0.014]} />
        <meshStandardMaterial color="#111317" roughness={0.55} metalness={0.65} />
      </mesh>

      {/* Main matte-obsidian acoustic bar body (Sonos Arc proportions centered under TV) */}
      <mesh position={[0, 0.032, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.76, 0.062, 0.078]} />
        <meshStandardMaterial color="#181a20" roughness={0.44} metalness={0.32} />
      </mesh>

      {/* Rounded capsule end caps */}
      <mesh position={[-0.38, 0.032, 0]} castShadow>
        <cylinderGeometry args={[0.039, 0.039, 0.062, 18]} />
        <meshStandardMaterial color="#181a20" roughness={0.44} metalness={0.32} />
      </mesh>
      <mesh position={[0.38, 0.032, 0]} castShadow>
        <cylinderGeometry args={[0.039, 0.039, 0.062, 18]} />
        <meshStandardMaterial color="#181a20" roughness={0.44} metalness={0.32} />
      </mesh>

      {/* Brushed titanium top chamfer trim */}
      <mesh position={[0, 0.0635, 0]}>
        <boxGeometry args={[0.74, 0.003, 0.062]} />
        <meshStandardMaterial color="#2b303a" roughness={0.32} metalness={0.68} />
      </mesh>

      {/* Front micro-perforated acoustic grille */}
      <mesh position={[0, 0.032, 0.0396]}>
        <planeGeometry args={[0.75, 0.054]} />
        <meshStandardMaterial
          map={grilleTexture}
          roughness={0.62}
          metalness={0.28}
        />
      </mesh>

      {/* Center glowing Dolby Atmos status LED bar */}
      <mesh position={[0, 0.012, 0.0404]}>
        <planeGeometry args={[0.095, 0.0045]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color={isOn ? "#ffd2a4" : "#3a3f4a"}
          emissive={isOn ? "#ff9f54" : "#3a3f4a"}
          emissiveIntensity={isOn ? 1.4 : 0.08}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

/**
 * Halo Hub Mini — angled 7" Nest Hub–style tabletop smart display & air-quality monitor
 * on the far-left end of the white TV console, balancing the PC tower on the right.
 */
function HaloHubMini({
  home,
  telemetry,
  onPropHover,
  onPropAction,
}: {
  home: SmartHomeState;
  telemetry: HomeTelemetry;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 320;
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
    const sceneName =
      !home.activeScene
        ? "Custom"
        : home.activeScene.charAt(0).toUpperCase() + home.activeScene.slice(1);

    // Deep obsidian OLED background with warm ambient vignette
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (home.mood === "golden") {
      bg.addColorStop(0, "#1c1512");
      bg.addColorStop(1, "#0c0d12");
    } else if (home.mood === "night") {
      bg.addColorStop(0, "#101626");
      bg.addColorStop(1, "#090b10");
    } else {
      bg.addColorStop(0, "#151922");
      bg.addColorStop(1, "#0c0e14");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle top accent hairline
    ctx.fillStyle = "rgba(255, 170, 98, 0.28)";
    ctx.fillRect(28, 22, w - 56, 2);

    // Header row
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f5a96b";
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText("HALO HUB MINI", 28, 48);

    // Live status pill top-right
    ctx.textAlign = "right";
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "600 16px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`● ${telemetry.activeDevices} ON`, w - 28, 48);

    // Center active scene + climate readout
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
    ctx.font = "600 14px Inter, system-ui, sans-serif";
    ctx.fillText("ACTIVE SCENE", 28, 102);

    ctx.fillStyle = "rgba(250, 250, 252, 0.96)";
    ctx.font = "700 44px Inter, system-ui, sans-serif";
    ctx.fillText(sceneName, 28, 148);

    // Right-side temperature readout
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(250, 250, 252, 0.94)";
    ctx.font = "300 58px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`${home.climate.targetTemp}°`, w - 24, 134);

    ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
    ctx.font = "500 16px Inter, system-ui, sans-serif";
    ctx.fillText(`${home.climate.humidity}% RH`, w - 28, 178);

    // Bottom AQI + Power glass card
    drawRoundedRect(ctx, 28, 212, w - 56, 80, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // AQI badge
    ctx.textAlign = "left";
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "700 22px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText("AQI 12", 48, 242);
    ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
    ctx.font = "500 15px Inter, system-ui, sans-serif";
    ctx.fillText("PURE AIR · VOC LOW", 48, 270);

    // Live power draw on right of bottom card
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd09e";
    ctx.font = "700 22px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(`${telemetry.totalWatts}W`, w - 48, 242);
    ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
    ctx.font = "500 14px Inter, system-ui, sans-serif";
    ctx.fillText("TAP → NEXT SCENE", w - 48, 270);

    texture.needsUpdate = true;
  }, [canvas, texture, home, telemetry]);

  return (
    <group
      position={[-4.28, 0.429, -1.82]}
      rotation={[0, Math.PI / 2 + 0.16, 0]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("hub_mini");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "hub_mini",
          label: "Halo Hub Mini Display",
          hint: "Click → Cycle Smart Scene",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "hub_mini",
          label: "Halo Hub Mini Display",
          hint: "Click → Cycle Smart Scene",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Satin-aluminum base plate flush on console */}
      <mesh position={[0, 0.003, -0.012]} castShadow receiveShadow>
        <cylinderGeometry args={[0.056, 0.058, 0.006, 24]} />
        <meshStandardMaterial color="#cfd4dc" roughness={0.32} metalness={0.62} />
      </mesh>

      {/* Woven warm-stone acoustic fabric speaker pedestal */}
      <mesh
        position={[0, 0.036, -0.015]}
        scale={[1.22, 1, 0.78]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.044, 0.054, 0.062, 24]} />
        <meshStandardMaterial color="#3a3d45" roughness={0.86} metalness={0.05} />
      </mesh>

      {/* Tilted 7" floating OLED display head */}
      <group position={[0, 0.098, 0.01]} rotation={[-0.26, 0, 0]}>
        {/* Matte-chalk rear housing */}
        <mesh position={[0, 0, -0.004]} castShadow>
          <boxGeometry args={[0.202, 0.128, 0.008]} />
          <meshStandardMaterial color="#e6e8ec" roughness={0.42} metalness={0.08} />
        </mesh>
        {/* Gloss-black glass front bezel */}
        <mesh position={[0, 0, 0.001]}>
          <boxGeometry args={[0.206, 0.132, 0.004]} />
          <meshStandardMaterial color="#0b0c10" roughness={0.14} metalness={0.32} />
        </mesh>
        {/* Live 7" OLED touchscreen */}
        <mesh position={[0, 0, 0.0036]}>
          <planeGeometry args={[0.19, 0.118]} />
          <meshStandardMaterial
            map={texture}
            emissiveMap={texture}
            emissive="#ffffff"
            emissiveIntensity={0.62}
            roughness={0.16}
            metalness={0.08}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Halo Smart Entry Lock — sleek brushed-graphite & obsidian architectural smart lock
 * with backlit glass capacitive keypad, live OLED lock badge, 360° status LED collar,
 * motorized rotating thumbturn, and modern architectural lever handle mounted over
 * the stock mechanical lock plate on BldgPartDoorEntryA (worldZ = 4.613, facing -Z).
 */
function SmartEntryLock({
  locked,
  onPropHover,
  onPropAction,
}: {
  locked: boolean;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  const thumbturnRef = useRef<THREE.Group>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 384;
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
    const accent = locked ? "#34d399" : "#fb923c";
    const accentBg = locked
      ? "rgba(52, 211, 153, 0.16)"
      : "rgba(251, 146, 60, 0.18)";

    // Deep gloss-obsidian glass panel
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0b0d12");
    grad.addColorStop(0.5, "#0e1117");
    grad.addColorStop(1, "#090b0f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle metallic hairline frame
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 8, 8, w - 16, h - 16, 16);
    ctx.stroke();

    // Top glowing status pill
    drawRoundedRect(ctx, 32, 26, w - 64, 46, 23);
    ctx.fillStyle = accentBg;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Status dot + SECURED / UNLOCKED text
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(60, 49, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent;
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText(locked ? "SECURED" : "UNLOCKED", w * 0.5 + 10, 50);

    // Backlit capacitive touch keypad (1-9, *, 0, ✓)
    const keys = [
      ["1", "2", "3"],
      ["4", "5", "6"],
      ["7", "8", "9"],
      ["✕", "0", "✓"],
    ];
    const startY = 114;
    const rowGap = 48;
    const colXs = [62, 128, 194];

    keys.forEach((row, r) => {
      row.forEach((key, c) => {
        const kx = colXs[c];
        const ky = startY + r * rowGap;
        const isConfirm = key === "✓";
        ctx.fillStyle = isConfirm
          ? accent
          : key === "✕"
            ? "rgba(255, 255, 255, 0.36)"
            : "rgba(240, 244, 250, 0.78)";
        ctx.font = isConfirm
          ? "700 22px Inter, system-ui, sans-serif"
          : "500 23px 'JetBrains Mono', ui-monospace, monospace";
        ctx.fillText(key, kx, ky);
      });
    });

    // Biometric / NFC tap ring near bottom
    ctx.strokeStyle = locked
      ? "rgba(52, 211, 153, 0.52)"
      : "rgba(251, 146, 60, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(w * 0.5, 314, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5, 314, 10, 0, Math.PI * 2);
    ctx.stroke();

    // Brand mark at very bottom
    ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
    ctx.font = "600 13px Inter, system-ui, sans-serif";
    ctx.fillText("HALO LOCK PRO", w * 0.5, 356);

    texture.needsUpdate = true;
  }, [canvas, texture, locked]);

  const targetColor = useMemo(
    () => new THREE.Color(locked ? "#34d399" : "#fb923c"),
    [locked]
  );

  useFrame((state, delta) => {
    const t = 1 - Math.exp(-7.5 * Math.min(delta, 0.05));
    // Smoothly rotate motorized smart deadbolt thumbturn (0 = vertical locked, PI/2 = horizontal unlocked)
    if (thumbturnRef.current) {
      const targetAngle = locked ? 0 : Math.PI / 2;
      thumbturnRef.current.rotation.z = THREE.MathUtils.lerp(
        thumbturnRef.current.rotation.z,
        targetAngle,
        t
      );
    }
    if (ringMatRef.current) {
      ringMatRef.current.color.lerp(targetColor, t);
      ringMatRef.current.emissive.lerp(targetColor, t);
      ringMatRef.current.emissiveIntensity =
        1.2 + 0.25 * Math.sin(state.clock.elapsedTime * 2.4);
    }
  });

  return (
    <group
      position={[2.725, 0.978, 4.613]}
      rotation={[0, Math.PI, 0]}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onPropAction("entry_lock");
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "entry_lock",
          label: "Front Entry Smart Lock",
          hint: locked ? "Click to unlock" : "Click to lock",
        });
        if (typeof document !== "undefined")
          document.body.style.cursor = "pointer";
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onPropHover({
          action: "entry_lock",
          label: "Front Entry Smart Lock",
          hint: locked ? "Click to unlock" : "Click to lock",
        });
      }}
      onPointerOut={() => {
        onPropHover(null);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Brushed titanium architectural backplate bezel flush on oak door */}
      <mesh position={[0, 0.008, 0.005]} castShadow receiveShadow>
        <boxGeometry args={[0.098, 0.282, 0.01]} />
        <meshStandardMaterial color="#3c424d" roughness={0.28} metalness={0.82} />
      </mesh>

      {/* Main matte-obsidian anodized aluminum smart lock body (encases stock plate) */}
      <mesh position={[0, 0.008, 0.022]} castShadow receiveShadow>
        <boxGeometry args={[0.09, 0.272, 0.036]} />
        <meshStandardMaterial color="#15181e" roughness={0.34} metalness={0.58} />
      </mesh>

      {/* Upper backlit gloss-black glass keypad & OLED status panel */}
      <mesh position={[0, 0.068, 0.041]}>
        <planeGeometry args={[0.078, 0.128]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.78}
          roughness={0.12}
          metalness={0.18}
        />
      </mesh>

      {/* Motorized smart deadbolt rotary thumbturn */}
      <group position={[0, -0.012, 0.041]}>
        {/* Recessed machined ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.022, 0.008, 24]} />
          <meshStandardMaterial color="#2a2f39" roughness={0.28} metalness={0.84} />
        </mesh>
        {/* Rotating deadbolt paddle */}
        <group ref={thumbturnRef} position={[0, 0, 0.012]}>
          <mesh castShadow>
            <boxGeometry args={[0.011, 0.034, 0.016]} />
            <meshStandardMaterial color="#cfd5df" roughness={0.24} metalness={0.88} />
          </mesh>
          {/* Tiny center accent dot */}
          <mesh position={[0, 0.01, 0.0086]}>
            <circleGeometry args={[0.0026, 12]} />
            <meshBasicMaterial color={locked ? "#34d399" : "#fb923c"} />
          </mesh>
        </group>
      </group>

      {/* Lower smart handle collar (completely encases stock round knob out to localZ = 0.076) */}
      <group position={[0, -0.062, 0.038]}>
        {/* Cylindrical brushed-graphite handle boss */}
        <mesh position={[0, 0, 0.019]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.037, 0.038, 28]} />
          <meshStandardMaterial color="#1d2129" roughness={0.3} metalness={0.76} />
        </mesh>

        {/* Glowing 360° Smart Status LED Ring around handle collar */}
        <mesh position={[0, 0, 0.0385]}>
          <torusGeometry args={[0.031, 0.0024, 12, 32]} />
          <meshStandardMaterial
            ref={ringMatRef}
            color={locked ? "#34d399" : "#fb923c"}
            emissive={locked ? "#34d399" : "#fb923c"}
            emissiveIntensity={1.3}
            roughness={0.2}
            metalness={0.1}
          />
        </mesh>

        {/* Satin-black front biometric cap on boss */}
        <mesh position={[0, 0, 0.039]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.004, 24]} />
          <meshStandardMaterial color="#0d0f14" roughness={0.18} metalness={0.4} />
        </mesh>

        {/* Modern brushed-steel horizontal architectural lever extending toward center of door (-X local = +X world) */}
        <mesh position={[-0.056, 0, 0.032]} castShadow>
          <boxGeometry args={[0.114, 0.018, 0.012]} />
          <meshStandardMaterial color="#b8c0cc" roughness={0.26} metalness={0.86} />
        </mesh>
        {/* Rounded lever end cap */}
        <mesh position={[-0.113, 0, 0.032]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.009, 0.009, 0.012, 16]} />
          <meshStandardMaterial color="#b8c0cc" roughness={0.26} metalness={0.86} />
        </mesh>
      </group>
    </group>
  );
}

const DEVICE_ANCHORS: Record<PropActionId, [number, number, number]> = {
  tv: [-4.48, 1.56, -2.62],
  soundbar: [-4.49, 0.78, -2.617],
  hub_mini: [-4.21, 0.62, -1.82],
  lamp_corner: [-4.22, 1.58, -3.96],
  lamp_living: [-3.27, 2.82, -2.73],
  lamp_kitchen: [2.9, 2.55, 0.26],
  lamp_mezzanine: [-1.75, 4.15, 1.45],
  lamp_bathroom: [-3.53, 1.96, 4.46],
  coffee: [2.26, 1.14, -4.05],
  kettle: [1.61, 1.16, -1.89],
  bathroom_door: [-3.55, 1.42, 1.62],
  entry_lock: [2.725, 1.045, 4.555],
  shades_remote: [-2.2, 1.32, -4.26],
  thermostat: [4.54, 1.44, -0.88],
  roomba: [-2.98, 0.36, -4.06],
  humidifier: [-0.58, 3.58, 1.44],
  fridge: [3.8, 1.35, -1.46],
  range_hood: [3.24, 1.66, -3.86],
  smart_stove: [3.29, 0.89, -3.70],
  cat_feeder: [1.72, 0.34, -1.24],
  cam_living: [-4.44, 2.46, 1.38],
  cam_entry: [0.62, 2.76, 4.50],
  cam_kitchen: [1.25, 2.46, -1.06],
};

const ALL_SMART_DEVICES: PropActionId[] = [
  "tv",
  "soundbar",
  "hub_mini",
  "lamp_corner",
  "lamp_living",
  "lamp_kitchen",
  "lamp_mezzanine",
  "lamp_bathroom",
  "coffee",
  "kettle",
  "bathroom_door",
  "entry_lock",
  "shades_remote",
  "thermostat",
  "roomba",
  "humidifier",
  "fridge",
  "range_hood",
  "smart_stove",
  "cat_feeder",
  "cam_living",
  "cam_entry",
  "cam_kitchen",
];

/**
 * Subtle pulsating warm-amber smart beacons anchored on every interactive 3D device.
 * Hovering either the 3D mesh or its beacon expands the curved amber elbow connector
 * and frosted dark-glassmorphism floating card.
 */
function SmartDeviceBeacons({
  activeView,
  focusedDevice,
  hoveredProp,
  home,
  onPropHover,
  onPropAction,
}: {
  activeView: ViewId;
  focusedDevice: PropActionId | null;
  hoveredProp: InteractivePropInfo | null;
  home: SmartHomeState;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
}) {
  // Keep beacons scoped cleanly so beacons behind solid bathroom walls don't bleed through
  const visibleDevices =
    activeView === "bathroom"
      ? (["lamp_bathroom", "bathroom_door"] as PropActionId[])
      : ALL_SMART_DEVICES.filter((id) => id !== "lamp_bathroom");

  return (
    <group>
      {visibleDevices.map((action) => {
        // Hide the beacon on the currently focused device so its OLED screen & details stay 100% unobstructed
        if (focusedDevice === action) return null;

        const anchor = DEVICE_ANCHORS[action];
        const data = getDeviceCardData(action, home);
        const isHovered = hoveredProp?.action === action;
        const hoverCta = "Click to zoom & inspect";

        return (
          <Html
            key={action}
            position={anchor}
            zIndexRange={isHovered ? [40, 20] : [15, 0]}
          >
            <div
              className={`relative select-none transition-opacity duration-200 ${
                focusedDevice && !isHovered ? "opacity-55 hover:opacity-100" : "opacity-100"
              }`}
            >
              {/* Interactive Pulsating Beacon Dot */}
              <button
                type="button"
                aria-label={`${data.title} — ${hoverCta}`}
                onMouseEnter={() =>
                  onPropHover(
                    {
                      action,
                      label: data.title,
                      hint: hoverCta,
                    },
                    "beacon"
                  )
                }
                onMouseLeave={() => onPropHover(null, "beacon")}
                onClick={(e) => {
                  e.stopPropagation();
                  onPropAction(action);
                }}
                className="group relative flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffaa62]"
              >
                {/* Soft expanding halo ring */}
                <span
                  className={`halo-beacon-ring pointer-events-none absolute h-3.5 w-3.5 rounded-full border ${
                    data.active
                      ? "border-[#ffaa62]/75 bg-[#ff9f54]/15"
                      : "border-white/40 bg-white/5"
                  }`}
                  aria-hidden="true"
                />
                {/* Outer translucent ring */}
                <span
                  className={`pointer-events-none absolute h-4 w-4 rounded-full border transition-transform duration-200 ${
                    isHovered
                      ? "scale-125 border-[#ffaa62] bg-[#ff9f54]/25 shadow-[0_0_16px_rgba(255,159,84,0.85)]"
                      : data.active
                        ? "border-[#ffaa62]/55 bg-[#ff9f54]/10 shadow-[0_0_10px_rgba(255,159,84,0.45)]"
                        : "border-white/30 bg-black/25"
                  }`}
                  aria-hidden="true"
                />
                {/* Glowing core dot */}
                <span
                  className={`halo-beacon-core pointer-events-none h-2 w-2 rounded-full transition-colors duration-200 ${
                    isHovered
                      ? "bg-[#ffc48c] shadow-[0_0_12px_#ff9f54]"
                      : data.active
                        ? "bg-[#ffa85c] shadow-[0_0_8px_rgba(255,168,92,0.85)]"
                        : "bg-white/65"
                  }`}
                  aria-hidden="true"
                />
              </button>

              {/* Expanded Curved Glowing Amber Elbow Connector + Frosted Glassmorphism Card on Hover */}
              {isHovered && (
                <div className="pointer-events-none absolute top-0 left-0">
                  {action === "thermostat" ||
                  action === "shades_remote" ||
                  action === "fridge" ? (
                    <>
                      <svg
                        width="66"
                        height="54"
                        viewBox="0 0 66 54"
                        fill="none"
                        className="absolute -top-[52px] -left-[66px] overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <filter
                            id="haloAmberGlowL"
                            x="-40%"
                            y="-40%"
                            width="180%"
                            height="180%"
                          >
                            <feGaussianBlur stdDeviation="2.4" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                        <path
                          d="M 66 52 L 66 18 Q 66 2 50 2 L 4 2"
                          stroke="#ff9e52"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          filter="url(#haloAmberGlowL)"
                          className="halo-line-anim"
                        />
                        <circle cx="4" cy="2" r="3" fill="#ffae68" />
                      </svg>
                      <div
                        key={action}
                        className="halo-callout-card halo-card-anim absolute -top-[92px] -left-[286px] w-56 rounded-2xl p-3.5 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] font-semibold tracking-[0.14em] text-[#f5a96b] uppercase">
                            {data.eyebrow}
                          </span>
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              data.active
                                ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.85)]"
                                : "bg-white/25"
                            }`}
                          />
                        </div>
                        <div className="mt-1 text-sm font-semibold tracking-tight text-white/95">
                          {data.title}
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between">
                          <span className="text-xs text-white/70">
                            {data.status}
                          </span>
                          <span className="font-mono text-[11px] text-white/85 tabular-nums">
                            {data.metric}
                          </span>
                        </div>
                        {typeof data.pct === "number" && (
                          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#f0934b] to-[#ffd2a1] transition-[width] duration-300"
                              style={{ width: `${data.pct}%` }}
                            />
                          </div>
                        )}
                        <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-white/50">
                          <span>{hoverCta}</span>
                          <span className="text-[#f5a96b]">→</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <svg
                        width="66"
                        height="54"
                        viewBox="0 0 66 54"
                        fill="none"
                        className="absolute -top-[52px] left-0 overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <filter
                            id="haloAmberGlow"
                            x="-40%"
                            y="-40%"
                            width="180%"
                            height="180%"
                          >
                            <feGaussianBlur stdDeviation="2.4" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                        <path
                          d="M 0 52 L 0 18 Q 0 2 16 2 L 62 2"
                          stroke="#ff9e52"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          filter="url(#haloAmberGlow)"
                          className="halo-line-anim"
                        />
                        <circle cx="62" cy="2" r="3" fill="#ffae68" />
                      </svg>

                      <div
                        key={action}
                        className="halo-callout-card halo-card-anim absolute -top-[92px] left-[62px] w-56 rounded-2xl p-3.5 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] font-semibold tracking-[0.14em] text-[#f5a96b] uppercase">
                            {data.eyebrow}
                          </span>
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              data.active
                                ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.85)]"
                                : "bg-white/25"
                            }`}
                          />
                        </div>

                        <div className="mt-1 text-sm font-semibold tracking-tight text-white/95">
                          {data.title}
                        </div>

                        <div className="mt-1.5 flex items-baseline justify-between">
                          <span className="text-xs text-white/70">
                            {data.status}
                          </span>
                          <span className="font-mono text-[11px] text-white/85 tabular-nums">
                            {data.metric}
                          </span>
                        </div>

                        {typeof data.pct === "number" && (
                          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#f0934b] to-[#ffd2a1] transition-[width] duration-300"
                              style={{ width: `${data.pct}%` }}
                            />
                          </div>
                        )}

                        <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-white/50">
                          <span>{hoverCta}</span>
                          <span className="text-[#f5a96b]">→</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </Html>
        );
      })}
    </group>
  );
}

export interface LoftSceneProps {
  activeView: ViewId;
  focusedDevice: PropActionId | null;
  home: SmartHomeState;
  telemetry: HomeTelemetry;
  hoveredProp: InteractivePropInfo | null;
  quality: QualityTier;
  idleDrift: boolean;
  resetCounter: number;
  onSelectRoom: (room: RoomId) => void;
  onPropHover: (
    info: InteractivePropInfo | null,
    source?: "mesh" | "beacon"
  ) => void;
  onPropAction: (action: PropActionId) => void;
  onExitDeviceFocus: () => void;
}

export default function LoftScene({
  activeView,
  focusedDevice,
  home,
  telemetry,
  hoveredProp,
  quality,
  idleDrift,
  resetCounter,
  onSelectRoom,
  onPropHover,
  onPropAction,
  onExitDeviceFocus,
}: LoftSceneProps) {
  const initialRoom = ROOM_MAP[activeView];
  const isOverview = activeView === "overview";
  const dpr: [number, number] =
    quality === "perf" ? [1, 1] : quality === "high" ? [1, 2] : [1, 1.5];

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#111318]"
      onPointerLeave={() => {
        onPropHover(null, "mesh");
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      <Canvas
        shadows={quality !== "perf"}
        dpr={dpr}
        camera={{
          position: initialRoom.position,
          fov: initialRoom.fov,
          near: 0.1,
          far: 65,
        }}
        gl={{
          antialias: true,
          toneMapping:
            quality === "perf"
              ? THREE.ACESFilmicToneMapping
              : THREE.NoToneMapping,
          powerPreference: "high-performance",
        }}
      >
        <LoftLighting
          mood={home.mood}
          lights={home.lights}
          shadesClosed={home.shadesClosed}
          quality={quality}
        />
        <Suspense fallback={null}>
          <ExteriorSkyDome mood={home.mood} />
          <LoftModel
            mood={home.mood}
            quality={quality}
            isOverview={isOverview}
            lights={home.lights}
            bathroomDoorOpen={home.security.bathroomDoorOpen}
            focusedDevice={focusedDevice}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
            onExitDeviceFocus={onExitDeviceFocus}
          />
          <LoftTVDisplay
            home={home}
            telemetry={telemetry}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <TVBiasBacklight
            mood={home.mood}
            level={home.tvPower ? home.lights.tvBias : 0}
          />
          <CornerFloorLamp
            mood={home.mood}
            level={home.lights.corner}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <MotorizedWindowShades
            shadesClosed={home.shadesClosed}
            mood={home.mood}
          />
          <SmartShadesRemote
            shadesClosed={home.shadesClosed}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <SmartWallThermostat
            home={home}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <HaloRoomba
            cleaning={home.appliances.robotVacuum}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <HaloHumidifier
            isOn={home.appliances.humidifier}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <SmartRefrigerator
            home={home}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <SmartRangeAndHood
            home={home}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <HaloArcSoundbar
            isOn={home.appliances.soundbarOn}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <HaloHubMini
            home={home}
            telemetry={telemetry}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <SmartEntryLock
            locked={home.security.entryLocked}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <SmartCatFeeder
            dispensing={home.appliances.catFeederDispensing}
            mealsToday={home.appliances.catFeederMeals}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <SmartSecurityCameras
            camLiving={home.security.camLiving}
            camEntry={home.security.camEntry}
            camKitchen={home.security.camKitchen}
            mood={home.mood}
            onPropHover={onPropHover}
            onPropAction={onPropAction}
          />
          <LiveWallClock />
          {!isOverview && (
            <SmartDeviceBeacons
              activeView={activeView}
              focusedDevice={focusedDevice}
              hoveredProp={hoveredProp}
              home={home}
              onPropHover={onPropHover}
              onPropAction={onPropAction}
            />
          )}
          {isOverview && (
            <DollhousePins telemetry={telemetry} onSelectRoom={onSelectRoom} />
          )}
        </Suspense>
        <CameraRig
          activeView={activeView}
          focusedDevice={focusedDevice}
          resetCounter={resetCounter}
          idleDrift={idleDrift}
        />
        <AtmosphereEffects mood={home.mood} quality={quality} />
      </Canvas>

      <LoadingOverlay />
    </div>
  );
}

useGLTF.preload(MODEL_PATH, DRACO_PATH);
useTexture.preload("/textures/sky_day.jpg");
useTexture.preload("/textures/sky_golden.jpg");
useTexture.preload("/textures/sky_night.jpg");
