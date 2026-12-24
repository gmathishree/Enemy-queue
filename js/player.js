(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class Player {
    constructor(x, y) {
      this.radius = EQ.PLAYER.RADIUS;
      this.maxHp = EQ.PLAYER.MAX_HP;
      this.reset(x, y);
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.aimAngle = -Math.PI / 2;
      this.hp = this.maxHp;
      this.fireTimer = 0;
      this.muzzleFlash = 0;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashDirX = 0;
      this.dashDirY = -1;
      this.afterimageTimer = 0;
      this.invulnTimer = 0.5;
      this.hurtFlash = 0;
      this.alive = true;
    }

    isDashing() {
      return this.dashTimer > 0;
    }

    isInvulnerable() {
      return this.invulnTimer > 0 || this.dashTimer > 0;
    }

    getDashReadyRatio() {
      if (this.dashCooldown <= 0) return 1;
      return 1 - EQ.utils.clamp(this.dashCooldown / EQ.PLAYER.DASH_COOLDOWN, 0, 1);
    }

    update(dt, input, obstacles, onShoot) {
      if (!this.alive) return;

      this.fireTimer = Math.max(0, this.fireTimer - dt);
      this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);

      const move = input.getMoveVector();
      const targetAngle = EQ.utils.angleBetween(this.x, this.y, input.mouseX, input.mouseY);
      this.aimAngle = targetAngle;

      if (input.consumeDash() && this.dashCooldown <= 0 && this.dashTimer <= 0) {
        if (Math.hypot(move.x, move.y) > 0.1) {
          this.dashDirX = move.x;
          this.dashDirY = move.y;
        } else {
          this.dashDirX = Math.cos(this.aimAngle);
          this.dashDirY = Math.sin(this.aimAngle);
        }
        this.dashTimer = EQ.PLAYER.DASH_DURATION;
        this.dashCooldown = EQ.PLAYER.DASH_COOLDOWN;
        this.afterimageTimer = 0;
        if (EQ.audio) EQ.audio.playDash();
        if (EQ.effects) {
          EQ.effects.spawnRing(this.x, this.y, EQ.COLORS.cyan, 10, 42, 0.24, 2.5);
        }
      }

      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - dt);
        this.vx = this.dashDirX * EQ.PLAYER.DASH_SPEED;
        this.vy = this.dashDirY * EQ.PLAYER.DASH_SPEED;
        this.afterimageTimer -= dt;
        if (this.afterimageTimer <= 0) {
          this.afterimageTimer = 0.032;
          if (EQ.effects) {
            EQ.effects.spawnAfterimage(this.x, this.y, this.radius, this.aimAngle, EQ.COLORS.cyan);
          }
        }
      } else {
        const accel = EQ.PLAYER.ACCEL;
        const maxSpeed = EQ.PLAYER.SPEED;
        if (Math.hypot(move.x, move.y) > 0.05) {
          this.vx += move.x * accel * dt;
          this.vy += move.y * accel * dt;
          const spd = Math.hypot(this.vx, this.vy);
          if (spd > maxSpeed) {
            this.vx = (this.vx / spd) * maxSpeed;
            this.vy = (this.vy / spd) * maxSpeed;
          }
        } else {
          const spd = Math.hypot(this.vx, this.vy);
          const decel = EQ.PLAYER.FRICTION * dt;
          if (spd <= decel) {
            this.vx = 0;
            this.vy = 0;
          } else {
            this.vx -= (this.vx / spd) * decel;
            this.vy -= (this.vy / spd) * decel;
          }
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (Array.isArray(obstacles)) {
        for (let i = 0; i < obstacles.length; i++) {
          EQ.utils.resolveCircleRect(this, obstacles[i]);
        }
      }
      EQ.utils.clampToArena(this, EQ.ARENA);

      if (input.isFiring() && this.fireTimer <= 0) {
        this.fireTimer = EQ.PLAYER.FIRE_COOLDOWN;
        this.muzzleFlash = 0.065;
        const muzzleX = this.x + Math.cos(this.aimAngle) * (this.radius + 7);
        const muzzleY = this.y + Math.sin(this.aimAngle) * (this.radius + 7);
        if (typeof onShoot === "function") {
          onShoot(muzzleX, muzzleY, this.aimAngle);
        }
        if (EQ.audio) EQ.audio.playShoot();
      }
    }

    takeDamage(amount, sourceX, sourceY) {
      if (!this.alive || this.isInvulnerable()) return false;
      const dmg = Math.max(1, amount || 1);
      this.hp = Math.max(0, this.hp - dmg);
      this.invulnTimer = EQ.PLAYER.INVULN_TIME;
      this.hurtFlash = 0.25;

      if (sourceX !== undefined && sourceY !== undefined) {
        const push = EQ.utils.normalize(this.x - sourceX, this.y - sourceY);
        this.vx += push.x * 260;
        this.vy += push.y * 260;
      }

      if (EQ.audio) EQ.audio.playHurt();
      if (EQ.effects) {
        EQ.effects.addShake(9, 0.24);
        EQ.effects.addFlash(EQ.COLORS.crimson, 0.28);
        EQ.effects.spawnBurst(this.x, this.y, EQ.COLORS.crimson, 14, 90, 260, 4, 0.36);
        EQ.effects.spawnText(this.x, this.y - 24, "-" + dmg + " HP", EQ.COLORS.crimson, 1.05, 0.75);
      }

      if (this.hp <= 0) {
        this.alive = false;
      }
      return true;
    }

    render(ctx, time) {
      if (!this.alive) return;

      const blink = this.invulnTimer > 0 && !this.isDashing() && Math.floor(time * 18) % 2 === 0;
      ctx.save();
      ctx.translate(this.x, this.y);

      if (this.isDashing()) {
        ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.cyan, 0.8);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
      } else if (this.invulnTimer > 0) {
        ctx.strokeStyle = EQ.utils.hexToRgba(EQ.COLORS.emerald, 0.35);
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.rotate(this.aimAngle);
      if (blink) ctx.globalAlpha = 0.45;

      // Thruster glow
      const speedRatio = EQ.utils.clamp(Math.hypot(this.vx, this.vy) / EQ.PLAYER.SPEED, 0.15, 1.3);
      ctx.fillStyle = EQ.utils.hexToRgba(EQ.COLORS.cyan, 0.55);
      ctx.beginPath();
      ctx.moveTo(-this.radius * 0.55, -5);
      ctx.lineTo(-this.radius * (0.95 + speedRatio * 0.45) - Math.sin(time * 40) * 2, 0);
      ctx.lineTo(-this.radius * 0.55, 5);
      ctx.closePath();
      ctx.fill();

      // Chassis
      const bodyColor = this.hurtFlash > 0 ? EQ.COLORS.crimson : "#e8f6ff";
      const accentColor = this.hurtFlash > 0 ? "#ffd1dc" : EQ.COLORS.cyan;
      ctx.fillStyle = "#0e2240";
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(this.radius + 5, 0);
      ctx.lineTo(-this.radius * 0.65, -this.radius * 0.88);
      ctx.lineTo(-this.radius * 0.35, 0);
      ctx.lineTo(-this.radius * 0.65, this.radius * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner core
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(this.radius * 0.55, 0);
      ctx.lineTo(-this.radius * 0.2, -5.5);
      ctx.lineTo(-this.radius * 0.2, 5.5);
      ctx.closePath();
      ctx.fill();

      // Muzzle flash
      if (this.muzzleFlash > 0) {
        ctx.fillStyle = EQ.COLORS.white;
        ctx.beginPath();
        ctx.arc(this.radius + 8, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = EQ.utils.hexToRgba(EQ.COLORS.cyan, 0.7);
        ctx.beginPath();
        ctx.arc(this.radius + 10, 0, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  EQ.Player = Player;
})(typeof window !== "undefined" ? window : globalThis);
