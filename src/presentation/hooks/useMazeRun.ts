// One run at a time, for a maze request or to engrave the maze shown in another style, handed to the worker
// (src/worker/maze-worker.ts, served as maze-worker.js): the maze, then the drawer and its fit tests. The drawer's files can
// be saved only when every fit test passed, and only for the latest run.
import { useEffect, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { noSeedFits } from '../../domain/maker-session/index.ts';
import { saveFile } from '../../infrastructure/maker-session/index.ts';
import type { ZipEntry } from '../../infrastructure/maker-session/index.ts';
import { parseSeed } from '../../domain/maker-session/index.ts';
import { postRun, listen } from '../../infrastructure/maker-session/index.ts';
import type { FileKind, RunOutcome } from '../../domain/maker-session/index.ts';
import type { LabelStyle } from '../../domain/maker-session/index.ts';
import type { Difficulty, MazeRequest } from '../../domain/maker-session/index.ts';
import { initialRun, runReducer, type RunAction, type RunState } from '../../domain/maker-session/index.ts';

/** A file the Maker can save from the latest released drawer. */
interface SavedFile {
  name: string;
  bytes: ArrayBuffer;
}

const TYPES: Record<FileKind, string> = { stl: 'model/stl', png: 'image/png' };

/** What the Maker asked for in step 1: a typed seed, a pick by difficulty, or nothing at all. */
export type MazeChoice =
  | { by: 'seed'; seedText: string }
  | { by: 'difficulty'; difficulty: Difficulty }
  | { by: 'nothing' };

/** A random seed 0..65535 to start a pick by difficulty from. */
const randomStart = (): number => crypto.getRandomValues(new Uint16Array(1))[0];

/**
 * [state, request(choice, labelStyle), restyle(labelStyle) (engrave the maze shown in that style), save(kind),
 *  sheetUrl (the latest released solution sheet, or null), toggleRoute() (show or hide the route on the map),
 *  releasedFiles() (the latest released drawer and sheet, or none)]
 */
export function useMazeRun(): [
  state: RunState,
  request: (choice: MazeChoice, labelStyle: LabelStyle) => void,
  restyle: (labelStyle: LabelStyle) => void,
  save: (kind: FileKind) => void,
  sheetUrl: string | null,
  toggleRoute: () => void,
  releasedFiles: () => ZipEntry[],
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
    const sheet = outcome.kind === 'accepted' ? outcome.sheet : undefined;
    if (drawer?.released) {
      const offered = sheet ? [drawer.file, sheet.file] : [drawer.file];
      files.current = Object.fromEntries(offered.map((f) => [f.kind, { name: f.name, bytes: f.bytes }]));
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
        // Between runs (e.g. while warming up) a failure is silent: the next run starts a new worker.
        if (running.current) finish({ kind: 'error' });
      },
    });
    worker.current = w;
    return w;
  };

  /**
   * Withdraw the last drawer and show what happens next. Rendered now, so the downloads are gone and the page says so
   * before the Maker's press returns.
   */
  const withdraw = (action: RunAction) => {
    files.current = {};
    // A sheet left marked for printing must not print in place of the page any more.
    delete document.documentElement.dataset.printSheet;
    flushSync(() => {
      showSheet(null);
      dispatch(action);
    });
  };

  /** Hand a run to the worker, once the page shows it has started. */
  const start = (run: MazeRequest, labelStyle: LabelStyle, action: RunAction) => {
    running.current = true;
    withdraw(action);
    try {
      postRun(getWorker(), { ...run, labelStyle });
    } catch {
      // Creating or messaging the worker can throw (e.g. workers blocked); onerror never sees that.
      worker.current = null;
      finish({ kind: 'error' });
    }
  };

  const request = (choice: MazeChoice, labelStyle: LabelStyle) => {
    if (running.current) return;
    if (choice.by === 'difficulty') {
      const none = noSeedFits(choice.difficulty);
      if (none) return withdraw({ type: 'refused', outcome: none });
      start({ by: 'difficulty', start: randomStart(), difficulty: choice.difficulty }, labelStyle, { type: 'start' });
      return;
    }
    if (choice.by === 'nothing') return withdraw({ type: 'nothing-chosen' });
    const seed = parseSeed(choice.seedText);
    if (seed === null) return withdraw({ type: 'invalid', seedEntered: choice.seedText });
    start({ by: 'seed', seed }, labelStyle, { type: 'start' });
  };

  /** A seed always makes the same maze, so asking for the seed shown again changes only the engraving. */
  const restyle = (labelStyle: LabelStyle) => {
    const { result } = state;
    if (running.current || !result) return;
    if (result.released && result.labelStyle === labelStyle) return;
    start({ by: 'seed', seed: result.seedUsed }, labelStyle, { type: 'restyle' });
  };

  /** Save one of the latest run's files. */
  const save = (kind: FileKind) => {
    const file = files.current[kind];
    if (!file) return;
    saveFile(file.name, file.bytes, TYPES[kind]);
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

  const releasedFiles = () =>
    [files.current.stl, files.current.png].filter((f) => f !== undefined).map(({ name, bytes }) => ({ name, bytes: new Uint8Array(bytes) }));

  return [state, request, restyle, save, sheetUrl, toggleRoute, releasedFiles];
}
