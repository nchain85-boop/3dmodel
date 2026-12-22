import '@fontsource/im-fell-double-pica/latin-400.css';
import '@fontsource/source-serif-4/latin-400.css';
import '@fontsource/source-serif-4/latin-600.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { startRouting } from './app/route.ts';
import './app/styles.css';
import { language } from './content/language.ts';

document.documentElement.lang = language;
// About a hundred small files, of which the browser fetches only those it needs.
if (language === 'zh') void Promise.all([import('@fontsource/noto-serif-sc/400.css'), import('@fontsource/noto-serif-sc/600.css')]);

startRouting();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
