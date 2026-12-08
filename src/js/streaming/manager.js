import { SpotifyPKCEService } from "./spotify.js";
import { EmbedLinkPlayer } from "./embedPlayer.js";

const UNIVERSAL_MEDIA_KEY = "aeropod_universal_media_v1";

export class StreamingManager {
  constructor(containerEl, onUniversalMediaChange) {
    this.containerEl = containerEl;
    this.onUniversalMediaChange = onUniversalMediaChange;
    this.spotify = new SpotifyPKCEService();
    this.embedPlayer = new EmbedLinkPlayer();
    this.embedError = "";

    const savedUniversal = localStorage.getItem(UNIVERSAL_MEDIA_KEY);
    this.universalMediaEnabled = savedUniversal === null ? true : savedUniversal === "true";
    this.onUniversalMediaChange?.(this.universalMediaEnabled);

    this.render();
  }

  render() {
    if (!this.containerEl) return;
    this.containerEl.innerHTML = "";

    // 1. Card: Spotify 1-Click OAuth PKCE
    const spotifyCard = document.createElement("article");
    spotifyCard.className = "stream-card spotify-card";

    const spHead = document.createElement("div");
    spHead.className = "stream-card-head";
    const spTitle = document.createElement("h3");
    spTitle.textContent = "Spotify";
    const spBadge = document.createElement("span");
    spBadge.className = `stream-status-badge ${this.spotify.isConnected ? "connected" : ""}`;
    spBadge.textContent = this.spotify.isConnected ? "Conectado" : "OAuth 2.0 PKCE";
    spHead.append(spTitle, spBadge);
    spotifyCard.appendChild(spHead);

    if (this.spotify.isConnected) {
      const profileRow = document.createElement("div");
      profileRow.className = "spotify-profile-row";
      const avatarUrl = this.spotify.session?.profile?.images?.[0]?.url;
      if (avatarUrl) {
        const img = document.createElement("img");
        img.className = "spotify-avatar";
        img.src = avatarUrl;
        img.alt = "";
        profileRow.appendChild(img);
      } else {
        const fallback = document.createElement("div");
        fallback.className = "spotify-avatar-fallback";
        fallback.textContent = "♫";
        profileRow.appendChild(fallback);
      }
      const nameWrap = document.createElement("div");
      const nameEl = document.createElement("div");
      nameEl.className = "spotify-user-name";
      nameEl.textContent = this.spotify.session?.profile?.display_name || "Usuario de Spotify";
      const subEl = document.createElement("div");
      subEl.className = "muted-text";
      subEl.textContent = "Sesión PKCE activa";
      nameWrap.append(nameEl, subEl);
      profileRow.appendChild(nameWrap);
      spotifyCard.appendChild(profileRow);

      const btnLogout = document.createElement("button");
      btnLogout.type = "button";
      btnLogout.className = "aero-btn";
      btnLogout.textContent = "Cerrar sesión";
      btnLogout.addEventListener("click", () => {
        this.spotify.logout();
        this.render();
      });
      spotifyCard.appendChild(btnLogout);
    } else {
      const desc = document.createElement("p");
      desc.className = "muted-text stream-desc";
      desc.textContent = this.spotify.statusMessage;
      spotifyCard.appendChild(desc);

      const btnLogin = document.createElement("button");
      btnLogin.type = "button";
      btnLogin.className = "aero-btn spotify-gloss-btn";
      btnLogin.disabled = this.spotify.busy;
      btnLogin.textContent = this.spotify.busy ? "Esperando navegador..." : "Iniciar sesión con Spotify";
      btnLogin.addEventListener("click", async () => {
        const promise = this.spotify.login();
        this.render();
        await promise;
        this.render();
      });
      spotifyCard.appendChild(btnLogin);
    }

    // 2. Card: Control Multimedia Universal (Windows Media Keys)
    const mediaCard = document.createElement("article");
    mediaCard.className = "stream-card";

    const mHead = document.createElement("div");
    mHead.className = "stream-card-head";
    const mTitle = document.createElement("h3");
    mTitle.textContent = "Control Multimedia Universal";
    const mBadge = document.createElement("span");
    mBadge.className = `stream-status-badge ${this.universalMediaEnabled ? "connected" : ""}`;
    mBadge.textContent = this.universalMediaEnabled ? "Activo" : "Inactivo";
    mHead.append(mTitle, mBadge);

    const mDesc = document.createElement("p");
    mDesc.className = "muted-text stream-desc";
    mDesc.textContent =
      "Cuando no haya pistas locales sonando, los botones Play/Pausa, Siguiente y Anterior del iPod controlarán el audio de Windows (Spotify, Apple Music, navegador, etc.).";

    const toggleLabel = document.createElement("label");
    toggleLabel.className = "aero-switch-row";
    const toggleInput = document.createElement("input");
    toggleInput.type = "checkbox";
    toggleInput.checked = this.universalMediaEnabled;
    toggleInput.addEventListener("change", () => {
      this.universalMediaEnabled = toggleInput.checked;
      localStorage.setItem(UNIVERSAL_MEDIA_KEY, String(this.universalMediaEnabled));
      this.onUniversalMediaChange?.(this.universalMediaEnabled);
      this.render();
    });
    const toggleTrack = document.createElement("span");
    toggleTrack.className = "aero-switch-pill";
    const toggleText = document.createElement("span");
    toggleText.className = "aero-switch-text";
    toggleText.textContent = "Controlar audio de Windows";
    toggleLabel.append(toggleInput, toggleTrack, toggleText);

    mediaCard.append(mHead, mDesc, toggleLabel);

    // 3. Card: Reproductor por Enlace (Embed)
    const embedCard = document.createElement("article");
    embedCard.className = "stream-card stream-card-wide";

    const eHead = document.createElement("div");
    eHead.className = "stream-card-head";
    const eTitle = document.createElement("h3");
    eTitle.textContent = "Reproductor por Enlace (Sin cuentas)";
    const eBadge = document.createElement("span");
    eBadge.className = `stream-status-badge ${this.embedPlayer.currentEmbed ? "connected" : ""}`;
    eBadge.textContent = this.embedPlayer.currentEmbed?.provider || "Spotify · Apple Music · SoundCloud";
    eHead.append(eTitle, eBadge);

    const eRow = document.createElement("div");
    eRow.className = "embed-input-row";
    const urlInput = document.createElement("input");
    urlInput.type = "url";
    urlInput.placeholder = "Pega un link público de Spotify, Apple Music o SoundCloud...";
    urlInput.value = this.embedPlayer.lastUrl;

    const btnLoad = document.createElement("button");
    btnLoad.type = "button";
    btnLoad.className = "aero-btn primary";
    btnLoad.textContent = "Cargar";
    const loadFromInput = () => {
      const res = this.embedPlayer.loadUrl(urlInput.value);
      this.embedError = res.ok ? "" : res.error;
      this.render();
    };
    btnLoad.addEventListener("click", loadFromInput);
    urlInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") loadFromInput();
    });

    eRow.append(urlInput, btnLoad);
    if (this.embedPlayer.currentEmbed) {
      const btnClear = document.createElement("button");
      btnClear.type = "button";
      btnClear.className = "aero-btn";
      btnClear.textContent = "Limpiar";
      btnClear.addEventListener("click", () => {
        this.embedPlayer.clear();
        this.embedError = "";
        this.render();
      });
      eRow.appendChild(btnClear);
    }

    embedCard.append(eHead, eRow);

    if (this.embedError) {
      const errEl = document.createElement("div");
      errEl.className = "embed-error-msg";
      errEl.textContent = this.embedError;
      embedCard.appendChild(errEl);
    }

    if (this.embedPlayer.currentEmbed) {
      const frameWrap = document.createElement("div");
      frameWrap.className = "embed-frame-shell";
      const iframe = document.createElement("iframe");
      iframe.src = this.embedPlayer.currentEmbed.embedUrl;
      iframe.height = String(this.embedPlayer.currentEmbed.height);
      iframe.allow = "autoplay *; encrypted-media *; fullscreen *; clipboard-write";
      iframe.loading = "lazy";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      frameWrap.appendChild(iframe);
      embedCard.appendChild(frameWrap);
    } else {
      const hint = document.createElement("p");
      hint.className = "muted-text stream-desc";
      hint.textContent =
        "Pega cualquier enlace público de canción, álbum o playlist (ej. open.spotify.com/..., music.apple.com/..., soundcloud.com/...) para abrir su mini-reproductor aquí sin iniciar sesión.";
      embedCard.appendChild(hint);
    }

    this.containerEl.append(spotifyCard, mediaCard, embedCard);
  }
}
