use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use lofty::file::{AudioFile, TaggedFileExt};
use lofty::picture::PictureType;
use lofty::probe::Probe;
use lofty::tag::Accessor;
use serde::Serialize;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

const SUPPORTED_EXTENSIONS: &[&str] = &["mp3", "flac", "wav", "ogg"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackMetadata {
    pub id: String,
    pub path: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_secs: f64,
    pub track_number: Option<u32>,
    pub format: String,
    pub sample_rate: Option<u32>,
    pub cover_data_url: Option<String>,
}

fn is_supported_audio(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| SUPPORTED_EXTENSIONS.contains(&ext.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn stable_track_id(path: &Path) -> String {
    let s = path.to_string_lossy();
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in s.as_bytes() {
        hash ^= *b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{:016x}", hash)
}

pub fn read_track_metadata(path: &Path) -> Option<TrackMetadata> {
    if !path.is_file() || !is_supported_audio(path) {
        return None;
    }

    let fallback_title = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Pista desconocida")
        .to_string();

    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("AUDIO")
        .to_ascii_uppercase();

    let path_str = path.to_string_lossy().to_string();
    let id = stable_track_id(path);

    let Ok(probe) = Probe::open(path) else {
        return Some(TrackMetadata {
            id,
            path: path_str,
            title: fallback_title,
            artist: "Artista desconocido".to_string(),
            album: "Carpeta local".to_string(),
            duration_secs: 0.0,
            track_number: None,
            format: ext,
            sample_rate: None,
            cover_data_url: None,
        });
    };

    let Ok(tagged_file) = probe.read() else {
        return Some(TrackMetadata {
            id,
            path: path_str,
            title: fallback_title,
            artist: "Artista desconocido".to_string(),
            album: "Carpeta local".to_string(),
            duration_secs: 0.0,
            track_number: None,
            format: ext,
            sample_rate: None,
            cover_data_url: None,
        });
    };

    let properties = tagged_file.properties();
    let duration_secs = properties.duration().as_secs_f64();
    let sample_rate = properties.sample_rate();

    let tag = tagged_file
        .primary_tag()
        .or_else(|| tagged_file.first_tag());

    let (title, artist, album, track_number, cover_data_url) = if let Some(tag) = tag {
        let title = tag
            .title()
            .map(|t| t.trim().to_string())
            .filter(|t| !t.is_empty())
            .unwrap_or(fallback_title);
        let artist = tag
            .artist()
            .map(|a| a.trim().to_string())
            .filter(|a| !a.is_empty())
            .unwrap_or_else(|| "Artista desconocido".to_string());
        let album = tag
            .album()
            .map(|a| a.trim().to_string())
            .filter(|a| !a.is_empty())
            .unwrap_or_else(|| "Álbum desconocido".to_string());
        let track_number = tag.track();

        let picture = tag
            .pictures()
            .iter()
            .find(|p| p.pic_type() == PictureType::CoverFront)
            .or_else(|| tag.pictures().first());

        let cover_data_url = picture.map(|pic| {
            let mime = pic
                .mime_type()
                .map(|m| m.as_str())
                .unwrap_or("image/jpeg");
            let encoded = BASE64.encode(pic.data());
            format!("data:{};base64,{}", mime, encoded)
        });

        (title, artist, album, track_number, cover_data_url)
    } else {
        (
            fallback_title,
            "Artista desconocido".to_string(),
            "Álbum desconocido".to_string(),
            None,
            None,
        )
    };

    Some(TrackMetadata {
        id,
        path: path_str,
        title,
        artist,
        album,
        duration_secs,
        track_number,
        format: ext,
        sample_rate,
        cover_data_url,
    })
}

#[tauri::command]
pub async fn pick_music_folder() -> Result<Option<String>, String> {
    let folder = rfd::AsyncFileDialog::new()
        .set_title("Seleccionar carpeta de música para AeroPod")
        .pick_folder()
        .await;

    Ok(folder.map(|handle| handle.path().to_string_lossy().to_string()))
}

#[tauri::command]
pub async fn pick_music_files() -> Result<Vec<String>, String> {
    let files = rfd::AsyncFileDialog::new()
        .set_title("Agregar pistas de audio a AeroPod")
        .add_filter("Audio (MP3, FLAC, WAV, OGG)", SUPPORTED_EXTENSIONS)
        .pick_files()
        .await;

    Ok(files
        .unwrap_or_default()
        .into_iter()
        .map(|f| f.path().to_string_lossy().to_string())
        .collect())
}

#[tauri::command]
pub async fn scan_folder(folder_path: String) -> Result<Vec<TrackMetadata>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = PathBuf::from(&folder_path);
        if !root.exists() {
            return Err(format!("La carpeta no existe: {}", folder_path));
        }

        let mut tracks: Vec<TrackMetadata> = WalkDir::new(&root)
            .follow_links(true)
            .into_iter()
            .filter_map(|entry| entry.ok())
            .filter(|entry| entry.file_type().is_file())
            .filter_map(|entry| read_track_metadata(entry.path()))
            .collect();

        tracks.sort_by(|a, b| {
            a.album
                .to_lowercase()
                .cmp(&b.album.to_lowercase())
                .then_with(|| a.track_number.unwrap_or(9999).cmp(&b.track_number.unwrap_or(9999)))
                .then_with(|| a.title.to_lowercase().cmp(&b.title.to_lowercase()))
        });

        Ok(tracks)
    })
    .await
    .map_err(|e| format!("Error escaneando carpeta: {}", e))?
}

#[tauri::command]
pub async fn scan_files(paths: Vec<String>) -> Result<Vec<TrackMetadata>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let tracks = paths
            .iter()
            .filter_map(|p| read_track_metadata(Path::new(p)))
            .collect();
        Ok(tracks)
    })
    .await
    .map_err(|e| format!("Error leyendo archivos: {}", e))?
}
