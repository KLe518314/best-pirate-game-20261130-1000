// All sound is synthesized with Web Audio: no audio files, nothing fetched. A cannon is a
// burst of filtered noise under a falling low sine; a coin is two bright plucks; a splash is
// noise through a low-pass that opens and closes. Everything is best-effort: audio is created
// on the first user gesture, and silence is fine when it cannot be.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** A short noise burst through a low-pass filter, for booms and splashes. */
  function noise(ctx, when, duration, filterFreq, gainValue) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(when);
    source.stop(when + duration);
  }

  /** A sine tone that slides from `from` to `to` Hz over `duration` seconds. */
  function tone(ctx, when, from, to, duration, gainValue, type = 'sine') {
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, when);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(when);
    oscillator.stop(when + duration);
  }

  return {
    /** Call from any user gesture so the browser lets sound start. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    cannon() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const when = ctx.currentTime;
      noise(ctx, when, 0.45, 420, 0.5);
      tone(ctx, when, 160, 42, 0.4, 0.5);
    },
    enemyCannon() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const when = ctx.currentTime;
      noise(ctx, when, 0.35, 320, 0.28);
      tone(ctx, when, 120, 38, 0.32, 0.28);
    },
    splash() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      noise(ctx, ctx.currentTime, 0.25, 900, 0.16);
    },
    coin() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const when = ctx.currentTime;
      tone(ctx, when, 880, 880, 0.09, 0.18, 'triangle');
      tone(ctx, when + 0.08, 1318, 1318, 0.14, 0.18, 'triangle');
    },
    chest() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const when = ctx.currentTime;
      tone(ctx, when, 523, 523, 0.1, 0.2, 'triangle');
      tone(ctx, when + 0.09, 659, 659, 0.1, 0.2, 'triangle');
      tone(ctx, when + 0.18, 784, 784, 0.18, 0.22, 'triangle');
    },
    hit() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const when = ctx.currentTime;
      noise(ctx, when, 0.2, 700, 0.35);
      tone(ctx, when, 220, 70, 0.18, 0.3, 'square');
    },
    sink() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const when = ctx.currentTime;
      noise(ctx, when, 0.8, 300, 0.5);
      tone(ctx, when, 140, 30, 0.7, 0.45);
      tone(ctx, when + 0.15, 90, 28, 0.6, 0.35);
    },
    victory() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      const when = ctx.currentTime;
      [523, 659, 784, 1046].forEach((freq, i) => {
        tone(ctx, when + i * 0.13, freq, freq, 0.22, 0.2, 'triangle');
      });
    },
  };
}
