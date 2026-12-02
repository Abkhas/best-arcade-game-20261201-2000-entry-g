// SHADE RUNNER — sound, synthesised in code with WebAudio. No audio files,
// no copied music: every blip is an oscillator shaped here.
//
//   dash   — a rising sand-whistle (sine sweep up)
//   splash — a short noise burst through a low-pass (water hiss)
//   plant  — a soft two-note sprout (triangle, fifth apart)
//   sting  — a low buzz (sawtooth, fast fall)
//   devil  — a hollow howl (sine + slow vibrato)
//   pick   — a bright coin (square, short)
//   over   — a long low sigh (sine falling an octave)

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freqFrom, freqTo, seconds, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, cutoff, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = ac.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start(t0);
  }

  return {
    dash() { tone(320, 920, 0.28, 'sine', 0.16); },
    splash() { noise(0.35, 900, 0.22); tone(500, 240, 0.3, 'sine', 0.08); },
    plant() { tone(440, 440, 0.12, 'triangle', 0.12); setTimeout(() => tone(660, 660, 0.18, 'triangle', 0.12), 90); },
    sting() { tone(180, 60, 0.3, 'sawtooth', 0.16); },
    devil() { tone(140, 320, 0.9, 'sine', 0.12); },
    pick() { tone(880, 880, 0.09, 'square', 0.08); setTimeout(() => tone(1320, 1320, 0.14, 'square', 0.08), 80); },
    over() { tone(220, 55, 1.1, 'sine', 0.16); },
    toggleMute() { muted = !muted; return muted; },
  };
}
