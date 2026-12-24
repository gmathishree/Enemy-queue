(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class InputManager {
    constructor() {
      this.keys = new Set();
      this.mouseX = EQ.ARENA.WIDTH * 0.5;
      this.mouseY = EQ.ARENA.HEIGHT * 0.5;
      this.mouseDown = false;
      this.dashQueued = false;
      this.canvas = null;
      this.listeners = {
        restart: null,
        pause: null,
        mute: null,
        level1: null,
        level2: null,
        confirm: null,
      };
      this._boundKeyDown = this._onKeyDown.bind(this);
      this._boundKeyUp = this._onKeyUp.bind(this);
      this._boundMouseMove = this._onMouseMove.bind(this);
      this._boundMouseDown = this._onMouseDown.bind(this);
      this._boundMouseUp = this._onMouseUp.bind(this);
      this._boundBlur = this._onBlur.bind(this);
      this._boundContext = this._onContextMenu.bind(this);
    }

    attach(canvas) {
      if (this.canvas) {
        this.detach();
      }
      this.canvas = canvas;
      global.addEventListener("keydown", this._boundKeyDown);
      global.addEventListener("keyup", this._boundKeyUp);
      global.addEventListener("mouseup", this._boundMouseUp);
      global.addEventListener("blur", this._boundBlur);
      canvas.addEventListener("mousemove", this._boundMouseMove);
      canvas.addEventListener("mousedown", this._boundMouseDown);
      canvas.addEventListener("contextmenu", this._boundContext);
    }

    detach() {
      global.removeEventListener("keydown", this._boundKeyDown);
      global.removeEventListener("keyup", this._boundKeyUp);
      global.removeEventListener("mouseup", this._boundMouseUp);
      global.removeEventListener("blur", this._boundBlur);
      if (this.canvas) {
        this.canvas.removeEventListener("mousemove", this._boundMouseMove);
        this.canvas.removeEventListener("mousedown", this._boundMouseDown);
        this.canvas.removeEventListener("contextmenu", this._boundContext);
        this.canvas = null;
      }
    }

    on(action, handler) {
      if (action in this.listeners) {
        this.listeners[action] = handler;
      }
    }

    _updateMouseCoords(evt) {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const scaleX = EQ.ARENA.WIDTH / rect.width;
      const scaleY = EQ.ARENA.HEIGHT / rect.height;
      this.mouseX = (evt.clientX - rect.left) * scaleX;
      this.mouseY = (evt.clientY - rect.top) * scaleY;
    }

    _onMouseMove(evt) {
      this._updateMouseCoords(evt);
    }

    _onMouseDown(evt) {
      if (evt.button !== 0) return;
      this._updateMouseCoords(evt);
      this.mouseDown = true;
      if (EQ.audio) EQ.audio.unlock();
    }

    _onMouseUp(evt) {
      if (evt.button !== 0) return;
      this.mouseDown = false;
    }

    _onContextMenu(evt) {
      evt.preventDefault();
    }

    _onKeyDown(evt) {
      if (EQ.audio) EQ.audio.unlock();
      const code = evt.code;

      if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Space"
      ) {
        evt.preventDefault();
      }

      const isRepeat = evt.repeat;
      this.keys.add(code);

      if (isRepeat) return;

      if (code === "ShiftLeft" || code === "ShiftRight") {
        this.dashQueued = true;
      } else if (code === "KeyR" && this.listeners.restart) {
        this.listeners.restart();
      } else if ((code === "KeyP" || code === "Escape") && this.listeners.pause) {
        this.listeners.pause();
      } else if (code === "KeyM" && this.listeners.mute) {
        this.listeners.mute();
      } else if (code === "Digit1" && this.listeners.level1) {
        this.listeners.level1();
      } else if (code === "Digit2" && this.listeners.level2) {
        this.listeners.level2();
      } else if (code === "Enter" && this.listeners.confirm) {
        this.listeners.confirm();
      }
    }

    _onKeyUp(evt) {
      this.keys.delete(evt.code);
    }

    _onBlur() {
      this.keys.clear();
      this.mouseDown = false;
      this.dashQueued = false;
    }

    getMoveVector() {
      let x = 0;
      let y = 0;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
      return EQ.utils.normalize(x, y);
    }

    isFiring() {
      return this.mouseDown || this.keys.has("Space");
    }

    consumeDash() {
      if (this.dashQueued) {
        this.dashQueued = false;
        return true;
      }
      return false;
    }

    clearTransient() {
      this.dashQueued = false;
    }
  }

  EQ.input = new InputManager();
})(typeof window !== "undefined" ? window : globalThis);
