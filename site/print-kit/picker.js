// Bow picker: ten radio options with thumbnails; the panel offers only the chosen bow's files.
import { BOWS, DEFAULT_BOW, PARTS_DIR, bowByLetter } from './print-kit.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function renderPanel(panel, bow) {
  const links = bow.files.map(({ file, colour, what }) =>
    el('li', {},
      el('a', { href: PARTS_DIR + file, download: file }, `${what} (${colour})`),
      el('span', { className: 'file' }, file)));
  const notes = el('ul', { className: 'bow-notes' }, ...bow.notes.map((n) => el('li', {}, n)));
  notes.dataset.testid = 'bow-notes';
  panel.replaceChildren(
    el('p', { className: 'chosen' }, `Your bow: ${bow.label}. Colour: ${bow.colour}.`),
    el('ul', { className: 'parts' }, ...links),
    notes,
  );
}

/** Fill the fieldset with the bow options and keep the panel in step with the choice. */
export function mountBowPicker(fieldset, panel) {
  // Announce only the choice, after the Maker makes one; not the whole panel, and not on load.
  const announce = el('p', { className: 'visually-hidden' });
  announce.setAttribute('aria-live', 'polite');
  fieldset.after(announce);
  const grid = el('div', { className: 'bow-grid' });
  for (const bow of BOWS) {
    const radio = el('input', { type: 'radio', name: 'bow', value: bow.letter, checked: bow.letter === DEFAULT_BOW });
    const img = el('img', { src: bow.thumbnail, alt: '', width: 240, height: 184, decoding: 'async' });
    grid.append(el('label', { className: 'bow' }, img, el('span', {}, radio, ` ${bow.label}`)));
  }
  fieldset.append(grid);
  fieldset.addEventListener('change', (e) => {
    const bow = bowByLetter(e.target.value);
    if (!bow) return;
    renderPanel(panel, bow);
    announce.textContent = `${bow.label} chosen. Colour: ${bow.colour}.`;
  });
  renderPanel(panel, bowByLetter(DEFAULT_BOW));
}
