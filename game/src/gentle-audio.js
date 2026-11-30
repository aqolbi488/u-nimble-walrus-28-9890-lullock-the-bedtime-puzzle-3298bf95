// Generated sound only: soft WebAudio tones, no audio files and no network. A
// low, warm water pad hums under the session and a quiet chime marks each
// shell settling; the master gain glides down as the session goes, so the
// sound quiets gradually with the light. Audio starts only after the first
// user gesture, and the game plays exactly the same muted — nothing here can
// startle, jump, or fail.
import { SOUND } from './tide-config.js';

/** A gentle pentatonic ladder for the settle chimes, low and warm. */
const CHIME_NOTES = [174.61, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

/** The gentle audio bed: a soft pad plus one quiet chime per settle. */
export function createGentleAudio() {
  let context = null;
  let master = null;
  let padGain = null;
  let muted = false;
  let chimeIndex = 0;

  /** Build the graph on the first gesture. Safe to call again; a no-op after. */
  function ensureStarted() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    context = new AudioCtor();

    master = context.createGain();
    master.gain.value = SOUND.loud;
    master.connect(context.destination);

    // The pad: two detuned low sines through a soft low-pass, barely there.
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 0.4;
    padGain = context.createGain();
    padGain.gain.value = 0.045;
    filter.connect(padGain);
    padGain.connect(master);
    for (const freq of [87.31, 130.81, 174.61]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = (freq % 7) - 3;
      osc.connect(filter);
      osc.start();
    }
    // A slow swell on the pad so it breathes rather than drones.
    const lfo = context.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.06;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.016;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();
  }

  /** One soft chime as a shell settles: a sine with a long, quiet decay. */
  function settleChime() {
    if (context === null || muted) return;
    const freq = CHIME_NOTES[chimeIndex % CHIME_NOTES.length];
    chimeIndex += 1;
    const now = context.currentTime;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 3.6);
  }

  /**
   * Glide the master gain toward the level for this progress (0..1): loud at
   * the opening, quiet near the end. Uses a long ramp, so volume never jumps.
   */
  function setProgress(progress) {
    if (context === null) return;
    const level = SOUND.loud + (SOUND.quiet - SOUND.loud) * progress;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(muted ? 0 : level, context.currentTime, SOUND.glideSeconds / 3);
  }

  /** A still softer bed under the breathing cue. */
  function setBreathing() {
    if (context === null) return;
    master.gain.setTargetAtTime(muted ? 0 : SOUND.quiet * 0.7, context.currentTime, 1.5);
  }

  /** Mute or unmute the whole bed; returns the new muted state. */
  function toggleMuted() {
    muted = !muted;
    if (context !== null) {
      master.gain.setTargetAtTime(muted ? 0 : SOUND.loud, context.currentTime, 0.6);
    }
    return muted;
  }

  return { ensureStarted, settleChime, setProgress, setBreathing, toggleMuted };
}
