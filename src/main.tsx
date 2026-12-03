import './zodConfig';
import { StrictMode } from 'react';
import { LazyMotion } from 'motion/react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LazyMotion features={() => import('./ui/motionFeatures').then((f) => f.default)} strict>
      <App />
    </LazyMotion>
  </StrictMode>,
);
