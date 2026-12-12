// WebAudio synth: soft footsteps, lantern chimes, a gate hum and wisp stings.
// Everything is oscillators + filtered noise; no audio files, no network.
export function createAudio() {
  let ctx = null, master = null, gateOsc = null, gateGain = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }
  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, freq) {
    if (!ensure()) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start();
  }
  return {
    unlock: ensure,
    step() { noise(0.07, 0.05, 700); },
    pickup() { tone(880, 0.35, 'sine', 0.22); tone(1318, 0.45, 'sine', 0.18, null, 0.09); tone(1760, 0.5, 'triangle', 0.1, null, 0.18); },
    gateOpen() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, 'triangle', 0.2, null, i * 0.12)); },
    sealed() { tone(196, 0.3, 'square', 0.08, 147); },
    wispHit() { tone(1200, 0.35, 'sawtooth', 0.12, 300); noise(0.25, 0.12, 2400); },
    levelDone() { [659, 784, 988, 1318, 1568].forEach((f, i) => tone(f, 0.55, 'triangle', 0.2, null, i * 0.13)); },
    click() { tone(660, 0.08, 'triangle', 0.12); },
    // A low hum whose volume follows how close the keeper is to the open gate.
    setGateHum(strength) {
      if (!ctx) return;
      if (strength > 0.01 && !gateOsc) {
        gateOsc = ctx.createOscillator(); gateGain = ctx.createGain();
        gateOsc.type = 'sine'; gateOsc.frequency.value = 98;
        gateGain.gain.value = 0;
        gateOsc.connect(gateGain); gateGain.connect(master);
        gateOsc.start();
      }
      if (gateGain) gateGain.gain.setTargetAtTime(strength * 0.12, ctx.currentTime, 0.1);
    },
  };
}
