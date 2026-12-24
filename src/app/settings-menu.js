import { byId } from '../ui/dom.js';

const SWITCHES = { 'music-switch': 'music', 'effects-switch': 'effects', 'shake-switch': 'shake' };
// A double click is not a decision to erase everything.
const SHORTEST_CONFIRMATION_MS = 700;

export class SettingsMenu {
  constructor(progress, { onButton, onChange, onErase }) {
    this.progress = progress;
    this.eraseAskedAt = null;
    for (const [id, setting] of Object.entries(SWITCHES)) {
      onButton(id, () => {
        progress.settings[setting] = !progress.settings[setting];
        progress.save();
        onChange();
        this.refresh();
      });
    }
    onButton('fullscreen-button', () => this.#toggleFullscreen());
    onButton('erase-button', () => this.#erase(onErase));
    document.addEventListener('fullscreenchange', () => this.refresh());
  }

  open({ canErase }) {
    this.eraseAskedAt = null;
    byId('erase-button').textContent = 'Erase progress';
    byId('erase-button').hidden = !canErase;
    this.refresh();
  }

  refresh() {
    for (const [id, setting] of Object.entries(SWITCHES)) {
      byId(id).setAttribute('aria-checked', String(this.progress.settings[setting]));
    }
    const button = byId('fullscreen-button');
    button.hidden = !document.fullscreenEnabled;
    button.textContent = document.fullscreenElement ? 'Leave fullscreen' : 'Fullscreen';
  }

  async #toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      byId('fullscreen-button').textContent = 'Not available here';
    }
  }

  #erase(onErase) {
    const button = byId('erase-button');
    if (this.eraseAskedAt === null) {
      this.eraseAskedAt = performance.now();
      button.textContent = 'Press again to erase everything';
    } else if (performance.now() - this.eraseAskedAt > SHORTEST_CONFIRMATION_MS) {
      this.eraseAskedAt = null;
      this.progress.erase();
      button.textContent = 'Progress erased';
      onErase();
    }
  }
}
