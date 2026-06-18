/* ==========================================================================
   Dino Neon Odyssey - Web Audio API Synthesizer
   Procedural Sound Effects & Synthwave Background Music
   ========================================================================== */

const AudioEngine = (() => {
  let audioCtx = null;
  let sfxVolumeNode = null;
  let bgmVolumeNode = null;

  // Settings
  let sfxEnabled = true;
  let bgmEnabled = true;
  let sfxVolume = 0.5;
  let bgmVolume = 0.4;

  // Music state
  let bgmIntervalId = null;
  let currentStep = 0;
  let tempo = 120; // BPM
  let isMusicPlaying = false;

  // Base synthwave scale: C minor pentatonic
  const scale = [65.41, 73.42, 77.78, 87.31, 98.00, 110.00, 116.54, 130.81]; // C2 to C3
  // Bass line progression
  const bassNotes = [
    [0, 0, 0, 0, 0, 0, 0, 0], // C2
    [2, 2, 2, 2, 2, 2, 2, 2], // Eb2
    [3, 3, 3, 3, 3, 3, 3, 3], // F2
    [6, 6, 6, 6, 5, 5, 4, 4]  // Bb2 / Ab2 / G2
  ];

  function init() {
    if (audioCtx) return;

    // Standard cross-browser audio context
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();

    // SFX Gain Node
    sfxVolumeNode = audioCtx.createGain();
    sfxVolumeNode.gain.setValueAtTime(sfxVolume, audioCtx.currentTime);
    sfxVolumeNode.connect(audioCtx.destination);

    // BGM Gain Node
    bgmVolumeNode = audioCtx.createGain();
    bgmVolumeNode.gain.setValueAtTime(bgmVolume, audioCtx.currentTime);
    bgmVolumeNode.connect(audioCtx.destination);
  }

  function resumeContext() {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  // --- Sound Effects Synthesis ---

  function playJump() {
    if (!sfxEnabled) return;
    init();
    resumeContext();

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.connect(gainNode);
    gainNode.connect(sfxVolumeNode);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    // Pitch sweep upwards
    osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.15);

    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);

    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.15);
  }

  function playDuck() {
    if (!sfxEnabled) return;
    init();
    resumeContext();

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.connect(gainNode);
    gainNode.connect(sfxVolumeNode);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, audioCtx.currentTime);
    // Pitch sweep downwards
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.15);

    gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);

    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.15);
  }

  function playPowerUp() {
    if (!sfxEnabled) return;
    init();
    resumeContext();

    const now = audioCtx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C4, E4, G4, C5, E5
    
    notes.forEach((freq, index) => {
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      osc.connect(gainNode);
      gainNode.connect(sfxVolumeNode);
      
      osc.type = 'sine';
      osc.frequency.value = freq;
      
      const startTime = now + index * 0.07;
      const duration = 0.25;
      
      gainNode.gain.setValueAtTime(0, now);
      gainNode.gain.linearRampToValueAtTime(0.25, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
      
      osc.start(startTime);
      osc.stop(startTime + duration);
    });
  }

  function playMilestone() {
    if (!sfxEnabled) return;
    init();
    resumeContext();

    const now = audioCtx.currentTime;
    // Classic high pitch double beep
    const notes = [587.33, 880.00]; // D5, A5
    const durations = [0.1, 0.25];

    notes.forEach((freq, index) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.connect(gain);
      gain.connect(sfxVolumeNode);

      osc.type = 'square';
      osc.frequency.value = freq;

      const startTime = now + index * 0.12;
      gain.gain.setValueAtTime(0.15, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + durations[index]);

      osc.start(startTime);
      osc.stop(startTime + durations[index]);
    });
  }

  function playCrash() {
    if (!sfxEnabled) return;
    init();
    resumeContext();

    const bufferSize = audioCtx.sampleRate * 0.4; // 0.4 seconds of noise
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    // Fill buffer with white noise
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = buffer;

    // Filter to make it sound like a deep low explosion
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(60, audioCtx.currentTime + 0.4);

    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.4, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);

    noiseSource.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(sfxVolumeNode);

    noiseSource.start(audioCtx.currentTime);
    noiseSource.stop(audioCtx.currentTime + 0.4);

    // Add a deep pitch rumble alongside it
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    osc.connect(oscGain);
    oscGain.connect(sfxVolumeNode);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(100, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(30, audioCtx.currentTime + 0.4);
    
    oscGain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.4);
  }

  // --- Background Music (BGM) Synthwave Loop ---

  function startBGM() {
    if (!bgmEnabled || isMusicPlaying) return;
    init();
    resumeContext();

    isMusicPlaying = true;
    currentStep = 0;

    const stepDuration = 60 / tempo / 2; // Eighth notes (BPM / 60 = bps, / 2 for eighth notes)

    function scheduleNextNotes() {
      if (!isMusicPlaying) return;

      const now = audioCtx.currentTime;
      const bar = Math.floor(currentStep / 8) % bassNotes.length;
      const beat = currentStep % 8;
      const noteIdx = bassNotes[bar][beat];
      const baseFreq = scale[noteIdx];

      // 1. Play Pulsing Bass Synth (8th notes)
      const bassOsc = audioCtx.createOscillator();
      const bassGain = audioCtx.createGain();
      bassOsc.connect(bassGain);
      bassGain.connect(bgmVolumeNode);

      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(baseFreq, now);

      bassGain.gain.setValueAtTime(0.12, now);
      bassGain.gain.exponentialRampToValueAtTime(0.01, now + stepDuration - 0.02);

      bassOsc.start(now);
      bassOsc.stop(now + stepDuration);

      // 2. Play Simple Synthesized Drums
      // Kick Drum on steps 0, 4 (beats 1 and 3)
      if (beat === 0 || beat === 4) {
        const kickOsc = audioCtx.createOscillator();
        const kickGain = audioCtx.createGain();
        kickOsc.connect(kickGain);
        kickGain.connect(bgmVolumeNode);

        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(150, now);
        kickOsc.frequency.exponentialRampToValueAtTime(40, now + 0.12);

        kickGain.gain.setValueAtTime(0.3, now);
        kickGain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

        kickOsc.start(now);
        kickOsc.stop(now + 0.15);
      }

      // Snare (Noise) on steps 2, 6 (beats 2 and 4)
      if (beat === 2 || beat === 6) {
        // Simple synthetic snare using a highpass filtered short noise pulse
        const bufferSize = audioCtx.sampleRate * 0.08;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const snareSource = audioCtx.createBufferSource();
        snareSource.buffer = buffer;

        const snareFilter = audioCtx.createBiquadFilter();
        snareFilter.type = 'highpass';
        snareFilter.frequency.setValueAtTime(1000, now);

        const snareGain = audioCtx.createGain();
        snareGain.gain.setValueAtTime(0.15, now);
        snareGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

        snareSource.connect(snareFilter);
        snareFilter.connect(snareGain);
        snareGain.connect(bgmVolumeNode);

        snareSource.start(now);
        snareSource.stop(now + 0.1);
      }

      // Hi-Hat on offbeats (steps 1, 3, 5, 7)
      if (beat % 2 === 1) {
        const hhOsc = audioCtx.createOscillator();
        const hhGain = audioCtx.createGain();
        hhOsc.connect(hhGain);
        hhGain.connect(bgmVolumeNode);

        hhOsc.type = 'triangle';
        hhOsc.frequency.setValueAtTime(8000, now);

        hhGain.gain.setValueAtTime(0.02, now);
        hhGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

        hhOsc.start(now);
        hhOsc.stop(now + 0.05);
      }

      // 3. Play Synth Melodic Arpeggio (Occasionally on bars 2 and 3)
      if (bar >= 2 && beat % 2 === 0) {
        const arpOsc = audioCtx.createOscillator();
        const arpGain = audioCtx.createGain();
        arpOsc.connect(arpGain);
        arpGain.connect(bgmVolumeNode);

        arpOsc.type = 'sine';
        // Play an octave higher (multiply base frequency by 2 or 4)
        const arpFreq = baseFreq * 4;
        arpOsc.frequency.setValueAtTime(arpFreq, now);

        arpGain.gain.setValueAtTime(0.06, now);
        arpGain.gain.exponentialRampToValueAtTime(0.005, now + stepDuration * 2);

        arpOsc.start(now);
        arpOsc.stop(now + stepDuration * 2);
      }

      currentStep++;
    }

    // Start scheduling
    bgmIntervalId = setInterval(scheduleNextNotes, stepDuration * 1000);
  }

  function stopBGM() {
    if (bgmIntervalId) {
      clearInterval(bgmIntervalId);
      bgmIntervalId = null;
    }
    isMusicPlaying = false;
  }

  // --- Controls & Getters ---

  function setSFXEnabled(enabled) {
    sfxEnabled = enabled;
  }

  function setBGMEnabled(enabled) {
    bgmEnabled = enabled;
    if (enabled) {
      if (!isMusicPlaying) startBGM();
    } else {
      stopBGM();
    }
  }

  function setSFXVolume(val) {
    sfxVolume = parseFloat(val);
    if (sfxVolumeNode) {
      sfxVolumeNode.gain.setValueAtTime(sfxVolume, audioCtx.currentTime);
    }
  }

  function setBGMVolume(val) {
    bgmVolume = parseFloat(val);
    if (bgmVolumeNode) {
      bgmVolumeNode.gain.setValueAtTime(bgmVolume, audioCtx.currentTime);
    }
  }

  return {
    playJump,
    playDuck,
    playPowerUp,
    playMilestone,
    playCrash,
    startBGM,
    stopBGM,
    setSFXEnabled,
    setBGMEnabled,
    setSFXVolume,
    setBGMVolume
  };
})();
