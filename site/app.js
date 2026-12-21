// The page: one maze request at a time, handed to a worker, with progress and plain-language results.
import { parseSeed, describeOutcome } from './session/session.js';
import { mountBowPicker } from './print-kit/picker.js';

const $ = (id) => document.getElementById(id);
const form = $('request');
const seedInput = $('seed');
const searchBox = $('search');
const button = $('generate');
const status = $('status');
const alertBox = $('alert');
const result = $('result');
const note = $('search-note');
const out = {
  seedUsed: result.querySelector('[data-testid="seed-used"]'),
  moves: result.querySelector('[data-testid="stat-moves"]'),
  pushes: result.querySelector('[data-testid="stat-pushes"]'),
  turns: result.querySelector('[data-testid="stat-turns"]'),
  deadEnds: result.querySelector('[data-testid="stat-dead-ends"]'),
};

const BUILDING = 'Building maze…';
let worker = null;
let running = false;

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./maze-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') status.textContent = `${BUILDING} (trying seed ${data.seed})`;
      else if (data.type === 'done') finish(data.outcome);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      worker.terminate();
      worker = null;
      finish({ kind: 'error' });
    };
  }
  return worker;
}

function showAlert(text) {
  alertBox.textContent = text || '';
  alertBox.hidden = !text;
}

function clearOutput() {
  status.textContent = '';
  showAlert(null);
  result.hidden = true;
  note.hidden = true;
  note.textContent = '';
}

function finish(outcome) {
  running = false;
  button.disabled = false;
  status.textContent = '';
  const { alert, note: noteText } = describeOutcome(outcome);
  if (outcome.kind === 'accepted') {
    out.seedUsed.textContent = String(outcome.seedUsed);
    out.moves.textContent = String(outcome.stats.moves);
    out.pushes.textContent = String(outcome.stats.pushes);
    out.turns.textContent = String(outcome.stats.turns);
    out.deadEnds.textContent = String(outcome.stats.deadEnds);
    note.textContent = noteText || '';
    note.hidden = !noteText;
    result.hidden = false;
    // The status region is the live region: tell assistive tech the run finished and which seed it used.
    status.textContent = `Done. Using seed ${outcome.seedUsed}.`;
  }
  showAlert(alert);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (running) return;
  clearOutput();
  const seed = parseSeed(seedInput.value);
  if (seed === null) {
    showAlert(describeOutcome({ kind: 'invalid-seed', seedEntered: seedInput.value }).alert);
    return;
  }
  running = true;
  button.disabled = true;
  status.textContent = BUILDING;
  try {
    getWorker().postMessage({ seed, search: searchBox.checked });
  } catch {
    // Creating or messaging the worker can throw (e.g. workers blocked); onerror never sees that.
    worker = null;
    finish({ kind: 'error' });
  }
});

mountBowPicker($('bow-picker'), $('bow-files'));
