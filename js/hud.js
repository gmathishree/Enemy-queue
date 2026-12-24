(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class HudController {
    constructor() {
      this.els = {};
      this.lastQueueKey = "";
      this.lastHpKey = "";
      this.lastBannerKey = "";
      this.initialized = false;
    }

    init(actions) {
      this.els = {
        level: document.getElementById("hud-level"),
        hp: document.getElementById("hud-hp"),
        dashFill: document.getElementById("hud-dash-fill"),
        queue: document.getElementById("hud-queue"),
        score: document.getElementById("hud-score"),
        combo: document.getElementById("hud-combo"),
        timer: document.getElementById("hud-timer"),
        timerPill: document.getElementById("hud-timer-pill"),
        banner: document.getElementById("hud-banner"),
        syncStats: document.getElementById("hud-sync-stats"),
        best: document.getElementById("hud-best"),
        btnMute: document.getElementById("btn-mute"),
        btnPause: document.getElementById("btn-pause"),
        btnRestart: document.getElementById("btn-restart"),
      };

      if (actions) {
        if (this.els.btnMute && actions.onMute) {
          this.els.btnMute.addEventListener("click", () => {
            this.els.btnMute.blur();
            actions.onMute();
          });
        }
        if (this.els.btnPause && actions.onPause) {
          this.els.btnPause.addEventListener("click", () => {
            this.els.btnPause.blur();
            actions.onPause();
          });
        }
        if (this.els.btnRestart && actions.onRestart) {
          this.els.btnRestart.addEventListener("click", () => {
            this.els.btnRestart.blur();
            actions.onRestart();
          });
        }
      }

      this.lastQueueKey = "";
      this.lastHpKey = "";
      this.lastBannerKey = "";
      this.initialized = true;
    }

    setMuted(isMuted) {
      if (!this.els.btnMute) return;
      this.els.btnMute.classList.toggle("muted", Boolean(isMuted));
      this.els.btnMute.textContent = isMuted ? "OFF" : "SFX";
    }

    setPaused(isPaused) {
      if (!this.els.btnPause) return;
      this.els.btnPause.textContent = isPaused ? "▶" : "II";
    }

    update(level, player, queueSnap, scoring) {
      if (!this.initialized) return;

      if (this.els.level && level) {
        this.els.level.textContent = String(level.id);
        this.els.level.classList.toggle("accent-amber", level.id === 2);
        this.els.level.classList.toggle("accent-cyan", level.id !== 2);
      }

      if (this.els.hp && player) {
        const hpKey = player.hp + "/" + player.maxHp;
        if (hpKey !== this.lastHpKey) {
          this.lastHpKey = hpKey;
          this.els.hp.innerHTML = "";
          for (let i = 0; i < player.maxHp; i++) {
            const pip = document.createElement("span");
            pip.className = "hp-pip";
            if (i >= player.hp) {
              pip.classList.add("lost");
            } else if (player.hp <= 2) {
              pip.classList.add("danger");
            }
            this.els.hp.appendChild(pip);
          }
        }
      }

      if (this.els.dashFill && player) {
        const pct = Math.round(player.getDashReadyRatio() * 100);
        this.els.dashFill.style.width = pct + "%";
      }

      if (this.els.score && scoring) {
        this.els.score.textContent = scoring.score.toLocaleString();
      }

      if (this.els.combo && scoring) {
        this.els.combo.textContent = "x" + scoring.combo;
        this.els.combo.classList.toggle("accent-emerald", scoring.combo >= 2);
        this.els.combo.classList.toggle("accent-amber", scoring.combo === 1);
      }

      if (this.els.timer && this.els.timerPill && scoring) {
        this.els.timer.textContent = EQ.utils.formatTime(scoring.timeRemaining);
        this.els.timerPill.classList.toggle("urgent", scoring.timeRemaining <= 15);
      }

      if (this.els.syncStats && queueSnap) {
        this.els.syncStats.textContent =
          "SYNC " + queueSnap.syncKills + " • DESYNC " + queueSnap.desyncKills;
      }

      if (this.els.best && scoring) {
        this.els.best.textContent = "BEST " + scoring.bestScore.toLocaleString();
      }

      if (this.els.queue && queueSnap) {
        this._renderQueueStrip(queueSnap.items);
      }

      if (this.els.banner && queueSnap) {
        this._renderBanner(queueSnap.lastEvent, queueSnap.lastEventKind);
      }
    }

    _renderQueueStrip(items) {
      const key = items
        .map(
          (i) =>
            i.id +
            ":" +
            (i.alive ? 1 : 0) +
            ":" +
            (i.isHead ? 1 : 0) +
            ":" +
            (i.mutated ? 1 : 0) +
            ":" +
            i.behavior
        )
        .join("|");

      if (key === this.lastQueueKey) return;
      this.lastQueueKey = key;

      const frag = document.createDocumentFragment();
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const prev = i > 0 ? items[i - 1] : null;
        if (prev) {
          const sep = document.createElement("span");
          const samePair = prev.pairId && prev.pairId === item.pairId;
          sep.className = samePair ? "q-link" : "q-arrow";
          sep.textContent = samePair ? "+" : "›";
          frag.appendChild(sep);
        }

        const node = document.createElement("div");
        node.className = "q-node";
        if (!item.alive) node.classList.add("dead");
        else if (item.mutated) node.classList.add("mutated");
        else if (item.isHead) node.classList.add("head");
        if (item.alive && item.pairId) node.classList.add("paired");

        const meta = EQ.behaviors.getMeta(item.behavior);
        const rankSpan = document.createElement("span");
        rankSpan.textContent = "#" + item.label;
        node.appendChild(rankSpan);

        if (item.alive) {
          const stateSpan = document.createElement("span");
          stateSpan.className = "q-state";
          stateSpan.style.color = meta.color;
          stateSpan.textContent = meta.label;
          node.appendChild(stateSpan);
        }

        frag.appendChild(node);
      }

      this.els.queue.innerHTML = "";
      this.els.queue.appendChild(frag);
    }

    _renderBanner(text, kind) {
      const key = text + "|" + kind;
      if (key === this.lastBannerKey) return;
      this.lastBannerKey = key;

      const el = this.els.banner;
      el.classList.remove("visible", "sync", "desync", "dual");
      if (!text) return;

      el.textContent = text;
      if (kind === "desync" || kind === "dual_miss") el.classList.add("desync");
      else if (kind === "dual_start") el.classList.add("dual");
      else el.classList.add("sync");
      el.classList.add("visible");
    }
  }

  EQ.hud = new HudController();
})(typeof window !== "undefined" ? window : globalThis);
