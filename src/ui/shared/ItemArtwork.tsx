import React, { useEffect, useState } from 'react';
import { EQUIPMENT_SETS } from '../../content/equipment';
import {
  ARCANE_CHEST_ASSET,
  getEquipmentAsset,
  getRarityFrameStyle,
  getRelicAsset,
} from '../../content/itemAssets';
import { ElementId, EquipmentSetId, EquipmentSlot, ItemRarity } from '../../core/types';
import { ElementSvgIcon } from './ElementIcons';

type ArtSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<ArtSize, string> = {
  xs: 'w-8 h-8 rounded-md',
  sm: 'w-11 h-11 rounded-lg',
  md: 'w-14 h-14 rounded-lg',
  lg: 'w-18 h-18 rounded-xl',
  xl: 'w-20 h-20 rounded-xl',
};

const EquipmentFallbackSvg: React.FC<{ slot: EquipmentSlot; colorHex: string }> = ({
  slot,
  colorHex,
}) => (
  <svg viewBox="0 0 48 48" className="w-[72%] h-[72%]" fill="none" aria-hidden="true">
    {slot === 'staff' && (
      <>
        <path
          d="M11 38L29 20"
          stroke="#c8a258"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <polygon
          points="33,9 39,15 33,23 26,15"
          fill={colorHex}
          stroke="#fde68a"
          strokeWidth="1.6"
        />
        <circle cx="33" cy="15" r="2.2" fill="#f8fafc" />
      </>
    )}
    {slot === 'robe' && (
      <>
        <path
          d="M18 10L24 14L30 10L38 17L34 25L31 23L33 38H15L17 23L14 25L10 17L18 10Z"
          fill="#1b2747"
          stroke="#e6b85c"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon points="24,16 28,22 24,28 20,22" fill={colorHex} />
      </>
    )}
    {slot === 'ring' && (
      <>
        <circle cx="24" cy="27" r="11" stroke="#e6b85c" strokeWidth="3.6" />
        <polygon
          points="24,9 31,15 24,21 17,15"
          fill={colorHex}
          stroke="#fef08a"
          strokeWidth="1.4"
        />
      </>
    )}
    {slot === 'core' && (
      <>
        <ellipse
          cx="24"
          cy="24"
          rx="15"
          ry="8"
          transform="rotate(-35 24 24)"
          stroke="#e6b85c"
          strokeWidth="2"
        />
        <ellipse
          cx="24"
          cy="24"
          rx="15"
          ry="8"
          transform="rotate(35 24 24)"
          stroke="#e6b85c"
          strokeWidth="2"
        />
        <polygon points="24,12 31,24 24,36 17,24" fill={colorHex} stroke="#f8fafc" strokeWidth="1.2" />
      </>
    )}
  </svg>
);

const RelicFallbackSvg: React.FC<{ relicId: string; colorHex: string }> = ({
  relicId,
  colorHex,
}) => (
  <svg viewBox="0 0 48 48" className="w-[72%] h-[72%]" fill="none" aria-hidden="true">
    {relicId === 'relic_prism_heart' && (
      <path
        d="M24 38L12 26C8.5 22.5 8.5 16.5 12.5 13C16 10 21 11 24 15C27 11 32 10 35.5 13C39.5 16.5 39.5 22.5 36 26L24 38Z"
        fill={colorHex}
        stroke="#fde68a"
        strokeWidth="2"
      />
    )}
    {relicId === 'relic_aether_chalice' && (
      <>
        <path
          d="M14 13H34L31 25C30 28.5 27.5 30 24 30C20.5 30 18 28.5 17 25L14 13Z"
          fill="#c8a258"
          stroke="#fef08a"
          strokeWidth="1.8"
        />
        <ellipse cx="24" cy="14" rx="9" ry="3" fill={colorHex} />
        <path d="M24 30V37M18 37H30" stroke="#e6b85c" strokeWidth="2.8" strokeLinecap="round" />
      </>
    )}
    {relicId === 'relic_ember_crown' && (
      <path
        d="M10 34L12 16L19 23L24 12L29 23L36 16L38 34H10Z"
        fill={colorHex}
        stroke="#fde047"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    )}
    {relicId === 'relic_bastion_seal' && (
      <>
        <polygon
          points="17,10 31,10 38,17 38,31 31,38 17,38 10,31 10,17"
          fill="#2d2416"
          stroke="#e6b85c"
          strokeWidth="2.4"
        />
        <polygon points="24,16 30,24 24,32 18,24" fill={colorHex} />
      </>
    )}
    {relicId === 'relic_trinity_orb' && (
      <>
        <circle cx="24" cy="24" r="9" fill={colorHex} stroke="#fffbeb" strokeWidth="1.5" />
        <ellipse cx="24" cy="24" rx="17" ry="6" transform="rotate(-30 24 24)" stroke="#ff8a3d" strokeWidth="2" />
        <ellipse cx="24" cy="24" rx="17" ry="6" transform="rotate(30 24 24)" stroke="#67e8f9" strokeWidth="2" />
      </>
    )}
    {relicId === 'relic_chrono_hourglass' && (
      <>
        <path d="M15 11H33M15 37H33" stroke="#e6b85c" strokeWidth="2.6" strokeLinecap="round" />
        <path
          d="M17 12L24 23L31 12M17 36L24 25L31 36"
          fill={colorHex}
          fillOpacity="0.45"
          stroke="#e6b85c"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </>
    )}
    {![
      'relic_prism_heart',
      'relic_aether_chalice',
      'relic_ember_crown',
      'relic_bastion_seal',
      'relic_trinity_orb',
      'relic_chrono_hourglass',
    ].includes(relicId) && (
      <polygon points="24,10 36,24 24,38 12,24" fill={colorHex} stroke="#fde68a" strokeWidth="2" />
    )}
  </svg>
);

export interface EquipmentIconFrameProps {
  slot: EquipmentSlot;
  rarity?: ItemRarity;
  enhanceLevel?: number;
  elementAccent?: ElementId;
  setId?: EquipmentSetId;
  size?: ArtSize;
  name?: string;
  empty?: boolean;
  className?: string;
}

/**
 * Ornate rarity-framed equipment artwork tile with optional +N enhance badge,
 * elemental bias/engraving crest, gear-set accent rim, and SVG fallback.
 */
export const EquipmentIconFrame: React.FC<EquipmentIconFrameProps> = ({
  slot,
  rarity = 'common',
  enhanceLevel = 0,
  elementAccent,
  setId,
  size = 'md',
  name,
  empty = false,
  className = '',
}) => {
  const asset = getEquipmentAsset(slot);
  const frame = getRarityFrameStyle(rarity);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [asset.imageUrl]);

  const setColor = setId ? EQUIPMENT_SETS[setId]?.colorHex : undefined;
  const isCompact = size === 'xs' || size === 'sm';

  if (empty) {
    return (
      <div
        data-equipment-art={slot}
        data-empty-slot="true"
        className={`relative shrink-0 overflow-hidden flex items-center justify-center border border-dashed border-[#34466c] bg-[#0b1120] ${SIZE_CLASSES[size]} ${className}`}
      >
        <div className="opacity-35">
          <EquipmentFallbackSvg slot={slot} colorHex="#64748b" />
        </div>
      </div>
    );
  }

  return (
    <div
      data-equipment-art={slot}
      data-rarity={rarity}
      className={`relative shrink-0 overflow-hidden select-none flex items-center justify-center ${
        isCompact ? 'border' : 'border-2'
      } ${SIZE_CLASSES[size]} ${className}`}
      style={{
        borderColor: frame.borderHex,
        background: frame.bgGradient,
        boxShadow: frame.isHighTier
          ? `0 0 12px ${frame.glowRgba}, inset 0 0 8px ${frame.glowRgba}`
          : `inset 0 0 6px ${frame.glowRgba}`,
      }}
    >
      {!imgFailed ? (
        <img
          src={asset.imageUrl}
          alt={name ? `${name} (${asset.shortLabel})` : asset.alt}
          referrerPolicy="no-referrer"
          draggable={false}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <EquipmentFallbackSvg slot={slot} colorHex={frame.borderHex} />
      )}

      {/* Subtle top-edge inner highlight for jewel-frame feel */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-white/25"
      />

      {/* High-tier corner filigree studs */}
      {frame.isHighTier && !isCompact && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 left-0.5 w-1.5 h-1.5 rotate-45"
            style={{ backgroundColor: frame.cornerGemHex }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 right-0.5 w-1.5 h-1.5 rotate-45"
            style={{ backgroundColor: frame.cornerGemHex }}
          />
        </>
      )}

      {/* Elemental engraving / bias mini emblem */}
      {elementAccent && (
        <span
          className={`pointer-events-none absolute top-0.5 left-0.5 rounded-full bg-[#090e1c]/90 p-[1px] ${
            isCompact ? 'w-4 h-4' : 'w-5 h-5'
          }`}
        >
          <ElementSvgIcon element={elementAccent} className="w-full h-full" />
        </span>
      )}

      {/* Enhancement level badge (+N) */}
      {enhanceLevel > 0 && (
        <span
          className={`pointer-events-none absolute bottom-0.5 right-0.5 rounded px-1 leading-tight font-extrabold tabular-nums bg-[#090e1c]/92 border border-[#e6b85c]/70 text-[#fde047] ${
            isCompact ? 'text-[9px]' : 'text-[10px]'
          }`}
        >
          +{enhanceLevel}
        </span>
      )}

      {/* Subtle gear-set color signature stripe at bottom edge */}
      {setColor && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px]"
          style={{ backgroundColor: setColor }}
        />
      )}
    </div>
  );
};

export interface RelicIconFrameProps {
  relicId: string;
  rarity: ItemRarity;
  level?: number;
  size?: 'sm' | 'md' | 'lg';
  name?: string;
  className?: string;
}

/**
 * Ornate relic shrine artwork medallion with locked/unlocked visual contrast,
 * level crest, rarity glow, and bespoke SVG fallback.
 */
export const RelicIconFrame: React.FC<RelicIconFrameProps> = ({
  relicId,
  rarity,
  level = 0,
  size = 'lg',
  name,
  className = '',
}) => {
  const asset = getRelicAsset(relicId);
  const frame = getRarityFrameStyle(rarity);
  const unlocked = level > 0;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [asset.imageUrl]);

  return (
    <div
      data-relic-art={relicId}
      data-unlocked={unlocked ? 'true' : 'false'}
      className={`relative shrink-0 overflow-hidden select-none flex items-center justify-center border-2 ${SIZE_CLASSES[size]} ${className}`}
      style={{
        borderColor: unlocked ? frame.borderHex : '#324163',
        background: frame.bgGradient,
        boxShadow: unlocked
          ? `0 0 14px ${frame.glowRgba}, inset 0 0 8px ${frame.glowRgba}`
          : 'inset 0 0 10px rgba(4, 7, 15, 0.85)',
      }}
    >
      {!imgFailed ? (
        <img
          src={asset.imageUrl}
          alt={name ? `Cổ vật ${name}` : asset.alt}
          referrerPolicy="no-referrer"
          draggable={false}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover transition-all duration-200 ${
            unlocked ? '' : 'grayscale-[60%] brightness-[0.68] contrast-[0.95]'
          }`}
        />
      ) : (
        <div className={unlocked ? '' : 'opacity-55'}>
          <RelicFallbackSvg relicId={relicId} colorHex={asset.accentHex} />
        </div>
      )}

      {/* Subtle shrine rim sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-white/30"
      />

      {unlocked ? (
        <span className="pointer-events-none absolute bottom-0.5 right-0.5 rounded px-1.5 py-[1px] text-[10px] font-extrabold tabular-nums bg-[#090e1c]/92 border border-[#e6b85c]/75 text-[#fde047] leading-tight">
          Lv.{level}
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 right-1 w-5 h-5 rounded-full bg-[#090e1c]/90 border border-[#475b85] text-[#9cb0cf] flex items-center justify-center"
        >
          <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
        </span>
      )}
    </div>
  );
};

export const ArcaneChestArt: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'sm', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <div
      data-arcane-chest-art="true"
      className={`relative shrink-0 overflow-hidden select-none flex items-center justify-center border border-[#c084fc]/75 bg-[#19102e] ${SIZE_CLASSES[size]} ${className}`}
      style={{ boxShadow: '0 0 12px rgba(168, 85, 247, 0.35)' }}
    >
      {!imgFailed ? (
        <img
          src={ARCANE_CHEST_ASSET.imageUrl}
          alt={ARCANE_CHEST_ASSET.alt}
          referrerPolicy="no-referrer"
          draggable={false}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <svg viewBox="0 0 48 48" className="w-[74%] h-[74%]" fill="none" aria-hidden="true">
          <rect x="8" y="16" width="32" height="22" rx="4" fill="#3b1d66" stroke="#e6b85c" strokeWidth="2.4" />
          <path d="M8 24H40" stroke="#e6b85c" strokeWidth="2.2" />
          <rect x="20" y="21" width="8" height="7" rx="1.5" fill="#fde047" />
        </svg>
      )}
    </div>
  );
};
