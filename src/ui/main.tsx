import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Bootstrap } from './Bootstrap';
import './styles.css';

const surface = document.body.dataset.surface === 'sidepanel' ? 'sidepanel' : 'app';

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found');

createRoot(root).render(
  <StrictMode>
    <Bootstrap surface={surface} />
  </StrictMode>,
);
