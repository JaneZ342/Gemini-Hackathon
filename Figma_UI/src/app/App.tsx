import { useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { DashboardExplore } from './components/DashboardExplore';
import { EvidenceSetup } from './components/EvidenceSetup';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<'home' | 'explore' | 'setup'>('home');

  return (
    <div className="size-full" style={{ fontFamily: 'Inter, sans-serif' }}>
      {currentScreen === 'home' && <HomeScreen onNavigate={setCurrentScreen} />}
      {currentScreen === 'explore' && <DashboardExplore onNavigate={setCurrentScreen} />}
      {currentScreen === 'setup' && <EvidenceSetup onNavigate={setCurrentScreen} />}
    </div>
  );
}
