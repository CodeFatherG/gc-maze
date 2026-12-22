// The page: React on Material UI, themed Pine & Ribbon. Rendered into #root by site/index.html.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import App from './App.tsx';
import { buildTheme } from './theme/theme.ts';
import { BAR_HEIGHT, PHONE } from './components/styles.ts';

const theme = buildTheme();
const global = {
  // Keyboard focus and in-page links scroll controls clear of the fixed Generate bar (WCAG 2.4.11).
  [PHONE]: { html: { scrollPaddingBottom: `calc(${BAR_HEIGHT} + 0.75rem)` } },
  // The solution sheet prints only when the Maker asks (Print solution sheet marks the page): then the page
  // gives way to the sheet, fitted to one sheet of paper. Any other print shows the page, never the sheet.
  'img.print-sheet': { display: 'none' },
  '@page': { margin: '10mm' },
  '@media print': {
    'html[data-print-sheet] #root': { display: 'none !important' },
    'html[data-print-sheet], html[data-print-sheet] body': { margin: 0, padding: 0, background: '#fff' },
    'html[data-print-sheet] img.print-sheet': {
      display: 'block', width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: '100vh', margin: '0 auto',
      breakInside: 'avoid',
    },
  },
};

const container = document.getElementById('root');
if (!container) throw new Error('the page has no #root'); // site/index.html always has one
const root = createRoot(container);
// Render before the page finishes loading, so the page is complete by the load event.
flushSync(() => {
  root.render(
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles styles={global} />
      <App />
    </ThemeProvider>,
  );
});
