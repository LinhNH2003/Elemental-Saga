import React, { useRef, useState } from 'react';
import { computeJoystickVector } from '../../sim/touchInput';

interface VirtualJoystickProps {
  onMove: (x: number, z: number) => void;
  className?: string;
}

const MAX_RADIUS = 38;

/**
 * Ergonomic touch-and-pointer Virtual Thumbstick for mobile 3D arena movement.
 * Uses setPointerCapture + touch-none so dragging outside the ring stays smooth and locked.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ onMove, className = '' }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClientPos = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const vec = computeJoystickVector(clientX - cx, clientY - cy, MAX_RADIUS);
    setKnob({ x: vec.knobX, y: vec.knobY, active: true });
    onMove(vec.x, vec.z);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  return (
    <div
      ref={padRef}
      role="slider"
      aria-label="Cần điều khiển di chuyển"
      aria-valuetext={knob.active ? 'Đang di chuyển' : 'Đứng yên'}
      tabIndex={-1}
      onPointerDown={(e) => {
        if (activePointerId.current !== null) return;
        e.preventDefault();
        e.stopPropagation();
        activePointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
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
      className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full touch-none select-none flex items-center justify-center border-2 transition-colors ${
        knob.active
          ? 'bg-[#0e1529]/82 border-[#e6b85c]'
          : 'bg-[#0c1222]/72 border-[#c8a258]/50'
      } shadow-[0_6px_22px_rgba(0,0,0,0.65)] ${className}`}
    >
      {/* Subtle 4-way directional notches */}
      <span className="pointer-events-none absolute top-1.5 text-[9px] text-[#e6b85c]/65 font-bold">▲</span>
      <span className="pointer-events-none absolute bottom-1.5 text-[9px] text-[#e6b85c]/65 font-bold">▼</span>
      <span className="pointer-events-none absolute left-2 text-[9px] text-[#e6b85c]/65 font-bold">◀</span>
      <span className="pointer-events-none absolute right-2 text-[9px] text-[#e6b85c]/65 font-bold">▶</span>

      {/* Inner tactile thumb knob */}
      <div
        className={`pointer-events-none w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 flex items-center justify-center transition-transform duration-75 ${
          knob.active
            ? 'bg-[#e6b85c] border-[#fff4cf] shadow-[0_0_16px_rgba(230,184,92,0.7)]'
            : 'bg-[#1c2846] border-[#c8a258]/80'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      >
        <div className="w-3 h-3 rounded-full bg-[#fff4cf]/70" />
      </div>
    </div>
  );
};
