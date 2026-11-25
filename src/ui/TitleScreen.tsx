import React from 'react';

interface TitleScreenProps {
  hasExistingSave: boolean;
  playerLevel: number;
  highestTowerFloor: number;
  discoveredCount: number;
  onStart: () => void;
  onQuickTowerExplore: () => void;
}

/**
 * Landscape-first Live-World Title Screen:
 * Left-side golden arcane emblem + primary CTAs with open live 3D Sanctum sky on the right.
 * Scales smoothly from compact landscape phones (844x390) up to wide desktop displays (1440x900).
 */
export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasExistingSave,
  playerLevel,
  highestTowerFloor,
  discoveredCount,
  onStart,
  onQuickTowerExplore,
}) => {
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

      <div className="relative z-10 w-full max-w-[520px] px-6 sm:px-12 md:px-16 compact-h:px-8 pointer-events-auto">
        {/* Bespoke Brand Emblem SVG */}
        <svg
          viewBox="0 0 360 88"
          className="w-full max-w-[260px] sm:max-w-[350px] compact-h:max-w-[230px] h-auto mb-2 sm:mb-3 compact-h:mb-1.5 drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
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

        <p className="text-xs sm:text-sm md:text-base compact-h:text-xs text-[#dce4f5] leading-relaxed mb-3.5 sm:mb-5 compact-h:mb-2.5 max-w-md drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          Nhập vai pháp sư thám hiểm Tháp Hầm Ngục 3D rộng lớn, săn quái nhỏ, Tinh Anh và Trùm Tầng rơi trang bị hiếm, cày cấp và tăng chỉ số vĩnh viễn.
        </p>

        {hasExistingSave && (
          <div className="mb-3 compact-h:mb-2 text-xs font-medium text-[#e6b85c] tracking-wide tabular-nums">
            Tiến trình đã lưu · Pháp Sư Cấp {playerLevel} · Tháp Tầng {highestTowerFloor} · {discoveredCount}/53 Phản Ứng
          </div>
        )}

        <div className="flex flex-row flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="min-h-[46px] compact-h:min-h-[42px] px-6 sm:px-7 py-2.5 rounded-xl bg-[#e6b85c] hover:bg-[#f0c772] active:scale-[0.97] text-[#101522] font-extrabold text-xs sm:text-sm tracking-wide shadow-[0_6px_24px_rgba(230,184,92,0.38)] transition-all cursor-pointer whitespace-nowrap"
          >
            {hasExistingSave ? 'Vào Thánh Điện' : 'Bắt Đầu Hành Trình'}
          </button>

          <button
            type="button"
            onClick={onQuickTowerExplore}
            className="min-h-[46px] compact-h:min-h-[42px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#162038]/92 hover:bg-[#213054] active:scale-[0.97] text-[#f4efe4] border border-[#e6b85c]/55 font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
          >
            Thám Hiểm Tháp Ngục (Tầng {highestTowerFloor})
          </button>
        </div>

        <p className="mt-3 sm:mt-4 compact-h:mt-2 text-[11px] text-[#9fb2d4] whitespace-nowrap">
          Bản đồ hầm ngục 3D · Farm đồ theo phẩm chất quái · Không reset chỉ số
        </p>
      </div>
    </div>
  );
};
