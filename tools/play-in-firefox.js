// Plays levels in the installed Firefox, over the WebDriver BiDi protocol.
// Usage: node tools/play-in-firefox.js [first level] [last level] [port]
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { GAME_URL, bundleAutopilot, createSave, takeOverMouse } from './browser.js';

const [first = 1, last = 3, port = 9333] = process.argv.slice(2).map(Number);
const POLL_INTERVAL_MS = 400;
const MAX_POLLS = 90;

class BidiClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.waiting = new Map();
    this.problems = [];
    socket.addEventListener('message', ({ data }) => this.#receive(JSON.parse(data)));
  }

  static async connect(url) {
    for (let i = 0; i < MAX_POLLS; i++) {
      const socket = new WebSocket(url);
      const isOpen = await new Promise((resolve) => {
        socket.addEventListener('open', () => resolve(true));
        socket.addEventListener('error', () => resolve(false));
      });
      if (isOpen) {
        return new BidiClient(socket);
      }
      await sleep(POLL_INTERVAL_MS);
    }
    throw new Error('Firefox did not answer');
  }

  send(method, params) {
    const id = this.nextId++;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.waiting.set(id, { resolve, reject }));
  }

  #receive({ id, type, result, message, params }) {
    if (id) {
      const { resolve, reject } = this.waiting.get(id);
      this.waiting.delete(id);
      if (type === 'error') {
        reject(new Error(message));
      } else {
        resolve(result);
      }
    } else if (['error', 'warn'].includes(params?.level)) {
      this.problems.push(params.text);
    }
  }
}

const profile = mkdtempSync(join(tmpdir(), 'heliotrope-firefox-'));
const firefox = spawn(
  'firefox',
  [
    '--headless',
    '--no-remote',
    '--profile',
    profile,
    '--remote-debugging-port',
    String(port),
    'about:blank',
  ],
  { stdio: 'ignore' },
);

try {
  const client = await BidiClient.connect(`ws://127.0.0.1:${port}/session`);
  await client.send('session.new', { capabilities: {} });
  await client.send('session.subscribe', { events: ['log.entryAdded'] });
  const { contexts } = await client.send('browsingContext.getTree', {});
  const { context } = contexts[0];
  const openPage = () =>
    client.send('browsingContext.navigate', { context, url: GAME_URL, wait: 'complete' });
  const evaluate = async (expression) => {
    const target = { context };
    const answer = await client.send('script.evaluate', { expression, target, awaitPromise: true });
    if (answer.type === 'exception') {
      throw new Error(answer.exceptionDetails.text);
    }
    return answer.result.value;
  };

  await openPage();
  const save = JSON.stringify(createSave(first - 1));
  await evaluate(`localStorage.setItem('heliotrope.v1', ${save})`);
  await openPage();
  await evaluate(`${await bundleAutopilot()}; (${takeOverMouse})()`);
  await evaluate(`document.getElementById('play-button').click()`);

  for (let level = first; level <= last; level++) {
    const hasWon = `heliotrope.screens.current === 'win' &&
      heliotrope.session.levelIndex === ${level - 1}`;
    let polls = 0;
    while (!(await evaluate(hasWon))) {
      if (++polls > MAX_POLLS) {
        throw new Error(`Level ${level} was not finished in time`);
      }
      await sleep(POLL_INTERVAL_MS);
    }
    console.log(`Level ${level}: won in Firefox`);
    await sleep(500);
    if (level < last) {
      await evaluate(`document.getElementById('win-next').click()`);
    }
  }
  client.problems.forEach((problem) => console.error(problem));
  process.exitCode = client.problems.length ? 1 : 0;
} finally {
  firefox.kill();
}
