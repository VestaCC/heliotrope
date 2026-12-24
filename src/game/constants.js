// Distances are in tiles, durations in seconds.
export const TIME_STEP = 1 / 60;

export const SUN_RANGE = 7.5;
export const GLOWCAP_RANGE = 5.5;
export const BLAZE_RADIUS = 2.3;
export const SCORCH_RADIUS = 1.55;
export const BUD_PULL_RADIUS = 1.25;

// A blaze burns once the sun's heat, from 0 to 1, passes this.
export const BURNING_HEAT = 0.5;
export const BRAMBLE_BURN_SECONDS = 0.6;

// Below this a plant doesn't grow, and looks asleep.
export const MINIMUM_LIGHT = 0.015;

export const TIP_RADIUS = 0.2;
export const VINE_POINT_SPACING = 0.125;
export const VINE_STUB_POINTS = 5;

export const GATE_LINGER_SECONDS = 2.6;
export const GLOWCAP_SECONDS = 9;
export const CATERPILLAR_CHANGE_SECONDS = 2.4;

export const SAP_PER_DEWDROP = 5;

export const Tile = Object.freeze({ EMPTY: 0, ROCK: 1, BRAMBLE: 2, BLIGHT: 3, GATE: 4 });

export const PlantKind = Object.freeze({ LIGHT_SEEKER: 'light', SHADE_SEEKER: 'shade' });

export const SIDES = Object.freeze([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]);
