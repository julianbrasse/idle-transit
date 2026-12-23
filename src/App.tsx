import { useState } from 'react';
import { createNewGame, simulateOffline } from './sim/engine';
import { clearGameStorage, loadGameFromStorage, saveGameToStorage } from './sim/storage';
import type { FoundingConfig, GameState, OfflineReport } from './sim/types';
import { FoundingScreen } from './ui/FoundingScreen';
import { GameShell } from './ui/GameShell';

function bootstrap(): { state: GameState | null; offline: OfflineReport | null } {
  const loaded = loadGameFromStorage();
  if (!loaded || !loaded.company) {
    return { state: null, offline: null };
  }
  const now = Date.now();
  const lastRefMs = Math.max(loaded.lastSavedAtMs || now, loaded.maxSeenUtcMs || 0);
  const elapsedSec = Math.max(0, (now - lastRefMs) / 1000);
  const offline = simulateOffline(loaded, elapsedSec, now);
  loaded.maxSeenUtcMs = Math.max(loaded.maxSeenUtcMs ?? 0, now);
  loaded.lastSavedAtMs = now;
  saveGameToStorage(loaded);
  return { state: loaded, offline };
}

export function App() {
  const [session, setSession] = useState<{
    state: GameState | null;
    offline: OfflineReport | null;
    key: number;
  }>(() => {
    const boot = bootstrap();
    return { ...boot, key: 1 };
  });

  const handleLaunch = (config: FoundingConfig) => {
    const next = createNewGame(config, Date.now());
    saveGameToStorage(next);
    setSession({ state: next, offline: null, key: session.key + 1 });
  };

  const handleReset = () => {
    clearGameStorage();
    setSession({ state: null, offline: null, key: session.key + 1 });
  };

  const handleImport = (imported: GameState) => {
    saveGameToStorage(imported);
    setSession({ state: imported, offline: null, key: session.key + 1 });
  };

  if (!session.state || !session.state.company) {
    return <FoundingScreen onLaunch={handleLaunch} />;
  }

  return (
    <GameShell
      key={session.key}
      initialState={session.state}
      initialOfflineReport={session.offline}
      onResetGame={handleReset}
      onImportSave={handleImport}
    />
  );
}
export default App;
