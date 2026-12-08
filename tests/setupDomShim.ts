// Lightweight DOM, Canvas, LocalStorage, WebAudio, and SpeechSynthesis shims for Node QA execution

export interface AudioCounters {
  oscCreated: number;
  gearShiftNotes: number;
  lastEngineGainTarget: number | null;
  lastRainGainTarget: number | null;
  lastMasterGainValue: number | null;
  lastMasterGainTarget: number | null;
  speechSpoken: string[];
  speechCancelled: number;
}

export const audioCounters: AudioCounters = {
  oscCreated: 0,
  gearShiftNotes: 0,
  lastEngineGainTarget: null,
  lastRainGainTarget: null,
  lastMasterGainValue: null,
  lastMasterGainTarget: null,
  speechSpoken: [],
  speechCancelled: 0,
};

export function resetAudioCounters() {
  audioCounters.oscCreated = 0;
  audioCounters.gearShiftNotes = 0;
  audioCounters.lastEngineGainTarget = null;
  audioCounters.lastRainGainTarget = null;
  audioCounters.lastMasterGainValue = null;
  audioCounters.lastMasterGainTarget = null;
  audioCounters.speechSpoken = [];
  audioCounters.speechCancelled = 0;
}

class MockAudioParam {
  public value: number;
  private onTarget?: (v: number) => void;
  private onSet?: (v: number) => void;

  constructor(initial = 0, onSet?: (v: number) => void, onTarget?: (v: number) => void) {
    this.value = initial;
    this.onSet = onSet;
    this.onTarget = onTarget;
  }

  setValueAtTime(v: number) {
    this.value = v;
    this.onSet?.(v);
  }
  setTargetAtTime(v: number) {
    this.value = v;
    this.onTarget?.(v);
  }
  linearRampToValueAtTime(v: number) {
    this.value = v;
  }
  exponentialRampToValueAtTime(v: number) {
    this.value = v;
  }
}

class MockGainNode {
  public gain: MockAudioParam;
  constructor(onSet?: (v: number) => void, onTarget?: (v: number) => void) {
    this.gain = new MockAudioParam(1, onSet, onTarget);
  }
  connect() {
    return this;
  }
  disconnect() {}
}

class MockOscillatorNode {
  public type = 'sine';
  public frequency = new MockAudioParam(440);
  constructor() {
    audioCounters.oscCreated += 1;
  }
  connect() {
    return this;
  }
  disconnect() {}
  start() {}
  stop() {}
}

class MockAudioContext {
  public state = 'running';
  public currentTime = 1.0;
  public sampleRate = 44100;
  public destination = {};
  public createdGains: MockGainNode[] = [];

  createGain() {
    const g = new MockGainNode();
    this.createdGains.push(g);
    return g;
  }
  createOscillator() {
    return new MockOscillatorNode();
  }
  createBiquadFilter() {
    return {
      type: 'lowpass',
      frequency: new MockAudioParam(350),
      Q: new MockAudioParam(1),
      connect() {
        return this;
      },
      disconnect() {},
    };
  }
  createBuffer(_ch: number, len: number) {
    const data = new Float32Array(len);
    return {
      getChannelData: () => data,
    };
  }
  createBufferSource() {
    return {
      buffer: null,
      loop: false,
      connect() {
        return this;
      },
      start() {},
      stop() {},
    };
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
}

function createMock2DContext() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    lineCap: 'butt',
    globalAlpha: 1,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    roundRect: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    setLineDash: noop,
    setTransform: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: (t: string) => ({ width: t.length * 7 }),
  };
}

function createMockElement(tag: string) {
  const ctx2d = createMock2DContext();
  const el: Record<string, unknown> = {
    tagName: tag.toUpperCase(),
    width: 1280,
    height: 720,
    clientWidth: 1280,
    clientHeight: 720,
    style: {},
    className: '',
    children: [] as unknown[],
    appendChild(child: unknown) {
      (this.children as unknown[]).push(child);
      return child;
    },
    removeChild(child: unknown) {
      const arr = this.children as unknown[];
      const idx = arr.indexOf(child);
      if (idx >= 0) arr.splice(idx, 1);
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    getContext: (kind: string) => (kind === '2d' ? ctx2d : null),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 }),
  };
  return el;
}

class MockStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, val: string) {
    this.map.set(key, String(val));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
}

export class MockBroadcastChannel {
  static channels = new Map<string, Set<MockBroadcastChannel>>();
  public onmessage: ((ev: { data: unknown }) => void) | null = null;
  constructor(public name: string) {
    let set = MockBroadcastChannel.channels.get(name);
    if (!set) {
      set = new Set();
      MockBroadcastChannel.channels.set(name, set);
    }
    set.add(this);
  }
  postMessage(data: unknown) {
    const peers = MockBroadcastChannel.channels.get(this.name);
    if (!peers) return;
    peers.forEach((peer) => {
      if (peer !== this && peer.onmessage) {
        peer.onmessage({ data });
      }
    });
  }
  close() {
    MockBroadcastChannel.channels.get(this.name)?.delete(this);
  }
}

export function installDomShim() {
  const storage = new MockStorage();
  const listeners = new Map<string, Set<(e: unknown) => void>>();

  const g = globalThis as Record<string, unknown>;
  g.localStorage = storage;
  g.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  g.BroadcastChannel = MockBroadcastChannel;
  g.SpeechSynthesisUtterance = class {
    public rate = 1;
    public pitch = 1;
    public volume = 1;
    constructor(public text: string) {}
  };
  g.document = {
    createElement: (tag: string) => createMockElement(tag),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  g.window = {
    localStorage: storage,
    devicePixelRatio: 2,
    innerWidth: 1280,
    innerHeight: 720,
    AudioContext: MockAudioContext,
    BroadcastChannel: MockBroadcastChannel,
    speechSynthesis: {
      speak: (u: { text: string }) => {
        audioCounters.speechSpoken.push(u.text);
      },
      cancel: () => {
        audioCounters.speechCancelled += 1;
      },
    },
    addEventListener: (type: string, cb: (e: unknown) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(cb);
    },
    removeEventListener: (type: string, cb: (e: unknown) => void) => {
      listeners.get(type)?.delete(cb);
    },
    setInterval: (...args: Parameters<typeof setInterval>) => {
      const id = globalThis.setInterval(...args);
      (id as unknown as { unref?: () => void }).unref?.();
      return id;
    },
    clearInterval: globalThis.clearInterval.bind(globalThis),
    setTimeout: (...args: Parameters<typeof setTimeout>) => {
      const id = globalThis.setTimeout(...args);
      (id as unknown as { unref?: () => void }).unref?.();
      return id;
    },
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    requestAnimationFrame: (cb: (t: number) => void) => {
      const id = setTimeout(() => cb(performance.now()), 16);
      (id as unknown as { unref?: () => void }).unref?.();
      return id;
    },
    cancelAnimationFrame: (id: number) => clearTimeout(id),
  };
  if (typeof g.requestAnimationFrame === 'undefined') {
    g.requestAnimationFrame = (g.window as { requestAnimationFrame: unknown }).requestAnimationFrame;
    g.cancelAnimationFrame = (g.window as { cancelAnimationFrame: unknown }).cancelAnimationFrame;
  }
  return {
    storage,
    clearListeners: () => listeners.clear(),
  };
}
