// One maze request at a time, handed to the worker (src/worker/maze-worker.ts, served as maze-worker.js):
// the maze, then the drawer and its fit tests. The drawer's files can be saved only when every fit test passed, and only for the latest run.
import { useEffect, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { noSeedFits } from '../maze/sizes.ts';
import { parseSeed } from '../session/session.ts';
import { postRun, listen, type FileKind, type RunOutcome } from '../worker/protocol.ts';
import type { LabelStyle } from '../drawer/label.ts';
import type { Difficulty, MazeRequest } from '../maze/maze.ts';
import { initialRun, runReducer, type RunState } from './run-state.ts';

/** A file the Maker can save from the latest released drawer. */
interface SavedFile {
  name: string;
  bytes: ArrayBuffer;
}

const TYPES: Record<FileKind, string> = { zip: 'application/zip', stl: 'model/stl', png: 'image/png' };

/** What the Maker asked for in step 1: a typed seed, a pick by difficulty, or nothing at all. */
export type MazeChoice =
  | { by: 'seed'; seedText: string }
  | { by: 'difficulty'; difficulty: Difficulty }
  | { by: 'nothing' };

/** A random seed 0..65535 to start a pick by difficulty from. */
const randomStart = (): number => crypto.getRandomValues(new Uint16Array(1))[0];

/**
 * [state, request(choice, labelStyle), save(kind), sheetUrl (the latest released solution sheet, or null),
 *  toggleRoute() (show or hide the route on the map)]
 */
export function useMazeRun(): [
  state: RunState,
  request: (choice: MazeChoice, labelStyle: LabelStyle) => void,
  save: (kind: FileKind) => void,
  sheetUrl: string | null,
  toggleRoute: () => void,
] {
  const [state, dispatch] = useReducer(runReducer, initialRun);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const sheet = useRef<string | null>(null); // the URL behind sheetUrl, so it can be released when replaced

  /** Show the given sheet (PNG bytes), or none; the previous one's URL is released. */
  const showSheet = (bytes: ArrayBuffer | null) => {
    if (sheet.current) URL.revokeObjectURL(sheet.current);
    sheet.current = bytes ? URL.createObjectURL(new Blob([bytes], { type: TYPES.png })) : null;
    setSheetUrl(sheet.current);
  };
  const worker = useRef<Worker | null>(null);
  const running = useRef(false);
  const files = useRef<Partial<Record<FileKind, SavedFile>>>({}); // kind → { name, bytes } for the latest released drawer only

  const finish = (outcome: RunOutcome) => {
    running.current = false;
    if (outcome.kind === 'error' && worker.current) {
      // Start the next run in a fresh worker: some browsers remember a failed script load per worker.
      worker.current.terminate();
      worker.current = null;
    }
    const drawer = outcome.kind === 'accepted' ? outcome.drawer : undefined;
    if (drawer?.released) {
      files.current = Object.fromEntries(drawer.files.map((f) => [f.kind, { name: f.name, bytes: f.bytes }]));
      showSheet(files.current.png?.bytes ?? null);
    }
    dispatch({ type: 'finish', outcome });
  };

  const getWorker = (): Worker => {
    if (worker.current) return worker.current;
    // Document-relative: the bundle lives in build/, the worker beside index.html.
    const w = new Worker('maze-worker.js', { type: 'module' });
    listen(w, {
      message: (data) => {
        if (data.type === 'phase') dispatch({ type: 'phase', phase: data.phase });
        else if (data.type === 'done') finish(data.outcome);
      },
      error: () => {
        w.terminate();
        if (worker.current === w) worker.current = null;
        // Between runs (e.g. while warming up) a failure is silent: the next Generate starts a new worker.
        if (running.current) finish({ kind: 'error' });
      },
    });
    worker.current = w;
    return w;
  };

  const request = (choice: MazeChoice, labelStyle: LabelStyle) => {
    if (running.current) return;
    files.current = {};
    // A sheet left marked for printing must not print in place of the page any more.
    delete document.documentElement.dataset.printSheet;
    let run: MazeRequest;
    if (choice.by === 'difficulty') {
      const none = noSeedFits(choice.difficulty);
      if (none) {
        flushSync(() => {
          showSheet(null);
          dispatch({ type: 'refused', outcome: none });
        });
        return;
      }
      run = { by: 'difficulty', start: randomStart(), difficulty: choice.difficulty };
    } else {
      const seed = choice.by === 'seed' ? parseSeed(choice.seedText) : null;
      if (seed === null) {
        flushSync(() => {
          showSheet(null);
          dispatch(choice.by === 'seed' ? { type: 'invalid', seedEntered: choice.seedText } : { type: 'nothing-chosen' });
        });
        return;
      }
      run = { by: 'seed', seed };
    }
    running.current = true;
    // Render now, so Generate is disabled, the downloads are gone and the status says so before this
    // click handler returns.
    flushSync(() => {
      showSheet(null);
      dispatch({ type: 'start' });
    });
    try {
      postRun(getWorker(), { ...run, labelStyle });
    } catch {
      // Creating or messaging the worker can throw (e.g. workers blocked); onerror never sees that.
      worker.current = null;
      finish({ kind: 'error' });
    }
  };

  /** Save one of the latest run's files through a temporary link. */
  const save = (kind: FileKind) => {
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
