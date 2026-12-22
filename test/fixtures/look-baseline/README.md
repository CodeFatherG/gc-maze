Frozen copy of the page just before the move to React (main at commit 7ccdabf: #15's four steps plus #4's
drawer downloads). Only its own page files are here (`index.html`, `app.js`, `style.css`, `layout/`,
`print-kit/picker.js`); `test/support/look.ts` serves everything else: the two domain modules the page imports
(`session/session.js`, `print-kit/print-kit.js`) bundled from `src/`, and the worker, geometry engine and fixed parts from
the built `site/`, so both pages run the same domain code. Test data only: never published.
