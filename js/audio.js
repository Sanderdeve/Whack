'use strict';
/* ==========================================================================
   WHACK-A-NICOLAS — sound: synthesized with WebAudio, no files to host.
   Nothing plays until the player has interacted (unlock() is called from a
   click/tap handler).
   ========================================================================== */
WAN.audio = (function () {
  let ctx = null, master = null, musicGain = null, sfxGain = null;
  let enabled = WAN.store.get(WAN.STORAGE.sound, true) !== false;
  let timer = null, step = 0, nextTime = 0, mode = 'normal', playing = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch (e) {
        return null;
      }
      master = ctx.createGain();
      master.gain.value = enabled ? 0.9 : 0;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.2;
      musicGain.connect(master);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.7;
      sfxGain.connect(master);
    }
    if (ctx.state === 'suspended' && !pausedByGame) ctx.resume();
    return ctx;
  }
  let pausedByGame = false;

  function tone(freq, dur, type, vol, slideTo, when, dest) {
    if (!ctx) return;
    const t = (when || ctx.currentTime) ;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || sfxGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, when, dest) {
    if (!ctx) return;
    const t = when || ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol || 0.3;
    src.connect(g);
    g.connect(dest || sfxGain);
    src.start(t);
  }

  const N = (semi, root) => (root || 440) * Math.pow(2, semi / 12);

  const SFX = {
    click: () => tone(660, 0.06, 'square', 0.15, 880),
    tick: () => tone(520, 0.1, 'square', 0.2),
    go: () => { tone(880, 0.35, 'square', 0.25, 1320); },
    whack: () => { noise(0.09, 0.45); tone(220, 0.14, 'square', 0.3, 60); },
    pop: () => tone(280, 0.09, 'triangle', 0.22, 620),
    vanish: () => tone(520, 0.1, 'triangle', 0.14, 200),
    miss: () => tone(150, 0.15, 'square', 0.2, 90),
    laugh: () => { [0, 1, 2, 3].forEach((i) => tone(520 - i * 50, 0.09, 'square', 0.16, 0, ctx.currentTime + i * 0.1)); },
    combo: () => { tone(N(0), 0.08, 'square', 0.2); tone(N(7), 0.08, 'square', 0.2, 0, ctx.currentTime + 0.08); tone(N(12), 0.16, 'square', 0.22, 0, ctx.currentTime + 0.16); },
    bonus: () => { [0, 4, 7, 12].forEach((s, i) => tone(N(s, 523), 0.11, 'square', 0.2, 0, ctx.currentTime + i * 0.07)); },
    golden: () => { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(N(s, 523), 0.2, 'triangle', 0.22, 0, ctx.currentTime + i * 0.06)); noise(0.3, 0.15); },
    error: () => { tone(220, 0.18, 'sawtooth', 0.3, 110); tone(200, 0.25, 'sawtooth', 0.3, 80, ctx.currentTime + 0.2); },
    alarm: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 520 : 760, 0.22, 'square', 0.22, 0, ctx.currentTime + i * 0.24); },
    boss: () => { tone(90, 0.7, 'sawtooth', 0.35, 40); tone(135, 0.7, 'sawtooth', 0.25, 60); noise(0.4, 0.3); },
    victory: () => { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(N(s, 523), 0.22, 'square', 0.22, 0, ctx.currentTime + i * 0.14)); },
  };

  /* ---------- music: tiny step sequencer ---------- */
  const MODES = {
    normal: { tempo: 148, root: 110, bass: [0, 0, 7, 0, 5, 5, 7, 3], lead: [12, 15, 19, 15, 17, 14, 15, 10], wave: 'square' },
    incident: { tempo: 188, root: 98, bass: [0, 1, 0, 1, 6, 5, 0, 1], lead: [12, 13, 18, 13, 12, 13, 19, 18], wave: 'sawtooth' },
    boss: { tempo: 168, root: 82, bass: [0, 0, 0, 3, 0, 0, 6, 5], lead: [12, 15, 18, 15, 12, 15, 20, 18], wave: 'sawtooth' },
  };

  function playStep(i, t) {
    const m = MODES[mode];
    const stepDur = 60 / m.tempo / 2;
    if (i % 2 === 0) {
      tone(N(m.bass[(i / 2) % m.bass.length], m.root), stepDur * 1.6, m.wave, 0.35, 0, t, musicGain);
    } else {
      noise(0.03, 0.12, t, musicGain);
    }
    if (i % 4 !== 3) tone(N(m.lead[i % m.lead.length], m.root), stepDur * 0.9, 'triangle', 0.3, 0, t, musicGain);
    if (mode === 'incident' && i % 8 === 0) tone(880, stepDur * 3, 'square', 0.1, 600, t, musicGain);
  }

  function tick() {
    if (!ctx || !playing) return;
    const stepDur = 60 / MODES[mode].tempo / 2;
    while (nextTime < ctx.currentTime + 0.18) {
      playStep(step, nextTime);
      nextTime += stepDur;
      step++;
    }
  }

  /* ---------- voice reactions (browser speech synthesis, optional) ---------- */
  function voice(text) {
    if (!enabled || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.pitch = 1.7;
      u.rate = 1.25;
      u.volume = 0.8;
      window.speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  return {
    unlock() { ensure(); },
    isEnabled: () => enabled,
    setEnabled(v) {
      enabled = !!v;
      WAN.store.set(WAN.STORAGE.sound, enabled);
      if (master) master.gain.setTargetAtTime(enabled ? 0.9 : 0, ctx.currentTime, 0.02);
      if (!enabled && 'speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    },
    toggle() { this.setEnabled(!enabled); return enabled; },
    sfx(name) {
      if (!enabled) return;
      if (!ensure()) return;
      try { SFX[name] && SFX[name](); } catch (e) { /* ignore */ }
    },
    voice,
    startMusic(m) {
      if (!ensure()) return;
      mode = MODES[m] ? m : 'normal';
      step = 0;
      nextTime = ctx.currentTime + 0.1;
      playing = true;
      clearInterval(timer);
      timer = setInterval(tick, 50);
    },
    setMode(m) {
      if (MODES[m] && m !== mode) { mode = m; }
    },
    getMode: () => mode,
    stopMusic() { playing = false; clearInterval(timer); },
    pause() { pausedByGame = true; if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { pausedByGame = false; if (ctx && ctx.state === 'suspended') ctx.resume(); },
  };
})();
