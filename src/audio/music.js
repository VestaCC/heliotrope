import { noteToFrequency } from './synth.js';

const BEAT_SECONDS = 0.44;
const BEATS_PER_BAR = 16;
const CHECK_INTERVAL_MS = 120;
const LOOK_AHEAD_SECONDS = 0.4;

// Slow chords with a scatter of plucked notes on top, made up as it goes along.
export class Music {
  constructor(synth, getScale) {
    this.synth = synth;
    this.getScale = getScale;
    this.beat = 0;
    this.nextBeatTime = synth.now + 0.1;
    setInterval(() => this.#scheduleBeats(), CHECK_INTERVAL_MS);
  }

  // Timers are imprecise, so beats are queued a little ahead on the audio clock.
  #scheduleBeats() {
    const { synth } = this;
    if (synth.context.state !== 'running') {
      return;
    }
    if (this.nextBeatTime < synth.now - 1) {
      this.nextBeatTime = synth.now + 0.05;
    }
    while (this.nextBeatTime < synth.now + LOOK_AHEAD_SECONDS) {
      if (synth.channels.music.isEnabled) {
        this.#playBeat();
      }
      this.beat++;
      this.nextBeatTime += BEAT_SECONDS;
    }
  }

  #playBeat() {
    const scale = this.getScale();
    const beatInBar = this.beat % BEATS_PER_BAR;
    if (beatInBar === 0) {
      const bar = this.beat / BEATS_PER_BAR;
      this.#playChord(scale, scale.chords[bar % scale.chords.length]);
    }
    if (Math.random() < pluckChance(beatInBar)) {
      const step = scale.steps[Math.floor(Math.random() * scale.steps.length)];
      const octave = 2 + Math.floor(Math.random() * 2);
      const delay = this.nextBeatTime - this.synth.now;
      const volume = 0.045 + Math.random() * 0.03;
      this.synth.pluck(scale.root + step + octave * 12, volume, delay, 'music');
    }
  }

  #playChord({ root }, chord) {
    const { synth, nextBeatTime } = this;
    chord.forEach((semitones, i) => {
      const frequency = noteToFrequency(root + semitones);
      // Two slightly detuned copies sound warmer than one.
      for (const detune of [-0.03, 0.03]) {
        synth.playPad(frequency * 2 ** (detune / 12), nextBeatTime, 7.6, 0.032 - i * 0.004);
      }
    });
    synth.playTone(noteToFrequency(root - 12 + chord[0]), {
      delay: nextBeatTime - synth.now,
      duration: 6,
      volume: 0.09,
      attack: 0.3,
      echo: 0,
      channel: 'music',
    });
  }
}

function pluckChance(beatInBar) {
  if (beatInBar % 4 === 0) {
    return 0.42;
  }
  return beatInBar % 2 === 0 ? 0.2 : 0.06;
}
