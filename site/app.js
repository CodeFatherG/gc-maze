// The page: one maze request at a time, handed to a worker, with progress and plain-language results.
import { parseSeed, describeOutcome, outcomeTone } from './session/session.js';
import { mountBowPicker } from './print-kit/picker.js';
import { mountAccordions } from './layout/accordion.js';

const $ = (id) => document.getElementById(id);
const form = $('request');
const seedInput = $('seed');
const searchBox = $('search');
const button = $('generate');
const status = $('status');
const alertBox = $('alert');
const result = $('result');
const note = $('search-note');
const checkHint = $('check-hint');
const seedEcho = document.querySelector('.seed-echo');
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

/** Show a message styled by how serious it is ('notice' or 'problem'), or clear it. */
function showAlert(text, tone) {
  alertBox.textContent = text || '';
  alertBox.hidden = !text;
  if (text && tone) alertBox.dataset.tone = tone;
  else delete alertBox.dataset.tone;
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
  showAlert(alert, outcomeTone(outcome));
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (running) return;
  clearOutput();
  checkHint.hidden = true;
  const seed = parseSeed(seedInput.value);
  if (seed === null) {
    const invalid = { kind: 'invalid-seed', seedEntered: seedInput.value };
    showAlert(describeOutcome(invalid).alert, outcomeTone(invalid));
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

// Phone bar: the Seed field scrolls away, so the bar beside Generate repeats it.
const echoSeed = () => { seedEcho.textContent = `Seed ${seedInput.value.trim()}`; };
seedInput.addEventListener('input', echoSeed);
echoSeed();

mountBowPicker($('bow-picker'), $('bow-files'));
mountAccordions([$('fixed-parts'), $('bow'), $('print-notes')]);
