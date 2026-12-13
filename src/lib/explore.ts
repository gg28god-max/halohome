import type { RoomId } from "./rooms";

/**
 * Free-roam "explore" navigation shared state.
 *
 * The 3D camera controller (LoftScene › CameraRig) writes the live pose here
 * every frame; 2D UI (mini floor plan, stair buttons) reads it in its own
 * rAF loop. No React state is touched per frame.
 */

export type ExploreLevel = "ground" | "upper";

export interface ExplorePose {
  /** True while the walk / look controller owns the camera. */
  active: boolean;
  x: number;
  y: number;
  z: number;
  /** Heading in radians (0 = looking toward -Z / North). */
  yaw: number;
  floorY: number;
  level: ExploreLevel;
}

export const explorePose: ExplorePose = {
  active: false,
  x: 0,
  y: 1.6,
  z: 0,
  yaw: 0,
  floorY: 0,
  level: "ground",
};

/** Eye height above the walked surface (m). */
export const EYE_HEIGHT = 1.62;
/** Mezzanine deck surface height (m). */
export const MEZZANINE_FLOOR_Y = 2.98;
/** Anything walkable above this is the upper level. */
export const UPPER_LEVEL_MIN_Y = 2.5;

export function levelForFloor(y: number): ExploreLevel {
  return y > UPPER_LEVEL_MIN_Y ? "upper" : "ground";
}

/**
 * Stair route (x, z) measured from the KB3D loft geometry: three entry steps
 * rising toward -X onto a landing (y≈0.55), then a straight flight toward -Z
 * arriving on the mezzanine deck through the stairwell opening (z≈-0.3).
 */
export const STAIR_ROUTE_UP: Array<[number, number]> = [
  [2.4, 3.9], // in front of the first step (entry side)
  [0.55, 3.95], // landing
  [0.55, 2.9], // start of main flight
  [0.55, -0.75], // top: on the mezzanine deck
];

export const STAIR_ROUTE_DOWN: Array<[number, number]> = [
  [0.55, -0.75],
  [0.55, 2.9],
  [0.55, 3.95],
  [2.4, 3.9],
];

/** Where the floating "Go upstairs / downstairs" markers sit. */
export const STAIR_MARKER_BOTTOM: [number, number, number] = [2.2, 1.35, 3.9];
export const STAIR_MARKER_TOP: [number, number, number] = [0.55, 4.15, -0.95];

/** Which room the walker is in, from position + walked surface. */
export function zoneAt(x: number, floorY: number, z: number): RoomId {
  if (floorY > UPPER_LEVEL_MIN_Y) return "mezzanine";
  if (x < -0.1 && z > 1.75) return "bathroom";
  if (x > 1.1 && z > 3.45) return "entry";
  if (x > 1.1) return "kitchen";
  return "studio";
}

// ── Commands from UI → camera controller ─────────────────────────────────────

export type ExploreCommand =
  | { type: "walkTo"; x: number; y: number; z: number }
  | { type: "walkToPlan"; x: number; z: number }
  | { type: "stairs"; dir: "up" | "down" };

type Listener = (cmd: ExploreCommand) => void;
const listeners = new Set<Listener>();

export function sendExploreCommand(cmd: ExploreCommand) {
  for (const l of listeners) l(cmd);
}

export function onExploreCommand(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

// ── "User moved" signal (dismisses the first-visit hint) ─────────────────────

type MoveListener = () => void;
const moveListeners = new Set<MoveListener>();

export function notifyExploreInteraction() {
  for (const l of moveListeners) l();
}

export function onExploreInteraction(fn: MoveListener): () => void {
  moveListeners.add(fn);
  return () => {
    moveListeners.delete(fn);
  };
}

// ── Hovered walkable floor point (3D cursor ring) ─────────────────────────────

export const floorCursor = {
  visible: false,
  x: 0,
  y: 0,
  z: 0,
};
