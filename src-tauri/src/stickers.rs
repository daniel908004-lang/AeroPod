use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlacedSticker {
    pub id: String,
    pub sticker_id: String,
    pub surface: String,
    pub x: f64,
    pub y: f64,
    pub rotation: f64,
    pub scale: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StickerStore {
    pub stickers: Vec<PlacedSticker>,
    pub locked: bool,
    pub ipod_model: String,
    pub ipod_color: String,
}

impl Default for StickerStore {
    fn default() -> Self {
        Self {
            stickers: Vec::new(),
            locked: false,
            ipod_model: "classic-6g".to_string(),
            ipod_color: "silver".to_string(),
        }
    }
}

fn store_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("No se pudo resolver app_data_dir: {}", e))?;
    fs::create_dir_all(&dir)
        .map_err(|e| format!("No se pudo crear carpeta de datos: {}", e))?;
    Ok(dir.join("stickers.json"))
}

#[tauri::command]
pub fn load_stickers(app: tauri::AppHandle) -> Result<StickerStore, String> {
    let path = store_path(&app)?;
    if !path.exists() {
        return Ok(StickerStore::default());
    }
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Error leyendo stickers.json: {}", e))?;
    let parsed: StickerStore = serde_json::from_str(&raw).unwrap_or_default();
    Ok(parsed)
}

#[tauri::command]
pub fn save_stickers(app: tauri::AppHandle, store: StickerStore) -> Result<(), String> {
    let path = store_path(&app)?;
    let json = serde_json::to_string_pretty(&store)
        .map_err(|e| format!("Error serializando stickers.json: {}", e))?;
    fs::write(&path, json).map_err(|e| format!("Error guardando stickers.json: {}", e))?;
    Ok(())
}
