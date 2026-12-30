// Maker Session: has one job done by a worker of its own, started only when it is wanted and ended with it.
import { listenForAnswer, postJob, type Jobs } from './worker/protocol.ts';

/** What this worker makes. Rejects when it can't, and as soon as `signal` aborts. */
export async function askWorker<Script extends keyof Jobs>(
  script: Script, request: Jobs[Script]['request'], signal: AbortSignal,
): Promise<Jobs[Script]['made']> {
  signal.throwIfAborted();
  // Document-relative, like the maze worker: it lies beside index.html.
  const worker = new Worker(script, { type: 'module' });
  try {
    return await new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      const failed = () => reject(new Error(`${script}: not made`));
      listenForAnswer<Script>(worker, { answer: (answer) => (answer.type === 'made' ? resolve(answer.made) : failed()), error: failed });
      postJob<Script>(worker, request);
    });
  } finally {
    worker.terminate();
  }
}
