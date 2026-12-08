// iPod Models, Click Wheel (sector click + wheel scroll + circular drag), and Touch 4G controls

export const IPOD_MODELS = [
  { model: "classic-6g", color: "silver", label: "Classic 6G", miniW: 256, miniH: 410 },
  { model: "classic-6g", color: "black", label: "Classic Negro", miniW: 256, miniH: 410 },
  { model: "nano-3g", color: "aqua", label: "Nano 3G Aqua", miniW: 266, miniH: 326 },
  { model: "nano-3g", color: "pink", label: "Nano 3G Rosa", miniW: 266, miniH: 326 },
  { model: "nano-5g", color: "lime", label: "Nano 5G Lima", miniW: 214, miniH: 424 },
  { model: "nano-5g", color: "purple", label: "Nano 5G Morado", miniW: 214, miniH: 424 },
  { model: "touch-4g", color: "black", label: "Touch 4G", miniW: 260, miniH: 452 },
];

export class IPodController {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.stage = document.getElementById("ipod-stage");
    this.badge = document.getElementById("ipod-model-badge");
    this.wheel = document.getElementById("ipod-wheel");
    this.centerBtn = document.getElementById("wheel-center-btn");
    this.homeBtn = document.getElementById("ipod-home-btn");

    this.lcdMenuView = document.getElementById("lcd-menu-view");
    this.lcdNowView = document.getElementById("lcd-now-view");
    this.lcdMenuList = document.getElementById("lcd-menu-list");
    this.lcdStatusTitle = document.getElementById("lcd-status-title");
    this.lcdPlayIcon = document.getElementById("lcd-play-icon");

    this.lcdCoverImg = document.getElementById("lcd-cover-img");
    this.lcdCoverFallback = document.getElementById("lcd-cover-fallback");
    this.lcdTitle = document.getElementById("lcd-track-title");
    this.lcdArtist = document.getElementById("lcd-track-artist");
    this.lcdAlbum = document.getElementById("lcd-track-album");
    this.lcdProgressFill = document.getElementById("lcd-progress-fill");
    this.lcdTimeCur = document.getElementById("lcd-time-cur");
    this.lcdTimeTot = document.getElementById("lcd-time-tot");

    this.modelIndex = 0;
    this.screenMode = "menu"; // "menu" | "now"
    this.menuPath = "root"; // "root" | "songs"
    this.selectedIndex = 0;
    this.tracks = [];

    // Circular wheel drag state
    this._draggingWheel = false;
    this._lastAngle = 0;
    this._accumAngle = 0;
    this._dragMoved = false;

    this._bindEvents();
    this.renderMenu();
  }

  get currentSpec() {
    return IPOD_MODELS[this.modelIndex] ?? IPOD_MODELS[0];
  }

  setModel(model, color) {
    const idx = IPOD_MODELS.findIndex((m) => m.model === model && m.color === color);
    this.modelIndex = idx >= 0 ? idx : 0;
    const spec = this.currentSpec;
    this.stage.dataset.model = spec.model;
    this.stage.dataset.color = spec.color;
    if (this.badge) this.badge.textContent = spec.label;

    document.querySelectorAll(".model-btn").forEach((btn) => {
      const match = btn.dataset.model === spec.model && btn.dataset.color === spec.color;
      btn.classList.toggle("is-active", match);
    });

    this.callbacks.onModelChanged?.(spec);
  }

  cycleModel() {
    this.modelIndex = (this.modelIndex + 1) % IPOD_MODELS.length;
    const spec = this.currentSpec;
    this.setModel(spec.model, spec.color);
  }

  setTracks(tracks) {
    this.tracks = tracks;
    if (this.menuPath === "songs") {
      this.selectedIndex = Math.min(this.selectedIndex, Math.max(0, tracks.length - 1));
    }
    this.renderMenu();
  }

  showScreen(mode) {
    this.screenMode = mode;
    this.lcdMenuView.classList.toggle("hidden", mode !== "menu");
    this.lcdNowView.classList.toggle("hidden", mode !== "now");
    this.lcdStatusTitle.textContent =
      mode === "now" ? "Ahora suena" : this.menuPath === "songs" ? "Música" : "AeroPod";
  }

  updateNowPlaying(track, playbackState, formatTime) {
    if (!playbackState) return;
    const icon =
      playbackState.status === "playing" ? "▶" : playbackState.status === "paused" ? "❚❚" : "■";
    this.lcdPlayIcon.textContent = icon;

    if (track) {
      this.lcdTitle.textContent = track.title;
      this.lcdArtist.textContent = track.artist;
      this.lcdAlbum.textContent = track.album;
      if (track.coverDataUrl) {
        this.lcdCoverImg.src = track.coverDataUrl;
        this.lcdCoverImg.classList.remove("hidden");
        this.lcdCoverFallback.classList.add("hidden");
      } else {
        this.lcdCoverImg.classList.add("hidden");
        this.lcdCoverFallback.classList.remove("hidden");
      }
    } else {
      this.lcdTitle.textContent = "Sin canción";
      this.lcdArtist.textContent = "Para Pastelito ✦";
      this.lcdAlbum.textContent = "AeroPod";
      this.lcdCoverImg.classList.add("hidden");
      this.lcdCoverFallback.classList.remove("hidden");
    }

    const dur = playbackState.durationSecs || track?.durationSecs || 0;
    const pos = playbackState.positionSecs || 0;
    const pct = dur > 0 ? Math.min(100, (pos / dur) * 100) : 0;
    this.lcdProgressFill.style.width = `${pct}%`;
    this.lcdTimeCur.textContent = formatTime(pos);
    this.lcdTimeTot.textContent = formatTime(dur);
  }

  getMenuItems() {
    if (this.menuPath === "songs") {
      if (this.tracks.length === 0) {
        return [{ label: "Abrir carpeta...", action: () => this.callbacks.onOpenFolder?.() }];
      }
      return this.tracks.map((t, idx) => ({
        label: t.title,
        arrow: "›",
        action: () => {
          this.callbacks.onPlayTrackIndex?.(idx);
          this.showScreen("now");
        },
      }));
    }

    return [
      {
        label: `Música (${this.tracks.length})`,
        arrow: "›",
        action: () => {
          this.menuPath = "songs";
          this.selectedIndex = 0;
          this.renderMenu();
        },
      },
      {
        label: "Ahora suena",
        arrow: "›",
        action: () => this.showScreen("now"),
      },
      {
        label: "Aleatorio",
        arrow: "🔀",
        action: () => this.callbacks.onToggleShuffle?.(),
      },
      {
        label: "Abrir carpeta",
        arrow: "📁",
        action: () => this.callbacks.onOpenFolder?.(),
      },
      {
        label: `Modelo: ${this.currentSpec.label}`,
        arrow: "↻",
        action: () => this.cycleModel(),
      },
    ];
  }

  renderMenu() {
    const items = this.getMenuItems();
    this.selectedIndex = Math.max(0, Math.min(this.selectedIndex, items.length - 1));
    this.lcdStatusTitle.textContent =
      this.screenMode === "now" ? "Ahora suena" : this.menuPath === "songs" ? "Música" : "AeroPod";

    this.lcdMenuList.innerHTML = "";
    items.forEach((item, idx) => {
      const li = document.createElement("li");
      if (idx === this.selectedIndex) li.classList.add("is-selected");
      const spanTitle = document.createElement("span");
      spanTitle.textContent = item.label;
      const spanArrow = document.createElement("span");
      spanArrow.textContent = item.arrow ?? "";
      li.append(spanTitle, spanArrow);
      li.addEventListener("click", () => {
        this.selectedIndex = idx;
        this.renderMenu();
        item.action();
      });
      this.lcdMenuList.appendChild(li);
    });

    const activeEl = this.lcdMenuList.children[this.selectedIndex];
    activeEl?.scrollIntoView({ block: "nearest" });
  }

  scrollStep(delta) {
    if (this.screenMode === "now") {
      // On Now Playing screen, wheel scroll adjusts volume gently
      this.callbacks.onAdjustVolume?.(delta > 0 ? -0.05 : 0.05);
      return;
    }
    const items = this.getMenuItems();
    if (items.length === 0) return;
    this.selectedIndex = (this.selectedIndex + delta + items.length) % items.length;
    this.renderMenu();
  }

  pressSelect() {
    if (this.screenMode === "now") {
      this.callbacks.onTogglePlay?.();
      return;
    }
    const items = this.getMenuItems();
    items[this.selectedIndex]?.action();
  }

  pressMenu() {
    if (this.screenMode === "now") {
      this.showScreen("menu");
      this.renderMenu();
    } else if (this.menuPath !== "root") {
      this.menuPath = "root";
      this.selectedIndex = 0;
      this.renderMenu();
    }
  }

  _bindEvents() {
    // Model switcher pills in Aero dock
    document.querySelectorAll(".model-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.setModel(btn.dataset.model, btn.dataset.color);
      });
    });

    // Sector clicks on Click Wheel
    this.wheel.querySelectorAll(".wheel-label").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this._dragMoved) return;
        this._handleSector(btn.dataset.sector);
      });
    });

    // Center button
    this.centerBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.pressSelect();
    });

    // iPod Touch Home button & screen touch controls
    this.homeBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this.screenMode === "now") {
        this.showScreen("menu");
        this.renderMenu();
      } else {
        this.showScreen("now");
      }
    });

    document.getElementById("touch-prev")?.addEventListener("click", () => this.callbacks.onPrev?.());
    document.getElementById("touch-play")?.addEventListener("click", () => this.callbacks.onTogglePlay?.());
    document.getElementById("touch-next")?.addEventListener("click", () => this.callbacks.onNext?.());
    document.getElementById("touch-menu")?.addEventListener("click", () => {
      this.showScreen("menu");
      this.renderMenu();
    });

    // Mouse wheel scroll on Click Wheel or Touch screen
    const handleWheelScroll = (e) => {
      e.preventDefault();
      this.scrollStep(e.deltaY > 0 ? 1 : -1);
    };
    this.wheel.addEventListener("wheel", handleWheelScroll, { passive: false });
    document.getElementById("ipod-screen")?.addEventListener("wheel", handleWheelScroll, { passive: false });

    // Circular Click Wheel drag & fallback sector click by geometry
    this.wheel.addEventListener("pointerdown", (e) => {
      if (e.target === this.centerBtn) return;
      e.stopPropagation();
      this._draggingWheel = true;
      this._dragMoved = false;
      this._accumAngle = 0;
      this._lastAngle = this._pointerAngle(e);
      this.wheel.setPointerCapture?.(e.pointerId);
    });

    this.wheel.addEventListener("pointermove", (e) => {
      if (!this._draggingWheel) return;
      const angle = this._pointerAngle(e);
      let delta = angle - this._lastAngle;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      this._lastAngle = angle;
      this._accumAngle += delta;

      const stepRad = 0.42;
      if (Math.abs(this._accumAngle) >= stepRad) {
        this._dragMoved = true;
        const steps = Math.trunc(this._accumAngle / stepRad);
        this._accumAngle -= steps * stepRad;
        this.scrollStep(steps);
      }
    });

    const endWheelDrag = (e) => {
      if (!this._draggingWheel) return;
      this._draggingWheel = false;
      if (!this._dragMoved && e.target === this.wheel) {
        // Click directly on wheel ring sector
        const deg = (this._pointerAngle(e) * 180) / Math.PI;
        if (deg >= -135 && deg < -45) this._handleSector("menu");
        else if (deg >= -45 && deg < 45) this._handleSector("next");
        else if (deg >= 45 && deg < 135) this._handleSector("play");
        else this._handleSector("prev");
      }
      setTimeout(() => {
        this._dragMoved = false;
      }, 20);
    };

    this.wheel.addEventListener("pointerup", endWheelDrag);
    this.wheel.addEventListener("pointercancel", endWheelDrag);
  }

  _handleSector(sector) {
    if (sector === "menu") this.pressMenu();
    else if (sector === "next") this.callbacks.onNext?.();
    else if (sector === "prev") this.callbacks.onPrev?.();
    else if (sector === "play") this.callbacks.onTogglePlay?.();
  }

  _pointerAngle(e) {
    const rect = this.wheel.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(e.clientY - cy, e.clientX - cx);
  }
}
