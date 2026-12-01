// Tiny WebAudio sound effects, all synthesized — no audio files. The
// context is created lazily on the first user gesture so the page never
// throws in a headless run, and every call is guarded.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

function noise(dur, gain, low) {
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 900;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  chop() {
    noise(0.09, 0.16, 700);
    tone(140, 0.08, 'triangle', 0.06, 90);
  },
  gather() {
    tone(520, 0.07, 'sine', 0.05, 700);
  },
  craft() {
    tone(392, 0.1, 'triangle', 0.07);
    setTimeout(() => tone(523, 0.12, 'triangle', 0.07), 90);
    setTimeout(() => tone(659, 0.16, 'triangle', 0.07), 180);
  },
  hurt() {
    tone(180, 0.22, 'sawtooth', 0.09, 70);
    noise(0.15, 0.1, 500);
  },
  night() {
    tone(98, 0.7, 'sine', 0.08, 65);
    tone(147, 0.7, 'sine', 0.05, 98);
  },
  beacon() {
    tone(523, 0.25, 'triangle', 0.09);
    setTimeout(() => tone(659, 0.25, 'triangle', 0.09), 200);
    setTimeout(() => tone(784, 0.5, 'triangle', 0.1), 400);
  },
  click() {
    tone(660, 0.05, 'sine', 0.04);
  },
  eat() {
    tone(440, 0.08, 'sine', 0.05, 620);
  },
};
