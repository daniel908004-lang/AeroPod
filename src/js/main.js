import { appWindow, audioApi, downloadApi, integrationsApi, isTauriAvailable } from "./tauriBridge.js";
import { AeroVisualizer } from "./visualizer.js";
import { IPodController } from "./ipodController.js";
import { StickerManager } from "./stickers.js";
import { StreamingManager } from "./streaming/manager.js";

const PANELS_STATE_KEY = "aeropod_panels_v1";

const state = {
  tracks: [],
  filteredTracks: [],
  currentFolder: null,
  currentTrackIndex: -1,
  shuffle: false,
  repeat: false,
  isMiniMode: false,
  activeTab: "library",
  universalMediaEnabled: true,
  playback: {
    status: "stopped",
    positionSecs: 0,
    durationSecs: 0,
    volume: 0.85,
    currentPath: null,
    spectrum: [],
  },
  seeking: false,
};

function formatTime(secs) {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const total = Math.floor(secs);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

// DOM Elements
const aeroIpodMount = document.getElementById("aero-ipod-mount");
const miniIpodMount = document.getElementById("mini-ipod-mount");
const miniFloatingHost = document.getElementById("mini-floating-host");
const miniFloatingBar = document.getElementById("mini-floating-bar");
const ipodStage = document.getElementById("ipod-stage");
const ipodChassis = document.getElementById("ipod-chassis");
const ipodDockPanel = document.getElementById("ipod-dock-panel");
const stickerTrayPanel = document.getElementById("sticker-tray-panel");
const btnToggleIpod = document.getElementById("btn-toggle-ipod");
const btnToggleTray = document.getElementById("btn-toggle-tray");
const edgeToggleIpod = document.getElementById("edge-toggle-ipod");
const edgeToggleTray = document.getElementById("edge-toggle-tray");

const trackTable = document.getElementById("track-table");
const trackTbody = document.getElementById("track-tbody");
const emptyLibraryState = document.getElementById("empty-library-state");
const libraryCount = document.getElementById("library-count");
const searchInput = document.getElementById("library-search");

const playerCover = document.getElementById("player-cover");
const playerCoverFallback = document.getElementById("player-cover-fallback");
const playerTitle = document.getElementById("player-title");
const playerArtist = document.getElementById("player-artist");
const btnPlayPause = document.getElementById("btn-play-pause");
const btnShuffle = document.getElementById("btn-shuffle");
const btnRepeat = document.getElementById("btn-repeat");
const seekSlider = document.getElementById("seek-slider");
const volumeSlider = document.getElementById("volume-slider");
const timeCurrent = document.getElementById("time-current");
const timeTotal = document.getElementById("time-total");

const vizCoverImg = document.getElementById("viz-cover-img");
const vizCoverPlaceholder = document.getElementById("viz-cover-placeholder");
const vizTrackTitle = document.getElementById("viz-track-title");
const vizTrackArtist = document.getElementById("viz-track-artist");

// Subsystems
const visualizer = new AeroVisualizer(
  document.getElementById("aero-visualizer-compact"),
  document.getElementById("aero-visualizer-full")
);

let stickerManager;
const ipodController = new IPodController({
  onPlayTrackIndex: (idx) => playTrackAtIndex(idx),
  onTogglePlay: () => handleIPodMediaAction("play_pause"),
  onNext: () => handleIPodMediaAction("next"),
  onPrev: () => handleIPodMediaAction("prev"),
  onOpenFolder: () => openMusicFolder(),
  onToggleShuffle: () => toggleShuffle(),
  onAdjustVolume: (delta) => setVolume(state.playback.volume + delta),
  onModelChanged: (spec) => {
    stickerManager?.setModelMeta(spec.model, spec.color);
    if (state.isMiniMode) {
      appWindow.resizeMiniWindow(spec.miniW, spec.miniH);
    }
  },
});

stickerManager = new StickerManager({
  onRestoreModel: (model, color) => ipodController.setModel(model, color),
});

new StreamingManager(document.getElementById("streaming-providers-grid"), (enabled) => {
  state.universalMediaEnabled = enabled;
});

async function handleIPodMediaAction(action) {
  const localStopped = state.playback.status === "stopped";
  if (localStopped && state.universalMediaEnabled && isTauriAvailable()) {
    await integrationsApi.sendMediaKey(action);
    return;
  }
  if (action === "play_pause") await togglePlayPause();
  else if (action === "next") await playNext();
  else if (action === "prev") await playPrev();
}

// Mount iPod cleanly in Aero dock initially
aeroIpodMount.appendChild(ipodStage);

// ===== Library & Playback Actions =====
async function openMusicFolder() {
  if (!isTauriAvailable()) {
    alert("Abre AeroPod con Tauri (`npm run dev`) para acceder al selector de carpetas nativo y al motor Rodio.");
    return;
  }
  const folder = await audioApi.pickMusicFolder();
  if (!folder) return;
  state.currentFolder = folder;
  const tracks = await audioApi.scanFolder(folder);
  setTracks(tracks);
}

async function openMusicFiles() {
  if (!isTauriAvailable()) return;
  const files = await audioApi.pickMusicFiles();
  if (!files?.length) return;
  const tracks = await audioApi.scanFiles(files);
  setTracks([...state.tracks, ...tracks]);
}

function setTracks(tracks) {
  state.tracks = tracks;
  applySearchFilter();
  ipodController.setTracks(state.tracks);
  libraryCount.textContent = `${state.tracks.length} pista${state.tracks.length === 1 ? "" : "s"}`;
  emptyLibraryState.classList.toggle("hidden", state.tracks.length > 0);
  trackTable.classList.toggle("hidden", state.tracks.length === 0);
}

function applySearchFilter() {
  const q = searchInput.value.trim().toLowerCase();
  state.filteredTracks = !q
    ? state.tracks
    : state.tracks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      );
  renderTrackTable();
}

function renderTrackTable() {
  trackTbody.innerHTML = "";
  const activeTrack = state.tracks[state.currentTrackIndex];

  state.filteredTracks.forEach((track, visibleIdx) => {
    const tr = document.createElement("tr");
    if (activeTrack && activeTrack.id === track.id) {
      tr.classList.add("is-playing");
    }

    const tdIdx = document.createElement("td");
    tdIdx.textContent = track.trackNumber ?? visibleIdx + 1;

    const tdMain = document.createElement("td");
    const wrap = document.createElement("div");
    wrap.className = "track-cell-main";

    if (track.coverDataUrl) {
      const img = document.createElement("img");
      img.className = "track-thumb";
      img.src = track.coverDataUrl;
      img.alt = "";
      wrap.appendChild(img);
    } else {
      const ph = document.createElement("div");
      ph.className = "track-thumb";
      ph.textContent = "♫";
      wrap.appendChild(ph);
    }

    const meta = document.createElement("div");
    const titleEl = document.createElement("div");
    titleEl.className = "track-title-txt";
    titleEl.textContent = track.title;
    const artistEl = document.createElement("div");
    artistEl.className = "track-artist-txt";
    artistEl.textContent = track.artist;
    meta.append(titleEl, artistEl);
    wrap.appendChild(meta);
    tdMain.appendChild(wrap);

    const tdAlbum = document.createElement("td");
    tdAlbum.textContent = track.album;

    const tdFmt = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = "fmt-pill";
    pill.textContent = track.format;
    tdFmt.appendChild(pill);

    const tdDur = document.createElement("td");
    tdDur.className = "col-dur";
    tdDur.textContent = formatTime(track.durationSecs);

    tr.append(tdIdx, tdMain, tdAlbum, tdFmt, tdDur);
    tr.addEventListener("click", () => {
      const realIdx = state.tracks.findIndex((t) => t.id === track.id);
      if (realIdx >= 0) playTrackAtIndex(realIdx);
    });

    trackTbody.appendChild(tr);
  });
}

async function playTrackAtIndex(index) {
  if (index < 0 || index >= state.tracks.length) return;
  state.currentTrackIndex = index;
  const track = state.tracks[index];
  updateCurrentTrackUI(track);
  renderTrackTable();
  ipodController.showScreen("now");
  if (isTauriAvailable()) {
    await audioApi.playFile(track.path, track.durationSecs);
  }
}

async function togglePlayPause() {
  if (state.tracks.length === 0) return;
  if (state.currentTrackIndex < 0) {
    await playTrackAtIndex(0);
    return;
  }
  if (isTauriAvailable()) {
    await audioApi.togglePause();
  }
}

async function playNext() {
  if (state.tracks.length === 0) return;
  if (state.shuffle && state.tracks.length > 1) {
    let next = state.currentTrackIndex;
    while (next === state.currentTrackIndex) {
      next = Math.floor(Math.random() * state.tracks.length);
    }
    await playTrackAtIndex(next);
    return;
  }
  const nextIdx = (state.currentTrackIndex + 1) % state.tracks.length;
  await playTrackAtIndex(nextIdx);
}

async function playPrev() {
  if (state.tracks.length === 0) return;
  if (state.playback.positionSecs > 3 && isTauriAvailable()) {
    await audioApi.seek(0);
    return;
  }
  const prevIdx = (state.currentTrackIndex - 1 + state.tracks.length) % state.tracks.length;
  await playTrackAtIndex(prevIdx);
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  btnShuffle.classList.toggle("is-toggled", state.shuffle);
}

function toggleRepeat() {
  state.repeat = !state.repeat;
  btnRepeat.classList.toggle("is-toggled", state.repeat);
}

async function setVolume(vol) {
  const clamped = Math.max(0, Math.min(1, Number(vol)));
  state.playback.volume = clamped;
  volumeSlider.value = String(clamped);
  if (isTauriAvailable()) {
    await audioApi.setVolume(clamped);
  }
}

function updateCurrentTrackUI(track) {
  if (!track) return;
  playerTitle.textContent = track.title;
  playerArtist.textContent = `${track.artist} — ${track.album}`;
  vizTrackTitle.textContent = track.title;
  vizTrackArtist.textContent = `${track.artist} · ${track.format}`;

  if (track.coverDataUrl) {
    playerCover.src = track.coverDataUrl;
    playerCover.classList.remove("hidden");
    playerCoverFallback.classList.add("hidden");
    vizCoverImg.src = track.coverDataUrl;
    vizCoverImg.classList.remove("hidden");
    vizCoverPlaceholder.classList.add("hidden");
  } else {
    playerCover.classList.add("hidden");
    playerCoverFallback.classList.remove("hidden");
    vizCoverImg.classList.add("hidden");
    vizCoverPlaceholder.classList.remove("hidden");
  }
}

// ===== Collapsible Side Panels (with localStorage persistence) =====
const panelVisibility = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(PANELS_STATE_KEY) || "null");
    return {
      ipodOpen: saved?.ipodOpen ?? true,
      trayOpen: saved?.trayOpen ?? true,
    };
  } catch {
    return { ipodOpen: true, trayOpen: true };
  }
})();

function applyPanelVisibility() {
  ipodDockPanel.classList.toggle("is-collapsed", !panelVisibility.ipodOpen);
  stickerTrayPanel.classList.toggle("is-collapsed", !panelVisibility.trayOpen);

  btnToggleIpod.classList.toggle("is-panel-open", panelVisibility.ipodOpen);
  btnToggleTray.classList.toggle("is-panel-open", panelVisibility.trayOpen);

  edgeToggleIpod.classList.toggle("hidden", panelVisibility.ipodOpen);
  edgeToggleTray.classList.toggle("hidden", panelVisibility.trayOpen);

  localStorage.setItem(PANELS_STATE_KEY, JSON.stringify(panelVisibility));
  requestAnimationFrame(() => stickerManager.refreshSmartPointerEvents());
}

function toggleIpodPanel() {
  panelVisibility.ipodOpen = !panelVisibility.ipodOpen;
  applyPanelVisibility();
}

function toggleTrayPanel() {
  panelVisibility.trayOpen = !panelVisibility.trayOpen;
  applyPanelVisibility();
}

applyPanelVisibility();

// ===== Mini-iPod Mode & Auto-Hiding Top Bar (5s timeout) =====
let miniBarHideTimer = null;
let miniBarHovered = false;

function scheduleMiniBarHide() {
  clearTimeout(miniBarHideTimer);
  if (!state.isMiniMode || miniBarHovered) return;
  miniBarHideTimer = setTimeout(() => {
    if (!miniBarHovered && state.isMiniMode) {
      miniFloatingBar.classList.remove("is-visible");
    }
  }, 5000);
}

function revealMiniBar() {
  if (!state.isMiniMode) return;
  miniFloatingBar.classList.add("is-visible");
  scheduleMiniBarHide();
}

miniFloatingBar.addEventListener("mouseenter", () => {
  miniBarHovered = true;
  clearTimeout(miniBarHideTimer);
  miniFloatingBar.classList.add("is-visible");
});

miniFloatingBar.addEventListener("mouseleave", () => {
  miniBarHovered = false;
  scheduleMiniBarHide();
});

miniFloatingHost.addEventListener("mousemove", (e) => {
  if (!state.isMiniMode) return;
  if (e.clientY <= 48) {
    revealMiniBar();
  }
});

miniFloatingHost.addEventListener("mouseleave", () => {
  miniBarHovered = false;
  scheduleMiniBarHide();
});

let lastChassisTap = 0;
ipodChassis.addEventListener(
  "pointerdown",
  (e) => {
    if (!state.isMiniMode || e.button !== 0) return;
    if (e.target.closest("#ipod-wheel") || e.target.closest("#ipod-screen") || e.target.closest("#ipod-home-btn")) {
      return;
    }
    const now = Date.now();
    if (now - lastChassisTap < 380) {
      revealMiniBar();
      lastChassisTap = 0;
    } else {
      lastChassisTap = now;
    }
  },
  { capture: true }
);

ipodChassis.addEventListener("dblclick", (e) => {
  if (!state.isMiniMode) return;
  if (e.target.closest("#ipod-wheel") || e.target.closest("#ipod-screen") || e.target.closest("#ipod-home-btn")) {
    return;
  }
  revealMiniBar();
});

async function enterMiniMode() {
  state.isMiniMode = true;
  document.body.classList.remove("aero-mode");
  document.body.classList.add("mini-mode");
  stickerManager.selectSticker(null);
  miniFloatingHost.classList.remove("hidden");
  miniIpodMount.appendChild(ipodStage);

  const spec = ipodController.currentSpec;
  await appWindow.setWindowMode(true, spec.miniW, spec.miniH);
  revealMiniBar();
}

async function exitMiniMode() {
  state.isMiniMode = false;
  clearTimeout(miniBarHideTimer);
  miniFloatingBar.classList.remove("is-visible");
  document.body.classList.remove("mini-mode");
  document.body.classList.add("aero-mode");
  miniFloatingHost.classList.add("hidden");
  aeroIpodMount.appendChild(ipodStage);

  await appWindow.setWindowMode(false, 1020, 680);
  requestAnimationFrame(() => stickerManager.refreshSmartPointerEvents());
}

// ===== Event Bindings =====
document.querySelectorAll(".aero-tab").forEach((tabBtn) => {
  tabBtn.addEventListener("click", () => {
    const target = tabBtn.dataset.tab;
    state.activeTab = target;
    document.querySelectorAll(".aero-tab").forEach((b) => b.classList.toggle("is-active", b === tabBtn));
    document.querySelectorAll(".tab-view").forEach((v) => v.classList.toggle("is-active", v.id === `tab-${target}`));
  });
});

document.querySelectorAll(".viz-mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".viz-mode-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
    visualizer.setMode(btn.dataset.viz);
  });
});

btnToggleIpod.addEventListener("click", toggleIpodPanel);
document.getElementById("btn-collapse-ipod-panel").addEventListener("click", toggleIpodPanel);
edgeToggleIpod.addEventListener("click", toggleIpodPanel);

btnToggleTray.addEventListener("click", toggleTrayPanel);
document.getElementById("btn-collapse-tray-panel").addEventListener("click", toggleTrayPanel);
edgeToggleTray.addEventListener("click", toggleTrayPanel);

document.getElementById("btn-enter-mini").addEventListener("click", enterMiniMode);
document.getElementById("btn-exit-mini").addEventListener("click", exitMiniMode);
document.getElementById("btn-mini-cycle-model").addEventListener("click", () => ipodController.cycleModel());
document.getElementById("btn-mini-close").addEventListener("click", () => appWindow.close());

document.getElementById("btn-win-min").addEventListener("click", () => appWindow.minimize());
document.getElementById("btn-win-max").addEventListener("click", () => appWindow.toggleMaximize());
document.getElementById("btn-win-close").addEventListener("click", () => appWindow.close());

document.getElementById("btn-pick-folder").addEventListener("click", openMusicFolder);
document.getElementById("btn-empty-pick").addEventListener("click", openMusicFolder);
document.getElementById("btn-pick-files").addEventListener("click", openMusicFiles);
searchInput.addEventListener("input", applySearchFilter);

btnPlayPause.addEventListener("click", togglePlayPause);
document.getElementById("btn-next").addEventListener("click", playNext);
document.getElementById("btn-prev").addEventListener("click", playPrev);
btnShuffle.addEventListener("click", toggleShuffle);
btnRepeat.addEventListener("click", toggleRepeat);

seekSlider.addEventListener("pointerdown", () => (state.seeking = true));
seekSlider.addEventListener("input", () => {
  timeCurrent.textContent = formatTime(Number(seekSlider.value));
});
seekSlider.addEventListener("change", async () => {
  state.seeking = false;
  if (isTauriAvailable()) {
    await audioApi.seek(Number(seekSlider.value));
  }
});

volumeSlider.addEventListener("input", () => setVolume(volumeSlider.value));

// ===== Lightweight Playback & Visualizer Loop =====
let lastPoll = 0;
async function frameLoop(now) {
  const pollInterval = state.playback.status === "playing" ? 55 : 220;
  if (isTauriAvailable() && now - lastPoll >= pollInterval) {
    lastPoll = now;
    try {
      const snap = await audioApi.getState();
      state.playback = snap;

      btnPlayPause.textContent = snap.status === "playing" ? "❚❚" : "▶";
      const track = state.tracks[state.currentTrackIndex];
      const dur = snap.durationSecs || track?.durationSecs || 0;

      if (!state.seeking) {
        seekSlider.max = String(Math.max(1, dur));
        seekSlider.value = String(Math.min(dur, snap.positionSecs));
        timeCurrent.textContent = formatTime(snap.positionSecs);
      }
      timeTotal.textContent = formatTime(dur);

      ipodController.updateNowPlaying(track, snap, formatTime);
      visualizer.updateSpectrum(snap.spectrum, snap.status === "playing");

      if (snap.trackEnded && state.tracks.length > 0) {
        if (state.repeat) {
          await playTrackAtIndex(state.currentTrackIndex);
        } else {
          await playNext();
        }
      }
    } catch {
      // Keep UI responsive
    }
  } else if (!isTauriAvailable()) {
    visualizer.updateSpectrum([], false);
  }

  visualizer.render(state.activeTab, state.isMiniMode);
  requestAnimationFrame(frameLoop);
}

// Initialize stickers & start loop
stickerManager.init().finally(() => {
  requestAnimationFrame(frameLoop);
});

// ===== Integrated yt-dlp + ffmpeg Download Modal =====
const dlBackdrop = document.getElementById("download-modal-backdrop");
const dlUrlInput = document.getElementById("dl-url-input");
const btnStartDownload = document.getElementById("btn-start-download");
const dlProgressWrap = document.getElementById("dl-progress-wrap");
const dlProgressFill = document.getElementById("dl-progress-fill");
const dlStatusLine = document.getElementById("dl-status-line");

let downloadActive = false;

function openDownloadModal() {
  dlBackdrop.classList.remove("hidden");
  dlUrlInput.focus();
}

function closeDownloadModal() {
  dlBackdrop.classList.add("hidden");
}

document.getElementById("btn-open-download")?.addEventListener("click", openDownloadModal);
document.getElementById("btn-close-download")?.addEventListener("click", closeDownloadModal);
dlBackdrop?.addEventListener("click", (e) => {
  if (e.target === dlBackdrop) closeDownloadModal();
});

async function startMusicDownload() {
  if (downloadActive) return;
  const url = dlUrlInput.value.trim();
  if (!url) {
    dlUrlInput.focus();
    return;
  }
  if (!isTauriAvailable()) {
    alert("La descarga integrada requiere ejecutar AeroPod en Tauri.");
    return;
  }

  downloadActive = true;
  btnStartDownload.disabled = true;
  btnStartDownload.textContent = "Descargando...";
  dlProgressWrap.classList.remove("hidden");
  dlProgressFill.classList.add("is-indeterminate");
  dlProgressFill.style.width = "40%";
  dlStatusLine.textContent = "Iniciando yt-dlp...";

  try {
    await downloadApi.downloadMusic(url);
  } catch (err) {
    downloadActive = false;
    btnStartDownload.disabled = false;
    btnStartDownload.textContent = "Descargar";
    dlProgressFill.classList.remove("is-indeterminate");
    dlProgressFill.style.width = "0%";
    dlStatusLine.textContent = String(err);
  }
}

btnStartDownload?.addEventListener("click", startMusicDownload);
dlUrlInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") startMusicDownload();
});

if (isTauriAvailable()) {
  downloadApi.listen("download-progress", (event) => {
    const line = String(event.payload ?? "");
    if (!line) return;
    dlStatusLine.textContent = line;
    const pctMatch = line.match(/(\d+(?:\.\d+)?)%/);
    if (pctMatch) {
      const pct = Math.max(0, Math.min(100, parseFloat(pctMatch[1])));
      dlProgressFill.classList.remove("is-indeterminate");
      dlProgressFill.style.width = `${pct}%`;
    }
  });

  downloadApi.listen("download-done", async (event) => {
    const payload = event.payload || {};
    downloadActive = false;
    btnStartDownload.disabled = false;
    btnStartDownload.textContent = "Descargar";
    dlProgressFill.classList.remove("is-indeterminate");

    if (payload.ok) {
      dlProgressFill.style.width = "100%";
      dlStatusLine.textContent = `✓ Descarga completa en ${payload.folder}`;
      const folderToReload = state.currentFolder || payload.folder;
      if (folderToReload) {
        try {
          const tracks = await audioApi.scanFolder(folderToReload);
          state.currentFolder = folderToReload;
          setTracks(tracks);
        } catch (err) {
          console.warn("Error recargando biblioteca:", err);
        }
      }
    } else {
      dlProgressFill.style.width = "0%";
      dlStatusLine.textContent = `Error: ${payload.message || "No se pudo completar la descarga"}`;
    }
  });
}
