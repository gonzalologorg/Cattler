use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    env, fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    process::Command,
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, Manager};

struct Installer {
    name: &'static str,
    sha256: &'static str,
}

fn installer() -> Option<Installer> {
    match (env::consts::OS, env::consts::ARCH) {
        ("windows", "x86_64") => Some(Installer {
            name: "Audiveris-5.11.0-windows-x86_64.msi",
            sha256: "ac221b0d39a90e32b7f43dbf9f5d5a45ff8b5424076af21b65278955688dac71",
        }),
        ("macos", "aarch64") => Some(Installer {
            name: "Audiveris-5.11.0-macosx-arm64.dmg",
            sha256: "17491af8b6d40153b031dd1f0815e37213f0999ef23f10586af46706e59b2eb6",
        }),
        ("macos", "x86_64") => Some(Installer {
            name: "Audiveris-5.11.0-macosx-x86_64.dmg",
            sha256: "11794424c6f1698617836a77d2c5818c46405a3fe7388281c623c4e383fa33cb",
        }),
        _ => None,
    }
}

static DOWNLOADING: AtomicBool = AtomicBool::new(false);
struct DownloadGuard;
impl Drop for DownloadGuard {
    fn drop(&mut self) {
        DOWNLOADING.store(false, Ordering::Release);
    }
}

fn installer_path(app: &AppHandle, spec: &Installer) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("engine-installers")
        .join(spec.name))
}

fn file_hash(path: &Path) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hash = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buffer).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hash.update(&buffer[..n]);
    }
    Ok(hash
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect())
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    received: u64,
    total: Option<u64>,
}

#[tauri::command]
pub async fn installer_ready(app: AppHandle) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(spec) = installer() else {
            return Ok(false);
        };
        let path = installer_path(&app, &spec)?;
        Ok(path.is_file() && file_hash(&path).is_ok_and(|hash| hash == spec.sha256))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn download_engine(app: AppHandle, accepted: bool) -> Result<(), String> {
    if !accepted {
        return Err("Debes aceptar la licencia para continuar.".into());
    }
    if DOWNLOADING.swap(true, Ordering::AcqRel) {
        return Err("Ya hay una descarga en curso.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = DownloadGuard;
        let spec = installer().ok_or("Este sistema requiere instalar Audiveris manualmente.")?;
        let path = installer_path(&app, &spec)?;
        let parent = path.parent().ok_or("Ruta de descarga inválida.")?;
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        let partial = path.with_extension("part");
        let result = (|| -> Result<(), String> {
            let url = format!("https://github.com/Audiveris/audiveris/releases/download/5.11.0/{}", spec.name);
            let client = reqwest::blocking::Client::builder().timeout(Duration::from_secs(900))
                .user_agent("Cattler/0.1").build().map_err(|e| e.to_string())?;
            let mut response = client.get(url).send().and_then(|r| r.error_for_status())
                .map_err(|e| format!("No se pudo descargar Audiveris: {e}"))?;
            let total = response.content_length();
            let mut file = fs::File::create(&partial).map_err(|e| e.to_string())?;
            let mut buffer = [0u8; 64 * 1024];
            let mut received = 0u64;
            let mut last_event = Instant::now();
            loop {
                let n = response.read(&mut buffer).map_err(|e| e.to_string())?;
                if n == 0 { break; }
                file.write_all(&buffer[..n]).map_err(|e| e.to_string())?;
                received += n as u64;
                if last_event.elapsed() >= Duration::from_millis(150) {
                    let _ = app.emit("engine-download-progress", DownloadProgress { received, total });
                    last_event = Instant::now();
                }
            }
            file.flush().map_err(|e| e.to_string())?;
            drop(file);
            if file_hash(&partial)? != spec.sha256 { return Err("La descarga no coincide con la versión oficial. Intenta de nuevo.".into()); }
            if path.exists() { fs::remove_file(&path).map_err(|e| e.to_string())?; }
            fs::rename(&partial, &path).map_err(|e| e.to_string())?;
            let consent = serde_json::json!({ "product": "Audiveris", "version": "5.11.0", "license": "AGPLv3",
                "acceptedAt": SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs() });
            fs::write(parent.join("consent.json"), serde_json::to_vec(&consent).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
            Ok(())
        })();
        if result.is_err() { let _ = fs::remove_file(&partial); }
        result
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn install_engine(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let spec = installer().ok_or("Instalador automático no disponible.")?;
        let path = installer_path(&app, &spec)?;
        if file_hash(&path)? != spec.sha256 {
            return Err("El instalador descargado no coincide con la versión oficial.".into());
        }
        if cfg!(windows) {
            Command::new("msiexec.exe")
                .arg("/i")
                .arg(&path)
                .spawn()
                .map_err(|e| e.to_string())?;
        } else if cfg!(target_os = "macos") {
            Command::new("open")
                .arg(&path)
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            return Err("Instalación automática no disponible.".into());
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}
