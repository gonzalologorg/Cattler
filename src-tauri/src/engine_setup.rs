use serde::Serialize;
use std::{
    env,
    path::{Path, PathBuf},
};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

const RELEASES: &str = "https://github.com/Audiveris/audiveris/releases";
const LICENSE: &str = "https://github.com/Audiveris/audiveris/blob/master/LICENSE";
const WINDOWS_DOWNLOAD: &str = "https://github.com/Audiveris/audiveris/releases/download/5.11.0/Audiveris-5.11.0-windows-x86_64.msi";
const MAC_ARM_DOWNLOAD: &str = "https://github.com/Audiveris/audiveris/releases/download/5.11.0/Audiveris-5.11.0-macosx-arm64.dmg";
const MAC_INTEL_DOWNLOAD: &str = "https://github.com/Audiveris/audiveris/releases/download/5.11.0/Audiveris-5.11.0-macosx-x86_64.dmg";

fn download_url() -> &'static str {
    match (env::consts::OS, env::consts::ARCH) {
        ("windows", "x86_64") => WINDOWS_DOWNLOAD,
        ("macos", "aarch64") => MAC_ARM_DOWNLOAD,
        ("macos", "x86_64") => MAC_INTEL_DOWNLOAD,
        _ => RELEASES,
    }
}

fn detect_engine(configured: &str) -> Option<PathBuf> {
    let configured = Path::new(configured.trim());
    if configured.is_absolute() && configured.is_file() {
        return Some(configured.to_path_buf());
    }
    let mut candidates = Vec::new();
    if cfg!(windows) {
        for variable in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
            if let Some(base) = env::var_os(variable) {
                candidates.push(PathBuf::from(base).join("Audiveris").join("Audiveris.exe"));
            }
        }
    } else if cfg!(target_os = "macos") {
        candidates.push(PathBuf::from(
            "/Applications/Audiveris.app/Contents/MacOS/Audiveris",
        ));
        if let Some(home) = env::var_os("HOME") {
            candidates.push(
                PathBuf::from(home).join("Applications/Audiveris.app/Contents/MacOS/Audiveris"),
            );
        }
    }
    if let Ok(exe) = env::current_exe() {
        if let Some(parent) = exe.parent() {
            candidates.push(parent.join("engines/audiveris").join(if cfg!(windows) {
                "Audiveris.exe"
            } else {
                "Audiveris"
            }));
        }
    }
    if let Some(path) = env::var_os("PATH") {
        for dir in env::split_paths(&path) {
            candidates.push(dir.join(if cfg!(windows) {
                "Audiveris.exe"
            } else {
                "audiveris"
            }));
        }
    }
    candidates.into_iter().find(|path| path.is_file())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineStatus {
    path: Option<String>,
    direct_download: bool,
}

#[tauri::command]
pub fn engine_status(configured: String) -> EngineStatus {
    EngineStatus {
        path: detect_engine(&configured).map(|p| p.to_string_lossy().into_owned()),
        direct_download: download_url() != RELEASES,
    }
}

#[tauri::command]
pub async fn choose_engine(app: AppHandle) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dialog = app.dialog().file();
        let dialog = if cfg!(windows) {
            dialog.add_filter("Ejecutable", &["exe"])
        } else {
            dialog
        };
        dialog
            .blocking_pick_file()
            .map(|file| {
                file.into_path()
                    .map(|p| p.to_string_lossy().into_owned())
                    .map_err(|e| e.to_string())
            })
            .transpose()
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn open_engine_resource(app: AppHandle, resource: String) -> Result<(), String> {
    let url = match resource.as_str() {
        "download" => download_url(),
        "releases" => RELEASES,
        "license" => LICENSE,
        _ => return Err("Recurso desconocido.".into()),
    };
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}
