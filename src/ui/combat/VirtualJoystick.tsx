import React, { useRef, useState } from 'react';
import { computeJoystickVector } from '../../sim/touchInput';

interface VirtualJoystickProps {
  onMove: (x: number, z: number) => void;
  compact?: boolean;
  className?: string;
}

/**
 * Authentic Mobile ARPG Floating-Feel Virtual Thumbstick (bottom-left thumb zone).
 * - Larger touch-capture zone so your left thumb can grab anywhere in the corner.
 * - Base ring re-centers subtly toward the initial touch point (clamped inside the zone) like Genshin / Liên Quân.
 * - Live directional arc indicator shows exact movement heading.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onMove,
  compact = false,
  className = '',
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [state, setState] = useState({
    active: false,
    baseOffsetX: 0,
    baseOffsetY: 0,
    knobX: 0,
    knobY: 0,
    angleDeg: 0,
    magnitude: 0,
  });

  const maxRadius = compact ? 38 : 44;
  const ringSize = compact ? 104 : 122;
  const knobSize = compact ? 42 : 48;
  const maxFloatShift = compact ? 22 : 28;

  const updateFromClientPos = (clientX: number, clientY: number) => {
    const dx = clientX - originRef.current.x;
    const dy = clientY - originRef.current.y;
    const vec = computeJoystickVector(dx, dy, maxRadius);
    setState((prev) => ({
      ...prev,
      active: true,
      knobX: vec.knobX,
      knobY: vec.knobY,
      angleDeg: (vec.angleRad * 180) / Math.PI,
      magnitude: vec.magnitude,
    }));
    onMove(vec.x, vec.z);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setState({
      active: false,
      baseOffsetX: 0,
      baseOffsetY: 0,
      knobX: 0,
      knobY: 0,
      angleDeg: 0,
      magnitude: 0,
    });
    onMove(0, 0);
  };

  return (
    <div
      ref={zoneRef}
      role="slider"
      aria-label="Cần điều khiển di chuyển"
      aria-valuetext={state.active ? 'Đang di chuyển' : 'Đứng yên'}
      tabIndex={-1}
      onPointerDown={(e) => {
        if (activePointerId.current !== null) return;
        e.preventDefault();
        e.stopPropagation();
        activePointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);

        const rect = e.currentTarget.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const shiftX = Math.max(-maxFloatShift, Math.min(maxFloatShift, e.clientX - centerX));
        const shiftY = Math.max(-maxFloatShift, Math.min(maxFloatShift, e.clientY - centerY));

        originRef.current = { x: centerX + shiftX, y: centerY + shiftY };
        setState((prev) => ({
          ...prev,
          active: true,
          baseOffsetX: shiftX,
          baseOffsetY: shiftY,
        }));
        updateFromClientPos(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        updateFromClientPos(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        resetStick();
      }}
      className={`relative flex items-center justify-center touch-none select-none cursor-pointer ${
        compact ? 'w-[144px] h-[144px]' : 'w-[168px] h-[168px]'
      } ${className}`}
    >
      {/* Floating outer arcane ring */}
      <div
        className={`relative rounded-full flex items-center justify-center border-2 transition-opacity duration-150 ${
          state.active
            ? 'opacity-100 bg-[#0d1426]/65 border-[#e6b85c]/85 shadow-[0_0_24px_rgba(230,184,92,0.32)]'
            : 'opacity-70 bg-[#0b1020]/45 border-[#c8a258]/40 shadow-[0_6px_18px_rgba(0,0,0,0.5)]'
        }`}
        style={{
          width: `${ringSize}px`,
          height: `${ringSize}px`,
          transform: `translate3d(${state.baseOffsetX}px, ${state.baseOffsetY}px, 0)`,
        }}
      >
        {/* Inner decorative rune ring */}
        <svg
          viewBox="0 0 120 120"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="#c8a258"
            strokeOpacity={state.active ? 0.36 : 0.2}
            strokeWidth="1"
            strokeDasharray="4 5"
          />
          {/* 4 cardinal ticks */}
          <path
            d="M60 7l3 6h-6l3-6zM60 113l3-6h-6l3 6zM7 60l6-3v6l-6-3zM113 60l-6-3v6l6-3z"
            fill="#e6b85c"
            fillOpacity={state.active ? 0.72 : 0.42}
          />
          {/* Active heading arc */}
          {state.active && state.magnitude > 0.05 && (
            <g transform={`rotate(${state.angleDeg} 60 60)`}>
              <path
                d="M 94 34 A 48 48 0 0 1 94 86"
                fill="none"
                stroke="#fde047"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeOpacity="0.9"
              />
              <polygon points="114,60 105,55 105,65" fill="#fde047" />
            </g>
          )}
        </svg>

        {/* Tactile thumb knob */}
        <div
          className={`pointer-events-none rounded-full border-2 flex items-center justify-center transition-colors duration-100 ${
            state.active
              ? 'bg-[#e6b85c] border-[#fff6d6] shadow-[0_0_18px_rgba(230,184,92,0.75)]'
              : 'bg-[#1a2645]/92 border-[#d4b06a]/85 shadow-[0_4px_12px_rgba(0,0,0,0.65)]'
          }`}
          style={{
            width: `${knobSize}px`,
            height: `${knobSize}px`,
            transform: `translate3d(${state.knobX}px, ${state.knobY}px, 0)`,
          }}
        >
          <div
            className={`w-3.5 h-3.5 rounded-full border ${
              state.active
                ? 'bg-[#fff9e6] border-[#a8741e]'
                : 'bg-[#e6b85c]/65 border-[#fff0c4]/60'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
