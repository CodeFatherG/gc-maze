// One maze request at a time, handed to the worker (site/maze-worker.js), with progress and results.
import { useEffect, useReducer, useRef } from 'react';
import { flushSync } from 'react-dom';
import { parseSeed } from '../../site/session/session.js';
import { initialRun, runReducer } from './run-state.js';

/** [state, request(seedText, search)] */
export function useMazeRun() {
  const [state, dispatch] = useReducer(runReducer, initialRun);
  const worker = useRef(null);
  const running = useRef(false);

  const finish = (outcome) => {
    running.current = false;
    dispatch({ type: 'finish', outcome });
  };

  const getWorker = () => {
    if (!worker.current) {
      // Document-relative: the bundle lives in build/, the worker beside index.html.
      const w = new Worker('maze-worker.js', { type: 'module' });
      // Handlers by property, not addEventListener: a stand-in Worker may offer only these.
      w.onmessage = ({ data }) => {
        if (data.type === 'progress') dispatch({ type: 'progress', seed: data.seed });
        else if (data.type === 'done') finish(data.outcome);
      };
      w.onerror = (e) => {
        e.preventDefault();
        w.terminate();
        worker.current = null;
        finish({ kind: 'error' });
      };
      worker.current = w;
    }
    return worker.current;
  };

  const request = (seedText, search) => {
    if (running.current) return;
    const seed = parseSeed(seedText);
    if (seed === null) {
      flushSync(() => dispatch({ type: 'invalid', seedEntered: seedText }));
      return;
    }
    running.current = true;
    // Render now, so Generate is disabled and the status says so before this click handler returns.
    flushSync(() => dispatch({ type: 'start' }));
    try {
      getWorker().postMessage({ seed, search });
    } catch {
      // Creating or messaging the worker can throw (e.g. workers blocked); onerror never sees that.
      worker.current = null;
      finish({ kind: 'error' });
    }
  };

  useEffect(() => () => worker.current?.terminate(), []);
  return [state, request];
}
