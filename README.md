# 🎧 AeroPod

Un reproductor de música de escritorio ligero y nostálgico inspirado en la estética **Frutiger Aero (2010–2012)** y los reproductores portátiles clásicos, construido con **Rust** y **Tauri v2**.

Diseñado especialmente para **Pastelito** ✨

---

## ✨ Características principales

* **Estética Frutiger Aero:** Interfaz cristalina con brillos, transparencias y controles clásicos de la era Windows 7 / iOS 4.
* **Modo Mini-iPod flotante:** Cambia entre distintas generaciones de carcasas clásicas (**iPod Classic**, **iPod Nano 3G/5G** y **iPod Touch 4G**) con rueda táctil funcional y barra superior auto-ocultable.
* **Calcomanías personalizables:** Decora tu reproductor arrastrando stickers de *My Little Pony* directamente sobre la carcasa.
* **Descargador integrado (Todo en uno):** Descarga canciones individuales o playlists completas desde YouTube / YouTube Music directamente a tu carpeta `Música` en formato `.mp3` con carátulas y metadatos incrustados automáticamente (sin necesidad de instalar programas externos).
* **Biblioteca local automática:** Lee tu carpeta `Música` al instante, mostrando portadas de álbumes, artistas y duración.

---

## 📥 Instalación (Para Windows)

1. Ve a la sección **[Releases](https://github.com/daniel908004-lang/AeroPod/releases)** en la columna derecha de este repositorio.
2. Descarga el archivo instalador **`AeroPod_0.1.0_x64-setup.exe`**.
3. Ejecuta el instalador y sigue los pasos en pantalla *(si Windows SmartScreen muestra un aviso por ser una app independiente, haz clic en **"Más información"** -> **"Ejecutar de todas formas"**)*.
4. ¡Listo! Abre **AeroPod** desde tu menú Inicio o escritorio.

---

## 🎵 Cómo descargar música con carátulas

1. Abre **AeroPod** y haz clic en el botón de **Descargar** en la vista principal.
2. Pega el enlace de una canción o playlist de **YouTube** o **YouTube Music** *(tip: los enlaces de YouTube Music descargan las portadas cuadradas oficiales del álbum)*.
3. Presiona **Descargar** y espera a que la barra de progreso termine.
4. Las canciones se guardarán automáticamente en tu carpeta `Música` y aparecerán listas en tu biblioteca con su portada y artista.

---

## 🛠️ Stack Tecnológico & Desarrollo Local

* **Core / Backend:** Rust + Tauri v2
* **Frontend:** HTML / CSS / JavaScript (Vite)
* **Procesamiento de audio y metadatos:** `yt-dlp` y `ffmpeg` empaquetados como *sidecars* nativos.

### Compilar desde el código fuente

Si deseas modificar o compilar el proyecto manualmente:

```bash
# 1. Clonar el repositorio
git clone [https://github.com/daniel908004-lang/AeroPod.git](https://github.com/daniel908004-lang/AeroPod.git)
cd AeroPod

# 2. Instalar dependencias del frontend
npm install

# 3. Colocar los binarios sidecar en src-tauri/binaries/
# - yt-dlp-x86_64-pc-windows-msvc.exe
# - ffmpeg-x86_64-pc-windows-msvc.exe

# 4. Ejecutar en modo desarrollo o compilar instalador
npm run tauri dev
npm run tauri build
