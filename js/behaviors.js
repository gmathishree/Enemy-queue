(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});
  const B = EQ.BEHAVIORS;

  const PROMOTE_MAP = {
    scout: B.TRACK,
    charger: B.CHARGE,
    guard: B.TRACK,
    dual: B.TRACK,
    apex: B.APEX,
  };

  const MUTATE_MAP = {
    scout: B.FRENZY,
    charger: B.SEEK_DASH,
    guard: B.FRENZY,
    dual: B.OVERCLOCK,
    apex: B.BARRAGE,
  };

  const CALM_DEFAULT_MAP = {
    scout: B.PATROL,
    charger: B.GUARD,
    guard: B.SHIELDED,
    dual: B.PATROL,
    apex: B.SHIELDED,
  };

  function getInitialBehavior(type, isHead) {
    if (isHead) return PROMOTE_MAP[type] || B.TRACK;
    return CALM_DEFAULT_MAP[type] || B.GUARD;
  }

  function getPromotedBehavior(type, isMutated) {
    if (isMutated) return MUTATE_MAP[type] || B.FRENZY;
    return PROMOTE_MAP[type] || B.TRACK;
  }

  function getMutatedBehavior(type) {
    return MUTATE_MAP[type] || B.FRENZY;
  }

  function getMeta(behavior) {
    return EQ.BEHAVIOR_META[behavior] || { label: behavior, color: "#8ea3c7", tier: "calm" };
  }

  function applyOrbitPatrol(enemy, dt, speedScale) {
    const t = enemy.age * (0.9 * speedScale) + enemy.phaseOffset;
    const targetX = enemy.anchorX + Math.cos(t) * enemy.patrolRadius;
    const targetY = enemy.anchorY + Math.sin(t * 1.4) * (enemy.patrolRadius * 0.58);
    const dir = EQ.utils.normalize(targetX - enemy.x, targetY - enemy.y);
    const speed = enemy.baseSpeed * speedScale;
    enemy.vx = EQ.utils.lerp(enemy.vx, dir.x * speed, Math.min(1, dt * 6));
    enemy.vy = EQ.utils.lerp(enemy.vy, dir.y * speed, Math.min(1, dt * 6));
  }

  function applyStrafeToward(enemy, player, dt, desiredDist, speedScale) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    const radial = dist > desiredDist + 35 ? 1 : dist < desiredDist - 35 ? -0.7 : 0;
    const strafeSign = enemy.strafeDir;
    const tx = nx * radial - ny * strafeSign * 0.72;
    const ty = ny * radial + nx * strafeSign * 0.72;
    const dir = EQ.utils.normalize(tx, ty);
    const speed = enemy.baseSpeed * speedScale;
    enemy.vx = EQ.utils.lerp(enemy.vx, dir.x * speed, Math.min(1, dt * 5.5));
    enemy.vy = EQ.utils.lerp(enemy.vy, dir.y * speed, Math.min(1, dt * 5.5));
  }

  function updateBehavior(enemy, dt, player, projectiles) {
    const behavior = enemy.behavior;
    const angleToPlayer = EQ.utils.angleBetween(enemy.x, enemy.y, player.x, player.y);
    enemy.aimAngle = EQ.utils.lerpAngle(enemy.aimAngle, angleToPlayer, Math.min(1, dt * 7.5));
    enemy.fireTimer = Math.max(0, enemy.fireTimer - dt);
    enemy.telegraph = 0;

    if (behavior === B.GUARD || behavior === B.SHIELDED) {
      applyOrbitPatrol(enemy, dt, behavior === B.SHIELDED ? 0.52 : 0.65);
      // Calm queued units rarely fire single slow bolts so the player reads HEAD priority clearly.
      if (enemy.fireTimer <= 0 && enemy.canCalmFire) {
        enemy.fireTimer = enemy.fireInterval * 1.9;
        projectiles.spawnEnemyShot(
          enemy.x + Math.cos(angleToPlayer) * (enemy.radius + 4),
          enemy.y + Math.sin(angleToPlayer) * (enemy.radius + 4),
          angleToPlayer,
          enemy.projectileSpeed * 0.78,
          { color: "#7ba7ff", radius: 5.2 }
        );
      }
      return;
    }

    if (behavior === B.PATROL) {
      applyOrbitPatrol(enemy, dt, 0.92);
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = enemy.fireInterval * 1.45;
        projectiles.spawnEnemyShot(
          enemy.x + Math.cos(angleToPlayer) * (enemy.radius + 4),
          enemy.y + Math.sin(angleToPlayer) * (enemy.radius + 4),
          angleToPlayer,
          enemy.projectileSpeed * 0.85,
          { color: "#6aa8ff", radius: 5.5 }
        );
        if (EQ.audio) EQ.audio.playEnemyShoot();
      }
      return;
    }

    if (behavior === B.TRACK) {
      applyStrafeToward(enemy, player, dt, 240, 1.05);
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = enemy.fireInterval * 0.95;
        const spreadCount = enemy.type === "dual" ? 2 : 1;
        projectiles.spawnSpread(
          enemy.x + Math.cos(angleToPlayer) * (enemy.radius + 6),
          enemy.y + Math.sin(angleToPlayer) * (enemy.radius + 6),
          angleToPlayer,
          spreadCount,
          0.22,
          enemy.projectileSpeed,
          { color: EQ.COLORS.cyan, radius: 6 }
        );
        if (EQ.audio) EQ.audio.playEnemyShoot();
      }
      return;
    }

    if (behavior === B.CHARGE || behavior === B.SEEK_DASH) {
      const isSeek = behavior === B.SEEK_DASH;
      const spec = EQ.ENEMY_TYPES.charger;
      const windupDur = isSeek ? spec.windup * 0.78 : spec.windup;
      const dashSpeed = isSeek ? spec.dashSpeed * 1.28 : spec.dashSpeed;
      const cooldown = isSeek ? spec.dashCooldown * 0.62 : spec.dashCooldown;

      if (enemy.dashState === "idle") {
        applyStrafeToward(enemy, player, dt, 220, isSeek ? 1.25 : 0.95);
        enemy.dashStateTimer -= dt;
        if (enemy.dashStateTimer <= 0) {
          enemy.dashState = "windup";
          enemy.dashStateTimer = windupDur;
          enemy.dashTargetAngle = angleToPlayer;
        }
      } else if (enemy.dashState === "windup") {
        enemy.vx *= Math.exp(-8 * dt);
        enemy.vy *= Math.exp(-8 * dt);
        if (isSeek) {
          enemy.dashTargetAngle = EQ.utils.lerpAngle(enemy.dashTargetAngle, angleToPlayer, Math.min(1, dt * 6));
        }
        enemy.aimAngle = enemy.dashTargetAngle;
        enemy.telegraph = 1 - EQ.utils.clamp(enemy.dashStateTimer / windupDur, 0, 1);
        enemy.dashStateTimer -= dt;
        if (enemy.dashStateTimer <= 0) {
          enemy.dashState = "dashing";
          enemy.dashStateTimer = spec.dashDuration;
          enemy.vx = Math.cos(enemy.dashTargetAngle) * dashSpeed;
          enemy.vy = Math.sin(enemy.dashTargetAngle) * dashSpeed;
          if (EQ.audio) EQ.audio.playDash();
        }
      } else if (enemy.dashState === "dashing") {
        enemy.aimAngle = enemy.dashTargetAngle;
        enemy.dashStateTimer -= dt;
        if (enemy.dashStateTimer <= 0) {
          enemy.dashState = "idle";
          enemy.dashStateTimer = cooldown;
          enemy.vx *= 0.3;
          enemy.vy *= 0.3;
          if (isSeek) {
            projectiles.spawnSpread(enemy.x, enemy.y, angleToPlayer, 3, 0.55, 290, {
              color: EQ.COLORS.crimson,
              kind: "needle",
              radius: 5.5,
            });
          }
        }
      }
      return;
    }

    if (behavior === B.FRENZY) {
      applyStrafeToward(enemy, player, dt, 195, 1.48);
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = Math.max(0.58, enemy.fireInterval * 0.56);
        projectiles.spawnSpread(
          enemy.x + Math.cos(angleToPlayer) * (enemy.radius + 6),
          enemy.y + Math.sin(angleToPlayer) * (enemy.radius + 6),
          angleToPlayer,
          3,
          0.38,
          enemy.projectileSpeed * 1.18,
          { color: EQ.COLORS.crimson, kind: "needle", radius: 5.8 }
        );
        if (EQ.audio) EQ.audio.playEnemyShoot();
      }
      return;
    }

    if (behavior === B.OVERCLOCK) {
      applyStrafeToward(enemy, player, dt, 175, 1.55);
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = 0.62;
        projectiles.spawnSpread(
          enemy.x + Math.cos(angleToPlayer) * (enemy.radius + 6),
          enemy.y + Math.sin(angleToPlayer) * (enemy.radius + 6),
          angleToPlayer,
          4,
          0.54,
          enemy.projectileSpeed * 1.22,
          { color: "#ff5c8a", kind: "needle", radius: 6 }
        );
        if (EQ.audio) EQ.audio.playEnemyShoot();
      }
      return;
    }

    if (behavior === B.APEX || behavior === B.BARRAGE) {
      const isBarrage = behavior === B.BARRAGE;
      applyStrafeToward(enemy, player, dt, 260, isBarrage ? 1.32 : 0.95);
      enemy.spinAngle += dt * (isBarrage ? 3.2 : 1.7);
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = isBarrage ? 0.66 : 1.05;
        const ringCount = isBarrage ? 8 : 6;
        for (let i = 0; i < ringCount; i++) {
          const a = enemy.spinAngle + (Math.PI * 2 * i) / ringCount;
          projectiles.spawnEnemyShot(
            enemy.x + Math.cos(a) * (enemy.radius + 4),
            enemy.y + Math.sin(a) * (enemy.radius + 4),
            a,
            enemy.projectileSpeed * (isBarrage ? 1.02 : 0.86),
            {
              color: isBarrage ? EQ.COLORS.crimson : EQ.COLORS.amber,
              radius: 6.2,
            }
          );
        }
        // Aimed center pressure shot
        projectiles.spawnEnemyShot(
          enemy.x + Math.cos(angleToPlayer) * (enemy.radius + 6),
          enemy.y + Math.sin(angleToPlayer) * (enemy.radius + 6),
          angleToPlayer,
          enemy.projectileSpeed * (isBarrage ? 1.24 : 1.05),
          { color: EQ.COLORS.white, kind: "needle", radius: 6.2 }
        );
        if (EQ.audio) EQ.audio.playEnemyShoot();
      }
    }
  }

  EQ.behaviors = {
    getInitialBehavior: getInitialBehavior,
    getPromotedBehavior: getPromotedBehavior,
    getMutatedBehavior: getMutatedBehavior,
    getMeta: getMeta,
    updateBehavior: updateBehavior,
  };
})(typeof window !== "undefined" ? window : globalThis);
