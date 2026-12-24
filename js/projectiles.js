(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class ProjectileManager {
    constructor() {
      this.items = [];
    }

    reset() {
      this.items.length = 0;
    }

    spawnPlayerShot(x, y, angle) {
      const speed = EQ.PLAYER.BULLET_SPEED;
      this.items.push({
        team: "player",
        kind: "bolt",
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle: angle,
        radius: EQ.PLAYER.BULLET_RADIUS,
        damage: EQ.PLAYER.BULLET_DAMAGE,
        color: EQ.COLORS.cyan,
        life: 1.8,
      });
    }

    spawnEnemyShot(x, y, angle, speed, options) {
      const opts = options || {};
      this.items.push({
        team: "enemy",
        kind: opts.kind || "orb",
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle: angle,
        radius: opts.radius || 6,
        damage: opts.damage || 1,
        color: opts.color || EQ.COLORS.amber,
        life: opts.life || 4.0,
      });
    }

    spawnSpread(x, y, baseAngle, count, spreadRad, speed, options) {
      if (count <= 1) {
        this.spawnEnemyShot(x, y, baseAngle, speed, options);
        return;
      }
      for (let i = 0; i < count; i++) {
        const offset = (i / (count - 1) - 0.5) * spreadRad;
        this.spawnEnemyShot(x, y, baseAngle + offset, speed, options);
      }
    }

    update(dt, obstacles) {
      const W = EQ.ARENA.WIDTH;
      const H = EQ.ARENA.HEIGHT;
      const wall = EQ.ARENA.WALL_THICKNESS;

      for (let i = this.items.length - 1; i >= 0; i--) {
        const p = this.items[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.items.splice(i, 1);
          continue;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Arena perimeter check
        if (
          p.x - p.radius < wall ||
          p.x + p.radius > W - wall ||
          p.y - p.radius < wall ||
          p.y + p.radius > H - wall
        ) {
          if (EQ.effects) {
            EQ.effects.spawnSpark(p.x, p.y, -p.vx, -p.vy, p.color, 4);
          }
          this.items.splice(i, 1);
          continue;
        }

        // Static obstacles check
        let blocked = false;
        if (Array.isArray(obstacles)) {
          for (let j = 0; j < obstacles.length; j++) {
            const obs = obstacles[j];
            if (EQ.utils.circleIntersectsRect(p.x, p.y, p.radius, obs)) {
              if (EQ.effects) {
                EQ.effects.spawnSpark(p.x, p.y, -p.vx, -p.vy, p.color, 5);
              }
              blocked = true;
              break;
            }
          }
        }
        if (blocked) {
          this.items.splice(i, 1);
        }
      }
    }

    render(ctx) {
      for (let i = 0; i < this.items.length; i++) {
        const p = this.items[i];
        ctx.save();
        if (p.team === "player") {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = EQ.utils.hexToRgba(p.color, 0.32);
          ctx.beginPath();
          ctx.roundRect(-14, -4, 20, 8, 4);
          ctx.fill();
          ctx.fillStyle = EQ.COLORS.white;
          ctx.beginPath();
          ctx.roundRect(-7, -2.5, 14, 5, 2.5);
          ctx.fill();
        } else if (p.kind === "needle") {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = EQ.utils.hexToRgba(p.color, 0.4);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.radius * 2.1, p.radius * 0.9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(p.radius * 1.9, 0);
          ctx.lineTo(-p.radius * 1.2, -p.radius * 0.7);
          ctx.lineTo(-p.radius * 1.2, p.radius * 0.7);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = EQ.utils.hexToRgba(p.color, 0.32);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius + 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff5f7";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  EQ.projectiles = new ProjectileManager();
})(typeof window !== "undefined" ? window : globalThis);
