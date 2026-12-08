// Classic 2010-2012 Frutiger Aero Canvas Visualizer

export class AeroVisualizer {
  constructor(compactCanvas, fullCanvas) {
    this.compactCanvas = compactCanvas;
    this.fullCanvas = fullCanvas;
    this.mode = "bars"; // "bars" | "wave" | "bubbles"
    this.bands = new Array(24).fill(0);
    this.peaks = new Array(24).fill(0);
    this.phase = 0;
    this.bubbles = Array.from({ length: 18 }, (_, i) => ({
      x: (i + 0.5) / 18,
      y: Math.random(),
      r: 8 + (i % 5) * 6,
      speed: 0.0015 + (i % 4) * 0.0007,
      band: i % 24,
    }));
  }

  setMode(mode) {
    this.mode = mode;
  }

  updateSpectrum(spectrum = [], isPlaying = false) {
    for (let i = 0; i < 24; i++) {
      const target = isPlaying ? (spectrum[i] ?? 0) : 0;
      this.bands[i] = this.bands[i] * 0.45 + target * 0.55;
      if (this.bands[i] >= this.peaks[i]) {
        this.peaks[i] = this.bands[i];
      } else {
        this.peaks[i] = Math.max(0, this.peaks[i] - 0.018);
      }
    }
    this.phase += isPlaying ? 0.065 : 0.015;
  }

  render(activeTab = "library", isMiniMode = false) {
    if (isMiniMode) return;
    if (activeTab === "library" && this.compactCanvas) {
      this._drawBars(this.compactCanvas, true);
    } else if (activeTab === "visualizer" && this.fullCanvas) {
      if (this.mode === "bars") this._drawBars(this.fullCanvas, false);
      else if (this.mode === "wave") this._drawWave(this.fullCanvas);
      else this._drawBubbles(this.fullCanvas);
    }
  }

  _drawBars(canvas, compact) {
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle horizon grid line
    const horizon = compact ? h * 0.84 : h * 0.72;
    ctx.strokeStyle = "rgba(180, 245, 255, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.stroke();

    const count = this.bands.length;
    const gap = compact ? 5 : 8;
    const barW = (w - gap * (count + 1)) / count;
    const maxBarH = horizon - (compact ? 14 : 28);

    for (let i = 0; i < count; i++) {
      const val = Math.max(0.03, this.bands[i]);
      const barH = val * maxBarH;
      const x = gap + i * (barW + gap);
      const y = horizon - barH;

      const grad = ctx.createLinearGradient(0, y, 0, horizon);
      grad.addColorStop(0, "#b2ff59");
      grad.addColorStop(0.45, "#00e5ff");
      grad.addColorStop(1, "#0077cc");

      ctx.fillStyle = grad;
      this._roundRect(ctx, x, y, barW, barH, compact ? 3 : 5);
      ctx.fill();

      // Glossy top highlight inside each bar
      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      this._roundRect(ctx, x + 1.5, y + 1.5, Math.max(2, barW * 0.35), Math.max(2, barH - 3), 2);
      ctx.fill();

      // Peak floating cap
      const peakY = horizon - this.peaks[i] * maxBarH - (compact ? 3 : 5);
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.fillRect(x, peakY, barW, compact ? 2 : 3);

      // Glass floor mirror reflection
      const reflH = barH * (compact ? 0.2 : 0.32);
      const reflGrad = ctx.createLinearGradient(0, horizon, 0, horizon + reflH);
      reflGrad.addColorStop(0, "rgba(0, 229, 255, 0.35)");
      reflGrad.addColorStop(1, "rgba(0, 229, 255, 0.0)");
      ctx.fillStyle = reflGrad;
      ctx.fillRect(x, horizon + 1, barW, reflH);
    }
  }

  _drawWave(canvas) {
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const drawRibbon = (offset, colorTop, colorBot, ampScale) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, colorTop);
      grad.addColorStop(1, colorBot);

      ctx.beginPath();
      const midY = h * 0.52;
      ctx.moveTo(0, midY);
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const bandIdx = Math.min(23, Math.floor(t * 24));
        const energy = this.bands[bandIdx];
        const y =
          midY +
          Math.sin(t * 8 + this.phase + offset) * (24 + energy * 115 * ampScale) +
          Math.cos(t * 15 - this.phase * 0.7) * (10 + energy * 35);
        ctx.lineTo(t * w, y);
      }
      ctx.lineWidth = 4;
      ctx.strokeStyle = grad;
      ctx.shadowColor = colorTop;
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    drawRibbon(0, "#76ff03", "#00e5ff", 1.0);
    drawRibbon(1.4, "#00e5ff", "#80d8ff", 0.78);
    drawRibbon(2.8, "#ffffff", "#b2ff59", 0.52);
  }

  _drawBubbles(canvas) {
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    for (const b of this.bubbles) {
      const energy = this.bands[b.band] ?? 0;
      b.y -= b.speed + energy * 0.012;
      if (b.y < -0.15) b.y = 1.15;

      const cx = b.x * w + Math.sin(this.phase + b.band) * 14;
      const cy = b.y * h;
      const radius = b.r + energy * 24;

      const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, radius * 0.1, cx, cy, radius);
      grad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      grad.addColorStop(0.55, "rgba(0, 229, 255, 0.48)");
      grad.addColorStop(1, "rgba(118, 255, 3, 0.16)");

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.stroke();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
