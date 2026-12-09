import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';

const root = document.getElementById('root');
const LocalPlanner =
  import.meta.env.DEV && location.pathname.startsWith('/planner')
    ? lazy(() => import('./planner/LocalPlanner.js'))
    : null;
if (!root) throw new Error('ROOT_ELEMENT_MISSING');
createRoot(root).render(
  <React.StrictMode>
    {LocalPlanner ? (
      <Suspense fallback={<p>Memuat workspace lokal…</p>}>
        <LocalPlanner />
      </Suspense>
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
