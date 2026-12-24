(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});
  const S = EQ.STATES;

  class GameEngine {
    constructor() {
      this.state = S.TITLE;
      this.levelIndex = 0;
      this.currentLevel = null;
      this.player = null;
      this.rafId = 0;
      this.lastFrameTime = 0;
      this.elapsed = 0;
      this.gameOverReason = "hull";
      this.lastSummary = null;
      this._boundLoop = this._loop.bind(this);
    }

    init(canvas) {
      EQ.renderer.init(canvas);
      EQ.input.attach(canvas);

      EQ.hud.init({
        onMute: () => this.toggleMute(),
        onPause: () => this.togglePause(),
        onRestart: () => this.restartLevel(),
      });

      EQ.overlays.init({
        onStartLevel: (idx) => this.startLevel(idx, false),
        onResume: () => this.resume(),
        onRestart: () => this.restartLevel(),
        onNext: () => this.nextLevel(),
        onTitle: () => this.returnToTitle(),
      });

      EQ.input.on("restart", () => {
        if (this.state !== S.TITLE) this.restartLevel();
      });
      EQ.input.on("pause", () => {
        if (this.state === S.PLAYING || this.state === S.PAUSED) {
          this.togglePause();
        }
      });
      EQ.input.on("mute", () => this.toggleMute());
      EQ.input.on("level1", () => {
        if (this.state === S.TITLE) this.startLevel(0, false);
      });
      EQ.input.on("level2", () => {
        if (this.state === S.TITLE) this.startLevel(1, false);
      });
      EQ.input.on("confirm", () => {
        if (this.state === S.TITLE) this.startLevel(0, false);
        else if (this.state === S.LEVEL_CLEAR) this.nextLevel();
        else if (this.state === S.GAME_OVER) this.restartLevel();
        else if (this.state === S.VICTORY) this.startLevel(0, false);
      });

      this._loadPreviewLevel(0);
      this.state = S.TITLE;
      EQ.overlays.showTitle(EQ.scoring.bestScore);
      EQ.hud.setMuted(EQ.audio.muted);
      EQ.hud.setPaused(false);
      EQ.hud.update(this.currentLevel, this.player, EQ.queue.getSnapshot(), EQ.scoring);

      this.lastFrameTime = performance.now();
      this.rafId = global.requestAnimationFrame(this._boundLoop);
    }

    _loadPreviewLevel(index) {
      this.levelIndex = index;
      this.currentLevel = EQ.levelRegistry.getLevel(index);
      const enemies = EQ.levelRegistry.buildEnemies(this.currentLevel);
      EQ.queue.init(enemies);
      EQ.hazards.load(this.currentLevel);
      EQ.projectiles.reset();
      EQ.effects.reset();
      const sp = this.currentLevel.playerSpawn;
      this.player = new EQ.Player(sp.x, sp.y);
      EQ.scoring.startLevel(this.currentLevel.timeLimit, false);
    }

    startLevel(index, carryRunScore) {
      EQ.audio.unlock();
      this.levelIndex = EQ.utils.clamp(index, 0, EQ.levelRegistry.getCount() - 1);
      this.currentLevel = EQ.levelRegistry.getLevel(this.levelIndex);

      const enemies = EQ.levelRegistry.buildEnemies(this.currentLevel);
      EQ.queue.init(enemies);
      EQ.hazards.load(this.currentLevel);
      EQ.projectiles.reset();
      EQ.effects.reset();
      EQ.input.clearTransient();

      const sp = this.currentLevel.playerSpawn;
      if (!this.player) this.player = new EQ.Player(sp.x, sp.y);
      else this.player.reset(sp.x, sp.y);

      EQ.scoring.startLevel(this.currentLevel.timeLimit, Boolean(carryRunScore));
      this.gameOverReason = "hull";
      this.lastSummary = null;
      this.state = S.PLAYING;

      EQ.overlays.clear();
      EQ.hud.setPaused(false);
      EQ.hud.update(this.currentLevel, this.player, EQ.queue.getSnapshot(), EQ.scoring);

      EQ.effects.spawnWave(sp.x, sp.y, this.currentLevel.accentColor || EQ.COLORS.cyan, 0.55);
      EQ.effects.spawnText(
        EQ.ARENA.WIDTH * 0.5,
        EQ.ARENA.HEIGHT * 0.5 - 30,
        "LEVEL " + this.currentLevel.id + ": " + this.currentLevel.name.toUpperCase(),
        this.currentLevel.accentColor || EQ.COLORS.cyan,
        1.25,
        1.15
      );
    }

    restartLevel() {
      const carry = this.levelIndex > 0 && EQ.scoring.runScore > 0;
      this.startLevel(this.levelIndex, carry);
    }

    nextLevel() {
      if (this.levelIndex + 1 < EQ.levelRegistry.getCount()) {
        this.startLevel(this.levelIndex + 1, true);
      } else {
        this.startLevel(0, false);
      }
    }

    returnToTitle() {
      this._loadPreviewLevel(0);
      this.state = S.TITLE;
      EQ.hud.setPaused(false);
      EQ.overlays.showTitle(EQ.scoring.bestScore);
      EQ.hud.update(this.currentLevel, this.player, EQ.queue.getSnapshot(), EQ.scoring);
    }

    togglePause() {
      if (this.state === S.PLAYING) {
        this.state = S.PAUSED;
        EQ.hud.setPaused(true);
        EQ.overlays.showPause(this.currentLevel);
      } else if (this.state === S.PAUSED) {
        this.resume();
      }
    }

    resume() {
      if (this.state !== S.PAUSED) return;
      this.state = S.PLAYING;
      EQ.hud.setPaused(false);
      EQ.overlays.clear();
      this.lastFrameTime = performance.now();
    }

    toggleMute() {
      const muted = EQ.audio.toggleMute();
      EQ.hud.setMuted(muted);
    }

    _loop(now) {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0), EQ.GAME_DT_CAP);
      this.elapsed += dt;

      if (this.state === S.PLAYING) {
        this._updatePlaying(dt);
      } else if (this.state === S.TITLE) {
        this._updateTitleAmbient(dt);
      } else {
        EQ.effects.update(dt * 0.5);
      }

      this._render();
      this.rafId = global.requestAnimationFrame(this._boundLoop);
    }

    _updateTitleAmbient(dt) {
      EQ.hazards.update(dt * 0.65);
      EQ.effects.update(dt);
      const enemies = EQ.queue.getAlive();
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        e.age += dt;
        e.spinAngle += dt * 0.8;
        const t = e.age * 0.55 + e.phaseOffset;
        e.x = e.anchorX + Math.cos(t) * (e.patrolRadius * 0.45);
        e.y = e.anchorY + Math.sin(t * 1.2) * (e.patrolRadius * 0.3);
      }
    }

    _updatePlaying(dt) {
      EQ.effects.update(dt);
      if (EQ.effects.consumeHitstop(dt)) {
        EQ.hud.update(this.currentLevel, this.player, EQ.queue.getSnapshot(), EQ.scoring);
        return;
      }

      const obstacles = EQ.hazards.obstacles;

      // Countdown level timer
      const timedOut = EQ.scoring.tickTimer(dt);
      if (timedOut) {
        this._triggerGameOver("timeout");
        return;
      }

      // Player movement & firing
      this.player.update(dt, EQ.input, obstacles, (mx, my, angle) => {
        EQ.projectiles.spawnPlayerShot(mx, my, angle);
      });

      // Dynamic hazards
      EQ.hazards.update(dt);

      // Queue dual-sync timer
      const queueTickEvent = EQ.queue.update(dt);
      if (queueTickEvent && queueTickEvent.kind === "dual_miss") {
        const delta = EQ.scoring.registerQueueEvent(queueTickEvent, 0);
        this._applyQueueEventFX(queueTickEvent, queueTickEvent.enemy, delta);
      }

      // Enemies
      const enemies = EQ.queue.enemies;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        e.update(dt, this.player, obstacles, EQ.projectiles);
      }

      // Projectiles
      EQ.projectiles.update(dt, obstacles);

      // Collisions
      this._resolveProjectileCollisions();
      this._resolvePlayerBodyCollisions();
      EQ.hazards.checkPlayerHit(this.player);

      // Check defeat
      if (!this.player.alive) {
        this._triggerGameOver("hull");
        return;
      }

      // Check clear
      if (EQ.queue.isAllCleared()) {
        this._triggerLevelClear();
        return;
      }

      EQ.hud.update(this.currentLevel, this.player, EQ.queue.getSnapshot(), EQ.scoring);
    }

    _resolveProjectileCollisions() {
      const items = EQ.projectiles.items;
      const enemies = EQ.queue.enemies;

      for (let i = items.length - 1; i >= 0; i--) {
        const p = items[i];
        if (p.team === "player") {
          let hit = false;
          for (let j = 0; j < enemies.length; j++) {
            const e = enemies[j];
            if (!e.alive) continue;
            if (EQ.utils.circleIntersectsCircle(p.x, p.y, p.radius, e.x, e.y, e.radius)) {
              const res = e.takeDamage(p.damage);
              hit = true;
              if (res.resisted) {
                EQ.effects.spawnSpark(p.x, p.y, -p.vx, -p.vy, EQ.COLORS.violet, 6);
                if (Math.random() < 0.25) {
                  EQ.effects.spawnText(e.x, e.y - e.radius - 28, "SHIELD", EQ.COLORS.violet, 0.78, 0.5);
                }
              } else {
                EQ.effects.spawnSpark(p.x, p.y, -p.vx, -p.vy, EQ.COLORS.cyan, 5);
                EQ.effects.addHitstop(EQ.QUEUE.HITSTOP_HIT);
              }

              if (res.killed) {
                const ev = EQ.queue.handleDefeat(e);
                const scoreDelta = EQ.scoring.registerQueueEvent(ev, e.scoreValue);
                this._applyQueueEventFX(ev, e, scoreDelta);
              }
              break;
            }
          }
          if (hit) items.splice(i, 1);
        } else if (p.team === "enemy") {
          if (
            this.player.alive &&
            !this.player.isInvulnerable() &&
            EQ.utils.circleIntersectsCircle(
              p.x,
              p.y,
              p.radius,
              this.player.x,
              this.player.y,
              this.player.radius - 2
            )
          ) {
            this.player.takeDamage(p.damage, p.x, p.y);
            EQ.effects.spawnBurst(p.x, p.y, p.color, 8, 50, 160, 3, 0.25);
            items.splice(i, 1);
          }
        }
      }
    }

    _resolvePlayerBodyCollisions() {
      if (!this.player.alive || this.player.isInvulnerable()) return;
      const enemies = EQ.queue.enemies;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        if (
          EQ.utils.circleIntersectsCircle(
            this.player.x,
            this.player.y,
            this.player.radius,
            e.x,
            e.y,
            e.radius - 2
          )
        ) {
          this.player.takeDamage(1, e.x, e.y);
          break;
        }
      }
    }

    _applyQueueEventFX(event, enemy, scoreDelta) {
      if (!event || !enemy) return;

      if (event.kind === "sync") {
        EQ.audio.playSyncKill(EQ.scoring.combo);
        EQ.effects.addHitstop(EQ.QUEUE.HITSTOP_SYNC);
        EQ.effects.addShake(6, 0.16);
        EQ.effects.spawnBurst(enemy.x, enemy.y, EQ.COLORS.cyan, 18, 90, 290, 4.5, 0.5);
        EQ.effects.spawnRing(enemy.x, enemy.y, EQ.COLORS.cyan, 14, 96, 0.42, 3.5);
        EQ.effects.spawnText(enemy.x, enemy.y - 16, "SYNC +" + scoreDelta, EQ.COLORS.cyan, 1.08, 0.95);
      } else if (event.kind === "dual_start") {
        EQ.audio.playSyncKill(EQ.scoring.combo);
        EQ.effects.addHitstop(EQ.QUEUE.HITSTOP_SYNC);
        EQ.effects.addShake(6, 0.16);
        EQ.effects.spawnBurst(enemy.x, enemy.y, EQ.COLORS.amber, 18, 90, 280, 4.5, 0.5);
        EQ.effects.spawnRing(enemy.x, enemy.y, EQ.COLORS.amber, 14, 110, 0.48, 3.5);
        EQ.effects.spawnText(
          enemy.x,
          enemy.y - 16,
          "LINKED! +" + scoreDelta,
          EQ.COLORS.amber,
          1.08,
          0.95
        );
      } else if (event.kind === "dual_sync") {
        EQ.audio.playDualSync();
        EQ.effects.addHitstop(EQ.QUEUE.HITSTOP_SYNC + 0.02);
        EQ.effects.addShake(9, 0.24);
        EQ.effects.addFlash(EQ.COLORS.amber, 0.16);
        EQ.effects.spawnWave(enemy.x, enemy.y, EQ.COLORS.amber, EQ.QUEUE.SYNC_PULSE_DURATION);
        EQ.effects.spawnBurst(enemy.x, enemy.y, EQ.COLORS.emerald, 24, 110, 340, 5, 0.58);
        EQ.effects.spawnText(
          enemy.x,
          enemy.y - 22,
          "DUAL SYNC +" + scoreDelta,
          EQ.COLORS.emerald,
          1.25,
          1.15
        );
      } else if (event.kind === "desync" || event.kind === "dual_miss") {
        EQ.audio.playDesync();
        EQ.effects.addHitstop(EQ.QUEUE.HITSTOP_DESYNC);
        EQ.effects.addShake(11, 0.3);
        EQ.effects.addFlash(EQ.COLORS.crimson, 0.26);
        EQ.effects.spawnWave(enemy.x, enemy.y, EQ.COLORS.crimson, EQ.QUEUE.MUTATION_PULSE_DURATION);
        EQ.effects.spawnBurst(enemy.x, enemy.y, EQ.COLORS.crimson, 22, 100, 320, 4.5, 0.55);
        const label = event.kind === "dual_miss" ? "SYNC EXPIRED! MUTATE" : "MUTATED!";
        EQ.effects.spawnText(enemy.x, enemy.y - 20, label, EQ.COLORS.crimson, 1.2, 1.1);
      }
    }

    _triggerLevelClear() {
      const summary = EQ.scoring.finalizeLevelClear();
      this.lastSummary = summary;
      EQ.audio.playWin();
      EQ.hud.update(this.currentLevel, this.player, EQ.queue.getSnapshot(), EQ.scoring);

      if (this.levelIndex + 1 < EQ.levelRegistry.getCount()) {
        this.state = S.LEVEL_CLEAR;
        EQ.overlays.showLevelClear(this.currentLevel, summary);
      } else {
        this.state = S.VICTORY;
        EQ.overlays.showVictory(summary, {
          syncKills: EQ.scoring.totalSyncKills,
          desyncKills: EQ.scoring.totalDesyncKills,
        });
      }
    }

    _triggerGameOver(reason) {
      this.gameOverReason = reason;
      this.state = S.GAME_OVER;
      EQ.audio.playLose();
      const snap = EQ.queue.getSnapshot();
      EQ.hud.update(this.currentLevel, this.player, snap, EQ.scoring);
      EQ.overlays.showGameOver(this.currentLevel, reason, EQ.scoring.score, snap);
    }

    _render() {
      const ctx = EQ.renderer.ctx;
      if (!ctx) return;

      const shake = this.state === S.PLAYING ? EQ.effects.getShakeOffset() : { x: 0, y: 0 };
      EQ.renderer.beginFrame(shake);

      EQ.renderer.drawBackground(this.elapsed, this.currentLevel);
      EQ.hazards.renderUnder(ctx, this.elapsed);
      EQ.queueVisuals.renderOrderTethers(ctx, EQ.queue, this.elapsed);
      EQ.effects.renderUnder(ctx);

      EQ.hazards.render(ctx, this.elapsed);

      const enemies = EQ.queue.enemies;
      for (let i = 0; i < enemies.length; i++) {
        enemies[i].render(ctx, this.elapsed);
      }

      if (this.player) {
        this.player.render(ctx, this.elapsed);
        if (this.state === S.PLAYING) {
          EQ.queueVisuals.renderHeadIndicator(ctx, this.player, EQ.queue, this.elapsed);
        }
      }

      EQ.projectiles.render(ctx);
      EQ.effects.renderOver(ctx);

      if (this.state === S.PLAYING) {
        EQ.queueVisuals.renderSyncTimerPill(ctx, EQ.queue);
        EQ.renderer.drawCrosshair(
          EQ.input.mouseX,
          EQ.input.mouseY,
          EQ.input.isFiring(),
          this.currentLevel ? this.currentLevel.accentColor : EQ.COLORS.cyan
        );
      }

      EQ.renderer.drawVignette();
      EQ.renderer.endFrame();
    }
  }

  EQ.GameEngine = GameEngine;
  EQ.game = new GameEngine();
})(typeof window !== "undefined" ? window : globalThis);
