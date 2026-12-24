(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class EffectsManager {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.texts = [];
      this.afterimages = [];
      this.waves = [];
      this.shakeTime = 0;
      this.shakeDuration = 0.01;
      this.shakeIntensity = 0;
      this.hitstop = 0;
      this.flashAlpha = 0;
      this.flashColor = "#38f2ff";
    }

    reset() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.texts.length = 0;
      this.afterimages.length = 0;
      this.waves.length = 0;
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.hitstop = 0;
      this.flashAlpha = 0;
    }

    addHitstop(duration) {
      this.hitstop = Math.max(this.hitstop, duration);
    }

    addShake(intensity, duration) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeDuration = Math.max(duration || 0.16, 0.01);
      this.shakeTime = Math.max(this.shakeTime, this.shakeDuration);
    }

    addFlash(color, alpha) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha || 0.22);
    }

    spawnBurst(x, y, color, count, speedMin, speedMax, size, life) {
      const n = count || 12;
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
        const speed = EQ.utils.randRange(speedMin || 60, speedMax || 220);
        this.particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: EQ.utils.randRange((size || 3.5) * 0.55, (size || 3.5) * 1.25),
          color: color,
          life: EQ.utils.randRange((life || 0.45) * 0.65, life || 0.45),
          maxLife: life || 0.45,
          drag: 3.6,
        });
      }
    }

    spawnSpark(x, y, dirX, dirY, color, count) {
      const baseAngle = Math.atan2(dirY, dirX);
      const n = count || 5;
      for (let i = 0; i < n; i++) {
        const angle = baseAngle + (Math.random() - 0.5) * 1.1;
        const speed = EQ.utils.randRange(90, 240);
        this.particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: EQ.utils.randRange(1.8, 3.6),
          color: color,
          life: EQ.utils.randRange(0.14, 0.28),
          maxLife: 0.28,
          drag: 4.5,
        });
      }
    }

    spawnRing(x, y, color, startR, endR, duration, lineWidth) {
      this.rings.push({
        x: x,
        y: y,
        color: color,
        startR: startR || 10,
        endR: endR || 80,
        life: duration || 0.4,
        maxLife: duration || 0.4,
        lineWidth: lineWidth || 3,
      });
    }

    spawnWave(x, y, color, duration) {
      this.waves.push({
        x: x,
        y: y,
        color: color,
        life: duration || 0.65,
        maxLife: duration || 0.65,
      });
    }

    spawnText(x, y, text, color, scale, duration) {
      this.texts.push({
        x: x,
        y: y,
        vy: -48,
        text: text,
        color: color || "#eaf2ff",
        scale: scale || 1,
        life: duration || 0.95,
        maxLife: duration || 0.95,
      });
    }

    spawnAfterimage(x, y, radius, angle, color) {
      this.afterimages.push({
        x: x,
        y: y,
        radius: radius,
        angle: angle,
        color: color || "#38f2ff",
        life: 0.22,
        maxLife: 0.22,
      });
    }

    consumeHitstop(dt) {
      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        return true;
      }
      return false;
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        w.life -= dt;
        if (w.life <= 0) this.waves.splice(i, 1);
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.life -= dt;
        if (t.life <= 0) {
          this.texts.splice(i, 1);
          continue;
        }
        t.y += t.vy * dt;
        t.vy *= Math.exp(-2.2 * dt);
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        const a = this.afterimages[i];
        a.life -= dt;
        if (a.life <= 0) this.afterimages.splice(i, 1);
      }

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }
      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.9);
      }
    }

    getShakeOffset() {
      if (this.shakeTime <= 0) return { x: 0, y: 0 };
      const ratio = this.shakeTime / this.shakeDuration;
      const mag = this.shakeIntensity * ratio;
      return {
        x: (Math.random() * 2 - 1) * mag,
        y: (Math.random() * 2 - 1) * mag,
      };
    }

    renderUnder(ctx) {
      for (let i = 0; i < this.waves.length; i++) {
        const w = this.waves[i];
        const progress = 1 - w.life / w.maxLife;
        const radius = progress * 1180;
        const alpha = (1 - progress) * 0.32;
        ctx.save();
        ctx.strokeStyle = EQ.utils.hexToRgba(w.color, alpha);
        ctx.lineWidth = 6 * (1 - progress) + 2;
        ctx.beginPath();
        ctx.arc(w.x, w.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < this.afterimages.length; i++) {
        const a = this.afterimages[i];
        const alpha = (a.life / a.maxLife) * 0.38;
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.fillStyle = EQ.utils.hexToRgba(a.color, alpha);
        ctx.beginPath();
        ctx.moveTo(a.radius * 1.15, 0);
        ctx.lineTo(-a.radius * 0.85, -a.radius * 0.72);
        ctx.lineTo(-a.radius * 0.5, 0);
        ctx.lineTo(-a.radius * 0.85, a.radius * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    renderOver(ctx) {
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        const t = 1 - r.life / r.maxLife;
        const eased = 1 - Math.pow(1 - t, 3);
        const radius = EQ.utils.lerp(r.startR, r.endR, eased);
        ctx.save();
        ctx.strokeStyle = EQ.utils.hexToRgba(r.color, (1 - t) * 0.85);
        ctx.lineWidth = r.lineWidth * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const alpha = EQ.utils.clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < this.texts.length; i++) {
        const t = this.texts[i];
        const ratio = t.life / t.maxLife;
        const alpha = ratio < 0.25 ? ratio / 0.25 : 1;
        const pop = ratio > 0.85 ? 1 + (ratio - 0.85) * 1.4 : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "800 " + Math.round(14 * t.scale * pop) + 'px "JetBrains Mono", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(6, 10, 20, 0.88)";
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      }

      if (this.flashAlpha > 0.005) {
        ctx.save();
        ctx.fillStyle = EQ.utils.hexToRgba(this.flashColor, this.flashAlpha);
        ctx.fillRect(0, 0, EQ.ARENA.WIDTH, EQ.ARENA.HEIGHT);
        ctx.restore();
      }
    }
  }

  EQ.effects = new EffectsManager();
})(typeof window !== "undefined" ? window : globalThis);
