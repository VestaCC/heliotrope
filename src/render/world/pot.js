import { createBox } from '../geometry.js';

export function addPot(plant, species, materials, parent) {
  const [bodyColor, rimColor] = species.pot;
  const base = plant.hangs ? plant.row + 1 : plant.row;
  const direction = plant.hangs ? -1 : 1;
  const addPart = (width, height, offset, color) => {
    const position = [plant.column + 0.5, base + direction * offset, 0.08];
    const material = materials.createPlain(color, 0.05, 0.28);
    parent.add(createBox([width, height, width], position, material));
  };
  addPart(0.5, 0.2, 0.1, bodyColor);
  addPart(0.62, 0.14, 0.26, rimColor);
}
