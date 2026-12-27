// Maker Session: has a print project made by a worker of its own, started only when one is wanted and ended with it.
import type { PrintProjectRequest } from '../../domain/maker-session/index.ts';
import { listenForProject, postProject } from './worker/protocol.ts';

/** The project's bytes. Rejects when it can't be made, and as soon as `signal` aborts. */
export async function makeProject(request: PrintProjectRequest, signal: AbortSignal): Promise<Uint8Array> {
  signal.throwIfAborted();
  // Document-relative, like the maze worker: it lies beside index.html.
  const worker = new Worker('print-project-worker.js', { type: 'module' });
  try {
    return await new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      const failed = () => reject(new Error('the print project was not made'));
      listenForProject(worker, { answer: (answer) => (answer.type === 'made' ? resolve(answer.bytes) : failed()), error: failed });
      postProject(worker, request);
    });
  } finally {
    worker.terminate();
  }
}
