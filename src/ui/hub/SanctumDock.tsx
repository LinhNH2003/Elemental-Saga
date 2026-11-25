import React from 'react';
import { ComputedPlayerStats, HubPanelId, SaveGame } from '../../core/types';
import { expRequiredForLevel } from '../../sim/characterStats';

interface SanctumDockProps {
  save: SaveGame;
  stats: ComputedPlayerStats;
  activePanel: HubPanelId;
  dockCollapsed: boolean;
  hoverLabel: string | null;
  unclaimedQuestCount: number;
  onSelectPanel: (panel: HubPanelId) => void;
  onToggleCollapse: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const DOCK_ITEMS: { id: HubPanelId; label: string; shortHint: string }[] = [
  { id: 'world', label: 'Thế Giới', shortHint: '11 Khu Vực & Boss' },
  { id: 'magic', label: 'Pháp Thuật', shortHint: '27 Phép & 5 Build' },
  { id: 'research', label: 'Nghiên Cứu', shortHint: 'Free Cast & Aspects' },
  { id: 'forge', label: 'Lò Rèn', shortHint: 'Rèn, Rương & Tháo Dỡ' },
  { id: 'inventory', label: 'Trang Bị', shortHint: '4 Ô Đồ & Cổ Vật' },
  { id: 'quests', label: 'Nhiệm Vụ', shortHint: 'Thành Tựu & Trưng Bày' },
  { id: 'idle', label: 'Ngoại Tuyến', shortHint: 'Thám Hiểm Idle' },
];

/**
 * Low-occlusion Sanctum Hub HUD with mobile-safe top status badge, 3D camera preset cycler,
 * and collapsible thumb-ergonomic Bottom Control Dock.
 */
export const SanctumDock: React.FC<SanctumDockProps> = ({
  save,
  stats,
  activePanel,
  dockCollapsed,
  hoverLabel,
  unclaimedQuestCount,
  onSelectPanel,
  onToggleCollapse,
  onCycleCamera,
  onToggleMute,
  onPause,
}) => {
  const expReq = expRequiredForLevel(save.player.level);
  const expPct = Math.min(100, Math.round((save.player.exp / expReq) * 100));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-Left Mage Status Cluster (mobile-safe max width so zero overlap with top-right buttons) */}
      {activePanel !== 'research' && (
        <div className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 pt-safe pointer-events-auto bg-[#0d1220]/94 border border-[#c8a258]/50 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-[0_6px_22px_rgba(0,0,0,0.65)] max-w-[calc(100vw-172px)] sm:max-w-[330px]">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="min-w-0">
              <div className="hidden sm:block text-[10px] uppercase tracking-[0.16em] text-[#e6b85c] font-bold">
                Thánh Điện Khởi Nguyên
              </div>
              <div className="font-display font-bold text-xs sm:text-sm text-[#f8f2e2] truncate">
                Cấp {save.player.level} · PL {stats.spellPower}
              </div>
              <div className="sm:hidden text-[11px] font-bold text-[#fde047] tabular-nums truncate">
                {save.player.essence.toLocaleString()} TH · {save.player.holyDust} Bụi
              </div>
            </div>
            <div className="hidden sm:block text-right text-xs tabular-nums shrink-0">
              <div className="text-[#fde047] font-bold">{save.player.essence.toLocaleString()} Tinh Hoa</div>
              <div className="text-[#a5f3fc] text-[11px]">
                {save.player.holyDust} Bụi · {save.player.astralShards} Mảnh
              </div>
            </div>
          </div>
          <div className="mt-1 sm:mt-1.5 h-1.5 w-full bg-[#1b2338] rounded overflow-hidden">
            <div className="h-full bg-[#e6b85c]" style={{ width: `${expPct}%` }} />
          </div>
        </div>
      )}

      {/* Top-Right Compact Utility Icons + 3D Camera Angle Button */}
      {activePanel !== 'research' && (
        <div className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 pt-safe pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Đổi góc nhìn 3D"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            className="w-9 h-9 sm:w-auto sm:px-2.5 rounded-lg bg-[#0d1220]/92 hover:bg-[#19233c] border border-[#c8a258]/45 flex items-center justify-center gap-1 text-[#67e8f9] text-xs font-bold cursor-pointer"
            title="Đổi góc nhìn 3D (hoặc kéo/chụm xoay tự do)"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span className="hidden sm:inline">Góc 3D</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Cài đặt và Lưu trữ"
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectPanel(activePanel === 'settings' ? 'none' : 'settings');
            }}
            className={`w-9 h-9 sm:w-auto sm:px-3 rounded-lg border text-xs font-bold cursor-pointer flex items-center justify-center ${
              activePanel === 'settings'
                ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
                : 'bg-[#0d1220]/92 hover:bg-[#19233c] text-[#f4efe4] border-[#c8a258]/45'
            }`}
            title="Cài đặt & Lưu trữ"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span className="hidden sm:inline">Lưu Trữ</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={save.settings.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 rounded-lg bg-[#0d1220]/92 hover:bg-[#19233c] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
            title="Âm thanh [M]"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
              {save.settings.muted ? (
                <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" />
              ) : (
                <path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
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
            className="w-9 h-9 rounded-lg bg-[#0d1220]/92 hover:bg-[#19233c] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
            title="Tạm dừng [Esc]"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          </button>
        </div>
      )}

      {/* 3D Hover Label when pointing at a Sanctum Structure */}
      {hoverLabel && activePanel === 'none' && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#0e1424]/94 border border-[#e6b85c] rounded-lg px-4 py-1.5 text-xs font-bold text-[#fde047] shadow-lg whitespace-nowrap">
          Nhấn để mở: {hoverLabel}
        </div>
      )}

      {/* Subtle 3D Orbit Hint (visible only when viewing open Sanctum) */}
      {activePanel === 'none' && !hoverLabel && !dockCollapsed && (
        <div className="fixed bottom-[112px] sm:bottom-[104px] left-1/2 -translate-x-1/2 text-[10px] sm:text-[11px] font-medium text-[#d2dff5]/85 text-stroke-dark whitespace-nowrap pointer-events-none">
          <span className="sm:hidden">Kéo xoay 3D · Chụm phóng to · Chạm công trình</span>
          <span className="hidden sm:inline">
            Kéo xoay 3D · Chụm hoặc cuộn để phóng to · Chạm công trình để mở
          </span>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Mid-Screen Occlusion) */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 bottom-2.5 sm:bottom-4 pb-safe w-[min(920px,96vw)] flex flex-col items-center transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleCollapse();
          }}
          className="pointer-events-auto mb-1 px-3 py-0.5 rounded-t-lg bg-[#0d1220]/94 border border-b-0 border-[#c8a258]/50 text-[11px] font-semibold text-[#d4c39b] hover:text-[#fff0c4] cursor-pointer"
        >
          {dockCollapsed ? '▴ Hiện Thanh Điều Hướng' : '▾ Thu Gọn'}
        </button>

        <nav
          aria-label="Điều hướng Thánh Điện"
          className="pointer-events-auto w-full bg-[#0d1220]/95 border border-[#c8a258]/55 rounded-xl p-1.5 shadow-[0_10px_32px_rgba(0,0,0,0.75)] flex sm:grid sm:grid-cols-7 gap-1.5 overflow-x-auto no-scrollbar snap-x"
        >
          {DOCK_ITEMS.map((item) => {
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
                className={`relative shrink-0 min-w-[78px] sm:min-w-0 min-h-[44px] snap-start rounded-lg px-2 py-2 text-center border transition-colors cursor-pointer flex flex-col items-center justify-center ${
                  isActive
                    ? 'bg-[#e6b85c] text-[#0e1322] border-[#fff0c4]'
                    : 'bg-[#151d32] hover:bg-[#1e2947] text-[#f4efe4] border-[#2d3957]'
                }`}
              >
                <div className="text-xs font-bold leading-tight whitespace-nowrap">{item.label}</div>
                <div
                  className={`hidden md:block text-[10px] mt-0.5 truncate max-w-full ${
                    isActive ? 'text-[#241b0b]' : 'text-[#8ea3c4]'
                  }`}
                >
                  {item.shortHint}
                </div>
                {item.id === 'quests' && unclaimedQuestCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#e11d48] text-[#ffffff] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                    {unclaimedQuestCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
