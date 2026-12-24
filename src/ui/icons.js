import { POLLEN_PER_LEVEL } from '../game/levels.js';
import { getLevelSpecies, getSpecies } from '../render/art/species.js';
import { getSpriteUrl } from '../render/art/sprite-sheet.js';
import { Sprite } from '../render/art/sprite-names.js';

export function getLevelIcon(level) {
  return getSpriteUrl(getLevelSpecies(level).flower, 3);
}

export function getPlantIcon(chapter, plantKind) {
  return getSpriteUrl(getSpecies(chapter, plantKind).flower, 2);
}

export function createPollenIcons(collected) {
  const image = `background-image: url(${getSpriteUrl(Sprite.POLLEN, 2)})`;
  const icons = Array.from({ length: POLLEN_PER_LEVEL }, (_, i) => {
    return `<i class="${i < collected ? 'is-collected' : ''}" style="${image}"></i>`;
  });
  return `<span class="pollen-icons">${icons.join('')}</span>`;
}
