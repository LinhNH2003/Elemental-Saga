import React from 'react';
import { ELEMENTS } from '../../content/elements';
import { ElementId, SpellTier, TargetingType } from '../../core/types';

export const ElementSvgIcon: React.FC<{
  element: ElementId;
  className?: string;
}> = ({ element, className = 'w-5 h-5' }) => {
  const color = ELEMENTS[element].colorHex;
  const gradId = `es-el-grad-${element}`;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor="#080c17" stopOpacity="0.94" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="10.6" fill={`url(#${gradId})`} stroke={color} strokeWidth="1.5" />
      <circle
        cx="12"
        cy="12"
        r="8.7"
        fill="none"
        stroke={color}
        strokeOpacity="0.42"
        strokeWidth="0.7"
        strokeDasharray="2.2 1.8"
      />
      {element === 'fire' && (
        <path
          d="M12.3 5.2c1.2 2.4 3.4 3.5 3.4 6.6a3.9 3.9 0 0 1-7.8 0c0-1.9 1.1-3.3 2.1-4.3.2 1.2.9 1.7 1.5 1.7-.4-1.5.1-2.8.8-4z"
          fill={color}
        />
      )}
      {element === 'water' && (
        <path
          d="M12 5.2C10.2 8 7.8 10.6 7.8 13.5a4.2 4.2 0 1 0 8.4 0C16.2 10.6 13.8 8 12 5.2z"
          fill={color}
        />
      )}
      {element === 'ice' && (
        <path
          d="M12 4.8v14.4M5.8 8.4l12.4 7.2M18.2 8.4L5.8 15.6"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      {element === 'lightning' && (
        <path d="M13.5 4.8L7.8 12.8h4.2l-1.5 6.4 5.7-8h-4.2l1.5-6.4z" fill={color} />
      )}
      {element === 'wind' && (
        <path
          d="M6.5 9.5h8.2a2 2 0 1 0-1.7-3M6 13h10.5a2 2 0 1 1-1.7 3M7.5 16.2h5.2"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {element === 'earth' && (
        <path d="M12 5.5l6 4.2-2.2 7.3H8.2L6 9.7l6-4.2z" fill={color} />
      )}
      {element === 'nature' && (
        <path
          d="M17.2 6.8c-5.4.4-8.8 3.2-9.4 9.4 6.2-.6 9-4 9.4-9.4zM8.5 15.5l4.5-4.5"
          fill={color}
          stroke="#0a0e18"
          strokeWidth="1.1"
        />
      )}
      {element === 'light' && (
        <path
          d="M12 4.8l1.7 5.5 5.5 1.7-5.5 1.7-1.7 5.5-1.7-5.5-5.5-1.7 5.5-1.7L12 4.8z"
          fill={color}
        />
      )}
      {element === 'dark' && (
        <path
          d="M15.4 15.6a5.4 5.4 0 0 1-6.9-7.9 5.8 5.8 0 1 0 8.2 7.5 5.5 5.5 0 0 1-1.3.4z"
          fill={color}
        />
      )}
    </svg>
  );
};

const TARGETING_SHORT: Record<TargetingType, string> = {
  projectile: '➜',
  aoe: '◎',
  beam: '═',
  nova: '✸',
  shield: '◈',
  homing: '✦',
  field: '❖',
  self: '✧',
};

/**
 * Tiered Spell Crest combining Element emblem + Tier arcane frame (Sơ / Trung / Thượng Cấp) + Targeting glyph.
 */
export const SpellBadgeIcon: React.FC<{
  element: ElementId;
  tier: SpellTier;
  targeting?: TargetingType;
  className?: string;
}> = ({ element, tier, targeting, className = 'w-6 h-6' }) => {
  const color = ELEMENTS[element].colorHex;
  const ringBorder =
    tier === 'supreme'
      ? 'border-[#fde047] shadow-[0_0_8px_rgba(253,224,71,0.45)]'
      : tier === 'intermediate'
        ? 'border-[#67e8f9]/70'
        : 'border-[#334366]';

  return (
    <span className={`relative inline-flex items-center justify-center rounded-full border ${ringBorder} bg-[#0b101e] p-0.5 shrink-0 ${className}`}>
      <ElementSvgIcon element={element} className="w-full h-full" />
      {targeting && (
        <span
          className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#0a0f1c] border text-[8px] leading-none flex items-center justify-center font-bold"
          style={{ borderColor: color, color }}
        >
          {TARGETING_SHORT[targeting]}
        </span>
      )}
    </span>
  );
};

/**
 * Colliding Element Reaction Emblem for Dual & Tri-Elemental reactions.
 */
export const ReactionEmblem: React.FC<{
  elements: ElementId[];
  isTri?: boolean;
  colorHex?: string;
}> = ({ elements, isTri, colorHex = '#fde047' }) => (
  <span
    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#0b101e]/90 border shrink-0"
    style={{ borderColor: isTri ? '#fde047' : `${colorHex}88` }}
  >
    {elements.map((el, idx) => (
      <React.Fragment key={`${el}-${idx}`}>
        {idx > 0 && <span className="text-[9px] font-black text-[#e6b85c] mx-0.5">+</span>}
        <ElementSvgIcon element={el} className="w-4 h-4" />
      </React.Fragment>
    ))}
  </span>
);

/**
 * Bespoke inline <svg> Title Crest & Lockup for ELEMENTAL SAGA
 */
export const ElementalSagaTitleSvg: React.FC = () => (
  <svg
    viewBox="0 0 540 164"
    className="w-full max-w-[500px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
    role="img"
    aria-label="ELEMENTAL SAGA"
  >
    <defs>
      <filter id="es-shadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#070a14" floodOpacity="0.92" />
      </filter>
    </defs>

    {/* Arcane crest emblem on left */}
    <g transform="translate(56, 78)">
      <polygon
        points="0,-46 38,-14 24,38 -24,38 -38,-14"
        fill="#11192e"
        stroke="#e6b85c"
        strokeWidth="2.4"
      />
      <circle cx="0" cy="0" r="30" fill="none" stroke="#67e8f9" strokeWidth="1.4" strokeDasharray="6 4" />
      <polygon points="0,-24 18,12 -18,12" fill="none" stroke="#ff7a3d" strokeWidth="1.8" />
      <polygon points="0,24 18,-12 -18,-12" fill="none" stroke="#a855f7" strokeWidth="1.8" />
      <polygon points="0,-10 8,0 0,10 -8,0" fill="#fde047" />
    </g>

    {/* Ornamental horizontal rule */}
    <line x1="112" y1="108" x2="520" y2="108" stroke="#c8a258" strokeWidth="1.5" strokeOpacity="0.85" />
    <polygon points="112,108 118,104 124,108 118,112" fill="#fde047" />
    <polygon points="508,108 514,104 520,108 514,112" fill="#fde047" />

    {/* Primary Display Lockup */}
    <text
      x="114"
      y="70"
      fill="#f8f2e2"
      stroke="#090d18"
      strokeWidth="6"
      paintOrder="stroke fill"
      fontFamily="Cinzel, Georgia, serif"
      fontWeight="800"
      fontSize="44"
      letterSpacing="4"
      filter="url(#es-shadow)"
    >
      ELEMENTAL
    </text>
    <text
      x="116"
      y="101"
      fill="#e6b85c"
      stroke="#090d18"
      strokeWidth="5"
      paintOrder="stroke fill"
      fontFamily="Cinzel, Georgia, serif"
      fontWeight="700"
      fontSize="26"
      letterSpacing="12"
    >
      SAGA
    </text>

    {/* Subtitle motto */}
    <text
      x="116"
      y="130"
      fill="#bcd4f5"
      fontFamily="Be Vietnam Pro, sans-serif"
      fontWeight="600"
      fontSize="13"
      letterSpacing="3.4"
    >
      EXPLORE · EXPERIMENT · EVOLVE
    </text>
  </svg>
);
