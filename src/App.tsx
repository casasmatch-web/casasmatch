import { useState } from 'react';
import { Header, type ActiveView } from './components/Header.tsx';
import { HeroAnalyzer } from './components/HeroAnalyzer.tsx';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [analyzing, setAnalyzing] = useState(false);

  const handleAnalyze = (url: string) => {
    setAnalyzing(true);
    setTimeout(() => {
      alert('Análisis de: ' + url + '\n\n(En la versión completa se conectará a Gemini y fuentes)');
      setAnalyzing(false);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F3]">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        onStartAnalyze={() => setActiveView('home')}
      />
      <HeroAnalyzer onAnalyzeUrl={handleAnalyze} analyzing={analyzing} />
    </div>
  );
}
