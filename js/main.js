(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  function bootstrap() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("Enemy Queue: #game-canvas element not found.");
    }

    // Validate level layouts at startup during development
    const count = EQ.levelRegistry.getCount();
    for (let i = 0; i < count; i++) {
      const lvl = EQ.levelRegistry.getLevel(i);
      const issues = EQ.levelRegistry.validateLevel(lvl);
      if (issues.length > 0 && global.console) {
        global.console.warn("Level " + lvl.id + " validation warnings:", issues);
      }
    }

    EQ.game.init(canvas);

    global.addEventListener("resize", () => {
      EQ.renderer.resize();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && EQ.game.state === EQ.STATES.PLAYING) {
        EQ.game.togglePause();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(typeof window !== "undefined" ? window : globalThis);
