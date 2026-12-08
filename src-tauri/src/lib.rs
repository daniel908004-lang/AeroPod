mod audio;
mod integrations;
mod library;
mod stickers;

use audio::AudioEngine;
use serde::Serialize;
use std::sync::Mutex;
use tauri::{Emitter, LogicalSize, Manager, PhysicalPosition};
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

struct SavedAeroGeometry {
    width: f64,
    height: f64,
    position: Option<PhysicalPosition<i32>>,
}

struct WindowModeState {
    is_mini: bool,
    saved_aero: Option<SavedAeroGeometry>,
}

impl Default for WindowModeState {
    fn default() -> Self {
        Self {
            is_mini: false,
            saved_aero: None,
        }
    }
}

#[tauri::command]
fn set_window_mode(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, Mutex<WindowModeState>>,
    mini: bool,
    width: f64,
    height: f64,
) -> Result<(), String> {
    let mut guard = state.lock().map_err(|e| e.to_string())?;

    if mini && !guard.is_mini {
        let scale = window.scale_factor().unwrap_or(1.0);
        let cur_size = window
            .inner_size()
            .map(|s| (s.width as f64 / scale, s.height as f64 / scale))
            .unwrap_or((1020.0, 680.0));
        let cur_pos = window.outer_position().ok();
        guard.saved_aero = Some(SavedAeroGeometry {
            width: cur_size.0,
            height: cur_size.1,
            position: cur_pos,
        });
    }

    guard.is_mini = mini;

    window
        .set_always_on_top(mini)
        .map_err(|e| format!("always_on_top error: {}", e))?;
    window
        .set_resizable(!mini)
        .map_err(|e| format!("set_resizable error: {}", e))?;

    if mini {
        let _ = window.unmaximize();
        window
            .set_size(LogicalSize::new(width, height))
            .map_err(|e| format!("set_size error: {}", e))?;
    } else {
        let (restore_w, restore_h, restore_pos) = if let Some(ref saved) = guard.saved_aero {
            (saved.width.max(860.0), saved.height.max(580.0), saved.position)
        } else {
            (1020.0, 680.0, None)
        };
        window
            .set_size(LogicalSize::new(restore_w, restore_h))
            .map_err(|e| format!("set_size error: {}", e))?;
        if let Some(pos) = restore_pos {
            let _ = window.set_position(pos);
        }
    }

    Ok(())
}

#[tauri::command]
fn resize_mini_window(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, Mutex<WindowModeState>>,
    width: f64,
    height: f64,
) -> Result<(), String> {
    let guard = state.lock().map_err(|e| e.to_string())?;
    if guard.is_mini {
        window
            .set_size(LogicalSize::new(width, height))
            .map_err(|e| format!("set_size error: {}", e))?;
    }
    Ok(())
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadDonePayload {
    ok: bool,
    folder: String,
    message: String,
}

#[tauri::command]
async fn download_music(app: tauri::AppHandle, url: String) -> Result<String, String> {
    let trimmed = url.trim().to_string();
    if trimmed.is_empty() {
        return Err("Ingresa una URL válida para descargar.".to_string());
    }

    let target_dir = dirs::audio_dir()
        .or_else(|| app.path().audio_dir().ok())
        .ok_or_else(|| "No se pudo encontrar la carpeta de Música del usuario.".to_string())?;

    std::fs::create_dir_all(&target_dir)
        .map_err(|e| format!("No se pudo crear la carpeta de descargas: {}", e))?;

    let exe_dir = std::env::current_exe()
        .map_err(|e| format!("No se pudo obtener la ruta del ejecutable: {}", e))?
        .parent()
        .ok_or_else(|| "No se pudo obtener el directorio del ejecutable.".to_string())?
        .to_path_buf();

    let ffmpeg_dir_str = exe_dir.to_string_lossy().to_string();
    let target_dir_str = target_dir.to_string_lossy().to_string();

    let sidecar_cmd = app
        .shell()
        .sidecar("yt-dlp")
        .map_err(|e| format!("No se encontró el sidecar yt-dlp: {}", e))?
        .args([
            "--ffmpeg-location",
            &ffmpeg_dir_str,
            "-x",
            "--audio-format",
            "mp3",
            "--embed-thumbnail",
            "--add-metadata",
            "--yes-playlist",
            "--newline",
            "-P",
            &target_dir_str,
            &trimmed,
        ]);

    let (mut rx, child) = sidecar_cmd
        .spawn()
        .map_err(|e| format!("Error iniciando yt-dlp: {}", e))?;

    let app_handle = app.clone();
    let folder_out = target_dir_str.clone();

    tauri::async_runtime::spawn(async move {
        let _child = child;
        let mut last_error: Option<String> = None;

        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(bytes) => {
                    let text = String::from_utf8_lossy(&bytes);
                    for line in text.lines() {
                        let clean = line.trim();
                        if !clean.is_empty() {
                            let _ = app_handle.emit("download-progress", clean.to_string());
                        }
                    }
                }
                CommandEvent::Stderr(bytes) => {
                    let text = String::from_utf8_lossy(&bytes);
                    for line in text.lines() {
                        let clean = line.trim();
                        if !clean.is_empty() {
                            last_error = Some(clean.to_string());
                            let _ = app_handle.emit("download-progress", clean.to_string());
                        }
                    }
                }
                CommandEvent::Error(err) => {
                    last_error = Some(err.clone());
                    let _ = app_handle.emit("download-progress", format!("ERROR: {}", err));
                }
                CommandEvent::Terminated(payload) => {
                    let ok = payload.code == Some(0);
                    let message = if ok {
                        "Descarga completada".to_string()
                    } else {
                        last_error
                            .clone()
                            .unwrap_or_else(|| format!("yt-dlp finalizó con código {:?}", payload.code))
                    };
                    let _ = app_handle.emit(
                        "download-done",
                        DownloadDonePayload {
                            ok,
                            folder: folder_out.clone(),
                            message,
                        },
                    );
                    break;
                }
                _ => {}
            }
        }
    });

    Ok(target_dir_str)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .manage(AudioEngine::new())
        .manage(Mutex::new(WindowModeState::default()))
        .invoke_handler(tauri::generate_handler![
            library::pick_music_folder,
            library::pick_music_files,
            library::scan_folder,
            library::scan_files,
            audio::audio_play_file,
            audio::audio_pause,
            audio::audio_resume,
            audio::audio_toggle_pause,
            audio::audio_stop,
            audio::audio_seek,
            audio::audio_set_volume,
            audio::audio_get_state,
            stickers::load_stickers,
            stickers::save_stickers,
            integrations::spotify_oauth_login_flow,
            integrations::send_media_key,
            download_music,
            set_window_mode,
            resize_mini_window,
        ])
        .run(tauri::generate_context!())
        .expect("error al iniciar AeroPod");
}
