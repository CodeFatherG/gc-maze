// The page: one maze request at a time, handed to a worker, with progress and plain-language results.
// The drawer's files can be downloaded only when every fit test passed, and only for the latest run.
import { parseSeed, describeOutcome, outcomeTone, fitSummary } from './session/session.js';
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
const summary = $('fit-summary');
const downloadButtons = { zip: $('download-zip'), stl: $('download-stl') };
const out = {
  seedUsed: result.querySelector('[data-testid="seed-used"]'),
  moves: result.querySelector('[data-testid="stat-moves"]'),
  pushes: result.querySelector('[data-testid="stat-pushes"]'),
  turns: result.querySelector('[data-testid="stat-turns"]'),
  deadEnds: result.querySelector('[data-testid="stat-dead-ends"]'),
  label: result.querySelector('[data-testid="seed-label"]'),
};

const BUILDING = 'Building maze…';
const PHASES = { modelling: 'Modelling drawer…', testing: 'Testing fit…' };
const TYPES = { zip: 'application/zip', stl: 'model/stl' };
let worker = null;
let running = false;
let files = {}; // kind → { name, bytes } for the latest released drawer only

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./maze-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') status.textContent = `${BUILDING} (trying seed ${data.seed})`;
      else if (data.type === 'phase') status.textContent = PHASES[data.phase] ?? status.textContent;
      else if (data.type === 'done') finish(data.outcome);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      worker.terminate();
      worker = null;
      // Between runs (e.g. while warming up) a failure is silent: the next Generate starts a new worker.
      if (running) finish({ kind: 'error' });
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

function setDownloads(available) {
  for (const b of Object.values(downloadButtons)) b.disabled = !available;
}

function clearOutput() {
  status.textContent = '';
  showAlert(null);
  result.hidden = true;
  note.hidden = true;
  note.textContent = '';
  summary.hidden = true;
  files = {};
  setDownloads(false);
}

function finish(outcome) {
  running = false;
  if (outcome.kind === 'error' && worker) {
    // Start the next run in a fresh worker: some browsers remember a failed script load per worker.
    worker.terminate();
    worker = null;
  }
  button.disabled = false;
  status.textContent = '';
  const { alert, note: noteText } = describeOutcome(outcome);
  if (outcome.kind === 'accepted') {
    out.seedUsed.textContent = String(outcome.seedUsed);
    out.moves.textContent = String(outcome.stats.moves);
    out.pushes.textContent = String(outcome.stats.pushes);
    out.turns.textContent = String(outcome.stats.turns);
    out.deadEnds.textContent = String(outcome.stats.deadEnds);
    out.label.textContent = outcome.label ?? '';
    note.textContent = noteText || '';
    note.hidden = !noteText;
    const drawer = outcome.drawer;
    if (drawer?.released) {
      files = Object.fromEntries(drawer.files.map((f) => [f.kind, { name: f.name, bytes: f.bytes }]));
      summary.textContent = fitSummary(drawer.wallsBlocked);
      summary.hidden = false;
    }
    setDownloads(Boolean(drawer?.released));
    result.hidden = false;
    // The status region is the live region: tell assistive tech the run finished and which seed it used.
    status.textContent = `Done. Using seed ${outcome.seedUsed}.`;
  }
  showAlert(alert, outcomeTone(outcome));
}

/** Save one of the latest run's files through a temporary link. */
function save(kind) {
  const file = files[kind];
  if (!file) return;
  const url = URL.createObjectURL(new Blob([file.bytes], { type: TYPES[kind] }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the URL after click() returns, so release it a little later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

downloadButtons.zip.addEventListener('click', () => save('zip'));
downloadButtons.stl.addEventListener('click', () => save('stl'));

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

// Start the worker now so the geometry kernel is ready by the time the Maker presses Generate.
// If workers can't start, say nothing yet: Generate tries again and reports it.
try {
  getWorker();
} catch {
  worker = null;
}
