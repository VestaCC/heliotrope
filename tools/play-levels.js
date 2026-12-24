// Plays levels in the built game, start to finish, in a real browser.
// Usage: node tools/play-levels.js [first level] [last level]
import { createSave, openGame, screenshotPath, startAutopilot, waitForScreen } from './browser.js';

const LEVEL_TIMEOUT_MS = 40000;
const [first = 1, last = 16] = process.argv.slice(2).map(Number);

const { browser, page, problems } = await openGame({ save: createSave(first - 1) });
await startAutopilot(page);
await page.click('#play-button');

for (let level = first; level <= last; level++) {
  await page.waitForFunction(
    (index) => heliotrope.session?.levelIndex === index && heliotrope.screens.current === 'win',
    level - 1,
    { timeout: LEVEL_TIMEOUT_MS },
  );
  await page.waitForTimeout(1200);
  await page.screenshot({ path: screenshotPath(`level-${level}`) });
  const { pollen, seconds } = await page.evaluate(() => {
    const { sim } = heliotrope.session;
    return { pollen: sim.pollenCount, seconds: Math.round(sim.time) };
  });
  console.log(`Level ${level}: won in ${seconds} s with ${pollen} pollen`);
  if (level < last || level === 16) {
    await page.click('#win-next');
  }
}
if (last === 16) {
  await waitForScreen(page, 'ending');
  console.log('The ending plays');
}

await browser.close();
problems.forEach((problem) => console.error(problem));
process.exitCode = problems.length ? 1 : 0;
