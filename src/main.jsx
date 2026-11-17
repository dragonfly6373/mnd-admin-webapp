import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@app/App.jsx';
import { bootstrapApp } from '@app/bootstrap.js';
import { AppProviders } from '@app/providers/AppProviders.jsx';
import './styles/style.scss';

const { services, router } = bootstrapApp();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProviders services={services}>
      <App router={router} />
    </AppProviders>
  </StrictMode>,
);
