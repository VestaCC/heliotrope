import './styles/main.css';
import { App } from './app/app.js';
import { Renderer } from './render/renderer.js';

function createRenderer() {
  try {
    return new Renderer(document.getElementById('game'));
  } catch (error) {
    console.error(error);
    return null;
  }
}

const renderer = createRenderer();
if (renderer) {
  const app = new App(renderer);
  app.start();
  // For the browser checks in tools/.
  window.heliotrope = app;
} else {
  document.querySelector('main').hidden = true;
  document.getElementById('no-webgl').hidden = false;
  document.getElementById('fade').remove();
}
