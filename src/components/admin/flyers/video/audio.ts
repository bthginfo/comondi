// Tonspur des Videos: Originalton der Clips + Musik (mit Ein-/Ausblenden und Absenken unter Clip-Ton), offline gemischt.

import type { FlyerDocument } from "@/lib/flyers/schema";
import { clipLength, motionDefaults, timelineOf } from "@/lib/flyers/video";

const RATE = 48000;

/** Liest einen Abschnitt der Tonspur einer Datei als AudioBuffer (null = keine/unlesbare Tonspur). */
async function decodeRange(src: string, from: number, to: number): Promise<AudioBuffer | null> {
  const media = await import("mediabunny");
  const input = new media.Input({
    source: new media.UrlSource(new URL(src, location.origin).href, { maxCacheSize: 32 * 1024 * 1024 }),
    formats: media.ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return null;
    const first = await track.getFirstTimestamp();
    const end = await track.computeDuration();
    const start = first + Math.max(0, from);
    const stop = Math.min(end, first + Math.max(from + 0.05, to));
    if (stop <= start) return null;
    const sink = new media.AudioBufferSink(track);
    const chunks: AudioBuffer[] = [];
    let rate = 0;
    let channels = 1;
    for await (const wrapped of sink.buffers(start, stop)) {
      chunks.push(wrapped.buffer);
      rate = wrapped.buffer.sampleRate;
      channels = Math.max(channels, wrapped.buffer.numberOfChannels);
    }
    if (!chunks.length) return null;
    const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const out = new AudioBuffer({ length, sampleRate: rate, numberOfChannels: Math.min(2, channels) });
    let offset = 0;
    for (const chunk of chunks) {
      for (let channel = 0; channel < out.numberOfChannels; channel++)
        out.copyToChannel(chunk.getChannelData(Math.min(channel, chunk.numberOfChannels - 1)), channel, offset);
      offset += chunk.length;
    }
    return out;
  } catch {
    return null;
  } finally {
    input.dispose();
  }
}

/** Mischt den Ton des ganzen Videos. Ohne Ton (keine Musik, alle Clips stumm) kommt null zurück. */
export async function mixAudio(doc: FlyerDocument, progress?: (text: string) => void): Promise<AudioBuffer | null> {
  const timeline = timelineOf(doc);
  const total = timeline.total;
  const context = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(total * RATE), sampleRate: RATE });
  /** Zeiträume mit Clip-Ton (für das Absenken der Musik). */
  const speaking: [number, number][] = [];
  let anything = false;
  for (const scene of timeline.scenes) {
    const panel = doc.panels[scene.index];
    for (const element of panel.elements) {
      if (element.hidden || element.type !== "image" || !element.video) continue;
      const clip = element.video;
      if (clip.muted || (clip.volume ?? 1) <= 0) continue;
      progress?.("Ton der Videoclips wird gelesen …");
      const delay = motionDefaults(element.motion).delay;
      const playFor = Math.max(0, scene.duration - delay);
      const speed = clip.speed ?? 1;
      const from = clip.start ?? 0;
      const natural = clipLength(clip);
      const span = clip.loop ? (natural ?? playFor) * speed : Math.min(playFor * speed, (natural ?? playFor) * speed);
      const buffer = await decodeRange(clip.src, from, from + span);
      if (!buffer) continue;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = speed;
      if (clip.loop) source.loop = true;
      const gain = context.createGain();
      gain.gain.value = clip.volume ?? 1;
      source.connect(gain).connect(context.destination);
      const at = scene.start + delay;
      const stop = Math.min(scene.start + scene.duration, at + (clip.loop ? playFor : buffer.duration / speed));
      source.start(at);
      source.stop(stop);
      speaking.push([at, stop]);
      anything = true;
    }
  }
  const music = doc.video?.music;
  if (music && (music.volume ?? 0.8) > 0) {
    progress?.("Musik wird gelesen …");
    const from = music.start ?? 0;
    const buffer = await decodeRange(music.src, from, from + total);
    if (buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      const volume = music.volume ?? 0.8;
      const fadeIn = Math.min(music.fadeIn ?? 0, total / 2);
      const fadeOut = Math.min(music.fadeOut ?? 1.5, total / 2);
      const end = Math.min(total, buffer.duration);
      gain.gain.setValueAtTime(fadeIn > 0 ? 0.0001 : volume, 0);
      if (fadeIn > 0) gain.gain.linearRampToValueAtTime(volume, fadeIn);
      // Absenken, solange ein Clip spricht
      if (music.duck !== false)
        for (const [a, b] of speaking.sort((x, y) => x[0] - y[0])) {
          if (a < fadeIn || b > end - fadeOut) continue;
          gain.gain.setValueAtTime(volume, Math.max(fadeIn, a - 0.3));
          gain.gain.linearRampToValueAtTime(volume * 0.25, a);
          gain.gain.setValueAtTime(volume * 0.25, b);
          gain.gain.linearRampToValueAtTime(volume, Math.min(end - fadeOut, b + 0.3));
        }
      if (fadeOut > 0) {
        gain.gain.setValueAtTime(volume, Math.max(fadeIn, end - fadeOut));
        gain.gain.linearRampToValueAtTime(0.0001, end);
      }
      source.connect(gain).connect(context.destination);
      source.start(0);
      source.stop(end);
      anything = true;
    }
  }
  if (!anything) return null;
  progress?.("Ton wird gemischt …");
  return context.startRendering();
}
