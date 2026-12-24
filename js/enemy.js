(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class Enemy {
    constructor(def) {
      const spec = EQ.ENEMY_TYPES[def.type] || EQ.ENEMY_TYPES.scout;
      this.id = def.id;
      this.type = def.type;
      this.rank = def.rank;
      this.label = def.label || String(def.rank);
      this.pairId = def.pairId || null;
      this.x = def.x;
      this.y = def.y;
      this.anchorX = def.x;
      this.anchorY = def.y;
      this.patrolRadius = def.patrolRadius !== undefined ? def.patrolRadius : 48;
      this.radius = def.radius || spec.radius;
      this.maxHp = def.maxHp || spec.maxHp;
      this.hp = this.maxHp;
      this.scoreValue = def.score || spec.score;
      this.baseSpeed = def.speed || spec.speed;
      this.fireInterval = def.fireInterval || spec.fireInterval || 1.6;
      this.projectileSpeed = def.projectileSpeed || spec.projectileSpeed || 280;
      this.canCalmFire = Boolean(def.canCalmFire);

      this.vx = 0;
      this.vy = 0;
      this.aimAngle = Math.PI / 2;
      this.spinAngle = Math.random() * Math.PI * 2;
      this.phaseOffset = Math.random() * Math.PI * 2;
      this.strafeDir = Math.random() < 0.5 ? -1 : 1;
      this.age = 0;
      this.fireTimer = 0.7 + Math.random() * 0.8;
      this.hitFlash = 0;
      this.mutationFlash = 0;
      this.promoteFlash = 0;
      this.telegraph = 0;

      this.dashState = "idle";
      this.dashStateTimer = 1.2 + Math.random() * 0.6;
      this.dashTargetAngle = 0;

      this.isHead = Boolean(def.isHead);
      this.mutated = false;
      this.shielded = def.shielded !== undefined ? def.shielded : this.type === "guard" && !this.isHead;
      this.behavior =
        def.initialBehavior || EQ.behaviors.getInitialBehavior(this.type, this.isHead);
      this.alive = true;
      this.syncCountdown = 0;
      this.syncMaxWindow = EQ.QUEUE.DUAL_SYNC_WINDOW;
    }

    promote(isMutatedKeep) {
      this.isHead = true;
      this.shielded = false;
      this.promoteFlash = 0.75;
      if (!isMutatedKeep && !this.mutated) {
        this.behavior = EQ.behaviors.getPromotedBehavior(this.type, false);
        this.fireTimer = Math.min(this.fireTimer, 0.55);
      } else {
        this.behavior = EQ.behaviors.getMutatedBehavior(this.type);
        this.fireTimer = Math.min(this.fireTimer, 0.35);
      }
      if (this.type === "charger") {
        this.dashState = "idle";
        this.dashStateTimer = Math.min(this.dashStateTimer, 0.9);
      }
    }

    mutate() {
      this.mutated = true;
      this.mutationFlash = 0.9;
      this.behavior = EQ.behaviors.getMutatedBehavior(this.type);
      this.fireTimer = Math.min(this.fireTimer, 0.3);
      if (this.type === "charger") {
        this.dashState = "idle";
        this.dashStateTimer = Math.min(this.dashStateTimer, 0.45);
      }
      // Out-of-order breaks reinforce unshielded guards briefly
      if (!this.isHead && this.type === "guard") {
        this.shielded = true;
      }
    }

    takeDamage(amount) {
      if (!this.alive) return { killed: false, dmg: 0, resisted: false };
      let actual = amount;
      let resisted = false;
      if (this.shielded && !this.isHead) {
        actual = Math.max(0.35, amount * EQ.ENEMY_TYPES.guard.shieldReduction);
        resisted = true;
      }
      this.hp -= actual;
      this.hitFlash = 0.12;
      if (resisted && EQ.audio) EQ.audio.playShieldPing();
      else if (EQ.audio) EQ.audio.playHit();

      if (this.hp <= 0) {
        this.hp = 0;
        this.alive = false;
        return { killed: true, dmg: actual, resisted: resisted };
      }
      return { killed: false, dmg: actual, resisted: resisted };
    }

    update(dt, player, obstacles, projectiles) {
      if (!this.alive) return;
      this.age += dt;
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      this.mutationFlash = Math.max(0, this.mutationFlash - dt);
      this.promoteFlash = Math.max(0, this.promoteFlash - dt);

      EQ.behaviors.updateBehavior(this, dt, player, projectiles);

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (Array.isArray(obstacles)) {
        for (let i = 0; i < obstacles.length; i++) {
          if (EQ.utils.resolveCircleRect(this, obstacles[i]) && this.dashState === "dashing") {
            this.dashState = "idle";
            this.dashStateTimer = 1.1;
            this.vx *= -0.35;
            this.vy *= -0.35;
          }
        }
      }
      if (EQ.utils.clampToArena(this, EQ.ARENA) && this.dashState === "dashing") {
        this.dashState = "idle";
        this.dashStateTimer = 1.0;
        this.vx *= -0.35;
        this.vy *= -0.35;
      }
    }

    render(ctx, time) {
      if (!this.alive) return;

      const meta = EQ.behaviors.getMeta(this.behavior);
      const color = this.hitFlash > 0 ? EQ.COLORS.white : meta.color;

      ctx.save();
      ctx.translate(this.x, this.y);

      // Charger telegraph beam
      if (this.dashState === "windup" && this.telegraph > 0) {
        ctx.save();
        ctx.rotate(this.dashTargetAngle);
        const len = 185 + this.telegraph * 90;
        ctx.strokeStyle = EQ.utils.hexToRgba(
          this.mutated ? EQ.COLORS.crimson : EQ.COLORS.amber,
          0.35 + this.telegraph * 0.55
        );
        ctx.lineWidth = 3 + this.telegraph * 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(this.radius, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Sync window countdown ring (Level 2 dual target)
      if (this.syncCountdown > 0) {
        const ratio = EQ.utils.clamp(this.syncCountdown / this.syncMaxWindow, 0, 1);
        ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.amber, 0.25);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = ratio < 0.35 ? EQ.COLORS.crimson : EQ.COLORS.amber;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
      }

      // HEAD priority rotating reticle
      if (this.isHead) {
        const pulse = 1 + Math.sin(time * 7) * 0.08;
        ctx.save();
        ctx.rotate(time * 1.4);
        ctx.strokeStyle = this.mutated ? EQ.COLORS.crimson : EQ.COLORS.cyan;
        ctx.lineWidth = 2.2;
        const rr = (this.radius + 11) * pulse;
        for (let i = 0; i < 4; i++) {
          const a = (Math.PI / 2) * i;
          ctx.beginPath();
          ctx.arc(0, 0, rr, a - 0.32, a + 0.32);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Shielded halo
      if (this.shielded && !this.isHead) {
        ctx.save();
        ctx.rotate(-time * 0.9);
        ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.violet, 0.72);
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Mutation aura pulse
      if (this.mutated) {
        const mp = 0.25 + 0.16 * Math.sin(time * 10);
        ctx.fillStyle = EQ.utils.hexToRgba(EQ.COLORS.crimson, mp);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Transition flashes
      if (this.mutationFlash > 0) {
        ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.crimson, this.mutationFlash);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 12 + (1 - this.mutationFlash) * 24, 0, Math.PI * 2);
        ctx.stroke();
      } else if (this.promoteFlash > 0) {
        ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.cyan, this.promoteFlash);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 10 + (1 - this.promoteFlash) * 20, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Type-specific sprite body
      ctx.save();
      ctx.rotate(this.aimAngle);
      this._drawSpriteBody(ctx, color);
      ctx.restore();

      // HP arc beneath enemy
      const hpRatio = EQ.utils.clamp(this.hp / this.maxHp, 0, 1);
      if (hpRatio < 1 || this.isHead) {
        const r = this.radius + 4;
        ctx.strokeStyle = "rgba(8, 14, 28, 0.85)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r, Math.PI * 0.22, Math.PI * 0.78);
        ctx.stroke();
        ctx.strokeStyle = hpRatio > 0.5 ? EQ.COLORS.emerald : hpRatio > 0.25 ? EQ.COLORS.amber : EQ.COLORS.crimson;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, r, Math.PI * 0.22, Math.PI * 0.22 + Math.PI * 0.56 * hpRatio);
        ctx.stroke();
      }

      // Queue rank badge above enemy
      const badgeY = -this.radius - 17;
      const badgeFill = this.isHead
        ? this.mutated
          ? EQ.COLORS.crimson
          : EQ.COLORS.cyan
        : this.mutated
          ? "#7a1d39"
          : "#1d2c4d";
      const badgeTextColor = this.isHead && !this.mutated ? "#06101e" : "#ffffff";

      ctx.fillStyle = badgeFill;
      ctx.strokeStyle = this.isHead ? EQ.COLORS.white : EQ.utils.hexToRgba(meta.color, 0.85);
      ctx.lineWidth = 1.6;
      const bw = this.label.length > 1 ? 30 : 22;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, badgeY - 10, bw, 19, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 11px "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = badgeTextColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.label, 0, badgeY - 0.5);

      // Compact behavior state pill below enemy
      const pillY = this.radius + 17;
      ctx.font = '700 9.5px "JetBrains Mono", Consolas, monospace';
      const labelText = meta.label;
      const pw = Math.max(40, ctx.measureText(labelText).width + 12);
      ctx.fillStyle = "rgba(8, 13, 25, 0.88)";
      ctx.strokeStyle = EQ.utils.hexToRgba(meta.color, 0.72);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, pillY - 7.5, pw, 15, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = meta.color;
      ctx.fillText(labelText, 0, pillY + 0.5);

      ctx.restore();
    }

    _drawSpriteBody(ctx, color) {
      const r = this.radius;
      ctx.fillStyle = "#121e38";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;

      if (this.type === "scout") {
        // Sleek diamond drone
        ctx.beginPath();
        ctx.moveTo(r + 3, 0);
        ctx.lineTo(0, -r * 0.86);
        ctx.lineTo(-r * 0.9, 0);
        ctx.lineTo(0, r * 0.86);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(3, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.type === "charger") {
        // Aggressive arrowhead ram
        ctx.beginPath();
        ctx.moveTo(r + 5, 0);
        ctx.lineTo(-r * 0.65, -r * 0.95);
        ctx.lineTo(-r * 0.25, 0);
        ctx.lineTo(-r * 0.65, r * 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(r * 0.55, 0);
        ctx.lineTo(-3, -6);
        ctx.lineTo(-3, 6);
        ctx.closePath();
        ctx.fill();
      } else if (this.type === "guard") {
        // Heavy hexagonal bunker unit
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(2, -5, r * 0.72, 10);
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.type === "dual") {
        // Twin-core linked striker
        ctx.beginPath();
        ctx.roundRect(-r * 0.85, -r * 0.82, r * 1.7, r * 1.64, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(-4, -7, 4.5, 0, Math.PI * 2);
        ctx.arc(-4, 7, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(5, -3.5, r * 0.55, 7);
      } else {
        // Apex octagonal core
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI / 4) * i + this.spinAngle * 0.35;
          const rad = i % 2 === 0 ? r : r * 0.82;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#08101f";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  EQ.Enemy = Enemy;
})(typeof window !== "undefined" ? window : globalThis);
