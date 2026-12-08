import { integrationsApi, isTauriAvailable } from "../tauriBridge.js";

// Reemplaza este Client ID con el de tu app en Spotify Developer Dashboard
// (Redirect URI en Spotify Dashboard: http://127.0.0.1:1420/callback)
export const SPOTIFY_CLIENT_ID = "TU_CLIENT_ID_AQUI";
const SPOTIFY_REDIRECT_URI = "http://127.0.0.1:1420/callback";
const SPOTIFY_SCOPES = "user-read-private user-read-email user-read-playback-state user-modify-playback-state streaming";
const SPOTIFY_SESSION_KEY = "aeropod_spotify_session_v2";

function base64UrlEncode(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function generateRandomString(len = 64) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes).slice(0, len);
}

async function generateCodeChallenge(verifier) {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return base64UrlEncode(new Uint8Array(digest));
}

export class SpotifyPKCEService {
  constructor() {
    this.session = this._loadSession();
    this.busy = false;
    this.statusMessage = this.session
      ? `Conectado como ${this.session.profile?.display_name || "Spotify"}`
      : "Conecta tu cuenta en 1 clic usando OAuth 2.0 PKCE.";
  }

  get isConnected() {
    return Boolean(this.session?.accessToken);
  }

  _loadSession() {
    try {
      return JSON.parse(localStorage.getItem(SPOTIFY_SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  _saveSession(session) {
    this.session = session;
    if (session) {
      localStorage.setItem(SPOTIFY_SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SPOTIFY_SESSION_KEY);
    }
  }

  async login() {
    if (this.busy) return;
    if (!isTauriAvailable()) {
      this.statusMessage = "El servidor temporal OAuth en 127.0.0.1:1420 requiere ejecutar AeroPod con Tauri.";
      return;
    }

    this.busy = true;
    this.statusMessage =
      SPOTIFY_CLIENT_ID === "TU_CLIENT_ID_AQUI"
        ? "Abriendo navegador (recuerda configurar SPOTIFY_CLIENT_ID en src/js/streaming/spotify.js)..."
        : "Esperando autorización de Spotify en tu navegador...";

    try {
      const codeVerifier = generateRandomString(64);
      const codeChallenge = await generateCodeChallenge(codeVerifier);
      const state = generateRandomString(24);

      const params = new URLSearchParams({
        response_type: "code",
        client_id: SPOTIFY_CLIENT_ID,
        scope: SPOTIFY_SCOPES,
        redirect_uri: SPOTIFY_REDIRECT_URI,
        state,
        code_challenge_method: "S256",
        code_challenge: codeChallenge,
      });

      const authUrl = `https://accounts.spotify.com/authorize?${params.toString()}`;
      const callback = await integrationsApi.spotifyOAuthLoginFlow(authUrl);

      if (callback.error) {
        this.statusMessage = `Autorización cancelada: ${callback.error}`;
        return;
      }
      if (!callback.code || callback.state !== state) {
        this.statusMessage = "Respuesta OAuth inválida o estado no coincide.";
        return;
      }

      const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: callback.code,
          redirect_uri: SPOTIFY_REDIRECT_URI,
          client_id: SPOTIFY_CLIENT_ID,
          code_verifier: codeVerifier,
        }),
      });

      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        this.statusMessage = tokenData.error_description || "No se pudo intercambiar el token PKCE.";
        return;
      }

      const profileRes = await fetch("https://api.spotify.com/v1/me", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = profileRes.ok ? await profileRes.json() : null;

      this._saveSession({
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token || null,
        expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
        profile,
      });
      this.statusMessage = `Conectado como ${profile?.display_name || "Spotify"}`;
    } catch (err) {
      this.statusMessage = err?.message || String(err);
    } finally {
      this.busy = false;
    }
  }

  logout() {
    this._saveSession(null);
    this.statusMessage = "Sesión cerrada.";
  }
}
