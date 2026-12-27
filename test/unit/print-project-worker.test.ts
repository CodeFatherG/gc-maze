// The page asks a worker for the print project, and must always hear back: a Maker would otherwise wait for a download that never comes.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { makeProject } from '../../src/infrastructure/maker-session/index.ts';
import { serveProjects } from '../../src/infrastructure/maker-session/worker/protocol.ts';
import type { PrintProjectRequest } from '../../src/domain/maker-session/index.ts';
import { FIRST_CHOICE, PRINTERS } from '../../src/domain/print-kit/index.ts';

const REQUEST: PrintProjectRequest = { seed: 70, printer: PRINTERS[0], colours: FIRST_CHOICE.colours, parts: [] };

const page = globalThis as { Worker?: unknown; self?: unknown };
const before = { Worker: page.Worker, self: page.self };
afterEach(() => Object.assign(page, before));

/** A worker whose code is `run`, in place of the browser's. */
function standIn(run: (worker: FakeWorker) => void) {
  const started: FakeWorker[] = [];
  page.Worker = class extends FakeWorker {
    constructor() {
      super(run);
      started.push(this);
    }
  };
  return started;
}
class FakeWorker {
  onmessage?: (event: { data: unknown }) => void;
  onerror?: (event: { preventDefault(): void }) => void;
  asked: unknown;
  ended = false;
  readonly run: (worker: FakeWorker) => void;
  constructor(run: (worker: FakeWorker) => void) {
    this.run = run;
  }
  postMessage(data: unknown) {
    this.asked = data;
    setImmediate(() => this.run(this));
  }
  terminate() {
    this.ended = true;
  }
}
/** Answers as the project worker does, making projects with `make`. */
const serving = (make: (request: PrintProjectRequest) => Uint8Array<ArrayBuffer>) => (worker: FakeWorker) => {
  const scope: { onmessage?: (event: { data: unknown }) => void; postMessage(data: unknown): void } = {
    postMessage: (data) => worker.onmessage?.({ data }),
  };
  page.self = scope;
  serveProjects(make);
  scope.onmessage?.({ data: worker.asked });
};

test("the worker's project comes back, made from what the page asked for, and the worker is ended", async () => {
  const started = standIn(serving(({ seed }) => new Uint8Array([seed])));
  assert.deepEqual(await makeProject(REQUEST, new AbortController().signal), new Uint8Array([REQUEST.seed]));
  assert.deepEqual(started.map(({ ended }) => ended), [true]);
});

test('a project that fails in the worker, or a worker that breaks, is heard, and the worker is ended', async () => {
  const broken = {
    'the project fails': serving(() => {
      throw new Error('a part does not fit the bed');
    }),
    'the worker breaks': (worker: FakeWorker) => worker.onerror?.({ preventDefault() {} }),
  };
  for (const [how, run] of Object.entries(broken)) {
    const started = standIn(run);
    await assert.rejects(makeProject(REQUEST, new AbortController().signal), /not made/, how);
    assert.deepEqual(started.map(({ ended }) => ended), [true], how);
  }
});

test('giving up on a project ends its worker, and one given up on before it began starts none', async () => {
  const started = standIn(() => {}); // never answers
  const giveUp = new AbortController();
  const making = makeProject(REQUEST, giveUp.signal);
  giveUp.abort();
  await assert.rejects(making, { name: 'AbortError' });
  assert.deepEqual(started.map(({ ended }) => ended), [true]);
  await assert.rejects(makeProject(REQUEST, giveUp.signal), { name: 'AbortError' });
  assert.equal(started.length, 1);
});
