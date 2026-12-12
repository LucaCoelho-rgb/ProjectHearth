import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createEngine } from './core';
import { LOOP } from './data/balance';
import { SIMULATION } from './data/simulation';
import { App } from './ui/App';
import { createBrowserStorage } from './ui/storage';
import './ui/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root não encontrado');

const engine = createEngine({ simulation: SIMULATION, loop: LOOP, storage: createBrowserStorage() });

createRoot(root).render(
  <StrictMode>
    <App engine={engine} />
  </StrictMode>,
);
