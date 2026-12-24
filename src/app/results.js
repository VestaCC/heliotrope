import { LEVELS, POLLEN_PER_LEVEL } from '../game/levels.js';
import { byId } from '../ui/dom.js';
import { createPollenIcons } from '../ui/icons.js';
import { formatTime } from '../ui/text.js';
import { POLLEN_SCORE } from './game-session.js';

const FIRST_POLLEN_DELAY_MS = 350;
const POLLEN_INTERVAL_MS = 260;

export function fillWinDialog(session, { isFastest, isFinale, bestSeconds, onPollenCounted }) {
  const { level, levelIndex, sim } = session;
  const missing = POLLEN_PER_LEVEL - sim.pollenCount;
  const best = isFastest ? '' : `, best ${formatTime(bestSeconds)}`;
  const pollen = missing ? `${missing} pollen left behind.` : 'All the pollen!';
  byId('win-name').textContent = level.name;
  byId('win-time').textContent = `Bloomed in ${formatTime(sim.time)}${best}. ${pollen}`;
  byId('win-fact-title').textContent = level.fact.title;
  byId('win-fact').textContent = level.fact.text;
  byId('win-next').textContent = nameNextButton(levelIndex, isFinale);
  countPollen(sim.pollenCount, onPollenCounted);
}

function nameNextButton(levelIndex, isFinale) {
  if (isFinale) {
    return 'See the planet';
  }
  return levelIndex === LEVELS.length - 1 ? 'Continue' : 'Next level';
}

// Lights up one pollen icon after another.
function countPollen(collected, onPollenCounted) {
  const container = byId('win-pollen');
  container.innerHTML = createPollenIcons(0);
  const icons = container.querySelectorAll('i');
  for (let i = 0; i < collected; i++) {
    setTimeout(
      () => {
        // The player may have moved on, and then these icons are gone.
        if (icons[i].isConnected && icons[i].offsetParent) {
          icons[i].classList.add('is-collected');
          onPollenCounted(i);
        }
      },
      FIRST_POLLEN_DELAY_MS + i * POLLEN_INTERVAL_MS,
    );
  }
}

export function fillClimbDialog(session, { isBest, bestScore }) {
  const { sim, climbHeight, climbScore } = session;
  const best = isBest ? '' : ` Best: ${bestScore}.`;
  let title = isBest ? 'New best climb' : 'Frozen';
  if (sim.reachedSummit) {
    title = 'You reached the sky';
  }
  byId('climb-title').textContent = title;
  byId('climb-score').textContent = climbScore;
  byId('climb-detail').textContent =
    `${climbHeight} m high, ${sim.pollenCount} pollen at ${POLLEN_SCORE} each.${best}`;
}

export function fillEndingScreen({ pollenCount, totalSeconds }) {
  const allPollen = LEVELS.length * POLLEN_PER_LEVEL;
  const time = totalSeconds ? `, ${formatTime(totalSeconds)} of sunlight` : '';
  const closing = pollenCount < allPollen ? 'The rest is still out there.' : 'Every last grain.';
  byId('ending-stats').textContent =
    `${pollenCount} of ${allPollen} pollen gathered${time}. ${closing}`;
}
