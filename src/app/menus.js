import { LEVELS, POLLEN_PER_LEVEL, levelLabel } from '../game/levels.js';
import { byId } from '../ui/dom.js';
import { renderFieldNotes } from '../ui/field-notes.js';
import { renderLevelList } from '../ui/level-list.js';
import { InputMode } from '../ui/input-mode.js';
import { fillEndingScreen } from './results.js';

const FINISHED_LIFE = 0.62;
const LIFE_PER_POLLEN = 0.13;

// The screens around the game, with the planet turning behind them.
export class Menus {
  constructor({ progress, planet, screens, input }) {
    this.progress = progress;
    this.planet = planet;
    this.screens = screens;
    this.input = input;
  }

  // Opens a screen, ready for the keyboard unless the player uses touch.
  show(name) {
    this.screens.show(name, { shouldFocus: this.input.mode !== InputMode.TOUCH });
  }

  showTitle() {
    const { finishedCount, pollenCount } = this.progress;
    const allPollen = LEVELS.length * POLLEN_PER_LEVEL;
    byId('play-button').textContent = this.#choosePlayLabel();
    byId('title-stats').textContent = finishedCount
      ? `${finishedCount} of ${LEVELS.length} levels in bloom, ${pollenCount} of ${allPollen} pollen`
      : '';
    this.#showPlanet({ offset: 0.25, brightness: 1, focusLevel: null });
    this.show('title');
  }

  showLevels(onChoose) {
    const { progress, planet } = this;
    const list = byId('level-list');
    renderLevelList(list, progress, {
      onChoose,
      onLook: (levelIndex) => {
        planet.focusLevel = levelIndex;
      },
    });
    this.#showPlanet({ offset: 0.31, brightness: 0.9, focusLevel: progress.nextLevel });
    this.show('levels');
    const nextCard = list.querySelector(`[data-level="${progress.nextLevel}"]`);
    nextCard.scrollIntoView({ block: 'center' });
    if (this.input.mode !== InputMode.TOUCH) {
      nextCard.focus({ preventScroll: true });
    }
  }

  showNotes() {
    renderFieldNotes(byId('note-list'), this.progress);
    this.#showPlanet({ offset: 0.31, brightness: 1, focusLevel: null });
    this.show('notes');
  }

  showEnding() {
    fillEndingScreen(this.progress);
    this.#showPlanet({ offset: 0.25, brightness: 1.15, focusLevel: null });
    this.show('ending');
  }

  updatePlanet(isInstant = false) {
    const life = this.progress.results.map((result) =>
      result ? FINISHED_LIFE + result.pollen * LIFE_PER_POLLEN : 0,
    );
    this.planet.setProgress(life, isInstant);
  }

  #choosePlayLabel() {
    const { finishedCount, hasFinishedAll, nextLevel } = this.progress;
    if (finishedCount === 0) {
      return 'Start growing';
    }
    return hasFinishedAll ? 'Play again' : `Continue ${levelLabel(nextLevel)}`;
  }

  #showPlanet({ offset, brightness, focusLevel }) {
    Object.assign(this.planet, { offset, brightness, focusLevel });
    this.updatePlanet();
  }
}
