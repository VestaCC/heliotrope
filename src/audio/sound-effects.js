import { noteToFrequency } from './synth.js';

const GROWTH_TUNE = [0, 2, 4, 5, 4, 2, 3, 1, 0, 3, 5, 7, 5, 4, 2, 4];

function pluckInTurn(synth, notes, volume, spacing, delay = 0) {
  notes.forEach((note, i) => synth.pluck(note, volume, delay + i * spacing));
}

// One sound per event. `note` turns a position in the current scale into a midi note.
export const SOUND_EFFECTS = {
  grew(synth, note, { plant }) {
    const step = Math.floor(plant.length) % GROWTH_TUNE.length;
    synth.pluck(note(GROWTH_TUNE[step] + 7), 0.085);
  },
  drankDew(synth, note) {
    synth.playTone(700, { slideTo: 1500, duration: 0.18, volume: 0.16 });
    synth.pluck(note(17), 0.14, 0.08);
  },
  gatheredPollen(synth, note, { count }) {
    const notes = [12, 14, 17, 19].map((step) => note(step + count));
    pluckInTurn(synth, notes, 0.15, 0.07);
  },
  returned(synth) {
    synth.playTone(520, { slideTo: 330, duration: 0.15, volume: 0.06 });
  },
  reachedGlowcap(synth, note) {
    synth.pluck(note(15), 0.12);
    synth.playTone(420, { slideTo: 640, duration: 0.3, volume: 0.08 });
  },
  glowcapLit(synth, note) {
    const frequency = noteToFrequency(note(16));
    synth.playTone(frequency, { duration: 1.4, volume: 0.07 });
    synth.playTone(frequency * 1.5, { duration: 1, volume: 0.035, delay: 0.03 });
  },
  glowcapFaded(synth) {
    synth.playTone(300, { slideTo: 200, duration: 0.3, volume: 0.04 });
  },
  eyeOpened(synth) {
    synth.playTone(500, { slideTo: 760, duration: 0.13, volume: 0.09, wave: 'triangle' });
  },
  eyeClosed(synth) {
    synth.playTone(620, { slideTo: 420, duration: 0.13, volume: 0.05, wave: 'triangle' });
  },
  gateOpened(synth) {
    synth.playNoise({ frequency: 300, slideTo: 1400, duration: 0.25 });
    synth.playTone(150, { slideTo: 260, duration: 0.22, wave: 'triangle' });
  },
  gateClosed(synth) {
    synth.playNoise({ frequency: 900, slideTo: 200, duration: 0.2, volume: 0.25 });
    synth.playTone(190, { slideTo: 90, duration: 0.2, volume: 0.2, wave: 'triangle' });
  },
  ignited(synth) {
    synth.playNoise({ frequency: 600, slideTo: 2600, duration: 0.3 });
  },
  burnt(synth) {
    for (let i = 0; i < 4; i++) {
      synth.playNoise({
        frequency: 1800 + Math.random() * 2000,
        delay: i * 0.05 + Math.random() * 0.04,
        duration: 0.04,
        volume: 0.22,
        focus: 3,
      });
    }
  },
  scorched(synth) {
    synth.playNoise({ frequency: 3000, slideTo: 900, duration: 0.35, volume: 0.16 });
    synth.playTone(520, { slideTo: 260, duration: 0.25, volume: 0.1, wave: 'triangle' });
  },
  blighted(synth) {
    synth.playTone(300, { slideTo: 70, duration: 0.4, volume: 0.2, wave: 'sawtooth' });
    synth.playNoise({ frequency: 400, slideTo: 120, duration: 0.35, volume: 0.3 });
  },
  startedChewing(synth) {
    for (let i = 0; i < 6; i++) {
      synth.playNoise({ frequency: 1300, delay: i * 0.2, duration: 0.06, volume: 0.22, focus: 4 });
    }
  },
  bitThrough(synth) {
    synth.playNoise({ frequency: 2400, duration: 0.09, volume: 0.4 });
    synth.playTone(360, { slideTo: 110, duration: 0.45, volume: 0.16, wave: 'triangle' });
  },
  becameButterfly(synth, note) {
    pluckInTurn(synth, [10, 12, 14, 16, 17, 19].map(note), 0.1, 0.055);
  },
  ranDry(synth) {
    synth.playTone(180, { slideTo: 120, duration: 0.3, volume: 0.18, wave: 'triangle' });
  },
  touchedWrongBud(synth) {
    synth.playTone(240, { duration: 0.12, volume: 0.12, wave: 'triangle' });
    synth.playTone(190, { delay: 0.13, duration: 0.2, volume: 0.12, wave: 'triangle' });
  },
  bloomed(synth, note) {
    const notes = [5, 7, 9, 12, 14].map(note);
    pluckInTurn(synth, notes, 0.17, 0.06);
    notes.forEach((midiNote, i) => {
      const frequency = noteToFrequency(midiNote);
      synth.playTone(frequency, {
        delay: i * 0.06,
        duration: 1.8,
        volume: 0.045,
        wave: 'triangle',
      });
    });
  },
  won(synth, note) {
    pluckInTurn(synth, [10, 12, 14, 15, 17, 19, 20, 22].map(note), 0.15, 0.1, 0.35);
  },
  froze(synth) {
    synth.playTone(900, { slideTo: 120, duration: 0.9, volume: 0.16, wave: 'triangle' });
    synth.playNoise({ frequency: 5000, slideTo: 700, duration: 0.7, volume: 0.22 });
  },
  pressedButton(synth) {
    synth.playTone(520, { slideTo: 700, duration: 0.07, volume: 0.09, wave: 'triangle', echo: 0 });
  },
  countedPollen(synth, note, { count }) {
    synth.pluck(note(12 + count * 2), 0.2);
  },
};
