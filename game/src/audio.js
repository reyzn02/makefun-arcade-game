// All sound in LANTERNFALL is synthesised with WebAudio — no audio files, no
// network. Short blips for shots and pickups, a low horn for waves, a noise burst
// for the nova, and a quiet bass arpeggio that loops behind the game.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  const BASS = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41];

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  }
  function noise(dur, vol, lowpass) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    shoot() { tone(720, 0.07, 'square', 0.045, 320); },
    enemyDie() { tone(220, 0.16, 'triangle', 0.09, 60); },
    playerHit() { tone(160, 0.3, 'sawtooth', 0.12, 50); noise(0.2, 0.08, 900); },
    ember() { tone(880, 0.09, 'sine', 0.07, 1320); },
    powerup() { tone(523, 0.1, 'sine', 0.09); setTimeout(() => tone(784, 0.14, 'sine', 0.09), 70); },
    dash() { noise(0.12, 0.05, 2400); },
    nova() { noise(0.55, 0.2, 1400); tone(90, 0.5, 'sine', 0.14, 35); },
    waveHorn() { tone(196, 0.35, 'sawtooth', 0.08, 196); setTimeout(() => tone(262, 0.4, 'sawtooth', 0.08), 140); },
    bossRoar() { tone(70, 0.7, 'sawtooth', 0.14, 45); noise(0.5, 0.1, 500); },
    gameOver() { tone(392, 0.25, 'triangle', 0.1, 370); setTimeout(() => tone(311, 0.3, 'triangle', 0.1, 290), 220); setTimeout(() => tone(233, 0.6, 'triangle', 0.1, 180), 460); },
    startMusic() {
      if (musicTimer || !ensure()) return;
      musicTimer = setInterval(() => {
        if (muted) return;
        const f = BASS[musicStep % BASS.length];
        musicStep += 1;
        tone(f, 0.42, 'triangle', 0.05);
        if (musicStep % 4 === 1) tone(f * 2, 0.18, 'sine', 0.025);
      }, 210);
    },
    stopMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    },
  };
}
