// Checks menus, keys, touch and layout of the built game in a real browser.
// Usage: node tools/check-interface.js [menus|keys|climb|phones|widths]...
import assert from 'node:assert/strict';
import { createSave, openGame, screenshotPath, startAutopilot, waitForScreen } from './browser.js';

const SMALLEST_TARGET = 40;
const PHONES = [
  [320, 568],
  [390, 844],
  [740, 360],
];
const WINDOWS = [
  [320, 480],
  [320, 568],
  [390, 844],
  [768, 1024],
  [844, 390],
  [1024, 600],
  [1280, 577],
  [1280, 720],
  [1440, 900],
  [1600, 521],
  [1920, 1080],
  [2560, 1080],
  [2560, 1440],
  [3840, 2160],
];

const currentScreen = (page) => page.evaluate(() => heliotrope.screens.current);
const finishedCount = (page) => page.evaluate(() => heliotrope.progress.finishedCount);
const levelIndex = (page) => page.evaluate(() => heliotrope.session.levelIndex);

function waitForGame(page) {
  return page.waitForFunction(() => {
    const { session, screens } = heliotrope;
    return session && screens.current === null && !screens.isFading;
  });
}

function winLevel(page) {
  return page.evaluate(() => {
    for (const plant of heliotrope.session.sim.plants) {
      plant.hasBloomed = true;
      plant.bud.isOpen = true;
    }
  });
}

async function holdKey(page, key, repeats) {
  for (let i = 0; i < repeats; i++) {
    await page.keyboard.down(key);
    await page.waitForTimeout(40);
  }
}

const checks = {
  async menus(page) {
    assert.match(await page.textContent('#play-button'), /2-4/);
    await page.click('#play-button');
    await waitForGame(page);
    await winLevel(page);
    await waitForScreen(page, 'win');
    assert.equal(await page.textContent('#win-next'), 'See the planet');
    await page.waitForTimeout(400);
    await page.click('#win-next');
    await waitForScreen(page, 'ending');
    await page.waitForTimeout(700);
    await page.screenshot({ path: screenshotPath('ending') });
    await page.click('#ending-done');

    await page.click('#settings-button');
    await page.dblclick('#erase-button');
    assert.equal(await finishedCount(page), 16, 'a double click does not erase');
    await page.waitForTimeout(800);
    await page.click('#erase-button');
    assert.equal(await finishedCount(page), 0);
    await page.keyboard.press('Escape');

    for (const [button, screen] of [
      ['#levels-button', 'levels'],
      ['#notes-button', 'notes'],
    ]) {
      await page.click(button);
      await waitForScreen(page, screen);
      await page.waitForTimeout(500);
      await page.screenshot({ path: screenshotPath(screen) });
      await page.click(`[data-screen=${screen}] .back-button`);
      await waitForScreen(page, 'title');
    }
  },

  async keys(page) {
    await page.keyboard.press('Enter');
    await waitForGame(page);
    await holdKey(page, 'Space', 6);
    assert.ok(await page.evaluate(() => heliotrope.session.sim.sun.heat > 0.5));
    await winLevel(page);
    await holdKey(page, 'Space', 85);
    assert.equal(await currentScreen(page), 'win');
    await page.keyboard.up('Space');
    await page.waitForTimeout(600);
    assert.equal(await currentScreen(page), 'win', 'letting go of Space leaves the results up');

    await page.keyboard.press('Enter');
    await waitForGame(page);
    assert.equal(await levelIndex(page), 1);
    await page.keyboard.press('Escape');
    await page.click('#skip-button');
    await waitForGame(page);
    assert.equal(await levelIndex(page), 2);

    await page.keyboard.press('KeyP');
    await page.click('#pause-settings-button');
    assert.ok(await page.isHidden('#hud'));
    await page.screenshot({ path: screenshotPath('settings-in-game') });
    await page.keyboard.press('Escape');
    assert.equal(await currentScreen(page), 'pause');
    await page.keyboard.press('Escape');
    assert.equal(await currentScreen(page), null);

    await page.keyboard.press('KeyP');
    await page.click('#restart-button');
    await page.keyboard.press('KeyP');
    assert.equal(await currentScreen(page), 'pause', 'keys wait for the fade');
    await waitForGame(page);

    await page.keyboard.press('KeyR');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await waitForScreen(page, 'pause');
    const startX = await page.evaluate(() => heliotrope.session.sim.sun.x);
    await page.keyboard.press('Escape');
    await holdKey(page, 'ArrowRight', 15);
    await page.keyboard.up('ArrowRight');
    assert.ok((await page.evaluate(() => heliotrope.session.sim.sun.x)) > startX + 2);
  },

  async climb(page) {
    await page.click('#climb-button');
    await waitForGame(page);
    await startAutopilot(page);
    const hints = new Set();
    for (let i = 0; i < 60; i++) {
      hints.add(await page.textContent('#hud-hint'));
      await page.waitForTimeout(400);
    }
    assert.ok(hints.size > 1, 'the climb explains its obstacles');
    assert.match(await page.textContent('#hud-name'), /^\d+ m$/);
    await page.screenshot({ path: screenshotPath('climb') });

    await page.evaluate(() => {
      const { sim } = heliotrope.session;
      sim.frostHeight = sim.plants[0].y + 0.1;
    });
    await waitForScreen(page, 'climb-over');
    assert.equal(await page.evaluate(() => heliotrope.session.sim.sun.heat), 0);
    assert.equal(await page.evaluate(() => heliotrope.progress.climb.runs), 1);
    await page.waitForTimeout(400);
    await page.click('#climb-again');
    await waitForGame(page);
  },
};

async function checkButtonsFit(page, name) {
  const misfits = await page.evaluate((smallest) => {
    const buttons = [...document.querySelectorAll('button')];
    const visible = buttons.filter(
      (button) => button.offsetParent && !button.closest('.scroll-area'),
    );
    return visible
      .filter((button) => {
        const { left, right, width, height } = button.getBoundingClientRect();
        return left < -1 || right > innerWidth + 1 || width < smallest || height < smallest;
      })
      .map((button) => button.id);
  }, SMALLEST_TARGET);
  assert.deepEqual(misfits, [], name);
  await page.screenshot({ path: screenshotPath(name) });
}

// Drags with one finger while another holds the blaze button.
async function checkTouchPlay(page, width, height) {
  const session = await page.context().newCDPSession(page);
  const { x, y } = await page.evaluate(() => {
    const {
      left,
      top,
      width: size,
    } = document.getElementById('blaze-button').getBoundingClientRect();
    return { x: left + size / 2, y: top + size / 2 };
  });
  const finger = { x: width / 2, y: height / 2, id: 1 };
  const send = (type, touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [finger]);
  await send('touchStart', [finger, { x, y, id: 2 }]);
  await page.waitForTimeout(400);
  const heat = await page.evaluate(() => heliotrope.session.sim.sun.heat);
  await send('touchEnd', []);
  await page.waitForTimeout(500);
  const heatAfter = await page.evaluate(() => heliotrope.session.sim.sun.heat);
  assert.ok(heat > 0.5, 'the blaze button works while dragging');
  assert.equal(heatAfter, 0, 'letting go stops the blaze');
}

async function checkPhone(width, height) {
  const { browser, page, problems } = await openGame({
    width,
    height,
    isTouch: true,
    save: createSave(13),
  });
  const name = (screen) => `phone-${width}-${screen}`;
  await checkButtonsFit(page, name('title'));
  await page.tap('#play-button');
  await waitForGame(page);
  await page.waitForTimeout(400);
  await checkButtonsFit(page, name('play'));
  await checkTouchPlay(page, width, height);
  await page.tap('#hud-pause');
  await checkButtonsFit(page, name('pause'));
  await page.tap('#pause-settings-button');
  await checkButtonsFit(page, name('settings'));
  await checkColumns(page);
  await page.tap('#settings-screen .back-button');
  assert.equal(await currentScreen(page), 'pause');
  await page.tap('#resume-button');
  await winLevel(page);
  await waitForScreen(page, 'win');
  await page.waitForTimeout(1000);
  await checkButtonsFit(page, name('win'));
  await browser.close();
  assert.deepEqual(problems, []);
}

// No heading may be wider than its column, in any window.
async function checkHeadings(page) {
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(80);
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll('h1, h2')]
        .filter((heading) => heading.offsetParent)
        .filter((heading) => {
          const text = document.createRange();
          text.selectNodeContents(heading);
          const { left, right } = text.getBoundingClientRect();
          const column = heading.closest('.column').getBoundingClientRect();
          return left < column.left - 1 || right > column.right + 1 || right > innerWidth;
        })
        .map((heading) => heading.textContent),
    );
    assert.deepEqual(cut, [], `cut off at ${width} by ${height}`);
    if (width > 700 && height > 500) {
      await checkColumns(page);
    }
  }
}

// The title menu and the settings must fit without scrolling, which nothing hints at.
async function checkColumns(page) {
  const hidden = await page.evaluate(() => {
    const { scrollHeight, clientHeight } = heliotrope.screens.currentElement.firstElementChild;
    return scrollHeight - clientHeight;
  });
  assert.ok(hidden <= 1, `${hidden} pixels hidden on the ${await currentScreen(page)} screen`);
}

async function checkWidths() {
  const { browser, page, problems } = await openGame({ save: createSave(16) });
  await checkHeadings(page);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: screenshotPath('title-1920') });
  await page.evaluate(() => heliotrope.openSettings());
  await checkHeadings(page);
  await page.evaluate(() => heliotrope.openEnding());
  await checkHeadings(page);
  await browser.close();
  assert.deepEqual(problems, []);
}

async function run(name) {
  if (name === 'phones') {
    for (const [width, height] of PHONES) {
      await checkPhone(width, height);
    }
  } else if (name === 'widths') {
    await checkWidths();
  } else {
    const save = name === 'menus' ? createSave(16, { except: [7] }) : null;
    const { browser, page, problems } = await openGame({ save });
    await checks[name](page);
    await browser.close();
    assert.deepEqual(problems, []);
  }
  console.log(`${name}: fine`);
}

const names =
  process.argv.length > 2 ? process.argv.slice(2) : [...Object.keys(checks), 'phones', 'widths'];
for (const name of names) {
  await run(name);
}
