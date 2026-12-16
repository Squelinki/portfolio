import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';

/** HTML of the whole page, for the pre-rendering step (scripts/prerender.mjs). */
export function render(): string {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
