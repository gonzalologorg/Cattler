use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
    sync::atomic::{AtomicU64, Ordering},
};
mod engine_download;
mod engine_setup;
mod library;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DocumentInfo {
    kind: &'static str,
    byte_length: u64,
}

fn document_kind(header: &[u8]) -> Option<&'static str> {
    if header.starts_with(b"%PDF-") {
        Some("pdf")
    } else if header.starts_with(&[0xff, 0xd8, 0xff]) {
        Some("jpeg")
    } else if header.starts_with(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]) {
        Some("png")
    } else {
        None
    }
}

// Import boundary. Recognition can be added as a separate command later.
#[tauri::command]
fn inspect_document(header: Vec<u8>, byte_length: u64) -> Result<DocumentInfo, String> {
    let kind = document_kind(&header)
        .ok_or_else(|| "El archivo no tiene un formato PDF, JPG o PNG reconocido.".to_string())?;
    Ok(DocumentInfo { kind, byte_length })
}

static JOB_ID: AtomicU64 = AtomicU64::new(0);

struct JobDirectory(PathBuf);
impl Drop for JobDirectory {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn find_exports(
    dir: &Path,
    files: &mut Vec<PathBuf>,
    projects: &mut Vec<PathBuf>,
) -> Result<(), String> {
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let kind = entry.file_type().map_err(|e| e.to_string())?;
        if kind.is_dir() {
            find_exports(&entry.path(), files, projects)?;
        } else if kind.is_file()
            && entry.path().extension().is_some_and(|e| {
                e.eq_ignore_ascii_case("mxl") || e.eq_ignore_ascii_case("musicxml")
            })
        {
            files.push(entry.path());
        } else if kind.is_file()
            && entry
                .path()
                .extension()
                .is_some_and(|e| e.eq_ignore_ascii_case("omr"))
        {
            projects.push(entry.path());
        }
    }
    Ok(())
}

#[derive(Serialize)]
struct Transcription {
    music: Vec<u8>,
    project: Option<Vec<u8>>,
}

fn transcribe_with_audiveris(
    executable: String,
    extension: String,
    bytes: Vec<u8>,
) -> Result<Transcription, String> {
    if !matches!(extension.as_str(), "pdf" | "jpg" | "jpeg" | "png") {
        return Err("Formato de entrada no admitido.".into());
    }
    let executable = PathBuf::from(executable);
    if !executable.is_absolute() || !executable.is_file() {
        return Err("Configura la ruta absoluta al ejecutable de Audiveris.".into());
    }
    let root = std::env::temp_dir().join(format!(
        "cattler-{}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_nanos(),
        JOB_ID.fetch_add(1, Ordering::Relaxed)
    ));
    fs::create_dir(&root).map_err(|e| e.to_string())?;
    let _job = JobDirectory(root.clone());
    let input = root.join(format!("score.{extension}"));
    let output = root.join("output");
    fs::create_dir(&output).map_err(|e| e.to_string())?;
    fs::write(&input, bytes).map_err(|e| e.to_string())?;
    let result = Command::new(executable)
        .args(["-batch", "-transcribe", "-export", "-save", "-output"])
        .arg(&output)
        .arg("--")
        .arg(&input)
        .output()
        .map_err(|e| format!("No se pudo iniciar Audiveris: {e}"))?;
    let mut exports = Vec::new();
    let mut projects = Vec::new();
    find_exports(&output, &mut exports, &mut projects)?;
    if !result.status.success() || exports.is_empty() {
        let message = String::from_utf8_lossy(&result.stderr);
        return Err(format!(
            "Audiveris no produjo una exportación válida. {}",
            message.chars().take(500).collect::<String>()
        ));
    }
    if exports.len() != 1 {
        return Err(
            "Audiveris produjo varios movimientos. Importa cada exportación MXL por separado."
                .into(),
        );
    }
    let music = fs::read(&exports[0]).map_err(|e| e.to_string())?;
    let project = if projects.len() == 1 {
        Some(fs::read(&projects[0]).map_err(|e| e.to_string())?)
    } else {
        None
    };
    Ok(Transcription { music, project })
}

#[tauri::command]
async fn transcribe_document(
    executable: String,
    extension: String,
    bytes: Vec<u8>,
) -> Result<Transcription, String> {
    tauri::async_runtime::spawn_blocking(move || {
        transcribe_with_audiveris(executable, extension, bytes)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::document_kind;

    #[test]
    fn detects_supported_headers() {
        assert_eq!(document_kind(b"%PDF-1.7"), Some("pdf"));
        assert_eq!(document_kind(&[0xff, 0xd8, 0xff]), Some("jpeg"));
        assert_eq!(
            document_kind(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]),
            Some("png")
        );
        assert_eq!(document_kind(b"unknown"), None);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            inspect_document,
            transcribe_document,
            library::choose_document,
            library::list_recent,
            library::open_document,
            engine_setup::engine_status,
            engine_setup::choose_engine,
            engine_setup::open_engine_resource,
            engine_download::installer_ready,
            engine_download::download_engine,
            engine_download::install_engine
        ])
        .run(tauri::generate_context!())
        .expect("error while running Cattler");
}
