import React from 'react';

interface TitleScreenProps {
  hasExistingSave: boolean;
  playerLevel: number;
  discoveredCount: number;
  onStart: () => void;
  onQuickBossDemo: () => void;
}

/**
 * Responsive Live-World Title Screen:
 * - Desktop: Left-third typography lockup with open 3D Sanctum sky on the right.
 * - Mobile: Lower-half lockup over a subtle gradient scrim so the 3D Sanctum spire shines above.
 */
export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasExistingSave,
  playerLevel,
  discoveredCount,
  onStart,
  onQuickBossDemo,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-end sm:items-center pointer-events-none select-none pb-safe">
      {/* Soft edge scrim preserving live 3D Sanctum view while guaranteeing crisp contrast */}
      <div
        className="absolute inset-0 pointer-events-none sm:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(10,14,25,0.05) 0%, rgba(10,14,25,0.28) 46%, rgba(10,14,25,0.92) 86%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none hidden sm:block"
        style={{
          background:
            'linear-gradient(95deg, rgba(10,14,25,0.88) 0%, rgba(10,14,25,0.52) 44%, rgba(10,14,25,0.08) 76%, transparent 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[540px] px-5 pb-8 sm:pb-0 sm:px-12 md:px-16 pointer-events-auto">
        {/* Bespoke Brand Emblem SVG */}
        <svg
          viewBox="0 0 360 88"
          className="w-full max-w-[290px] sm:max-w-[360px] h-auto mb-2 sm:mb-3 drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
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

        <p className="text-xs sm:text-sm md:text-base text-[#dce4f5] leading-relaxed mb-4 sm:mb-6 max-w-md drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          Khám phá 9 nguyên tố, 27 pháp thuật và 53 phản ứng nguyên tố. Xây dựng Thánh Điện Khởi Nguyên và thách thức 11 vị Vệ Thần huyền thoại.
        </p>

        {hasExistingSave && (
          <div className="mb-3 sm:mb-4 text-xs font-medium text-[#e6b85c] tracking-wide tabular-nums">
            Tiến trình đã lưu · Pháp Sư Cấp {playerLevel} · {discoveredCount}/53 Phản Ứng
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="min-h-[48px] px-7 py-3 rounded-lg bg-[#e6b85c] hover:bg-[#f0c772] active:scale-[0.98] text-[#101522] font-bold text-sm tracking-wide shadow-[0_6px_24px_rgba(230,184,92,0.35)] transition-all cursor-pointer"
          >
            {hasExistingSave ? 'Vào Thánh Điện' : 'Bắt Đầu Hành Trình'}
          </button>

          <button
            type="button"
            onClick={onQuickBossDemo}
            className="min-h-[48px] px-5 py-3 rounded-lg bg-[#162038]/90 hover:bg-[#213054] active:scale-[0.98] text-[#f4efe4] border border-[#e6b85c]/50 font-semibold text-sm transition-all cursor-pointer"
          >
            Thử Đấu Boss IGNIS
          </button>
        </div>

        <p className="mt-3 sm:mt-4 text-[11px] sm:text-xs text-[#9fb2d4]">
          <span className="hidden sm:inline">Nhấn Enter để bắt đầu · Kéo xoay 3D · Hỗ trợ chơi Ngoại Tuyến 100%</span>
          <span className="sm:hidden">Hỗ trợ cảm ứng · Kéo xoay 3D · Chơi Ngoại Tuyến 100%</span>
        </p>
      </div>
    </div>
  );
};
