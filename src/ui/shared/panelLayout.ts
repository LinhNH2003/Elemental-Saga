/**
 * Shared frame for every Sanctum hub panel in the Landscape Mobile RPG layout.
 *
 * - Always clears the Left Vertical Nav Rail (~96px on compact landscape, ~114px on wide landscape)
 *   and the Top Hero Status Bar (~64px compact, ~78px desktop), filling the clean center-right workspace.
 */

export const PANEL_OVERLAY_CLASS =
  'fixed inset-0 z-30 pointer-events-none flex items-center justify-center ' +
  'pt-[64px] sm:pt-[80px] pb-2.5 sm:pb-4 ' +
  'pl-[calc(6.25rem_+_env(safe-area-inset-left))] sm:pl-[calc(7.25rem_+_env(safe-area-inset-left))] ' +
  'pr-[max(0.6rem,env(safe-area-inset-right))] sm:pr-5 ' +
  'compact-h:items-stretch compact-h:pt-[58px] compact-h:pb-2';

const PANEL_BOX_BASE =
  'pointer-events-auto w-full h-full max-h-full flex flex-col bg-[#111827] border border-[#44516a] ' +
  'rounded-xl shadow-[0_14px_42px_rgba(0,0,0,0.42)] overflow-hidden';

export function panelBoxClass(size: 'md' | 'lg' | 'xl' = 'lg'): string {
  const widthClass = size === 'md' ? 'max-w-2xl' : size === 'xl' ? 'max-w-6xl' : 'max-w-4xl';
  return `${PANEL_BOX_BASE} ${widthClass} compact-h:max-w-none`;
}

/** Compact header row on landscape phones (vertical space is the scarce resource). */
export const PANEL_HEADER_PHONE = 'compact-h:py-1.5 compact-h:px-3 phone:py-1.5 phone:px-3';

/** Close button: always at least a 44×44 touch target. */
export const PANEL_CLOSE_BUTTON_CLASS =
  'min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-lg bg-[#1b243d] hover:bg-[#263354] border border-[#c8a258]/40 text-xs font-bold text-[#e6b85c] cursor-pointer shrink-0';

export const PANEL_COMBAT_OVERLAY_CLASS =
  'fixed inset-0 z-40 flex items-center justify-center px-3 sm:px-6 py-2.5 sm:py-5 pointer-events-auto bg-[#050914]/60';
