import type { Measure, Score, ScoreNote } from "./musicDocument";

export function measureOnsets(measure: Measure): number[] {
  return [...new Set(measure.notes.filter(n => n.staff === 1 || n.staff === 2).map(n => n.onset))].sort((a, b) => a - b);
}

export function handColor(staff: number, onset: number, measure: Measure, activeOnset: number | null) {
  const times = measureOnsets(measure);
  const current = activeOnset ?? times[0] ?? 0;
  const span = Math.max(1, (times[times.length - 1] ?? 0) - (times[0] ?? 0));
  const distance = Math.min(1, Math.abs(onset - current) / span);
  // Keep distant notes recognizable against ivory keys.
  const strength = onset === current ? 1 : 0.62 - 0.32 * distance;
  const base = staff === 2 ? [195, 23, 49] : [0, 78, 190];
  const ivory = [232, 226, 213];
  return `rgb(${base.map((channel, i) => Math.round(ivory[i] + (channel - ivory[i]) * strength)).join(", ")})`;
}

export type TimelineEvent = { measure: number; onset: number; beat: number; notes: ScoreNote[] };
export function scoreTimeline(score: Score): TimelineEvent[] {
  let start = 0;
  const events: TimelineEvent[] = [];
  score.measures.forEach((measure, index) => {
    for (const onset of measureOnsets(measure)) {
      events.push({ measure: index, onset, beat: start + onset,
        notes: measure.notes.filter(n => (n.staff === 1 || n.staff === 2) && n.onset === onset) });
    }
    const end = Math.max(0, ...measure.notes.map(n => n.onset + n.duration));
    start += Math.max(measure.length ?? 0, end);
  });
  return events;
}
