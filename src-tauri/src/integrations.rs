use serde::Serialize;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::time::{Duration, Instant};
use tauri_plugin_opener::OpenerExt;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthCallbackResult {
    pub code: Option<String>,
    pub state: Option<String>,
    pub error: Option<String>,
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
        } else if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Ok(hi), Ok(lo)) = (
                u8::from_str_radix(&input[i + 1..i + 2], 16),
                u8::from_str_radix(&input[i + 2..i + 3], 16),
            ) {
                out.push((hi << 4) | lo);
                i += 3;
                continue;
            }
            out.push(bytes[i]);
            i += 1;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8_lossy(&out).to_string()
}

fn parse_query_params(target: &str) -> OAuthCallbackResult {
    let mut code = None;
    let mut state = None;
    let mut error = None;

    if let Some((_, query)) = target.split_once('?') {
        for pair in query.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                let val = percent_decode(v);
                match k {
                    "code" => code = Some(val),
                    "state" => state = Some(val),
                    "error" => error = Some(val),
                    _ => {}
                }
            }
        }
    }

    OAuthCallbackResult { code, state, error }
}

fn write_http_response(stream: &mut TcpStream, body_html: &str) {
    let response = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        body_html.len(),
        body_html
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

/// Abre la URL de autorización en el navegador usando el plugin `opener` y levanta un servidor
/// temporal en `127.0.0.1:1420/callback` para capturar automáticamente el código PKCE.
#[tauri::command]
pub async fn spotify_oauth_login_flow(
    app: tauri::AppHandle,
    auth_url: String,
) -> Result<OAuthCallbackResult, String> {
    let listener = TcpListener::bind("127.0.0.1:1420")
        .map_err(|e| format!("No se pudo abrir el puerto local 1420 para OAuth: {}", e))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Error configurando socket OAuth: {}", e))?;

    app.opener()
        .open_url(&auth_url, None::<&str>)
        .map_err(|e| format!("No se pudo abrir el navegador: {}", e))?;

    tauri::async_runtime::spawn_blocking(move || {
        let deadline = Instant::now() + Duration::from_secs(180);
        let success_html = r#"<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>AeroPod — Spotify conectado</title>
<style>
  body { margin:0; height:100vh; display:grid; place-items:center; font-family:"Segoe UI",sans-serif;
         background:linear-gradient(140deg,#9ee9ff 0%,#36c7f7 55%,#8df986 100%); color:#08385a; }
  .card { padding:28px 34px; border-radius:20px; background:rgba(255,255,255,0.82);
          border:2px solid #fff; box-shadow:0 16px 36px rgba(0,80,140,0.25); text-align:center; }
  h1 { margin:0 0 8px; font-size:22px; }
  p { margin:0; font-size:14px; color:#15537a; }
</style></head>
<body><div class="card">
  <h1>✦ AeroPod conectado con Spotify</h1>
  <p>Ya recibimos tu autorización PKCE. Puedes cerrar esta pestaña y volver a AeroPod.</p>
</div></body></html>"#;

        loop {
            if Instant::now() >= deadline {
                return Err("Tiempo de espera agotado esperando la respuesta de Spotify.".to_string());
            }

            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_nonblocking(false);
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
                    let mut buf = [0u8; 4096];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]);
                    let first_line = req.lines().next().unwrap_or("");
                    let target = first_line.split_whitespace().nth(1).unwrap_or("/");

                    if target.starts_with("/callback") {
                        let parsed = parse_query_params(target);
                        if parsed.error.is_some() {
                            write_http_response(
                                &mut stream,
                                "<html><body><h2>Autorización cancelada en Spotify. Puedes cerrar esta pestaña.</h2></body></html>",
                            );
                        } else {
                            write_http_response(&mut stream, success_html);
                        }
                        return Ok(parsed);
                    } else {
                        // Ignore browser favicon or unrelated requests and keep waiting
                        write_http_response(&mut stream, "");
                    }
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(80));
                }
                Err(e) => {
                    return Err(format!("Error escuchando callback OAuth: {}", e));
                }
            }
        }
    })
    .await
    .map_err(|e| format!("Error interno en tarea OAuth: {}", e))?
}

/// Envía teclas multimedia nativas de Windows (Play/Pause, Next, Previous) para controlar
/// audio externo del sistema (navegador, Spotify desktop, Apple Music web, YouTube, etc.).
#[tauri::command]
pub fn send_media_key(action: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        const VK_MEDIA_NEXT_TRACK: u8 = 0xB0;
        const VK_MEDIA_PREV_TRACK: u8 = 0xB1;
        const VK_MEDIA_PLAY_PAUSE: u8 = 0xB3;
        const KEYEVENTF_EXTENDEDKEY: u32 = 0x0001;
        const KEYEVENTF_KEYUP: u32 = 0x0002;

        extern "system" {
            fn keybd_event(bVk: u8, bScan: u8, dwFlags: u32, dwExtraInfo: usize);
        }

        let vk = match action.as_str() {
            "play_pause" => VK_MEDIA_PLAY_PAUSE,
            "next" => VK_MEDIA_NEXT_TRACK,
            "prev" => VK_MEDIA_PREV_TRACK,
            _ => return Err(format!("Acción multimedia desconocida: {}", action)),
        };

        unsafe {
            keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY, 0);
            keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, 0);
        }
        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = action;
        Ok(())
    }
}
