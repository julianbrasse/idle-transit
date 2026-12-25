import 'pixi.js/unsafe-eval';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { registerCustomCityDefs } from './sim/cities';
import { loadCustomCityDefs } from './sim/customMaps';
import './styles/tokens.css';
import './styles/kit.css';
import './styles/app.css';

registerCustomCityDefs(loadCustomCityDefs());

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
