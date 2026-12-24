(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class QueueManager {
    constructor() {
      this.enemies = [];
      this.syncKills = 0;
      this.desyncKills = 0;
      this.dualSyncs = 0;
      this.dualMisses = 0;
      this.activePair = null; // { pairId, rank, remaining, maxWindow, partnerId }
      this.lastEvent = null;
      this.lastEventTimer = 0;
    }

    init(enemies) {
      this.enemies = enemies || [];
      this.syncKills = 0;
      this.desyncKills = 0;
      this.dualSyncs = 0;
      this.dualMisses = 0;
      this.activePair = null;
      this.lastEvent = null;
      this.lastEventTimer = 0;
      this._refreshHeadFlags(false);
    }

    getAlive() {
      const out = [];
      for (let i = 0; i < this.enemies.length; i++) {
        if (this.enemies[i].alive) out.push(this.enemies[i]);
      }
      return out;
    }

    getHeadRank() {
      let minRank = Infinity;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.alive && e.rank < minRank) {
          minRank = e.rank;
        }
      }
      return minRank === Infinity ? null : minRank;
    }

    getHeadEnemies() {
      const headRank = this.getHeadRank();
      if (headRank === null) return [];
      const out = [];
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.alive && e.rank === headRank) {
          out.push(e);
        }
      }
      return out;
    }

    isAllCleared() {
      return this.getAlive().length === 0;
    }

    _refreshHeadFlags(preserveMutation) {
      const headRank = this.getHeadRank();
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive) {
          e.isHead = false;
          e.syncCountdown = 0;
          continue;
        }
        const shouldBeHead = e.rank === headRank;
        if (shouldBeHead && !e.isHead) {
          e.promote(Boolean(preserveMutation));
        } else {
          e.isHead = shouldBeHead;
        }
      }
    }

    update(dt) {
      if (this.lastEventTimer > 0) {
        this.lastEventTimer = Math.max(0, this.lastEventTimer - dt);
        if (this.lastEventTimer <= 0) {
          this.lastEvent = null;
        }
      }

      if (!this.activePair) return null;

      const partner = this.enemies.find(
        (e) => e.id === this.activePair.partnerId && e.alive
      );
      if (!partner) {
        this.activePair = null;
        return null;
      }

      this.activePair.remaining -= dt;
      partner.syncCountdown = Math.max(0, this.activePair.remaining);
      partner.syncMaxWindow = this.activePair.maxWindow;

      if (this.activePair.remaining <= 0) {
        partner.syncCountdown = 0;
        this.activePair = null;
        this.dualMisses += 1;
        this.desyncKills += 1;
        this._mutateAllAlive();
        const event = {
          kind: "dual_miss",
          enemy: partner,
          message: "SYNC EXPIRED! OVERCLOCK",
        };
        this.lastEvent = event;
        this.lastEventTimer = 1.6;
        return event;
      }

      return null;
    }

    _mutateAllAlive() {
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.alive) {
          e.mutate();
        }
      }
    }

    handleDefeat(enemy) {
      const headRank = this.getHeadRank();
      const killedRank = enemy.rank;
      const aliveAfter = this.getAlive();
      enemy.isHead = false;
      enemy.syncCountdown = 0;

      // Determine whether the defeated enemy was at HEAD rank (including before its own alive=false flip).
      // Because caller marks enemy.alive = false before calling handleDefeat, find effective rank comparison:
      let lowestRemainingRank = Infinity;
      for (let i = 0; i < aliveAfter.length; i++) {
        if (aliveAfter[i].rank < lowestRemainingRank) {
          lowestRemainingRank = aliveAfter[i].rank;
        }
      }

      const effectiveHeadRank =
        headRank === null ? killedRank : Math.min(killedRank, lowestRemainingRank);
      const isInOrder = killedRank <= effectiveHeadRank;

      if (isInOrder) {
        // Check if this enemy belonged to a dual simultaneous pair
        if (enemy.pairId) {
          const twin = aliveAfter.find((e) => e.pairId === enemy.pairId);
          if (twin) {
            // First of the pair defeated -> start dual sync countdown on twin
            this.syncKills += 1;
            const win = EQ.QUEUE.DUAL_SYNC_WINDOW;
            this.activePair = {
              pairId: enemy.pairId,
              rank: enemy.rank,
              remaining: win,
              maxWindow: win,
              partnerId: twin.id,
            };
            twin.syncCountdown = win;
            twin.syncMaxWindow = win;
            twin.promote(twin.mutated);
            const ev = {
              kind: "dual_start",
              enemy: enemy,
              partner: twin,
              window: win,
              message: "SYNC WINDOW! HIT " + twin.label,
            };
            this.lastEvent = ev;
            this.lastEventTimer = 1.6;
            return ev;
          } else if (this.activePair && this.activePair.pairId === enemy.pairId) {
            // Second of the pair defeated within the sync window!
            this.activePair = null;
            this.syncKills += 1;
            this.dualSyncs += 1;
            this._refreshHeadFlags(false);
            const ev = {
              kind: "dual_sync",
              enemy: enemy,
              promoted: this.getHeadEnemies(),
              message: "DUAL SYNC BREAK!",
            };
            this.lastEvent = ev;
            this.lastEventTimer = 1.6;
            return ev;
          }
        }

        // Standard single in-order kill -> promote next rank cleanly
        this.syncKills += 1;
        this._refreshHeadFlags(false);
        const ev = {
          kind: "sync",
          enemy: enemy,
          promoted: this.getHeadEnemies(),
          message:
            aliveAfter.length > 0
              ? "SYNC! NEXT: " + this.getHeadEnemies().map((e) => e.label).join("+")
              : "QUEUE CLEARED!",
        };
        this.lastEvent = ev;
        this.lastEventTimer = 1.4;
        return ev;
      }

      // Out-of-order kill -> DESYNC & mutate all surviving enemies!
      this.desyncKills += 1;
      if (this.activePair) {
        const partner = aliveAfter.find((e) => e.id === this.activePair.partnerId);
        if (partner) partner.syncCountdown = 0;
        this.activePair = null;
      }
      this._mutateAllAlive();
      this._refreshHeadFlags(true);
      const ev = {
        kind: "desync",
        enemy: enemy,
        message: "OUT OF ORDER! MUTATED",
      };
      this.lastEvent = ev;
      this.lastEventTimer = 1.6;
      return ev;
    }

    getDualPairs() {
      const map = new Map();
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive || !e.pairId) continue;
        if (!map.has(e.pairId)) map.set(e.pairId, []);
        map.get(e.pairId).push(e);
      }
      const pairs = [];
      map.forEach((group) => {
        if (group.length === 2) pairs.push(group);
      });
      return pairs;
    }

    getSnapshot() {
      const ordered = this.enemies.slice().sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        return a.label.localeCompare(b.label);
      });
      return {
        items: ordered.map((e) => ({
          id: e.id,
          label: e.label,
          rank: e.rank,
          pairId: e.pairId,
          type: e.type,
          alive: e.alive,
          isHead: e.isHead,
          mutated: e.mutated,
          shielded: e.shielded,
          behavior: e.behavior,
          hpRatio: EQ.utils.clamp(e.hp / e.maxHp, 0, 1),
          syncRatio:
            e.syncCountdown > 0 && e.syncMaxWindow > 0
              ? EQ.utils.clamp(e.syncCountdown / e.syncMaxWindow, 0, 1)
              : 0,
        })),
        headRank: this.getHeadRank(),
        syncKills: this.syncKills,
        desyncKills: this.desyncKills,
        dualSyncs: this.dualSyncs,
        dualMisses: this.dualMisses,
        activePair: this.activePair
          ? {
              pairId: this.activePair.pairId,
              remaining: this.activePair.remaining,
              maxWindow: this.activePair.maxWindow,
            }
          : null,
        lastEvent: this.lastEvent ? this.lastEvent.message : "",
        lastEventKind: this.lastEvent ? this.lastEvent.kind : "",
      };
    }
  }

  EQ.QueueManager = QueueManager;
  EQ.queue = new QueueManager();
})(typeof window !== "undefined" ? window : globalThis);
