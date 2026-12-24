const FADE_MS = 400;

// Shows one menu screen at a time, and covers bigger changes with a fade to black.
export class Screens {
  constructor() {
    this.elements = [...document.querySelectorAll('[data-screen]')];
    this.fade = document.getElementById('fade');
    this.current = null;
    this.shownAt = 0;
    this.isFading = false;
  }

  get currentElement() {
    return this.elements.find((element) => element.dataset.screen === this.current) ?? null;
  }

  // Milliseconds since the current screen appeared.
  get age() {
    return performance.now() - this.shownAt;
  }

  // Pass null to hide all menus.
  show(name, { shouldFocus = true } = {}) {
    this.current = name;
    this.shownAt = performance.now();
    for (const element of this.elements) {
      element.hidden = element.dataset.screen !== name;
    }
    document.activeElement?.blur();
    if (name && shouldFocus) {
      const menu = this.currentElement;
      const button =
        menu.querySelector('.is-primary:enabled') ?? menu.querySelector('button:enabled');
      button?.focus({ preventScroll: true });
    }
  }

  // Runs `change` while the screen is black, then `onVisible`. Ignored during another fade.
  fadeTo(change, onVisible = () => {}) {
    if (this.isFading) {
      return;
    }
    this.isFading = true;
    this.fade.classList.remove('is-clear');
    setTimeout(() => {
      this.isFading = false;
      try {
        change();
      } finally {
        this.reveal();
      }
      onVisible();
    }, FADE_MS);
  }

  reveal() {
    requestAnimationFrame(() => this.fade.classList.add('is-clear'));
  }
}
