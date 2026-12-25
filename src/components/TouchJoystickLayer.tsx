import React, { useCallback, useEffect, useRef, useState } from 'react';
import { COLORS } from '../game/constants';
import { PlayMode } from '../game/types';

interface StickVisual {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

interface TouchJoystickLayerProps {
  enabled: boolean;
  mode: PlayMode;
  onStickChange: (team: 1 | 2, x: number, y: number) => void;
}

const MAX_RADIUS = 56;
const DEADZONE = 6;

const INITIAL_STICK: StickVisual = {
  active: false,
  originX: 0,
  originY: 0,
  knobX: 0,
  knobY: 0,
};

export const TouchJoystickLayer: React.FC<TouchJoystickLayerProps> = ({
  enabled,
  mode,
  onStickChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const p1PointerId = useRef<number | null>(null);
  const p2PointerId = useRef<number | null>(null);
  const p1Origin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const p2Origin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [p1Stick, setP1Stick] = useState<StickVisual>(INITIAL_STICK);
  const [p2Stick, setP2Stick] = useState<StickVisual>(INITIAL_STICK);

  // Reset sticks whenever gameplay pauses or ends
  useEffect(() => {
    if (!enabled) {
      p1PointerId.current = null;
      p2PointerId.current = null;
      setP1Stick(INITIAL_STICK);
      setP2Stick(INITIAL_STICK);
      onStickChange(1, 0, 0);
      onStickChange(2, 0, 0);
    }
  }, [enabled, onStickChange]);

  const computeNormalized = (dx: number, dy: number) => {
    const dist = Math.hypot(dx, dy);
    if (dist < DEADZONE) {
      return { nx: 0, ny: 0, clampedX: dx, clampedY: dy };
    }
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const ratio = clampedDist / dist;
    const clampedX = dx * ratio;
    const clampedY = dy * ratio;
    const mag = (clampedDist - DEADZONE) / (MAX_RADIUS - DEADZONE);
    return {
      nx: (dx / dist) * mag,
      ny: (dy / dist) * mag,
      clampedX,
      clampedY,
    };
  };

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const isLeftHalf = x < rect.width * 0.5;

      // Left side belongs to Player 1 (Coral Red)
      if (isLeftHalf && p1PointerId.current === null) {
        p1PointerId.current = e.pointerId;
        p1Origin.current = { x, y };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if synthetic pointer cannot be captured
        }
        setP1Stick({ active: true, originX: x, originY: y, knobX: 0, knobY: 0 });
        onStickChange(1, 0, 0);
        return;
      }

      // Right side belongs to Player 2 (Ocean Teal) in 2P mode
      if (!isLeftHalf && mode === '2p' && p2PointerId.current === null) {
        p2PointerId.current = e.pointerId;
        p2Origin.current = { x, y };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if synthetic pointer cannot be captured
        }
        setP2Stick({ active: true, originX: x, originY: y, knobX: 0, knobY: 0 });
        onStickChange(2, 0, 0);
      }
    },
    [enabled, mode, onStickChange],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (e.pointerId === p1PointerId.current) {
        const dx = x - p1Origin.current.x;
        const dy = y - p1Origin.current.y;
        const { nx, ny, clampedX, clampedY } = computeNormalized(dx, dy);
        setP1Stick((prev) => ({ ...prev, knobX: clampedX, knobY: clampedY }));
        onStickChange(1, nx, ny);
      } else if (e.pointerId === p2PointerId.current) {
        const dx = x - p2Origin.current.x;
        const dy = y - p2Origin.current.y;
        const { nx, ny, clampedX, clampedY } = computeNormalized(dx, dy);
        setP2Stick((prev) => ({ ...prev, knobX: clampedX, knobY: clampedY }));
        onStickChange(2, nx, ny);
      }
    },
    [enabled, onStickChange],
  );

  const releasePointer = useCallback(
    (pointerId: number) => {
      if (pointerId === p1PointerId.current) {
        p1PointerId.current = null;
        setP1Stick(INITIAL_STICK);
        onStickChange(1, 0, 0);
      } else if (pointerId === p2PointerId.current) {
        p2PointerId.current = null;
        setP2Stick(INITIAL_STICK);
        onStickChange(2, 0, 0);
      }
    },
    [onStickChange],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      releasePointer(e.pointerId);
    },
    [releasePointer],
  );

  if (!enabled) return null;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      className="fixed inset-0 z-10 select-none"
      style={{ touchAction: 'none' }}
    >
      {/* Left Edge Resting Joystick Guide for Player 1 (Rotated 90deg Clockwise) */}
      {!p1Stick.active && (
        <div
          className="pointer-events-none absolute left-7 bottom-1/4 -translate-y-1/2 flex flex-col items-center gap-2 opacity-80"
          style={{ transform: 'translateY(50%) rotate(90deg)' }}
        >
          <div
            className="w-28 h-28 rounded-full border-2 flex items-center justify-center"
            style={{
              borderColor: 'rgba(242, 84, 68, 0.72)',
              backgroundColor: 'rgba(242, 84, 68, 0.14)',
            }}
          >
            <div
              className="w-12 h-12 rounded-full border-2 border-white/80 shadow-lg flex items-center justify-center"
              style={{ backgroundColor: COLORS.p1Css }}
            >
              <span className="text-[11px] font-bold tracking-tight text-white">滑動</span>
            </div>
          </div>
          <span className="text-xs font-bold tracking-wider text-white/85 whitespace-nowrap">
            P1 紅隊搖桿
          </span>
        </div>
      )}

      {/* Active Floating Joystick for Player 1 */}
      {p1Stick.active && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: p1Stick.originX, top: p1Stick.originY }}
        >
          <div
            className="w-32 h-32 rounded-full border-2 flex items-center justify-center"
            style={{
              borderColor: 'rgba(242, 84, 68, 0.9)',
              backgroundColor: 'rgba(242, 84, 68, 0.2)',
            }}
          >
            <div
              className="w-14 h-14 rounded-full border-2 border-white shadow-xl"
              style={{
                backgroundColor: COLORS.p1Css,
                transform: `translate(${p1Stick.knobX}px, ${p1Stick.knobY}px)`,
              }}
            />
          </div>
        </div>
      )}

      {/* Right Edge Resting Joystick Guide for Player 2 (Rotated 90deg Counter-Clockwise) */}
      {mode === '2p' && !p2Stick.active && (
        <div
          className="pointer-events-none absolute right-7 bottom-1/4 flex flex-col items-center gap-2 opacity-80"
          style={{ transform: 'translateY(50%) rotate(-90deg)' }}
        >
          <div
            className="w-28 h-28 rounded-full border-2 flex items-center justify-center"
            style={{
              borderColor: 'rgba(14, 165, 164, 0.78)',
              backgroundColor: 'rgba(14, 165, 164, 0.15)',
            }}
          >
            <div
              className="w-12 h-12 rounded-full border-2 border-white/80 shadow-lg flex items-center justify-center"
              style={{ backgroundColor: COLORS.p2Css }}
            >
              <span className="text-[11px] font-bold tracking-tight text-white">滑動</span>
            </div>
          </div>
          <span className="text-xs font-bold tracking-wider text-white/85 whitespace-nowrap">
            P2 青隊搖桿
          </span>
        </div>
      )}

      {/* Active Floating Joystick for Player 2 */}
      {mode === '2p' && p2Stick.active && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: p2Stick.originX, top: p2Stick.originY }}
        >
          <div
            className="w-32 h-32 rounded-full border-2 flex items-center justify-center"
            style={{
              borderColor: 'rgba(14, 165, 164, 0.92)',
              backgroundColor: 'rgba(14, 165, 164, 0.2)',
            }}
          >
            <div
              className="w-14 h-14 rounded-full border-2 border-white shadow-xl"
              style={{
                backgroundColor: COLORS.p2Css,
                transform: `translate(${p2Stick.knobX}px, ${p2Stick.knobY}px)`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
