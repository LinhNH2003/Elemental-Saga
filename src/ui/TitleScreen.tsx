import React from 'react';
import { ELEMENTS } from '../content/elements';
import { ElementId } from '../core/types';
import { STARTER_PATH_LIST, getUnlockedSpellSlots, MAX_SPELL_SLOTS } from '../sim/characterStats';
import { ElementSvgIcon } from './shared/ElementIcons';

interface TitleScreenProps {
  saveLoading: boolean;
  saveWarning?: string;
  hasExistingSave: boolean;
  playerLevel: number;
  highestTowerFloor: number;
  discoveredCount: number;
  starterElement: ElementId;
  onSelectStarterElement: (element: ElementId) => void;
  onStart: () => void;
  onQuickTowerExplore: () => void;
}

/**
 * Landscape-first Live-World Title Screen:
 * Left-side golden arcane emblem + starter affinity picker + primary CTAs with open live 3D Sanctum sky on the right.
 * Scales smoothly from compact landscape phones (844x390) up to wide desktop displays (1440x900).
 */
export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveLoading,
  saveWarning,
  hasExistingSave,
  playerLevel,
  highestTowerFloor,
  discoveredCount,
  starterElement,
  onSelectStarterElement,
  onStart,
  onQuickTowerExplore,
}) => {
  const unlockedSlots = getUnlockedSpellSlots(playerLevel);

  return (
    <div className="fixed inset-0 z-30 flex items-center pointer-events-none select-none pl-safe pr-safe pb-safe">
      {/* Measured left-to-right contrast scrim preserving live 3D Sanctum vista on the right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(96deg, rgba(10,14,25,0.92) 0%, rgba(10,14,25,0.62) 45%, rgba(10,14,25,0.12) 76%, transparent 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[540px] px-6 sm:px-12 md:px-16 compact-h:px-8 pointer-events-auto">
        {/* Bespoke Brand Emblem SVG */}
        <svg
          viewBox="0 0 360 88"
          className="w-full max-w-[260px] sm:max-w-[340px] compact-h:max-w-[210px] h-auto mb-2 sm:mb-3 compact-h:mb-1 drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
          aria-label="Elemental Saga"
        >
          <defs>
            <linearGradient id="esGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff3c4" />
              <stop offset="52%" stopColor="#e6b85c" />
              <stop offset="100%" stopColor="#b07c2c" />
            </linearGradient>
          </defs>
          <path d="M18 44L32 20L46 44L32 68Z" fill="url(#esGold)" opacity="0.92" />
          <path d="M32 28L40 44L32 60L24 44Z" fill="#38bdf8" />
          <text
            x="60"
            y="42"
            fill="url(#esGold)"
            fontFamily="Cinzel, Georgia, serif"
            fontSize="34"
            fontWeight="800"
            letterSpacing="3"
          >
            ELEMENTAL
          </text>
          <text
            x="62"
            y="72"
            fill="#f4efe4"
            fontFamily="Cinzel, Georgia, serif"
            fontSize="24"
            fontWeight="700"
            letterSpacing="9"
          >
            SAGA
          </text>
        </svg>

        <p className="text-xs sm:text-sm md:text-base compact-h:text-xs text-[#dce4f5] leading-relaxed mb-3 sm:mb-4 compact-h:mb-2 max-w-md drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          Nhập vai pháp sư khởi đầu từ Cấp 1, thám hiểm Tháp Hầm Ngục 3D, săn trang bị hiếm và mở khóa dần toàn bộ 5 ô phép thuật nguyên tố.
        </p>

        {hasExistingSave ? (
          <div className="mb-3 compact-h:mb-2 text-xs font-medium text-[#e6b85c] tracking-wide tabular-nums">
            Tiến trình · Cấp {playerLevel} · Ô Phép {unlockedSlots}/{MAX_SPELL_SLOTS} · Tháp Tầng {highestTowerFloor} · {discoveredCount}/53 PỨ
          </div>
        ) : (
          <div className="mb-3 sm:mb-4 compact-h:mb-2 max-w-md">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#e6b85c]">
                Nguyên Tố Khởi Nguyên
              </span>
              <span className="text-[10px] sm:text-[11px] text-[#9fb2d4] tabular-nums">
                Mở Ô 3/4/5 tại Cấp 3 · 6 · 10
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Chọn Nguyên Tố Khởi Nguyên">
              {STARTER_PATH_LIST.map((path, index) => {
                const selected = starterElement === path.element;
                const elMeta = ELEMENTS[path.element];
                return (
                  <button
                    key={path.element}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    disabled={saveLoading}
                    onClick={() => onSelectStarterElement(path.element)}
                    onKeyDown={(event) => {
                      const next = event.key === 'ArrowRight' || event.key === 'ArrowDown';
                      if (!next && event.key !== 'ArrowLeft' && event.key !== 'ArrowUp') return;
                      event.preventDefault();
                      const count = STARTER_PATH_LIST.length;
                      const indexToFocus = (index + (next ? 1 : -1) + count) % count;
                      onSelectStarterElement(STARTER_PATH_LIST[indexToFocus].element);
                      event.currentTarget.parentElement?.querySelectorAll('button')[indexToFocus]?.focus();
                    }}
                    className={`rounded-xl px-2.5 py-2 compact-h:py-1.5 border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#1a2644]/95 shadow-[0_0_16px_rgba(230,184,92,0.28)]'
                        : 'bg-[#0e1527]/85 border-[#2c3a5c] hover:bg-[#16203a]/90'
                    }`}
                    style={{
                      borderColor: selected ? elMeta.colorHex : undefined,
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <ElementSvgIcon element={path.element} className="w-4 h-4 shrink-0" />
                      <span
                        className="text-xs font-extrabold whitespace-nowrap"
                        style={{ color: selected ? elMeta.colorHex : '#f4efe4' }}
                      >
                        {elMeta.name}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-[#e6eefc] truncate mt-0.5">
                      {path.title}
                    </div>
                    <div className="text-[9.5px] text-[#9fb2d4] truncate compact-h:hidden">
                      {path.reactionHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-row flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-start="true"
            disabled={saveLoading}
            onClick={onStart}
            className="min-h-[46px] compact-h:min-h-[40px] px-6 sm:px-7 py-2.5 rounded-xl bg-[#e6b85c] hover:bg-[#f0c772] active:scale-[0.97] text-[#101522] font-extrabold text-xs sm:text-sm tracking-wide shadow-[0_6px_24px_rgba(230,184,92,0.38)] transition-all cursor-pointer whitespace-nowrap"
          >
            {hasExistingSave ? 'Vào Thánh Điện' : 'Bắt Đầu Hành Trình'}
          </button>

          <button
            type="button"
            onClick={onQuickTowerExplore}
            disabled={saveLoading}
            className="min-h-[46px] compact-h:min-h-[40px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#162038]/92 hover:bg-[#213054] active:scale-[0.97] text-[#f4efe4] border border-[#e6b85c]/55 font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
          >
            Thám Hiểm Tháp Ngục (Tầng {highestTowerFloor})
          </button>
        </div>
        {(saveLoading || saveWarning) && (
          <p role="status" className="mt-2 text-xs text-[#fde68a]">{saveLoading ? 'Đang đọc bản lưu…' : saveWarning}</p>
        )}

        <p className="mt-2.5 sm:mt-3.5 compact-h:mt-1.5 text-[11px] text-[#9fb2d4] whitespace-nowrap">
          Khởi đầu 2/5 ô phép · Cày cấp mở rộng bộ kỹ năng · Không reset chỉ số
        </p>
      </div>
    </div>
  );
};
