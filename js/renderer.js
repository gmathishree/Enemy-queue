(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class Renderer {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.dpr = 1;
    }

    init(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.resize();
    }

    resize() {
      if (!this.canvas || !this.ctx) return;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      const w = EQ.ARENA.WIDTH;
      const h = EQ.ARENA.HEIGHT;
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    beginFrame(shakeOffset) {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (shakeOffset && (shakeOffset.x || shakeOffset.y)) {
        ctx.translate(shakeOffset.x, shakeOffset.y);
      }
    }

    endFrame() {
      if (!this.ctx) return;
      this.ctx.restore();
    }

    drawBackground(time, level) {
      const ctx = this.ctx;
      const W = EQ.ARENA.WIDTH;
      const H = EQ.ARENA.HEIGHT;
      const wall = EQ.ARENA.WALL_THICKNESS;
      const grid = EQ.ARENA.GRID_SIZE;

      const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 60, W * 0.5, H * 0.5, W * 0.65);
      grad.addColorStop(0, "#101c3a");
      grad.addColorStop(0.6, EQ.COLORS.bgInner);
      grad.addColorStop(1, EQ.COLORS.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.beginPath();
      ctx.rect(wall, wall, W - wall * 2, H - wall * 2);
      ctx.clip();

      ctx.lineWidth = 1;
      for (let x = wall; x <= W - wall; x += grid) {
        ctx.strokeStyle = ((x - wall) / grid) % 4 === 0 ? EQ.COLORS.gridMajor : EQ.COLORS.gridLine;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, wall);
        ctx.lineTo(x + 0.5, H - wall);
        ctx.stroke();
      }
      for (let y = wall; y <= H - wall; y += grid) {
        ctx.strokeStyle = ((y - wall) / grid) % 4 === 0 ? EQ.COLORS.gridMajor : EQ.COLORS.gridLine;
        ctx.beginPath();
        ctx.moveTo(wall, y + 0.5);
        ctx.lineTo(W - wall, y + 0.5);
        ctx.stroke();
      }

      if (level && Array.isArray(level.stencils)) {
        this.drawStencils(level.stencils, time);
      }

      const scanY = ((time * 52) % (H + 80)) - 40;
      const scanGrad = ctx.createLinearGradient(0, scanY - 36, 0, scanY + 36);
      scanGrad.addColorStop(0, "rgba(56, 242, 255, 0)");
      scanGrad.addColorStop(0.5, "rgba(56, 242, 255, 0.035)");
      scanGrad.addColorStop(1, "rgba(56, 242, 255, 0)");
      ctx.fillStyle = scanGrad;
      ctx.fillRect(wall, scanY - 36, W - wall * 2, 72);

      ctx.restore();

      this.drawWalls(time, level ? level.accentColor || EQ.COLORS.cyan : EQ.COLORS.cyan);
    }

    drawStencils(stencils, time) {
      const ctx = this.ctx;
      for (let i = 0; i < stencils.length; i++) {
        const s = stencils[i];
        ctx.save();
        if (s.kind === "zone") {
          const pulse = 0.05 + 0.025 * Math.sin(time * 2.2 + i);
          ctx.fillStyle = EQ.utils.hexToRgba(s.color || EQ.COLORS.cyan, pulse);
          ctx.strokeStyle = EQ.utils.hexToRgba(s.color || EQ.COLORS.cyan, 0.24);
          ctx.lineWidth = 1.5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.roundRect(s.x, s.y, s.w, s.h, 12);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          if (s.label) {
            ctx.font = '700 13px "JetBrains Mono", Consolas, monospace';
            ctx.fillStyle = EQ.utils.hexToRgba(s.color || EQ.COLORS.cyan, 0.45);
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText(s.label, s.x + 12, s.y + 10);
          }
        } else if (s.kind === "arrow") {
          const color = s.color || EQ.COLORS.cyan;
          const alpha = 0.28 + 0.14 * Math.sin(time * 3.5);
          ctx.strokeStyle = EQ.utils.hexToRgba(color, alpha);
          ctx.fillStyle = EQ.utils.hexToRgba(color, alpha);
          ctx.lineWidth = 2.5;
          ctx.setLineDash([10, 8]);
          ctx.lineDashOffset = -time * 28;
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
          ctx.setLineDash([]);
          const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
          const headLen = 12;
          ctx.beginPath();
          ctx.moveTo(s.x2, s.y2);
          ctx.lineTo(s.x2 - headLen * Math.cos(angle - 0.5), s.y2 - headLen * Math.sin(angle - 0.5));
          ctx.lineTo(s.x2 - headLen * Math.cos(angle + 0.5), s.y2 - headLen * Math.sin(angle + 0.5));
          ctx.closePath();
          ctx.fill();
        } else if (s.kind === "text") {
          ctx.font = (s.weight || "700") + " " + (s.size || 15) + 'px "JetBrains Mono", Consolas, monospace';
          ctx.fillStyle = EQ.utils.hexToRgba(s.color || "#8ea3c7", s.alpha || 0.34);
          ctx.textAlign = s.align || "center";
          ctx.textBaseline = "middle";
          ctx.fillText(s.text, s.x, s.y);
        }
        ctx.restore();
      }
    }

    drawWalls(time, accent) {
      const ctx = this.ctx;
      const W = EQ.ARENA.WIDTH;
      const H = EQ.ARENA.HEIGHT;
      const wall = EQ.ARENA.WALL_THICKNESS;

      ctx.fillStyle = EQ.COLORS.wall;
      ctx.fillRect(0, 0, W, wall);
      ctx.fillRect(0, H - wall, W, wall);
      ctx.fillRect(0, 0, wall, H);
      ctx.fillRect(W - wall, 0, wall, H);

      ctx.strokeStyle = EQ.COLORS.wallEdge;
      ctx.lineWidth = 2;
      ctx.strokeRect(wall + 0.5, wall + 0.5, W - wall * 2 - 1, H - wall * 2 - 1);

      const corners = [
        [wall, wall, 1, 1],
        [W - wall, wall, -1, 1],
        [wall, H - wall, 1, -1],
        [W - wall, H - wall, -1, -1],
      ];
      const glow = 0.55 + 0.25 * Math.sin(time * 2.5);
      ctx.strokeStyle = EQ.utils.hexToRgba(accent, glow);
      ctx.lineWidth = 3;
      for (let i = 0; i < corners.length; i++) {
        const [cx, cy, dx, dy] = corners[i];
        ctx.beginPath();
        ctx.moveTo(cx + dx * 28, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * 28);
        ctx.stroke();
      }
    }

    drawCrosshair(x, y, firing, accent) {
      const ctx = this.ctx;
      const color = accent || EQ.COLORS.cyan;
      const spread = firing ? 13 : 9;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = EQ.utils.hexToRgba(color, firing ? 0.95 : 0.72);
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      ctx.arc(0, 0, firing ? 5 : 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-spread - 5, 0);
      ctx.lineTo(-spread + 2, 0);
      ctx.moveTo(spread - 2, 0);
      ctx.lineTo(spread + 5, 0);
      ctx.moveTo(0, -spread - 5);
      ctx.lineTo(0, -spread + 2);
      ctx.moveTo(0, spread - 2);
      ctx.lineTo(0, spread + 5);
      ctx.stroke();

      ctx.fillStyle = EQ.COLORS.white;
      ctx.beginPath();
      ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawVignette() {
      const ctx = this.ctx;
      const W = EQ.ARENA.WIDTH;
      const H = EQ.ARENA.HEIGHT;
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.36, W * 0.5, H * 0.5, W * 0.62);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(2,5,12,0.42)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }
  }

  EQ.renderer = new Renderer();
})(typeof window !== "undefined" ? window : globalThis);
