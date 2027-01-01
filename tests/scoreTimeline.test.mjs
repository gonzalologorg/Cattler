import test from "node:test";
import assert from "node:assert/strict";
import { handColor, measureOnsets, scoreTimeline } from "../src/scoreTimeline.ts";

const note = (staff, onset, duration, midi = 60) => ({ staff, onset, duration, midi, name: "Do4", type: "quarter", dots: 0 });
const measure = (notes, length) => ({ number: "1", key: "Do mayor", notes, length });

test("simultaneous notes from both hands share a playback event", () => {
  const m = measure([note(1, 0, 1), note(2, 0, 2, 48), note(1, 1, 1)], 2);
  assert.deepEqual(measureOnsets(m), [0, 1]);
  const events = scoreTimeline({ title: "", measures: [m] });
  assert.equal(events[0].notes.length, 2);
  assert.equal(events[1].beat, 1);
});

test("measure lengths preserve rests between notes across measures", () => {
  const events = scoreTimeline({ title: "", measures: [
    measure([note(1, 0, 1)], 4), measure([], 2), measure([note(2, 1, 1)], 2)
  ] });
  assert.deepEqual(events.map(event => event.beat), [0, 7]);
});

test("hand colors are strongest at the active onset and fade with distance", () => {
  const m = measure([note(1, 0, 1), note(2, 0, 1), note(1, 2, 1)], 3);
  assert.notEqual(handColor(1, 0, m, 0), handColor(2, 0, m, 0));
  assert.notEqual(handColor(1, 0, m, 0), handColor(1, 2, m, 0));
  assert.equal(handColor(1, 2, m, 2), handColor(1, 0, m, 0));
});
