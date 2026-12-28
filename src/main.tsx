import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ResultsPage } from './components/ResultsPage.tsx';
import './index.css';

const isResults = window.location.hash === '#resultado';

createRoot(document.getElementById('root')!).render(
  isResults ? <ResultsPage /> : <App />
);
