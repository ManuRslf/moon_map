import { useAppStore } from '../../app/store';

/** Whether this device can vibrate for a website: Android phones do, iPhones and computers don't. */
export const canVibrate =
  'vibrate' in navigator && window.matchMedia('(any-pointer: coarse)').matches;

/** A light vibration, if it is wanted. */
export function buzz(ms: number) {
  if (useAppStore.getState().vibration && 'vibrate' in navigator) navigator.vibrate(ms);
}

let audio: AudioContext | undefined;

/**
 * Browsers let a page make sounds only from a press on: called for each, it is ready for the first
 * pull. The sound mixes with the user's music, and an iPhone on silent stays silent.
 */
export function wakeSound() {
  if (!useAppStore.getState().tickSound) return;
  if (!audio) {
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    audio = new AudioContext({ latencyHint: 'interactive' });
  }
  if (audio.state !== 'running') void audio.resume().catch(() => undefined);
}

/** Nothing is played while the page is out of sight. */
export function restSound() {
  if (audio?.state === 'running') void audio.suspend().catch(() => undefined);
}

/** A tiny knock: a tone that falls and is gone within `seconds`. */
export function knock(pitchHz: number, loudness: number, seconds: number) {
  if (!useAppStore.getState().tickSound || audio?.state !== 'running') return;
  const start = audio.currentTime;
  const end = start + seconds;
  const tone = new OscillatorNode(audio, { frequency: pitchHz });
  const volume = new GainNode(audio, { gain: 0.0001 });
  tone.frequency.setValueAtTime(pitchHz, start);
  tone.frequency.exponentialRampToValueAtTime(pitchHz * 0.55, end);
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(loudness, start + 0.0015);
  volume.gain.exponentialRampToValueAtTime(0.0001, end);
  tone.connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(end + 0.01);
}

/** Heard and felt when the time locks to the sunset. */
export function sunsetChime() {
  wakeSound();
  knock(660, 0.16, 0.09);
  buzz(15);
}
