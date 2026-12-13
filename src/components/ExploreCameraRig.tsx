"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { ROOM_MAP, RoomId, ViewId } from "@/lib/rooms";
import { DEVICE_FOCUS_PRESETS, PropActionId } from "@/lib/interactions";
import {
  EYE_HEIGHT,
  ExploreLevel,
  STAIR_ROUTE_DOWN,
  STAIR_ROUTE_UP,
  explorePose,
  floorCursor,
  levelForFloor,
  notifyExploreInteraction,
  onExploreCommand,
  zoneAt,
} from "@/lib/explore";

/**
 * Camera controller with three modes:
 *  • fly    — smooth preset transitions (room tabs, device close-ups, recenter)
 *  • orbit  — OrbitControls for the Dollhouse overview and device close-ups
 *  • explore — free walk inside the loft: scroll = walk, drag = look,
 *              click floor = go there, WASD / arrows, real stair climbing.
 *
 * Collision is ray-based and only runs while moving: a downward floor probe
 * (max step up 0.30 m, max drop 0.45 m — keeps you on stairs and stops you
 * walking off the mezzanine) plus four short horizontal rays against meshes
 * pre-filtered by world AABB, so each query only touches a handful of meshes.
 */

const LOOK_SENS = 0.0042;
const TOUCH_LOOK_SENS = 0.0058;
const PITCH_LIMIT = 1.3;
const WALK_SPEED = 1.7;
const RUN_MULT = 1.8;
const MAX_SPEED = 3.2;
const ROUTE_SPEED = 1.9;
const WHEEL_IMPULSE = 0.0115;
const BODY_RADIUS = 0.24;
/**
 * Furniture whose top is lower than this above its floor does not block
 * walking: the eye (1.62 m) passes over it, so drifting past a chair or the
 * coffee table looks natural. Taller things (fridge, shelves, lockers, TV)
 * and the building itself stay solid.
 */
const PASSABLE_MAX_HEIGHT = 1.2;
/** Objects whose underside is this far above the floor are "hanging". */
const HANGING_MIN_GAP = 0.5;
/** Detour angles tried when something is straight ahead (radians). */
const STEER_ANGLES = [0.44, 0.87, 1.31];
/** Look-ahead steering: start veering when the way ahead is shorter than this. */
const LOOKAHEAD_CLEAR = 0.85;
const LOOKAHEAD_MAX = 1.5;
/** A direction counts as open when it has at least this much room. */
const LOOKAHEAD_MIN_OPEN = 0.6;
const LOOKAHEAD_ANGLES = [0.35, 0.7, 1.05, 1.4];
/** How fast the view catches up with the mouse while dragging (1/s). */
const LOOK_SMOOTHING = 24;
/** Clearance kept around furniture when a click-to-go spot lands on it. */
const STOP_CLEARANCE = 0.22;
const MAX_STEP_UP = 0.3;
const MAX_STEP_DOWN = 0.45;
/** Horizontal collision rays, metres above the walked surface. */
const PROBE_HEIGHTS = [0.46, 0.9, 1.45];
/** Fan of collision rays around the walking direction (radians). */
const FAN_ANGLES = [0, 0.61, -0.61];

const POS_MIN = new THREE.Vector3(-4.48, 0.35, -4.28);
const POS_MAX = new THREE.Vector3(4.48, 5.4, 4.35);

const DOWN = new THREE.Vector3(0, -1, 0);

interface Collider {
  mesh: THREE.Mesh;
  box: THREE.Box3;
  dynamic: boolean;
}

/**
 * Building shell and fixed fittings: always solid, whatever their height
 * (railings, stairs, shower, kitchen cabinets along the walls).
 */
const ALWAYS_SOLID =
  /Loft_A_(Walls|Floor|LoftA|Beams|Ceiling|BldgPartDoor|BldgPartWalkInShower|Kitchen[CD])/;

function isAlwaysSolid(mesh: THREE.Object3D) {
  for (let p: THREE.Object3D | null = mesh; p; p = p.parent) {
    if (ALWAYS_SOLID.test(p.name)) return true;
    if (p.name === "BathroomDoorHingePivot") return true;
  }
  return false;
}

function collectColliders(scene: THREE.Scene): {
  solid: Collider[];
  passable: THREE.Box3[];
} {
  scene.updateMatrixWorld(true);
  const out: Collider[] = [];
  const passable: THREE.Box3[] = [];
  const size = new THREE.Vector3();
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.noCollide) return;
    let dynamic = false;
    for (let p: THREE.Object3D | null = mesh; p; p = p.parent) {
      if (!p.visible) return;
      if (p.name === "BathroomDoorHingePivot") dynamic = true;
    }
    const box = new THREE.Box3().setFromObject(mesh);
    if (box.isEmpty()) return;
    box.getSize(size);
    // Skip the exterior sky dome and anything else that wraps the whole loft
    if (Math.max(size.x, size.y, size.z) > 14) return;
    if (!isAlwaysSolid(mesh)) {
      // Height above the floor it stands on (ground or mezzanine deck)
      const floor = box.min.y >= 2.85 ? 2.98 : 0;
      // Hanging / wall-mounted pieces (shelves, pendant lights, TV, art)
      // never block: only things standing on the floor do.
      if (box.min.y - floor > HANGING_MIN_GAP) return;
      if (box.max.y - floor < PASSABLE_MAX_HEIGHT) {
        // Rugs and flat clutter don't matter for click-to-go stops
        if (box.max.y - floor > 0.12 && size.x < 4 && size.z < 4) passable.push(box);
        return;
      }
    }
    out.push({ mesh, box, dynamic });
  });
  return { solid: out, passable };
}

/** Loft shell pieces you can stand on (floor, stairs, landing, deck). */
function isArchitecture(obj: THREE.Object3D) {
  return /Loft_A_(Floor|LoftA)/.test(obj.name);
}

function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/** Mezzanine deck walkable footprint (minus the stairwell opening). */
function onDeckFootprint(x: number, z: number) {
  const inDeck = x > -4.55 && x < 1.2 && z > -1.28 && z < 4.5;
  const inStairwell = x > -0.05 && x < 1.1 && z > -0.3 && z < 1.7;
  return inDeck && !inStairwell;
}

interface ExploreCameraRigProps {
  activeView: ViewId;
  focusedDevice: PropActionId | null;
  resetCounter: number;
  idleDrift: boolean;
  onZoneChange?: (zone: RoomId | null) => void;
}

export default function ExploreCameraRig({
  activeView,
  focusedDevice,
  resetCounter,
  idleDrift,
  onZoneChange,
}: ExploreCameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, gl, scene } = useThree();
  const getState = useThree((st) => st.get);

  // ── fly / orbit state ─────────────────────────────────────────────────────
  const isTransitioning = useRef(true);
  const userInteracting = useRef(false);
  const desiredPos = useRef(new THREE.Vector3(...ROOM_MAP[activeView].position));
  const desiredTarget = useRef(new THREE.Vector3(...ROOM_MAP[activeView].target));
  const desiredFov = useRef(ROOM_MAP[activeView].fov);
  const driftAnchor = useRef(new THREE.Vector3(...ROOM_MAP[activeView].position));
  const driftClock = useRef(0);
  const reducedMotion = useRef(false);

  // ── explore state ─────────────────────────────────────────────────────────
  const exploring = useRef(false);
  const yaw = useRef(0);
  const pitch = useRef(0);
  const floorY = useRef(0);
  const pos = useRef(new THREE.Vector3());
  const vel = useRef(new THREE.Vector2()); // x = forward, y = strafe (m/s)
  const wheelVel = useRef(0);
  const keys = useRef(new Set<string>());
  const route = useRef<Array<{ x: number; z: number }>>([]);
  const routeStall = useRef(0);
  const colliders = useRef<Collider[]>([]);
  const steerSide = useRef(1);
  const heading = useRef(0);
  const lookYaw = useRef(0);
  const lookPitch = useRef(0);
  const passableBoxes = useRef<THREE.Box3[]>([]);
  const idleTime = useRef(0);
  const swayClock = useRef(0);
  const savedPose = useRef<{ pos: THREE.Vector3; dir: THREE.Vector3 } | null>(null);
  const prevFocus = useRef<PropActionId | null>(focusedDevice);
  const prevView = useRef<ViewId>(activeView);
  const zone = useRef<RoomId | null>(null);
  const zoneCandidate = useRef<RoomId | null>(null);
  const zoneTimer = useRef(0);
  const walkedSinceArrival = useRef(false);
  const onZoneChangeRef = useRef(onZoneChange);
  onZoneChangeRef.current = onZoneChange;

  const scratch = useRef({
    raycaster: Object.assign(new THREE.Raycaster(), { firstHitOnly: true }),
    segBox: new THREE.Box3(),
    end: new THREE.Vector3(),
    origin: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    tmp: new THREE.Vector3(),
    candidates: [] as THREE.Object3D[],
    floorIsArchitecture: true,
  });

  // ── collision helpers ─────────────────────────────────────────────────────
  const cast = (origin: THREE.Vector3, dir: THREE.Vector3, far: number) => {
    const s = scratch.current;
    s.end.copy(origin).addScaledVector(dir, far);
    s.segBox.makeEmpty().expandByPoint(origin).expandByPoint(s.end).expandByScalar(0.02);
    s.candidates.length = 0;
    for (const c of colliders.current) {
      if (c.dynamic) c.box.setFromObject(c.mesh);
      if (c.box.intersectsBox(s.segBox)) s.candidates.push(c.mesh);
    }
    if (s.candidates.length === 0) return null;
    s.raycaster.set(origin, dir);
    s.raycaster.near = 0;
    s.raycaster.far = far;
    const hits = s.raycaster.intersectObjects(s.candidates, false);
    return hits.length ? hits[0] : null;
  };

  const probeFloor = (x: number, z: number, fromY: number) => {
    const s = scratch.current;
    s.origin.set(x, fromY, z);
    const hit = cast(s.origin, DOWN, fromY + 0.6);
    if (!hit) return null;
    s.floorIsArchitecture = isArchitecture(hit.object);
    return hit.point.y;
  };

  const tryMove = (dx: number, dz: number) => {
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return false;
    const s = scratch.current;
    const p = pos.current;
    const f = floorY.current;
    s.dir.set(dx / len, 0, dz / len);
    // A small fan of rays from the body centre (straight ahead and ±35°):
    // a single ray slips into narrow pockets such as the channel of the
    // steel I-beam columns and wedges the walker there; the fan sees the
    // pocket's edges, yet still lets you slide along a wall or post.
    const dx0 = s.dir.x;
    const dz0 = s.dir.z;
    for (const h of PROBE_HEIGHTS) {
      for (const ang of FAN_ANGLES) {
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        s.dir.set(dx0 * c - dz0 * sn, 0, dx0 * sn + dz0 * c);
        const reach = ang === 0 ? len + BODY_RADIUS : len * c + BODY_RADIUS * 0.8;
        s.origin.set(p.x, f + h, p.z);
        const hit = cast(s.origin, s.dir, reach);
        if (hit && hit.distance < reach - 0.005) return false;
      }
    }
    const nx = THREE.MathUtils.clamp(p.x + dx, POS_MIN.x, POS_MAX.x);
    const nz = THREE.MathUtils.clamp(p.z + dz, POS_MIN.z, POS_MAX.z);
    const nf = probeFloor(nx, nz, f + MAX_STEP_UP + 0.05);
    if (nf === null) return false;
    if (nf - f > MAX_STEP_UP || f - nf > MAX_STEP_DOWN) return false;
    // Only stairs, landing and deck can be stepped onto — small props on the
    // floor (robot vacuum, rugs' edges, pet bowls…) are walked around instead
    // of making the camera hop up and down.
    if (nf - f > 0.06 && !s.floorIsArchitecture) return false;
    p.x = nx;
    p.z = nz;
    floorY.current = nf;
    return true;
  };

  /** Move with wall sliding: full step, else each axis on its own. */
  /**
   * Move, gliding around obstacles: straight ahead first, then angled
   * detours (preferring the side that worked last), then wall sliding.
   */
  /** Open space along a direction at body height, capped at LOOKAHEAD_MAX. */
  const freeDistance = (dirX: number, dirZ: number) => {
    const s = scratch.current;
    const p = pos.current;
    let free = LOOKAHEAD_MAX;
    s.dir.set(dirX, 0, dirZ);
    for (const h of PROBE_HEIGHTS) {
      s.origin.set(p.x, floorY.current + h, p.z);
      const hit = cast(s.origin, s.dir, free);
      if (hit) free = Math.min(free, hit.distance);
    }
    return free;
  };

  /**
   * Look ahead and veer early toward the most open direction when the way
   * forward is closing in, so the walker flows around posts and corners
   * instead of walking into them (or into pockets it can't back out of).
   */
  const updateHeading = (dirX: number, dirZ: number, dt: number) => {
    let target = 0;
    if (freeDistance(dirX, dirZ) < LOOKAHEAD_CLEAR) {
      let best = -Infinity;
      for (const a of LOOKAHEAD_ANGLES) {
        for (const side of [steerSide.current, -steerSide.current]) {
          const ang = a * side;
          const c = Math.cos(ang);
          const sn = Math.sin(ang);
          const free = freeDistance(dirX * c - dirZ * sn, dirX * sn + dirZ * c);
          if (free < LOOKAHEAD_MIN_OPEN) continue;
          const score =
            free - Math.abs(ang) * 0.35 + (side === steerSide.current ? 0.25 : 0);
          if (score > best) {
            best = score;
            target = ang;
          }
        }
      }
      if (target !== 0) steerSide.current = Math.sign(target);
    }
    heading.current += (target - heading.current) * (1 - Math.exp(-9 * dt));
  };

  const moveWithSlide = (dx: number, dz: number, dt = 1 / 60) => {
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      updateHeading(dx / len, dz / len, dt);
      if (Math.abs(heading.current) > 0.01) {
        const c = Math.cos(heading.current);
        const sn = Math.sin(heading.current);
        const rx = dx * c - dz * sn;
        const rz = dx * sn + dz * c;
        if (tryMove(rx, rz)) return true;
      }
    }
    if (tryMove(dx, dz)) return true;
    for (const a of STEER_ANGLES) {
      for (const side of [steerSide.current, -steerSide.current]) {
        const ang = a * side;
        const c = Math.cos(ang);
        const s2 = Math.sin(ang);
        // Shorter step on sharper detours so it feels like easing round
        const k = Math.cos(a) * 0.9 + 0.1;
        if (tryMove((dx * c - dz * s2) * k, (dx * s2 + dz * c) * k)) {
          steerSide.current = side;
          return true;
        }
      }
    }
    return tryMove(dx, 0) || tryMove(0, dz);
  };

  const currentLevel = (): ExploreLevel => levelForFloor(floorY.current);

  const setRoute = (
    target: { x: number; z: number } | null,
    targetLevel: ExploreLevel
  ) => {
    const from = currentLevel();
    let pts: Array<[number, number]> = [];
    if (from !== targetLevel) {
      pts = targetLevel === "upper" ? [...STAIR_ROUTE_UP] : [...STAIR_ROUTE_DOWN];
      // Join mid-route only when already standing on the stairs / landing;
      // from anywhere else, walk to the foot (or head) of the stairs first.
      let best = 0;
      for (let i = pts.length - 1; i > 0; i--) {
        const [x, z] = pts[i];
        if (Math.hypot(x - pos.current.x, z - pos.current.z) < 1.2) {
          best = i;
          break;
        }
      }
      pts = pts.slice(best);
    }
    const r = pts.map(([x, z]) => ({ x, z }));
    if (target) r.push(target);
    route.current = r;
    routeStall.current = 0;
    wheelVel.current = 0;
  };

  /**
   * Click-to-go never parks you inside furniture: if the spot is on or right
   * next to a piece, slide it to the nearest edge of that piece instead.
   */
  const clearStopSpot = (x: number, z: number, level: ExploreLevel) => {
    let px = x;
    let pz = z;
    const upper = level === "upper";
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (const b of passableBoxes.current) {
        if ((b.min.y >= 2.85) !== upper) continue;
        const minX = b.min.x - STOP_CLEARANCE;
        const maxX = b.max.x + STOP_CLEARANCE;
        const minZ = b.min.z - STOP_CLEARANCE;
        const maxZ = b.max.z + STOP_CLEARANCE;
        if (px <= minX || px >= maxX || pz <= minZ || pz >= maxZ) continue;
        // Push out through the closest side
        const options: Array<[number, number, number]> = [
          [px - minX, minX - 0.01, pz],
          [maxX - px, maxX + 0.01, pz],
          [pz - minZ, px, minZ - 0.01],
          [maxZ - pz, px, maxZ + 0.01],
        ];
        options.sort((a, b2) => a[0] - b2[0]);
        const pick =
          options.find(
            ([, ox, oz]) =>
              ox > POS_MIN.x && ox < POS_MAX.x && oz > POS_MIN.z && oz < POS_MAX.z
          ) ?? options[0];
        px = pick[1];
        pz = pick[2];
        moved = true;
      }
      if (!moved) break;
    }
    return { x: px, z: pz };
  };

  // ── explore enter / exit ──────────────────────────────────────────────────
  const stopExplore = () => {
    exploring.current = false;
    explorePose.active = false;
    route.current = [];
    wheelVel.current = 0;
    vel.current.set(0, 0);
    if (controlsRef.current) controlsRef.current.enabled = true;
  };

  const startExplore = () => {
    const dir = camera.getWorldDirection(scratch.current.tmp);
    yaw.current = Math.atan2(-dir.x, -dir.z);
    pitch.current = THREE.MathUtils.clamp(Math.asin(dir.y), -PITCH_LIMIT, PITCH_LIMIT);
    lookYaw.current = yaw.current;
    lookPitch.current = pitch.current;
    pos.current.copy(camera.position);
    const collected = collectColliders(scene);
    colliders.current = collected.solid;
    passableBoxes.current = collected.passable;
    const f = probeFloor(pos.current.x, pos.current.z, pos.current.y - 0.3);
    floorY.current = f ?? Math.max(0, pos.current.y - EYE_HEIGHT);
    camera.rotation.order = "YXZ";
    idleTime.current = 0;
    exploring.current = true;
    explorePose.active = true;
    if (controlsRef.current) controlsRef.current.enabled = false;
    // On arrival the room is the one that was picked; room tracking only
    // takes over once the visitor actually walks somewhere.
    const z =
      activeView === "overview"
        ? zoneAt(pos.current.x, floorY.current, pos.current.z)
        : (activeView as RoomId);
    zone.current = z;
    zoneCandidate.current = z;
    walkedSinceArrival.current = false;
    onZoneChangeRef.current?.(z);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      reducedMotion.current = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }
    return () => {
      explorePose.active = false;
    };
  }, []);

  // ── view / focus changes → fly transition ─────────────────────────────────
  useEffect(() => {
    const focusCam = focusedDevice ? DEVICE_FOCUS_PRESETS[focusedDevice] : null;
    const preset = ROOM_MAP[activeView];

    // Remember where the visitor was walking before a device close-up
    if (focusedDevice && !prevFocus.current && exploring.current) {
      savedPose.current = {
        pos: camera.position.clone(),
        dir: camera.getWorldDirection(new THREE.Vector3()),
      };
    }
    const returningFromFocus =
      !focusedDevice &&
      !!prevFocus.current &&
      prevView.current === activeView &&
      !!savedPose.current;

    if (focusCam) {
      desiredPos.current.set(...focusCam.position);
      desiredTarget.current.set(...focusCam.target);
      desiredFov.current = focusCam.fov;
      driftAnchor.current.set(...focusCam.position);
    } else if (returningFromFocus && savedPose.current) {
      desiredPos.current.copy(savedPose.current.pos);
      desiredTarget.current
        .copy(savedPose.current.pos)
        .addScaledVector(savedPose.current.dir, 1.5);
      desiredFov.current = preset.fov;
      driftAnchor.current.copy(savedPose.current.pos);
      savedPose.current = null;
    } else {
      desiredPos.current.set(...preset.position);
      desiredTarget.current.set(...preset.target);
      desiredFov.current = preset.fov;
      driftAnchor.current.set(...preset.position);
      if (!focusedDevice) savedPose.current = null;
    }
    prevFocus.current = focusedDevice;
    prevView.current = activeView;
    driftClock.current = 0;
    stopExplore();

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, focusedDevice, resetCounter, camera]);

  // ── input: drag-to-look, wheel/pinch-to-walk, keyboard ────────────────────
  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let drag: { id: number; x: number; y: number; moved: boolean; touch: boolean } | null =
      null;
    let pinchDist = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (!exploring.current) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
        drag = null;
      } else if (pointers.size === 1) {
        drag = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          moved: false,
          touch: e.pointerType !== "mouse",
        };
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!exploring.current) return;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        wheelVel.current = THREE.MathUtils.clamp(
          wheelVel.current + (d - pinchDist) * 0.02,
          -MAX_SPEED,
          MAX_SPEED
        );
        pinchDist = d;
        route.current = [];
        idleTime.current = 0;
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 3) return;
      if (!drag.moved) {
        drag.moved = true;
        document.body.style.cursor = "grabbing";
        // Skip 3D hover ray-casting while looking around: it is the costly
        // part of every mouse move and nothing can be hovered mid-drag anyway.
        getState().setEvents({ enabled: false });
        floorCursor.visible = false;
        notifyExploreInteraction();
      }
      const sens = drag.touch ? TOUCH_LOOK_SENS : LOOK_SENS;
      // "Grab the room" feel (like street-view tours)
      lookYaw.current += dx * sens;
      lookPitch.current = THREE.MathUtils.clamp(
        lookPitch.current + dy * sens,
        -PITCH_LIMIT,
        PITCH_LIMIT
      );
      drag.x = e.clientX;
      drag.y = e.clientY;
      idleTime.current = 0;
    };

    const onPointerUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (drag && drag.id === e.pointerId) {
        if (drag.moved) {
          document.body.style.cursor = "auto";
          getState().setEvents({ enabled: true });
        }
        drag = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!exploring.current) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
      const amount = THREE.MathUtils.clamp(e.deltaY * unit, -240, 240);
      wheelVel.current = THREE.MathUtils.clamp(
        wheelVel.current - amount * WHEEL_IMPULSE,
        -MAX_SPEED,
        MAX_SPEED
      );
      route.current = [];
      idleTime.current = 0;
      notifyExploreInteraction();
    };

    const MOVE_KEYS = new Set([
      "w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift",
    ]);
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (!MOVE_KEYS.has(k) || !exploring.current) return;
      if (k.startsWith("arrow")) e.preventDefault();
      if (!keys.current.has(k) && k !== "shift") notifyExploreInteraction();
      keys.current.add(k);
      route.current = [];
      idleTime.current = 0;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => keys.current.clear();

    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [gl, getState]);

  // ── commands from UI (floor clicks, floor plan, stair markers) ────────────
  useEffect(
    () =>
      onExploreCommand((cmd) => {
        if (!exploring.current) return;
        idleTime.current = 0;
        if (cmd.type === "walkTo") {
          const lvl = levelForFloor(cmd.y);
          setRoute(clearStopSpot(cmd.x, cmd.z, lvl), lvl);
        } else if (cmd.type === "walkToPlan") {
          const lvl: ExploreLevel =
            currentLevel() === "upper" && onDeckFootprint(cmd.x, cmd.z)
              ? "upper"
              : "ground";
          setRoute(clearStopSpot(cmd.x, cmd.z, lvl), lvl);
        } else if (cmd.type === "stairs") {
          const target = cmd.dir === "up" ? "upper" : "ground";
          if (currentLevel() === target) return;
          setRoute(null, target);
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // ── per-frame update ──────────────────────────────────────────────────────
  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(delta, 0.05);
    const isOverview = activeView === "overview" && !focusedDevice;
    const exploreAllowed = !isOverview && !focusedDevice;

    if (isTransitioning.current) {
      const speed = focusedDevice ? 5.2 : 4.2;
      const alpha = 1 - Math.exp(-speed * dt);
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
      controls.update();
      if (!isTransitioning.current && exploreAllowed) startExplore();
      return;
    }

    if (exploreAllowed && !exploring.current) startExplore();

    if (exploring.current) {
      updateExplore(dt, controls);
      return;
    }

    // ── orbit mode (overview / device close-up) ──
    if (idleDrift && !focusedDevice && !userInteracting.current && !reducedMotion.current) {
      driftClock.current += dt;
      const swayX = Math.sin(driftClock.current * 0.34) * (isOverview ? 0.35 : 0.075);
      const swayY = Math.sin(driftClock.current * 0.22) * (isOverview ? 0.14 : 0.025);
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, driftAnchor.current.x + swayX, 0.04);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, driftAnchor.current.y + swayY, 0.04);
    }

    if (!isOverview) {
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -4.62, 4.62);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.1, 4.95);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -4.45, 4.55);
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, POS_MIN.x, POS_MAX.x);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, POS_MIN.y, POS_MAX.y);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, POS_MIN.z, POS_MAX.z);
    }
    controls.update();
  });

  const updateExplore = (dt: number, controls: OrbitControlsImpl) => {
    const k = keys.current;
    let fwd = 0;
    let strafe = 0;
    let turn = 0;
    if (k.has("w") || k.has("arrowup")) fwd += 1;
    if (k.has("s") || k.has("arrowdown")) fwd -= 1;
    if (k.has("d")) strafe += 1;
    if (k.has("a")) strafe -= 1;
    if (k.has("arrowleft")) turn += 1;
    if (k.has("arrowright")) turn -= 1;
    const keySpeed = WALK_SPEED * (k.has("shift") ? RUN_MULT : 1);

    // Ease the view toward the drag target: smooth even when mouse events
    // arrive unevenly, but still tight enough to feel direct.
    const look = 1 - Math.exp(-LOOK_SMOOTHING * dt);
    yaw.current = lerpAngle(yaw.current, lookYaw.current, look);
    pitch.current = THREE.MathUtils.lerp(pitch.current, lookPitch.current, look);

    if (turn !== 0) {
      yaw.current += turn * 1.7 * dt;
      lookYaw.current += turn * 1.7 * dt;
    }

    wheelVel.current *= Math.exp(-3.6 * dt);
    if (Math.abs(wheelVel.current) < 0.03) wheelVel.current = 0;

    const manual = fwd !== 0 || strafe !== 0 || wheelVel.current !== 0;
    if (manual && route.current.length) route.current = [];

    const smooth = 1 - Math.exp(-10 * dt);
    vel.current.x = THREE.MathUtils.lerp(vel.current.x, fwd * keySpeed + wheelVel.current, smooth);
    vel.current.y = THREE.MathUtils.lerp(vel.current.y, strafe * keySpeed, smooth);

    const sinY = Math.sin(yaw.current);
    const cosY = Math.cos(yaw.current);
    let dx = (-sinY * vel.current.x + cosY * vel.current.y) * dt;
    let dz = (-cosY * vel.current.x - sinY * vel.current.y) * dt;

    if (route.current.length && !manual) {
      const wp = route.current[0];
      const tx = wp.x - pos.current.x;
      const tz = wp.z - pos.current.z;
      const d = Math.hypot(tx, tz);
      const arrive = route.current.length > 1 ? 0.22 : 0.1;
      if (d < arrive) {
        route.current.shift();
        dx = 0;
        dz = 0;
      } else {
        const sp = Math.min(ROUTE_SPEED, d * 2.6 + 0.35);
        dx = (tx / d) * sp * dt;
        dz = (tz / d) * sp * dt;
        const t = 1 - Math.exp(-3.4 * dt);
        yaw.current = lerpAngle(yaw.current, Math.atan2(-tx, -tz), t);
        pitch.current = THREE.MathUtils.lerp(pitch.current, -0.08, t * 0.6);
        lookYaw.current = yaw.current;
        lookPitch.current = pitch.current;
      }
      idleTime.current = 0;
    }

    if (dx !== 0 || dz !== 0) {
      const moved = moveWithSlide(dx, dz, dt);
      if (!moved) {
        if (route.current.length) {
          routeStall.current += dt;
          if (routeStall.current > 0.6) route.current = [];
        }
        wheelVel.current *= 0.6;
      } else {
        routeStall.current = 0;
        walkedSinceArrival.current = true;
      }
      idleTime.current = 0;
    } else {
      idleTime.current += dt;
    }

    // Eye height follows the walked surface (smooth stair climbing)
    const p = pos.current;
    p.y = THREE.MathUtils.lerp(p.y, floorY.current + EYE_HEIGHT, 1 - Math.exp(-7 * dt));

    camera.position.copy(p);
    if (idleDrift && !reducedMotion.current && idleTime.current > 3) {
      swayClock.current += dt;
      const fade = Math.min(1, (idleTime.current - 3) / 2);
      camera.position.x += Math.sin(swayClock.current * 0.34) * 0.03 * fade;
      camera.position.y += Math.sin(swayClock.current * 0.22) * 0.012 * fade;
    }
    camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");

    // Keep the orbit target ahead of the eye so close-ups start smoothly
    const dir = camera.getWorldDirection(scratch.current.tmp);
    controls.target.copy(camera.position).addScaledVector(dir, 1.5);

    explorePose.x = p.x;
    explorePose.y = p.y;
    explorePose.z = p.z;
    explorePose.yaw = yaw.current;
    explorePose.floorY = floorY.current;
    explorePose.level = currentLevel();

    // Room tracking with a short hysteresis so doorways don't flicker
    const z = walkedSinceArrival.current
      ? zoneAt(p.x, floorY.current, p.z)
      : zone.current;
    if (z && z !== zone.current) {
      if (z !== zoneCandidate.current) {
        zoneCandidate.current = z;
        zoneTimer.current = 0;
      }
      zoneTimer.current += dt;
      if (zoneTimer.current > 0.25) {
        zone.current = z;
        onZoneChangeRef.current?.(z);
      }
    } else {
      zoneCandidate.current = z;
      zoneTimer.current = 0;
    }
  };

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
