// Tiny synthesized sound effects, so there are no audio files to ship.

let ctx: AudioContext | null = null;

/** Call from a tap handler: phones only allow audio after the player touches the screen. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "square", volume = 0.08) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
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

/** Read a Pokémon's name out loud so kids learn how to say it. */
export function sayName(name: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const spoken = name.replace("♀", " female").replace("♂", " male");
  const u = new SpeechSynthesisUtterance(`It's ${spoken}!`);
  u.rate = 0.95;
  u.pitch = 1.1;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
