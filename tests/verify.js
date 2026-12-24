"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");

const allScripts = [
  "js/config.js",
  "js/utils.js",
  "js/audio.js",
  "js/input.js",
  "js/effects.js",
  "js/renderer.js",
  "js/player.js",
  "js/projectiles.js",
  "js/behaviors.js",
  "js/enemy.js",
  "js/queue.js",
  "js/hazards.js",
  "js/levels/level1.js",
  "js/levels/level2.js",
  "js/levels/index.js",
  "js/scoring.js",
  "js/hud.js",
  "js/overlays.js",
  "js/queueVisuals.js",
  "js/game.js",
  "js/main.js",
];

// 1. Syntax check every JS module
for (const rel of allScripts) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing script: ${rel}`);
  const src = fs.readFileSync(full, "utf8");
  new vm.Script(src, { filename: rel });
}
console.log(`[PASS] Syntax verified for all ${allScripts.length} JS modules.`);

// 2. Check index.html references all scripts in order
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
let lastIdx = -1;
for (const rel of allScripts) {
  const marker = `src="${rel}"`;
  const idx = html.indexOf(marker);
  assert.ok(idx !== -1, `index.html missing reference to ${rel}`);
  assert.ok(idx > lastIdx, `index.html script order violation for ${rel}`);
  lastIdx = idx;
}
console.log("[PASS] index.html script load order verified.");

// 3. Load headless logic modules into a sandbox
const sandbox = {
  console,
  Math,
  Date,
  setTimeout,
  clearTimeout,
  localStorage: {
    _data: new Map(),
    getItem(k) {
      return this._data.has(k) ? this._data.get(k) : null;
    },
    setItem(k, v) {
      this._data.set(k, String(v));
    },
  },
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);

const logicModules = [
  "js/config.js",
  "js/utils.js",
  "js/behaviors.js",
  "js/enemy.js",
  "js/queue.js",
  "js/hazards.js",
  "js/levels/level1.js",
  "js/levels/level2.js",
  "js/levels/index.js",
  "js/scoring.js",
];

for (const rel of logicModules) {
  const src = fs.readFileSync(path.join(root, rel), "utf8");
  vm.runInContext(src, sandbox, { filename: rel });
}

const EQ = sandbox.EQ;
assert.ok(EQ && EQ.levelRegistry, "EQ namespace failed to initialize.");

// 4. Validate both levels
assert.strictEqual(EQ.levelRegistry.getCount(), 2, "Expected exactly 2 levels.");
for (let i = 0; i < EQ.levelRegistry.getCount(); i++) {
  const lvl = EQ.levelRegistry.getLevel(i);
  const errs = EQ.levelRegistry.validateLevel(lvl);
  assert.strictEqual(errs.length, 0, `Level ${lvl.id} validation errors: ${errs.join(", ")}`);
  const enemies = EQ.levelRegistry.buildEnemies(lvl);
  assert.ok(enemies.length >= 4, `Level ${lvl.id} should have at least 4 enemies.`);
  for (const e of enemies) {
    for (const o of lvl.obstacles) {
      assert.strictEqual(
        EQ.utils.circleIntersectsRect(e.x, e.y, e.radius, o),
        false,
        `Enemy ${e.id} overlaps obstacle in Level ${lvl.id}`
      );
    }
  }
}
console.log("[PASS] Level 1 and Level 2 layouts validated.");

// 5. Test Level 1 strict in-order sync kills
{
  const lvl1 = EQ.levelRegistry.getLevel(0);
  const enemies = EQ.levelRegistry.buildEnemies(lvl1);
  EQ.queue.init(enemies);
  EQ.scoring.startLevel(lvl1.timeLimit, false);

  assert.strictEqual(EQ.queue.getHeadRank(), 1);
  assert.strictEqual(enemies[0].isHead, true);
  assert.strictEqual(enemies[0].behavior, EQ.BEHAVIORS.TRACK);
  assert.strictEqual(enemies[1].isHead, false);
  assert.strictEqual(enemies[2].shielded, true);

  for (const e of enemies) {
    e.alive = false;
    const ev = EQ.queue.handleDefeat(e);
    assert.strictEqual(ev.kind, "sync", `Expected sync kill for ${e.id}`);
    EQ.scoring.registerQueueEvent(ev, e.scoreValue);
  }
  assert.strictEqual(EQ.queue.isAllCleared(), true);
  assert.strictEqual(EQ.queue.desyncKills, 0);
  assert.strictEqual(EQ.queue.syncKills, 4);
  const summary = EQ.scoring.finalizeLevelClear();
  assert.strictEqual(summary.rank, "S", "Expected S rank on flawless Level 1 clear.");
  assert.ok(summary.perfectBonus === 500, "Expected 500 perfect bonus.");
}
console.log("[PASS] Level 1 in-order sync chain and S-rank scoring verified.");

// 6. Test Level 1 out-of-order kill triggers mutation wave
{
  const lvl1 = EQ.levelRegistry.getLevel(0);
  const enemies = EQ.levelRegistry.buildEnemies(lvl1);
  EQ.queue.init(enemies);
  EQ.scoring.startLevel(lvl1.timeLimit, false);

  // Kill #3 before #1
  enemies[2].alive = false;
  const ev = EQ.queue.handleDefeat(enemies[2]);
  assert.strictEqual(ev.kind, "desync", "Killing rank 3 first must trigger desync.");
  assert.strictEqual(enemies[0].mutated, true, "Survivor #1 must mutate.");
  assert.strictEqual(enemies[1].mutated, true, "Survivor #2 must mutate.");
  assert.strictEqual(enemies[1].behavior, EQ.BEHAVIORS.SEEK_DASH, "Charger should mutate to SEEK_DASH.");
  EQ.scoring.registerQueueEvent(ev, enemies[2].scoreValue);
  assert.strictEqual(EQ.scoring.combo, 1, "Combo must reset to 1 on desync.");
}
console.log("[PASS] Out-of-order mutation wave and combo reset verified.");

// 7. Test Level 2 dual simultaneous sync window (success + expiry)
{
  const lvl2 = EQ.levelRegistry.getLevel(1);
  const enemies = EQ.levelRegistry.buildEnemies(lvl2);
  EQ.queue.init(enemies);
  EQ.scoring.startLevel(lvl2.timeLimit, false);

  // Kill opener #1
  enemies[0].alive = false;
  assert.strictEqual(EQ.queue.handleDefeat(enemies[0]).kind, "sync");
  assert.strictEqual(EQ.queue.getHeadRank(), 2);
  assert.strictEqual(EQ.queue.getHeadEnemies().length, 2, "Pair 2A+2B should both be HEAD.");

  // Kill 2A -> starts sync window
  enemies[1].alive = false;
  const startEv = EQ.queue.handleDefeat(enemies[1]);
  assert.strictEqual(startEv.kind, "dual_start");
  assert.ok(EQ.queue.activePair !== null);

  // Kill 2B within window -> dual_sync
  assert.strictEqual(EQ.queue.update(1.5), null);
  enemies[2].alive = false;
  const pairEv = EQ.queue.handleDefeat(enemies[2]);
  assert.strictEqual(pairEv.kind, "dual_sync");
  assert.strictEqual(EQ.queue.activePair, null);
  assert.strictEqual(EQ.queue.dualSyncs, 1);

  // Now kill 3A and let timer expire -> dual_miss mutation
  enemies[3].alive = false;
  assert.strictEqual(EQ.queue.handleDefeat(enemies[3]).kind, "dual_start");
  const missEv = EQ.queue.update(EQ.QUEUE.DUAL_SYNC_WINDOW + 0.1);
  assert.ok(missEv && missEv.kind === "dual_miss", "Expired sync window must trigger dual_miss.");
  assert.strictEqual(enemies[4].mutated, true, "Twin 3B must mutate on expiry.");
  assert.strictEqual(enemies[5].mutated, true, "Apex #4 must mutate on expiry.");
  assert.strictEqual(enemies[5].behavior, EQ.BEHAVIORS.BARRAGE, "Apex should mutate to BARRAGE.");
}
console.log("[PASS] Level 2 dual sync window success and expiry mutation verified.");

console.log("[PASS] All Enemy Queue automated checks succeeded.");
