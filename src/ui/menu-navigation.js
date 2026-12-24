const ARROWS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const SCROLL_STEP = 120;

function centerOf(element) {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

// Moves the focus to the closest button in the direction of an arrow key, or scrolls
// when there is none.
// Returns whether the key was one of the arrows.
export function moveFocus(menu, keyCode) {
  const direction = ARROWS[keyCode];
  if (!direction) {
    return false;
  }
  const buttons = [...menu.querySelectorAll('button:enabled')].filter(
    (button) => button.offsetParent,
  );
  const current = document.activeElement;
  if (!buttons.includes(current)) {
    buttons[0]?.focus();
    return true;
  }
  const [directionX, directionY] = direction;
  const origin = centerOf(current);
  const options = buttons
    .map((button) => {
      const { x, y } = centerOf(button);
      const ahead = (x - origin.x) * directionX + (y - origin.y) * directionY;
      const aside = Math.abs((x - origin.x) * directionY) + Math.abs((y - origin.y) * directionX);
      return { button, ahead, distance: ahead + aside * 2 };
    })
    .filter(({ ahead }) => ahead > 5)
    .sort((a, b) => a.distance - b.distance);
  if (options.length > 0) {
    options[0].button.focus();
  } else {
    menu.querySelector('.scroll-area')?.scrollBy(0, directionY * SCROLL_STEP);
  }
  return true;
}
