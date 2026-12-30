import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AdminPage } from './admin/AdminPage.tsx';
import './index.css';

const admin = location.pathname === '/admin' || location.pathname === '/admin/';
if (!admin) {
  const win = window as Window & { dataLayer?: unknown[] };
  win.dataLayer = win.dataLayer || [];
  win.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-PVRQCRT7';
  document.head.append(script);
}
createRoot(document.getElementById('root')!).render(admin ? <AdminPage /> : <App />);