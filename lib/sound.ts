// One audio engine for the whole game: sound effects, background music and the voice.
// Each has its own volume channel so music can get quieter while a name is spoken.

interface Engine {
  ctx: AudioContext;
  sfx: GainNode;
  music: GainNode;
  voice: GainNode;
}

let engine: Engine | null = null;

export function getAudio() {
  return engine;
}

/** Call from a tap handler: phones only allow audio after the player touches the screen. */
export function unlockAudio() {
  if (typeof window === "undefined") return null;
  if (!engine) {
    const ctx = new AudioContext();
    const channel = (level: number) => {
      const g = ctx.createGain();
      g.gain.value = level;
      g.connect(ctx.destination);
      return g;
    };
    engine = { ctx, sfx: channel(1), music: channel(0), voice: channel(1) };
  }
  if (engine.ctx.state === "suspended") void engine.ctx.resume();
  return engine;
}

/** Silence everything while the app is in the background; resume when it comes back. */
export function setAudioActive(active: boolean) {
  if (!engine) return;
  if (active) void engine.ctx.resume();
  else void engine.ctx.suspend();
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "square", volume = 0.08) {
  if (!engine) return;
  const { ctx, sfx } = engine;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(sfx);
  osc.start(t);
  osc.stop(t + duration);
}

export const sounds = {
  correct() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.18));
  },
  wrong() {
    tone(196, 0, 0.25, "sawtooth", 0.06);
    tone(147, 0.18, 0.35, "sawtooth", 0.06);
  },
  tick() {
    tone(880, 0, 0.05, "triangle", 0.05);
  },
  win() {
    [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.22));
  },
};
