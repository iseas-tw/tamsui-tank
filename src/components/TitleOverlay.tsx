import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { PlayMode } from '../game/types';

interface TitleOverlayProps {
  mode: PlayMode;
  muted: boolean;
  onSelectMode: (mode: PlayMode) => void;
  onStart: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  muted,
  onSelectMode,
  onStart,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 pointer-events-none select-none">
      {/* Top Bar: Quiet mute button only */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? '開啟音效' : '靜音'}
          className="pointer-events-auto h-11 w-11 rounded-xl border border-white/20 text-white/90 hover:text-white flex items-center justify-center transition-transform active:scale-95"
          style={{ backgroundColor: 'rgba(18, 22, 36, 0.82)' }}
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Center-Lower Lockup leaving live 3D Tamsui diorama visible above */}
      <div className="flex flex-col items-center text-center my-auto">
        <div
          className="pointer-events-auto w-[min(520px,90vw)] rounded-2xl border border-white/20 px-7 py-6 shadow-2xl"
          style={{ backgroundColor: 'rgba(18, 22, 36, 0.86)' }}
        >
          {/* Bespoke Tamsui Harbor Sunset Emblem SVG */}
          <div className="flex justify-center mb-3">
            <svg
              width="128"
              height="56"
              viewBox="0 0 128 56"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Setting Tamsui Sun */}
              <circle cx="64" cy="30" r="18" fill="#FFB347" fillOpacity="0.92" />
              <circle cx="64" cy="30" r="13" fill="#FF7B54" />
              {/* Fort San Domingo Silhouette (Left) */}
              <rect x="16" y="25" width="20" height="14" rx="1.5" fill="#C94B38" />
              <polygon points="14,25 26,17 38,25" fill="#8C3426" />
              <rect x="21" y="29" width="3.5" height="5" rx="1" fill="#FFE09C" />
              <rect x="27.5" y="29" width="3.5" height="5" rx="1" fill="#FFE09C" />
              {/* Lover's Bridge Slanted Pylon & Cables (Right) */}
              <path d="M52 39 Q82 28 112 39" stroke="#F7F5EF" strokeWidth="3" strokeLinecap="round" />
              <line x1="94" y1="36" x2="80" y2="8" stroke="#F7F5EF" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="81" y1="11" x2="62" y2="35" stroke="#F7F5EF" strokeWidth="1.2" strokeOpacity="0.85" />
              <line x1="83" y1="16" x2="72" y2="33" stroke="#F7F5EF" strokeWidth="1.2" strokeOpacity="0.85" />
              <line x1="86" y1="21" x2="84" y2="33" stroke="#F7F5EF" strokeWidth="1.2" strokeOpacity="0.85" />
              <line x1="82" y1="13" x2="104" y2="36" stroke="#F7F5EF" strokeWidth="1.2" strokeOpacity="0.85" />
              {/* Sunset River Waves */}
              <path
                d="M12 45 Q28 41 44 45 T76 45 T116 45"
                stroke="#F25444"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M22 51 Q40 47 58 51 T94 51 T112 51"
                stroke="#0EA5A4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <h1 className="text-4xl sm:text-[42px] font-black tracking-tight text-white leading-tight [text-wrap:balance]">
            淡水河岸搶地盤
          </h1>
          <p className="mt-1.5 text-sm font-medium text-white/75">
            Tamsui Harbor Turf War · 60 秒夕陽塗鴉對決
          </p>

          {/* Segmented Play Mode Toggle (Interactive Filter Control) */}
          <div className="mt-5 inline-flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/10">
            <button
              type="button"
              onClick={() => onSelectMode('2p')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                mode === '2p'
                  ? 'bg-white text-[#141726] shadow'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              雙人面對面
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('1p_ai')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                mode === '1p_ai'
                  ? 'bg-white text-[#141726] shadow'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              單人挑戰電腦
            </button>
          </div>

          {/* Primary Start CTA */}
          <div className="mt-5">
            <button
              type="button"
              onClick={onStart}
              className="w-full py-3.5 px-6 rounded-xl text-lg font-black tracking-wide text-white bg-[#f25444] hover:bg-[#ff6556] active:scale-[0.98] transition-all shadow-lg shadow-[#f25444]/30 whitespace-nowrap"
            >
              開始搶地盤
            </button>
          </div>

          {/* Concise Mechanics Line */}
          <div className="mt-4 flex items-center justify-center gap-3 text-xs text-white/70">
            <span>穿越情人橋拱門：全排彩虹浪潮</span>
            <span aria-hidden="true">·</span>
            <span>收集淡水阿給：5 秒雙倍寬度</span>
          </div>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="text-center">
        <div
          className="inline-block px-4 py-1.5 rounded-lg border border-white/10 text-xs font-medium text-white/85"
          style={{ backgroundColor: 'rgba(18, 22, 36, 0.78)' }}
        >
          左側滑動 珊瑚紅 · 右側滑動 海灣青 · 撞擊彈飛濺漆 · 桌機支援 WASD / 方向鍵 · Enter 開始
        </div>
      </div>
    </div>
  );
};
