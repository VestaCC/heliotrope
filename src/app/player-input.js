import { clamp } from '../game/math.js';
import { InputMode } from '../ui/input-mode.js';

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
};
const ACTION_KEYS = { Space: 'blaze', ShiftLeft: 'prune', ShiftRight: 'prune', KeyX: 'prune' };
const KEYBOARD_SPEED = 8.5;
const MAP_MARGIN = 0.15;
const VIEW_MARGIN = 0.6;
// Keeps the sun clear of the finger that drags it.
const FINGER_OFFSET = 46;
// Mouse movement below this many pixels doesn't take over from the keyboard.
const MOUSE_WAKE_DISTANCE = 3;

// Turns mouse, touch and keyboard into where the sun should go and what it should do.
export class PlayerInput {
  constructor(canvas, { onModeChange }) {
    this.canvas = canvas;
    this.onModeChange = onModeChange;
    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    this.mode = isTouchDevice ? InputMode.TOUCH : InputMode.MOUSE;
    this.isPlaying = false;
    this.pointer = null;
    this.touchId = null;
    this.keyboardTarget = null;
    this.heldKeys = new Set();
    this.heldByMouse = new Set();
    this.heldByButton = new Set();
    this.holdButtons = [];
    this.#listenToPointer();
    this.#listenToMouseButtons();
    this.#listenToKeyboard();
    window.addEventListener('blur', () => this.release());
  }

  start() {
    this.release();
    this.isPlaying = true;
    this.keyboardTarget = null;
    // A mouse still rests somewhere on the screen, but a finger has been lifted.
    if (this.mode !== InputMode.MOUSE) {
      this.pointer = null;
    }
  }

  stop() {
    this.release();
    this.isPlaying = false;
  }

  release() {
    this.touchId = null;
    this.heldKeys.clear();
    this.heldByMouse.clear();
    this.heldByButton.clear();
    this.holdButtons.forEach((button) => button.classList.remove('is-held'));
  }

  // Makes an on-screen button work like holding a key.
  addHoldButton(button, action) {
    this.holdButtons.push(button);
    const press = (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      button.classList.add('is-held');
      this.heldByButton.add(action);
    };
    const release = () => {
      button.classList.remove('is-held');
      this.heldByButton.delete(action);
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  read(sim, cameraRig, dt) {
    return {
      ...this.#readTarget(sim, cameraRig, dt),
      blaze: this.#isHeld('blaze'),
      prune: this.#isHeld('prune'),
    };
  }

  #isHeld(action) {
    return (
      this.heldByMouse.has(action) ||
      this.heldByButton.has(action) ||
      [...this.heldKeys].some((key) => ACTION_KEYS[key] === action)
    );
  }

  #readTarget(sim, cameraRig, dt) {
    if (this.mode === InputMode.KEYBOARD) {
      this.#moveKeyboardTarget(sim, cameraRig, dt);
      return this.keyboardTarget;
    }
    if (this.pointer) {
      return cameraRig.screenToWorld(this.pointer.x, this.pointer.y);
    }
    return { x: sim.sun.targetX, y: sim.sun.targetY };
  }

  #moveKeyboardTarget({ sun, grid }, cameraRig, dt) {
    this.keyboardTarget ??= { x: sun.x, y: sun.y };
    let directionX = 0;
    let directionY = 0;
    for (const key of this.heldKeys) {
      const [x, y] = MOVE_KEYS[key] ?? [0, 0];
      directionX += x;
      directionY += y;
    }
    const step = (KEYBOARD_SPEED * dt) / (Math.hypot(directionX, directionY) || 1);
    const reachX = cameraRig.viewWidth / 2 - VIEW_MARGIN;
    const reachY = cameraRig.viewHeight / 2 - VIEW_MARGIN;
    this.keyboardTarget = {
      x: clamp(
        this.keyboardTarget.x + directionX * step,
        Math.max(MAP_MARGIN, cameraRig.x - reachX),
        Math.min(grid.width - MAP_MARGIN, cameraRig.x + reachX),
      ),
      y: clamp(
        this.keyboardTarget.y + directionY * step,
        Math.max(MAP_MARGIN, cameraRig.y - reachY),
        Math.min(grid.height - MAP_MARGIN, cameraRig.y + reachY),
      ),
    };
  }

  #setMode(mode) {
    if (this.mode !== mode) {
      this.mode = mode;
      this.onModeChange(mode);
    }
  }

  #listenToPointer() {
    this.canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') {
        this.#followMouse(event);
        return;
      }
      // Stops the browser from sending made-up mouse clicks after a tap.
      event.preventDefault();
      this.#setMode(InputMode.TOUCH);
      if (this.touchId === null) {
        this.touchId = event.pointerId;
        this.#followFinger(event);
      }
    });
    window.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'touch') {
        const isNudge = Math.abs(event.movementX) + Math.abs(event.movementY) < MOUSE_WAKE_DISTANCE;
        if (this.mode !== InputMode.KEYBOARD || !isNudge) {
          this.#followMouse(event);
        }
      } else if (event.pointerId === this.touchId) {
        this.#followFinger(event);
      }
    });
    const liftFinger = (event) => {
      if (event.pointerId === this.touchId) {
        this.touchId = null;
      }
    };
    window.addEventListener('pointerup', liftFinger);
    window.addEventListener('pointercancel', liftFinger);
  }

  #followMouse(event) {
    this.#setMode(InputMode.MOUSE);
    this.pointer = { x: event.clientX, y: event.clientY };
    this.keyboardTarget = null;
  }

  #followFinger(event) {
    this.pointer = { x: event.clientX, y: event.clientY - FINGER_OFFSET };
    this.keyboardTarget = null;
  }

  #listenToMouseButtons() {
    this.canvas.addEventListener('mousedown', (event) => {
      if (event.button === 2 || (event.button === 0 && event.ctrlKey)) {
        this.heldByMouse.add('prune');
      } else if (event.button === 0) {
        this.heldByMouse.add('blaze');
      }
    });
    window.addEventListener('mouseup', (event) => {
      if (event.buttons === 0) {
        this.heldByMouse.clear();
      } else if (event.button === 2) {
        this.heldByMouse.delete('prune');
      } else if (event.button === 0) {
        this.heldByMouse.delete('blaze');
      }
    });
    window.addEventListener('contextmenu', (event) => {
      if (this.isPlaying || event.target === this.canvas) {
        event.preventDefault();
      }
    });
  }

  #listenToKeyboard() {
    window.addEventListener('keydown', (event) => {
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const isGameKey = event.code in MOVE_KEYS || event.code in ACTION_KEYS;
      if (!this.isPlaying || hasModifier || !isGameKey) {
        return;
      }
      event.preventDefault();
      this.heldKeys.add(event.code);
      if (event.code in MOVE_KEYS) {
        this.#setMode(InputMode.KEYBOARD);
      }
    });
    window.addEventListener('keyup', (event) => {
      this.heldKeys.delete(event.code);
      if (this.isPlaying && event.code === 'Space') {
        // Otherwise it would press whichever button has the focus.
        event.preventDefault();
      }
    });
  }
}
