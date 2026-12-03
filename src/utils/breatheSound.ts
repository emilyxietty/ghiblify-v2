import type { BreatheSound } from "../config/widgetConfig";
import { renderCicadas, renderForest } from "./breatheSynth";

const RENDERERS = { forest: renderForest, cicada: renderCicadas };
const FADE_SECONDS = 1.2;
const VOLUME = 0.9;
/** Enough for the cicadas, at two thirds of the memory of 48 kHz. */
const SAMPLE_RATE = 32000;

// Created on first use, inside the click that starts a session: browsers
// keep an audio context silent until the user has touched the page.
let ctx: AudioContext | null = null;
let playing: {
  sound: BreatheSound;
  gain: GainNode;
  source: AudioBufferSourceNode;
} | null = null;
/** Sources still sounding, fade-outs included. */
let live = 0;
const loops = new Map<BreatheSound, AudioBuffer>();

const loopFor = (
  context: AudioContext,
  sound: keyof typeof RENDERERS,
): AudioBuffer => {
  const ready = loops.get(sound);
  if (ready) return ready;
  const [left, right] = RENDERERS[sound](SAMPLE_RATE);
  const buffer = context.createBuffer(2, left.length, SAMPLE_RATE);
  buffer.copyToChannel(left as Float32Array<ArrayBuffer>, 0);
  buffer.copyToChannel(right as Float32Array<ArrayBuffer>, 1);
  loops.set(sound, buffer);
  return buffer;
};

/** Fade to a background sound, or to silence with "none". */
export const playBreatheSound = (sound: BreatheSound): void => {
  if ((playing?.sound ?? "none") === sound) return;

  if (playing && ctx) {
    const { gain, source } = playing;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, FADE_SECONDS / 4);
    source.stop(now + FADE_SECONDS);
    playing = null;
  }
  if (sound === "none") return;

  try {
    ctx ??= new AudioContext();
  } catch {
    return; // No Web Audio: the session runs silently.
  }
  const context = ctx;
  // Always: the context may be on its way to sleep after the last sound.
  void context.resume();

  const source = context.createBufferSource();
  source.buffer = loopFor(context, sound);
  source.loop = true;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, context.currentTime);
  gain.gain.setTargetAtTime(VOLUME, context.currentTime, FADE_SECONDS / 3);
  source.connect(gain).connect(context.destination);
  source.onended = () => {
    gain.disconnect();
    live -= 1;
    // Nothing left to play: hand the audio device back.
    if (live === 0) void context.suspend();
  };
  source.start();
  live += 1;
  playing = { sound, gain, source };
};
