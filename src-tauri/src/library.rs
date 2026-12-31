use crate::{Transcription, document_kind, transcribe_with_audiveris};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentDocument {
    path: String,
    name: String,
    opened_at: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedDocument {
    name: String,
    source: Vec<u8>,
    music: Option<Vec<u8>>,
    project: Option<Vec<u8>>,
    processed: bool,
    cache_hit: bool,
}

#[derive(Serialize, Deserialize)]
struct CacheMetadata {
    source_digest: String,
}

fn digest(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

fn cache_key(name: &str, size: usize) -> String {
    digest(format!("{name}\0{size}").as_bytes())
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

fn read_recents(dir: &Path) -> Vec<RecentDocument> {
    fs::read(dir.join("recent.json"))
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn write_recents(dir: &Path, recents: &[RecentDocument]) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let bytes = serde_json::to_vec_pretty(recents).map_err(|e| e.to_string())?;
    fs::write(dir.join("recent.json"), bytes).map_err(|e| e.to_string())
}

fn add_recent(dir: &Path, path: &Path, name: &str) -> Result<(), String> {
    let path = path.to_string_lossy().into_owned();
    let mut recents = read_recents(dir);
    recents.retain(|entry| entry.path != path && Path::new(&entry.path).is_file());
    let opened_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_millis() as u64;
    recents.insert(
        0,
        RecentDocument {
            path,
            name: name.into(),
            opened_at,
        },
    );
    recents.truncate(20);
    write_recents(dir, &recents)
}

fn read_cache(dir: &Path, source_digest: &str) -> Option<Transcription> {
    let meta: CacheMetadata =
        serde_json::from_slice(&fs::read(dir.join("meta.json")).ok()?).ok()?;
    if meta.source_digest != source_digest {
        return None;
    }
    let music = fs::read(dir.join("music.bin")).ok()?;
    if music.is_empty() {
        return None;
    }
    let project = fs::read(dir.join("project.omr")).ok();
    Some(Transcription { music, project })
}

fn write_cache(dir: &Path, source_digest: &str, result: &Transcription) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let _ = fs::remove_file(dir.join("meta.json"));
    fs::write(dir.join("music.bin"), &result.music).map_err(|e| e.to_string())?;
    if let Some(project) = &result.project {
        fs::write(dir.join("project.omr"), project).map_err(|e| e.to_string())?;
    } else {
        let _ = fs::remove_file(dir.join("project.omr"));
    }
    let meta = serde_json::to_vec(&CacheMetadata {
        source_digest: source_digest.into(),
    })
    .map_err(|e| e.to_string())?;
    fs::write(dir.join("meta.json"), meta).map_err(|e| e.to_string())
}

fn open_from_path(dir: &Path, path: &Path, executable: String) -> Result<OpenedDocument, String> {
    if !path.is_file() {
        let mut recents = read_recents(dir);
        recents.retain(|entry| Path::new(&entry.path).is_file());
        let _ = write_recents(dir, &recents);
        return Err("El archivo original ya no existe. Se eliminó de recientes.".into());
    }
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or("Nombre de archivo inválido.")?
        .to_owned();
    let extension = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if !matches!(
        extension.as_str(),
        "pdf" | "jpg" | "jpeg" | "png" | "mxl" | "musicxml" | "xml"
    ) {
        return Err("Formato de archivo no admitido.".into());
    }
    let source = fs::read(path).map_err(|e| e.to_string())?;
    let mut output = OpenedDocument {
        name: name.clone(),
        source,
        music: None,
        project: None,
        processed: false,
        cache_hit: false,
    };
    if matches!(extension.as_str(), "pdf" | "jpg" | "jpeg" | "png") {
        if document_kind(&output.source).is_none() {
            return Err("El contenido del archivo no es PDF, JPG o PNG.".into());
        }
        let cache = dir
            .join("cache-v1")
            .join(cache_key(&name, output.source.len()));
        let source_digest = digest(&output.source);
        let result = if let Some(cached) = read_cache(&cache, &source_digest) {
            output.cache_hit = true;
            cached
        } else {
            let result = transcribe_with_audiveris(executable, extension, output.source.clone())?;
            // A cache write failure should not discard a successful transcription.
            let _ = write_cache(&cache, &source_digest, &result);
            output.processed = true;
            result
        };
        output.music = Some(result.music);
        output.project = result.project;
    }
    let _ = add_recent(dir, path, &name);
    Ok(output)
}

#[tauri::command]
pub async fn choose_document(app: AppHandle) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter(
                "Partituras",
                &["pdf", "jpg", "jpeg", "png", "mxl", "musicxml", "xml"],
            )
            .blocking_pick_file()
            .map(|file| {
                file.into_path()
                    .map(|path| path.to_string_lossy().into_owned())
                    .map_err(|e| e.to_string())
            })
            .transpose()
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn list_recent(app: AppHandle) -> Result<Vec<RecentDocument>, String> {
    let dir = data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut recents = read_recents(&dir);
        let old_len = recents.len();
        recents.retain(|entry| Path::new(&entry.path).is_file());
        if old_len != recents.len() {
            let _ = write_recents(&dir, &recents);
        }
        recents
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn open_document(
    app: AppHandle,
    path: String,
    executable: String,
) -> Result<OpenedDocument, String> {
    let dir = data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || open_from_path(&dir, Path::new(&path), executable))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cache_key_uses_name_and_size() {
        assert_eq!(cache_key("score.pdf", 123), cache_key("score.pdf", 123));
        assert_ne!(cache_key("score.pdf", 123), cache_key("score.pdf", 124));
        assert_ne!(cache_key("score.pdf", 123), cache_key("other.pdf", 123));
        assert_ne!(digest(b"abc"), digest(b"abd"));
    }

    #[test]
    fn cache_requires_matching_source_and_recents_remove_missing_files() {
        let dir = std::env::temp_dir().join(format!(
            "cattler-library-test-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        let source = dir.join("score.pdf");
        fs::write(&source, b"%PDF-test").unwrap();
        let result = Transcription {
            music: b"music".to_vec(),
            project: Some(b"project".to_vec()),
        };
        let cache = dir.join("cache");
        write_cache(&cache, "original", &result).unwrap();
        assert_eq!(read_cache(&cache, "original").unwrap().music, b"music");
        assert!(read_cache(&cache, "changed").is_none());
        add_recent(&dir, &source, "score.pdf").unwrap();
        assert_eq!(read_recents(&dir).len(), 1);
        fs::remove_file(&source).unwrap();
        assert!(open_from_path(&dir, &source, String::new()).is_err());
        assert!(read_recents(&dir).is_empty());
        fs::remove_dir_all(dir).unwrap();
    }
}
