import { BusCategory, RoadSurfaceType, WeatherId } from '../game/constants';

export type AudioQualityMode = 'standard' | 'enhanced';

export function formatBilingualAnnouncement(
  stopNameEn: string,
  stopNameTa?: string,
  isDeparture: boolean = false,
  language: 'en' | 'ta_en' = 'ta_en'
): string {
  const cleanEn = stopNameEn.trim();
  const cleanTa = stopNameTa?.trim();
  if (language === 'ta_en' && cleanTa) {
    return isDeparture
      ? `புறப்படுகிறது: ${cleanTa}. Departing for ${cleanEn}. Please fasten your seatbelts.`
      : `அடுத்த நிறுத்தம்: ${cleanTa}. Next terminal stop: ${cleanEn}.`;
  }
  return isDeparture
    ? `Departing for ${cleanEn}. Please fasten your seatbelts.`
    : `Next terminal stop: ${cleanEn}.`;
}

interface EngineAcousticProfile {
  baseFreqHz: number;
  freqRangeHz: number;
  filterBaseHz: number;
  filterRangeHz: number;
  turboFactor: number;
  oscType: OscillatorType;
}

const ENGINE_PROFILES: Record<BusCategory, EngineAcousticProfile> = {
  mini_bus: {
    baseFreqHz: 42,
    freqRangeHz: 84,
    filterBaseHz: 270,
    filterRangeHz: 780,
    turboFactor: 0.45,
    oscType: 'sawtooth',
  },
  city_town: {
    baseFreqHz: 34,
    freqRangeHz: 62,
    filterBaseHz: 210,
    filterRangeHz: 560,
    turboFactor: 0.72,
    oscType: 'sawtooth',
  },
  low_floor_city: {
    baseFreqHz: 30,
    freqRangeHz: 54,
    filterBaseHz: 185,
    filterRangeHz: 480,
    turboFactor: 0.95,
    oscType: 'triangle',
  },
  gov_ordinary: {
    baseFreqHz: 36,
    freqRangeHz: 70,
    filterBaseHz: 235,
    filterRangeHz: 680,
    turboFactor: 0.65,
    oscType: 'sawtooth',
  },
  gov_express: {
    baseFreqHz: 32,
    freqRangeHz: 68,
    filterBaseHz: 205,
    filterRangeHz: 620,
    turboFactor: 1.0,
    oscType: 'sawtooth',
  },
  setc_long: {
    baseFreqHz: 28,
    freqRangeHz: 60,
    filterBaseHz: 180,
    filterRangeHz: 520,
    turboFactor: 1.15,
    oscType: 'triangle',
  },
  private_operator: {
    baseFreqHz: 27,
    freqRangeHz: 58,
    filterBaseHz: 175,
    filterRangeHz: 490,
    turboFactor: 1.35,
    oscType: 'triangle',
  },
  hill_bus: {
    baseFreqHz: 39,
    freqRangeHz: 78,
    filterBaseHz: 250,
    filterRangeHz: 740,
    turboFactor: 1.05,
    oscType: 'sawtooth',
  },
};

/**
 * Procedural Web Audio Engine for Tamil Nadu Bus Simulator
 * 100% zero external audio asset dependencies.
 */
class BusAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private masterVolume: number = 0.8;
  private musicVolume: number = 0.45;
  private isMuted: boolean = false;
  private isStandbyPaused: boolean = false;
  private soundQuality: AudioQualityMode = 'enhanced';
  private language: 'en' | 'ta_en' = 'ta_en';
  private inTerminalZone: boolean = false;

  // Multi-harmonic 6-cyl turbo diesel engine nodes
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private isEngineRunning: boolean = false;
  private currentEngineCategory: BusCategory = 'gov_ordinary';

  // Ambient highway music / Tamil FM radio timer
  private musicIntervalId: number | null = null;
  private musicStep: number = 0;
  private radioStationId: number = 1; // 0=OFF, 1=Kovai, 2=Chennai, 3=Madurai

  // Horn state
  private activeHornNodes: Array<{ osc: OscillatorNode; gain: GainNode }> = [];
  private hornTimeoutId: number | null = null;

  // Weather rain & wet-tyre road spray soundscape
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private surfaceGain: GainNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private surfaceSource: AudioBufferSourceNode | null = null;
  private retarderOsc: OscillatorNode | null = null;
  private retarderFilter: BiquadFilterNode | null = null;
  private retarderGain: GainNode | null = null;
  private acSource: AudioBufferSourceNode | null = null;
  private acGain: GainNode | null = null;
  private cabinAcActive: boolean = false;
  private cabinPaxSource: AudioBufferSourceNode | null = null;
  private cabinPaxFilter: BiquadFilterNode | null = null;
  private cabinPaxGain: GainNode | null = null;
  private currentWeather: WeatherId = 'sunny';
  private isInteriorCam: boolean = true;

  private lastSkidTime: number = 0;
  private lastWarningTime: number = 0;
  private lastWiperSwishTime: number = 0;
  private lastStallTime: number = 0;

  // Tunnel & under-bridge acoustic enclosure reverb/slapback + resonance
  private enclosureSendGain: GainNode | null = null;
  private enclosureWetGain: GainNode | null = null;
  private enclosureDelay: DelayNode | null = null;
  private enclosureFeedback: GainNode | null = null;
  private enclosureFilter: BiquadFilterNode | null = null;
  private enclosureNoiseSource: AudioBufferSourceNode | null = null;
  private enclosureNoiseFilter: BiquadFilterNode | null = null;
  private enclosureNoiseGain: GainNode | null = null;

  private initCtx() {
    if (typeof window === 'undefined' || this.isMuted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(this.isMuted ? 0 : this.musicVolume * 0.16, this.ctx.currentTime);
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getOutputNode(): AudioNode {
    return this.sfxGain || this.masterGain || this.ctx!.destination;
  }

  public setMasterVolume(volPercent: number) {
    this.masterVolume = Math.max(0, Math.min(1, volPercent / 100));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.effectiveMuted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setMusicVolume(volPercent: number) {
    this.musicVolume = Math.max(0, Math.min(1, volPercent / 100));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.effectiveMuted || this.radioStationId === 0 ? 0 : this.musicVolume * 0.16,
        this.ctx.currentTime,
        0.06
      );
    }
    if (this.musicVolume > 0.02 && this.ctx && !this.musicIntervalId) {
      this.startAmbientMusic();
    }
  }

  private get effectiveMuted(): boolean {
    return this.isMuted || this.isStandbyPaused;
  }

  private syncEffectiveMuteState() {
    const silenced = this.effectiveMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(silenced ? 0 : this.masterVolume, this.ctx.currentTime);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setValueAtTime(
        silenced || this.radioStationId === 0 ? 0 : this.musicVolume * 0.16,
        this.ctx.currentTime
      );
    }
    if (this.engineGain && this.ctx && silenced) {
      this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.turboGain && this.ctx && silenced) {
      this.turboGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.rainGain && this.ctx) {
      const targetGain = silenced
        ? 0
        : this.currentWeather === 'rain'
        ? 0.15
        : this.currentWeather === 'cloudy'
        ? 0.03
        : 0;
      this.rainGain.gain.setValueAtTime(targetGain, this.ctx.currentTime);
    }
    if (this.ambientGain && this.ctx && silenced) {
      this.ambientGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.surfaceGain && this.ctx && silenced) {
      this.surfaceGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.enclosureWetGain && this.ctx && silenced) {
      this.enclosureWetGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.enclosureNoiseGain && this.ctx && silenced) {
      this.enclosureNoiseGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.retarderGain && this.ctx && silenced) {
      this.retarderGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.acGain && this.ctx && silenced) {
      this.acGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.cabinPaxGain && this.ctx && silenced) {
      this.cabinPaxGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (silenced) {
      this.stopHorn();
      this.cancelSpeech();
    }
  }

  public setSoundQuality(mode: AudioQualityMode) {
    this.soundQuality = mode;
    if (mode === 'standard' && this.surfaceGain && this.ctx) {
      this.surfaceGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public setLanguage(lang: 'en' | 'ta_en') {
    this.language = lang;
  }

  public setTerminalAmbience(inTerminal: boolean) {
    if (inTerminal === this.inTerminalZone) return;
    this.inTerminalZone = inTerminal;
    if (!inTerminal || this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [659.25, 880].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t0 = now + idx * 0.11;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.syncEffectiveMuteState();
  }

  public setStandbyPaused(paused: boolean) {
    this.isStandbyPaused = paused;
    this.syncEffectiveMuteState();
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public cancelSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
  }

  public setRadioStation(stationId: number) {
    this.radioStationId = stationId;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.effectiveMuted || stationId === 0 ? 0 : this.musicVolume * 0.16,
        this.ctx.currentTime,
        0.06
      );
    }
    if (stationId > 0) {
      this.initCtx();
      this.startAmbientMusic();
    }
  }

  public startAmbientMusic() {
    if (typeof window === 'undefined' || this.musicIntervalId !== null) return;
    // Station-specific synth scales (1: Kovai Carnatic, 2: Chennai Mass Beat, 3: Madurai Twilight)
    const stationScales: Record<number, number[]> = {
      1: [220, 246.94, 277.18, 329.63, 369.99, 440],
      2: [146.83, 196.0, 220.0, 261.63, 293.66, 392.0],
      3: [196.0, 220.0, 246.94, 293.66, 329.63, 392.0],
    };
    const pattern = [0, 2, 4, 3, 1, 2, 5, 3];
    this.musicIntervalId = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.effectiveMuted || this.musicVolume <= 0.02 || this.radioStationId === 0) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const scale = stationScales[this.radioStationId] || stationScales[1];
      const freq = scale[pattern[this.musicStep % pattern.length]];
      this.musicStep += 1;

      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = this.radioStationId === 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.radioStationId === 2 ? 960 : 680, now);

      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.linearRampToValueAtTime(this.radioStationId === 2 ? 0.22 : 0.28, now + 0.18);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 1.35);
    }, 1150);
  }

  public startEngine() {
    this.initCtx();
    if (!this.ctx) return;
    if (this.musicVolume > 0.02) {
      this.startAmbientMusic();
    }
    if (this.isEngineRunning) return;

    try {
      const now = this.ctx.currentTime;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(this.effectiveMuted ? 0 : 0.12, now);

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setValueAtTime(260, now);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setValueAtTime(34, now);

      this.subOsc = this.ctx.createOscillator();
      this.subOsc.type = 'triangle';
      this.subOsc.frequency.setValueAtTime(17, now);

      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(0.75, now);
      this.subOsc.connect(subGain);

      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.setValueAtTime(1600, now);
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.setValueAtTime(0.0, now);
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.getOutputNode());

      this.engineOsc.connect(this.engineFilter);
      subGain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.getOutputNode());

      // Exhaust / electromagnetic retarder growl node
      this.retarderOsc = this.ctx.createOscillator();
      this.retarderOsc.type = 'sawtooth';
      this.retarderOsc.frequency.setValueAtTime(115, now);
      this.retarderFilter = this.ctx.createBiquadFilter();
      this.retarderFilter.type = 'bandpass';
      this.retarderFilter.frequency.setValueAtTime(240, now);
      this.retarderFilter.Q.setValueAtTime(1.8, now);
      this.retarderGain = this.ctx.createGain();
      this.retarderGain.gain.setValueAtTime(0, now);
      this.retarderOsc.connect(this.retarderFilter);
      this.retarderFilter.connect(this.retarderGain);
      this.retarderGain.connect(this.getOutputNode());

      this.engineOsc.start();
      this.subOsc.start();
      this.turboOsc.start();
      this.retarderOsc.start();
      this.isEngineRunning = true;
    } catch {
      // Autoplay policy guard
    }
  }

  public setEngineProfile(category: BusCategory) {
    this.currentEngineCategory = category;
    if (this.engineOsc) {
      this.engineOsc.type = ENGINE_PROFILES[category].oscType;
    }
  }

  public setCameraInterior(isInterior: boolean) {
    this.isInteriorCam = isInterior;
  }

  public updateEngine(speedKmh: number, throttle: number, rpm: number = 700) {
    if (!this.ctx || !this.isEngineRunning || !this.engineOsc || !this.subOsc || !this.engineFilter || !this.engineGain) return;
    if (this.effectiveMuted) return;

    const now = this.ctx.currentTime;
    if (rpm < 100) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const prof = ENGINE_PROFILES[this.currentEngineCategory] || ENGINE_PROFILES.gov_ordinary;
    const rpmNorm = Math.max(0, Math.min(1, (rpm - 650) / 1950));
    const speedRatio = Math.min(Math.abs(speedKmh) / 85, 1);
    const targetFreq = prof.baseFreqHz + rpmNorm * prof.freqRangeHz;
    const interiorMuffle = this.isInteriorCam ? 0.62 : 1.0;
    const targetFilter = (prof.filterBaseHz + rpmNorm * prof.filterRangeHz + (throttle > 0 ? 220 : 0)) * interiorMuffle;
    const targetGain = (0.08 + rpmNorm * 0.11 + (throttle > 0 ? 0.04 : 0)) * (this.isInteriorCam ? 0.78 : 1.0);

    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.subOsc.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(targetFilter, now, 0.12);
    this.engineGain.gain.setTargetAtTime(this.effectiveMuted ? 0 : targetGain, now, 0.08);

    if (this.turboOsc && this.turboGain) {
      const spool = Math.max(0, (rpmNorm - 0.35) / 0.65);
      this.turboOsc.frequency.setTargetAtTime(1500 + spool * 2600 + speedRatio * 400, now, 0.15);
      this.turboGain.gain.setTargetAtTime(
        this.effectiveMuted ? 0 : spool * (throttle > 0 ? 0.022 : 0.008) * prof.turboFactor * (this.isInteriorCam ? 0.55 : 1.0),
        now,
        0.15
      );
    }
  }

  public setRetarderState(active: boolean, speedKmh: number = 0) {
    if (!this.ctx || !this.retarderGain || !this.retarderOsc || !this.retarderFilter) return;
    const now = this.ctx.currentTime;
    if (this.effectiveMuted || !active || Math.abs(speedKmh) < 8) {
      this.retarderGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const speedNorm = Math.min(1, Math.abs(speedKmh) / 75);
    this.retarderOsc.frequency.setTargetAtTime(92 + speedNorm * 88, now, 0.12);
    this.retarderFilter.frequency.setTargetAtTime(195 + speedNorm * 240, now, 0.12);
    const vol = (0.022 + speedNorm * 0.032) * (this.isInteriorCam ? 0.68 : 1.0);
    this.retarderGain.gain.setTargetAtTime(vol, now, 0.1);
  }

  public setCabinAcActive(active: boolean) {
    this.cabinAcActive = active;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.effectiveMuted || this.soundQuality === 'standard' || !active) {
      if (this.acGain) this.acGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    if (!this.acSource) {
      try {
        const bufferSize = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        let lp = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lp = 0.94 * lp + white * 0.06;
          data[i] = lp;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(340, now);
        filter.Q.setValueAtTime(0.8, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.getOutputNode());
        src.start();
        this.acSource = src;
        this.acGain = gain;
      } catch {
        return;
      }
    }
    if (this.acGain && this.cabinAcActive) {
      this.acGain.gain.setTargetAtTime(this.isInteriorCam ? 0.018 : 0.005, now, 0.25);
    }
  }

  public playHorn(hornType: number = 0) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    this.stopHorn();

    const now = this.ctx.currentTime;

    if (hornType === 0) {
      const frequencies = [370, 466, 554, 740];
      frequencies.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.04);
        gain.gain.setValueAtTime(0.12, now + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        osc.connect(gain);
        gain.connect(this.getOutputNode());
        osc.start(now);
        osc.stop(now + 0.75);
        this.activeHornNodes.push({ osc, gain });
      });
    } else if (hornType === 1) {
      const notes = [440, 493, 554, 587, 659, 740];
      notes.forEach((freq, i) => {
        const startT = now + i * 0.08;
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, startT);
        gain.gain.setValueAtTime(0.001, startT);
        gain.gain.linearRampToValueAtTime(0.14, startT + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startT + 0.22);
        osc.connect(gain);
        gain.connect(this.getOutputNode());
        osc.start(startT);
        osc.stop(startT + 0.25);
        this.activeHornNodes.push({ osc, gain });
      });
    } else if (hornType === 2) {
      const frequencies = [220, 277, 330, 440];
      frequencies.forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.15, now + 0.05);
        gain.gain.setValueAtTime(0.15, now + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(gain);
        gain.connect(this.getOutputNode());
        osc.start(now);
        osc.stop(now + 0.7);
        this.activeHornNodes.push({ osc, gain });
      });
    } else {
      const frequencies = [330, 415, 493, 660];
      frequencies.forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.13, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(gain);
        gain.connect(this.getOutputNode());
        osc.start(now);
        osc.stop(now + 0.6);
        this.activeHornNodes.push({ osc, gain });
      });
    }
  }

  public startHorn(hornType: number = 0) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    if (this.activeHornNodes.length > 0) return;

    const now = this.ctx.currentTime;
    const freqMap: Record<number, number[]> = {
      0: [370, 466, 554, 740],
      1: [440, 554, 659, 880],
      2: [220, 277, 330, 440],
      3: [330, 415, 493, 660],
    };
    const freqs = freqMap[hornType] || freqMap[0];

    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(now);
      this.activeHornNodes.push({ osc, gain });
    });

    this.hornTimeoutId = window.setTimeout(() => this.stopHorn(), 5000);
  }

  public stopHorn() {
    if (this.hornTimeoutId) {
      clearTimeout(this.hornTimeoutId);
      this.hornTimeoutId = null;
    }
    this.activeHornNodes.forEach(({ osc, gain }) => {
      try {
        if (this.ctx) {
          gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
        }
        osc.stop(this.ctx ? this.ctx.currentTime + 0.04 : 0);
        setTimeout(() => {
          try {
            osc.disconnect();
          } catch {
            // Ignored
          }
        }, 60);
      } catch {
        // Ignored
      }
    });
    this.activeHornNodes = [];
  }

  public playWhistle() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.synthesizeWhistleChirp(now, 0.16);
    this.synthesizeWhistleChirp(now + 0.22, 0.22);
  }

  private synthesizeWhistleChirp(startTime: number, duration: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const vibrato = this.ctx.createOscillator();
    const vibratoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2600, startTime);
    osc.frequency.linearRampToValueAtTime(2850, startTime + duration * 0.4);

    vibrato.frequency.setValueAtTime(26, startTime);
    vibratoGain.gain.setValueAtTime(140, startTime);
    vibrato.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
    gain.gain.setValueAtTime(0.18, startTime + duration - 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.getOutputNode());

    vibrato.start(startTime);
    osc.start(startTime);
    vibrato.stop(startTime + duration);
    osc.stop(startTime + duration);
  }

  public playGearShift() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playTollBeep() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [880, 1174].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.11, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.14);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.15);
    });
  }

  public playRefuelSound() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(780, now + 0.3);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playIgnitionCrank() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.14, 0.28].forEach((offset) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, now + offset);
      osc.frequency.linearRampToValueAtTime(160, now + offset + 0.1);
      gain.gain.setValueAtTime(0.14, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(now + offset);
      osc.stop(now + offset + 0.125);
    });
  }

  public playTicketPunch() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.04);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.05);
  }

  private lastVoiceNavMs = 0;

  public speakNavInstruction(phrase: string, enabled: boolean = true) {
    if (!enabled || this.effectiveMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const now = Date.now();
    if (now - this.lastVoiceNavMs < 4800) return;
    this.lastVoiceNavMs = now;
    try {
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.rate = 1.04;
      utter.pitch = 1.0;
      utter.volume = Math.min(0.85, this.masterVolume);
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis unsupported
    }
  }

  public announceBusStop(stopNameEn: string, isDeparture: boolean = false, stopNameTa?: string) {
    this.playTollBeep();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && !this.effectiveMuted) {
      try {
        window.speechSynthesis.cancel();
        const phrase = formatBilingualAnnouncement(
          stopNameEn,
          stopNameTa,
          isDeparture,
          this.language
        );
        const utter = new SpeechSynthesisUtterance(phrase);
        utter.rate = 0.98;
        utter.pitch = 1.0;
        utter.volume = Math.min(1, this.masterVolume);
        window.speechSynthesis.speak(utter);
      } catch {
        // Speech synthesis unsupported
      }
    }
  }

  public playControlRoomChime() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.09, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.18);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.19);
    });
  }

  private lastParkingBeepMs = 0;

  public playParkingSensorBeep(distanceMeters: number) {
    if (this.effectiveMuted || distanceMeters > 4.2) return;
    const nowMs = Date.now();
    const intervalMs = distanceMeters < 0.8 ? 140 : distanceMeters < 1.8 ? 260 : 480;
    if (nowMs - this.lastParkingBeepMs < intervalMs) return;
    this.lastParkingBeepMs = nowMs;

    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(distanceMeters < 1.0 ? 1850 : 1420, now);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public announceCustomNotice(englishText: string, tamilText?: string) {
    this.playControlRoomChime();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && !this.effectiveMuted) {
      try {
        window.speechSynthesis.cancel();
        const phrase =
          this.language === 'ta_en' && tamilText
            ? `${tamilText}. ${englishText}`
            : englishText;
        const utter = new SpeechSynthesisUtterance(phrase);
        utter.rate = 1.0;
        utter.pitch = 1.0;
        utter.volume = Math.min(0.92, this.masterVolume);
        window.speechSynthesis.speak(utter);
      } catch {
        // Speech synthesis unsupported
      }
    }
  }

  public playAirBrakeHiss(intensity: number = 1.0) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const clamped = Math.max(0.3, Math.min(1.2, intensity));
    const dur = clamped < 0.8 ? 0.26 : 0.4;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(clamped < 0.8 ? 2350 : 1800, this.ctx.currentTime);
    filter.Q.setValueAtTime(2.0, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.15 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode());
    noise.start(now);
  }

  public playDoorSound(isOpen: boolean = true) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (isOpen) {
      // Pneumatic unlatch + outward jackknife slide
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(168, now + 0.28);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(now);
      osc.stop(now + 0.32);
      this.playAirBrakeHiss(0.75);
    } else {
      // Closing sweep + heavy rubber door-seal thud & pneumatic lock hiss
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.32);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(now);
      osc.stop(now + 0.36);

      const latchOsc = this.ctx.createOscillator();
      const latchGain = this.ctx.createGain();
      latchOsc.type = 'sine';
      latchOsc.frequency.setValueAtTime(66, now + 0.16);
      latchOsc.frequency.exponentialRampToValueAtTime(36, now + 0.3);
      latchGain.gain.setValueAtTime(0.13, now + 0.16);
      latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      latchOsc.connect(latchGain);
      latchGain.connect(this.getOutputNode());
      latchOsc.start(now + 0.16);
      latchOsc.stop(now + 0.33);
      this.playAirBrakeHiss(0.95);
    }
  }

  public playFareChime() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [1046, 1318, 1568].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startT = now + idx * 0.07;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startT);
      gain.gain.setValueAtTime(0.14, startT);
      gain.gain.exponentialRampToValueAtTime(0.001, startT + 0.35);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(startT);
      osc.stop(startT + 0.4);
    });
  }

  public playCrashSound() {
    this.playCrashImpact('moderate', 'metal');
  }

  public playCrashImpact(
    severity: 'minor' | 'moderate' | 'severe' | 'critical' = 'moderate',
    materialType: string = 'metal'
  ) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const gainScale =
      severity === 'critical' ? 1.25 : severity === 'severe' ? 1.0 : severity === 'moderate' ? 0.72 : 0.42;

    // 1. Deep chassis impact thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(severity === 'critical' ? 115 : 92, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.34);
    gain.gain.setValueAtTime(Math.min(0.35, 0.25 * gainScale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.4);

    // 2. Metallic crunch / concrete scrape burst
    try {
      const dur = severity === 'critical' || severity === 'severe' ? 0.45 : 0.25;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 1.4);
        ch[i] = (Math.random() * 2 - 1) * decay;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(materialType === 'concrete' ? 750 : 1250, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + dur);
      filter.Q.setValueAtTime(1.4, now);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(Math.min(0.28, 0.18 * gainScale), now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.getOutputNode());
      src.start(now);
    } catch {
      // Ignore buffer synthesis failure
    }

    // 3. Glass crackle / shatter pings on severe & critical front/side impacts
    if (severity === 'severe' || severity === 'critical') {
      [3400, 4250, 5100].forEach((freq, idx) => {
        if (!this.ctx) return;
        const gOsc = this.ctx.createOscillator();
        const gGain = this.ctx.createGain();
        const t0 = now + 0.03 + idx * 0.035;
        gOsc.type = 'sine';
        gOsc.frequency.setValueAtTime(freq, t0);
        gOsc.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + 0.08);
        gGain.gain.setValueAtTime(0.055 * gainScale, t0);
        gGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
        gOsc.connect(gGain);
        gGain.connect(this.getOutputNode());
        gOsc.start(t0);
        gOsc.stop(t0 + 0.1);
      });
    }
  }

  private ensureRainLoop() {
    if (!this.ctx || this.rainSource) return;
    try {
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
      }
      this.rainSource = this.ctx.createBufferSource();
      this.rainSource.buffer = buffer;
      this.rainSource.loop = true;

      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'lowpass';
      this.rainFilter.frequency.setValueAtTime(2800, this.ctx.currentTime);

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.setValueAtTime(0, this.ctx.currentTime);

      this.rainSource.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.getOutputNode());
      this.rainSource.start();
    } catch {
      // Ignored
    }
  }

  public setWeather(weather: WeatherId) {
    this.currentWeather = weather;
    const rainIntensity = weather === 'rain' || weather === 'thunderstorm' ? 1.0 : weather === 'cloudy' ? 0.14 : 0;
    const wet = weather === 'rain' || weather === 'thunderstorm' ? 1.0 : weather === 'fog' ? 0.3 : 0;
    this.updateWeatherAcoustics(rainIntensity, wet, 0);
  }

  public updateWeatherAcoustics(rainIntensity: number, roadWetness: number, speedKmh: number) {
    if (!this.ctx && rainIntensity < 0.05 && roadWetness < 0.1) return;
    if (rainIntensity > 0.05) this.initCtx();
    if (!this.ctx) return;
    this.ensureRainLoop();
    if (!this.rainGain || !this.rainFilter) return;

    const now = this.ctx.currentTime;
    const speedFactor = Math.min(1, Math.abs(speedKmh) / 65);
    const wetSprayGain = roadWetness * speedFactor * 0.065;
    const rainDropGain = rainIntensity * (this.isInteriorCam ? 0.105 : 0.145);
    const totalGain = this.effectiveMuted ? 0 : Math.min(0.18, rainDropGain + wetSprayGain);
    const cutoff = (this.isInteriorCam ? 1350 : 2100) + speedFactor * 600;

    this.rainFilter.frequency.setTargetAtTime(cutoff, now, 0.25);
    this.rainGain.gain.setTargetAtTime(totalGain, now, 0.25);
  }

  private ensureCabinPaxLoop() {
    if (!this.ctx || this.cabinPaxSource) return;
    try {
      const durSec = 3;
      const len = Math.floor(this.ctx.sampleRate * durSec);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const t = i / this.ctx.sampleRate;
        const cadence =
          0.45 +
          0.35 * Math.sin(t * 2.1) * Math.cos(t * 5.7) +
          0.2 * Math.sin(t * 11.3);
        const w = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + 0.04 * w;
        b1 = 0.88 * b1 + 0.12 * (w - b0);
        ch[i] = Math.max(-1, Math.min(1, b1 * (0.65 + 0.35 * cadence)));
      }
      this.cabinPaxSource = this.ctx.createBufferSource();
      this.cabinPaxSource.buffer = buf;
      this.cabinPaxSource.loop = true;

      this.cabinPaxFilter = this.ctx.createBiquadFilter();
      this.cabinPaxFilter.type = 'bandpass';
      this.cabinPaxFilter.frequency.setValueAtTime(520, this.ctx.currentTime);
      this.cabinPaxFilter.Q.setValueAtTime(0.85, this.ctx.currentTime);

      this.cabinPaxGain = this.ctx.createGain();
      this.cabinPaxGain.gain.setValueAtTime(0, this.ctx.currentTime);

      this.cabinPaxSource.connect(this.cabinPaxFilter);
      this.cabinPaxFilter.connect(this.cabinPaxGain);
      this.cabinPaxGain.connect(this.getOutputNode());
      this.cabinPaxSource.start();
    } catch {
      // Ignored
    }
  }

  public updatePassengerCabinAmbience(passengersOnboard: number, speedKmh: number) {
    if (!this.ctx) return;
    if (!this.cabinPaxGain && (passengersOnboard <= 0 || !this.isInteriorCam)) return;
    this.ensureCabinPaxLoop();
    if (!this.cabinPaxGain || !this.cabinPaxFilter) return;

    const now = this.ctx.currentTime;
    const occupancy = Math.max(0, Math.min(1, passengersOnboard / 42));
    const speedMask = Math.max(0.45, 1.0 - Math.min(1, Math.abs(speedKmh) / 90) * 0.48);
    const targetGain =
      this.effectiveMuted || !this.isInteriorCam || passengersOnboard <= 0
        ? 0
        : 0.008 + occupancy * 0.02 * speedMask;
    this.cabinPaxFilter.frequency.setTargetAtTime(480 + occupancy * 140, now, 0.3);
    this.cabinPaxGain.gain.setTargetAtTime(targetGain, now, 0.25);
  }

  public playWiperSwish(wetness: number = 0.5) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWiperSwishTime < 0.25) return;
    this.lastWiperSwishTime = now;

    try {
      const len = Math.floor(this.ctx.sampleRate * 0.14);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900 + (1 - wetness) * 550, now);
      filter.Q.setValueAtTime(2.6, now);
      const gain = this.ctx.createGain();
      const vol = this.isInteriorCam ? 0.042 : 0.018;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOutputNode());
      src.start(now);
    } catch {
      // Ignored
    }
  }

  public playSuspensionThud(intensity: number = 0.7) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(78, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.14);
    gain.gain.setValueAtTime(Math.min(0.18, 0.09 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playWarningBeep() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWarningTime < 1.8) return;
    this.lastWarningTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1420, now);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.setValueAtTime(0.001, now + 0.09);
    gain.gain.setValueAtTime(0.032, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playThunder() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 1.8);
    oscGain.gain.setValueAtTime(0.22, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    osc.connect(oscGain);
    oscGain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 2.3);

    try {
      const bufferSize = Math.floor(this.ctx.sampleRate * 2.5);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, now);
      filter.frequency.linearRampToValueAtTime(90, now + 2.2);
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.linearRampToValueAtTime(0.18, now + 0.1);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.getOutputNode());
      noise.start(now);
    } catch {
      // Ignored
    }
  }

  public playTireSkid() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSkidTime < 0.35) return;
    this.lastSkidTime = now;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420 + Math.random() * 80, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.28);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.Q.setValueAtTime(3.0, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playIndicatorClick(highPitch: boolean = true) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(highPitch ? 920 : 680, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playUiClick() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public playSwitchClick(heavy: boolean = false) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 360 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 115 : 240, now + (heavy ? 0.042 : 0.022));
    gain.gain.setValueAtTime(heavy ? 0.11 : 0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.048 : 0.026));
    osc.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playDashChime(urgent: boolean = false) {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = urgent ? [980, 1320] : [740, 990];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const t0 = now + idx * 0.095;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(urgent ? 0.07 : 0.045, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(gain);
      gain.connect(this.getOutputNode());
      osc.start(t0);
      osc.stop(t0 + 0.17);
    });
  }

  public updateAmbientEnvironment(isNight: boolean, inCityZone: boolean, speedKmh: number) {
    if (this.effectiveMuted) {
      if (this.ambientGain && this.ctx) {
        this.ambientGain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
      return;
    }
    if (!this.ctx) return;

    if (!this.ambientSource) {
      try {
        const bufferSize = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.025;
          b1 = 0.985 * b1 + white * 0.04;
          data[i] = (b0 + b1) * 0.6;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, this.ctx.currentTime);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.getOutputNode());
        src.start();

        this.ambientSource = src;
        this.ambientFilter = filter;
        this.ambientGain = gain;
      } catch {
        return;
      }
    }

    if (this.ambientGain && this.ambientFilter) {
      const speedNorm = Math.min(1, Math.abs(speedKmh) / 90);
      const cityHum = inCityZone ? (isNight ? 0.015 : 0.035) : 0.01;
      const windLevel = speedNorm * (this.isInteriorCam ? 0.028 : 0.055);
      const targetVol = Math.min(0.08, cityHum + windLevel);
      const cutoff = 260 + speedNorm * 580 + (inCityZone ? 160 : 0);
      this.ambientGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.25);
      this.ambientFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.25);
    }
  }

  public playEngineStall() {
    if (this.effectiveMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStallTime < 1.2) return;
    this.lastStallTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, now);
    osc.frequency.exponentialRampToValueAtTime(16, now + 0.34);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode());
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public updateSurfaceAcoustics(surfaceType: RoadSurfaceType, speedKmh: number) {
    if (this.effectiveMuted || this.soundQuality === 'standard') {
      if (this.surfaceGain && this.ctx) {
        this.surfaceGain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
      return;
    }
    if (!this.ctx) return;

    const speedAbs = Math.abs(speedKmh);
    const needsLoop = speedAbs > 6 && (surfaceType !== 'smooth_asphalt' || speedAbs > 18);
    if (!this.surfaceSource) {
      if (!needsLoop) return;
      try {
        const bufferSize = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        let prev = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          prev = 0.88 * prev + white * 0.25;
          // Subtle gravel crackle spikes
          const grit = i % 37 === 0 ? white * 0.45 : 0;
          data[i] = Math.max(-1, Math.min(1, prev + grit));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(420, this.ctx.currentTime);
        filter.Q.setValueAtTime(1.1, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, this.ctx.currentTime);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.getOutputNode());
        src.start();

        this.surfaceSource = src;
        this.surfaceFilter = filter;
        this.surfaceGain = gain;
      } catch {
        return;
      }
    }

    if (this.surfaceGain && this.surfaceFilter) {
      const speedNorm = Math.min(1, speedAbs / 60);
      const baseIntensity =
        surfaceType === 'gravel'
          ? 0.085
          : surfaceType === 'pothole'
            ? 0.095
            : surfaceType === 'ghat_hill'
              ? 0.042
              : surfaceType === 'rough_asphalt'
                ? 0.032
                : speedAbs > 18
                  ? 0.015
                  : 0;
      const targetVol = speedAbs < 5 ? 0 : baseIntensity * speedNorm * (this.isInteriorCam ? 0.72 : 1.0);
      const cutoff =
        surfaceType === 'gravel'
          ? 850 + speedNorm * 650
          : surfaceType === 'pothole'
            ? 240 + speedNorm * 220
            : surfaceType === 'smooth_asphalt'
              ? 320 + speedNorm * 240
              : 460 + speedNorm * 380;

      this.surfaceGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.14);
      this.surfaceFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.16);
    }
  }

  public updateStructureAcoustics(
    underBridgeFactor: number,
    tunnelFactor: number,
    speedKmh: number
  ) {
    const enclosureMix = Math.max(0, Math.min(1, Math.max(underBridgeFactor * 0.58, tunnelFactor)));
    if (this.effectiveMuted || this.soundQuality === 'standard') {
      if (this.enclosureWetGain && this.ctx) {
        this.enclosureWetGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      if (this.enclosureSendGain && this.ctx) {
        this.enclosureSendGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      if (this.enclosureNoiseGain && this.ctx) {
        this.enclosureNoiseGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (!this.ctx || !this.sfxGain || !this.masterGain) return;

    if (!this.enclosureDelay && enclosureMix > 0.04) {
      try {
        const send = this.ctx.createGain();
        send.gain.setValueAtTime(0, this.ctx.currentTime);

        const delay = this.ctx.createDelay(0.5);
        delay.delayTime.setValueAtTime(0.075, this.ctx.currentTime);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(980, this.ctx.currentTime);
        filter.Q.setValueAtTime(0.75, this.ctx.currentTime);

        const feedback = this.ctx.createGain();
        feedback.gain.setValueAtTime(0.28, this.ctx.currentTime);

        const wet = this.ctx.createGain();
        wet.gain.setValueAtTime(0, this.ctx.currentTime);

        this.sfxGain.connect(send);
        send.connect(delay);
        delay.connect(filter);
        filter.connect(feedback);
        feedback.connect(delay);
        filter.connect(wet);
        wet.connect(this.masterGain);

        this.enclosureSendGain = send;
        this.enclosureDelay = delay;
        this.enclosureFilter = filter;
        this.enclosureFeedback = feedback;
        this.enclosureWetGain = wet;

        const bufferSize = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        let b = 0;
        for (let i = 0; i < bufferSize; i++) {
          b = 0.94 * b + (Math.random() * 2 - 1) * 0.14;
          ch[i] = b;
        }
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = buf;
        nSrc.loop = true;
        const nFilter = this.ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(145, this.ctx.currentTime);
        nFilter.Q.setValueAtTime(1.4, this.ctx.currentTime);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0, this.ctx.currentTime);
        nSrc.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(this.masterGain);
        nSrc.start();

        this.enclosureNoiseSource = nSrc;
        this.enclosureNoiseFilter = nFilter;
        this.enclosureNoiseGain = nGain;
      } catch {
        return;
      }
    }

    if (
      !this.enclosureSendGain ||
      !this.enclosureWetGain ||
      !this.enclosureDelay ||
      !this.enclosureFeedback ||
      !this.enclosureFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const isTunnel = tunnelFactor > underBridgeFactor * 0.6;
    const speedNorm = Math.min(1, Math.abs(speedKmh) / 72);

    this.enclosureDelay.delayTime.setTargetAtTime(isTunnel ? 0.105 : 0.062, now, 0.15);
    this.enclosureFeedback.gain.setTargetAtTime(isTunnel ? 0.39 : 0.24, now, 0.15);
    this.enclosureFilter.frequency.setTargetAtTime(isTunnel ? 860 : 1220, now, 0.15);
    this.enclosureSendGain.gain.setTargetAtTime(enclosureMix * 0.85, now, 0.1);
    this.enclosureWetGain.gain.setTargetAtTime(
      enclosureMix * (this.isInteriorCam ? 0.24 : 0.38),
      now,
      0.1
    );

    if (this.enclosureNoiseGain && this.enclosureNoiseFilter) {
      const rumbleVol = enclosureMix * (0.015 + speedNorm * (isTunnel ? 0.068 : 0.042));
      this.enclosureNoiseGain.gain.setTargetAtTime(rumbleVol, now, 0.12);
      this.enclosureNoiseFilter.frequency.setTargetAtTime(120 + speedNorm * 95, now, 0.15);
    }
  }
}

export const busAudio = new BusAudioEngine();

