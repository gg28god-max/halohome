import { QualityTier, RoomId } from "@/lib/rooms";
import { AudioMix, DEFAULT_AUDIO_MIX } from "@/lib/soundscape";
import { DEFAULT_SMART_HOME, SmartHomeState } from "@/lib/smarthome";

export interface PersistedHaloState {
  room: RoomId;
  quality: QualityTier;
  idleDrift: boolean;
  audioMix: AudioMix;
  home: SmartHomeState;
}

const STORAGE_KEY = "halohome_state_v1";

export function getDefaultPersistedState(): PersistedHaloState {
  return {
    room: "studio",
    quality: "balanced",
    idleDrift: false,
    audioMix: { ...DEFAULT_AUDIO_MIX },
    home: { ...DEFAULT_SMART_HOME },
  };
}

export function loadPersistedState(): PersistedHaloState {
  const fallback = getDefaultPersistedState();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedHaloState>;

    return {
      room:
        parsed.room === "studio" ||
        parsed.room === "kitchen" ||
        parsed.room === "mezzanine" ||
        parsed.room === "entry" ||
        parsed.room === "bathroom"
          ? parsed.room
          : fallback.room,
      quality:
        parsed.quality === "perf" ||
        parsed.quality === "balanced" ||
        parsed.quality === "high"
          ? parsed.quality
          : fallback.quality,
      idleDrift: typeof parsed.idleDrift === "boolean" ? parsed.idleDrift : false,
      audioMix: {
        ...DEFAULT_AUDIO_MIX,
        ...(parsed.audioMix ?? {}),
      },
      home: {
        ...DEFAULT_SMART_HOME,
        ...(parsed.home ?? {}),
        lights: {
          ...DEFAULT_SMART_HOME.lights,
          ...(parsed.home?.lights ?? {}),
        },
        climate: {
          ...DEFAULT_SMART_HOME.climate,
          ...(parsed.home?.climate ?? {}),
        },
        security: {
          ...DEFAULT_SMART_HOME.security,
          ...(parsed.home?.security ?? {}),
        },
        appliances: {
          ...DEFAULT_SMART_HOME.appliances,
          ...(parsed.home?.appliances ?? {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: PersistedHaloState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode errors
  }
}
