// One maze request at a time, handed to the worker (site/maze-worker.js): the maze, then the drawer and its
// fit tests. The drawer's files can be saved only when every fit test passed, and only for the latest run.
import { useEffect, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { parseSeed } from '../../site/session/session.js';
import { initialRun, runReducer } from './run-state.js';

const TYPES = { zip: 'application/zip', stl: 'model/stl', png: 'image/png' };

/**
 * [state, request(seedText, search), save(kind), sheetUrl (the latest released solution sheet, or null),
 *  toggleRoute() (show or hide the route on the map)]
 */
export function useMazeRun() {
  const [state, dispatch] = useReducer(runReducer, initialRun);
  const [sheetUrl, setSheetUrl] = useState(null);
  const sheet = useRef(null); // the URL behind sheetUrl, so it can be released when replaced

  /** Show the given sheet (PNG bytes), or none; the previous one's URL is released. */
  const showSheet = (bytes) => {
    if (sheet.current) URL.revokeObjectURL(sheet.current);
    sheet.current = bytes ? URL.createObjectURL(new Blob([bytes], { type: TYPES.png })) : null;
    setSheetUrl(sheet.current);
  };
  const worker = useRef(null);
  const running = useRef(false);
  const files = useRef({}); // kind → { name, bytes } for the latest released drawer only

  const finish = (outcome) => {
    running.current = false;
    if (outcome.kind === 'error' && worker.current) {
      // Start the next run in a fresh worker: some browsers remember a failed script load per worker.
      worker.current.terminate();
      worker.current = null;
    }
    const drawer = outcome.drawer;
    if (drawer?.released) {
      files.current = Object.fromEntries(drawer.files.map((f) => [f.kind, { name: f.name, bytes: f.bytes }]));
      showSheet(files.current.png?.bytes ?? null);
    }
    dispatch({ type: 'finish', outcome });
  };

  const getWorker = () => {
    if (!worker.current) {
      // Document-relative: the bundle lives in build/, the worker beside index.html.
      const w = new Worker('maze-worker.js', { type: 'module' });
      // Handlers by property, not addEventListener: a stand-in Worker may offer only these.
      w.onmessage = ({ data }) => {
        if (data.type === 'progress') dispatch({ type: 'progress', seed: data.seed });
        else if (data.type === 'phase') dispatch({ type: 'phase', phase: data.phase });
        else if (data.type === 'done') finish(data.outcome);
      };
      w.onerror = (e) => {
        e.preventDefault();
        w.terminate();
        if (worker.current === w) worker.current = null;
        // Between runs (e.g. while warming up) a failure is silent: the next Generate starts a new worker.
        if (running.current) finish({ kind: 'error' });
      };
      worker.current = w;
    }
    return worker.current;
  };

  const request = (seedText, search) => {
    if (running.current) return;
    files.current = {};
    // A sheet left marked for printing must not print in place of the page any more.
    delete document.documentElement.dataset.printSheet;
    const seed = parseSeed(seedText);
    if (seed === null) {
      flushSync(() => {
        showSheet(null);
        dispatch({ type: 'invalid', seedEntered: seedText });
      });
      return;
    }
    running.current = true;
    // Render now, so Generate is disabled, the downloads are gone and the status says so before this
    // click handler returns.
    flushSync(() => {
      showSheet(null);
      dispatch({ type: 'start' });
    });
    try {
      getWorker().postMessage({ seed, search });
    } catch {
      // Creating or messaging the worker can throw (e.g. workers blocked); onerror never sees that.
      worker.current = null;
      finish({ kind: 'error' });
    }
  };

  /** Save one of the latest run's files through a temporary link. */
  const save = (kind) => {
    const file = files.current[kind];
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
  };

  useEffect(() => {
    // Start the worker now so the geometry kernel is ready by the time the Maker presses Generate.
    // If workers can't start, say nothing yet: Generate tries again and reports it.
    try {
      getWorker();
    } catch {
      worker.current = null;
    }
    return () => {
      worker.current?.terminate();
      if (sheet.current) URL.revokeObjectURL(sheet.current);
    };
  }, []);

  const toggleRoute = () => dispatch({ type: 'toggle-route' });

  return [state, request, save, sheetUrl, toggleRoute];
}
