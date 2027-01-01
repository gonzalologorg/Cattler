export type ScoreNote = {
  midi: number;
  name: string;
  staff: number;
  onset: number;
  duration: number;
  type: string;
  dots: number;
};
export type Measure = {
  number: string;
  key: string;
  notes: ScoreNote[];
  length?: number;
};
export type Score = { measures: Measure[]; title: string; tempo?: number };

const children = (element: Element, tag: string) =>
  Array.from(element.children).filter(child => child.localName === tag);
const child = (element: Element, tag: string) => children(element, tag)[0];
const value = (element: Element, tag: string) => child(element, tag)?.textContent?.trim() ?? "";
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

// Read ZIP entries in memory. No archive paths are written to disk.
export async function unzipEntry(bytes: Uint8Array, wanted: (name: string) => boolean): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("El archivo MXL no contiene un ZIP válido.");
  let offset = view.getUint32(end + 16, true);
  const count = view.getUint16(end + 10, true);
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressed = view.getUint32(offset + 20, true);
    const size = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const name = decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (wanted(name)) {
      if (size > 32 * 1024 * 1024 || local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50)
        throw new Error("Entrada MXL inválida o demasiado grande.");
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      if (start + compressed > bytes.length) throw new Error("El archivo MXL está incompleto.");
      const data = bytes.slice(start, start + compressed);
      if (method === 0) return data;
      if (method !== 8) throw new Error("Compresión MXL no compatible.");
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const reader = stream.getReader();
      const chunks: Uint8Array[] = [];
      let length = 0;
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        length += result.value.length;
        if (length > 32 * 1024 * 1024) { await reader.cancel(); throw new Error("Entrada MXL demasiado grande."); }
        chunks.push(result.value);
      }
      const output = new Uint8Array(length);
      let position = 0;
      for (const chunk of chunks) { output.set(chunk, position); position += chunk.length; }
      return output;
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error("No se encontró el documento MusicXML dentro del MXL.");
}

export function zipNames(bytes: Uint8Array): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let end = bytes.length - 22; end >= Math.max(0, bytes.length - 65557); end--) {
    if (view.getUint32(end, true) !== 0x06054b50) continue;
    const names: string[] = [];
    let offset = view.getUint32(end + 16, true);
    const count = view.getUint16(end + 10, true);
    for (let i = 0; i < count && offset + 46 <= bytes.length; i++) {
      if (view.getUint32(offset, true) !== 0x02014b50) break;
      const length = view.getUint16(offset + 28, true);
      names.push(decode(bytes.subarray(offset + 46, offset + 46 + length)));
      offset += 46 + length + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    }
    return names;
  }
  return [];
}

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("MusicXML no válido.");
  return doc;
}

export async function readMusicDocument(bytes: Uint8Array, compressed: boolean): Promise<Score> {
  let xml: string;
  if (compressed) {
    const container = parseXml(decode(await unzipEntry(bytes, name => name === "META-INF/container.xml")));
    const root = container.getElementsByTagName("rootfile")[0]?.getAttribute("full-path");
    if (!root) throw new Error("El contenedor MXL no indica su raíz MusicXML.");
    xml = decode(await unzipEntry(bytes, name => name === root));
  } else xml = decode(bytes);
  const doc = parseXml(xml);
  const root = doc.documentElement;
  if (root.localName !== "score-partwise" && root.localName !== "score-timewise")
    throw new Error("Se esperaba una partitura MusicXML.");
  const measures: Measure[] = [];
  const fifthsKey = (fifths: number, mode: string) => {
    const major = ["Do♭", "Sol♭", "Re♭", "La♭", "Mi♭", "Si♭", "Fa", "Do", "Sol", "Re", "La", "Mi", "Si", "Fa♯", "Do♯"];
    const minor = ["La♭", "Mi♭", "Si♭", "Fa", "Do", "Sol", "Re", "La", "Mi", "Si", "Fa♯", "Do♯", "Sol♯", "Re♯", "La♯"];
    const name = (mode === "minor" ? minor : major)[fifths + 7];
    return name ? name + (mode === "minor" ? " menor" : mode === "major" ? " mayor" : "") : "Sin determinar";
  };
  function readPartMeasure(element: Element, index: number, state: { divisions: number; key: string }, number: string) {
    if (!measures[index]) measures[index] = { number, key: state.key, notes: [] };
    const measure = measures[index];
    let cursor = 0;
    let end = 0;
    let previousOnset = 0;
    for (const item of Array.from(element.children)) {
      if (item.localName === "attributes") {
        const divisions = Number(value(item, "divisions"));
        if (divisions > 0) state.divisions = divisions;
        const key = child(item, "key");
        if (key && value(key, "fifths") !== "") {
          state.key = fifthsKey(Number(value(key, "fifths")), value(key, "mode"));
          measure.key = state.key;
        }
      } else if (item.localName === "backup" || item.localName === "forward") {
        const duration = Number(value(item, "duration")) / state.divisions || 0;
        cursor += item.localName === "backup" ? -duration : duration;
        end = Math.max(end, cursor);
      } else if (item.localName === "note") {
        const duration = Number(value(item, "duration")) / state.divisions || 0;
        const chord = !!child(item, "chord");
        const onset = chord ? previousOnset : cursor;
        if (!chord) previousOnset = onset;
        const pitch = child(item, "pitch");
        if (pitch) {
          const step = value(pitch, "step");
          const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
          const octave = Number(value(pitch, "octave"));
          const alter = Number(value(pitch, "alter")) || 0;
          const midi = 12 * (octave + 1) + semitones[step] + alter;
          if (Number.isInteger(midi) && midi >= 0 && midi <= 127 && step in semitones) {
            const solfege: Record<string, string> = { C: "Do", D: "Re", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
            const accidental = alter > 0 ? "♯".repeat(Math.min(2, alter)) : "♭".repeat(Math.min(2, -alter));
            measure.notes.push({ midi, name: solfege[step] + accidental + octave, staff: Number(value(item, "staff")) || 1, onset, duration,
              type: value(item, "type"), dots: children(item, "dot").length });
          }
        }
        if (!chord) cursor += duration;
        end = Math.max(end, cursor, onset + duration);
      }
    }
    measure.length = Math.max(measure.length ?? 0, end);
  }
  if (root.localName === "score-partwise") {
    for (const part of children(root, "part")) {
      const state = { divisions: 1, key: "Sin determinar" };
      children(part, "measure").forEach((measure, index) => readPartMeasure(measure, index, state, measure.getAttribute("number") ?? String(index + 1)));
    }
  } else {
    const states = new Map<string, { divisions: number; key: string }>();
    children(root, "measure").forEach((measure, index) => {
      for (const part of children(measure, "part")) {
        const id = part.getAttribute("id") ?? "";
        const state = states.get(id) ?? { divisions: 1, key: "Sin determinar" };
        states.set(id, state);
        readPartMeasure(part, index, state, measure.getAttribute("number") ?? String(index + 1));
      }
    });
  }
  if (!measures.length) throw new Error("La partitura no contiene compases.");
  const soundTempo = Number(doc.querySelector("sound[tempo]")?.getAttribute("tempo"));
  const metronome = doc.querySelector("metronome");
  const perMinute = metronome ? Number(value(metronome, "per-minute")) : 0;
  const beatUnits: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25 };
  const beat = metronome ? beatUnits[value(metronome, "beat-unit")] ?? 1 : 1;
  const tempo = soundTempo > 0 ? soundTempo : perMinute > 0 ? perMinute * beat : 100;
  return { measures, tempo, title: doc.getElementsByTagName("work-title")[0]?.textContent?.trim() || "Partitura" };
}
