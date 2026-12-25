import React from 'react';
import { RotateCcw, Home } from 'lucide-react';
import { COLORS } from '../game/constants';
import { HudSnapshot } from '../game/types';

interface ResultModalProps {
  hud: HudSnapshot;
  onRematch: () => void;
  onReturnTitle: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  hud,
  onRematch,
  onReturnTitle,
}) => {
  if (hud.phase !== 'result') return null;

  const isP1Win = hud.winner === 1;
  const isP2Win = hud.winner === 2;

  const headline = isP1Win
    ? '珊瑚紅 稱霸淡水河岸！'
    : isP2Win
      ? '海灣青 稱霸淡水河岸！'
      : '夕陽平手 · 勢均力敵！';

  const accentColor = isP1Win ? COLORS.p1Css : isP2Win ? COLORS.p2Css : '#ffd166';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-5 select-none">
      {/* Left Rotated Quick Result Indicator for P1 */}
      <div
        className="hidden sm:block fixed left-6 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ transform: 'translate(-25%, -50%) rotate(90deg)' }}
      >
        <div
          className="px-5 py-2.5 rounded-xl border text-center shadow-lg"
          style={{
            backgroundColor: 'rgba(20, 24, 38, 0.92)',
            borderColor: isP1Win ? COLORS.p1Css : 'rgba(255,255,255,0.18)',
          }}
        >
          <div className="text-xs font-bold text-[#ff8a7a]">P1 珊瑚紅</div>
          <div className="text-xl font-black text-white whitespace-nowrap">
            {isP1Win ? '獲勝！' : isP2Win ? '惜敗' : '平手'}
          </div>
        </div>
      </div>

      {/* Right Rotated Quick Result Indicator for P2 */}
      <div
        className="hidden sm:block fixed right-6 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ transform: 'translate(25%, -50%) rotate(-90deg)' }}
      >
        <div
          className="px-5 py-2.5 rounded-xl border text-center shadow-lg"
          style={{
            backgroundColor: 'rgba(20, 24, 38, 0.92)',
            borderColor: isP2Win ? COLORS.p2Css : 'rgba(255,255,255,0.18)',
          }}
        >
          <div className="text-xs font-bold text-[#5eead4]">
            {hud.mode === '1p_ai' ? 'P2 電腦青隊' : 'P2 海灣青'}
          </div>
          <div className="text-xl font-black text-white whitespace-nowrap">
            {isP2Win ? '獲勝！' : isP1Win ? '惜敗' : '平手'}
          </div>
        </div>
      </div>

      {/* Main Center Victory & Tile Count Summary Card */}
      <div
        className="w-[min(520px,90vw)] rounded-2xl border p-6 sm:p-7 text-center shadow-2xl"
        style={{
          backgroundColor: 'rgba(18, 22, 36, 0.95)',
          borderColor: accentColor,
        }}
      >
        <div className="text-xs font-bold tracking-widest text-[#ffd166]">
          終場地盤結算
        </div>
        <h2 className="mt-1.5 text-3xl sm:text-4xl font-black text-white [text-wrap:balance]">
          {headline}
        </h2>

        {/* Final Territory Comparison Gauge */}
        <div className="mt-5">
          <div className="h-5 w-full rounded-lg overflow-hidden bg-white/12 flex border border-white/10">
            <div
              className="h-full"
              style={{
                width: `${hud.p1.percent}%`,
                backgroundColor: COLORS.p1Css,
              }}
            />
            <div className="flex-1 bg-transparent" />
            <div
              className="h-full"
              style={{
                width: `${hud.p2.percent}%`,
                backgroundColor: COLORS.p2Css,
              }}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            {/* P1 Stats */}
            <div className="rounded-xl border border-[#f25444]/40 bg-[#f25444]/10 p-3.5 text-left">
              <div className="text-xs font-bold text-[#ff8a7a]">P1 珊瑚紅</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display-num text-4xl font-black text-white">
                  {hud.p1.percent}%
                </span>
                <span className="text-sm font-bold text-white/75 tabular-nums">
                  {hud.p1.tiles} 格
                </span>
              </div>
              <div className="mt-2 text-xs text-white/70 tabular-nums">
                彩虹浪潮 {hud.p1.gateHits} 次 · 阿給 {hud.p1.ahGeiCollected} 個
              </div>
            </div>

            {/* P2 Stats */}
            <div className="rounded-xl border border-[#0ea5a4]/45 bg-[#0ea5a4]/10 p-3.5 text-right">
              <div className="text-xs font-bold text-[#5eead4]">
                {hud.mode === '1p_ai' ? 'P2 電腦青隊' : 'P2 海灣青'}
              </div>
              <div className="mt-1 flex items-baseline justify-end gap-2">
                <span className="text-sm font-bold text-white/75 tabular-nums">
                  {hud.p2.tiles} 格
                </span>
                <span className="font-display-num text-4xl font-black text-white">
                  {hud.p2.percent}%
                </span>
              </div>
              <div className="mt-2 text-xs text-white/70 tabular-nums">
                彩虹浪潮 {hud.p2.gateHits} 次 · 阿給 {hud.p2.ahGeiCollected} 個
              </div>
            </div>
          </div>
        </div>

        {/* Rematch & Title Actions */}
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onRematch}
            className="flex-1 py-3.5 px-6 rounded-xl text-lg font-black text-white bg-[#f25444] hover:bg-[#ff6657] active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap shadow-lg shadow-[#f25444]/30"
          >
            <RotateCcw className="w-5 h-5" />
            重新開戰
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="py-3.5 px-4 rounded-xl text-sm font-bold text-white/85 bg-white/10 hover:bg-white/18 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            主畫面
          </button>
        </div>
      </div>
    </div>
  );
};
