import { CHAPTERS, LEVELS, POLLEN_PER_LEVEL, levelLabel } from '../game/levels.js';
import { createPollenIcons, getLevelIcon } from './icons.js';

// Fills the level screen with a card for each level, grouped by chapter.
export function renderLevelList(container, progress, { onChoose, onLook }) {
  container.innerHTML = CHAPTERS.map((chapter, chapterIndex) => {
    const cards = LEVELS.map((level, i) =>
      level.chapter === chapterIndex ? createLevelCard(level, i, progress) : '',
    );
    return `
      <div class="chapter-heading"><h3>${chapter.name}</h3><span>${chapter.plant}</span></div>
      <div class="level-cards">${cards.join('')}</div>`;
  }).join('');

  for (const card of container.querySelectorAll('.level-card')) {
    const levelIndex = Number(card.dataset.level);
    card.addEventListener('click', () => onChoose(levelIndex));
    card.addEventListener('pointerenter', () => onLook(levelIndex));
    card.addEventListener('focus', () => onLook(levelIndex));
  }
}

function createLevelCard(level, index, progress) {
  const result = progress.results[index];
  const isUnlocked = progress.isUnlocked(index);
  const label = levelLabel(index);
  const status = describeStatus(result, isUnlocked);
  return `
    <button class="level-card ${result ? '' : 'is-unfinished'}" data-level="${index}"
      ${isUnlocked ? '' : 'disabled'} aria-label="${label} ${level.name}${status}">
      <img alt="" src="${getLevelIcon(level)}">
      <b>${label}</b>
      <span class="level-name">${level.name}</span>
      ${createPollenIcons(result?.pollen ?? 0)}
    </button>`;
}

function describeStatus(result, isUnlocked) {
  if (result) {
    return `, ${result.pollen} of ${POLLEN_PER_LEVEL} pollen`;
  }
  return isUnlocked ? '' : ', locked';
}
