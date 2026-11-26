import React, { useState } from 'react';
import { ELEMENTS } from '../../content/elements';
import {
  CombatSkillId,
  CurrencyId,
  SPELL_ELEMENT_ART,
  SPELL_TIER_FRAME,
  getCombatSkillAsset,
  getCurrencyAsset,
  getMaterialAsset,
} from '../../content/spellAndItemAssets';
import { ElementId, SpellTier } from '../../core/types';
import { ElementSvgIcon } from './ElementIcons';

type ArtSize = 'xs' | 'sm' | 'md' | 'lg' | 'fill';

const SQUARE_SIZE_CLASS: Record<Exclude<ArtSize, 'fill'>, string> = {
  xs: 'w-6 h-6 rounded-md',
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-12 h-12 rounded-xl',
  lg: 'w-14 h-14 rounded-xl',
};

const CURRENCY_SIZE_CLASS: Record<Exclude<ArtSize, 'fill'>, string> = {
  xs: 'w-[18px] h-[18px] rounded-full',
  sm: 'w-7 h-7 rounded-lg',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-14 h-14 rounded-xl',
};

const MATERIAL_SIZE_CLASS: Record<Exclude<ArtSize, 'fill'>, string> = {
  xs: 'w-5 h-5 rounded',
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-12 h-12 rounded-xl',
  lg: 'w-14 h-14 rounded-xl',
};

interface SpellIconFrameProps {
  element: ElementId;
  tier: SpellTier;
  name: string;
  shape?: 'circle' | 'square';
  size?: ArtSize;
  showTierBadge?: boolean;
  className?: string;
}

/**
 * Framed painterly spell icon with tier emphasis (Sơ Cấp / Trung Cấp / Thượng Cấp)
 * and automatic SVG element fallback so images never break.
 */
export const SpellIconFrame: React.FC<SpellIconFrameProps> = ({
  element,
  tier,
  name,
  shape = 'square',
  size = 'md',
  showTierBadge = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const el = ELEMENTS[element];
  const tierMeta = SPELL_TIER_FRAME[tier];
  const imageUrl = SPELL_ELEMENT_ART[element];

  const isCircle = shape === 'circle';
  const sizeClass =
    size === 'fill'
      ? `w-full h-full ${isCircle ? 'rounded-full' : 'rounded-xl'}`
      : isCircle
        ? `${SQUARE_SIZE_CLASS[size].replace(/rounded-\S+/, 'rounded-full')}`
        : SQUARE_SIZE_CLASS[size];

  const borderColor =
    tier === 'supreme' ? tierMeta.borderHex : tier === 'intermediate' ? el.colorHex : `${el.colorHex}b0`;

  const boxShadow =
    tier === 'supreme'
      ? `0 0 14px ${el.colorHex}60, inset 0 0 10px ${tierMeta.borderHex}40`
      : tier === 'intermediate'
        ? `0 0 10px ${el.colorHex}45`
        : `0 0 6px ${el.colorHex}26`;

  return (
    <div
      className={`${
        size === 'fill' ? 'absolute inset-0' : 'relative border-2'
      } shrink-0 overflow-hidden bg-[#0b1020] flex items-center justify-center select-none ${sizeClass} ${className}`}
      style={
        size === 'fill'
          ? undefined
          : {
              borderColor,
              boxShadow,
            }
      }
    >
      {!imgFailed ? (
        <img
          src={imageUrl}
          alt={`Biểu tượng pháp thuật ${name} (${el.name} · ${tierMeta.label})`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[1.12] pointer-events-none"
          style={{ filter: tierMeta.filterCss }}
        />
      ) : (
        <ElementSvgIcon element={element} className="w-[64%] h-[64%]" />
      )}

      {/* Subtle top specular rim + bottom dark readability vignette */}
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(10,15,28,0) 35%, rgba(8,12,24,0.42) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Supreme gold filigree inner ring */}
      {tier === 'supreme' && (
        <span
          className={`pointer-events-none absolute inset-[2px] border border-[#fde047]/65 ${
            isCircle ? 'rounded-full' : 'rounded-[9px]'
          }`}
          aria-hidden="true"
        />
      )}

      {/* Optional compact tier crest for library cards */}
      {showTierBadge && size !== 'xs' && (
        <span
          className="pointer-events-none absolute bottom-0.5 right-0.5 px-1 py-[1px] rounded text-[8.5px] font-black leading-none border border-white/20 shadow"
          style={{
            backgroundColor: tierMeta.badgeBgHex,
            color: tierMeta.badgeTextHex,
          }}
        >
          {tierMeta.shortBadge}
        </span>
      )}
    </div>
  );
};

interface CombatSkillArtProps {
  skillId: CombatSkillId;
  active?: boolean;
  dimmed?: boolean;
  className?: string;
}

const CombatSkillFallbackSvg: React.FC<{ skillId: CombatSkillId }> = ({ skillId }) => {
  if (skillId === 'dodge') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#6ee7b7]" fill="none" stroke="currentColor" strokeWidth="2.1">
        <path d="M4 12h11M11 7l6 5-6 5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4 8h5M4 16h6" strokeLinecap="round" strokeOpacity="0.65" />
      </svg>
    );
  }
  if (skillId === 'channel') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#7dd3fc]" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 3c2.5 4 5.5 7 5.5 11a5.5 5.5 0 1 1-11 0C6.5 10 9.5 7 12 3z" />
        <path d="M12 10v5M9.5 12.5h5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#fde047]" fill="currentColor">
      <path d="M12 2l2.6 6.8L22 10l-5.6 4.4L18 22l-6-4-6 4 1.6-7.6L2 10l7.4-1.2L12 2z" />
    </svg>
  );
};

/**
 * Full-bleed circular combat skill artwork for Tụ Linh, Né, and Tuyệt Kỹ.
 * Uses scale-[1.14] inside rounded-full overflow-hidden so square outer corners clip invisibly.
 */
export const CombatSkillArt: React.FC<CombatSkillArtProps> = ({
  skillId,
  active = false,
  dimmed = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = getCombatSkillAsset(skillId);

  return (
    <div
      className={`pointer-events-none absolute inset-0 rounded-full overflow-hidden bg-[#0a1020] flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      {!imgFailed ? (
        <img
          src={meta.imageUrl}
          alt={meta.alt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover scale-[1.16] transition-all duration-150 ${
            dimmed ? 'brightness-[0.55] saturate-[0.45]' : active ? 'brightness-115 saturate-125' : 'brightness-95'
          }`}
        />
      ) : (
        <CombatSkillFallbackSvg skillId={skillId} />
      )}
      {/* Bottom contrast scrim so HUD action captions stay razor-sharp */}
      <span
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(8,12,24,0.06) 28%, rgba(8,12,24,0.68) 100%)',
        }}
      />
    </div>
  );
};

const CurrencyFallbackSvg: React.FC<{ currency: CurrencyId; className?: string }> = ({
  currency,
  className = 'w-[62%] h-[62%]',
}) => {
  if (currency === 'essence') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none">
        <circle cx="12" cy="12" r="7.5" fill="#f59e0b" fillOpacity="0.3" stroke="#fde047" strokeWidth="1.8" />
        <polygon points="12,5 16.5,12 12,19 7.5,12" fill="#fde047" />
      </svg>
    );
  }
  if (currency === 'holyDust') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none">
        <path d="M9 4h6l1 4 3 6a4 4 0 0 1-3.5 6H8.5A4 4 0 0 1 5 14l3-6 1-4z" fill="#c084fc" fillOpacity="0.35" stroke="#f5d0fe" strokeWidth="1.7" />
        <circle cx="12" cy="13" r="2.2" fill="#f5d0fe" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <polygon points="12,2.5 18.5,10.5 12,21.5 5.5,10.5" fill="#38bdf8" fillOpacity="0.32" stroke="#67e8f9" strokeWidth="1.8" />
      <polygon points="12,6 15,11 12,16.5 9,11" fill="#e0f2fe" />
    </svg>
  );
};

export const CurrencyIcon: React.FC<{
  currency: CurrencyId;
  size?: Exclude<ArtSize, 'fill'>;
  className?: string;
}> = ({ currency, size = 'sm', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = getCurrencyAsset(currency);

  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden bg-[#0c1224] items-center justify-center border select-none ${CURRENCY_SIZE_CLASS[size]} ${className}`}
      style={{
        borderColor: meta.borderHex,
        boxShadow: size === 'xs' ? undefined : `0 0 10px ${meta.colorHex}33`,
      }}
    >
      {!imgFailed ? (
        <img
          src={meta.imageUrl}
          alt={meta.alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[1.12] pointer-events-none"
        />
      ) : (
        <CurrencyFallbackSvg currency={currency} />
      )}
    </span>
  );
};

interface ElementMaterialTileProps {
  element: ElementId;
  size?: Exclude<ArtSize, 'fill'>;
  count?: number;
  className?: string;
}

/**
 * Faceted 3D-shaded crystalline elemental shard tile for the 9 crafting materials
 * (Hỏa Tinh .. Ám Tinh). Crisp SVG facets at every scale with per-element glow.
 */
export const ElementMaterialTile: React.FC<ElementMaterialTileProps> = ({
  element,
  size = 'md',
  count,
  className = '',
}) => {
  const meta = getMaterialAsset(element);
  const gradId = `mat-grad-${element}-${size}`;
  const showCrest = size === 'md' || size === 'lg';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border bg-[#0b1020] select-none ${MATERIAL_SIZE_CLASS[size]} ${className}`}
      style={{
        borderColor: `${meta.colorHex}99`,
        boxShadow:
          size === 'xs'
            ? undefined
            : `0 0 12px ${meta.colorHex}30, inset 0 0 14px ${meta.colorHex}22`,
      }}
      title={`${meta.materialName} (${meta.elementName})`}
    >
      {/* Subtle radial aura behind crystal cluster */}
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${meta.colorHex}38 0%, rgba(11,16,32,0.92) 76%)`,
        }}
        aria-hidden="true"
      />

      {/* Multi-faceted elemental crystal cluster SVG */}
      <svg
        viewBox="0 0 48 48"
        className="relative z-10 w-[82%] h-[82%] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
        role="img"
        aria-label={meta.alt}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="32%" stopColor={meta.colorHex} />
            <stop offset="100%" stopColor={meta.emissiveHex} />
          </linearGradient>
        </defs>

        {/* Left secondary shard */}
        <polygon
          points="15,17 20,25 18,38 10,34 11,24"
          fill={meta.colorHex}
          fillOpacity="0.72"
          stroke="#090e1c"
          strokeWidth="1.4"
        />
        {/* Right secondary shard */}
        <polygon
          points="34,15 39,23 36,36 29,38 30,24"
          fill={meta.emissiveHex}
          fillOpacity="0.78"
          stroke="#090e1c"
          strokeWidth="1.4"
        />
        {/* Central tall primary crystal spire */}
        <polygon
          points="24,5 32,16 29,39 19,39 16,16"
          fill={`url(#${gradId})`}
          stroke="#090e1c"
          strokeWidth="1.5"
        />
        {/* Light-catching inner crystal facets */}
        <polygon points="24,5 24,39 16,16" fill="#ffffff" fillOpacity="0.26" />
        <polygon points="24,5 32,16 24,20" fill="#ffffff" fillOpacity="0.38" />
        <polygon points="24,20 32,16 29,39 24,39" fill="#090e1c" fillOpacity="0.24" />
        {/* Specular glint */}
        <circle cx="22.5" cy="13.5" r="1.7" fill="#ffffff" fillOpacity="0.92" />
      </svg>

      {/* Top-left elemental micro-emblem */}
      {showCrest && (
        <span className="pointer-events-none absolute top-0.5 left-0.5 z-20 w-4 h-4 rounded bg-[#0a0f1d]/90 border border-white/15 flex items-center justify-center">
          <ElementSvgIcon element={element} className="w-3 h-3" />
        </span>
      )}

      {/* Optional live quantity pill in bottom-right */}
      {typeof count === 'number' && (
        <span
          className={`pointer-events-none absolute bottom-0.5 right-0.5 z-20 px-1 py-[1px] rounded text-[9px] font-black tabular-nums leading-none border ${
            count > 0
              ? 'bg-[#0a1020]/95 text-[#f8f2e2] border-[#c8a258]/60'
              : 'bg-[#0a1020]/85 text-[#6f82a3] border-[#263250]'
          }`}
        >
          ×{count}
        </span>
      )}
    </div>
  );
};
