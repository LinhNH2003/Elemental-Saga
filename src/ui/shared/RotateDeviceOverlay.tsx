import React from 'react';

/** Media query for a phone held upright; keep in sync with `.rotate-device-overlay` in index.css. */
export const PORTRAIT_PHONE_QUERY = '(pointer: coarse) and (orientation: portrait) and (max-width: 520px)';

/**
 * Best effort: fullscreen first, then lock to landscape (W3C Screen Orientation).
 * Works on Android Chrome; iOS Safari rejects it, so the overlay below is the fallback.
 * Must be called from a user gesture.
 */
export async function requestLandscapeLock(): Promise<void> {
  if (typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return;
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (o: 'landscape') => Promise<void>;
    };
    await orientation.lock?.('landscape');
  } catch {
    // Not supported or refused by the platform: the rotate overlay handles it
  }
}

/** Full-screen "rotate your device" prompt, shown purely via CSS on portrait phones. */
export const RotateDeviceOverlay: React.FC = () => (
  <div
    role="alert"
    aria-live="assertive"
    className="rotate-device-overlay fixed inset-0 z-[100] flex-col items-center justify-center gap-5 bg-[#0b0e17] px-8 text-center"
  >
    <svg
      viewBox="0 0 64 64"
      className="rotate-device-hint w-20 h-20 text-[#e6b85c]"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      aria-hidden="true"
    >
      <rect x="20" y="8" width="24" height="44" rx="4" />
      <circle cx="32" cy="45" r="2" fill="currentColor" />
      <path d="M52 22a22 22 0 0 1 0 20M56 38l-4 4-4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <div>
      <div className="font-display text-xl font-bold text-[#f8f2e2]">Hãy xoay ngang thiết bị</div>
      <p className="mt-2 text-sm text-[#b8c8e2] leading-relaxed">
        Elemental Saga được thiết kế cho màn hình ngang để hai tay điều khiển thoải mái.
      </p>
    </div>
  </div>
);
