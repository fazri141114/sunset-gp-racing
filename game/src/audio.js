// audio.js — every sound is synthesised with WebAudio: no audio files,
// no network, nothing to download. Engine hum follows speed, skids are
// filtered noise, and the countdown, boost and finish get short beeps.
export function makeAudio() {
  const state = {
    ctx: null, master: null, engine: null, engineGain: null,
    skid: null, skidGain: null, muted: false, started: false,
  };

  function ensure() {
    if (state.ctx) return state.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    state.ctx = ctx;
    state.master = ctx.createGain();
    state.master.gain.value = 0.5;
    state.master.connect(ctx.destination);
    // Engine: two detuned sawtooths through a low-pass filter.
    state.engine = ctx.createOscillator();
    state.engine.type = 'sawtooth';
    state.engine.frequency.value = 60;
    const engine2 = ctx.createOscillator();
    engine2.type = 'sawtooth';
    engine2.frequency.value = 90;
    state.engineGain = ctx.createGain();
    state.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    state.engine.connect(filter);
    engine2.connect(filter);
    filter.connect(state.engineGain);
    state.engineGain.connect(state.master);
    state.engine.start();
    engine2.start();
    state.engine2 = engine2;
    // Skid: looped white noise through a band-pass.
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    state.skid = ctx.createBufferSource();
    state.skid.buffer = buf;
    state.skid.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 800;
    state.skidGain = ctx.createGain();
    state.skidGain.gain.value = 0;
    state.skid.connect(skidFilter);
    skidFilter.connect(state.skidGain);
    state.skidGain.connect(state.master);
    state.skid.start();
    state.started = true;
    return ctx;
  }

  function beep(freq, dur, when = 0, type = 'sine', vol = 0.25) {
    const ctx = ensure();
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(state.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (state.ctx && state.ctx.state === 'suspended') state.ctx.resume(); },
    setMuted(m) {
      state.muted = m;
      if (state.master) state.master.gain.value = m ? 0 : 0.5;
    },
    isMuted() { return state.muted; },
    engine(speedNorm, drifting) {
      if (!state.ctx || state.muted) return;
      const f = 55 + speedNorm * 190 + (drifting ? 30 : 0);
      state.engine.frequency.setTargetAtTime(f, state.ctx.currentTime, 0.05);
      state.engine2.frequency.setTargetAtTime(f * 1.5, state.ctx.currentTime, 0.05);
      state.engineGain.gain.setTargetAtTime(0.05 + speedNorm * 0.09, state.ctx.currentTime, 0.08);
      state.skidGain.gain.setTargetAtTime(drifting ? 0.12 : 0, state.ctx.currentTime, 0.05);
    },
    countBeep() { beep(440, 0.18, 0, 'square', 0.18); },
    goBeep() { beep(880, 0.4, 0, 'square', 0.22); beep(1320, 0.3, 0.05, 'sine', 0.15); },
    boost() { beep(220, 0.35, 0, 'sawtooth', 0.12); beep(440, 0.3, 0.08, 'sawtooth', 0.1); },
    spin() { beep(300, 0.5, 0, 'sawtooth', 0.15); },
    lap() { beep(660, 0.15, 0, 'sine', 0.2); beep(990, 0.25, 0.12, 'sine', 0.2); },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.35, i * 0.13, 'triangle', 0.22));
    },
  };
}
