import React, { useEffect, useRef, useState } from 'react';
import { ASPECTS, ASPECT_MAP } from '../../content/aspects';
import { ELEMENT_LIST, ELEMENTS } from '../../content/elements';
import { REACTIONS, findReactionByElements } from '../../content/reactions';
import { SPELLS, SPELL_MAP, SPELL_ROLE_META } from '../../content/spells';
import { ElementId, ReactionDef, SaveGame, SpellDef, SpellRole } from '../../core/types';
import {
  MAX_SPELL_SLOTS,
  getNextSpellSlotUnlock,
  getSpellSlotUnlockLevel,
  getUnlockedSpellSlots,
  isSpellSlotUnlocked,
  spentTalentPoints,
  totalTalentPointsForLevel,
} from '../../sim/characterStats';
import {
  SPELL_TOME_META,
  evaluateSpellLearn,
  getPlayerSpellTomes,
} from '../../sim/talentTree';
import { ElementSvgIcon, ReactionEmblem } from '../shared/ElementIcons';
import { CurrencyIcon, SpellIconFrame } from '../shared/SpellAndResourceArt';
import { PANEL_CLOSE_BUTTON_CLASS, PANEL_HEADER_PHONE, PANEL_OVERLAY_CLASS, panelBoxClass } from '../shared/panelLayout';
import { TalentTreeView } from './TalentTreeView';
import { ProgressionAction } from '../../sim/progression';
import { BuildProgressionControls, SpellEvolutionControls } from './BuildProgressionControls';
import { ChoiceGrid, ChoicePopover } from '../shared/CustomSelectors';
import { KeywordTooltip } from '../shared/KeywordTooltip';
import { TrainingDummyPanel } from '../pve/TrainingDummyPanel';

interface MagicPanelProps {
  save: SaveGame;
  onEquipSpell: (slotIndex: number, spellId: string) => void;
  onLearnSpell: (spellId: string) => void;
  onUpgradeMastery: (spellId: string) => void;
  onUpgradeTalent: (nodeId: string) => void;
  onResetTalents: () => void;
  onSwitchBuild: (buildIdx: number) => void;
  onUpdateProgression?: (action: ProgressionAction) => void;
  onEquipAspect: (element: ElementId, aspectId: string) => void;
  onOpenSynthesis: () => void;
  onClose: () => void;
}

const ROLE_FILTER_LIST: { id: SpellRole | 'all'; label: string; colorHex?: string }[] = [
  { id: 'all', label: 'Tất Cả Vai Trò' },
  { id: 'damage', label: SPELL_ROLE_META.damage.label, colorHex: SPELL_ROLE_META.damage.colorHex },
  { id: 'support', label: SPELL_ROLE_META.support.label, colorHex: SPELL_ROLE_META.support.colorHex },
  { id: 'control', label: SPELL_ROLE_META.control.label, colorHex: SPELL_ROLE_META.control.colorHex },
  { id: 'aoe', label: SPELL_ROLE_META.aoe.label, colorHex: SPELL_ROLE_META.aoe.colorHex },
  { id: 'environment', label: SPELL_ROLE_META.environment.label, colorHex: SPELL_ROLE_META.environment.colorHex },
];
const ELEMENT_OPTIONS = ELEMENT_LIST.map((element) => ({
  value: element.id,
  label: element.name,
  description: element.identity,
  icon: <ElementSvgIcon element={element.id} className="h-5 w-5 shrink-0" />,
}));

export const MagicLibraryPanel: React.FC<MagicPanelProps> = ({
  save,
  onEquipSpell,
  onLearnSpell,
  onUpgradeMastery,
  onUpgradeTalent,
  onResetTalents,
  onSwitchBuild,
  onUpdateProgression,
  onEquipAspect,
  onOpenSynthesis,
  onClose,
}) => {
  const [tab, setTab] = useState<'spells' | 'talents' | 'aspects'>('spells');
  const [filterEl, setFilterEl] = useState<ElementId | 'all'>('all');
  const [filterRole, setFilterRole] = useState<SpellRole | 'all'>('all');
  const [activeSlot, setActiveSlot] = useState(0);

  const unlockedSlots = getUnlockedSpellSlots(save.player.level);
  const nextSlotUnlock = getNextSpellSlotUnlock(save.player.level);
  const safeActiveSlot = activeSlot < unlockedSlots ? activeSlot : 0;

  const totalPoints = totalTalentPointsForLevel(save.player.level);
  const usedPoints = spentTalentPoints(save.player.talents);
  const availPoints = Math.max(0, totalPoints - usedPoints);
  const playerTomes = getPlayerSpellTomes(save);

  const filteredSpells = SPELLS.filter((s) => {
    if (filterEl !== 'all' && s.element !== filterEl) return false;
    if (filterRole !== 'all' && s.role !== filterRole && s.secondaryRole !== filterRole) return false;
    return true;
  });

  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Thư Viện Pháp Thuật"
        className={panelBoxClass(tab === 'talents' ? 'xl' : 'lg')}
      >
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#e6b85c] font-bold truncate">
                Thư Viện Pháp Thuật · {SPELLS.length} Phép · 10 Cây Thiên Phú
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f8f2e2] truncate">
                {tab === 'spells' ? 'Bộ Phép & Chuyên Môn' : tab === 'aspects' ? '27 Khía Cạnh Nguyên Tố' : `Cây Thiên Phú Phân Nhánh (Còn ${availPoints} điểm)`}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded bg-[#1b243d] text-xs font-bold text-[#e6b85c] shrink-0"
            >
              Đóng
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              onClick={() => setTab('spells')}
              className={`min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'spells'
                  ? 'bg-[#e6b85c] text-[#101522]'
                  : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              {SPELLS.length} Phép Thuật
            </button>
            <button
              type="button"
              onClick={() => setTab('talents')}
              className={`min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'talents'
                  ? 'bg-[#e6b85c] text-[#101522]'
                  : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              Thiên Phú ({availPoints})
            </button>
            <button type="button" onClick={() => setTab('aspects')} aria-pressed={tab === 'aspects'}
              className="min-h-10 shrink-0 whitespace-nowrap rounded bg-[#1a243e] px-3 text-xs font-bold text-[#cbd8ed] aria-pressed:bg-[#e6b85c] aria-pressed:text-[#101522]">
              27 Khía Cạnh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex min-h-[36px] phone:min-h-[44px] items-center px-3 py-1.5 rounded bg-[#1b243d] hover:bg-[#263354] text-xs font-bold text-[#e6b85c] cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        </div>

        {tab === 'aspects' ? <AspectLibrary save={save} onEquipAspect={onEquipAspect} /> : tab === 'spells' ? (
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {/* 5 Saved Builds + 5 Equipped Slots (Progressive Level Unlocks) */}
            <div className="bg-[#121a2e] border border-[#293654] rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#e6b85c] tabular-nums">
                  Ô Phép Đã Mở: <span className="text-[#fde047]">{unlockedSlots}/{MAX_SPELL_SLOTS}</span>
                  <span className="text-[#9cb0cf] font-normal ml-2">
                    {nextSlotUnlock
                      ? `· Đạt Cấp ${nextSlotUnlock.requiredLevel} mở Ô ${nextSlotUnlock.slotIndex + 1}`
                      : '· Đã khai mở tối đa toàn bộ 5 ô phép'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {save.player.savedBuilds.map((b, idx) => (
                    <button
                      key={`${idx}-${b.name}`}
                      type="button"
                      onClick={() => onSwitchBuild(idx)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        save.player.activeBuildIndex === idx
                          ? 'bg-[#38bdf8] text-[#090d18]'
                          : 'bg-[#1a233b] text-[#9cb0cf] hover:text-[#f4efe4]'
                      }`}
                    >
                      Build {idx + 1}: {b.name}
                    </button>
                  ))}
                </div>
              </div>

              {onUpdateProgression && (
                <BuildProgressionControls save={save} activeSlot={safeActiveSlot} onUpdate={onUpdateProgression} />
              )}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {Array.from({ length: MAX_SPELL_SLOTS }, (_, idx) => {
                  const id = save.magic.equippedSpells[idx];
                  const sp = id ? SPELL_MAP[id] : undefined;
                  const unlocked = isSpellSlotUnlocked(idx, save.player.level);
                  const reqLv = getSpellSlotUnlockLevel(idx);
                  const selected = unlocked && safeActiveSlot === idx;

                  if (!unlocked) {
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled
                        aria-label={`Ô phép ${idx + 1} bị khóa — Mở khóa ở Cấp ${reqLv}`}
                        title={`Đạt Pháp Sư Cấp ${reqLv} để mở khóa Ô Phép ${idx + 1}`}
                        className="p-2 rounded-lg border-2 border-dashed border-[#2c3a5c] bg-[#0c1222] text-left opacity-75 cursor-not-allowed"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-[#7c90b5]">Ô {idx + 1}</span>
                          <svg
                            viewBox="0 0 24 24"
                            className="w-4 h-4 text-[#7c90b5]"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                          >
                            <rect x="5" y="11" width="14" height="10" rx="2" />
                            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                          </svg>
                        </div>
                        <div className="text-xs font-bold text-[#94a7c9] truncate mt-1 tabular-nums">
                          Mở Cấp {reqLv}
                        </div>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveSlot(idx)}
                      className={`p-2 rounded-lg border-2 text-left cursor-pointer ${
                        selected
                          ? 'bg-[#202d4d] border-[#fde047]'
                          : 'bg-[#151e34] border-[#2c3a5c] hover:border-[#4b6091]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {sp ? (
                          <SpellIconFrame
                            element={sp.element}
                            tier={sp.tier}
                            name={sp.name}
                            shape="square"
                            size="sm"
                            showTierBadge
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg border border-dashed border-[#34466e] bg-[#0e1528] flex items-center justify-center text-[10px] text-[#6e81a6] shrink-0">
                            —
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold text-[#e6b85c] block leading-none">
                            Ô {idx + 1}
                          </span>
                          <div className="text-xs font-bold text-[#f4efe4] truncate mt-1">
                            {sp?.name ?? 'Trống'}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spell Tome Inventory Strip + Role Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#101729] border border-[#243252] rounded-xl px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {ROLE_FILTER_LIST.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setFilterRole(r.id)}
                    className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer border transition-colors ${
                      filterRole === r.id
                        ? 'bg-[#1f2d4d] text-[#f8f2e2]'
                        : 'bg-[#141c32] text-[#9cb0cf] border-[#263250] hover:text-[#f4efe4]'
                    }`}
                    style={{ borderColor: filterRole === r.id ? (r.colorHex ?? '#e6b85c') : undefined }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] tabular-nums">
                <span style={{ color: SPELL_TOME_META.support.colorHex }} className="font-bold">
                  Thư Phụ Trợ: {playerTomes.support}
                </span>
                <span style={{ color: SPELL_TOME_META.control.colorHex }} className="font-bold">
                  Thư Khống Chế: {playerTomes.control}
                </span>
                <span style={{ color: SPELL_TOME_META.environment.colorHex }} className="font-bold">
                  Thư Môi Trường: {playerTomes.environment}
                </span>
              </div>
            </div>

            {/* Element Filter Bar */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterEl('all')}
                className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                  filterEl === 'all' ? 'bg-[#e6b85c] text-[#101522]' : 'bg-[#161f36] text-[#9cb0cf]'
                }`}
              >
                Tất Cả ({SPELLS.length})
              </button>
              {ELEMENT_LIST.map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => setFilterEl(el.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer border ${
                    filterEl === el.id
                      ? 'bg-[#1e2a4a] text-[#f8f2e2]'
                      : 'bg-[#121a2d] text-[#9cb0cf] border-[#263250]'
                  }`}
                  style={{ borderColor: filterEl === el.id ? el.colorHex : undefined }}
                >
                  <ElementSvgIcon element={el.id} className="w-3.5 h-3.5" />
                  {el.name}
                </button>
              ))}
            </div>

            {/* Spell Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {filteredSpells.map((spell) => {
                const learnEval = evaluateSpellLearn(save, spell.id);
                if (!learnEval) return null;
                const learned = learnEval.alreadyLearned;
                const mastery = save.magic.spellMastery[spell.id]?.level ?? 1;
                const isEquipped = save.magic.equippedSpells
                  .slice(0, unlockedSlots)
                  .includes(spell.id);
                const levelLocked = !learned && learnEval.missingLevel;
                const masteryCost = mastery * 180;
                const tierLabel =
                  spell.tier === 'supreme'
                    ? 'Thượng Cấp'
                    : spell.tier === 'intermediate'
                      ? 'Trung Cấp'
                      : 'Sơ Cấp';
                const roleMeta = SPELL_ROLE_META[spell.role];
                const secRoleMeta = spell.secondaryRole ? SPELL_ROLE_META[spell.secondaryRole] : null;
                const aspectId = save.magic.equippedAspects[spell.element];
                const activeAspect = aspectId ? ASPECT_MAP[aspectId] : undefined;
                const req = learnEval.cost;

                return (
                  <div
                    key={spell.id}
                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${
                      levelLocked
                        ? 'bg-[#0f1628] border-[#222d4a] opacity-85'
                        : 'bg-[#131b30] border-[#2a3759]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start gap-2.5">
                        <SpellIconFrame
                          element={spell.element}
                          tier={spell.tier}
                          name={spell.name}
                          shape="square"
                          size="md"
                          showTierBadge
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm text-[#f8f2e2] leading-tight">
                            {spell.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            <span
                              className="text-[10px] font-bold leading-none"
                              style={{ color: ELEMENTS[spell.element].colorHex }}
                            >
                              {ELEMENTS[spell.element].name} · {tierLabel}
                            </span>
                            {activeAspect && <span title={activeAspect.behaviorText ?? activeAspect.description}
                              className="rounded bg-[#17332c] px-1 py-0.5 text-[9px] text-[#a7f3d0]">
                              {activeAspect.name}
                            </span>}
                            <span
                              className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded bg-[#0c1120] border leading-none"
                              style={{ color: roleMeta.colorHex, borderColor: `${roleMeta.colorHex}55` }}
                            >
                              {roleMeta.label}
                            </span>
                            {secRoleMeta && (
                              <span
                                className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#0c1120] leading-none"
                                style={{ color: secRoleMeta.colorHex }}
                              >
                                {secRoleMeta.label}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#9cb0cf] mt-1.5 leading-snug">
                            {spell.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] tabular-nums text-[#cbd8ed]">
                        {spell.baseDamage > 0 && (
                          <span>
                            DMG: <strong className="text-[#fde047]">{spell.baseDamage}</strong>
                          </span>
                        )}
                        {spell.fieldConfig && (
                          <span className="text-[#2dd4bf] font-bold">
                            Vùng {spell.fieldConfig.duration}s (R={spell.fieldConfig.radius}m)
                          </span>
                        )}
                        {spell.buffConfig && (
                          <span className="text-[#4ade80] font-bold">
                            Buff {spell.buffConfig.duration}s
                          </span>
                        )}
                        {spell.ccConfig && (
                          <span className="text-[#c084fc] font-bold">
                            CC {spell.ccConfig.stunDuration ?? spell.ccConfig.rootDuration ?? spell.ccConfig.blindDuration ?? spell.ccConfig.slowDuration ?? 2}s
                          </span>
                        )}
                        <span>
                          MP: <strong className="text-[#7dd3fc]">{spell.manaCost}</strong>
                        </span>
                        <span>
                          CD: <strong>{spell.cooldown}s</strong>
                        </span>
                        {learned ? (
                          <span className="text-[#4ade80] font-bold">Thông Thạo Lv.{mastery}</span>
                        ) : (
                          <span className={levelLocked ? 'text-[#fb7185] font-bold' : 'text-[#9cb0cf]'}>
                            Yêu cầu Cấp {spell.unlockLevel}
                          </span>
                        )}
                      </div>

                      {/* Item Requirements for Unlearned Tactical Spells */}
                      {!learned && (req.materialElement || req.tomeType) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums bg-[#0d1322] border border-[#22304f] rounded px-2 py-1">
                          <span className="text-[#9cb0cf] font-semibold">Vật phẩm:</span>
                          {req.materialElement && req.materialCount && (
                            <span
                              className={
                                (save.inventory.materials[req.materialElement] ?? 0) >=
                                req.materialCount
                                  ? 'text-[#4ade80] font-bold'
                                  : 'text-[#fb7185] font-bold'
                              }
                            >
                              Tinh Thể {ELEMENTS[req.materialElement].name}{' '}
                              {save.inventory.materials[req.materialElement] ?? 0}/
                              {req.materialCount}
                            </span>
                          )}
                          {req.tomeType && req.tomeCount && (
                            <span
                              className={
                                (playerTomes[req.tomeType] ?? 0) >= req.tomeCount
                                  ? 'text-[#4ade80] font-bold'
                                  : 'text-[#fb7185] font-bold'
                              }
                            >
                              · {SPELL_TOME_META[req.tomeType].name}{' '}
                              {playerTomes[req.tomeType] ?? 0}/{req.tomeCount}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {learned && onUpdateProgression && (
                      <SpellEvolutionControls save={save} spellId={spell.id} onUpdate={onUpdateProgression} />
                    )}
                    {!learned && req.tomeType && (playerTomes[req.tomeType] ?? 0) < (req.tomeCount ?? 0) && (
                      <button type="button" onClick={onOpenSynthesis}
                        className="min-h-10 rounded border border-[#48678d] bg-[#142541] px-2 text-xs font-bold text-[#bae6fd]">
                        Điều Chế Tại Lò Rèn →
                      </button>
                    )}
                    <div className="flex gap-1.5 pt-2 border-t border-[#24304d]">
                      {!learned ? (
                        <button
                          type="button"
                          onClick={() => onLearnSpell(spell.id)}
                          className={`w-full py-1.5 px-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                            learnEval.canLearn
                              ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                              : 'bg-[#1a2236] hover:bg-[#222d47] text-[#8fa4c4]'
                          }`}
                        >
                          {levelLocked ? (
                            `Cần Cấp ${spell.unlockLevel}`
                          ) : (
                            <>
                              <span>Học Phép · {req.essence}</span>
                              <CurrencyIcon currency="essence" size="xs" />
                            </>
                          )}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onEquipSpell(safeActiveSlot, spell.id)}
                            className={`flex-1 py-1.5 rounded text-xs font-bold cursor-pointer ${
                              isEquipped
                                ? 'bg-[#173629] text-[#4ade80] border border-[#4ade80]/50'
                                : 'bg-[#213054] hover:bg-[#2a3d6b] text-[#f4efe4]'
                            }`}
                          >
                            {isEquipped ? `Gắn Lại Ô ${safeActiveSlot + 1}` : `Gắn Ô ${safeActiveSlot + 1}`}
                          </button>
                          <button
                            type="button"
                            disabled={save.player.essence < masteryCost}
                            onClick={() => onUpgradeMastery(spell.id)}
                            className={`px-2.5 py-1.5 rounded text-xs font-bold tabular-nums cursor-pointer inline-flex items-center gap-1 ${
                              save.player.essence >= masteryCost
                                ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                                : 'bg-[#1a2236] text-[#6f82a3] cursor-not-allowed'
                            }`}
                          >
                            <span>+Lv · {masteryCost}</span>
                            <CurrencyIcon currency="essence" size="xs" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <TalentTreeView
            save={save}
            onUpgradeTalent={onUpgradeTalent}
            onResetTalents={onResetTalents}
            onOpenSynthesis={onOpenSynthesis}
          />
        )}
      </div>
    </div>
  );
};

function AspectLibrary({ save, onEquipAspect }: Pick<MagicPanelProps, 'save' | 'onEquipAspect'>) {
  const [aspectFilter, setAspectFilter] = useState<ElementId | 'all'>('all');
  const filteredAspects = aspectFilter === 'all' ? ASPECTS : ASPECTS.filter((aspect) => aspect.element === aspectFilter);
  return (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAspectFilter('all')}
                className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                  aspectFilter === 'all' ? 'bg-[#e6b85c] text-[#101522]' : 'bg-[#161f36] text-[#9cb0cf]'
                }`}
              >
                Tất Cả (27)
              </button>
              {ELEMENT_LIST.map((el) => {
                const hasEq = Boolean(save.magic.equippedAspects?.[el.id]);
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => setAspectFilter(el.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer border ${
                      aspectFilter === el.id
                        ? 'bg-[#1e2a4a] text-[#f8f2e2]'
                        : 'bg-[#121a2d] text-[#9cb0cf] border-[#263250]'
                    }`}
                    style={{ borderColor: aspectFilter === el.id ? el.colorHex : undefined }}
                  >
                    <ElementSvgIcon element={el.id} className="w-3.5 h-3.5" />
                    {el.name}
                    {hasEq && <span className="text-[#4ade80]">●</span>}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {filteredAspects.map((asp) => {
                const active = save.magic.equippedAspects?.[asp.element] === asp.id;
                const elMeta = ELEMENTS[asp.element];
                return (
                  <div
                    key={asp.id}
                    className={`rounded-lg p-3 border flex flex-col justify-between gap-2 ${
                      active
                        ? 'bg-[#1a2744] border-[#e6b85c]'
                        : 'bg-[#131b30] border-[#2a3759]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ElementSvgIcon element={asp.element} className="w-4 h-4 shrink-0" />
                          <span className="font-bold text-xs text-[#f8f2e2] truncate">{asp.name}</span>
                        </div>
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0c1120] shrink-0"
                          style={{ color: elMeta.colorHex }}
                        >
                          {elMeta.name}
                        </span>
                      </div>
                      <div className="text-[10px] font-bold text-[#fde047] mt-1">{asp.playstyle}</div>
                      <p className="text-[11px] text-[#b8c8e2] mt-1 leading-snug">{asp.description}</p>
                      {asp.behaviorText && <p className="text-[11px] text-[#99f6e4] mt-1 leading-snug">{asp.behaviorText}</p>}
                    </div>

                    <button
                      type="button"
                      disabled={active}
                      onClick={() => onEquipAspect(asp.element, asp.id)}
                      className={`w-full py-1.5 rounded text-xs font-bold cursor-pointer ${
                        active
                          ? 'bg-[#173629] text-[#4ade80] border border-[#4ade80]/50 cursor-default'
                          : 'bg-[#213054] hover:bg-[#2c4070] text-[#f4efe4]'
                      }`}
                    >
                      {active ? 'Đang Kích Hoạt' : `Chọn Khía Cạnh ${elMeta.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

  );
}

interface ElementalLabProps {
  save: SaveGame;
  slowMo: boolean;
  onToggleSlowMo: () => void;
  onRunCollision: (elements: ElementId[]) => ReactionDef | null;
  onFreeCast: (spell: SpellDef) => void;
  onSaveExperiment: (elements: ElementId[], reaction: ReactionDef | null) => void;
  onClose: () => void;
}

/**
 * Elemental Research Lab (4 Modes — GDD §5.5, §5.8, §5.9):
 * - lab: Song Pháp / Tam Pháp Va Chạm 3D (unobstructed center stage)
 * - freecast: Tự Do Thi Triển 3D (Free Casting any of 27 spells, 0 Mana / 0 CD, 0.35x Slow-Mo)
 * - codex: 53-Reaction Codex + Saved Experiments
 * - dummy: 15s / 30s build benchmarks using the live combat simulation
 */
export const ElementalResearchPanel: React.FC<ElementalLabProps> = ({
  save,
  slowMo,
  onToggleSlowMo,
  onRunCollision,
  onFreeCast,
  onSaveExperiment,
  onClose,
}) => {
  const [tab, setTab] = useState<'lab' | 'freecast' | 'dummy' | 'codex'>('lab');
  const [elA, setElA] = useState<ElementId>('fire');
  const [elB, setElB] = useState<ElementId>('water');
  const [elC, setElC] = useState<ElementId | 'none'>('none');
  const [freeSpellId, setFreeSpellId] = useState<string>('fire_sup');
  const [freeCastCount, setFreeCastCount] = useState(0);
  const showcaseTimers = useRef<number[]>([]);
  const [lastResult, setLastResult] = useState<{
    elements: ElementId[];
    reaction: ReactionDef | null;
  } | null>(null);

  const discoveryBonusPct = Math.min(60, save.magic.discoveredReactions.length * 1.2);
  const selectedFreeSpell = SPELL_MAP[freeSpellId] ?? SPELLS[0];
  const clearShowcase = () => {
    showcaseTimers.current.forEach((timer) => window.clearTimeout(timer));
    showcaseTimers.current = [];
  };
  useEffect(() => clearShowcase, [tab]);

  const handleCollide = () => {
    const els: ElementId[] = elC === 'none' ? [elA, elB] : [elA, elB, elC];
    const reaction = onRunCollision(els);
    setLastResult({ elements: els, reaction });
  };

  const handleTriggerFreeCast = () => {
    clearShowcase();
    onFreeCast(selectedFreeSpell);
    setFreeCastCount((c) => c + 1);
  };

  const handleEquippedShowcase = () => {
    clearShowcase();
    const spells = save.magic.equippedSpells.slice(0, getUnlockedSpellSlots(save.player.level))
      .flatMap((id) => SPELL_MAP[id] ? [SPELL_MAP[id]] : []);
    showcaseTimers.current = spells.map((spell, index) => window.setTimeout(() => {
      setFreeSpellId(spell.id);
      onFreeCast(spell);
      setFreeCastCount((count) => count + 1);
    }, index * 1050));
  };

  const renderTopModeNav = () => (
    <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5">
      <button
        type="button"
        onClick={onToggleSlowMo}
        className={`min-h-[36px] phone:min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
          slowMo
            ? 'bg-[#38bdf8] text-[#090d18] border-[#bae6fd]'
            : 'bg-[#0e1424]/92 text-[#cbd8ed] border-[#3a4a6e]'
        }`}
      >
        {slowMo ? '0.35x' : '1.0x'}
      </button>
      <button
        type="button"
        onClick={() => setTab('lab')}
        className={`min-h-[36px] phone:min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
          tab === 'lab'
            ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
            : 'bg-[#141e36]/95 text-[#cbd8ed] border-[#32436b]'
        }`}
      >
        Va Chạm 3D
      </button>
      <button
        type="button"
        onClick={() => setTab('freecast')}
        className={`min-h-[36px] phone:min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
          tab === 'freecast'
            ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
            : 'bg-[#141e36]/95 text-[#cbd8ed] border-[#32436b]'
        }`}
      >
        Tự Do Thi Triển
      </button>
      <button
        type="button"
        onClick={() => setTab('dummy')}
        className={`min-h-[36px] phone:min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
          tab === 'dummy'
            ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
            : 'bg-[#141e36]/95 text-[#cbd8ed] border-[#32436b]'
        }`}
      >
        Bù Nhìn DPS
      </button>
      <button
        type="button"
        onClick={() => setTab('codex')}
        className={`min-h-[36px] phone:min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
          tab === 'codex'
            ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
            : 'bg-[#141e36]/95 text-[#fde047] border-[#c8a258]/60'
        }`}
      >
        53 Phản Ứng
      </button>
      <button
        type="button"
        onClick={onClose}
        className="min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded-lg bg-[#0e1424]/92 hover:bg-[#1b243d] border border-[#c8a258]/60 text-xs font-bold text-[#e6b85c] cursor-pointer whitespace-nowrap shrink-0"
      >
        Đóng
      </button>
    </div>
  );

  if (tab === 'lab' || tab === 'freecast') {
    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-2 sm:p-3 pt-safe pb-safe pl-safe pr-safe">
        {/* Top Lab Banner leaving center 3D stage 100% unobstructed */}
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
          <div className="pointer-events-auto flex items-center justify-between gap-2 bg-[#0e1424]/94 border border-[#4ade80]/60 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 max-w-full sm:max-w-md">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#4ade80] font-bold truncate">
                {tab === 'lab'
                  ? 'Viện Nghiên Cứu · Song Pháp Va Chạm 3D'
                  : 'Phòng Thử Phép Tự Do · 0 Mana · 0 CD'}
              </div>
              <div className="text-[11px] sm:text-xs text-[#cbd8ed] mt-0.5 tabular-nums">
                Khám phá <strong className="text-[#fde047]">{save.magic.discoveredReactions.length}/53</strong> (+{discoveryBonusPct.toFixed(1)}% ST PỨ)
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden min-h-[34px] px-2.5 py-1 rounded-lg bg-[#19233c] border border-[#c8a258]/60 text-[11px] font-bold text-[#e6b85c] shrink-0"
            >
              Đóng
            </button>
          </div>

          {renderTopModeNav()}
        </div>

        {/* Bottom Compact Stage Dock */}
        {tab === 'lab' ? (
          <div className="mx-auto w-full max-w-3xl pointer-events-auto bg-[#0e1424]/95 border-2 border-[#c8a258]/65 rounded-xl p-2.5 sm:p-3.5 shadow-2xl space-y-2 sm:space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <div className="text-[11px] font-bold text-[#e6b85c] mb-1">
                  Nguyên Tố 1
                </div>
                <ChoiceGrid label="Nguyên Tố 1" value={elA} onChange={setElA} options={ELEMENT_OPTIONS} className="element-option-grid" />
              </div>

              <div>
                <div className="text-[11px] font-bold text-[#e6b85c] mb-1">
                  Nguyên Tố 2
                </div>
                <ChoiceGrid label="Nguyên Tố 2" value={elB} onChange={setElB} options={ELEMENT_OPTIONS} className="element-option-grid" />
              </div>

              <div>
                <div className="text-[11px] font-bold text-[#c084fc] mb-1">
                  Nguyên Tố 3 · <KeywordTooltip keyword="Tam Nguyên Tố" />
                </div>
                <ChoiceGrid label="Nguyên Tố 3" value={elC} onChange={setElC} options={[{ value: 'none', label: 'Song Pháp', icon: <span aria-hidden="true">∅</span> }, ...ELEMENT_OPTIONS]} className="element-option-grid" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                {lastResult ? (
                  lastResult.reaction ? (
                    <div className="text-xs">
                      <span className="font-extrabold text-sm" style={{ color: lastResult.reaction.colorHex }}>
                        {lastResult.reaction.isTri ? '★ TAM NGUYÊN TỐ: ' : 'PHẢN ỨNG: '}
                        {lastResult.reaction.name} (×{lastResult.reaction.multiplier})
                      </span>
                      <div className="text-[#b8c8e2] mt-0.5">{lastResult.reaction.description}</div>
                    </div>
                  ) : (
                    <div className="text-xs text-[#9cb0cf]">
                      Không có phản ứng đặc biệt cho tổ hợp này — hãy thử chọn các nguyên tố khác nhau!
                    </div>
                  )
                ) : (
                  <div className="text-xs text-[#9cb0cf]">
                    Chọn 2 hoặc 3 nguyên tố khác nhau và nhấn Phóng Va Chạm để quan sát phản ứng 3D.
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {lastResult?.reaction && (
                  <button
                    type="button"
                    onClick={() => onSaveExperiment(lastResult.elements, lastResult.reaction)}
                    className="px-3.5 py-2.5 rounded-lg bg-[#1a243e] hover:bg-[#233154] text-xs font-bold text-[#67e8f9] border border-[#38bdf8]/50 cursor-pointer whitespace-nowrap"
                  >
                    Lưu Thí Nghiệm
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCollide}
                  className="px-5 py-2.5 rounded-lg bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] font-extrabold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  Phóng Va Chạm 3D
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl pointer-events-auto bg-[#0e1424]/94 border-2 border-[#38bdf8]/65 rounded-xl p-4 shadow-2xl space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-7">
                <div className="text-[11px] font-bold text-[#67e8f9] mb-1">
                  Chọn 1 trong {SPELLS.length} Phép Để Thử Nghiệm Tự Do (Chuỗi 4 Giai Đoạn VFX)
                </div>
                <ChoicePopover label="Chọn phép thử nghiệm" value={freeSpellId} onChange={setFreeSpellId}
                  options={SPELLS.map((spell) => ({ value: spell.id, label: spell.name,
                    icon: <ElementSvgIcon element={spell.element} className="h-4 w-4 shrink-0" /> }))} />
              </div>

              <div className="sm:col-span-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTriggerFreeCast}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#38bdf8] hover:bg-[#60cdfa] text-[#090d18] font-extrabold text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  Phóng Phép Tự Do 3D
                </button>
              </div>
            </div>
            <button type="button" onClick={handleEquippedShowcase}
              className="min-h-10 rounded border border-[#38bdf8]/65 bg-[#101d34] px-3 text-xs font-bold text-[#bae6fd]">
              Thử ngay bộ phép đang mặc
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#131b30] border border-[#283556] rounded-lg px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <SpellIconFrame
                  element={selectedFreeSpell.element}
                  tier={selectedFreeSpell.tier}
                  name={selectedFreeSpell.name}
                  shape="square"
                  size="sm"
                  showTierBadge
                />
                <div className="min-w-0">
                  <span className="font-bold text-[#f8f2e2]">{selectedFreeSpell.name}</span>
                  <span className="text-[#9cb0cf] ml-2">{selectedFreeSpell.description}</span>
                </div>
              </div>
              <div className="text-[11px] text-[#67e8f9] tabular-nums shrink-0 font-bold">
                Đã thử: {freeCastCount} lần · {selectedFreeSpell.projectileCount} tia phép
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (tab === 'dummy') {
    return (
      <div className={PANEL_OVERLAY_CLASS}>
        <div role="dialog" aria-label="Bù Nhìn DPS" className={panelBoxClass('lg')}>
          <div className="shrink-0 border-b border-[#293554] bg-[#121a2e] px-2 py-1.5">
            {renderTopModeNav()}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3"><TrainingDummyPanel save={save} /></div>
        </div>
      </div>
    );
  }

  // Codex Tab: All 53 Reactions + Saved Experiments
  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Sổ Phản Ứng Nguyên Tố"
        className={panelBoxClass('lg')}
      >
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#e6b85c] font-bold truncate">
              Bách Khoa Phản Ứng · +{discoveryBonusPct.toFixed(1)}% ST Phản Ứng
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#f8f2e2] truncate">
              Sổ 53 Phản Ứng ({save.magic.discoveredReactions.length}/53)
            </h2>
          </div>
          {renderTopModeNav()}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {save.magic.savedExperiments.length > 0 && (
            <div className="bg-[#121b30] border border-[#38bdf8]/40 rounded-lg p-3">
              <div className="text-[11px] font-bold uppercase text-[#67e8f9] mb-1.5">
                Thí Nghiệm Đã Lưu ({save.magic.savedExperiments.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {save.magic.savedExperiments.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => {
                      setElA(exp.elements[0]);
                      setElB(exp.elements[1]);
                      setElC(exp.elements[2] ?? 'none');
                      setTab('lab');
                    }}
                    className="px-2.5 py-1 rounded bg-[#1a2642] hover:bg-[#24345c] text-xs text-[#f4efe4] cursor-pointer"
                  >
                    {exp.elements.map((e) => ELEMENTS[e].name).join(' + ')} →{' '}
                    <strong className="text-[#fde047]">{exp.reactionName}</strong>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {REACTIONS.map((r) => {
              const found = save.magic.discoveredReactions.includes(r.id);
              const previewMatch = findReactionByElements(r.elements);
              return (
                <div
                  key={r.id}
                  className={`rounded-lg p-3 border ${
                    found
                      ? 'bg-[#141d33] border-[#33446b]'
                      : 'bg-[#0f1525] border-[#1f2840] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-bold text-xs"
                      style={{ color: found ? r.colorHex : '#7b8eac' }}
                    >
                      {r.isTri ? '★ ' : ''}
                      {found ? r.name : '??? (Chưa khám phá)'}
                    </span>
                    <ReactionEmblem elements={r.elements} isTri={r.isTri} colorHex={r.colorHex} />
                  </div>
                  <div className="text-[10px] text-[#9cb0cf] mt-1">
                    {r.elements.map((e) => ELEMENTS[e].name).join(' + ')} ·{' '}
                    {r.categories.join(', ')}
                  </div>
                  {found && previewMatch && (
                    <p className="text-[11px] text-[#cbd8ed] mt-1 leading-snug">
                      {previewMatch.description} (×{previewMatch.multiplier})
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
