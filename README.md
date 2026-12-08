# AeroPod — Para Pastelito ✦

Reproductor de música de escritorio ultraligero construido con **Rust + Tauri v2** y frontend puro en **HTML, CSS y Vanilla JS** con estética **Frutiger Aero (2010–2012)** y modo **Mini-iPod flotante** (`always-on-top`).

## Características implementadas

- **Estética Frutiger Aero**: Ventana sin bordes con transparencias glossy, degradados aqua/azul cielo/verde lima, barra de título personalizada y visualizador de audio clásico de 24 bandas en tiempo real (`Barras Cristal`, `Onda Aurora`, `Burbujas Aero`).
- **Modo Mini-iPod flotante**: Botón `📱 Mini-iPod` que minimiza la ventana principal a un widget transparente `always-on-top` con **Click Wheel** funcional (clic por sectores, scroll del mouse y arrastre circular) y **4 modelos**:
  - `iPod Classic (6ta Gen)` — Plateado / Negro
  - `iPod Nano 3ra Gen ("Gordito")` — Azul Aqua / Rosa
  - `iPod Nano 5ta Gen (Alargado)` — Verde Lima / Morado
  - `iPod Touch 4ta Gen` — Pantalla táctil con botón Home físico
- **Estampitas de My Little Pony (MLP)**: Bandeja lateral arrastrable para pegar, rotar y escalar stickers sobre el marco Aero o la carcasa del iPod, con `pointer-events` inteligentes para no bloquear la rueda y persistencia local en `stickers.json` (`app_data_dir`).
- **Motor de audio local en Rust**: `rodio` + `lofty` + `rfd` para seleccionar carpetas/archivos locales, leer metadatos y carátulas incrustadas, y reproducir `MP3`, `FLAC`, `WAV` y `OGG` con mínimo consumo de RAM/CPU.
- **Arquitectura modular para streaming**: Módulos en `src/js/streaming/` listos para conectar **Spotify (Web Playback SDK)** y **Apple Music (MusicKit JS)**.

## Requisitos previos para compilar y ejecutar

En Windows necesitas tener instalados:
1. **Rust** (`rustup` / `cargo`): https://rustup.rs/
2. **Node.js LTS** (`npm`): https://nodejs.org/
3. **Microsoft C++ Build Tools** (Visual Studio 2022 Build Tools con la carga de trabajo *Desktop development with C++*).
4. **WebView2 Runtime** (incluido en Windows 10/11).

## Ejecución

```powershell
npm install
npm run dev
```

Para generar el ejecutable/instalador ultraligero de producción:

```powershell
npm run build
```
