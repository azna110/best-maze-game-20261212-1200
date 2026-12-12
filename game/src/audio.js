// Labirin Lentera — synthesized sound effects.
// One job: every sound the game makes, built from WebAudio oscillators.
// No audio files, no network: the whole soundtrack is computed here.

/** Tiny synth: one oscillator + gain envelope, then silence. */
function blip(ctx, { freq, freqEnd, type, dur, vol, when = 0 }) {
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function play(fn) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    try {
      fn(c);
    } catch {
      // A sound that fails must never break the game.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Unlock the audio context on the first user gesture. */
    unlock() {
      ensure();
    },
    /** Soft footstep, pitch alternating so a walk has rhythm. */
    step(alternate) {
      play((c) => blip(c, { freq: alternate ? 210 : 180, freqEnd: 120, type: 'triangle', dur: 0.07, vol: 0.10 }));
    },
    /** Bright chime when a key is picked up. */
    key() {
      play((c) => {
        blip(c, { freq: 880, type: 'sine', dur: 0.12, vol: 0.16 });
        blip(c, { freq: 1318, type: 'sine', dur: 0.2, vol: 0.14, when: 0.08 });
      });
    },
    /** Low stone grind when a locked door swings open. */
    door() {
      play((c) => {
        blip(c, { freq: 140, freqEnd: 70, type: 'sawtooth', dur: 0.3, vol: 0.10 });
        blip(c, { freq: 520, type: 'sine', dur: 0.18, vol: 0.10, when: 0.22 });
      });
    },
    /** Dull thud + dissonance when thorns bite. */
    thorn() {
      play((c) => {
        blip(c, { freq: 160, freqEnd: 60, type: 'square', dur: 0.18, vol: 0.12 });
        blip(c, { freq: 233, freqEnd: 110, type: 'square', dur: 0.18, vol: 0.07 });
      });
    },
    /** Warm refill shimmer when lantern oil is collected. */
    oil() {
      play((c) => {
        blip(c, { freq: 660, freqEnd: 990, type: 'sine', dur: 0.22, vol: 0.12 });
      });
    },
    /** Hollow knock when a locked door refuses the player. */
    locked() {
      play((c) => blip(c, { freq: 110, freqEnd: 90, type: 'square', dur: 0.1, vol: 0.12 }));
    },
    /** A secret wall whispering open. */
    secret() {
      play((c) => {
        blip(c, { freq: 1200, freqEnd: 2400, type: 'sine', dur: 0.3, vol: 0.06 });
      });
    },
    /** Rising arpeggio when the exit gate is reached. */
    win() {
      play((c) => {
        const notes = [523, 659, 784, 1047];
        notes.forEach((f, i) => blip(c, { freq: f, type: 'triangle', dur: 0.28, vol: 0.15, when: i * 0.11 }));
      });
    },
    /** Falling tones when the lantern dies and the run ends. */
    lose() {
      play((c) => {
        blip(c, { freq: 392, freqEnd: 196, type: 'triangle', dur: 0.5, vol: 0.14 });
        blip(c, { freq: 262, freqEnd: 131, type: 'triangle', dur: 0.6, vol: 0.12, when: 0.25 });
      });
    },
    /** Single click for UI buttons. */
    click() {
      play((c) => blip(c, { freq: 700, type: 'sine', dur: 0.05, vol: 0.08 }));
    },
  };
}
