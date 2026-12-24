import { moveFocus } from '../ui/menu-navigation.js';

// Runs `actions` by key code, and lets the arrow keys walk through menus.
export function connectShortcuts(screens, actions, onAnyKey) {
  window.addEventListener('keydown', (event) => {
    const { code, repeat } = event;
    if (repeat && (code === 'Space' || code === 'Enter')) {
      // A key still held from playing must not press a button that has just appeared.
      event.preventDefault();
    }
    if (repeat || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    onAnyKey();
    if (code in actions) {
      actions[code]();
    } else if (screens.current && moveFocus(screens.currentElement, code)) {
      event.preventDefault();
    }
  });
}
