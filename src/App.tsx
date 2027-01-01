import { useEffect, useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { openUrl } from "@tauri-apps/plugin-opener";
import { EngineSetup } from "./EngineSetup";
import { I18nProvider, languages, localizedKey, localizedNote, useI18n } from "./i18n";
import type { Language } from "./i18n";
import { inspectDocument } from "./documentBridge";
import { readMusicDocument } from "./musicDocument";
import type { Score } from "./musicDocument";
import { SchematicScore } from "./ScorePreview";
import { handColor, measureOnsets, scoreTimeline } from "./scoreTimeline";
import { AnalyzedSheet } from "./AnalyzedSheet";
import { readGeometry } from "./omrGeometry";
import type { SheetGeometry } from "./omrGeometry";
import { pianoPointerHandlers, playCompletionArpeggio, releasePianoGroup, releasePianoVoice, startPianoVoice, tapPiano, unlockPianoAudio } from "./pianoAudio";
import "./App.css";

const repositoryUrl = "https://github.com/gonzalologorg/Cattler";

type IconName = "logo" | "sheet" | "upload" | "folder" | "music" | "right" | "left" | "keyboard" | "info" | "close" | "check";
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    logo: <><path d="M4 17V7m5 13V4m5 13V7m5 13V4"/><path d="M2 12h20"/></>,
    sheet: <><path d="M6 3h8l5 5v13H6z"/><path d="M14 3v6h5M9 13h7m-7 4h5"/></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 15v5h16v-5"/></>,
    folder: <path d="M3 7V5h7l2 3h9v12H3z"/>,
    music: <><path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6.5" cy="18.5" rx="2.5" ry="2"/><ellipse cx="17.5" cy="16.5" rx="2.5" ry="2"/></>,
    right: <path d="M8 20l-3-7c-.7-2 1-3 2-2l2 3V5c0-2 3-2 3 0v6-8c0-2 3-2 3 0v8-6c0-2 3-2 3 0v7-4c0-2 3-2 3 0v7c0 3-2 5-3 7H9z"/>,
    left: <g transform="translate(24 0) scale(-1 1)"><path d="M8 20l-3-7c-.7-2 1-3 2-2l2 3V5c0-2 3-2 3 0v6-8c0-2 3-2 3 0v8-6c0-2 3-2 3 0v7-4c0-2 3-2 3 0v7c0 3-2 5-3 7H9z"/></g>,
    keyboard: <><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M7 5v14m5-14v14m5-14v14M5 5v7m5-7v7m5-7v7m5-7v7"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v1"/></>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    check: <path d="m5 12 4 4 10-10"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const names = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
const black = new Set([1, 3, 6, 8, 10]);
const keys = Array.from({ length: 88 }, (_, i) => i + 21);
const noteName = (midi: number) => names[midi % 12] + (Math.floor(midi / 12) - 1);
const computerKeys: Record<string, number> = {
  KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66,
  KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70, KeyJ: 71, KeyK: 72, KeyO: 73,
  KeyL: 74, KeyP: 75, Semicolon: 76
};
type Recent = { path: string; name: string; openedAt: number };
type NativeDocument = {
  name: string; source: number[]; music: number[] | null; project: number[] | null;
  processed: boolean; cacheHit: boolean;
};

function Piano({ score, selected, hand, onset, held }: { score: Score | null; selected: number; hand: "right" | "left"; onset: number | null; held: Set<number> }) {
  const { t, language } = useI18n();
  const displayNote = (midi: number) => localizedNote(noteName(midi), language);
  const scroller = useRef<HTMLDivElement>(null);
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
  }, []);
  useEffect(() => () => releasePianoGroup("pointer:"), []);
  function mark(midi: number, down: boolean) {
    setPressed(previous => {
      const next = new Set(previous);
      if (down) next.add(midi); else next.delete(midi);
      return next;
    });
  }
  let whiteIndex = 0;
  const measure = score?.measures[selected];
  const times = measure ? measureOnsets(measure) : [];
  const current = onset ?? times[0] ?? null;
  const nextKeys = new Set(measure ? measure.notes.filter(n => n.onset === current).map(n => n.midi) : []);
  useEffect(() => {
    const midi = [...nextKeys][0];
    const container = scroller.current;
    const key = container?.querySelector<HTMLElement>(`[data-midi="${midi}"]`);
    if (container && key) {
      const left = key.offsetLeft;
      if (left < container.scrollLeft || left + key.offsetWidth > container.scrollLeft + container.clientWidth)
        container.scrollTo({ left: Math.max(0, left - container.clientWidth / 2), behavior: "smooth" });
    }
  }, [onset, selected, hand, score]);
  const highlights = new Map<number, { staff: number; order: number; color: string; active: boolean; distance: number }[]>();
  if (measure) {
    for (const note of measure.notes.filter(n => n.staff === 1 || n.staff === 2)) {
      const staffTimes = [...new Set(measure.notes.filter(n => n.staff === note.staff).map(n => n.onset))].sort((a, b) => a - b);
      const order = staffTimes.indexOf(note.onset) + 1;
      const entries = highlights.get(note.midi) ?? [];
      if (!entries.some(entry => entry.staff === note.staff && entry.order === order))
        entries.push({ staff: note.staff, order, color: handColor(note.staff, note.onset, measure, current), active: note.onset === current, distance: Math.abs(note.onset - (current ?? 0)) });
      highlights.set(note.midi, entries);
    }
  }
  return <section className="piano-panel" aria-label={t("Piano interactivo")}>
    <div className="piano-heading">
      <div className="section-title"><span className="small-icon"><Icon name="keyboard" /></span><div><h2>{t("Teclado de piano")}</h2><p>{measure ? `${t("Compás")} ${measure.number} · ${t(hand === "right" ? "Mano derecha" : "Mano izquierda")}` : t("Explora las notas del teclado")}</p></div></div>
      <div className="piano-status"><span className="status-dot"/>{pressed.size || held.size ? [...new Set([...pressed, ...held])].map(displayNote).join(", ") :
        nextKeys.size ? [...nextKeys].map(displayNote).join(", ") : t("Pulsa una tecla para escuchar")}</div>
    </div>
    <div className="shortcut-legend" aria-label={t("Atajos de teclado")}>
      <span><kbd>←</kbd><kbd>→</kbd> {t("Cambiar compás")}</span>
      <span><kbd>↑</kbd> {t("Mano derecha")}</span>
      <span><kbd>↓</kbd> {t("Mano izquierda")}</span>
      <span><kbd>{t("Espacio")}</kbd> {t("Mantener para seguir el ritmo")}</span>
      <span><kbd>A–;</kbd> {t("Tocar piano")}</span>
    </div>
    <div className="piano-scroll" ref={scroller}>
      <div className="keyboard">
        {keys.map(midi => {
          const isBlack = black.has(midi % 12);
          const index = whiteIndex;
          if (!isBlack) whiteIndex++;
          const pointer = pianoPointerHandlers(midi);
          const entries = highlights.get(midi);
          const colors = entries ? [1, 2].map(staff => entries.filter(entry => entry.staff === staff).sort((a, b) => a.distance - b.distance)[0]?.color).filter((color): color is string => !!color) : [];
          const background = colors.length > 1 ? `linear-gradient(90deg, ${colors[0]} 50%, ${colors[1]} 50%)` : colors[0];
          return <button key={midi} type="button" data-midi={midi} aria-label={displayNote(midi)} title={displayNote(midi)}
            className={`key ${isBlack ? "black" : "white"} ${pressed.has(midi) || held.has(midi) ? "pressed" : ""} ${nextKeys.has(midi) ? "next-key" : ""}`}
            style={{ ...(isBlack ? { left: `calc(${index} * var(--white-width) - var(--black-width) / 2)` } : {}), ...(background ? { background, color: "#201b31" } : {}) }}
            onPointerDown={e => { pointer.onPointerDown(e); if (e.button === 0) mark(midi, true); }}
            onPointerUp={e => { pointer.onPointerUp(e); mark(midi, false); }}
            onPointerCancel={e => { pointer.onPointerCancel(e); mark(midi, false); }}
            onLostPointerCapture={e => { pointer.onLostPointerCapture(e); mark(midi, false); }}
            onClick={e => { if (e.detail === 0) tapPiano(midi); }}>
              {entries && <span className="key-order">{entries.sort((a, b) => Number(b.active) - Number(a.active) || a.order - b.order).map(entry =>
                <span key={`${entry.staff}:${entry.order}`} className={entry.active ? "current-order" : ""} style={{ borderColor: entry.color }} title={`${t(entry.staff === 1 ? "Mano derecha" : "Mano izquierda")} · ${entry.order}`}>{entry.order}</span>)}</span>}
              {!isBlack && midi % 12 === 0 ? displayNote(midi) : ""}
            </button>;
        })}
      </div>
    </div>
  </section>;
}

function WorkspaceApp() {
  const { t, language, setLanguage } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [hand, setHand] = useState<"right" | "left">("right");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [score, setScore] = useState<Score | null>(null);
  const [pages, setPages] = useState<SheetGeometry[]>([]);
  const [original, setOriginal] = useState(false);
  const [schematic, setSchematic] = useState(true);
  const [activeOnset, setActiveOnset] = useState<number | null>(null);
  const playbackTimers = useRef(new Set<number>());
  const playing = useRef(false);
  const [held, setHeld] = useState<Set<number>>(new Set());
  const heldCodes = useRef(new Set<string>());
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [enginePath, setEnginePath] = useState(() => localStorage.getItem("cattler-audiveris") ?? "");
  const [settings, setSettings] = useState(false);
  const [pendingDocument, setPendingDocument] = useState<string | null>(null);
  const [fileMenu, setFileMenu] = useState(false);
  const [recents, setRecents] = useState<Recent[]>([]);
  const [fromCache, setFromCache] = useState(false);
  const openNativeRef = useRef<(path: string) => void>(() => {});
  const dragDepth = useRef(0);
  const importVersion = useRef(0);
  const measureButtons = useRef<HTMLDivElement>(null);
  const selection = useRef({ selected, activeOnset });
  selection.current = { selected, activeOnset };
  useEffect(() => {
    const strip = measureButtons.current;
    const button = strip?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!strip || !button) return;
    const left = button.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
    if (left < strip.scrollLeft || left + button.offsetWidth > strip.scrollLeft + strip.clientWidth)
      strip.scrollLeft = left - (strip.clientWidth - button.offsetWidth) / 2;
  }, [selected, score]);
  function stopPlayback() {
    playing.current = false;
    for (const timer of playbackTimers.current) window.clearTimeout(timer);
    playbackTimers.current.clear();
    releasePianoGroup("space:");
  }
  function selectMeasure(index: number) {
    stopPlayback();
    setSelected(index);
    setActiveOnset(null);
  }
  function selectNote(index: number, onset: number, staff: number) {
    stopPlayback();
    setSelected(index);
    setActiveOnset(onset);
    setHand(staff === 2 ? "left" : "right");
  }
  function selectHand(side: "right" | "left") {
    stopPlayback();
    setHand(side);
    const notes = score?.measures[selected]?.notes.filter(n => n.staff === (side === "right" ? 1 : 2));
    const times = [...new Set(notes?.map(n => n.onset) ?? [])].sort((a, b) => a - b);
    if (times.length) setActiveOnset(times.find(time => time >= (activeOnset ?? 0)) ?? times[0]);
  }
  useEffect(() => {
    if (!isTauri()) return;
    const configured = localStorage.getItem("cattler-audiveris") ?? "";
    void invoke<{ path: string | null }>("engine_status", { configured }).then(result => {
      if (result.path) {
        setEnginePath(result.path);
        localStorage.setItem("cattler-audiveris", result.path);
      }
    }).catch(console.error);
  }, []);
  function refreshRecents() {
    if (isTauri()) void invoke<Recent[]>("list_recent").then(setRecents).catch(console.error);
  }
  useEffect(() => {
    if (!isTauri()) return;
    void invoke<Recent[]>("list_recent").then(setRecents).catch(console.error);
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void getCurrentWebview().onDragDropEvent(event => {
      if (event.payload.type === "enter" || event.payload.type === "over") setDragging(true);
      if (event.payload.type === "leave") setDragging(false);
      if (event.payload.type === "drop") {
        setDragging(false);
        if (event.payload.paths[0]) {
          unlockPianoAudio();
          openNativeRef.current(event.payload.paths[0]);
        }
      }
    }).then(stop => { if (disposed) stop(); else unlisten = stop; }).catch(console.error);
    return () => { disposed = true; unlisten?.(); };
  }, []);
  useEffect(() => {
    if (!fileMenu) return;
    function close(e: KeyboardEvent) { if (e.key === "Escape") setFileMenu(false); }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [fileMenu]);
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (fileMenu || settings || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=true]")) return;
      const midi = computerKeys[e.code];
      if (midi === undefined) return;
      e.preventDefault();
      if (heldCodes.current.has(e.code)) return;
      heldCodes.current.add(e.code);
      startPianoVoice(`computer:${e.code}`, midi);
      setHeld(new Set([...heldCodes.current].map(code => computerKeys[code])));
    }
    function up(e: KeyboardEvent) {
      if (!heldCodes.current.delete(e.code)) return;
      releasePianoVoice(`computer:${e.code}`);
      setHeld(new Set([...heldCodes.current].map(code => computerKeys[code])));
    }
    function blur() { heldCodes.current.clear(); releasePianoGroup("computer:"); setHeld(new Set()); }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); releasePianoGroup("computer:"); };
  }, [fileMenu, settings]);
  useEffect(() => {
    function later(callback: () => void, delay: number) {
      const timer = window.setTimeout(() => { playbackTimers.current.delete(timer); callback(); }, delay);
      playbackTimers.current.add(timer);
    }
    function playFromSelection() {
      if (!score || playing.current) return;
      const events = scoreTimeline(score);
      const position = selection.current;
      const first = events.findIndex(event => event.measure > position.selected ||
        (event.measure === position.selected && event.onset >= (position.activeOnset ?? 0)));
      if (first < 0) return;
      playing.current = true;
      const beatMs = 60000 / Math.min(400, Math.max(20, score.tempo ?? 100));
      function playEvent(index: number) {
        if (!playing.current) return;
        const event = events[index];
        setSelected(event.measure);
        setActiveOnset(event.onset);
        event.notes.forEach((note, voice) => {
          const id = `space:${index}:${voice}`;
          startPianoVoice(id, note.midi);
          later(() => releasePianoVoice(id), Math.max(40, note.duration * beatMs));
        });
        if (index + 1 < events.length) {
          later(() => playEvent(index + 1), Math.max(1, (events[index + 1].beat - event.beat) * beatMs));
        } else {
          const end = Math.max(...events.slice(first).flatMap(e => e.notes.map(n => e.beat + n.duration)));
          later(() => { playing.current = false; }, Math.max(40, (end - event.beat) * beatMs));
        }
      }
      playEvent(first);
    }
    function shortcut(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (fileMenu || settings || e.altKey || e.ctrlKey || e.metaKey || target?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key) || !score) return;
      e.preventDefault();
      if (e.key === "ArrowLeft") selectMeasure(Math.max(0, selection.current.selected - 1));
      if (e.key === "ArrowRight") selectMeasure(Math.min(score.measures.length - 1, selection.current.selected + 1));
      if (e.key === "ArrowUp") selectHand("right");
      if (e.key === "ArrowDown") selectHand("left");
      if (e.key === " " && !e.repeat) playFromSelection();
    }
    function release(e: KeyboardEvent) { if (e.code === "Space" || e.key === " ") stopPlayback(); }
    function blur() { stopPlayback(); releasePianoGroup("pointer:"); }
    window.addEventListener("keydown", shortcut);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", blur);
      blur();
    };
  }, [score, fileMenu, settings]);
  useEffect(() => {
    if (!file) { setUrl(""); return; }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  async function openFile(next?: File) {
    if (!next) return;
    setFileMenu(false);
    const version = ++importVersion.current;
    if (!/\.(pdf|jpe?g|png|mxl|musicxml|xml)$/i.test(next.name)) {
      setError("Selecciona PDF, JPG, PNG, MXL o MusicXML.");
      return;
    }
    const extension = next.name.split(".").pop()!.toLowerCase();
    setError("");
    setBusy(true);
    try {
      let result: Score;
      let geometry: SheetGeometry[] = [];
      if (["mxl", "musicxml", "xml"].includes(extension)) {
        result = await readMusicDocument(new Uint8Array(await next.arrayBuffer()), extension === "mxl");
      } else {
        await inspectDocument(next);
        if (!isTauri() || !enginePath.trim()) {
          throw new Error("Configura la ruta del ejecutable de Audiveris en Motor OMR para procesar imágenes o PDF.");
        }
        const output = await invoke<{ music: number[]; project: number[] | null }>("transcribe_document", {
          executable: enginePath.trim(), extension, bytes: Array.from(new Uint8Array(await next.arrayBuffer()))
        });
        const exported = new Uint8Array(output.music);
        result = await readMusicDocument(exported, exported[0] === 0x50 && exported[1] === 0x4b);
        if (output.project) {
          try { geometry = await readGeometry(new Uint8Array(output.project), result.measures.length); }
          catch { geometry = []; }
        }
      }
      if (version !== importVersion.current) return;
      setError("");
      setFile(next);
      setScore(result);
      setFromCache(false);
      setPages(geometry);
      setOriginal(false);
      setSchematic(true);
      setSelected(0);
      setActiveOnset(null);
    } catch (cause) {
      if (version === importVersion.current) {
        setError(typeof cause === "string" ? cause : cause instanceof Error ? cause.message : "No se pudo abrir el archivo.");
      }
    } finally {
      if (version === importVersion.current) setBusy(false);
    }
  }
  async function openNative(path: string, configuredEngine?: string) {
    const version = ++importVersion.current;
    setFileMenu(false);
    setError("");
    setBusy(true);
    try {
      const opened = await invoke<NativeDocument>("open_document", { path, executable: (configuredEngine ?? enginePath).trim() });
      const source = new Uint8Array(opened.source);
      const extension = opened.name.split(".").pop()?.toLowerCase() ?? "";
      const mime = extension === "pdf" ? "application/pdf" : extension === "png" ? "image/png" :
        ["jpg", "jpeg"].includes(extension) ? "image/jpeg" : "application/xml";
      const next = new File([source], opened.name, { type: mime });
      const music = opened.music ? new Uint8Array(opened.music) : source;
      const result = await readMusicDocument(music, music[0] === 0x50 && music[1] === 0x4b);
      let geometry: SheetGeometry[] = [];
      if (opened.project) {
        try { geometry = await readGeometry(new Uint8Array(opened.project), result.measures.length); }
        catch { geometry = []; }
      }
      if (version !== importVersion.current) return;
      setFile(next);
      setScore(result);
      setPages(geometry);
      setOriginal(false);
      setSchematic(true);
      setSelected(0);
      setActiveOnset(null);
      setFromCache(opened.cacheHit);
      if (opened.processed) playCompletionArpeggio();
    } catch (cause) {
      if (version === importVersion.current) {
        const message = typeof cause === "string" ? cause : cause instanceof Error ? cause.message : "No se pudo abrir el archivo.";
        if (message.includes("Configura la ruta absoluta al ejecutable de Audiveris")) {
          setPendingDocument(path);
          setSettings(true);
          setError("");
        } else setError(message);
      }
    } finally {
      if (version === importVersion.current) setBusy(false);
      refreshRecents();
    }
  }
  openNativeRef.current = path => { void openNative(path); };
  async function browse() {
    unlockPianoAudio();
    if (!isTauri()) { input.current?.click(); return; }
    try {
      const path = await invoke<string | null>("choose_document");
      if (path) await openNative(path);
    } catch (cause) { setError(String(cause)); setFileMenu(false); }
  }
  function showFileMenu() {
    unlockPianoAudio();
    refreshRecents();
    setFileMenu(true);
  }
  const activeMeasure = score?.measures[selected];
  const currentOnset = activeOnset ?? (activeMeasure ? measureOnsets(activeMeasure)[0] ?? null : null);
  const selectedKeys = activeMeasure && currentOnset !== null
    ? [...new Set(activeMeasure.notes.filter(note => (note.staff === 1 || note.staff === 2) && note.onset === currentOnset).map(note => note.midi))].sort((a, b) => a - b)
    : [];
  const upcoming = currentOnset !== null ? { staff: hand === "right" ? 1 : 2, onset: currentOnset } : null;
  function drop(e: DragEvent) {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (!isTauri()) { unlockPianoAudio(); void openFile(e.dataTransfer.files[0]); }
  }
  return <main className="app" onDragEnter={e => { e.preventDefault(); dragDepth.current++; setDragging(true); }}
    onDragOver={e => e.preventDefault()} onDragLeave={e => { e.preventDefault(); dragDepth.current--; if (dragDepth.current <= 0) setDragging(false); }} onDrop={drop}>
    <header className="topbar">
      <div className="brand"><img className="brand-mark" src="/brand/kaivo-mark.svg" alt=""/><span>kaivo</span></div>
      <span className="top-divider"/><span className="top-label">{t("Music Learning Companion")}</span>
      <div className="top-actions">
        <a className="secondary about-link" href={repositoryUrl} target="_blank" rel="noreferrer" onClick={event => {
          if (isTauri()) {
            event.preventDefault();
            void openUrl(repositoryUrl).catch(console.error);
          }
        }}>{t("Acerca de")}</a>
        <label className="language-picker"><span aria-hidden="true">◎</span><select aria-label={t("Idioma")} value={language} onChange={e => setLanguage(e.target.value as Language)}>
          {languages.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
        </select></label>
        <button className="secondary" onClick={() => setSettings(!settings)} aria-expanded={settings}>{t("Motor OMR")}</button><button className="primary" disabled={busy} onClick={showFileMenu}><Icon name="folder" size={18}/>{t("Abrir archivo")}</button>
      </div>
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,.mxl,.musicxml,.xml" hidden onChange={e => { openFile(e.target.files?.[0]); e.target.value = ""; }}/>
    </header>
    {fileMenu && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setFileMenu(false); }}>
      <section className="file-menu" role="dialog" aria-modal="true" aria-labelledby="file-menu-title">
        <div className="menu-heading">
          <div className="section-title"><span className="small-icon"><Icon name="folder"/></span><div><h2 id="file-menu-title">{t("Abrir partitura")}</h2><p>{t("Selecciona un documento para continuar")}</p></div></div>
          <button className="icon-button" aria-label={t("Cerrar menú")} onClick={() => setFileMenu(false)}><Icon name="close" size={18}/></button>
        </div>
        <button className="browse-area" onClick={() => void browse()}>
          <span className="browse-icon"><Icon name="upload" size={22}/></span>
          <span><strong>{t("Examinar archivos")}</strong><small>{t("PDF, JPG, PNG, MXL o MusicXML")}</small></span>
          <span className="browse-arrow">→</span>
        </button>
        <div className="recent-heading"><h3>{t("Recientes")}</h3><span>{recents.length}</span></div>
        <div className="recent-list">
          {recents.length ? recents.map(item => <button className="recent-item" key={item.path}
            onClick={() => { unlockPianoAudio(); void openNative(item.path); }}>
            <span className="recent-icon"><Icon name="sheet" size={19}/></span>
            <span className="recent-text"><strong>{item.name}</strong><small title={item.path}>{item.path}</small></span>
            <time>{new Date(item.openedAt).toLocaleDateString(language)}</time>
          </button>) : <p className="recent-empty">{t("Todavía no hay partituras recientes.")}</p>}
        </div>
      </section>
    </div>}
    {settings && <EngineSetup configured={enginePath} onClose={() => { setSettings(false); setPendingDocument(null); }} onSave={path => {
      setEnginePath(path);
      localStorage.setItem("cattler-audiveris", path);
      setSettings(false);
      if (pendingDocument) {
        const document = pendingDocument;
        setPendingDocument(null);
        void openNative(document, path);
      }
    }}/>}
    <div className="workspace">
      <div className="main-column">
        <section className="sheet-panel">
          <div className="panel-heading"><div className="section-title"><span className="small-icon"><Icon name="sheet"/></span><div><h1>{t("Partitura")}</h1><p>{file ? file.name : t("Área de visualización")}</p></div></div>
            {file && <div className="sheet-actions">
              {fromCache && <span className="badge">{t("Desde caché")}</span>}
              {!/\.(mxl|musicxml|xml)$/i.test(file.name) && <button className="secondary" onClick={() => setSchematic(!schematic)} aria-pressed={schematic}>{t(schematic ? "Ver documento" : "Vista esquemática")}</button>}
              {!!pages.length && !schematic && <button className="secondary" onClick={() => setOriginal(!original)}>{t(original ? "Vista analizada" : "Ver original")}</button>}
              <button className="icon-button" aria-label={t("Cerrar partitura")} onClick={() => { stopPlayback(); setFile(null); setScore(null); setPages([]); setError(""); }}><Icon name="close" size={18}/></button>
            </div>}
            {!file && <span className="badge"><span className="status-dot"/>{t("Sin archivo")}</span>}
          </div>
          {score && !busy && <div className="measure-nav" aria-label={t("Seleccionar compás")}>
            <span>{t("Compases")}</span>
            <div className="measure-buttons" ref={measureButtons}>{score.measures.map((m, i) => <button key={i} className={selected === i ? "active" : ""} aria-pressed={selected === i} onClick={() => selectMeasure(i)}>{m.number}</button>)}</div>
          </div>}
          <div className={`canvas ${dragging ? "dragging" : ""} ${file && !busy ? "has-file" : ""}`}>
            {busy ? <div className="loading" role="status"><span className="spinner"/><h3>{t("Procesando partitura")}</h3><p>{t("Interpretando el documento…")}</p></div> :
             score && schematic ? <SchematicScore score={score} selected={selected} onSelect={selectMeasure} onSelectNote={selectNote} upcoming={upcoming}/> :
             !!pages.length && !original ? <AnalyzedSheet pages={pages} selected={selected} onSelect={selectMeasure}/> :
             file && score && /\.(mxl|musicxml|xml)$/i.test(file.name) ? <SchematicScore score={score} selected={selected} onSelect={selectMeasure} onSelectNote={selectNote} upcoming={upcoming}/> :
             file && url ? (/\.pdf$/i.test(file.name)
              ? <object className="pdf-view" data={url} type="application/pdf"><p>{t("La vista previa PDF no está disponible en este entorno.")}</p></object>
              : <img className="sheet-image" src={url} alt={t("Partitura importada")}/>) :
              <div className="empty-paper">
                <div className="paper-art" aria-hidden="true"><div className="art-lines"><i/><i/><i/><i/><i/></div><span>♪</span></div>
                <h3>{t("Tu partitura comienza aquí")}</h3>
                <p>{t("Arrastra una partitura a esta área")}<br/>{t("o selecciona un archivo de tu equipo.")}</p>
                <button className="secondary" onClick={showFileMenu}><Icon name="upload" size={17}/>{t("Seleccionar archivo")}</button>
                <small>PDF, JPG, PNG, MXL o MusicXML</small>
              </div>}
          </div>
          {error && <p className="error" role="alert">{t(error)}</p>}
        </section>
      </div>
      <aside className="details">
        <div className="section-title"><span className="small-icon"><Icon name="info"/></span><div><h2>{t("Información")}</h2><p>{t("Datos de la partitura")}</p></div></div>
        <div className="detail-divider"/>
        <div className="lcd-card">
        <div className="lcd-heading">{t("Lectura musical")}</div>
        <div className="pressed-note-display" aria-live="off">
          <span className="field-label">{t("Teclas pulsadas")}</span>
          <div className="pressed-note-value">{selectedKeys.length
            ? selectedKeys.map(midi => localizedNote(noteName(midi), language)).join(" · ") : "—"}</div>
        </div>
        <div className="field"><span className="field-label">{t("Tonalidad")}</span><div className="value-box"><Icon name="music" size={17}/><span>{score ? localizedKey(score.measures[selected].key, language, t) : t("Sin detectar")}</span></div></div>
        <div className="field"><span className="field-label">{t("Compás seleccionado")}</span><div className="value-box"><Icon name="sheet" size={17}/><span>{activeMeasure ? `${activeMeasure.number} / ${score?.measures.length}` : t("Sin seleccionar")}</span></div></div>
        <div className="field"><span className="field-label">{t("Notas en el compás")}</span><div className="value-box"><span className="number-icon">#</span><span>{activeMeasure ? activeMeasure.notes.length : "—"}</span></div></div>
        </div>
        <div className="detail-divider"/>
        <div className="field hands"><span className="field-label">{t("Seleccionar mano")}</span>
          {(["right", "left"] as const).map(side => <button key={side} className={`hand-option ${hand === side ? "selected" : ""}`} aria-pressed={hand === side} onClick={() => selectHand(side)}>
            <Icon name={side} size={22}/><span>{t(side === "right" ? "Mano derecha" : "Mano izquierda")}</span><span className="radio">{hand === side && <Icon name="check" size={12}/>}</span>
          </button>)}
        </div>
        <div className="hint"><Icon name="info" size={17}/><span>{t(score ? "Azul para la mano derecha y rojo para la izquierda." : "Importa una partitura para consultar sus compases.")}</span></div>
      </aside>
    </div>
    <Piano score={score} selected={selected} hand={hand} onset={currentOnset} held={held}/>
  </main>;
}
export default function App() {
  return <I18nProvider><WorkspaceApp/></I18nProvider>;
}
