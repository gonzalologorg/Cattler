import type { PointerEvent as ReactPointerEvent } from "react";

const samples = [{ midi: 21, name: "A0" }];
for (let octave = 1; octave <= 8; octave++) {
  samples.push({ midi: 12 * (octave + 1), name: `C${octave}` });
  if (octave < 8) {
    samples.push({ midi: 12 * (octave + 1) + 3, name: `Ds${octave}` });
    samples.push({ midi: 12 * (octave + 1) + 6, name: `Fs${octave}` });
    samples.push({ midi: 12 * (octave + 1) + 9, name: `A${octave}` });
  }
}

type Voice = { source?: AudioBufferSourceNode; gain?: GainNode; released?: boolean };
let context: AudioContext | undefined;
const buffers = new Map<string, Promise<AudioBuffer>>();
const voices = new Map<string, Voice>();

function audioContext() {
  return context ??= new AudioContext();
}

export function unlockPianoAudio() {
  const ctx = audioContext();
  if (ctx.state === "suspended") void ctx.resume();
}

export function playCompletionArpeggio() {
  [60, 64, 67, 72].forEach((midi, index) => {
    window.setTimeout(() => {
      const id = `complete:${midi}`;
      startPianoVoice(id, midi);
      window.setTimeout(() => releasePianoVoice(id), 950);
    }, index * 145);
  });
}

async function loadSample(name: string) {
  let pending = buffers.get(name);
  if (!pending) {
    pending = (async () => {
      const ctx = audioContext();
      const response = await fetch(`${import.meta.env.BASE_URL}piano/${name}.mp3`);
      if (!response.ok) throw new Error("No se pudo cargar la muestra de piano.");
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      // Crossfade a short sustain loop so a held key remains audible.
      if (buffer.duration > 1.3) {
        const rate = buffer.sampleRate;
        const start = Math.floor(0.7 * rate);
        const end = Math.floor(1.1 * rate);
        const fade = Math.floor(0.06 * rate);
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
          const data = buffer.getChannelData(channel);
          for (let i = 0; i < fade; i++) {
            const mix = i / fade;
            data[end - fade + i] = data[end - fade + i] * (1 - mix) + data[start + i] * mix;
          }
        }
      }
      return buffer;
    })();
    buffers.set(name, pending);
    void pending.catch(() => buffers.delete(name));
  }
  return pending;
}

export function startPianoVoice(id: string, midi: number) {
  releasePianoVoice(id);
  const voice: Voice = {};
  voices.set(id, voice);
  const ctx = audioContext();
  if (ctx.state === "suspended") void ctx.resume();
  const sample = samples.reduce((best, item) => Math.abs(item.midi - midi) < Math.abs(best.midi - midi) ? item : best);
  void loadSample(sample.name).then(buffer => {
    if (voices.get(id) !== voice) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = Math.pow(2, (midi - sample.midi) / 12);
    if (buffer.duration > 1.3) {
      source.loop = true;
      source.loopStart = 0.7 + 0.06;
      source.loopEnd = 1.1;
    }
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.7, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 3);
    source.connect(gain).connect(ctx.destination);
    voice.source = source;
    voice.gain = gain;
    source.onended = () => { source.disconnect(); gain.disconnect(); if (voices.get(id) === voice) voices.delete(id); };
    source.start();
    if (voice.released) window.setTimeout(() => { if (voices.get(id) === voice) releasePianoVoice(id); }, 100);
  }).catch(error => { if (voices.get(id) === voice) voices.delete(id); console.error(error); });
}

export function releasePianoVoice(id: string) {
  const voice = voices.get(id);
  if (!voice) return;
  if (!voice.source) { voice.released = true; return; }
  voices.delete(id);
  if (voice.source && voice.gain && context) {
    const now = context.currentTime;
    const gain = voice.gain.gain;
    gain.cancelAndHoldAtTime(now);
    gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    voice.source.stop(now + 0.21);
  }
}

export function releasePianoGroup(prefix: string) {
  for (const id of [...voices.keys()]) if (id.startsWith(prefix)) releasePianoVoice(id);
}

export function pianoPointerHandlers(midi: number) {
  return {
    onPointerDown: (event: ReactPointerEvent<Element>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      startPianoVoice(`pointer:${event.pointerId}`, midi);
    },
    onPointerUp: (event: ReactPointerEvent<Element>) => releasePianoVoice(`pointer:${event.pointerId}`),
    onPointerCancel: (event: ReactPointerEvent<Element>) => releasePianoVoice(`pointer:${event.pointerId}`),
    onLostPointerCapture: (event: ReactPointerEvent<Element>) => releasePianoVoice(`pointer:${event.pointerId}`),
  };
}

export function tapPiano(midi: number) {
  const id = `tap:${midi}`;
  startPianoVoice(id, midi);
  window.setTimeout(() => releasePianoVoice(id), 500);
}
