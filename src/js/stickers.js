import { isTauriAvailable, stickerApi } from "./tauriBridge.js";

// Custom vector MLP-inspired Cutie Mark & pastel stickers (crisp at any scale/rotation)
export const MLP_STICKERS = [
  {
    id: "twilight-star",
    name: "Estrella Mágica",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="twg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff66c4"/><stop offset="100%" stop-color="#8c52ff"/></linearGradient></defs>
      <path d="M32 6 L38.5 23.5 L57 24 L42 35 L47 53 L32 42.5 L17 53 L22 35 L7 24 L25.5 23.5 Z" fill="url(#twg)" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="14" cy="14" r="3.5" fill="#fff"/>
      <circle cx="51" cy="13" r="2.8" fill="#ffe66d"/>
      <circle cx="49" cy="49" r="3" fill="#fff"/>
    </svg>`,
  },
  {
    id: "rainbow-cloud",
    name: "Nube Rayo",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 32 C10 32 7 26 11 21 C12 14 20 11 27 15 C32 9 43 10 46 18 C53 18 57 25 53 31 C51 33 48 34 45 34 H18 Z" fill="#ffffff" stroke="#5ec8ff" stroke-width="2.4"/>
      <path d="M34 32 L25 44 H32 L27 57 L42 40 H34 L39 32 Z" fill="#ff4757" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M32 34 L27 42 H31 L29 50" fill="none" stroke="#ffd32a" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M35 34 L31 41 H35" fill="none" stroke="#1e90ff" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: "pinkie-balloons",
    name: "Globos Fiesta",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <path d="M21 38 Q18 48 24 58" fill="none" stroke="#ff85c1" stroke-width="2"/>
      <path d="M43 36 Q46 47 38 58" fill="none" stroke="#5ed4ff" stroke-width="2"/>
      <path d="M32 32 Q32 45 31 58" fill="none" stroke="#ffe066" stroke-width="2"/>
      <ellipse cx="20" cy="24" rx="10" ry="13" transform="rotate(-14 20 24)" fill="#58d5ff" stroke="#fff" stroke-width="2"/>
      <ellipse cx="44" cy="24" rx="10" ry="13" transform="rotate(14 44 24)" fill="#ffe066" stroke="#fff" stroke-width="2"/>
      <ellipse cx="32" cy="19" rx="11" ry="14" fill="#ff6fb5" stroke="#fff" stroke-width="2.2"/>
      <ellipse cx="28" cy="14" rx="3" ry="5" transform="rotate(-20 28 14)" fill="rgba(255,255,255,0.6)"/>
    </svg>`,
  },
  {
    id: "flutter-butterflies",
    name: "Mariposas",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(8,8)">
        <path d="M24 22 C14 8 4 12 8 24 C10 28 18 28 24 24 C30 28 38 28 40 24 C44 12 34 8 24 22 Z" fill="#ff8ad4" stroke="#fff" stroke-width="2"/>
        <path d="M24 25 C16 27 10 35 16 40 C20 43 23 36 24 29 C25 36 28 43 32 40 C38 35 32 27 24 25 Z" fill="#82e9ff" stroke="#fff" stroke-width="2"/>
        <rect x="22.5" y="16" width="3" height="20" rx="1.5" fill="#46c2cb"/>
      </g>
    </svg>`,
  },
  {
    id: "rarity-gems",
    name: "Diamantes",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <polygon points="32,6 45,22 32,38 19,22" fill="#4ce0ff" stroke="#fff" stroke-width="2"/>
      <polygon points="18,30 27,43 18,56 9,43" fill="#8f9bff" stroke="#fff" stroke-width="2"/>
      <polygon points="46,30 55,43 46,56 37,43" fill="#63ecff" stroke="#fff" stroke-width="2"/>
      <polygon points="32,10 38,22 32,33 26,22" fill="rgba(255,255,255,0.45)"/>
    </svg>`,
  },
  {
    id: "applejack-apples",
    name: "Manzanas",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 20 C22 15 12 22 13 35 C14 48 24 56 32 53 C40 56 50 48 51 35 C52 22 42 15 32 20 Z" fill="#ff4d4d" stroke="#fff" stroke-width="2.2"/>
      <path d="M32 20 Q34 10 42 9 Q40 18 32 20 Z" fill="#76ff03" stroke="#fff" stroke-width="1.6"/>
      <ellipse cx="22" cy="30" rx="3.5" ry="6" transform="rotate(-18 22 30)" fill="rgba(255,255,255,0.5)"/>
    </svg>`,
  },
  {
    id: "celestia-sun",
    name: "Sol Real",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 5 L36 17 L48 10 L43 22 L56 24 L45 32 L56 40 L43 42 L48 54 L36 47 L32 59 L28 47 L16 54 L21 42 L8 40 L19 32 L8 24 L21 22 L16 10 L28 17 Z" fill="#ffd93d" stroke="#fff" stroke-width="2"/>
      <circle cx="32" cy="32" r="12" fill="#fff59d" stroke="#ff9f1c" stroke-width="2"/>
    </svg>`,
  },
  {
    id: "luna-moon",
    name: "Luna Mística",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="32" r="22" fill="#1e2a5e" stroke="#a6c1ff" stroke-width="2"/>
      <path d="M37 14 A17 17 0 1 0 48 45 A14 14 0 1 1 37 14 Z" fill="#d9f0ff" stroke="#fff" stroke-width="1.5"/>
      <circle cx="44" cy="22" r="2.2" fill="#fff"/>
      <circle cx="22" cy="20" r="1.6" fill="#9deaff"/>
    </svg>`,
  },
  {
    id: "pastel-heart",
    name: "Corazón Pastelito",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="phg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff9ce3"/><stop offset="100%" stop-color="#ff4fa3"/></linearGradient></defs>
      <path d="M32 54 C14 42 8 30 11 20 C14 11 25 10 32 19 C39 10 50 11 53 20 C56 30 50 42 32 54 Z" fill="url(#phg)" stroke="#fff" stroke-width="2.5"/>
      <ellipse cx="21" cy="21" rx="4" ry="2.5" transform="rotate(-30 21 21)" fill="rgba(255,255,255,0.65)"/>
    </svg>`,
  },
  {
    id: "cutie-music",
    name: "Nota Pony",
    svg: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <path d="M26 44 V16 L50 11 V38" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M26 44 V16 L50 11 V38" fill="none" stroke="#00c6ff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="20" cy="45" rx="8" ry="6" fill="#ff6ec7" stroke="#fff" stroke-width="2"/>
      <ellipse cx="44" cy="39" rx="8" ry="6" fill="#76ff03" stroke="#fff" stroke-width="2"/>
    </svg>`,
  },
];

const LOCAL_STORAGE_KEY = "aeropod_stickers_backup_v1";

export class StickerManager {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.paletteEl = document.getElementById("sticker-palette");
    this.lockCheckbox = document.getElementById("chk-lock-stickers");
    this.clearBtn = document.getElementById("btn-clear-stickers");
    this.inspector = document.getElementById("sticker-inspector");

    this.layers = {
      "aero-frame": document.getElementById("aero-frame-stickers"),
      "ipod-chassis": document.getElementById("ipod-chassis-stickers"),
    };

    this.store = {
      stickers: [],
      locked: false,
      ipodModel: "classic-6g",
      ipodColor: "silver",
    };

    this.selectedId = null;
    this._saveTimer = null;

    this._renderPalette();
    this._bindEvents();
  }

  async init() {
    try {
      const loaded = isTauriAvailable()
        ? await stickerApi.load()
        : JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "null");

      if (loaded && Array.isArray(loaded.stickers)) {
        this.store = {
          stickers: loaded.stickers,
          locked: Boolean(loaded.locked),
          ipodModel: loaded.ipodModel || "classic-6g",
          ipodColor: loaded.ipodColor || "silver",
        };
      }
    } catch (err) {
      console.warn("No se pudo cargar stickers.json:", err);
    }

    this.lockCheckbox.checked = this.store.locked;
    document.body.classList.toggle("stickers-locked", this.store.locked);
    this.callbacks.onRestoreModel?.(this.store.ipodModel, this.store.ipodColor);
    this.renderPlaced();
  }

  setModelMeta(model, color) {
    this.store.ipodModel = model;
    this.store.ipodColor = color;
    this.scheduleSave();
    requestAnimationFrame(() => this.refreshSmartPointerEvents());
  }

  _renderPalette() {
    this.paletteEl.innerHTML = "";
    for (const def of MLP_STICKERS) {
      const btn = document.createElement("div");
      btn.className = "sticker-palette-item";
      btn.draggable = true;
      btn.innerHTML = `${def.svg}<span class="sticker-palette-label">${def.name}</span>`;

      btn.addEventListener("dragstart", (e) => {
        e.dataTransfer?.setData("text/plain", def.id);
      });

      // Also support quick click to stamp onto iPod chassis top corner
      btn.addEventListener("dblclick", () => {
        this.addSticker(def.id, "ipod-chassis", 24 + Math.random() * 40, 22 + Math.random() * 30);
      });

      this.paletteEl.appendChild(btn);
    }
  }

  _bindEvents() {
    // Allow dropping onto iPod chassis or Aero shell
    const ipodChassis = document.getElementById("ipod-chassis");
    const aeroShell = document.getElementById("aero-shell");

    const setupDropZone = (el, surface) => {
      el.addEventListener("dragover", (e) => {
        if (e.dataTransfer?.types.includes("text/plain")) {
          e.preventDefault();
        }
      });
      el.addEventListener("drop", (e) => {
        const stickerId = e.dataTransfer?.getData("text/plain");
        if (!stickerId || !MLP_STICKERS.some((s) => s.id === stickerId)) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = this.layers[surface].getBoundingClientRect();
        const x = e.clientX - rect.left - 24;
        const y = e.clientY - rect.top - 24;
        this.addSticker(stickerId, surface, x, y);
      });
    };

    setupDropZone(ipodChassis, "ipod-chassis");
    setupDropZone(aeroShell, "aero-frame");

    this.lockCheckbox.addEventListener("change", () => {
      this.store.locked = this.lockCheckbox.checked;
      document.body.classList.toggle("stickers-locked", this.store.locked);
      if (this.store.locked) this.selectSticker(null);
      this.scheduleSave();
    });

    this.clearBtn.addEventListener("click", () => {
      this.store.stickers = [];
      this.selectSticker(null);
      this.renderPlaced();
      this.scheduleSave();
    });

    document.addEventListener("pointerdown", (e) => {
      if (!e.target.closest(".placed-sticker") && !e.target.closest("#sticker-inspector")) {
        this.selectSticker(null);
      }
    });

    // Inspector actions
    document.getElementById("stk-rot-left")?.addEventListener("click", () => this.mutateSelected((s) => (s.rotation -= 15)));
    document.getElementById("stk-rot-right")?.addEventListener("click", () => this.mutateSelected((s) => (s.rotation += 15)));
    document.getElementById("stk-scale-down")?.addEventListener("click", () =>
      this.mutateSelected((s) => (s.scale = Math.max(0.45, +(s.scale - 0.12).toFixed(2))))
    );
    document.getElementById("stk-scale-up")?.addEventListener("click", () =>
      this.mutateSelected((s) => (s.scale = Math.min(2.2, +(s.scale + 0.12).toFixed(2))))
    );
    document.getElementById("stk-delete")?.addEventListener("click", () => {
      if (!this.selectedId) return;
      this.store.stickers = this.store.stickers.filter((s) => s.id !== this.selectedId);
      this.selectSticker(null);
      this.renderPlaced();
      this.scheduleSave();
    });
  }

  addSticker(stickerId, surface, x, y) {
    const item = {
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      stickerId,
      surface,
      x: Math.round(x),
      y: Math.round(y),
      rotation: Math.round((Math.random() - 0.5) * 20),
      scale: 1,
    };
    this.store.stickers.push(item);
    this.renderPlaced();
    this.selectSticker(item.id);
    this.scheduleSave();
  }

  mutateSelected(mutator) {
    const item = this.store.stickers.find((s) => s.id === this.selectedId);
    if (!item) return;
    mutator(item);
    this.renderPlaced();
    this.selectSticker(item.id);
    this.scheduleSave();
  }

  selectSticker(id) {
    this.selectedId = id;
    document.querySelectorAll(".placed-sticker").forEach((el) => {
      el.classList.toggle("is-selected", el.dataset.id === id);
    });

    if (!id || this.store.locked || document.body.classList.contains("mini-mode")) {
      this.inspector.classList.add("hidden");
      return;
    }

    const el = document.querySelector(`.placed-sticker[data-id="${id}"]`);
    if (!el) {
      this.inspector.classList.add("hidden");
      return;
    }

    const rect = el.getBoundingClientRect();
    this.inspector.classList.remove("hidden");
    this.inspector.style.left = `${Math.max(8, Math.min(window.innerWidth - 170, rect.left + rect.width / 2 - 75))}px`;
    this.inspector.style.top = `${Math.max(8, rect.top - 40)}px`;
  }

  renderPlaced() {
    Object.values(this.layers).forEach((layer) => {
      if (layer) layer.innerHTML = "";
    });

    for (const item of this.store.stickers) {
      const def = MLP_STICKERS.find((s) => s.id === item.stickerId);
      const layer = this.layers[item.surface];
      if (!def || !layer) continue;

      const el = document.createElement("div");
      el.className = "placed-sticker";
      el.dataset.id = item.id;
      if (item.id === this.selectedId) el.classList.add("is-selected");
      el.style.left = `${item.x}px`;
      el.style.top = `${item.y}px`;
      el.style.transform = `rotate(${item.rotation}deg) scale(${item.scale})`;
      el.innerHTML = def.svg;

      this._attachStickerDrag(el, item, layer);
      layer.appendChild(el);
    }

    this.refreshSmartPointerEvents();
  }

  // Ensures stickers never block the Click Wheel or Touch Home button
  refreshSmartPointerEvents() {
    const wheelZone = document.getElementById("ipod-wheel-zone");
    const homeZone = document.getElementById("ipod-home-zone");
    const wheelRect = wheelZone && wheelZone.offsetParent ? wheelZone.getBoundingClientRect() : null;
    const homeRect = homeZone && homeZone.offsetParent ? homeZone.getBoundingClientRect() : null;

    this.layers["ipod-chassis"]?.querySelectorAll(".placed-sticker").forEach((el) => {
      const r = el.getBoundingClientRect();
      const overlaps = (target) =>
        target &&
        !(r.right < target.left + 8 || r.left > target.right - 8 || r.bottom < target.top + 8 || r.top > target.bottom - 8);
      const blockedZone = overlaps(wheelRect) || overlaps(homeRect);
      el.classList.toggle("pass-through-wheel", Boolean(blockedZone && el.dataset.id !== this.selectedId));
    });
  }

  _attachStickerDrag(el, item, layer) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;

    el.addEventListener("pointerdown", (e) => {
      if (this.store.locked || document.body.classList.contains("mini-mode")) return;
      e.stopPropagation();
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origX = item.x;
      origY = item.y;
      el.setPointerCapture?.(e.pointerId);
      this.selectSticker(item.id);
    });

    el.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const bounds = layer.getBoundingClientRect();
      item.x = Math.max(-16, Math.min(bounds.width - 28, Math.round(origX + dx)));
      item.y = Math.max(-16, Math.min(bounds.height - 28, Math.round(origY + dy)));
      el.style.left = `${item.x}px`;
      el.style.top = `${item.y}px`;
      this.selectSticker(item.id);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      this.refreshSmartPointerEvents();
      this.scheduleSave();
    };

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    // Wheel over sticker rotates it when unlocked
    el.addEventListener(
      "wheel",
      (e) => {
        if (this.store.locked || document.body.classList.contains("mini-mode")) return;
        e.preventDefault();
        e.stopPropagation();
        item.rotation += e.deltaY > 0 ? 10 : -10;
        el.style.transform = `rotate(${item.rotation}deg) scale(${item.scale})`;
        this.scheduleSave();
      },
      { passive: false }
    );
  }

  scheduleSave() {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(async () => {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.store));
        if (isTauriAvailable()) {
          await stickerApi.save(this.store);
        }
      } catch (err) {
        console.warn("Error guardando stickers:", err);
      }
    }, 180);
  }
}
