import { unzipEntry, zipNames } from "./musicDocument";

export type MeasureRegion = { index: number; x: number; y: number; width: number; height: number };
export type SheetGeometry = { image: Uint8Array; width: number; height: number; regions: MeasureRegion[] };
const direct = (el: Element, tag: string) => Array.from(el.children).filter(c => c.localName === tag);
const number = (el: Element, attr: string) => el.hasAttribute(attr) ? Number(el.getAttribute(attr)) : NaN;

// Geometry and the binary page image come from the same Audiveris sheet.
export async function readGeometry(project: Uint8Array, measureCount: number): Promise<SheetGeometry[]> {
  const names = zipNames(project);
  const sheets = names.filter(n => /^sheet#\d+\/sheet#\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
  const result: SheetGeometry[] = [];
  let index = 0;
  for (const name of sheets) {
    const folder = name.slice(0, name.lastIndexOf("/") + 1);
    const imageName = folder + "BINARY.png";
    if (!names.includes(imageName)) return [];
    const xml = new TextDecoder().decode(await unzipEntry(project, n => n === name));
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) return [];
    const image = await unzipEntry(project, n => n === imageName);
    if (image.length < 24 || image[0] !== 0x89 || image[1] !== 0x50) return [];
    const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    const regions: MeasureRegion[] = [];
    for (const system of Array.from(doc.querySelectorAll("page > system"))) {
      const staffs = direct(system, "part").flatMap(part => direct(part, "staff"));
      const ys = staffs.flatMap(staff => direct(staff, "line").flatMap(line => direct(line, "point").map(p => number(p, "y")))).filter(Number.isFinite);
      if (!ys.length) return [];
      const top = Math.max(0, Math.min(...ys));
      const bottom = Math.min(height, Math.max(...ys));
      const padding = Math.max(4, (bottom - top) * 0.04);
      for (const stack of direct(system, "stack")) {
        const left = number(stack, "left");
        const right = number(stack, "right");
        if (!Number.isFinite(left) || !Number.isFinite(right) || right <= left) return [];
        const x = Math.max(0, left);
        regions.push({ index: index++, x, y: Math.max(0, top - padding),
          width: Math.min(width, right) - x, height: Math.min(height, bottom + padding) - Math.max(0, top - padding) });
      }
    }
    result.push({ image, width, height, regions });
  }
  // Avoid highlighting the wrong bar if MusicXML and OMR have different structures.
  return index === measureCount ? result : [];
}
