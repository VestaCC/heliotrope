import { PlantKind } from '../../game/constants.js';
import { Sprite } from './sprite-names.js';

const MONSTERA = {
  leaf: Sprite.MONSTERA_LEAF,
  flower: Sprite.MONSTERA_FLOWER,
  petal: Sprite.MONSTERA_PETAL,
  stem: ['#1f6b46', '#2f9156', '#4aae62'],
  pot: ['#b8a468', '#f4ecc4'],
  leafSize: 1.25,
};

const TERRACOTTA = ['#a4553c', '#c8704e'];

const LIGHT_SEEKERS_BY_CHAPTER = [
  {
    leaf: Sprite.HEART_LEAF,
    flower: Sprite.MORNING_GLORY,
    petal: Sprite.MORNING_GLORY_PETAL,
    stem: ['#3f8a3a', '#5fae45', '#8fd45a'],
    pot: TERRACOTTA,
    leafSize: 0.85,
  },
  {
    leaf: Sprite.OVAL_LEAF,
    flower: Sprite.BOUGAINVILLEA,
    petal: Sprite.BOUGAINVILLEA_PETAL,
    stem: ['#5a7a38', '#7d9c42', '#abc656'],
    pot: TERRACOTTA,
    leafSize: 0.85,
  },
  {
    leaf: Sprite.MOON_LEAF,
    flower: Sprite.MOONFLOWER,
    petal: Sprite.MOONFLOWER_PETAL,
    stem: ['#2f7d74', '#45a68c', '#7ad6b0'],
    pot: TERRACOTTA,
    leafSize: 0.9,
  },
  {
    leaf: Sprite.HELIOTROPE_LEAF,
    flower: Sprite.HELIOTROPE,
    petal: Sprite.HELIOTROPE_PETAL,
    stem: ['#4a7a4a', '#6da25a', '#a0cc78'],
    pot: ['#6a3fb0', '#a47cf0'],
    leafSize: 0.8,
  },
];

export function getSpecies(chapter, plantKind) {
  return plantKind === PlantKind.SHADE_SEEKER ? MONSTERA : LIGHT_SEEKERS_BY_CHAPTER[chapter];
}

// The plant that stands for a level in the menus.
export function getLevelSpecies(level) {
  const hasLightSeeker = level.map.some((line) => line.includes('S'));
  return getSpecies(
    level.chapter,
    hasLightSeeker ? PlantKind.LIGHT_SEEKER : PlantKind.SHADE_SEEKER,
  );
}
