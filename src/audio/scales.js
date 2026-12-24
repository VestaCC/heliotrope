// One scale per chapter. `chords` are in semitones above the root.
const SCALES = [
  {
    root: 48,
    steps: [0, 2, 4, 7, 9],
    chords: [
      [0, 7, 16],
      [9, 16, 24],
      [5, 12, 21],
      [7, 14, 23],
    ],
  },
  {
    root: 50,
    steps: [0, 3, 5, 7, 10],
    chords: [
      [0, 7, 15],
      [10, 17, 26],
      [5, 12, 20],
      [3, 10, 19],
    ],
  },
  {
    root: 45,
    steps: [0, 3, 5, 7, 10],
    chords: [
      [0, 7, 14],
      [8, 15, 24],
      [3, 10, 19],
      [5, 12, 22],
    ],
  },
  {
    root: 53,
    steps: [0, 2, 4, 7, 9],
    chords: [
      [0, 7, 16],
      [2, 9, 18],
      [9, 16, 24],
      [7, 14, 23],
    ],
  },
];

export function getScale(chapter) {
  return SCALES[chapter];
}

// The scale continues upward, an octave for every trip through its steps.
export function getScaleNote({ root, steps }, index) {
  const octave = Math.floor(index / steps.length);
  return root + steps[index % steps.length] + 12 * octave;
}
