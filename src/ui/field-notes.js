import { LEVELS, levelLabel } from '../game/levels.js';
import { getLevelIcon } from './icons.js';

// Lists the plant fact of every level. Unfinished levels keep theirs secret.
export function renderFieldNotes(container, progress) {
  container.innerHTML = LEVELS.map((level, i) => {
    const isFound = progress.results[i] !== null;
    const title = isFound ? level.fact.title : 'Not found yet';
    const text = isFound ? level.fact.text : `Finish ${levelLabel(i)} to read this note.`;
    return `
      <article class="field-note ${isFound ? '' : 'is-locked'}">
        <img alt="" src="${getLevelIcon(level)}"><h3>${title}</h3><p>${text}</p>
      </article>`;
  }).join('');
  container.scrollTop = 0;
}
