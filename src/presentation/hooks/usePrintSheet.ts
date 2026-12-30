// Prints the solution sheet alone, on the Maker's press.
import { createElement, useRef, useState, type ReactPortal } from 'react';
import { createPortal } from 'react-dom';

/**
 * Print only the solution sheet: the page is marked so the print styles show the sheet alone, until the
 * browser says printing is over (or the next run starts, or the extras change). Printing the page any other way prints the page.
 */
function printSheet() {
  const html = document.documentElement;
  html.dataset.printSheet = '';
  const done = () => {
    delete html.dataset.printSheet;
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  try {
    window.print();
  } catch {
    // No print dialog (blocked or unsupported): don't leave later prints showing the sheet.
    done();
  }
}

/** [print(), the sheet's picture, to render anywhere]. `alt` says what is on the sheet. */
export function usePrintSheet(sheetUrl: string | null, alt: string): [print: () => void, picture: ReactPortal] {
  // Browsers keep every image a page has loaded, so the sheet is loaded only when the Maker prints it. It then stays
  // until the next run or another extra: some phones read the page after they say printing is over.
  const [sheetAsked, setSheetAsked] = useState<string | null>(null);
  // Another run or another extra has another sheet. The old one is forgotten, or going back to it would load it again and print it.
  if (sheetAsked !== null && sheetAsked !== sheetUrl) setSheetAsked(null);
  const image = useRef<HTMLImageElement>(null);
  const print = () => {
    if (sheetAsked !== null && image.current?.complete) printSheet();
    else setSheetAsked(sheetUrl); // prints once loaded
  };
  const picture = createPortal(
    createElement('img', {
      className: 'print-sheet', 'data-testid': 'print-sheet', ref: image, onLoad: printSheet, onError: () => setSheetAsked(null),
      src: sheetAsked ?? undefined, alt,
    }),
    document.body,
  );
  return [print, picture];
}
