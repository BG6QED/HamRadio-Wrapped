import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/noto-sans-sc';
import '@fontsource-variable/jetbrains-mono';
import './styles/app.css';
import './styles/clean.css';
import './styles/story.css';
import App from './App';
import { loadWorld } from './render/core';

function renderApp() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

// Country geometry is split into an async chunk; load it before the first
// paint so every world-map scene draws synchronously. Fall back to an empty
// map if the chunk fails, so a slow/blocked CDN never blocks the whole app.
loadWorld().then(renderApp, renderApp);
