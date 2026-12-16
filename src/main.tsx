import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './index.css';
import { motionReady } from './lib/gsap';
import App from './App';

// Tells the CSS whether GSAP is running (otherwise, fallback layouts without animation)
// and whether motion is welcome (the CSS-only 3D reveals start hidden only then).
document.documentElement.classList.toggle('has-gsap', motionReady);
document.documentElement.classList.toggle('motion-ok', !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

const container = document.getElementById('root');
if (container) {
  // The published site arrives pre-rendered (scripts/prerender.mjs, for search engines and fast
  // display): React takes that HTML over. The single-file preview starts empty and renders.
  if (container.firstElementChild) hydrateRoot(container, app);
  else createRoot(container).render(app);
}
