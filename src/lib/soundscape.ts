export type SoundChannelId = "rain" | "cafe" | "focus" | "vinyl";

export type AudioMix = Record<SoundChannelId, number>;

export const DEFAULT_AUDIO_MIX: AudioMix = {
  rain: 0,
  cafe: 0,
  focus: 0,
  vinyl: 0,
};

export interface SoundChannelMeta {
  id: SoundChannelId;
  label: string;
  description: string;
}

export const SOUND_CHANNELS: SoundChannelMeta[] = [
  { id: "rain", label: "Loft Rain", description: "Rain against tall glass" },
  { id: "cafe", label: "Warm Room", description: "Velvet brownian hum" },
  { id: "focus", label: "Deep Drift", description: "Warm harmonic bed" },
  { id: "vinyl", label: "Soft Vinyl", description: "Gentle crackle & air" },
];

export const MIX_PRESETS: Array<{ id: string; label: string; mix: AudioMix }> = [
  {
    id: "rainy_loft",
    label: "Rainy Loft",
    mix: { rain: 0.42, cafe: 0.25, focus: 0, vinyl: 0.18 },
  },
  {
    id: "deep_night",
    label: "Late Vinyl",
    mix: { rain: 0.22, cafe: 0, focus: 0.35, vinyl: 0.28 },
  },
  {
    id: "silent",
    label: "Mute All",
    mix: { rain: 0, cafe: 0, focus: 0, vinyl: 0 },
  },
];

interface ChannelGraph {
  gain: GainNode;
  nodes: AudioNode[];
}

/**
 * Self-contained 4-channel Web Audio API layered soundscape mixer + completion chime.
 * Zero external audio files required.
 */
class LayeredSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channels: Partial<Record<SoundChannelId, ChannelGraph>> = {};
  private mix: AudioMix = { ...DEFAULT_AUDIO_MIX };
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    type: "pink" | "brown" | "vinyl"
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (type === "brown") {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.1;
        }
      } else if (type === "vinyl") {
        // Subtle warm vinyl surface hiss + sparse organic soft crackles
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lp = lp * 0.85 + white * 0.15;
          let sample = lp * 0.06;
          const r = Math.random();
          if (r > 0.99935) {
            sample += (Math.random() * 2 - 1) * 0.55;
          } else if (r > 0.9984) {
            sample += (Math.random() * 2 - 1) * 0.18;
          }
          data[i] = sample;
        }
      } else {
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  private ensureChannel(id: SoundChannelId): ChannelGraph | null {
    if (this.channels[id]) return this.channels[id]!;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.masterGain);
    const nodes: AudioNode[] = [gain];

    if (id === "rain") {
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, "pink");
      source.loop = true;

      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 180;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 1450;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(lowpass.frequency);

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(gain);

      source.start();
      lfo.start();
      nodes.push(source, highpass, lowpass, lfo, lfoGain);
    } else if (id === "cafe") {
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, "brown");
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 410;

      const warmth = ctx.createBiquadFilter();
      warmth.type = "peaking";
      warmth.frequency.value = 155;
      warmth.gain.value = 4;

      source.connect(filter);
      filter.connect(warmth);
      warmth.connect(gain);

      source.start();
      nodes.push(source, filter, warmth);
    } else if (id === "focus") {
      const bed = ctx.createBufferSource();
      bed.buffer = this.createNoiseBuffer(ctx, "brown");
      bed.loop = true;

      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = "lowpass";
      bedFilter.frequency.value = 250;

      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.5;

      bed.connect(bedFilter);
      bedFilter.connect(bedGain);
      bedGain.connect(gain);

      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = "sine";
      oscB.type = "sine";
      oscA.frequency.value = 174;
      oscB.frequency.value = 178;

      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.055;

      oscA.connect(droneGain);
      oscB.connect(droneGain);
      droneGain.connect(gain);

      bed.start();
      oscA.start();
      oscB.start();
      nodes.push(bed, bedFilter, bedGain, oscA, oscB, droneGain);
    } else if (id === "vinyl") {
      const source = ctx.createBufferSource();
      source.buffer = this.createNoiseBuffer(ctx, "vinyl");
      source.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 650;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 4600;

      source.connect(hp);
      hp.connect(lp);
      lp.connect(gain);

      source.start();
      nodes.push(source, hp, lp);
    }

    const graph: ChannelGraph = { gain, nodes };
    this.channels[id] = graph;
    return graph;
  }

  public setMix(nextMix: AudioMix) {
    this.mix = { ...nextMix };
    const hasAnyActive = Object.values(this.mix).some((v) => v > 0.01);
    if (!hasAnyActive && !this.ctx) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    (Object.keys(this.mix) as SoundChannelId[]).forEach((id) => {
      const target = Math.max(0, Math.min(1, this.mix[id]));
      if (target > 0.01) {
        const ch = this.ensureChannel(id);
        if (ch) {
          ch.gain.gain.cancelScheduledValues(now);
          ch.gain.gain.setTargetAtTime(target * 0.72, now, 0.16);
        }
      } else if (this.channels[id]) {
        const ch = this.channels[id]!;
        ch.gain.gain.cancelScheduledValues(now);
        ch.gain.gain.setTargetAtTime(0, now, 0.14);
      }
    });
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.12);
    }
  }

  /**
   * Gentle singing-bowl completion chime when a focus timer finishes.
   */
  public playCompletionChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = [432, 648, 864];
    const gains = [0.16, 0.07, 0.035];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(gains[idx], now + 0.06);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 3.3);
    });
  }

  public dispose() {
    for (const ch of Object.values(this.channels)) {
      if (!ch) continue;
      for (const node of ch.nodes) {
        try {
          if (
            "stop" in node &&
            typeof (node as AudioBufferSourceNode).stop === "function"
          ) {
            (node as AudioBufferSourceNode).stop();
          }
          node.disconnect();
        } catch {
          // Ignore already stopped
        }
      }
    }
    this.channels = {};
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const soundscapeEngine = new LayeredSoundscapeEngine();
