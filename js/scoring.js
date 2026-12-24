(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class ScoringManager {
    constructor() {
      this.score = 0;
      this.runScore = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.timeRemaining = 60;
      this.timeLimit = 60;
      this.syncKills = 0;
      this.desyncKills = 0;
      this.dualSyncs = 0;
      this.bestScore = this._loadBest();
      this.totalSyncKills = 0;
      this.totalDesyncKills = 0;
    }

    _loadBest() {
      try {
        if (!global.localStorage) return 0;
        const raw = global.localStorage.getItem(EQ.SCORING.HIGH_SCORE_KEY);
        const val = parseInt(raw, 10);
        return Number.isFinite(val) && val > 0 ? val : 0;
      } catch (_err) {
        return 0;
      }
    }

    _saveBest(value) {
      try {
        if (!global.localStorage) return;
        global.localStorage.setItem(EQ.SCORING.HIGH_SCORE_KEY, String(Math.floor(value)));
      } catch (_err) {
        // Ignore storage errors (private mode / restricted environments)
      }
    }

    resetRun() {
      this.runScore = 0;
      this.totalSyncKills = 0;
      this.totalDesyncKills = 0;
    }

    startLevel(timeLimit, carryRunScore) {
      if (!carryRunScore) {
        this.resetRun();
      }
      this.score = carryRunScore ? this.runScore : 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.timeLimit = timeLimit;
      this.timeRemaining = timeLimit;
      this.syncKills = 0;
      this.desyncKills = 0;
      this.dualSyncs = 0;
    }

    tickTimer(dt) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      return this.timeRemaining <= 0;
    }

    registerQueueEvent(event, baseEnemyScore) {
      let delta = 0;
      if (!event) return delta;

      if (event.kind === "sync") {
        this.syncKills += 1;
        this.totalSyncKills += 1;
        delta = Math.round((baseEnemyScore + EQ.SCORING.SYNC_KILL_BONUS) * this.combo);
        this.score += delta;
        this.combo = Math.min(EQ.SCORING.MAX_COMBO, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
      } else if (event.kind === "dual_start") {
        this.syncKills += 1;
        this.totalSyncKills += 1;
        delta = Math.round((baseEnemyScore + EQ.SCORING.SYNC_KILL_BONUS * 0.8) * this.combo);
        this.score += delta;
        this.combo = Math.min(EQ.SCORING.MAX_COMBO, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
      } else if (event.kind === "dual_sync") {
        this.syncKills += 1;
        this.totalSyncKills += 1;
        this.dualSyncs += 1;
        delta = Math.round((baseEnemyScore + EQ.SCORING.DUAL_SYNC_BONUS) * this.combo);
        this.score += delta;
        this.combo = Math.min(EQ.SCORING.MAX_COMBO, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
      } else if (event.kind === "desync") {
        this.desyncKills += 1;
        this.totalDesyncKills += 1;
        this.combo = 1;
        delta = Math.max(0, baseEnemyScore - EQ.SCORING.DESYNC_PENALTY);
        this.score = Math.max(0, this.score + delta);
      } else if (event.kind === "dual_miss") {
        this.desyncKills += 1;
        this.totalDesyncKills += 1;
        this.combo = 1;
        delta = -EQ.SCORING.DESYNC_PENALTY;
        this.score = Math.max(0, this.score + delta);
      }

      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this._saveBest(this.bestScore);
      }
      return delta;
    }

    finalizeLevelClear() {
      const timeBonus = Math.round(this.timeRemaining * EQ.SCORING.TIME_BONUS_PER_SEC);
      const perfectBonus = this.desyncKills === 0 ? 500 : 0;
      this.score += timeBonus + perfectBonus;
      this.runScore = this.score;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this._saveBest(this.bestScore);
      }
      return {
        score: this.score,
        timeBonus: timeBonus,
        perfectBonus: perfectBonus,
        timeRemaining: this.timeRemaining,
        syncRate: this.getSyncRate(),
        rank: this.computeRank(),
        maxCombo: this.maxCombo,
        desyncKills: this.desyncKills,
        dualSyncs: this.dualSyncs,
        bestScore: this.bestScore,
      };
    }

    getSyncRate() {
      const total = this.syncKills + this.desyncKills;
      if (total <= 0) return 100;
      return Math.round((this.syncKills / total) * 100);
    }

    computeRank() {
      const rate = this.getSyncRate();
      const timeRatio = this.timeLimit > 0 ? this.timeRemaining / this.timeLimit : 0;
      if (this.desyncKills === 0 && timeRatio >= 0.25) return "S";
      if (rate >= 80 && timeRatio >= 0.12) return "A";
      if (rate >= 55) return "B";
      return "C";
    }
  }

  EQ.ScoringManager = ScoringManager;
  EQ.scoring = new ScoringManager();
})(typeof window !== "undefined" ? window : globalThis);
