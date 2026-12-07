// Every sound is synthesised with WebAudio: no audio files, no network. A short
// blip for clicks, a chime for pickups, a creak for the door, a meow for Miso, a
// little arpeggio for the lit lamp, and a quiet loop of filtered noise for the sea.
// Nothing here runs until the player first interacts (browsers require a gesture
// before audio starts), and M toggles it all off.

export function createAudio() {
  let context = null;
  let muted = false;
  let seaNodes = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + (when ?? 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, filterFreq, when) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + (when ?? 0);
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(t0);
  }

  function startSea() {
    const ctx = ensure();
    if (ctx === null || seaNodes !== null) return;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const amp = ctx.createGain();
    amp.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoAmp = ctx.createGain();
    lfoAmp.gain.value = 0.02;
    lfo.connect(lfoAmp).connect(amp.gain);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
    lfo.start();
    seaNodes = { source, lfo, amp };
  }

  return {
    /** Call on the first user gesture; starts the sea ambience. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startSea();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (seaNodes !== null) seaNodes.amp.gain.value = muted ? 0 : 0.035;
      return muted;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.08);
    },
    step() {
      tone(190, 0.05, 'sine', 0.03);
    },
    pickup() {
      tone(523, 0.12, 'sine', 0.1);
      tone(784, 0.18, 'sine', 0.1, 0.09);
    },
    creak() {
      noise(0.7, 0.12, 500);
      tone(110, 0.6, 'sawtooth', 0.04, 0, 70);
    },
    meow() {
      tone(620, 0.28, 'sine', 0.09, 0, 880);
      tone(880, 0.22, 'sine', 0.07, 0.22, 520);
    },
    denied() {
      tone(220, 0.12, 'square', 0.05);
      tone(180, 0.16, 'square', 0.05, 0.1);
    },
    success() {
      const notes = [523, 659, 784, 1047];
      for (let i = 0; i < notes.length; i += 1) tone(notes[i], 0.35, 'sine', 0.11, i * 0.13);
      tone(1319, 0.6, 'sine', 0.08, 0.55);
    },
  };
}
