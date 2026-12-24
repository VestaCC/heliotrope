import { mkdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { chromium } from 'playwright-core';

const CHROMIUM =
  process.env.CHROMIUM ??
  join(homedir(), '.cache/ms-playwright/chromium-1260/chrome-linux64/chrome');

export const GAME_URL = pathToFileURL(resolve('dist/index.html')).href;
const SCREENSHOTS = process.env.SCREENSHOTS ?? join(tmpdir(), 'heliotrope');
mkdirSync(SCREENSHOTS, { recursive: true });

export function screenshotPath(name) {
  return join(SCREENSHOTS, `${name}.png`);
}

// A save, as the game stores it, with the first `finished` levels done.
export function createSave(finished, { except = [] } = {}) {
  const levels = {};
  for (let i = 0; i < finished; i++) {
    if (!except.includes(i)) {
      levels[i] = { pollen: 3, time: 30 };
    }
  }
  return JSON.stringify({ levels, open: Math.min(16, finished + 1) });
}

// Opens the built game in Chromium. `problems` collects everything the page complains about.
export async function openGame({ width = 1280, height = 720, isTouch = false, save = null } = {}) {
  const browser = await chromium.launch({
    executablePath: CHROMIUM,
    args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'],
  });
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: isTouch,
    isMobile: isTouch,
    deviceScaleFactor: isTouch ? 2 : 1,
  });
  if (save) {
    await context.addInitScript((stored) => {
      localStorage.setItem('heliotrope.v1', localStorage.getItem('heliotrope.v1') ?? stored);
    }, save);
  }
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.stack));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) {
      problems.push(message.text());
    }
  });
  await page.goto(GAME_URL);
  await page.waitForFunction(() => window.heliotrope?.screens.current === 'title');
  await page.waitForTimeout(500);
  return { browser, page, problems };
}

export function waitForScreen(page, name, timeout = 9000) {
  return page.waitForFunction((screen) => heliotrope.screens.current === screen, name, { timeout });
}

export async function bundleAutopilot() {
  const { outputFiles } = await esbuild.build({
    stdin: {
      contents: `import { Autopilot } from './src/autopilot/autopilot.js';
        window.Autopilot = Autopilot;`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
  });
  return outputFiles[0].text;
}

// Runs in the page. Lets the autopilot play with real mouse events, one set per frame.
export function takeOverMouse() {
  const canvas = document.getElementById('game');
  const held = { blaze: false, prune: false };
  let sim = null;
  let autopilot = null;

  const press = (action, button, isPressed, position) => {
    if (held[action] !== isPressed) {
      held[action] = isPressed;
      const buttons = Number(held.blaze) + Number(held.prune) * 2;
      const options = { bubbles: true, button, buttons, ...position };
      canvas.dispatchEvent(new MouseEvent(isPressed ? 'mousedown' : 'mouseup', options));
    }
  };
  const playFrame = () => {
    requestAnimationFrame(playFrame);
    const { session, screens } = heliotrope;
    if (!session || screens.current || screens.isFading) {
      return;
    }
    if (session.sim !== sim) {
      sim = session.sim;
      autopilot = new Autopilot(sim);
      held.blaze = false;
      held.prune = false;
    }
    const input = autopilot.step();
    const { x: clientX, y: clientY } = session.view.cameraRig.worldToScreen(input.x, input.y);
    const position = { clientX, clientY };
    const move = { bubbles: true, pointerType: 'mouse', movementX: 5, ...position };
    canvas.dispatchEvent(new PointerEvent('pointermove', move));
    press('blaze', 0, input.blaze, position);
    press('prune', 2, input.prune, position);
  };
  playFrame();
}

export async function startAutopilot(page) {
  await page.addScriptTag({ content: await bundleAutopilot() });
  await page.evaluate(takeOverMouse);
}
