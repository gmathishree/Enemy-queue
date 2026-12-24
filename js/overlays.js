(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class OverlayManager {
    constructor() {
      this.root = null;
      this.currentKey = "";
      this.actions = {};
    }

    init(actions) {
      this.root = document.getElementById("overlay-root");
      this.actions = actions || {};
      this.clear();
    }

    clear() {
      if (!this.root) return;
      this.currentKey = "";
      this.root.classList.remove("active");
      this.root.innerHTML = "";
    }

    showTitle(bestScore) {
      if (!this.root) return;
      const key = "title:" + bestScore;
      if (key === this.currentKey) return;
      this.currentKey = key;

      this.root.classList.add("active");
      this.root.innerHTML = `
        <section class="overlay-card title-card" role="dialog" aria-label="Enemy Queue Title Screen">
          <div class="overlay-kicker">ARCADE PROTOCOL // G0588</div>
          <h1 class="overlay-title">ENEMY QUEUE</h1>
          <p class="overlay-subtitle">
            Defeat targets in strict queue order to keep them contained.<br />
            Breaking order triggers a mutation wave across every survivor.
          </p>

          <div class="briefing-grid">
            <div class="brief-item">
              <span class="brief-tag tag-cyan">SYNC KILL</span>
              <span>Defeat the glowing <strong>HEAD</strong> target to promote the next enemy cleanly and build your combo multiplier.</span>
            </div>
            <div class="brief-item">
              <span class="brief-tag tag-crimson">MUTATION</span>
              <span>Killing out of order resets combo and pushes all survivors into <strong>FRENZY / SEEK / BARRAGE</strong>.</span>
            </div>
            <div class="brief-item">
              <span class="brief-tag tag-amber">LEVEL 2 DUALS</span>
              <span>Linked pairs (<strong>2A+2B</strong>, <strong>3A+3B</strong>) must fall within <strong>3.8s</strong> amid lasers, rail drones, and pulse mines.</span>
            </div>
          </div>

          <div class="overlay-buttons">
            <button type="button" class="btn btn-primary" data-action="start-l1">PLAY LEVEL 1</button>
            <button type="button" class="btn btn-amber" data-action="start-l2">PLAY LEVEL 2</button>
          </div>

          <div class="overlay-meta-row">
            <span><strong>L1</strong> Two-Step Protocol</span>
            <span class="meta-dot">•</span>
            <span><strong>L2</strong> Dual Crossfire</span>
            <span class="meta-dot">•</span>
            <span class="accent-amber">BEST ${Number(bestScore || 0).toLocaleString()}</span>
          </div>
        </section>
      `;
      this._bindButtons();
    }

    showPause(level) {
      if (!this.root) return;
      const key = "pause:" + (level ? level.id : 0);
      if (key === this.currentKey) return;
      this.currentKey = key;

      const label = level ? `LEVEL ${level.id} — ${level.name.toUpperCase()}` : "PAUSED";
      this.root.classList.add("active");
      this.root.innerHTML = `
        <section class="overlay-card compact-card" role="dialog" aria-label="Game Paused">
          <div class="overlay-kicker">${label}</div>
          <h2 class="overlay-heading">PAUSED</h2>
          <p class="overlay-subtitle">Press <kbd>P</kbd> or <kbd>ESC</kbd> to resume.</p>
          <div class="overlay-buttons stacked">
            <button type="button" class="btn btn-primary" data-action="resume">RESUME</button>
            <button type="button" class="btn btn-secondary" data-action="restart">RESTART LEVEL</button>
            <button type="button" class="btn btn-ghost" data-action="title">TITLE MENU</button>
          </div>
        </section>
      `;
      this._bindButtons();
    }

    showLevelClear(level, summary) {
      if (!this.root) return;
      const key = "clear:" + level.id + ":" + summary.score;
      if (key === this.currentKey) return;
      this.currentKey = key;

      const rankClass = "rank-" + String(summary.rank || "C").toLowerCase();
      this.root.classList.add("active");
      this.root.innerHTML = `
        <section class="overlay-card result-card" role="dialog" aria-label="Level Clear">
          <div class="overlay-kicker accent-emerald">LEVEL ${level.id} CLEARED</div>
          <h2 class="overlay-heading">${level.name.toUpperCase()}</h2>

          <div class="result-layout">
            <div class="rank-badge ${rankClass}">
              <span class="rank-label">RANK</span>
              <span class="rank-letter">${summary.rank}</span>
            </div>
            <div class="stats-grid">
              <div class="stat-box"><span>SCORE</span><strong>${summary.score.toLocaleString()}</strong></div>
              <div class="stat-box"><span>TIME BONUS</span><strong class="accent-cyan">+${summary.timeBonus}</strong></div>
              <div class="stat-box"><span>SYNC RATE</span><strong class="accent-emerald">${summary.syncRate}%</strong></div>
              <div class="stat-box"><span>MAX COMBO</span><strong class="accent-amber">x${summary.maxCombo}</strong></div>
              <div class="stat-box"><span>PERFECT</span><strong>${summary.perfectBonus > 0 ? "+" + summary.perfectBonus : "—"}</strong></div>
              <div class="stat-box"><span>DESYNCS</span><strong class="${summary.desyncKills > 0 ? "accent-crimson" : "accent-emerald"}">${summary.desyncKills}</strong></div>
            </div>
          </div>

          <div class="overlay-buttons">
            <button type="button" class="btn btn-primary" data-action="next">NEXT: LEVEL 2</button>
            <button type="button" class="btn btn-secondary" data-action="restart">REPLAY L1</button>
          </div>
        </section>
      `;
      this._bindButtons();
    }

    showVictory(summary, totals) {
      if (!this.root) return;
      const key = "victory:" + summary.score;
      if (key === this.currentKey) return;
      this.currentKey = key;

      const rankClass = "rank-" + String(summary.rank || "C").toLowerCase();
      this.root.classList.add("active");
      this.root.innerHTML = `
        <section class="overlay-card result-card victory-card" role="dialog" aria-label="Mission Victory">
          <div class="overlay-kicker accent-emerald">PROTOCOL COMPLETE</div>
          <h2 class="overlay-heading">ALL QUEUES PURGED</h2>

          <div class="result-layout">
            <div class="rank-badge ${rankClass}">
              <span class="rank-label">RANK</span>
              <span class="rank-letter">${summary.rank}</span>
            </div>
            <div class="stats-grid">
              <div class="stat-box"><span>FINAL SCORE</span><strong class="accent-amber">${summary.score.toLocaleString()}</strong></div>
              <div class="stat-box"><span>BEST SCORE</span><strong>${summary.bestScore.toLocaleString()}</strong></div>
              <div class="stat-box"><span>SYNC RATE</span><strong class="accent-emerald">${summary.syncRate}%</strong></div>
              <div class="stat-box"><span>DUAL SYNCS</span><strong class="accent-cyan">${summary.dualSyncs}</strong></div>
              <div class="stat-box"><span>RUN SYNCS</span><strong>${totals.syncKills}</strong></div>
              <div class="stat-box"><span>RUN DESYNCS</span><strong class="${totals.desyncKills > 0 ? "accent-crimson" : "accent-emerald"}">${totals.desyncKills}</strong></div>
            </div>
          </div>

          <div class="overlay-buttons">
            <button type="button" class="btn btn-primary" data-action="start-l1">PLAY AGAIN</button>
            <button type="button" class="btn btn-amber" data-action="restart">REPLAY L2</button>
            <button type="button" class="btn btn-ghost" data-action="title">TITLE</button>
          </div>
        </section>
      `;
      this._bindButtons();
    }

    showGameOver(level, reason, score, queueSnap) {
      if (!this.root) return;
      const key = "over:" + level.id + ":" + reason + ":" + score;
      if (key === this.currentKey) return;
      this.currentKey = key;

      const reasonLabel = reason === "timeout" ? "TIME EXPIRED" : "HULL BREACHED";
      const remaining = queueSnap
        ? queueSnap.items.filter((i) => i.alive).length
        : 0;

      this.root.classList.add("active");
      this.root.innerHTML = `
        <section class="overlay-card result-card gameover-card" role="dialog" aria-label="Game Over">
          <div class="overlay-kicker accent-crimson">${reasonLabel}</div>
          <h2 class="overlay-heading">QUEUE OVERRUN</h2>
          <p class="overlay-subtitle">Level ${level.id} (${level.name}) — ${remaining} target${remaining === 1 ? "" : "s"} remaining.</p>

          <div class="stats-grid compact-stats">
            <div class="stat-box"><span>SCORE</span><strong>${Number(score || 0).toLocaleString()}</strong></div>
            <div class="stat-box"><span>SYNC KILLS</span><strong class="accent-emerald">${queueSnap ? queueSnap.syncKills : 0}</strong></div>
            <div class="stat-box"><span>DESYNCS</span><strong class="accent-crimson">${queueSnap ? queueSnap.desyncKills : 0}</strong></div>
          </div>

          <div class="overlay-buttons">
            <button type="button" class="btn btn-primary" data-action="restart">RETRY LEVEL ${level.id}</button>
            <button type="button" class="btn btn-ghost" data-action="title">TITLE MENU</button>
          </div>
        </section>
      `;
      this._bindButtons();
    }

    _bindButtons() {
      if (!this.root) return;
      const buttons = this.root.querySelectorAll("[data-action]");
      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const action = btn.getAttribute("data-action");
          if (EQ.audio) EQ.audio.playClick();
          btn.blur();
          if (action === "start-l1" && this.actions.onStartLevel) this.actions.onStartLevel(0);
          else if (action === "start-l2" && this.actions.onStartLevel) this.actions.onStartLevel(1);
          else if (action === "resume" && this.actions.onResume) this.actions.onResume();
          else if (action === "restart" && this.actions.onRestart) this.actions.onRestart();
          else if (action === "next" && this.actions.onNext) this.actions.onNext();
          else if (action === "title" && this.actions.onTitle) this.actions.onTitle();
        });
      });
    }
  }

  EQ.overlays = new OverlayManager();
})(typeof window !== "undefined" ? window : globalThis);
