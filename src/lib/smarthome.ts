import { MoodId, RoomId } from "@/lib/rooms";

export type SmartSceneId =
  | "morning"
  | "work"
  | "cinema"
  | "hosting"
  | "goodnight"
  | "away";

export type ClimateMode = "eco" | "cool" | "heat";

export interface SmartLights {
  living: number; // 0-100
  kitchen: number; // 0-100
  mezzanine: number; // 0-100
  corner: number; // 0-100
  bathroom: number; // 0-100
  tvBias: number; // 0-100
}

export interface SmartClimate {
  targetTemp: number; // °F
  mode: ClimateMode;
  humidity: number; // %
}

export interface SmartSecurity {
  entryLocked: boolean;
  bathroomDoorOpen: boolean;
  camLiving: boolean;
  camEntry: boolean;
  camKitchen: boolean;
}

export type StoveMode = "off" | "simmer" | "bake";

export interface SmartAppliances {
  coffeeBrewing: boolean;
  kettleReady: boolean;
  hoodSpeed: 0 | 1 | 2;
  stoveMode: StoveMode;
  robotVacuum: boolean;
  humidifier: boolean;
  fridgePowerCool: boolean;
  soundbarOn: boolean;
  catFeederDispensing: boolean;
  catFeederMeals: number;
}

export interface SmartHomeState {
  activeScene: SmartSceneId | null;
  mood: MoodId;
  lights: SmartLights;
  tvPower: boolean;
  tvMode: "cinema" | "dashboard";
  shadesClosed: number; // 0 (open) -> 100 (closed), wired in Step 2
  climate: SmartClimate;
  security: SmartSecurity;
  appliances: SmartAppliances;
}

export interface SmartScenePreset {
  id: SmartSceneId;
  label: string;
  tagline: string;
  patch: Partial<SmartHomeState>;
}

export const DEFAULT_SMART_HOME: SmartHomeState = {
  activeScene: "work",
  mood: "golden",
  lights: {
    living: 80,
    kitchen: 85,
    mezzanine: 65,
    corner: 90,
    bathroom: 75,
    tvBias: 80,
  },
  tvPower: true,
  tvMode: "dashboard",
  shadesClosed: 0,
  climate: {
    targetTemp: 71,
    mode: "eco",
    humidity: 44,
  },
  security: {
    entryLocked: true,
    bathroomDoorOpen: true,
    camLiving: true,
    camEntry: true,
    camKitchen: true,
  },
  appliances: {
    coffeeBrewing: false,
    kettleReady: false,
    hoodSpeed: 0,
    stoveMode: "off",
    robotVacuum: false,
    humidifier: true,
    fridgePowerCool: false,
    soundbarOn: true,
    catFeederDispensing: false,
    catFeederMeals: 2,
  },
};

export const SMART_SCENES: SmartScenePreset[] = [
  {
    id: "morning",
    label: "Morning",
    tagline: "Crisp daylight & fresh coffee",
    patch: {
      mood: "day",
      lights: {
        living: 45,
        kitchen: 95,
        mezzanine: 55,
        corner: 30,
        bathroom: 85,
        tvBias: 35,
      },
      tvPower: true,
      tvMode: "dashboard",
      shadesClosed: 0,
      climate: { targetTemp: 70, mode: "eco", humidity: 43 },
      security: { entryLocked: true, bathroomDoorOpen: true, camLiving: true, camEntry: true, camKitchen: true },
      appliances: { coffeeBrewing: true, kettleReady: true, hoodSpeed: 0, stoveMode: "off", robotVacuum: false, humidifier: false, fridgePowerCool: false, soundbarOn: false, catFeederDispensing: false, catFeederMeals: 1 },
    },
  },
  {
    id: "work",
    label: "Work",
    tagline: "Balanced loft focus & daylight",
    patch: {
      mood: "day",
      lights: {
        living: 70,
        kitchen: 80,
        mezzanine: 40,
        corner: 65,
        bathroom: 50,
        tvBias: 55,
      },
      tvPower: true,
      tvMode: "dashboard",
      shadesClosed: 15,
      climate: { targetTemp: 70, mode: "cool", humidity: 42 },
      security: { entryLocked: true, bathroomDoorOpen: true, camLiving: true, camEntry: true, camKitchen: true },
      appliances: { coffeeBrewing: false, kettleReady: true, hoodSpeed: 0, stoveMode: "off", robotVacuum: false, humidifier: true, fridgePowerCool: false, soundbarOn: false, catFeederDispensing: false, catFeederMeals: 2 },
    },
  },
  {
    id: "cinema",
    label: "Cinema",
    tagline: "Midnight dim, warm lamp & OLED",
    patch: {
      mood: "night",
      lights: {
        living: 15,
        kitchen: 10,
        mezzanine: 15,
        corner: 85,
        bathroom: 25,
        tvBias: 100,
      },
      tvPower: true,
      tvMode: "cinema",
      shadesClosed: 90,
      climate: { targetTemp: 71, mode: "eco", humidity: 45 },
      security: { entryLocked: true, bathroomDoorOpen: false, camLiving: false, camEntry: true, camKitchen: false },
      appliances: { coffeeBrewing: false, kettleReady: false, hoodSpeed: 0, stoveMode: "off", robotVacuum: false, humidifier: false, fridgePowerCool: false, soundbarOn: true, catFeederDispensing: false, catFeederMeals: 3 },
    },
  },
  {
    id: "hosting",
    label: "Hosting",
    tagline: "Golden Hour warmth across all zones",
    patch: {
      mood: "golden",
      lights: {
        living: 90,
        kitchen: 100,
        mezzanine: 75,
        corner: 95,
        bathroom: 80,
        tvBias: 85,
      },
      tvPower: true,
      tvMode: "cinema",
      shadesClosed: 0,
      climate: { targetTemp: 69, mode: "cool", humidity: 44 },
      security: { entryLocked: false, bathroomDoorOpen: true, camLiving: false, camEntry: true, camKitchen: false },
      appliances: { coffeeBrewing: true, kettleReady: false, hoodSpeed: 1, stoveMode: "simmer", robotVacuum: false, humidifier: false, fridgePowerCool: true, soundbarOn: true, catFeederDispensing: false, catFeederMeals: 2 },
    },
  },
  {
    id: "goodnight",
    label: "Goodnight",
    tagline: "Mezzanine wind-down & locked entry",
    patch: {
      mood: "night",
      lights: {
        living: 0,
        kitchen: 0,
        mezzanine: 35,
        corner: 20,
        bathroom: 15,
        tvBias: 20,
      },
      tvPower: false,
      tvMode: "dashboard",
      shadesClosed: 100,
      climate: { targetTemp: 68, mode: "eco", humidity: 46 },
      security: { entryLocked: true, bathroomDoorOpen: false, camLiving: false, camEntry: true, camKitchen: false },
      appliances: { coffeeBrewing: false, kettleReady: false, hoodSpeed: 0, stoveMode: "off", robotVacuum: false, humidifier: true, fridgePowerCool: false, soundbarOn: false, catFeederDispensing: false, catFeederMeals: 3 },
    },
  },
  {
    id: "away",
    label: "Away",
    tagline: "All off, secured & eco standby",
    patch: {
      mood: "day",
      lights: {
        living: 0,
        kitchen: 0,
        mezzanine: 0,
        corner: 0,
        bathroom: 0,
        tvBias: 0,
      },
      tvPower: false,
      tvMode: "dashboard",
      shadesClosed: 75,
      climate: { targetTemp: 75, mode: "eco", humidity: 45 },
      security: { entryLocked: true, bathroomDoorOpen: false, camLiving: false, camEntry: true, camKitchen: false },
      appliances: { coffeeBrewing: false, kettleReady: false, hoodSpeed: 0, stoveMode: "off", robotVacuum: true, humidifier: false, fridgePowerCool: false, soundbarOn: false, catFeederDispensing: false, catFeederMeals: 2 },
    },
  },
];

export interface RoomTelemetry {
  temp: number;
  activeLights: number;
  watts: number;
}

export interface HomeTelemetry {
  totalWatts: number;
  activeDevices: number;
  rooms: Record<RoomId, RoomTelemetry>;
}

/**
 * Computes realistic live wattage and per-room status from current SmartHomeState.
 */
export function computeTelemetry(state: SmartHomeState): HomeTelemetry {
  const wLiving = Math.round((state.lights.living / 100) * 36);
  const wCorner = Math.round((state.lights.corner / 100) * 14);
  const wTvBias = Math.round((state.lights.tvBias / 100) * 12);
  const wTv = state.tvPower ? 95 : 2;
  const wSoundbar = state.appliances.soundbarOn ? 28 : 3;
  const wBath = Math.round((state.lights.bathroom / 100) * 16);
  const wRoomba = state.appliances.robotVacuum ? 45 : 4;

  const wKitchen = Math.round((state.lights.kitchen / 100) * 44);
  const wFridge = state.appliances.fridgePowerCool ? 42 : 18;
  const wCatFeeder = state.appliances.catFeederDispensing ? 12 : 2;
  const wCoffee = state.appliances.coffeeBrewing ? 680 : 0;
  const wKettle = state.appliances.kettleReady ? 120 : 0;
  const wHood =
    state.appliances.hoodSpeed === 2
      ? 95
      : state.appliances.hoodSpeed === 1
        ? 45
        : 0;
  const wStove =
    state.appliances.stoveMode === "bake"
      ? 1450
      : state.appliances.stoveMode === "simmer"
        ? 950
        : 0;

  const wMezz = Math.round((state.lights.mezzanine / 100) * 28);
  const wHumidifier = state.appliances.humidifier ? 24 : 1;
  const wHvac =
    state.climate.mode === "eco" ? 28 : state.climate.mode === "cool" ? 185 : 210;
  const wCams =
    (state.security.camLiving ? 4 : 1) +
    (state.security.camEntry ? 4 : 1) +
    (state.security.camKitchen ? 4 : 1);
  const wBase = 6; // Hub standby

  const livingActive =
    (state.lights.living > 0 ? 1 : 0) +
    (state.lights.corner > 0 ? 1 : 0) +
    (state.tvPower ? 1 : 0) +
    (state.appliances.soundbarOn ? 1 : 0) +
    (state.appliances.robotVacuum ? 1 : 0) +
    (state.security.camLiving ? 1 : 0);

  const kitchenActive =
    (state.lights.kitchen > 0 ? 1 : 0) +
    (state.appliances.coffeeBrewing ? 1 : 0) +
    (state.appliances.kettleReady ? 1 : 0) +
    (state.appliances.hoodSpeed > 0 ? 1 : 0) +
    (state.appliances.stoveMode !== "off" ? 1 : 0) +
    (state.appliances.catFeederDispensing ? 1 : 0) +
    (state.security.camKitchen ? 1 : 0) +
    (state.security.camEntry ? 1 : 0);

  const mezzActive =
    (state.lights.mezzanine > 0 ? 1 : 0) +
    (state.appliances.humidifier ? 1 : 0);

  const activeDevices =
    livingActive +
    kitchenActive +
    mezzActive +
    (state.lights.bathroom > 0 ? 1 : 0) +
    (state.lights.tvBias > 0 ? 1 : 0);

  const totalWatts =
    wLiving +
    wCorner +
    wTvBias +
    wTv +
    wSoundbar +
    wBath +
    wRoomba +
    wKitchen +
    wFridge +
    wCatFeeder +
    wCoffee +
    wKettle +
    wHood +
    wStove +
    wMezz +
    wHumidifier +
    wHvac +
    wCams +
    wBase;

  return {
    totalWatts,
    activeDevices,
    rooms: {
      studio: {
        temp: state.climate.targetTemp,
        activeLights:
          (state.lights.living > 0 ? 1 : 0) + (state.lights.corner > 0 ? 1 : 0),
        watts: wLiving + wCorner + wTvBias + wTv + wSoundbar + wRoomba,
      },
      kitchen: {
        temp:
          state.climate.targetTemp +
          (state.appliances.coffeeBrewing || state.appliances.stoveMode !== "off"
            ? 1
            : 0),
        activeLights: state.lights.kitchen > 0 ? 1 : 0,
        watts: wKitchen + wFridge + wCatFeeder + wCoffee + wKettle + wHood + wStove,
      },
      mezzanine: {
        temp: state.climate.targetTemp + 1,
        activeLights: state.lights.mezzanine > 0 ? 1 : 0,
        watts: wMezz + wHumidifier,
      },
      entry: {
        temp: state.climate.targetTemp,
        activeLights: state.lights.kitchen > 0 ? 1 : 0,
        watts: wKitchen,
      },
      bathroom: {
        temp: state.climate.targetTemp,
        activeLights: state.lights.bathroom > 0 ? 1 : 0,
        watts: wBath,
      },
    },
  };
}
