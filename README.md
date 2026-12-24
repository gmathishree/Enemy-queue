# G0588: Enemy Queue

**Genre / Category:** Arcade  
**Difficulty:** Hard  
**Core Mechanic:** Defeat enemies in an order that changes their behavior.

A single-screen 2D HTML5 Canvas arcade game built with vanilla JavaScript and zero external dependencies. Every enemy belongs to a live priority queue: defeating the active **HEAD** target promotes the next enemy cleanly and builds your sync combo, while breaking order sends a **mutation wave** across every surviving enemy.

---

## Play Locally

Open [index.html](index.html) directly in any modern browser, or serve the folder locally:

```bash
python -m http.server 8000
# then visit http://localhost:8000
```

---

## Levels

### Level 1 — Two-Step Protocol
- Teaches strict queue order (`#1 → #2 → #3 → #4`) across a clear two-step layout with static cover obstacles.
- Floor stencils and animated order tether lines visually separate Step 1 (front lane) from Step 2 (rear lane).
- Calm queued units wait in `GUARD` / `PATROL` / `SHIELD` states; defeating `#1` cleanly promotes `#2` (`CHARGE`), then `#3` (drops shield), then `#4`.

### Level 2 — Dual Crossfire
- Introduces **dual simultaneous target pairs** (`2A + 2B` and `3A + 3B`) linked by pulsing amber tethers.
- Once one twin falls, you have **3.8 seconds** to defeat its partner before the sync window expires and triggers an overclock mutation wave.
- Adds three dynamic hazard systems:
  - **Telegraphed Laser Gates** (charge warning beam → active crimson beam)
  - **Moving Rail Drones** patrolling flanking corridors
  - **Pulse Mines** emitting expanding shockwave rings
- Culminates in the **Apex** unit (`#4`), which mutates into `BARRAGE` if queue order breaks.

---

## Controls

| Input | Action |
| :--- | :--- |
| `WASD` / `Arrow Keys` | Move |
| `Mouse` | Aim |
| `Left Click` / `Space` | Fire |
| `Shift` | Dash (brief invulnerability) |
| `R` | Restart current level |
| `P` / `Esc` | Pause / Resume |
| `M` | Mute / Unmute SFX |
| `1` / `2` | Quick-start Level 1 / Level 2 (from Title) |
| `Enter` | Start / Advance / Retry |

---

## Enemy Queue & Behavior Shifts

| Enemy Type | Queued (Calm) | Promoted (HEAD) | Mutated (Out of Order) |
| :--- | :--- | :--- | :--- |
| **Scout** | `PATROL` | `TRACK` | `FRENZY` (fast 3-needle spread) |
| **Charger** | `GUARD` | `CHARGE` | `SEEK_DASH` (homing dash + burst) |
| **Guard** | `SHIELD` (reduced dmg) | `TRACK` | `FRENZY` |
| **Dual** | `PATROL` | `TRACK` | `OVERCLK` (rapid 4-needle spread) |
| **Apex** | `SHIELD` | `APEX` (6-orb ring) | `BARRAGE` (8-orb ring + aimed needle) |

---

## HUD & States

- **Top Tactical HUD:** Level badge, HP pips, Dash charge bar, live diff-rendered **Enemy Queue strip**, Score, Sync combo multiplier (`x1`–`x8`), countdown Timer, and `SFX` / `Pause` / `Restart` buttons.
- **Diegetic Arena Visuals:** Rank badges, behavior state pills, rotating HEAD reticles, order tether lines, dual-target sync rings, and a directional HEAD chevron around the player.
- **Full Game Loop:** Title screen, Playing, Paused (with auto-pause on tab hide), Level Clear summary (Rank `S`/`A`/`B`/`C`, time bonus, perfect bonus, sync rate), Victory screen, and Game Over screen (`Hull Breached` or `Time Expired`).
- **Procedural Audio:** Synthesized Web Audio SFX for shooting, shields, dashes, sync breaks, dual syncs, mutations, lasers, mines, victory, and defeat.
- **Persistence:** Best score saved automatically in `localStorage`.

---

## Project Structure

```text
index.html              Main shell, HUD markup, and ordered script loader
css/styles.css          Tactical dark theme, HUD bar, queue strip, and overlays
js/
  config.js             Arena constants, palette, enemy specs, and behavior meta
  utils.js              Vector math, geometry collision helpers, and formatters
  audio.js              Procedural Web Audio synthesizer with mute toggle
  input.js              Keyboard + mouse input manager
  effects.js            Particles, shockwaves, floating text, hitstop, screen shake
  renderer.js           HiDPI canvas setup, grid, floor stencils, walls, reticle
  player.js             Player movement, dash i-frames, aiming, and firing
  projectiles.js        Player plasma bolts and enemy orb/needle patterns
  behaviors.js          Calm / HEAD / Mutated enemy behavior state machine
  enemy.js              Enemy entity, vector sprites, badges, shield & aura render
  queue.js              Core QueueManager (order checks, promotions, dual timer)
  hazards.js            Static cover, laser gates, rail drones, pulse mines
  queueVisuals.js       Order tethers, dual-pair links, HEAD pointer chevron
  levels/
    level1.js           Level 1: Two-Step Protocol
    level2.js           Level 2: Dual Crossfire
    index.js            Level registry, spawn builder, and layout validator
  scoring.js            Score, combos, penalties, timer bonus, rank, best score
  hud.js                Diffed live HUD & queue strip controller
  overlays.js           Title, Pause, Level Clear, Victory, and Game Over UI
  game.js               Main GameEngine loop, collisions, and state transitions
  main.js               DOM ready bootstrap, resize hook, and auto-pause
tests/
  verify.js             Automated Node.js verification suite
```

---

## Automated Verification

Run the zero-dependency verification suite with Node.js:

```bash
node tests/verify.js
```

It verifies:
1. Syntax validity across all 21 JavaScript modules
2. Exact script load order inside `index.html`
3. Level 1 & Level 2 bounds, obstacle clearance, unique IDs, and ranks
4. Strict in-order sync chain, promotion, and `S`-rank perfect scoring
5. Out-of-order kill mutation wave and combo reset
6. Level 2 dual simultaneous sync window success and expiry mutation
