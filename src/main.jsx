// The page: React on Material UI, themed Pine & Ribbon. Rendered into #root by site/index.html.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import App from './App.jsx';
import { buildTheme } from './theme/theme.js';
import { BAR_HEIGHT } from './components/styles.js';

const theme = buildTheme();
const global = {
  // Keyboard focus and in-page links scroll controls clear of the fixed Generate bar (WCAG 2.4.11).
  '@media (max-width: 40rem)': { html: { scrollPaddingBottom: `calc(${BAR_HEIGHT} + 0.75rem)` } },
};

const root = createRoot(document.getElementById('root'));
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
