// Reproductor por Enlace (Embed) sin credenciales para Spotify, Apple Music y SoundCloud

const EMBED_LAST_URL_KEY = "aeropod_last_embed_url_v1";

export function parseMediaEmbedUrl(rawUrl) {
  const input = (rawUrl || "").trim();
  if (!input) return null;

  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  // Spotify: https://open.spotify.com/(intl-xx/)?(track|album|playlist|episode|show)/ID
  if (host === "open.spotify.com" || host === "play.spotify.com") {
    const cleanPath = parsed.pathname.replace(/^\/intl-[a-z-]+/i, "");
    const match = cleanPath.match(/^\/(track|album|playlist|episode|show)\/([a-zA-Z0-9]+)/);
    if (match) {
      const [, kind, id] = match;
      return {
        provider: "Spotify",
        embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`,
        height: kind === "track" ? 152 : 352,
      };
    }
  }

  // Apple Music: https://music.apple.com/mx/album/... o /playlist/...
  if (host === "music.apple.com" || host === "embed.music.apple.com") {
    const isTrack = parsed.searchParams.has("i") || parsed.pathname.includes("/song/");
    return {
      provider: "Apple Music",
      embedUrl: `https://embed.music.apple.com${parsed.pathname}${parsed.search}`,
      height: isTrack ? 175 : 350,
    };
  }

  // SoundCloud: https://soundcloud.com/artist/track-or-set
  if (host === "soundcloud.com" || host.endsWith(".soundcloud.com")) {
    const encoded = encodeURIComponent(parsed.toString());
    return {
      provider: "SoundCloud",
      embedUrl: `https://w.soundcloud.com/player/?url=${encoded}&color=%2300b7ff&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=true`,
      height: 220,
    };
  }

  return null;
}

export class EmbedLinkPlayer {
  constructor() {
    this.lastUrl = localStorage.getItem(EMBED_LAST_URL_KEY) || "";
    this.currentEmbed = this.lastUrl ? parseMediaEmbedUrl(this.lastUrl) : null;
  }

  loadUrl(url) {
    const parsed = parseMediaEmbedUrl(url);
    if (!parsed) return { ok: false, error: "Enlace no reconocido. Usa un link público de Spotify, Apple Music o SoundCloud." };
    this.lastUrl = url.trim();
    this.currentEmbed = parsed;
    localStorage.setItem(EMBED_LAST_URL_KEY, this.lastUrl);
    return { ok: true, embed: parsed };
  }

  clear() {
    this.lastUrl = "";
    this.currentEmbed = null;
    localStorage.removeItem(EMBED_LAST_URL_KEY);
  }
}
