import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/manrope';
import '@fontsource-variable/jetbrains-mono';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { applyTheme } from './lib/prefs.ts';

applyTheme();
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => applyTheme());
// ask the browser to keep IndexedDB through storage pressure (it may still say no; backups are the real safety net)
navigator.storage?.persist?.();
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
