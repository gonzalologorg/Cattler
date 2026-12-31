import { useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import licenseText from "../licenses/Audiveris-5.11.0-LICENSE.txt?raw";
import { useI18n } from "./i18n";

type Status = { path: string | null; directDownload: boolean };
type Progress = { received: number; total: number | null };
type Resource = "download" | "releases" | "license";
const links: Record<Resource, string> = {
  download: "https://github.com/Audiveris/audiveris/releases",
  releases: "https://github.com/Audiveris/audiveris/releases",
  license: "https://github.com/Audiveris/audiveris/blob/5.11.0/LICENSE"
};

export function EngineSetup({ configured, onSave, onClose }: {
  configured: string; onSave: (path: string) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const [path, setPath] = useState(configured);
  const [status, setStatus] = useState<Status | null>(null);
  const [message, setMessage] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState<Progress>({ received: 0, total: null });
  const busy = useRef(false);
  const pathRef = useRef(path);
  pathRef.current = path;

  async function detect() {
    if (!isTauri()) { setMessage("La detección está disponible en la aplicación de escritorio."); return; }
    try {
      const result = await invoke<Status>("engine_status", { configured: pathRef.current });
      setStatus(result);
      if (result.path) setPath(result.path);
      setMessage(result.path ? "Audiveris está localizado. Guarda la ruta para usarlo." : "Aún no se encontró una instalación.");
    } catch (error) { setMessage(String(error)); }
  }
  useEffect(() => {
    void detect();
    if (isTauri()) void invoke<boolean>("installer_ready").then(setReady).catch(console.error);
    function close(e: KeyboardEvent) { if (e.key === "Escape" && !busy.current) onClose(); }
    function focus() { if (!busy.current) void detect(); }
    window.addEventListener("keydown", close);
    window.addEventListener("focus", focus);
    let disposed = false;
    let stop: (() => void) | undefined;
    if (isTauri()) void listen<Progress>("engine-download-progress", e => setProgress(e.payload))
      .then(unlisten => { if (disposed) unlisten(); else stop = unlisten; }).catch(console.error);
    return () => {
      disposed = true;
      stop?.();
      window.removeEventListener("keydown", close);
      window.removeEventListener("focus", focus);
    };
  }, []);

  async function resource(kind: Resource) {
    try {
      if (isTauri()) await invoke("open_engine_resource", { resource: kind });
      else window.open(links[kind], "_blank", "noopener,noreferrer");
    } catch (error) { setMessage(String(error)); }
  }
  async function choose() {
    if (!isTauri()) return;
    try {
      const selected = await invoke<string | null>("choose_engine");
      if (selected) { setPath(selected); setStatus(null); setMessage("Ruta seleccionada. Guarda para utilizarla."); }
    } catch (error) { setMessage(String(error)); }
  }
  async function download() {
    if (!accepted || busy.current) return;
    busy.current = true;
    setDownloading(true);
    setProgress({ received: 0, total: null });
    setMessage("Descargando desde la publicación oficial…");
    try {
      await invoke("download_engine", { accepted: true });
      setReady(true);
      setMessage("Descarga terminada. Abre el instalador para continuar.");
    } catch (error) { setMessage(String(error)); }
    finally { busy.current = false; setDownloading(false); }
  }
  async function install() {
    try {
      await invoke("install_engine");
      setMessage("Completa el asistente del sistema. Cattler buscará Audiveris al volver a esta ventana.");
    } catch (error) { setMessage(String(error)); }
  }
  const percent = progress.total ? Math.min(100, Math.round(progress.received / progress.total * 100)) : null;
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy.current) onClose(); }}>
    <section className="file-menu engine-dialog" role="dialog" aria-modal="true" aria-labelledby="engine-title">
      <div className="menu-heading">
        <div><h2 id="engine-title">{t("Motor de reconocimiento")}</h2><p className="engine-subtitle">{t("Asistente de Audiveris")}</p></div>
        <button className="icon-button" disabled={downloading} aria-label={t("Cerrar configuración")} onClick={onClose}>×</button>
      </div>
      <div className="engine-state"><span className={status?.path ? "engine-dot ready" : "engine-dot"}/>
        {status?.path ? t("Instalación localizada") : ready ? t("Instalador descargado") : "Audiveris 5.11.0"}
      </div>
      {status?.path ? <p className="engine-description">{t("Audiveris está disponible para reconocer partituras.")}</p> :
        ready ? <div className="engine-download-actions">
          <button className="primary" onClick={() => void install()}>{t("Instalar Audiveris")}</button>
          <button className="secondary" onClick={() => void detect()}>{t("Detectar instalación")}</button>
        </div> : status?.directDownload ? <>
          <p className="engine-description">{t("Cattler descargará el instalador oficial. Después podrás completar la instalación con el asistente del sistema.")}</p>
          <div className="license-note">
            <strong>{t("Licencia GNU AGPLv3")}</strong>
            <p>{t("Audiveris es software libre de sus autores. Puedes usarlo y redistribuirlo bajo las condiciones de su licencia.")}</p>
            <details><summary>{t("Leer la licencia completa")}</summary><pre className="license-text">{licenseText}</pre></details>
            <label className="license-accept"><input type="checkbox" checked={accepted} disabled={downloading} onChange={e => setAccepted(e.target.checked)}/>{t("He leído y acepto la licencia de Audiveris")}</label>
          </div>
          <div className="engine-download-actions">
            <button className="primary" disabled={!accepted || downloading} onClick={() => void download()}>
              {t(downloading ? "Descargando…" : "Aceptar y descargar")}
            </button>
          </div>
          {downloading && <div className="download-progress" role="status">
            <progress max={100} value={percent ?? undefined}/>
            <span>{percent === null ? `${(progress.received / 1048576).toFixed(1)} MB` : `${percent}%`}</span>
          </div>}
        </> : <div className="engine-download-actions">
          <button className="primary" onClick={() => void resource("releases")}>{t("Abrir descargas oficiales")}</button>
          <button className="secondary" onClick={() => void detect()}>{t("Detectar instalación")}</button>
        </div>}
      {message && <p className="engine-message" role="status">{t(message)}</p>}
      <div className="detail-divider"/>
      <details className="advanced-engine">
        <summary>{t("Configuración manual")}</summary>
        <label className="field-label" htmlFor="engine-path">{t("Ruta del ejecutable")}</label>
        <div className="engine-path-row">
          <input id="engine-path" value={path} placeholder={t("Ruta a Audiveris")} onChange={e => { setPath(e.target.value); setStatus(null); }}/>
          <button className="secondary" disabled={downloading} onClick={() => void choose()}>{t("Examinar")}</button>
        </div>
        <button className="secondary" disabled={downloading} onClick={() => void detect()}>{t("Detectar instalación")}</button>
      </details>
      <div className="license-links"><button onClick={() => void resource("license")}>{t("Licencia oficial")}</button><button onClick={() => void resource("releases")}>{t("Publicaciones")}</button></div>
      <div className="engine-footer">
        <button className="primary" disabled={!path.trim() || downloading} onClick={() => onSave(path.trim())}>{t("Usar Audiveris")}</button>
      </div>
    </section>
  </div>;
}
