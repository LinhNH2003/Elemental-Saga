import React, { useEffect, useState } from 'react';
import { ELEMENTS } from '../../content/elements';
import { SPELL_MAP } from '../../content/spells';
import {
  AnimationQuality,
  AutoBattleStrategy,
  CombatSnapshot,
} from '../../core/types';
import { FloatingCallout } from '../../scene/GameViewport';
import { ElementSvgIcon, SpellBadgeIcon } from '../shared/ElementIcons';
import { VirtualJoystick } from './VirtualJoystick';

interface CombatHudProps {
  snapshot: CombatSnapshot;
  equippedSpells: string[];
  floatingCallouts: FloatingCallout[];
  animationQuality: AnimationQuality;
  muted: boolean;
  onMoveVector: (x: number, z: number) => void;
  onCastSlot: (slotIndex: number) => void;
  onDodge: () => void;
  onChannelChange: (held: boolean) => void;
  onUltimate: () => void;
  onToggleAuto: () => void;
  onChangeStrategy: (strategy: AutoBattleStrategy) => void;
  onCycleQuality: () => void;
  onSelectSurvivalUpgrade: (upgradeId: string) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRetreatToHub: () => void;
}

const STRATEGIES: { id: AutoBattleStrategy; label: string }[] = [
  { id: 'max_dps', label: 'Tối Đa DPS' },
  { id: 'reaction_first', label: 'Ưu Tiên Phản Ứng' },
  { id: 'mana_efficient', label: 'Tiết Kiệm Mana' },
  { id: 'survival', label: 'Sinh Tồn' },
  { id: 'boss_break', label: 'Phá Giáp Boss' },
];

const QUALITY_LABELS: Record<AnimationQuality, string> = {
  cinematic: 'Điện Ảnh',
  balanced: 'Cân Bằng',
  performance: 'Hiệu Năng',
};

export const CombatHud: React.FC<CombatHudProps> = ({
  snapshot,
  equippedSpells,
  floatingCallouts,
  animationQuality,
  muted,
  onMoveVector,
  onCastSlot,
  onDodge,
  onChannelChange,
  onUltimate,
  onToggleAuto,
  onChangeStrategy,
  onCycleQuality,
  onSelectSurvivalUpgrade,
  onToggleMute,
  onPause,
  onRetreatToHub,
}) => {
  const [showLog, setShowLog] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 1024 || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 1024) setShowTouchPad(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const bossHpPct = Math.max(0, Math.min(100, (snapshot.bossHp / Math.max(1, snapshot.bossMaxHp)) * 100));
  const playerHpPct = Math.max(0, Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100));
  const playerMpPct = Math.max(0, Math.min(100, (snapshot.playerMana / Math.max(1, snapshot.playerMaxMana)) * 100));
  const playerRagePct = Math.max(0, Math.min(100, snapshot.playerUltimate));

  const renderBossCard = (compact: boolean) => (
    <div
      className={`pointer-events-auto bg-[#0d1220]/94 border border-[#c8a258]/60 rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.7)] ${
        compact ? 'px-3 py-1.5 w-full' : 'flex-1 max-w-[540px] px-4 py-2'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <ElementSvgIcon element={snapshot.bossElement} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <span className="font-display font-bold text-[#f8f2e2] truncate text-xs sm:text-sm">
            {snapshot.bossName}
            {snapshot.mode === 'survival' ? ` · Đợt ${snapshot.wave}` : ''}
          </span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#271b38] text-[#e6b85c] shrink-0 whitespace-nowrap">
            P{snapshot.bossPhaseIndex + 1}
          </span>
        </div>
        <span className="tabular-nums font-bold text-[#fda4af] shrink-0 text-[11px] sm:text-xs">
          {Math.ceil(snapshot.bossHp).toLocaleString()} / {snapshot.bossMaxHp.toLocaleString()}
        </span>
      </div>

      {/* Boss HP Bar */}
      <div className="mt-1 h-2.5 sm:h-3 w-full bg-[#1a2235] rounded overflow-hidden border border-[#2c3857]">
        <div
          className="h-full transition-all duration-100"
          style={{
            width: `${bossHpPct}%`,
            background: snapshot.bossPhaseIndex >= 2 ? '#e11d48' : '#ef4444',
          }}
        />
      </div>

      {/* Elemental Aura Badges + Boss Status */}
      <div className="mt-1 flex items-center justify-between gap-2 min-h-[18px] text-[10px] sm:text-[11px]">
        <div className="flex items-center gap-1 flex-wrap">
          {snapshot.bossArmorShred > 0.01 && (
            <span className="px-1.5 py-0.5 rounded bg-[#3b2e13] text-[#fde047] font-bold tabular-nums">
              Phá Giáp -{Math.round(snapshot.bossArmorShred * 100)}%
            </span>
          )}
          {snapshot.bossStunned > 0.05 && (
            <span className="px-1.5 py-0.5 rounded bg-[#3b1d54] text-[#e9d5ff] font-bold tabular-nums">
              Choáng {snapshot.bossStunned.toFixed(1)}s
            </span>
          )}
          {snapshot.thermalCores.length > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-[#421c14] text-[#fb923c] font-bold">
              Lõi Nhiệt: {snapshot.thermalCores.length}
            </span>
          )}
          {snapshot.bossAuras.length === 0 ? (
            <span className="text-[#8a9cb8]">Chưa gắn nguyên tố</span>
          ) : (
            snapshot.bossAuras.map((g) => (
              <span
                key={g.element}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold text-[#0b0e17]"
                style={{ backgroundColor: ELEMENTS[g.element].colorHex }}
              >
                <ElementSvgIcon element={g.element} className="w-3 h-3" />
                {ELEMENTS[g.element].name}
              </span>
            ))
          )}
        </div>
        <div className="text-[#9cb0cf] tabular-nums shrink-0 hidden sm:block">
          {snapshot.elapsedTime.toFixed(1)}s · {snapshot.reactionsTriggered} PỨ
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Projected 3D Floating Damage & Reaction Callouts */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {floatingCallouts.map((c) => (
          <div
            key={c.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-display font-extrabold text-stroke-dark whitespace-nowrap ${
              c.isBig ? 'text-base sm:text-xl' : 'text-xs sm:text-sm'
            }`}
            style={{
              left: `${c.x}px`,
              top: `${c.y}px`,
              color: c.color,
            }}
          >
            {c.text}
          </div>
        ))}
      </div>

      {/* TOP BAR: Responsive Mobile Stacked vs Desktop 3-Column */}
      <div className="absolute top-2 sm:top-3 left-2 sm:left-3 right-2 sm:right-3 pt-safe">
        {/* Mobile Layout (< sm): Utility Strip above Full-Width Boss Bar */}
        <div className="flex flex-col gap-1.5 sm:hidden">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRetreatToHub();
              }}
              className="pointer-events-auto min-h-[38px] px-2.5 rounded-lg bg-[#0d1220]/92 border border-[#c8a258]/50 text-[11px] font-bold text-[#e6b85c] cursor-pointer whitespace-nowrap"
            >
              ← Thánh Điện
            </button>

            <div className="pointer-events-auto flex items-center gap-1">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleAuto();
                }}
                className={`min-h-[38px] px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer whitespace-nowrap ${
                  snapshot.autoEnabled
                    ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
                    : 'bg-[#0d1220]/92 text-[#cbd8ed] border-[#3a4a6e]'
                }`}
              >
                {snapshot.autoEnabled ? 'AUTO' : 'TAY'}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Bật tắt cần điều khiển"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowTouchPad((v) => !v);
                }}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center text-[11px] font-bold cursor-pointer ${
                  showTouchPad
                    ? 'bg-[#1c2d4d] text-[#67e8f9] border-[#38bdf8]/60'
                    : 'bg-[#0d1220]/92 text-[#9cb0cf] border-[#3a4a6e]'
                }`}
                title="Cần điều khiển chạm"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="3" fill="currentColor" />
                </svg>
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-9 h-9 rounded-lg bg-[#0d1220]/92 border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  {muted ? (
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
                className="w-9 h-9 rounded-lg bg-[#0d1220]/92 border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              </button>
            </div>
          </div>

          {renderBossCard(true)}
        </div>

        {/* Desktop / Tablet Layout (>= sm) */}
        <div className="hidden sm:flex items-start justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRetreatToHub();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0d1220]/90 hover:bg-[#1a243e] border border-[#c8a258]/50 text-xs font-bold text-[#e6b85c] cursor-pointer whitespace-nowrap"
            >
              ← Thánh Điện
            </button>
          </div>

          {renderBossCard(false)}

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Bật tắt cần điều khiển chạm"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowTouchPad((v) => !v);
              }}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                showTouchPad
                  ? 'bg-[#1c2d4d] text-[#67e8f9] border-[#38bdf8]/70'
                  : 'bg-[#0d1220]/90 hover:bg-[#1a243e] text-[#cbd8ed] border-[#c8a258]/45'
              }`}
              title="Cần điều khiển chạm"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="3" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 rounded-lg bg-[#0d1220]/90 hover:bg-[#1a243e] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              title="Âm thanh [M]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                {muted ? (
                  <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" />
                ) : (
                  <path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
                )}
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Nhật ký chiến đấu"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowLog((v) => !v);
              }}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center text-xs font-bold cursor-pointer ${
                showLog
                  ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
                  : 'bg-[#0d1220]/90 hover:bg-[#1a243e] text-[#f4efe4] border-[#c8a258]/45'
              }`}
              title="Nhật ký chiến đấu"
            >
              Log
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Tạm dừng"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 rounded-lg bg-[#0d1220]/90 hover:bg-[#1a243e] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              title="Tạm dừng [Esc]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Boss Telegraph Warning Pill */}
      {snapshot.bossTelegraph && (
        <div className="absolute top-[118px] sm:top-[104px] left-1/2 -translate-x-1/2 bg-[#36121b]/95 border border-[#fb7185] px-3.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold text-[#ffe4e6] shadow-lg whitespace-nowrap">
          ⚠ {snapshot.bossTelegraph.label}
          {snapshot.bossTelegraph.interruptible ? ' — Ngắt bằng Phản Ứng!' : ' — Né ngay!'}
        </div>
      )}

      {/* Optional Combat Log Drawer */}
      {showLog && (
        <div className="hidden sm:block absolute top-24 right-3 w-72 max-h-56 overflow-y-auto pointer-events-auto bg-[#0c1120]/94 border border-[#3a4a6e] rounded-xl p-2.5 text-[11px] space-y-1">
          <div className="font-bold text-[#e6b85c] uppercase tracking-wider text-[10px]">
            Nhật Ký Chiến Đấu
          </div>
          {snapshot.combatLog.length === 0 ? (
            <div className="text-[#8a9cb8]">Bắt đầu giao chiến...</div>
          ) : (
            snapshot.combatLog.map((entry) => (
              <div key={entry.id} className="text-[#cbd8ed] leading-snug">
                • {entry.text}
              </div>
            ))
          )}
        </div>
      )}

      {/* Survival Mode Roguelike Upgrade Picker Modal */}
      {snapshot.pendingSurvivalUpgrades && (
        <div className="fixed inset-0 z-40 pointer-events-auto bg-[#060912]/78 flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-2xl bg-[#101628] border-2 border-[#e6b85c] rounded-xl p-4 sm:p-5 shadow-2xl max-h-[85dvh] overflow-y-auto">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#e6b85c] font-bold">
              Đấu Trường Sinh Tồn · Vượt Đợt {snapshot.wave}
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#f8f2e2] mt-0.5">
              Chọn 1 Cường Hóa Cho Đợt Tiếp Theo
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mt-3 sm:mt-4">
              {snapshot.pendingSurvivalUpgrades.map((up) => (
                <button
                  key={up.id}
                  type="button"
                  onClick={() => onSelectSurvivalUpgrade(up.id)}
                  className="text-left p-3.5 sm:p-4 rounded-xl bg-[#17213a] hover:bg-[#223055] border border-[#c8a258]/50 hover:border-[#fde047] transition-colors cursor-pointer min-h-[76px]"
                >
                  <div className="font-bold text-sm text-[#fde047]">{up.name}</div>
                  <p className="text-xs text-[#cbd8ed] mt-1 leading-relaxed">{up.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE / TOUCH VIRTUAL JOYSTICK (Bottom-Left Thumb Zone) */}
      {showTouchPad && (
        <div className="fixed left-3 bottom-[222px] sm:bottom-6 z-30 pointer-events-auto pb-safe">
          <VirtualJoystick onMove={onMoveVector} />
        </div>
      )}

      {/* BOTTOM ACTION DECK (HP / Mana / Rage + 5 Spells + Dodge / Channel / Ultimate + Auto AI) */}
      <div
        className={`fixed bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 pb-safe flex flex-col gap-1.5 ${
          showTouchPad ? 'w-[min(860px,96vw)]' : 'w-[min(860px,96vw)]'
        }`}
      >
        {/* Auto-Battle & Quality Strip (Desktop full; Mobile compact strategy selector) */}
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAuto();
              }}
              className={`hidden sm:inline-flex items-center px-3 py-1 rounded-lg text-xs font-extrabold border cursor-pointer ${
                snapshot.autoEnabled
                  ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
                  : 'bg-[#0d1220]/90 text-[#cbd8ed] border-[#3a4a6e]'
              }`}
            >
              {snapshot.autoEnabled ? 'AUTO: BẬT' : 'AUTO: TẮT'}
            </button>

            <select
              aria-label="Chiến thuật Auto-AI"
              value={snapshot.strategy}
              onChange={(e) => {
                e.currentTarget.blur();
                onChangeStrategy(e.target.value as AutoBattleStrategy);
              }}
              className="bg-[#0d1220]/92 border border-[#3a4a6e] rounded-lg px-2 py-1 text-[11px] font-semibold text-[#f4efe4] cursor-pointer max-w-[145px] sm:max-w-none"
            >
              {STRATEGIES.map((st) => (
                <option key={st.id} value={st.id}>
                  AI: {st.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleQuality();
            }}
            className="pointer-events-auto px-2.5 py-1 rounded-lg bg-[#0d1220]/92 hover:bg-[#1a243e] border border-[#3a4a6e] text-[10px] sm:text-[11px] font-semibold text-[#a9bbd6] cursor-pointer whitespace-nowrap"
          >
            VFX: {QUALITY_LABELS[animationQuality]}
          </button>
        </div>

        {/* Main Combat Control Card */}
        <div className="pointer-events-auto bg-[#0d1220]/94 border border-[#c8a258]/55 rounded-xl p-2 sm:p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.78)]">
          {/* Player HP / Mana / Rage Bars */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 mb-1.5 sm:mb-2 text-[10px] sm:text-[11px] tabular-nums">
            <div>
              <div className="flex justify-between text-[#fda4af] font-bold">
                <span>HP{snapshot.playerShield > 0 ? ` (+${Math.round(snapshot.playerShield)})` : ''}</span>
                <span>
                  {Math.ceil(snapshot.playerHp)}/{snapshot.playerMaxHp}
                </span>
              </div>
              <div className="h-2 bg-[#1a2235] rounded overflow-hidden mt-0.5">
                <div className="h-full bg-[#e11d48]" style={{ width: `${playerHpPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[#7dd3fc] font-bold">
                <span>MP{snapshot.playerChanneling ? ' ⚡' : ''}</span>
                <span>
                  {Math.floor(snapshot.playerMana)}/{snapshot.playerMaxMana}
                </span>
              </div>
              <div className="h-2 bg-[#1a2235] rounded overflow-hidden mt-0.5">
                <div className="h-full bg-[#2ca8ff]" style={{ width: `${playerMpPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[#fde047] font-bold">
                <span>Nộ</span>
                <span>{Math.floor(snapshot.playerUltimate)}%</span>
              </div>
              <div className="h-2 bg-[#1a2235] rounded overflow-hidden mt-0.5">
                <div className="h-full bg-[#f59e0b]" style={{ width: `${playerRagePct}%` }} />
              </div>
            </div>
          </div>

          {/* 5 Spell Slots + Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch gap-1.5">
            {/* 5 Equipped Spells */}
            <div className="flex-1 grid grid-cols-5 gap-1 sm:gap-1.5">
              {equippedSpells.slice(0, 5).map((spellId, idx) => {
                const spell = SPELL_MAP[spellId];
                if (!spell) return null;
                const el = ELEMENTS[spell.element];
                const cd = snapshot.spellCooldowns[spellId] ?? 0;
                const onCd = cd > 0.05;
                const noMana = snapshot.playerMana < spell.manaCost;
                return (
                  <button
                    key={`${spellId}-${idx}`}
                    type="button"
                    tabIndex={-1}
                    aria-label={`${spell.name} (Phím ${idx + 1})`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCastSlot(idx);
                    }}
                    className={`relative rounded-lg px-1 sm:px-2 py-1.5 min-h-[48px] sm:min-h-[54px] text-left border transition-colors cursor-pointer overflow-hidden touch-manipulation ${
                      onCd || noMana
                        ? 'bg-[#131929] border-[#293450] opacity-75'
                        : 'bg-[#17213a] hover:bg-[#223154] active:scale-[0.97] border-[#445680]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-0.5">
                      <span className="hidden sm:inline text-[10px] font-bold text-[#e6b85c]">{idx + 1}</span>
                      <SpellBadgeIcon
                        element={spell.element}
                        tier={spell.tier}
                        targeting={spell.targeting}
                        className="w-5 h-5 mx-auto sm:mx-0"
                      />
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-bold text-[#f4efe4] truncate mt-0.5 text-center sm:text-left">
                      {spell.name}
                    </div>
                    <div className="text-[9px] sm:text-[10px] tabular-nums flex justify-center sm:justify-between text-[#8fa4c4]">
                      <span>{spell.manaCost} MP</span>
                      <span className="hidden sm:inline" style={{ color: el.colorHex }}>
                        {el.name}
                      </span>
                    </div>
                    {onCd && (
                      <div className="absolute inset-0 bg-[#080c17]/78 flex items-center justify-center font-bold text-xs sm:text-sm text-[#fde047] tabular-nums">
                        {cd.toFixed(1)}s
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Utility Action Cluster: Dodge + Touch-Safe Channel + Ultimate */}
            <div className="grid grid-cols-3 sm:flex items-stretch gap-1.5 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDodge();
                }}
                className={`px-2.5 sm:px-3 min-h-[44px] rounded-lg border text-xs font-bold cursor-pointer touch-manipulation active:scale-[0.97] ${
                  snapshot.playerDodgeCooldown > 0.05
                    ? 'bg-[#141a2b] border-[#2c3754] text-[#7c8da8]'
                    : 'bg-[#17362b] hover:bg-[#1f4a3b] border-[#34d399]/60 text-[#6ee7b7]'
                }`}
                title="Né Tránh [Space]"
              >
                <div className="leading-tight">
                  Né <span className="hidden sm:inline text-[10px] opacity-80">[Space]</span>
                </div>
                <div className="text-[10px] tabular-nums">
                  {snapshot.playerDodgeCooldown > 0.05 ? `${snapshot.playerDodgeCooldown.toFixed(1)}s` : 'Sẵn sàng'}
                </div>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onChannelChange(true);
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  onChannelChange(false);
                }}
                onPointerCancel={() => onChannelChange(false)}
                onPointerLeave={() => onChannelChange(false)}
                className={`px-2.5 sm:px-3 min-h-[44px] rounded-lg border text-xs font-bold cursor-pointer touch-none select-none ${
                  snapshot.playerChanneling
                    ? 'bg-[#1d4ed8] border-[#93c5fd] text-white'
                    : 'bg-[#142542] hover:bg-[#1c345e] border-[#38bdf8]/55 text-[#7dd3fc]'
                }`}
                title="Giữ để hồi Mana [Q]"
              >
                <div className="leading-tight">
                  Tụ Linh <span className="hidden sm:inline text-[10px] opacity-80">[Q]</span>
                </div>
                <div className="text-[10px]">{snapshot.playerChanneling ? 'Đang hồi...' : 'Giữ hồi MP'}</div>
              </button>

              <button
                type="button"
                tabIndex={-1}
                disabled={snapshot.playerUltimate < 100}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onUltimate();
                }}
                className={`px-2.5 sm:px-3 min-h-[44px] rounded-lg border text-xs font-extrabold cursor-pointer touch-manipulation active:scale-[0.97] ${
                  snapshot.playerUltimate >= 100
                    ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#0e1322] border-[#fff0c4] shadow-[0_0_16px_rgba(230,184,92,0.5)]'
                    : 'bg-[#151b2d] border-[#2c3754] text-[#6d7f9c] cursor-not-allowed'
                }`}
                title="Tuyệt Kỹ Tam Nguyên [R]"
              >
                <div className="leading-tight">
                  Tuyệt Kỹ <span className="hidden sm:inline text-[10px] opacity-80">[R]</span>
                </div>
                <div className="text-[10px] tabular-nums">{Math.floor(snapshot.playerUltimate)}%</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
