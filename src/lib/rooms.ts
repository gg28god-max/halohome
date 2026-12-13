export type RoomId = "studio" | "kitchen" | "mezzanine" | "entry" | "bathroom";
export type ViewId = RoomId | "overview";
export type MoodId = "day" | "golden" | "night";
export type QualityTier = "perf" | "balanced" | "high";

export interface RoomPreset {
  id: ViewId;
  keyHint: string;
  name: string;
  subtitle: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
}

export interface MoodPreset {
  id: MoodId;
  label: string;
  background: string;
  fogColor: string;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  practicalIntensity: number;
  practicalColor: string;
  envPreset: "apartment" | "sunset" | "night";
  envIntensity: number;
}

/**
 * Exact architectural presets calibrated to KB3D_API_Loft_A_grp
 * (re-centered by +0.804 on X so interior spans X[-4.8, 4.8], Y[0, 5.73], Z[-4.56, 4.49]).
 */
export const ROOMS: RoomPreset[] = [
  {
    id: "studio",
    keyHint: "1",
    name: "Living Studio",
    subtitle: "Lounge, guitars & creative flow",
    position: [1.45, 1.72, -0.35],
    target: [-2.15, 1.05, -2.35],
    fov: 50,
    minDistance: 0.8,
    maxDistance: 5.5,
  },
  {
    id: "kitchen",
    keyHint: "2",
    name: "Kitchen Bar",
    subtitle: "Coffee ritual & chopping-block desk",
    position: [2.45, 1.78, 3.15],
    target: [2.85, 1.12, -2.15],
    fov: 50,
    minDistance: 0.8,
    maxDistance: 5.5,
  },
  {
    id: "mezzanine",
    keyHint: "3",
    name: "Mezzanine",
    subtitle: "Elevated loft & quiet reading perch",
    // Standing on the deck at the top of the stairs (walkable in explore mode)
    position: [0.85, 4.5, -1.05],
    target: [-1.9, 3.45, 0.7],
    fov: 50,
    minDistance: 0.8,
    maxDistance: 5.8,
  },
  {
    id: "entry",
    keyHint: "4",
    name: "Entry",
    subtitle: "Front smart lock, wall clock & dining bar",
    position: [3.85, 1.54, 0.22],
    target: [2.48, 1.42, 4.05],
    fov: 50,
    minDistance: 0.8,
    maxDistance: 5.8,
  },
  {
    id: "bathroom",
    keyHint: "5",
    name: "Bathroom",
    subtitle: "Vanity, slate tile & walk-in glass shower",
    // Just inside the door, clear of the frame so you can walk from here
    position: [-3.55, 1.58, 2.5],
    target: [-2.15, 1.16, 3.92],
    fov: 58,
    minDistance: 0.6,
    maxDistance: 3.4,
  },
];

export const OVERVIEW_PRESET: RoomPreset = {
  id: "overview",
  keyHint: "0",
  name: "Dollhouse",
  subtitle: "Full loft overview · click a room to enter",
  position: [8.8, 12.6, -9.0],
  target: [-0.25, 1.4, 0.15],
  fov: 45,
  minDistance: 4.5,
  maxDistance: 19.5,
};

export const ROOM_MAP: Record<ViewId, RoomPreset> = {
  studio: ROOMS[0],
  kitchen: ROOMS[1],
  mezzanine: ROOMS[2],
  entry: ROOMS[3],
  bathroom: ROOMS[4],
  overview: OVERVIEW_PRESET,
};

export const DOLLHOUSE_PINS: Array<{
  room: RoomId;
  label: string;
  keyHint: string;
  position: [number, number, number];
}> = [
  { room: "studio", label: "Living Studio", keyHint: "1", position: [-1.8, 1.65, -2.5] },
  { room: "kitchen", label: "Kitchen Bar", keyHint: "2", position: [2.95, 1.75, -0.6] },
  { room: "mezzanine", label: "Mezzanine", keyHint: "3", position: [-1.75, 4.15, 0.5] },
];

export const MOODS: MoodPreset[] = [
  {
    id: "day",
    label: "Daylight",
    background: "#1c2026",
    fogColor: "#1c2026",
    ambientColor: "#e6eef8",
    ambientIntensity: 0.05,
    hemiSky: "#d8e7fa",
    hemiGround: "#4a3a2e",
    hemiIntensity: 0.22,
    sunColor: "#fff3e0",
    sunIntensity: 11,
    // Direction toward the sun (normalised in LoftLighting). ~24° elevation from
    // the ESE: ray-cast against the 0.44 m-deep East window reveals to maximise
    // diagonal mullion shafts across the floor, kitchen island and I-beams.
    sunPosition: [9.0, 4.07, 1.59],
    practicalIntensity: 0.65,
    practicalColor: "#ffdfba",
    envPreset: "apartment",
    envIntensity: 0.72,
  },
  {
    id: "golden",
    label: "Golden Hour",
    background: "#1e1714",
    fogColor: "#1e1714",
    ambientColor: "#ffd8b8",
    ambientIntensity: 0.04,
    hemiSky: "#f5b884",
    hemiGround: "#3a281d",
    hemiIntensity: 0.2,
    sunColor: "#ffa055",
    sunIntensity: 11,
    // Very low (~13°) ENE sun: long raking shafts that reach the mezzanine bed.
    sunPosition: [9.65, 2.25, -1.36],
    practicalIntensity: 1.55,
    practicalColor: "#ffbe7a",
    envPreset: "sunset",
    envIntensity: 0.6,
  },
  {
    id: "night",
    label: "Midnight",
    background: "#0b0e14",
    fogColor: "#0b0e14",
    ambientColor: "#7e9ad0",
    ambientIntensity: 0.1,
    hemiSky: "#2a4168",
    hemiGround: "#151210",
    hemiIntensity: 0.24,
    sunColor: "#7ea2db",
    sunIntensity: 0.38,
    sunPosition: [-3.5, 5.2, -3.5],
    practicalIntensity: 2.65,
    practicalColor: "#ffbb73",
    envPreset: "night",
    envIntensity: 0.34,
  },
];

export const MOOD_MAP: Record<MoodId, MoodPreset> = {
  day: MOODS[0],
  golden: MOODS[1],
  night: MOODS[2],
};
