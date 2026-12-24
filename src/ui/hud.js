import { PlantKind } from '../game/constants.js';
import { sapLeft } from '../game/vine.js';
import { levelLabel } from '../game/levels.js';
import { createPollenIcons, getPlantIcon } from './icons.js';

const SHORT_WINDOW = 520;
const NEXT_HINT_SECONDS = 12;
const LOW_SAP = 5;
const FULL_CLIMB_BAR = 30;
const PLANT_NAMES = {
  [PlantKind.LIGHT_SEEKER]: 'Light seeker',
  [PlantKind.SHADE_SEEKER]: 'Shade seeker',
};

// Everything shown over a running level: name, pollen, sap and hints.
export class Hud {
  constructor() {
    this.element = document.getElementById('hud');
    this.name = document.getElementById('hud-name');
    this.pollen = document.getElementById('hud-pollen');
    this.sapBars = document.getElementById('hud-sap');
    this.hint = document.getElementById('hud-hint');
    this.hintSeconds = 0;
    this.queuedHint = null;
  }

  set isVisible(isVisible) {
    this.element.hidden = !isVisible;
  }

  get isShowingUrgentHint() {
    return this.hintSeconds > 0 && this.hint.classList.contains('is-urgent');
  }

  start(session) {
    const { sim, level, levelIndex, chapter } = session;
    this.session = session;
    this.shownScore = null;
    this.queuedHint = null;
    if (!session.isClimb) {
      this.name.innerHTML = `<b>${levelLabel(levelIndex)}</b>${level.name}`;
    }
    this.sapBars.innerHTML = sim.plants
      .map((plant) => createSapBar(plant, chapter, sim.plants.length > 1))
      .join('');
    this.#updateSap();
    this.#updateScore();
    this.isVisible = true;
  }

  // `nextHint` follows once this one has been up for its time.
  showHint(text, seconds, { isUrgent = false, nextHint = this.queuedHint } = {}) {
    this.hint.textContent = text;
    this.hint.classList.toggle('is-urgent', isUrgent);
    this.hint.classList.remove('is-faded');
    this.hintSeconds = seconds;
    this.queuedHint = nextHint;
  }

  update(dt) {
    this.#updateSap();
    this.#updateScore();
    if (this.hintSeconds <= 0) {
      return;
    }
    this.hintSeconds -= dt;
    if (this.hintSeconds <= 0) {
      if (this.queuedHint) {
        this.showHint(this.queuedHint, NEXT_HINT_SECONDS, { nextHint: null });
      } else {
        this.hint.classList.add('is-faded');
      }
    }
  }

  #updateSap() {
    const { sim, isClimb } = this.session;
    sim.plants.forEach((plant, i) => {
      const bar = this.sapBars.children[i];
      const sap = sapLeft(plant);
      const full = isClimb ? FULL_CLIMB_BAR : Math.max(1, plant.sapBudget + plant.dewSap);
      const width = `${Math.round(Math.min(1, sap / full) * 100)}%`;
      const level = bar.querySelector('.sap-level');
      if (level.style.width !== width) {
        level.style.width = width;
      }
      bar.classList.toggle('is-low', sap < LOW_SAP && !plant.hasBloomed);
      bar.classList.toggle('is-done', plant.hasBloomed);
    });
  }

  // Only touches the page when something changed.
  #updateScore() {
    const { sim, isClimb, climbHeight } = this.session;
    const score = `${sim.pollenCount} ${isClimb ? climbHeight : ''}`;
    if (score === this.shownScore) {
      return;
    }
    this.shownScore = score;
    if (isClimb) {
      this.name.textContent = `${climbHeight} m`;
      this.pollen.textContent = `${sim.pollenCount} pollen`;
    } else {
      this.pollen.innerHTML = createPollenIcons(sim.pollenCount);
    }
  }
}

function createSapBar({ kind }, chapter, isPair) {
  const icon = isPair ? `<img alt="" src="${getPlantIcon(chapter, kind)}">` : '';
  const label = isPair ? PLANT_NAMES[kind] : 'Sap';
  return `
    <div class="sap ${isPair ? `is-pair is-${kind}` : ''}">
      ${icon}<span>${label}</span>
      <div class="sap-track"><div class="sap-level"></div></div>
    </div>`;
}

// Pixels taken up by the bars above and below the level. They match hud.css.
export function measureHud(isTouch) {
  const isShort = window.innerHeight <= SHORT_WINDOW;
  const isUpright = window.innerWidth / window.innerHeight <= 1.05;
  if (isShort) {
    return { top: 46, bottom: isTouch ? 60 : 56 };
  }
  return { top: isTouch && isUpright ? 118 : 62, bottom: isTouch ? 118 : 82 };
}
