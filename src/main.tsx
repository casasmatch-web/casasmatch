import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AdminPage } from './admin/AdminPage.tsx';
import './index.css';

const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined;
if (measurementId && /^G-[A-Z0-9]+$/.test(measurementId)) {
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(script);
  const win = window as Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
  win.dataLayer = win.dataLayer || [];
  win.gtag = function gtag() {
    win.dataLayer?.push(arguments);
  };
  win.gtag('js', new Date());
  win.gtag('config', measurementId);
}

const admin = location.pathname === '/admin' || location.pathname === '/admin/';
createRoot(document.getElementById('root')!).render(admin ? <AdminPage /> : <App />);
