// One run at a time, for a maze request or to engrave the maze shown in another style, handed to the maze worker
// (src/infrastructure/maker-session/worker/maze-worker.ts, served as maze-worker.js): the maze, then the drawer and its
// fit tests, then the solution sheets, for a gift card and for cash. The files can be saved only when every fit test passed, and
// only for the latest run.
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  initialRun, runReducer, type FileKind, type LabelStyle, type MazeRequest, type OfferedFile, type RunAction, type RunOutcome,
  type RunState,
} from '../../domain/maker-session/index.ts';
import { CASH_COVER, type Extra } from '../../domain/print-kit/index.ts';
import { chooseRun, type MazeChoice } from '../../application/maker-session/index.ts';
import { listen, postRun, saveFile, type ZipEntry } from '../../infrastructure/maker-session/index.ts';

/** Something for each solution sheet: the one for a gift card, and the one for cash. */
interface ForGifts<T> {
  card: T;
  cash: T;
}

const TYPES: Record<FileKind, string> = { stl: 'model/stl', png: 'image/png' };

/** A random seed 0..65535 to start a pick by level from. */
const randomStart = (): number => crypto.getRandomValues(new Uint16Array(1))[0];

/**
 * [state, request(choice, labelStyle), restyle(labelStyle) (engrave the maze shown in that style), save(kind),
 *  sheetUrl (the latest released solution sheet for these extras, or null), toggleRoute() (show or hide the route on the map),
 *  releasedFiles() (the latest released drawer and that sheet, or none), drawer (the latest released drawer's file, or null)]
 */
export function useMazeRun(extras: readonly Extra[]): [
  state: RunState,
  request: (choice: MazeChoice, labelStyle: LabelStyle) => void,
  restyle: (labelStyle: LabelStyle) => void,
  save: (kind: FileKind) => void,
  sheetUrl: string | null,
  toggleRoute: () => void,
  releasedFiles: () => ZipEntry[],
  drawer: ArrayBuffer | null,
] {
  const [state, dispatch] = useReducer(runReducer, initialRun);
  const gift = extras.includes(CASH_COVER) ? 'cash' : 'card';
  const [sheetUrls, setSheetUrls] = useState<ForGifts<string> | null>(null);
  const [drawer, setDrawer] = useState<ArrayBuffer | null>(null);
  const urls = useRef<ForGifts<string> | null>(null); // the URLs in sheetUrls, so they can be released when replaced

  const releaseUrls = () => Object.values(urls.current ?? {}).forEach((url) => URL.revokeObjectURL(url));
  /** Show these sheets, or none; the previous ones' URLs are released. */
  const showSheets = (sheets: ForGifts<OfferedFile> | null) => {
    releaseUrls();
    const urlOf = ({ bytes }: OfferedFile) => URL.createObjectURL(new Blob([bytes], { type: TYPES.png }));
    urls.current = sheets && { card: urlOf(sheets.card), cash: urlOf(sheets.cash) };
    setSheetUrls(urls.current);
  };
  const worker = useRef<Worker | null>(null);
  const running = useRef(false);
  const files = useRef<{ drawer: OfferedFile; sheets: ForGifts<OfferedFile> | null } | null>(null); // for the latest released drawer only

  const finish = (outcome: RunOutcome) => {
    running.current = false;
    if (outcome.kind === 'error' && worker.current) {
      // Start the next run in a fresh worker: some browsers remember a failed script load per worker.
      worker.current.terminate();
      worker.current = null;
    }
    const made = outcome.kind === 'accepted' ? outcome.drawer : undefined;
    const sheet = outcome.kind === 'accepted' ? outcome.sheet : undefined;
    if (made?.released) {
      files.current = { drawer: made.file, sheets: sheet ? { card: sheet.file, cash: sheet.cashFile } : null };
      showSheets(files.current.sheets);
      setDrawer(made.file.bytes);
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
    files.current = null;
    // A sheet left marked for printing must not print in place of the page any more.
    delete document.documentElement.dataset.printSheet;
    flushSync(() => {
      showSheets(null);
      setDrawer(null);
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
    const chosen = chooseRun(choice, randomStart);
    if (chosen.kind === 'refused') return withdraw(chosen.action);
    start(chosen.request, labelStyle, { type: 'start' });
  };

  /** A seed always makes the same maze, so asking for the seed shown again changes only the engraving. */
  const restyle = (labelStyle: LabelStyle) => {
    const { result } = state;
    if (running.current || !result) return;
    if (result.released && result.labelStyle === labelStyle) return;
    start({ by: 'seed', seed: result.seedUsed, mazeKind: result.mazeKind }, labelStyle, { type: 'restyle' });
  };

  /** Save the latest run's drawer, or its sheet for these extras. */
  const save = (kind: FileKind) => {
    const file = kind === 'stl' ? files.current?.drawer : files.current?.sheets?.[gift];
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
      releaseUrls();
    };
  }, []);

  // Another extra has another sheet, so the one marked for printing must not print in place of the page any more.
  useLayoutEffect(() => {
    delete document.documentElement.dataset.printSheet;
  }, [extras]);

  const toggleRoute = () => dispatch({ type: 'toggle-route' });

  const releasedFiles = () =>
    [files.current?.drawer, files.current?.sheets?.[gift]].filter((f) => f !== undefined).map(({ name, bytes }) => ({ name, bytes: new Uint8Array(bytes) }));

  return [state, request, restyle, save, sheetUrls?.[gift] ?? null, toggleRoute, releasedFiles, drawer];
}
