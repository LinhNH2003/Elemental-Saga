/**
 * Shared frame for every Sanctum hub panel, so landscape-phone sizing lives in one place.
 *
 * - Desktop / tablet: centered card above the bottom dock (unchanged behaviour).
 * - `phone:` (landscape phone): fills the full height to the right of the left nav rail,
 *   clear of the notch via safe-area insets.
 */

// Left padding on phones reserves the hub nav rail: 76px rail + 8px margin + 8px gap = 5.75rem
export const PANEL_OVERLAY_CLASS =
  'fixed inset-0 z-30 pointer-events-none flex items-center justify-center p-2 sm:p-4 pb-20 sm:pb-24 ' +
  'phone:items-stretch phone:py-2 phone:pb-2 phone:pr-[max(0.5rem,env(safe-area-inset-right))] ' +
  'phone:pl-[calc(5.75rem_+_env(safe-area-inset-left))]';

const PANEL_BOX_BASE =
  'pointer-events-auto w-full max-h-[82dvh] flex flex-col bg-[#0e1424]/95 border-2 border-[#c8a258]/70 ' +
  'rounded-xl shadow-2xl overflow-hidden phone:max-w-none phone:max-h-none phone:h-full';

export function panelBoxClass(size: 'md' | 'lg' = 'lg'): string {
  return `${PANEL_BOX_BASE} ${size === 'md' ? 'max-w-2xl' : 'max-w-4xl'}`;
}

/** Compact header row on landscape phones (vertical space is the scarce resource). */
export const PANEL_HEADER_PHONE = 'phone:py-1.5 phone:px-3';

/** Close button: always at least a 44×44 touch target. */
export const PANEL_CLOSE_BUTTON_CLASS =
  'min-h-[44px] min-w-[44px] px-3 py-1.5 rounded bg-[#1b243d] hover:bg-[#263354] text-xs font-bold text-[#e6b85c] cursor-pointer shrink-0';
