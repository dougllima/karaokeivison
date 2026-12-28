// Efeitos sonoros sintetizados: nada para baixar nem licenciar.
let ctx: AudioContext | null = null;

export function unlockAudio() {
  ctx ??= new AudioContext();
  void ctx.resume();
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', gain = 0.18) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  vol.gain.setValueAtTime(0, t);
  vol.gain.linearRampToValueAtTime(gain, t + 0.01);
  vol.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(vol).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

function noise(at: number, dur: number, gain: number) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const vol = ctx.createGain();
  src.buffer = buf;
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  vol.gain.value = gain;
  src.connect(filter).connect(vol).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  call: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.35, 'square', 0.07)),
  vote: () => [880, 880, 1175].forEach((f, i) => tone(f, i * 0.16, 0.2, 'square', 0.07)),
  tick: () => tone(1200, 0, 0.05, 'square', 0.04),
  drum: (sec: number) => {
    for (let t = 0; t < sec; t += 0.055) noise(t, 0.05, 0.25 + (0.5 * t) / sec);
  },
  good: () => {
    [523, 659, 784, 1047].forEach((f) => tone(f, 0, 1.4, 'sawtooth', 0.06));
    noise(0, 0.9, 0.5);
  },
  bad: () => [311, 294, 277, 262].forEach((f, i) => tone(f, i * 0.28, i === 3 ? 0.9 : 0.27, 'sawtooth', 0.09)),
};
