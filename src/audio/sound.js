import { Music } from './music.js';
import { getScale, getScaleNote } from './scales.js';
import { SOUND_EFFECTS } from './sound-effects.js';
import { Synth } from './synth.js';

const MIN_SECONDS_BETWEEN_GROWTH_NOTES = 0.09;

export class Sound {
  constructor({ music, effects }) {
    this.settings = { music, effects };
    this.synth = null;
    this.chapter = 0;
    this.lastGrowthNote = -Infinity;
  }

  // Browsers only allow sound after a click or key press, so call this from those.
  unlock() {
    if (this.synth) {
      if (!document.hidden) {
        this.wake();
      }
      return;
    }
    try {
      this.synth = new Synth();
      new Music(this.synth, () => getScale(this.chapter));
      this.setEnabled(this.settings);
    } catch {
      // The game is fine without sound.
      this.synth = null;
    }
  }

  setEnabled({ music, effects }) {
    this.settings = { music, effects };
    this.synth?.setEnabled('music', music);
    this.synth?.setEnabled('effects', effects);
  }

  setFireLevel(level) {
    this.synth?.setFireLevel(level);
  }

  play(event) {
    const playEffect = SOUND_EFFECTS[event.type];
    if (!playEffect || !this.synth || !this.settings.effects) {
      return;
    }
    if (event.type === 'grew') {
      if (this.synth.now - this.lastGrowthNote < MIN_SECONDS_BETWEEN_GROWTH_NOTES) {
        return;
      }
      this.lastGrowthNote = this.synth.now;
    }
    const scale = getScale(this.chapter);
    playEffect(this.synth, (step) => getScaleNote(scale, step), event);
  }

  sleep() {
    this.synth?.context.suspend().catch(() => {});
  }

  wake() {
    this.synth?.context.resume().catch(() => {});
  }
}
