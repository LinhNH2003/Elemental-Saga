import React from 'react';
import { ComputedPlayerStats, HubPanelId, SaveGame } from '../../core/types';
import {
  MAX_SPELL_SLOTS,
  expRequiredForLevel,
  getNextSpellSlotUnlock,
  getUnlockedSpellSlots,
} from '../../sim/characterStats';
import { CurrencyIcon } from '../shared/SpellAndResourceArt';
import { computeNextStepGoal } from '../../sim/uiViewModels';

interface SanctumDockProps {
  save: SaveGame;
  stats: ComputedPlayerStats;
  activePanel: HubPanelId;
  dockCollapsed: boolean;
  hoverLabel: string | null;
  unclaimedQuestCount: number;
  unspentAttrPoints: number;
  onSelectPanel: (panel: HubPanelId) => void;
  onToggleCollapse: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const RAIL_ITEMS: { id: HubPanelId; label: string; icon: React.ReactNode }[] = [
  {
    id: 'magic',
    label: 'Pháp Thuật',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" />
      </svg>
    ),
  },
  {
    id: 'research',
    label: 'Nghiên Cứu',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 18l-5-9V3" />
      </svg>
    ),
  },
  {
    id: 'forge',
    label: 'Lò Rèn',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    ),
  },
  {
    id: 'inventory',
    label: 'Trang Bị',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z" />
      </svg>
    ),
  },
  {
    id: 'quests',
    label: 'Nhiệm Vụ',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'idle',
    label: 'Treo Máy',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" />
      </svg>
    ),
  },
];

/**
 * Landscape Mobile RPG Sanctum Lobby HUD:
 * - Top-Left: Hero Avatar + Level + EXP bar + Currencies strip.
 * - Top-Right: Compact 3D Camera, Save/Settings, Audio, Pause icon buttons.
 * - Left Edge: Collapsible Vertical Mobile Nav Rail (zero center/bottom occlusion).
 * - Bottom-Right: Iconic sculpted golden "Xuất Chiến / Thế Giới" mobile Battle CTA.
 */
export const SanctumDock: React.FC<SanctumDockProps> = ({
  save,
  stats,
  activePanel,
  dockCollapsed,
  hoverLabel,
  unclaimedQuestCount,
  unspentAttrPoints,
  onSelectPanel,
  onToggleCollapse,
  onCycleCamera,
  onToggleMute,
  onPause,
}) => {
  const expReq = expRequiredForLevel(save.player.level);
  const expPct = Math.min(100, Math.round((save.player.exp / expReq) * 100));
  const highestFloor = Math.max(1, save.progression.highestTowerFloor ?? 1);
  const unlockedSlots = getUnlockedSpellSlots(save.player.level);
  const nextSlotUnlock = getNextSpellSlotUnlock(save.player.level);
  const nextStep = activePanel === 'none' ? computeNextStepGoal(save) : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* ==================== TOP BAR: HERO STATUS + CURRENCIES (LEFT) & UTILITIES (RIGHT) ==================== */}
      {activePanel !== 'research' && (
        <div className="absolute top-2 sm:top-3 left-2 sm:left-3 right-2 sm:right-3 pt-safe pl-safe pr-safe flex items-start justify-between gap-2">
          {/* Top-Left Hero Avatar + Currencies */}
          <div className="pointer-events-auto flex items-center gap-2 bg-[#0d1220]/92 border border-[#c8a258]/55 rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-[0_6px_22px_rgba(0,0,0,0.68)] max-w-[calc(100vw-185px)]">
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#17223d] border-2 border-[#e6b85c] flex items-center justify-center shrink-0">
              <span className="font-display font-extrabold text-xs sm:text-sm text-[#fde047] tabular-nums">
                {save.player.level}
              </span>
              <span className="absolute -bottom-1 px-1 rounded bg-[#0c1120] border border-[#c8a258]/60 text-[8px] font-bold text-[#e6b85c]">
                LV
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-display font-bold text-[#f8f2e2]">
                <span className="truncate">Pháp Sư Khởi Nguyên</span>
                <span className="text-[10px] sm:text-xs font-sans font-bold text-[#67e8f9] tabular-nums shrink-0">
                  PL {stats.spellPower}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] sm:text-[11px] tabular-nums mt-0.5 whitespace-nowrap">
                <span className="inline-flex items-center gap-1 text-[#fde047] font-bold">
                  <CurrencyIcon currency="essence" size="xs" />
                  <span>{save.player.essence.toLocaleString()} Tinh Hoa</span>
                </span>
                <span className="text-[#4a5c80]" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#f5d0fe] font-semibold">
                  <CurrencyIcon currency="holyDust" size="xs" />
                  <span>{save.player.holyDust} Bụi</span>
                </span>
                <span className="text-[#4a5c80] hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[#a5f3fc] font-semibold">
                  <CurrencyIcon currency="astralShards" size="xs" />
                  <span>{save.player.astralShards} Mảnh</span>
                </span>
                <span className="text-[#4a5c80] hidden md:inline" aria-hidden="true">·</span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectPanel('magic');
                  }}
                  className="hidden md:inline text-[#67e8f9] hover:text-[#fde047] font-semibold cursor-pointer transition-colors"
                  title="Xem lộ trình mở khóa ô phép trong Thư Viện Pháp Thuật"
                >
                  Ô Phép {unlockedSlots}/{MAX_SPELL_SLOTS}
                  {nextSlotUnlock ? ` (Cấp ${nextSlotUnlock.requiredLevel} mở Ô ${nextSlotUnlock.slotIndex + 1})` : ''}
                </button>
              </div>
              <div className="mt-1 h-1 w-full bg-[#1b2338] rounded-full overflow-hidden">
                <div className="h-full bg-[#e6b85c]" style={{ width: `${expPct}%` }} />
              </div>
            </div>
          </div>

          {/* Top-Right Utility Controls */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Đổi góc nhìn 3D"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="h-9 sm:h-10 px-2.5 rounded-lg bg-[#0d1220]/92 hover:bg-[#19233c] border border-[#c8a258]/45 flex items-center justify-center gap-1 text-[#67e8f9] text-xs font-bold cursor-pointer"
              title="Đổi góc nhìn 3D"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span className="hidden md:inline">Góc 3D</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Cài đặt và Lưu trữ"
              onClick={(e) => {
                e.currentTarget.blur();
                onSelectPanel(activePanel === 'settings' ? 'none' : 'settings');
              }}
              className={`h-9 sm:h-10 px-2.5 rounded-lg border text-xs font-bold cursor-pointer flex items-center justify-center gap-1 ${
                activePanel === 'settings'
                  ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
                  : 'bg-[#0d1220]/92 hover:bg-[#19233c] text-[#f4efe4] border-[#c8a258]/45'
              }`}
              title="Cài đặt & Lưu trữ"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span className="hidden md:inline">Cài Đặt</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={save.settings.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0d1220]/92 hover:bg-[#19233c] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              title="Âm thanh [M]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                {save.settings.muted ? (
                  <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" />
                ) : (
                  <path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Tạm dừng"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0d1220]/92 hover:bg-[#19233c] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              title="Tạm dừng [Esc]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* 3D Hover Label when pointing at a Sanctum Structure */}
      {hoverLabel && activePanel === 'none' && (
        <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 bg-[#0e1424]/94 border border-[#e6b85c] rounded-lg px-4 py-1.5 text-xs font-bold text-[#fde047] shadow-lg whitespace-nowrap">
          Chạm để mở: {hoverLabel}
        </div>
      )}

      {/* ==================== LEFT EDGE VERTICAL MOBILE NAVIGATION RAIL ==================== */}
      {activePanel !== 'research' && (
        <div
          className={`fixed left-2 sm:left-3 pl-safe top-[68px] sm:top-[84px] bottom-2.5 sm:bottom-4 pb-safe flex items-center transition-transform duration-200 z-30 ${
            dockCollapsed ? '-translate-x-[calc(100%-22px)]' : 'translate-x-0'
          }`}
        >
          <nav
            aria-label="Điều hướng Thánh Điện"
            className="pointer-events-auto max-h-full overflow-y-auto no-scrollbar bg-[#0c1120]/92 border border-[#c8a258]/50 rounded-xl p-1 sm:p-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.75)] flex flex-col gap-1 w-[74px] sm:w-[86px]"
          >
            {RAIL_ITEMS.map((item) => {
              const isActive = activePanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectPanel(isActive ? 'none' : item.id);
                  }}
                  className={`relative rounded-lg px-1 py-1.5 sm:py-2 min-h-[42px] compact-h:min-h-[38px] border transition-colors cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                    isActive
                      ? 'bg-[#e6b85c] text-[#0e1322] border-[#fff0c4] shadow-[0_0_12px_rgba(230,184,92,0.35)]'
                      : 'bg-[#141c31] hover:bg-[#1e2a48] text-[#e8eefb] border-[#293656]'
                  }`}
                >
                  {item.icon}
                  <span className="text-[10px] font-bold leading-none whitespace-nowrap">{item.label}</span>
                  {item.id === 'quests' && unclaimedQuestCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#e11d48] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                      {unclaimedQuestCount}
                    </span>
                  )}
                  {item.id === 'inventory' && unspentAttrPoints > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#4ade80] text-[#0b0e17] text-[9px] font-black flex items-center justify-center tabular-nums">
                      +{unspentAttrPoints}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Edge collapse toggle tab */}
          <button
            type="button"
            tabIndex={-1}
            aria-label={dockCollapsed ? 'Mở menu Thánh Điện' : 'Thu gọn menu Thánh Điện'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCollapse();
            }}
            className="pointer-events-auto -ml-[1px] h-12 w-5 rounded-r-lg bg-[#0c1120]/92 border border-l-0 border-[#c8a258]/50 flex items-center justify-center text-[#e6b85c] hover:text-[#fff0c4] cursor-pointer text-[10px] font-bold"
            title="Ẩn/Hiện Menu [H]"
          >
            {dockCollapsed ? '▸' : '◂'}
          </button>
        </div>
      )}

      {activePanel === 'none' && nextStep && (
        <button type="button" onClick={() => onSelectPanel(nextStep.panel)}
          className="pointer-events-auto fixed bottom-3 left-20 z-30 max-w-[45vw] truncate rounded-lg border border-[#c8a258]/60 bg-[#10192e]/95 px-3 py-2 text-left text-[11px] font-bold text-[#fde68a] hover:bg-[#1c2b45] sm:bottom-5 sm:left-24"
          title={nextStep.label}>
          → {nextStep.label}
        </button>
      )}
      {/* Subtle 3D Orbit Hint (bottom-center, zero occlusion) */}
      {activePanel === 'none' && !hoverLabel && (
        <div className="fixed bottom-2.5 left-1/2 hidden -translate-x-1/2 pb-safe text-[10px] sm:text-[11px] font-medium text-[#d2dff5]/80 text-stroke-dark whitespace-nowrap pointer-events-none xl:block">
          <span className="hidden lg:inline">
            Kéo xoay 3D · Chụm hoặc cuộn phóng to · Chạm công trình để mở
          </span>
          <span className="lg:hidden">Kéo xoay 3D · Chạm công trình</span>
        </div>
      )}

      {/* ==================== BOTTOM-RIGHT PRIMARY MOBILE BATTLE CTA ("XUẤT CHIẾN / THẾ GIỚI") ==================== */}
      {activePanel === 'none' && (
        <div className="fixed right-3 sm:right-5 bottom-3 sm:bottom-5 pb-safe pr-safe pointer-events-auto z-30">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectPanel('world');
            }}
            className="group relative flex items-center gap-2.5 pl-4 pr-5 py-2.5 sm:py-3 rounded-2xl bg-[#e6b85c] hover:bg-[#f2ca74] active:scale-95 text-[#0e1322] border-2 border-[#fff3c4] shadow-[0_8px_28px_rgba(230,184,92,0.45)] transition-transform cursor-pointer"
          >
            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#101628] text-[#fde047] flex items-center justify-center shrink-0 border border-[#e6b85c]">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M14.5 17.5L3 6V3h3l11.5 11.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M13 19l6-6M16 16l4 4M19 21l2-2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="text-left">
              <div className="font-display font-extrabold text-sm sm:text-base leading-tight tracking-wide">
                THÁP NGỤC
              </div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[#2b1f09] tabular-nums">
                Tầng {highestFloor} · Bản Đồ & Boss
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
