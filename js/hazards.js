(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class HazardsManager {
    constructor() {
      this.obstacles = [];
      this.lasers = [];
      this.railDrones = [];
      this.pulseMines = [];
    }

    load(level) {
      this.obstacles = (level.obstacles || []).map((o) => ({
        x: o.x,
        y: o.y,
        w: o.w,
        h: o.h,
        label: o.label || "",
      }));

      this.lasers = (level.lasers || []).map((l) => ({
        x1: l.x1,
        y1: l.y1,
        x2: l.x2,
        y2: l.y2,
        cycle: l.cycle || 4.6,
        warnTime: l.warnTime || 1.15,
        activeTime: l.activeTime || 1.25,
        timer: l.offset || 0,
        state: "idle",
        prevState: "idle",
        width: l.width || 9,
      }));

      this.railDrones = (level.railDrones || []).map((d) => ({
        x1: d.x1,
        y1: d.y1,
        x2: d.x2,
        y2: d.y2,
        speed: d.speed || 0.72,
        phase: d.phase || 0,
        radius: d.radius || 15,
        x: d.x1,
        y: d.y1,
        spin: 0,
      }));

      this.pulseMines = (level.pulseMines || []).map((m) => ({
        x: m.x,
        y: m.y,
        maxRadius: m.maxRadius || 115,
        cycle: m.cycle || 4.4,
        warnTime: m.warnTime || 1.2,
        pulseTime: m.pulseTime || 0.55,
        timer: m.offset || 0,
        state: "idle",
        prevState: "idle",
        currentRadius: 0,
      }));
    }

    reset() {
      this.obstacles = [];
      this.lasers = [];
      this.railDrones = [];
      this.pulseMines = [];
    }

    update(dt) {
      // Update sweeping laser gates
      for (let i = 0; i < this.lasers.length; i++) {
        const l = this.lasers[i];
        l.timer = (l.timer + dt) % l.cycle;
        l.prevState = l.state;
        const idleEnd = l.cycle - l.warnTime - l.activeTime;
        if (l.timer < idleEnd) {
          l.state = "idle";
        } else if (l.timer < idleEnd + l.warnTime) {
          l.state = "warn";
          if (l.prevState !== "warn" && EQ.audio) EQ.audio.playLaserCharge();
        } else {
          l.state = "active";
          if (l.prevState !== "active" && EQ.audio) EQ.audio.playLaserFire();
        }
      }

      // Update moving rail drones
      for (let i = 0; i < this.railDrones.length; i++) {
        const d = this.railDrones[i];
        d.phase += dt * d.speed;
        const t = 0.5 - 0.5 * Math.cos(d.phase);
        d.x = EQ.utils.lerp(d.x1, d.x2, t);
        d.y = EQ.utils.lerp(d.y1, d.y2, t);
        d.spin += dt * 4.5;
      }

      // Update pulse mines
      for (let i = 0; i < this.pulseMines.length; i++) {
        const m = this.pulseMines[i];
        m.timer = (m.timer + dt) % m.cycle;
        m.prevState = m.state;
        const idleEnd = m.cycle - m.warnTime - m.pulseTime;
        if (m.timer < idleEnd) {
          m.state = "idle";
          m.currentRadius = 0;
        } else if (m.timer < idleEnd + m.warnTime) {
          m.state = "warn";
          m.currentRadius = 0;
        } else {
          m.state = "pulse";
          if (m.prevState !== "pulse" && EQ.audio) EQ.audio.playMinePulse();
          const progress = (m.timer - idleEnd - m.warnTime) / m.pulseTime;
          m.currentRadius = progress * m.maxRadius;
        }
      }
    }

    checkPlayerHit(player) {
      if (!player.alive || player.isInvulnerable()) return false;

      // Lasers
      for (let i = 0; i < this.lasers.length; i++) {
        const l = this.lasers[i];
        if (l.state !== "active") continue;
        if (
          EQ.utils.segmentIntersectsCircle(
            l.x1,
            l.y1,
            l.x2,
            l.y2,
            player.x,
            player.y,
            player.radius + l.width * 0.42
          )
        ) {
          const midX = (l.x1 + l.x2) * 0.5;
          const midY = (l.y1 + l.y2) * 0.5;
          player.takeDamage(1, midX, midY);
          return true;
        }
      }

      // Rail drones
      for (let i = 0; i < this.railDrones.length; i++) {
        const d = this.railDrones[i];
        if (EQ.utils.circleIntersectsCircle(player.x, player.y, player.radius, d.x, d.y, d.radius - 1)) {
          player.takeDamage(1, d.x, d.y);
          return true;
        }
      }

      // Pulse mines (expanding damaging shock ring)
      for (let i = 0; i < this.pulseMines.length; i++) {
        const m = this.pulseMines[i];
        if (m.state !== "pulse") continue;
        const dist = EQ.utils.dist(player.x, player.y, m.x, m.y);
        if (Math.abs(dist - m.currentRadius) <= player.radius + 7) {
          player.takeDamage(1, m.x, m.y);
          return true;
        }
      }

      return false;
    }

    renderUnder(ctx, time) {
      // Draw rail tracks underneath units
      for (let i = 0; i < this.railDrones.length; i++) {
        const d = this.railDrones[i];
        ctx.save();
        ctx.strokeStyle = "rgba(120, 155, 220, 0.28)";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        ctx.lineTo(d.x2, d.y2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 176, 32, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        ctx.lineTo(d.x2, d.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#263a63";
        ctx.beginPath();
        ctx.arc(d.x1, d.y1, 5, 0, Math.PI * 2);
        ctx.arc(d.x2, d.y2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw pulse mines floor layer
      for (let i = 0; i < this.pulseMines.length; i++) {
        const m = this.pulseMines[i];
        ctx.save();
        const idleEnd = m.cycle - m.warnTime - m.pulseTime;

        if (m.state === "warn") {
          const prog = EQ.utils.clamp((m.timer - idleEnd) / m.warnTime, 0, 1);
          ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.crimson, 0.2 + prog * 0.45);
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.maxRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = EQ.utils.hexToRgba(EQ.COLORS.crimson, 0.08 * prog);
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.maxRadius * prog, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.state === "pulse") {
          ctx.strokeStyle = EQ.COLORS.crimson;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.currentRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#ffd6e0";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.currentRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Mine core node
        const pulseGlow = m.state === "warn" ? 0.55 + 0.45 * Math.sin(time * 22) : 0.35;
        ctx.fillStyle = "#19243d";
        ctx.strokeStyle = m.state === "idle" ? EQ.COLORS.amber : EQ.COLORS.crimson;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = EQ.utils.hexToRgba(
          m.state === "idle" ? EQ.COLORS.amber : EQ.COLORS.crimson,
          pulseGlow
        );
        ctx.beginPath();
        ctx.arc(m.x, m.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    render(ctx, time) {
      // Static cover obstacles
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
        ctx.beginPath();
        ctx.roundRect(o.x + 5, o.y + 6, o.w, o.h, 8);
        ctx.fill();

        const grad = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
        grad.addColorStop(0, "#1d2f54");
        grad.addColorStop(1, EQ.COLORS.obstacle);
        ctx.fillStyle = grad;
        ctx.strokeStyle = EQ.COLORS.obstacleEdge;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(o.x, o.y, o.w, o.h, 8);
        ctx.fill();
        ctx.stroke();

        // Top tactical highlight bevel
        ctx.strokeStyle = EQ.COLORS.obstacleHighlight;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(o.x + 10, o.y + 4);
        ctx.lineTo(o.x + o.w - 10, o.y + 4);
        ctx.stroke();

        // Corner bolts
        ctx.fillStyle = "rgba(130, 175, 255, 0.35)";
        ctx.fillRect(o.x + 7, o.y + 7, 3, 3);
        ctx.fillRect(o.x + o.w - 10, o.y + 7, 3, 3);
        ctx.fillRect(o.x + 7, o.y + o.h - 10, 3, 3);
        ctx.fillRect(o.x + o.w - 10, o.y + o.h - 10, 3, 3);

        if (o.label) {
          ctx.font = '700 10px "JetBrains Mono", Consolas, monospace';
          ctx.fillStyle = "rgba(160, 195, 255, 0.42)";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(o.label, o.x + o.w * 0.5, o.y + o.h * 0.5);
        }
        ctx.restore();
      }

      // Laser gates
      for (let i = 0; i < this.lasers.length; i++) {
        const l = this.lasers[i];
        ctx.save();
        if (l.state === "warn") {
          const blink = 0.35 + 0.5 * Math.abs(Math.sin(time * 20));
          ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.amber, blink);
          ctx.lineWidth = 2.4;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (l.state === "active") {
          ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.crimson, 0.35);
          ctx.lineWidth = l.width * 2.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();

          ctx.strokeStyle = EQ.COLORS.crimson;
          ctx.lineWidth = l.width;
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();

          ctx.strokeStyle = "#fff1f5";
          ctx.lineWidth = Math.max(2, l.width * 0.36);
          ctx.beginPath();
          ctx.moveTo(l.x1, l.y1);
          ctx.lineTo(l.x2, l.y2);
          ctx.stroke();
        }

        // Emitters
        const emitterColor =
          l.state === "active"
            ? EQ.COLORS.crimson
            : l.state === "warn"
              ? EQ.COLORS.amber
              : "#486599";
        [
          [l.x1, l.y1],
          [l.x2, l.y2],
        ].forEach(([ex, ey]) => {
          ctx.fillStyle = "#162442";
          ctx.strokeStyle = emitterColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = emitterColor;
          ctx.beginPath();
          ctx.arc(ex, ey, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      // Moving rail drones
      for (let i = 0; i < this.railDrones.length; i++) {
        const d = this.railDrones[i];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.spin);
        ctx.fillStyle = "#261425";
        ctx.strokeStyle = EQ.COLORS.crimson;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const teeth = 8;
        for (let k = 0; k < teeth * 2; k++) {
          const a = (Math.PI * k) / teeth;
          const r = k % 2 === 0 ? d.radius + 3 : d.radius - 4;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = EQ.COLORS.amber;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  EQ.hazards = new HazardsManager();
})(typeof window !== "undefined" ? window : globalThis);
