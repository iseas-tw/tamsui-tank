import React from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { COLORS } from '../game/constants';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onReturnTitle: () => void;
  onRestart: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onTogglePause,
  onReturnTitle,
  onRestart,
}) => {
  const showActiveHud =
    hud.phase === 'countdown' ||
    hud.phase === 'playing' ||
    hud.phase === 'paused' ||
    hud.phase === 'counting';

  if (!showActiveHud) return null;

  const secondsInt = Math.ceil(hud.timeRemaining);
  const isUrgent = hud.phase === 'playing' && secondsInt <= 10;

  const p1BarWidth = hud.phase === 'counting' ? hud.displayedP1Percent : hud.p1.percent;
  const p2BarWidth = hud.phase === 'counting' ? hud.displayedP2Percent : hud.p2.percent;

  const p1AhGeiPct = Math.round((hud.p1.ahGeiRemaining / hud.p1.ahGeiDuration) * 100);
  const p2AhGeiPct = Math.round((hud.p2.ahGeiRemaining / hud.p2.ahGeiDuration) * 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Top Center Unified Territory Gauge & 60s Sunset Timer */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 w-[min(640px,68vw)] flex flex-col items-center gap-1.5">
        <div
          className="w-full rounded-xl border border-white/15 px-3.5 py-2 shadow-xl flex items-center gap-3"
          style={{ backgroundColor: 'rgba(18, 22, 36, 0.86)' }}
        >
          {/* P1 Coral Red Readout */}
          <div className="flex items-baseline gap-1.5 min-w-[74px] shrink-0">
            <span className="text-xs font-bold text-[#ff8a7a] whitespace-nowrap">珊瑚紅</span>
            <span className="font-display-num text-xl font-extrabold text-white">
              {p1BarWidth}%
            </span>
          </div>

          {/* Center Real-Time Territory Bar + Sunset Countdown */}
          <div className="flex-1 flex flex-col gap-1">
            <div className="h-3.5 w-full rounded-md overflow-hidden bg-white/12 flex border border-white/10">
              <div
                className="h-full transition-[width] duration-150 ease-out"
                style={{
                  width: `${p1BarWidth}%`,
                  backgroundColor: COLORS.p1Css,
                }}
              />
              <div className="flex-1 bg-transparent" />
              <div
                className="h-full transition-[width] duration-150 ease-out"
                style={{
                  width: `${p2BarWidth}%`,
                  backgroundColor: COLORS.p2Css,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-white/75 leading-none">
              <span className="tabular-nums">{hud.p1.tiles} 格</span>
              <span className="text-[#ffd166] font-medium whitespace-nowrap">
                {hud.gateReady
                  ? '情人橋拱門：彩虹浪潮就緒'
                  : `情人橋充能 ${Math.round(hud.gateChargeProgress * 100)}%`}
              </span>
              <span className="tabular-nums">{hud.p2.tiles} 格</span>
            </div>
          </div>

          {/* P2 Ocean Teal Readout */}
          <div className="flex items-baseline justify-end gap-1.5 min-w-[74px] shrink-0">
            <span className="font-display-num text-xl font-extrabold text-white">
              {p2BarWidth}%
            </span>
            <span className="text-xs font-bold text-[#5eead4] whitespace-nowrap">海灣青</span>
          </div>
        </div>

        {/* Sunset Timer Badge + Audio/Pause Controls */}
        <div className="flex items-center gap-2">
          <div
            className={`px-4 py-1 rounded-lg border font-display-num text-lg font-black tracking-wide shadow-lg ${
              isUrgent
                ? 'border-[#ff6b5b] text-[#ffd166]'
                : 'border-white/15 text-white'
            }`}
            style={{
              backgroundColor: isUrgent
                ? 'rgba(138, 28, 24, 0.92)'
                : 'rgba(18, 22, 36, 0.86)',
            }}
          >
            {hud.phase === 'counting' ? '結算中' : `${secondsInt}s`}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? '開啟音效' : '靜音'}
            className="pointer-events-auto h-9 w-9 rounded-lg border border-white/15 text-white/90 hover:text-white flex items-center justify-center transition-transform active:scale-95"
            style={{ backgroundColor: 'rgba(18, 22, 36, 0.86)' }}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {(hud.phase === 'playing' || hud.phase === 'paused') && (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={hud.phase === 'paused' ? '繼續遊戲' : '暫停'}
              className="pointer-events-auto h-9 w-9 rounded-lg border border-white/15 text-white/90 hover:text-white flex items-center justify-center transition-transform active:scale-95"
              style={{ backgroundColor: 'rgba(18, 22, 36, 0.86)' }}
            >
              {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Left Edge Rotated Score Readout for Player 1 (90deg Clockwise) */}
      <div
        className="absolute left-3 top-[24%] -translate-y-1/2 origin-center"
        style={{ transform: 'translate(-22%, -50%) rotate(90deg)' }}
      >
        <div
          className="rounded-xl border border-[#f25444]/60 px-4 py-2 min-w-[164px] shadow-lg"
          style={{ backgroundColor: 'rgba(24, 18, 26, 0.86)' }}
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs font-bold text-[#ff8a7a] whitespace-nowrap">P1 珊瑚紅</span>
            <span className="font-display-num text-2xl font-black text-white">
              {p1BarWidth}%
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-white/70 tabular-nums">
            <span>佔領 {hud.p1.tiles} 格</span>
            {hud.p1.ahGeiRemaining > 0 && (
              <span className="text-[#ffd166] font-bold whitespace-nowrap">
                阿給 2× {hud.p1.ahGeiRemaining.toFixed(1)}s
              </span>
            )}
          </div>
          {hud.p1.ahGeiRemaining > 0 && (
            <div className="mt-1.5 h-1.5 w-full rounded bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#ffd166]"
                style={{ width: `${p1AhGeiPct}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Right Edge Rotated Score Readout for Player 2 (90deg Counter-Clockwise) */}
      <div
        className="absolute right-3 top-[24%] -translate-y-1/2 origin-center"
        style={{ transform: 'translate(22%, -50%) rotate(-90deg)' }}
      >
        <div
          className="rounded-xl border border-[#0ea5a4]/65 px-4 py-2 min-w-[164px] shadow-lg"
          style={{ backgroundColor: 'rgba(14, 26, 32, 0.86)' }}
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs font-bold text-[#5eead4] whitespace-nowrap">
              {hud.mode === '1p_ai' ? 'P2 電腦青隊' : 'P2 海灣青'}
            </span>
            <span className="font-display-num text-2xl font-black text-white">
              {p2BarWidth}%
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-white/70 tabular-nums">
            <span>佔領 {hud.p2.tiles} 格</span>
            {hud.p2.ahGeiRemaining > 0 && (
              <span className="text-[#ffd166] font-bold whitespace-nowrap">
                阿給 2× {hud.p2.ahGeiRemaining.toFixed(1)}s
              </span>
            )}
          </div>
          {hud.p2.ahGeiRemaining > 0 && (
            <div className="mt-1.5 h-1.5 w-full rounded bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#ffd166]"
                style={{ width: `${p2AhGeiPct}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Special Event Toast Banner (Bottom Center, non-occluding) */}
      {hud.banner && hud.phase === 'playing' && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2">
          <div
            className="px-5 py-2 rounded-xl border text-sm font-bold tracking-wide text-white shadow-xl whitespace-nowrap"
            style={{
              backgroundColor:
                hud.banner.team === 1
                  ? 'rgba(184, 46, 35, 0.92)'
                  : 'rgba(11, 107, 108, 0.92)',
              borderColor: hud.banner.kind === 'rainbow_gate' ? '#ffd166' : 'rgba(255,255,255,0.28)',
            }}
          >
            {hud.banner.label}
          </div>
        </div>
      )}

      {/* 3-2-1 Start Countdown */}
      {hud.phase === 'countdown' && (
        <div className="fixed inset-0 flex items-center justify-center">
          <div
            className="px-10 py-6 rounded-2xl border border-white/20 shadow-2xl text-center"
            style={{ backgroundColor: 'rgba(18, 22, 36, 0.88)' }}
          >
            <div className="text-xs font-bold tracking-widest text-[#ffd166]">
              準備開戰
            </div>
            <div className="font-display-num text-7xl font-black text-white mt-1 leading-none">
              {hud.countdownValue > 0 ? hud.countdownValue : '出發！'}
            </div>
          </div>
        </div>
      )}

      {/* End-of-Match Live Tile Counting Banner */}
      {hud.phase === 'counting' && (
        <div className="absolute bottom-7 left-1/2 -translate-x-1/2 w-[min(460px,80vw)]">
          <div
            className="rounded-2xl border border-[#ffd166]/45 px-6 py-4 shadow-2xl text-center"
            style={{ backgroundColor: 'rgba(18, 22, 36, 0.92)' }}
          >
            <div className="text-xs font-bold tracking-widest text-[#ffd166]">
              夕陽鐘響 · 地盤結算中
            </div>
            <div className="mt-2 flex items-center justify-between gap-4">
              <div className="text-left">
                <div className="text-xs font-bold text-[#ff8a7a]">珊瑚紅</div>
                <div className="font-display-num text-3xl font-black text-white">
                  {hud.displayedP1Tiles} <span className="text-sm font-bold text-white/70">格</span>
                </div>
              </div>
              <div className="font-display-num text-lg font-extrabold text-white/50">VS</div>
              <div className="text-right">
                <div className="text-xs font-bold text-[#5eead4]">海灣青</div>
                <div className="font-display-num text-3xl font-black text-white">
                  {hud.displayedP2Tiles} <span className="text-sm font-bold text-white/70">格</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/55">
          <div
            className="w-[min(360px,88vw)] rounded-2xl border border-white/15 p-6 text-center shadow-2xl"
            style={{ backgroundColor: 'rgba(20, 24, 38, 0.96)' }}
          >
            <h2 className="text-2xl font-black text-white">遊戲暫停</h2>
            <p className="mt-1.5 text-sm text-white/70">
              淡水河岸搶地盤 · 剩餘 {secondsInt} 秒
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full py-3 px-5 rounded-xl font-bold text-white bg-[#f25444] hover:bg-[#ff6657] transition-colors whitespace-nowrap"
              >
                繼續對戰
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 px-5 rounded-xl font-bold text-white bg-white/10 hover:bg-white/18 transition-colors whitespace-nowrap"
              >
                重新開戰
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full py-2.5 px-5 rounded-xl font-medium text-white/75 hover:text-white hover:bg-white/8 transition-colors whitespace-nowrap"
              >
                返回主畫面
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
