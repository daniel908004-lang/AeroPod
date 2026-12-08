// Ultralight Tauri v2 bridge using global __TAURI__ API with safe browser fallback

function getCore() {
  return window.__TAURI__?.core ?? null;
}

function getCurrentWin() {
  return window.__TAURI__?.window?.getCurrentWindow?.() ?? null;
}

export async function invoke(cmd, args = {}) {
  const core = getCore();
  if (!core?.invoke) {
    throw new Error(`Tauri runtime no disponible para comando: ${cmd}`);
  }
  return core.invoke(cmd, args);
}

export const isTauriAvailable = () => Boolean(getCore()?.invoke);

export const appWindow = {
  async minimize() {
    const win = getCurrentWin();
    if (win) await win.minimize();
  },
  async toggleMaximize() {
    const win = getCurrentWin();
    if (win) await win.toggleMaximize();
  },
  async close() {
    const win = getCurrentWin();
    if (win) await win.close();
  },
  async setWindowMode(mini, width, height) {
    if (isTauriAvailable()) {
      await invoke("set_window_mode", { mini, width, height });
    }
  },
  async resizeMiniWindow(width, height) {
    if (isTauriAvailable()) {
      await invoke("resize_mini_window", { width, height });
    }
  },
};

export const audioApi = {
  pickMusicFolder: () => invoke("pick_music_folder"),
  pickMusicFiles: () => invoke("pick_music_files"),
  scanFolder: (folderPath) => invoke("scan_folder", { folderPath }),
  scanFiles: (paths) => invoke("scan_files", { paths }),
  playFile: (path, durationSecs = 0) => invoke("audio_play_file", { path, durationSecs }),
  pause: () => invoke("audio_pause"),
  resume: () => invoke("audio_resume"),
  togglePause: () => invoke("audio_toggle_pause"),
  stop: () => invoke("audio_stop"),
  seek: (positionSecs) => invoke("audio_seek", { positionSecs }),
  setVolume: (volume) => invoke("audio_set_volume", { volume }),
  getState: () => invoke("audio_get_state"),
};

export const stickerApi = {
  load: () => invoke("load_stickers"),
  save: (store) => invoke("save_stickers", { store }),
};

export const integrationsApi = {
  spotifyOAuthLoginFlow: (authUrl) => invoke("spotify_oauth_login_flow", { authUrl }),
  sendMediaKey: (action) => invoke("send_media_key", { action }),
  openExternalUrl: async (url) => {
    if (window.__TAURI__?.opener?.openUrl) {
      return window.__TAURI__.opener.openUrl(url);
    }
    return invoke("plugin:opener|open_url", { url });
  },
};

export const downloadApi = {
  downloadMusic: (url) => invoke("download_music", { url }),
  async listen(eventName, handler) {
    const ev = window.__TAURI__?.event;
    if (!ev?.listen) return () => {};
    return ev.listen(eventName, handler);
  },
};
