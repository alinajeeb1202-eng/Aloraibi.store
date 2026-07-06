import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerMockFetchInterceptor } from './utils/localDB.ts';

// Self-healing database resilience for serverless/Vercel environments
registerMockFetchInterceptor();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
