import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { ResultModal } from './components/ResultModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchJoystickLayer } from './components/TouchJoystickLayer';
import { AH_GEI_DURATION, MATCH_DURATION, TOTAL_TILES } from './game/constants';
import { TamsuiGameEngine } from './game/TamsuiGameEngine';
import { HudSnapshot, PlayMode } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: '2p',
  timeRemaining: MATCH_DURATION,
  countdownValue: 3,
  totalTiles: TOTAL_TILES,
  neutralTiles: TOTAL_TILES - 12,
  p1: {
    team: 1,
    tiles: 6,
    percent: 4,
    ahGeiRemaining: 0,
    ahGeiDuration: AH_GEI_DURATION,
    gateHits: 0,
    ahGeiCollected: 0,
  },
  p2: {
    team: 2,
    tiles: 6,
    percent: 4,
    ahGeiRemaining: 0,
    ahGeiDuration: AH_GEI_DURATION,
    gateHits: 0,
    ahGeiCollected: 0,
  },
  gateReady: true,
  gateChargeProgress: 1,
  countAnimProgress: 0,
  displayedP1Tiles: 6,
  displayedP2Tiles: 6,
  displayedP1Percent: 4,
  displayedP2Percent: 4,
  winner: 0,
  banner: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TamsuiGameEngine | null>(null);
  const heldKeysRef = useRef<Set<string>>(new Set());

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

  const hudPhaseRef = useRef(hud.phase);
  hudPhaseRef.current = hud.phase;

  // Initialize Three.js engine once in isolated container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new TamsuiGameEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard support (WASD for P1, Arrows for P2, Enter/Space start, Esc pause, M mute)
  useEffect(() => {
    const syncKeyboardVectors = () => {
      const engine = engineRef.current;
      if (!engine) return;
      const keys = heldKeysRef.current;

      const p1x = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      const p1y = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
      engine.setKeyInput(1, p1x, p1y);

      const p2x = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      const p2y = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
      engine.setKeyInput(2, p2x, p2y);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      ) {
        e.preventDefault();
      }

      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
        if (hudPhaseRef.current === 'title' || hudPhaseRef.current === 'result') {
          engine.startMatch();
          return;
        }
      }

      if (e.code === 'Escape' && !e.repeat) {
        engine.togglePause();
        return;
      }

      if (e.code === 'KeyM' && !e.repeat) {
        setMuted(engine.toggleMute());
        return;
      }

      heldKeysRef.current.add(e.code);
      syncKeyboardVectors();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
      syncKeyboardVectors();
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      engineRef.current?.clearAllInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handleStickChange = useCallback((team: 1 | 2, x: number, y: number) => {
    engineRef.current?.setTouchInput(team, x, y);
  }, []);

  const handleSelectMode = useCallback((mode: PlayMode) => {
    engineRef.current?.setMode(mode);
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startMatch();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  }, []);

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#141726]"
      style={{ touchAction: 'none' }}
    >
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 w-full h-full"
        style={{ touchAction: 'none' }}
      />

      {/* Simultaneous Multi-Touch Left & Right Virtual Joysticks */}
      <TouchJoystickLayer
        enabled={hud.phase === 'playing' || hud.phase === 'countdown'}
        mode={hud.mode}
        onStickChange={handleStickChange}
      />

      {/* Real-Time Territory Gauge, Sunset Timer & Rotated Player Score Readouts */}
      <GameHud
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        onTogglePause={handleTogglePause}
        onReturnTitle={handleReturnTitle}
        onRestart={handleStart}
      />

      {/* Title Screen Overlay over Live 3D Tamsui Diorama */}
      {hud.phase === 'title' && (
        <TitleOverlay
          mode={hud.mode}
          muted={muted}
          onSelectMode={handleSelectMode}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* End-of-Match Victory & Rematch Modal */}
      <ResultModal
        hud={hud}
        onRematch={handleStart}
        onReturnTitle={handleReturnTitle}
      />
    </main>
  );
}
