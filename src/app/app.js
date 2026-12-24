import { Sound } from '../audio/sound.js';
import { TIME_STEP } from '../game/constants.js';
import { LEVELS } from '../game/levels.js';
import { PlanetView } from '../render/planet-view.js';
import { byId } from '../ui/dom.js';
import { CLIMB_HINT, ObstacleGuide, getEventHint, getLevelHint } from '../ui/hints.js';
import { Hud, measureHud } from '../ui/hud.js';
import { InputMode } from '../ui/input-mode.js';
import { Screens } from '../ui/screens.js';
import { GameSession, LONGEST_FRAME } from './game-session.js';
import { Menus } from './menus.js';
import { PlayerInput } from './player-input.js';
import { Progress } from './progress.js';
import { fillClimbDialog, fillWinDialog } from './results.js';
import { SettingsMenu } from './settings-menu.js';
import { connectShortcuts } from './shortcuts.js';

const HintSeconds = Object.freeze({ LEVEL: 14, EVENT: 4.5, OBSTACLE: 7, MUTE: 2 });
const LAST_LEVEL = LEVELS.length - 1;
// Results ignore presses this soon after appearing, which were meant for the game.
const RESULTS_GUARD_MS = 350;

// Ties everything together: which screen is showing, the running game, and the main loop.
export class App {
  constructor(renderer) {
    this.renderer = renderer;
    this.progress = new Progress();
    this.sound = new Sound(this.progress.settings);
    this.planet = new PlanetView(renderer, LEVELS);
    this.screens = new Screens();
    this.hud = new Hud();
    this.obstacleGuide = new ObstacleGuide();
    this.input = new PlayerInput(renderer.canvas, { onModeChange: () => this.#fitToWindow() });
    this.input.addHoldButton(byId('blaze-button'), 'blaze');
    this.input.addHoldButton(byId('prune-button'), 'prune');
    this.menus = new Menus(this);
    this.settingsMenu = new SettingsMenu(this.progress, {
      onButton: (id, action) => this.#onButton(id, action),
      onChange: () => this.#applySettings(),
      onErase: () => this.menus.updatePlanet(),
    });
    this.session = null;
    this.isPaused = false;
    this.isWindowFocused = true;
    this.lastFrameTime = 0;
    this.#connectButtons();
    this.#connectKeys();
    this.#connectWindow();
  }

  start() {
    this.menus.updatePlanet(true);
    this.openTitle();
    this.#fitToWindow();
    requestAnimationFrame((now) => {
      this.lastFrameTime = now;
      this.#runFrame(now);
      this.screens.reveal();
    });
  }

  // ---- Menus ----

  openTitle() {
    this.#closeSession();
    this.menus.showTitle();
  }

  openLevels() {
    this.#closeSession();
    this.menus.showLevels((levelIndex) => {
      this.#pressButton();
      this.#fadeToGame(() => this.#startLevel(levelIndex));
    });
  }

  openSettings() {
    const isInGame = this.session !== null;
    this.settingsMenu.open({ canErase: !isInGame });
    this.hud.isVisible = false;
    byId('settings-screen').classList.toggle('is-over-game', isInGame);
    this.menus.show('settings');
  }

  openEnding() {
    this.#closeSession();
    this.menus.showEnding();
  }

  goBack() {
    if (this.screens.isFading) {
      return;
    }
    if (this.session) {
      this.hud.isVisible = true;
      this.menus.show('pause');
    } else {
      this.openTitle();
    }
  }

  // ---- Playing ----

  #startLevel(levelIndex) {
    this.#beginSession(GameSession.forLevel(this.renderer, levelIndex));
    const { hint, nextHint = null } = this.session.level;
    this.hud.showHint(getLevelHint(hint, this.input.mode), HintSeconds.LEVEL, { nextHint });
  }

  #startClimb() {
    this.#beginSession(GameSession.forClimb(this.renderer));
    this.hud.showHint(CLIMB_HINT, HintSeconds.LEVEL);
  }

  #beginSession(session) {
    this.session?.dispose();
    this.session = session;
    this.isPaused = false;
    this.sound.chapter = session.chapter;
    this.hud.start(session);
    this.input.start();
    this.#applySettings();
    this.#fitToWindow();
    this.screens.show(null);
  }

  #closeSession() {
    this.session?.dispose();
    this.session = null;
    this.isPaused = false;
    this.input.stop();
    this.sound.setFireLevel(0);
    this.hud.isVisible = false;
  }

  #restart() {
    const { session } = this;
    if (session) {
      this.#fadeToGame(() =>
        session.isClimb ? this.#startClimb() : this.#startLevel(session.levelIndex),
      );
    }
  }

  // A game that starts while nobody is looking begins paused.
  #fadeToGame(startGame) {
    this.screens.fadeTo(startGame, () => {
      if (!this.isWindowFocused || document.hidden) {
        this.pause();
      }
    });
  }

  pause() {
    const { session, screens } = this;
    if (!session || screens.isFading || screens.current !== null || session.sim.lost) {
      return;
    }
    this.isPaused = true;
    this.input.stop();
    this.sound.setFireLevel(0);
    const canSkip =
      !session.isClimb &&
      session.levelIndex < LAST_LEVEL &&
      !this.progress.isUnlocked(session.levelIndex + 1);
    byId('skip-button').hidden = !canSkip;
    byId('pause-hint').textContent = session.isClimb
      ? 'The frost waits with you.'
      : getLevelHint(session.level.hint, this.input.mode);
    this.menus.show('pause');
  }

  resume() {
    if (this.screens.isFading) {
      return;
    }
    this.isPaused = false;
    this.input.start();
    this.screens.show(null);
  }

  #skipLevel() {
    const { levelIndex } = this.session;
    this.progress.unlockAfter(levelIndex);
    this.#fadeToGame(() => this.#startLevel(levelIndex + 1));
  }

  #continueAfterWin() {
    const { levelIndex, isFinale } = this.session;
    if (isFinale) {
      this.progress.markEndingSeen();
      this.screens.fadeTo(() => this.openEnding());
    } else if (levelIndex < LAST_LEVEL) {
      this.#fadeToGame(() => this.#startLevel(levelIndex + 1));
    } else {
      this.screens.fadeTo(() => this.openLevels());
    }
  }

  // Saved as soon as the last bud opens, so leaving early never loses a win.
  #recordWin() {
    const { session, progress } = this;
    const { levelIndex, sim } = session;
    session.isFastest = progress.recordLevel(levelIndex, sim.pollenCount, sim.time);
    session.isFinale =
      progress.hasFinishedAll && (levelIndex === LAST_LEVEL || !progress.hasSeenEnding);
  }

  #showResults() {
    const { session, progress } = this;
    session.hasShownResults = true;
    this.input.stop();
    this.hud.isVisible = false;
    if (session.isClimb) {
      const isBest = progress.recordClimb(session.climbScore, session.climbHeight);
      fillClimbDialog(session, { isBest, bestScore: progress.climb.bestScore });
      this.menus.show('climb-over');
      return;
    }
    this.menus.show('win');
    fillWinDialog(session, {
      isFastest: session.isFastest,
      isFinale: session.isFinale,
      bestSeconds: progress.results[session.levelIndex].seconds,
      onPollenCounted: (count) => this.sound.play({ type: 'countedPollen', count }),
    });
  }

  // ---- The main loop ----

  #runFrame(now) {
    requestAnimationFrame((next) => this.#runFrame(next));
    const dt = Math.min(LONGEST_FRAME, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    if (!this.session) {
      this.planet.update(dt);
      this.planet.render();
      return;
    }
    if (!this.isPaused) {
      this.#updateSession(dt);
    }
    this.session.render();
  }

  #updateSession(dt) {
    const { session, sound, hud } = this;
    const { sim } = session;
    const events = session.update(dt, () => this.#readInput());
    for (const event of events) {
      this.#respondTo(event);
    }
    sound.setFireLevel(sim.sun.heat);
    if (!session.hasShownResults) {
      this.#introduceObstacles(dt);
      hud.update(dt);
    }
    if (session.isReadyForResults) {
      this.#showResults();
    }
  }

  #readInput() {
    const { sim, view, hasShownResults } = this.session;
    if (hasShownResults || this.screens.isFading) {
      return { x: sim.sun.targetX, y: sim.sun.targetY };
    }
    return this.input.read(sim, view.cameraRig, TIME_STEP);
  }

  #respondTo(event) {
    const { session, hud, input } = this;
    this.sound.play(event);
    const hint = getEventHint(event.type, input.mode);
    if (hint && !session.hasShownResults) {
      hud.showHint(hint, HintSeconds.EVENT, { isUrgent: true });
    }
    if (event.type === 'won' && !session.isClimb) {
      this.#recordWin();
    }
  }

  // The tower can be played before any level, so it explains its obstacles.
  #introduceObstacles(dt) {
    if (this.session.isClimb && !this.hud.isShowingUrgentHint) {
      const hint = this.obstacleGuide.update(dt, this.session.sim, this.input.mode);
      if (hint) {
        this.hud.showHint(hint, HintSeconds.OBSTACLE, { isUrgent: true });
      }
    }
  }

  // ---- Buttons, keys and the window ----

  #onButton(id, action) {
    byId(id).addEventListener('click', () => {
      this.#pressButton();
      if (!this.screens.isFading) {
        action();
      }
    });
  }

  #pressButton() {
    this.sound.unlock();
    this.sound.play({ type: 'pressedButton' });
  }

  #connectButtons() {
    const { progress, screens } = this;
    const unlessTooSoon = (action) => () => {
      if (screens.age > RESULTS_GUARD_MS) {
        action();
      }
    };
    const leaveGame = () =>
      screens.fadeTo(() => (this.session.isClimb ? this.openTitle() : this.openLevels()));
    const actions = {
      'play-button': () =>
        this.#fadeToGame(() => this.#startLevel(progress.hasFinishedAll ? 0 : progress.nextLevel)),
      'levels-button': () => this.openLevels(),
      'climb-button': () => this.#fadeToGame(() => this.#startClimb()),
      'notes-button': () => this.menus.showNotes(),
      'settings-button': () => this.openSettings(),
      'hud-pause': () => this.pause(),
      'hud-restart': () => this.#restart(),
      'resume-button': () => this.resume(),
      'restart-button': () => this.#restart(),
      'skip-button': () => this.#skipLevel(),
      'pause-settings-button': () => this.openSettings(),
      'leave-button': leaveGame,
      'win-next': unlessTooSoon(() => this.#continueAfterWin()),
      'win-replay': () => this.#restart(),
      'win-levels': leaveGame,
      'climb-again': unlessTooSoon(() => this.#restart()),
      'climb-leave': leaveGame,
      'ending-done': () => this.openTitle(),
    };
    for (const [id, action] of Object.entries(actions)) {
      this.#onButton(id, action);
    }
    for (const button of document.querySelectorAll('.back-button')) {
      button.addEventListener('click', () => {
        this.#pressButton();
        this.goBack();
      });
    }
  }

  #connectKeys() {
    const actions = {
      KeyM: () => this.#toggleMute(),
      KeyR: () => this.#restartFromKeyboard(),
      KeyP: () => this.#togglePause(),
      Escape: () => this.#escape(),
    };
    connectShortcuts(this.screens, actions, () => {
      this.isWindowFocused = true;
      this.sound.unlock();
    });
  }

  #connectWindow() {
    window.addEventListener('pointerdown', () => {
      this.isWindowFocused = true;
      this.sound.unlock();
    });
    window.addEventListener('pointermove', (event) => {
      if (!this.session) {
        this.planet.point(event.clientX, event.clientY);
      }
    });
    window.addEventListener('resize', () => this.#fitToWindow());
    window.addEventListener('focus', () => {
      this.isWindowFocused = true;
    });
    window.addEventListener('blur', () => {
      this.isWindowFocused = false;
      this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
        this.sound.sleep();
      } else {
        this.sound.wake();
      }
    });
  }

  #toggleMute() {
    const { settings } = this.progress;
    const isOn = !(settings.music || settings.effects);
    settings.music = isOn;
    settings.effects = isOn;
    this.progress.save();
    this.#applySettings();
    this.settingsMenu.refresh();
    if (this.session && !this.screens.current) {
      this.hud.showHint(isOn ? 'Sound on.' : 'Sound off.', HintSeconds.MUTE);
    }
  }

  #restartFromKeyboard() {
    if (this.screens.current !== 'settings') {
      this.#restart();
    }
  }

  #togglePause() {
    if (this.screens.current === 'pause') {
      this.resume();
    } else {
      this.pause();
    }
  }

  #escape() {
    if (['settings', 'levels', 'notes'].includes(this.screens.current)) {
      this.goBack();
    } else {
      this.#togglePause();
    }
  }

  #applySettings() {
    const { settings } = this.progress;
    this.sound.setEnabled(settings);
    if (this.session) {
      this.session.view.cameraRig.isShakeEnabled = settings.shake;
    }
  }

  #fitToWindow() {
    const isTouch = this.input.mode === InputMode.TOUCH;
    document.body.classList.toggle('is-touch', isTouch);
    this.renderer.resize();
    this.planet.resize();
    if (this.session) {
      const { view } = this.session;
      view.cameraRig.padding = measureHud(isTouch);
      view.resize();
    }
  }
}
