import { invoke, isTauri } from "@tauri-apps/api/core";

type DocumentInfo = { kind: "pdf" | "jpeg" | "png"; byteLength: number };

export async function inspectDocument(file: File): Promise<DocumentInfo> {
  const header = Array.from(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (isTauri()) {
    return invoke<DocumentInfo>("inspect_document", { header, byteLength: file.size });
  }
  // Browser development uses the same format checks without the native bridge.
  const starts = (...bytes: number[]) => bytes.every((byte, index) => header[index] === byte);
  const kind = starts(0x25, 0x50, 0x44, 0x46, 0x2d) ? "pdf"
    : starts(0xff, 0xd8, 0xff) ? "jpeg"
    : starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ? "png" : null;
  if (!kind) throw new Error("El archivo no tiene un formato PDF, JPG o PNG reconocido.");
  return { kind, byteLength: file.size };
}
