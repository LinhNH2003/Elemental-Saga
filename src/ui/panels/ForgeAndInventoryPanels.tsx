import React, { useEffect, useRef, useState } from 'react';
import { ELEMENT_LIST, ELEMENTS } from '../../content/elements';
import { EQUIPMENT_SETS, RARITY_META, RELICS, SLOT_LABELS } from '../../content/equipment';
import {
  ALL_RUNE_IDS,
  ALL_TEMPER_RECIPE_IDS,
  DEFAULT_AUTO_SALVAGE_CONFIG,
  DEFAULT_LOOT_PITY_STATE,
  LEGENDARY_PITY_THRESHOLD,
  MAX_TEMPER_CHARGES,
  MYTHIC_PITY_THRESHOLD,
  RUNE_CRAFT_CRYSTALS,
  RUNE_CRAFT_ESSENCE,
  RUNES,
  TACTICAL_RUNE_DUST_COST,
  TACTICAL_RUNE_ESSENCE_COST,
  TEMPER_DUST_COST,
  TEMPER_ESSENCE_COST,
  TEMPER_RECIPES,
  TRANSMUTE_CRYSTAL_IN,
  TRANSMUTE_CRYSTAL_OUT,
  TRANSMUTE_ESSENCE_COST,
  UNIQUE_POWERS,
  findActiveRuneWord,
} from '../../content/itemization';
import {
  AnimationQuality,
  AttributeKey,
  AutoBattleStrategy,
  AutoSalvageConfig,
  ComputedPlayerStats,
  ElementId,
  EquipmentSetId,
  EquipmentItem,
  EquipmentSlot,
  RuneId,
  SaveGame,
  SpellTomeType,
  TemperRecipeId,
} from '../../core/types';
import {
  ATTRIBUTE_META,
  DEFAULT_PLAYER_ATTRIBUTES,
  MAX_SPELL_SLOTS,
  computeItemEffectivePower,
  computePlayerStats,
  expRequiredForLevel,
  getNextSpellSlotUnlock,
  getUnlockedSpellSlots,
  spentAttributePoints,
  totalAttributePointsForLevel,
} from '../../sim/characterStats';
import { HeadlessSimResult, runHeadlessBattle } from '../../sim/combatSim';
import { getCombatProgression } from '../../sim/progression';
import {
  ARCANE_CHEST_COST,
  MAX_ENHANCE_LEVEL,
  MAX_INVENTORY_CAPACITY,
  canAddSocketWithHammer,
  canRestoreTemperCharges,
  canTemperEquipment,
  getDismantleYield,
  getEnhanceCost,
  getNextRarity,
  getReforgeCost,
  getRemainingTemperCharges,
} from '../../sim/crafting';
import {
  BREAKTHROUGH_CORE_META,
  SPELL_TOME_META,
  SPELL_TOME_TYPES,
  SYNTH_CORE_RECIPE,
  SYNTH_TOME_RECIPE,
  getPlayerBreakthroughCores,
  getPlayerSpellTomes,
} from '../../sim/talentTree';
import { formatRelicBonusValue } from '../../content/itemAssets';
import { CURRENCY_LIST, getMaterialAsset } from '../../content/spellAndItemAssets';
import { ConfirmButton } from '../shared/ConfirmButton';
import { ChoiceGrid, ChoicePopover } from '../shared/CustomSelectors';
import { KeywordTooltip } from '../shared/KeywordTooltip';
import { EquipmentInventory } from './EquipmentInventory';
import { computeUiUnlockStage, evaluateRuneWordMatches } from '../../sim/uiViewModels';
import { ElementSvgIcon } from '../shared/ElementIcons';
import { ArcaneChestArt, EquipmentIconFrame, RelicIconFrame } from '../shared/ItemArtwork';
import { CurrencyIcon, ElementMaterialTile } from '../shared/SpellAndResourceArt';
import { PANEL_CLOSE_BUTTON_CLASS, PANEL_COMBAT_OVERLAY_CLASS, PANEL_HEADER_PHONE, PANEL_OVERLAY_CLASS, panelBoxClass } from '../shared/panelLayout';

export type ForgeTab = 'enhance' | 'runes' | 'craft';
const FORGE_TABS: { id: ForgeTab; label: string }[] = [
  { id: 'enhance', label: 'Cường Hóa & Tẩy Luyện' },
  { id: 'runes', label: 'Cổ Ngữ & Tôi Luyện' },
  { id: 'craft', label: 'Rương & Điều Chế' },
];

interface ForgePanelProps {
  save: SaveGame;
  initialItemUid?: string;
  initialTab?: ForgeTab;
  showDevTools?: boolean;
  onEnhance: (uid: string) => void;
  onToggleLockAffix: (uid: string, affixId: string) => void;
  onReforge: (uid: string) => void;
  onEngrave: (uid: string, element: ElementId) => void;
  onAscend: (uid: string) => void;
  onCraftTargeted: (slot: EquipmentSlot, setId: EquipmentSetId) => void;
  onSynthesizeCore: (element: ElementId) => void;
  onSynthesizeTome: (tomeType: SpellTomeType, crystalElement: ElementId) => void;
  onTransferEnhance: (sourceUid: string, targetUid: string) => void;
  onDismantleItem: (uid: string) => void;
  onOpenArcaneChest: () => void;
  onSocketRune: (uid: string, slotIndex: number, runeId: RuneId) => void;
  onUnsocketRune: (uid: string, slotIndex: number) => void;
  onPunchSocket: (uid: string) => void;
  onTemperItem: (uid: string, recipeId: TemperRecipeId) => void;
  onRestoreTemper: (uid: string) => void;
  onTransmuteMaterials: (sourceEl: ElementId, targetEl: ElementId) => void;
  onCraftRune: (runeId: RuneId) => void;
  onClose: () => void;
}

export const ForgePanel: React.FC<ForgePanelProps> = ({
  save,
  initialItemUid,
  initialTab = 'enhance',
  showDevTools = false,
  onEnhance,
  onToggleLockAffix,
  onReforge,
  onEngrave,
  onAscend,
  onCraftTargeted,
  onSynthesizeCore,
  onSynthesizeTome,
  onTransferEnhance,
  onDismantleItem,
  onOpenArcaneChest,
  onSocketRune,
  onUnsocketRune,
  onPunchSocket,
  onTemperItem,
  onRestoreTemper,
  onTransmuteMaterials,
  onCraftRune,
  onClose,
}) => {
  const [tab, setTab] = useState<ForgeTab>(initialTab);
  const [slotFilter, setSlotFilter] = useState<EquipmentSlot | 'all'>('all');
  const [selectedUid, setSelectedUid] = useState(
    initialItemUid ?? save.inventory.items.find((i) => RARITY_META[i.rarity].order >= 2)?.uid ??
      save.inventory.items[0]?.uid ??
      '',
  );
  const [engraveEl, setEngraveEl] = useState<ElementId>('fire');
  const [craftSlot, setCraftSlot] = useState<EquipmentSlot>('staff');
  const [craftSet, setCraftSet] = useState<EquipmentSetId>('reaction');
  const [synthCoreEl, setSynthCoreEl] = useState<ElementId>(save.player.starterElement ?? 'fire');
  const [synthTomeType, setSynthTomeType] = useState<SpellTomeType>('support');
  const [synthTomeCrystalEl, setSynthTomeCrystalEl] = useState<ElementId>(save.player.starterElement ?? 'fire');
  const [transferSourceUid, setTransferSourceUid] = useState('');
  const [selectedTemperRecipe, setSelectedTemperRecipe] = useState<TemperRecipeId>('burn');
  const [socketPickRune, setSocketPickRune] = useState<RuneId>('rune_fire');
  const [transmuteFrom, setTransmuteFrom] = useState<ElementId>('fire');
  const [transmuteTo, setTransmuteTo] = useState<ElementId>('water');
  const [craftRuneId, setCraftRuneId] = useState<RuneId>('rune_fire');

  const playerCores = getPlayerBreakthroughCores(save);
  const playerTomes = getPlayerSpellTomes(save);
  const ownedRunes = save.inventory.runes ?? {};
  const availableRuneIds = ALL_RUNE_IDS.filter((rid) => (ownedRunes[rid] ?? 0) > 0);
  const effectivePickRune: RuneId =
    (ownedRunes[socketPickRune] ?? 0) > 0
      ? socketPickRune
      : (availableRuneIds[0] ?? 'rune_fire');
  const pity = save.progression.pityCounters ?? DEFAULT_LOOT_PITY_STATE;
  const runeHammers = save.inventory.runeHammers ?? 0;
  const restoreStones = save.inventory.restoreStones ?? 0;

  const canSynthCore =
    save.player.essence >= SYNTH_CORE_RECIPE.essence &&
    save.player.holyDust >= SYNTH_CORE_RECIPE.holyDust &&
    (save.inventory.materials[synthCoreEl] ?? 0) >= SYNTH_CORE_RECIPE.materialCount;
  const canSynthTome =
    save.player.essence >= SYNTH_TOME_RECIPE.essence &&
    save.player.holyDust >= SYNTH_TOME_RECIPE.holyDust &&
    (save.inventory.materials[synthTomeCrystalEl] ?? 0) >= SYNTH_TOME_RECIPE.materialCount;
  const canTransmute =
    transmuteFrom !== transmuteTo &&
    (save.inventory.materials[transmuteFrom] ?? 0) >= TRANSMUTE_CRYSTAL_IN &&
    save.player.essence >= TRANSMUTE_ESSENCE_COST;
  const craftRuneDef = RUNES[craftRuneId];
  const canCraftSelectedRune = craftRuneDef.element
    ? (save.inventory.materials[craftRuneDef.element] ?? 0) >= RUNE_CRAFT_CRYSTALS &&
      save.player.essence >= RUNE_CRAFT_ESSENCE
    : save.player.holyDust >= TACTICAL_RUNE_DUST_COST &&
      save.player.essence >= TACTICAL_RUNE_ESSENCE_COST;

  const visibleItems = save.inventory.items.filter((item) => slotFilter === 'all' || item.slot === slotFilter);
  const item = visibleItems.find((i) => i.uid === selectedUid) ?? visibleItems[0];
  const isItemEquipped = item ? Object.values(save.inventory.equipped).includes(item.uid) : false;
  const enhCost = item ? getEnhanceCost(item) : null;
  const refCost = item ? getReforgeCost(item) : null;
  const dismantleYield = item ? getDismantleYield(item) : null;
  const nextRarity = item ? getNextRarity(item.rarity) : null;
  const bagCount = save.inventory.items.length;
  const bagFull = bagCount >= MAX_INVENTORY_CAPACITY;
  const transferCandidates = save.inventory.items.filter(
    (i) => i.uid !== item?.uid && i.enhanceLevel > 0,
  );
  const itemSockets = item?.sockets ?? [];
  const activeRuneWord = item ? findActiveRuneWord(item.sockets) : null;
  const previousItem = useRef(item);
  const [milestoneFlash, setMilestoneFlash] = useState<{ uid: string; text: string } | null>(null);
  const temperRemaining = item ? getRemainingTemperCharges(item) : 0;
  const isEpicPlus = item ? RARITY_META[item.rarity].order >= 2 : false;
  const runesUnlocked = showDevTools || save.settings.showAllSystems || computeUiUnlockStage(save).forgeRunes;
  const nextMilestone = item && [5, 10, 15].find((milestone) => milestone > item.enhanceLevel);
  const powerGain = item && item.enhanceLevel < MAX_ENHANCE_LEVEL
    ? computeItemEffectivePower({ ...item, enhanceLevel: item.enhanceLevel + 1 }) - computeItemEffectivePower(item)
    : 0;
  useEffect(() => {
    const previous = previousItem.current;
    previousItem.current = item;
    if (!item || !previous || item.uid !== previous.uid) return;
    const changedAffix = item.enhanceLevel > previous.enhanceLevel
      ? item.affixes.find((affix) => (affix.milestoneBoosts ?? 0) >
        (previous.affixes.find((entry) => entry.id === affix.id)?.milestoneBoosts ?? 0))
      : undefined;
    const activatedWord = activeRuneWord?.id !== findActiveRuneWord(previous.sockets)?.id ? activeRuneWord : null;
    const text = changedAffix ? `+${item.enhanceLevel} · ${changedAffix.label} +25%`
      : activatedWord ? `Kích hoạt ${activatedWord.nameVi}` : undefined;
    if (text) setMilestoneFlash({ uid: item.uid, text });
  }, [item, activeRuneWord]);
  useEffect(() => {
    if (!milestoneFlash) return;
    const timer = window.setTimeout(() => setMilestoneFlash(null), 2200);
    return () => window.clearTimeout(timer);
  }, [milestoneFlash]);

  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Lò Rèn Huyền Thuật"
        className={panelBoxClass('lg')}
      >
        <div className={`flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#ff8a3d] font-bold truncate">
              Lò Rèn Huyền Thuật · Túi Đồ {bagCount}/{MAX_INVENTORY_CAPACITY}
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#f8f2e2] truncate">
              Lò Rèn Huyền Thuật
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={PANEL_CLOSE_BUTTON_CLASS}
          >
            Đóng
          </button>
        </div>

        <div role="group" aria-label="Tác vụ Lò Rèn" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#293554] px-2 py-1">
          {FORGE_TABS.map(({ id, label }) => (
            <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}
              className="min-h-10 shrink-0 rounded-lg bg-[#18233a] px-2.5 text-xs font-bold text-[#dbe6f8] aria-pressed:bg-[#e6b85c] aria-pressed:text-[#101522]">
              {label}{id === 'runes' && !runesUnlocked ? ' 🔒' : ''}
            </button>
          ))}
        </div>
        {tab === 'runes' && !runesUnlocked ? (
          <p className="p-4 text-sm text-[#cbd8ed]">Mở ở Cấp 5, hoặc khi nhận trang bị Sử Thi trở lên hay Cổ Ngữ đầu tiên. Có thể xem trước bằng tùy chọn Hiện tất cả trong Cài Đặt.</p>
        ) : (
        <div className={tab === 'craft'
          ? 'flex-1 min-h-0 overflow-y-auto p-3 sm:p-4'
          : 'flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 compact-h:grid-cols-12 compact-h:overflow-hidden compact-h:min-h-0 compact-h:p-2.5 phone:grid-cols-12 phone:overflow-hidden phone:min-h-0 phone:p-2.5'}>
          {/* Left item list + Arcane Chest + Targeted Crafting */}
          {tab !== 'craft' && <div className="sm:col-span-5 compact-h:col-span-5 compact-h:overflow-y-auto compact-h:min-h-0 phone:col-span-5 phone:overflow-y-auto phone:min-h-0 space-y-2">
            <ChoicePopover label="Lọc món ở Lò Rèn" value={slotFilter} onChange={setSlotFilter}
              options={[{ value: 'all', label: 'Mọi ô' }, ...(Object.keys(SLOT_LABELS) as EquipmentSlot[]).map((value) => ({ value, label: SLOT_LABELS[value] }))]} />
            <div className="space-y-1.5 max-h-60 sm:max-h-72 compact-h:max-h-none phone:max-h-none overflow-y-auto pr-1">
              {visibleItems.map((it) => {
                const rarity = RARITY_META[it.rarity];
                const equipped = Object.values(save.inventory.equipped).includes(it.uid);
                return (
                  <button
                    key={it.uid}
                    type="button"
                    aria-pressed={item?.uid === it.uid}
                    onClick={() => setSelectedUid(it.uid)}
                    className={`min-h-10 w-full text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer flex items-center gap-2.5 ${
                      item?.uid === it.uid
                        ? 'bg-[#1f2b4a] border-[#e6b85c]'
                        : 'bg-[#131b30] border-[#283452] hover:bg-[#19233d]'
                    }`}
                  >
                    <EquipmentIconFrame
                      slot={it.slot}
                      rarity={it.rarity}
                      enhanceLevel={it.enhanceLevel}
                      elementAccent={it.engraving?.element ?? it.elementBias}
                      setId={it.setId}
                      size="sm"
                      name={it.name}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate" style={{ color: rarity.colorHex }}>
                          {it.name} {it.enhanceLevel > 0 ? `+${it.enhanceLevel}` : ''}
                        </span>
                        <span className="text-[10px] text-[#9cb0cf] tabular-nums shrink-0">
                          Lv.{it.itemLevel} {equipped ? '· Đang đeo' : ''}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#8fa4c4] mt-0.5 truncate">
                        {SLOT_LABELS[it.slot]} · {EQUIPMENT_SETS[it.setId].name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>}

            {/* Arcane Chest (60 Essence — GDD §8.7 + Deterministic Pity Doc 02 §2.3) */}
          {tab === 'craft' && <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 [&>div]:min-w-0">
            <div className="bg-[#171d33] border border-[#a855f7]/55 rounded-xl p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ArcaneChestArt size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#d8b4fe] truncate">Rương Cổ Ngữ</div>
                    <div className="text-[10px] text-[#9cb0cf] truncate tabular-nums">
                      1 trang bị ngẫu nhiên Lv.{save.player.level}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={bagFull}
                  onClick={onOpenArcaneChest}
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-extrabold shrink-0 whitespace-nowrap cursor-pointer ${
                    !bagFull && save.player.essence >= ARCANE_CHEST_COST
                      ? 'bg-[#a855f7] hover:bg-[#c084fc] text-white'
                      : 'bg-[#1a2236] text-[#6f82a3]'
                  }`}
                >
                  {bagFull ? 'Túi Đầy' : `Mở (${ARCANE_CHEST_COST} TH)`}
                </button>
              </div>
              <div className="text-xs text-[#cbd8ed]">
                <KeywordTooltip keyword="Bảo Hiểm Pity" />
                <div className="grid grid-cols-2 gap-2 text-[10px] tabular-nums">
                  <label className="text-[#fde047]">Huyền Thoại {pity.legendaryMisses}/{LEGENDARY_PITY_THRESHOLD}
                    <progress className="block w-full accent-[#fde047]" value={pity.legendaryMisses} max={LEGENDARY_PITY_THRESHOLD} />
                  </label>
                  <label className="text-[#f472b6]">Thần Thoại {pity.mythicMisses}/{MYTHIC_PITY_THRESHOLD}
                    <progress className="block w-full accent-[#f472b6]" value={pity.mythicMisses} max={MYTHIC_PITY_THRESHOLD} />
                  </label>
                </div>
              </div>
            </div>

            {/* Targeted Craft Box */}
            <div className="bg-[#121a2e] border border-[#2a3759] rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2.5">
                <EquipmentIconFrame
                  slot={craftSlot}
                  rarity="rare"
                  setId={craftSet}
                  size="sm"
                  name={`${SLOT_LABELS[craftSlot]} ${EQUIPMENT_SETS[craftSet].name}`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#e6b85c] truncate">Chế Tạo Có Mục Tiêu</div>
                  <div className="text-[10px] text-[#9cb0cf] tabular-nums truncate">
                    380 Tinh Hoa · 4 Bụi · {EQUIPMENT_SETS[craftSet].name}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ChoicePopover label="Chọn loại trang bị chế tạo" value={craftSlot} onChange={setCraftSlot}
                  options={(Object.keys(SLOT_LABELS) as EquipmentSlot[]).map((value) => ({ value, label: SLOT_LABELS[value], icon: <EquipmentIconFrame slot={value} rarity="rare" size="xs" /> }))} className="flex-1" />
                <ChoicePopover label="Chọn bộ trang bị chế tạo" value={craftSet} onChange={setCraftSet}
                  options={(Object.keys(EQUIPMENT_SETS) as EquipmentSetId[]).map((value) => ({ value, label: EQUIPMENT_SETS[value].name, icon: <span style={{ color: EQUIPMENT_SETS[value].colorHex }}>◆</span> }))} className="flex-1" />
              </div>
              <button
                type="button"
                disabled={bagFull}
                onClick={() => onCraftTargeted(craftSlot, craftSet)}
                className={`w-full min-h-[44px] py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                  !bagFull && save.player.essence >= 380 && save.player.holyDust >= 4
                    ? 'bg-[#ff8a3d] hover:bg-[#ffa05e] text-[#101522]'
                    : 'bg-[#1a2236] text-[#6f82a3]'
                }`}
              >
                {bagFull ? 'Túi Đã Đầy (40/40)' : `Rèn Trang Bị Cấp ${save.player.level}`}
              </button>
            </div>

            {/* Doc 02 §2.4 Economy Sink: Element Transmutation & Rune Crafting */}
            <div className="bg-[#121a2e] border border-[#e6b85c]/45 rounded-xl p-3 space-y-2.5">
              <div>
                <div className="text-xs font-bold text-[#fde047]">
                  Chuyển Hóa Tinh Thể & Ghép Cổ Ngữ
                </div>
                <div className="text-[10px] text-[#9cb0cf]">
                  Đổi Tinh Thể dư ({TRANSMUTE_CRYSTAL_IN}→{TRANSMUTE_CRYSTAL_OUT}) & chế tạo Cổ Ngữ chiến thuật
                </div>
              </div>

              <div className="bg-[#0d1424] border border-[#243252] rounded-lg p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] tabular-nums">
                  <span className="font-bold text-[#67e8f9]">Chuyển Hóa ({TRANSMUTE_CRYSTAL_IN}→{TRANSMUTE_CRYSTAL_OUT})</span>
                  <span className="text-[#9cb0cf]">{TRANSMUTE_ESSENCE_COST} TH</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <ChoicePopover label="Chọn tinh thể nguồn chuyển hóa" value={transmuteFrom} onChange={setTransmuteFrom}
                    options={ELEMENT_LIST.map((el) => ({ value: el.id, label: el.name, icon: <ElementSvgIcon element={el.id} className="h-4 w-4 shrink-0" /> }))} className="flex-1" />
                  <ChoicePopover label="Chọn tinh thể đích chuyển hóa" value={transmuteTo} onChange={setTransmuteTo}
                    options={ELEMENT_LIST.map((el) => ({ value: el.id, label: el.name, icon: <ElementSvgIcon element={el.id} className="h-4 w-4 shrink-0" /> }))} className="flex-1" />
                </div>
                <button
                  type="button"
                  onClick={() => onTransmuteMaterials(transmuteFrom, transmuteTo)}
                  className={`w-full min-h-10 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    canTransmute
                      ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                      : 'bg-[#1a2236] text-[#8fa4c4]'
                  }`}
                >
                  Đổi {TRANSMUTE_CRYSTAL_IN} {ELEMENTS[transmuteFrom].name} → {TRANSMUTE_CRYSTAL_OUT} {ELEMENTS[transmuteTo].name}
                </button>
              </div>

              <div className="bg-[#0d1424] border border-[#243252] rounded-lg p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] tabular-nums">
                  <span className="font-bold text-[#c084fc]">Ghép Cổ Ngữ (Có: ×{ownedRunes[craftRuneId] ?? 0})</span>
                  <span className="text-[#9cb0cf]">
                    {craftRuneDef.element
                      ? `${RUNE_CRAFT_CRYSTALS} ${ELEMENTS[craftRuneDef.element].name} · ${RUNE_CRAFT_ESSENCE} TH`
                      : `${TACTICAL_RUNE_DUST_COST} Bụi · ${TACTICAL_RUNE_ESSENCE_COST} TH`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ChoicePopover label="Chọn Cổ Ngữ muốn ghép" value={craftRuneId} onChange={setCraftRuneId}
                    options={ALL_RUNE_IDS.map((value) => ({ value, label: RUNES[value].nameVi, description: RUNES[value].descriptionVi, icon: <span style={{ color: RUNES[value].colorHex }}>✦</span> }))} className="flex-1" />
                  <button
                    type="button"
                    onClick={() => onCraftRune(craftRuneId)}
                    className={`min-h-10 px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 whitespace-nowrap cursor-pointer ${
                      canCraftSelectedRune
                        ? 'bg-[#a855f7] hover:bg-[#c084fc] text-white'
                        : 'bg-[#1a2236] text-[#8fa4c4]'
                    }`}
                  >
                    Ghép
                  </button>
                </div>
              </div>
            </div>

            {/* Breakthrough Core & Spell Tome Synthesis Box */}
            <div className="bg-[#121a2e] border border-[#38bdf8]/45 rounded-xl p-3 space-y-2.5">
              <div>
                <div className="text-xs font-bold text-[#67e8f9]">
                  Điều Chế Lõi Đột Phá & Cổ Thư
                </div>
                <div className="text-[10px] text-[#9cb0cf]">
                  Chế tạo vật phẩm khai mở Thiên Phú Đột Phá & Phép Chiến Thuật
                </div>
              </div>

              {/* Synthesize Breakthrough Core */}
              <div className="bg-[#0d1424] border border-[#243252] rounded-lg p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px] tabular-nums">
                  <span className="font-bold text-[#fde047]">Lõi Đột Phá (Đang có: {playerCores[synthCoreEl] ?? 0})</span>
                  <span className="text-[#9cb0cf]">
                    {SYNTH_CORE_RECIPE.essence} TH · {SYNTH_CORE_RECIPE.holyDust} Bụi · {SYNTH_CORE_RECIPE.materialCount} Tinh Thể
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ChoicePopover label="Chọn hệ Lõi Đột Phá" value={synthCoreEl} onChange={setSynthCoreEl}
                    options={ELEMENT_LIST.map((el) => ({ value: el.id, label: el.name, icon: <ElementSvgIcon element={el.id} className="h-4 w-4 shrink-0" /> }))} className="flex-1" />
                  <button
                    type="button"
                    onClick={() => onSynthesizeCore(synthCoreEl)}
                    className={`min-h-10 px-2.5 py-1.5 rounded-lg text-xs font-extrabold shrink-0 whitespace-nowrap cursor-pointer ${
                      canSynthCore
                        ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#101522]'
                        : 'bg-[#1a2236] text-[#8fa4c4]'
                    }`}
                  >
                    Điều Chế
                  </button>
                </div>
              </div>

              {/* Synthesize Spell Tome */}
              <div className="bg-[#0d1424] border border-[#243252] rounded-lg p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px] tabular-nums">
                  <span className="font-bold text-[#5eead4]">Cổ Thư (Đang có: {playerTomes[synthTomeType] ?? 0})</span>
                  <span className="text-[#9cb0cf]">
                    {SYNTH_TOME_RECIPE.essence} TH · {SYNTH_TOME_RECIPE.holyDust} Bụi · {SYNTH_TOME_RECIPE.materialCount} Tinh Thể
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <ChoicePopover label="Chọn loại Cổ Thư" value={synthTomeType} onChange={setSynthTomeType}
                    options={SPELL_TOME_TYPES.map((value) => ({ value, label: SPELL_TOME_META[value].name, icon: <span>▤</span> }))} className="flex-1" />
                  <ChoicePopover label="Chọn tinh thể tiêu hao điều chế Cổ Thư" value={synthTomeCrystalEl} onChange={setSynthTomeCrystalEl}
                    options={ELEMENT_LIST.map((el) => ({ value: el.id, label: el.name, icon: <ElementSvgIcon element={el.id} className="h-4 w-4 shrink-0" /> }))} className="flex-1" />
                </div>
                <button
                  type="button"
                  onClick={() => onSynthesizeTome(synthTomeType, synthTomeCrystalEl)}
                  className={`w-full min-h-10 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    canSynthTome
                      ? 'bg-[#2dd4bf] hover:bg-[#5eead4] text-[#0b1322]'
                      : 'bg-[#1a2236] text-[#8fa4c4]'
                  }`}
                >
                  Điều Chế {SPELL_TOME_META[synthTomeType].name}
                </button>
              </div>
            </div>
          </div>}

          {/* Right Forge Operations */}
          {tab !== 'craft' && item && enhCost && refCost && dismantleYield && (
            <div data-testid="forge-item-inspector" data-item-uid={item.uid}
              className="sm:col-span-7 compact-h:col-span-7 compact-h:overflow-y-auto compact-h:min-h-0 phone:col-span-7 phone:overflow-y-auto phone:min-h-0 bg-[#121a2e] border border-[#2a3759] rounded-xl p-3 sm:p-4 space-y-3">
              <div className={`flex items-center justify-between gap-3 rounded-lg ${milestoneFlash?.uid === item.uid ? 'animate-craft-milestone' : ''}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <EquipmentIconFrame
                    slot={item.slot}
                    rarity={item.rarity}
                    enhanceLevel={item.enhanceLevel}
                    elementAccent={item.engraving?.element ?? item.elementBias}
                    setId={item.setId}
                    size="lg"
                    name={item.name}
                  />
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-bold tracking-wide truncate"
                      style={{ color: RARITY_META[item.rarity].colorHex }}
                    >
                      {RARITY_META[item.rarity].label} · {SLOT_LABELS[item.slot]} · Cấp {item.itemLevel}
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-extrabold text-[#f8f2e2] truncate">
                      {item.name} {item.enhanceLevel > 0 ? `+${item.enhanceLevel}` : ''}
                    </h3>
                    <div
                      className="text-[11px] font-semibold truncate"
                      style={{ color: EQUIPMENT_SETS[item.setId].colorHex }}
                    >
                      {EQUIPMENT_SETS[item.setId].name}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-[10px] text-[#9cb0cf]">Sức Mạnh</div>
                  <div className="text-lg font-extrabold text-[#fde047]">
                    {computeItemEffectivePower(item)}
                  </div>
                </div>
              </div>
              {milestoneFlash?.uid === item.uid && <p role="status" className="text-xs font-bold text-[#fde68a]">✦ {milestoneFlash.text}</p>}

              {/* Build-Defining Unique Power Callout (Mythic Items — Doc 02 §2.1) */}
              {item.uniquePowerId && UNIQUE_POWERS[item.uniquePowerId] && (
                <div
                  className="rounded-lg px-3 py-2 border bg-[#1a132c]"
                  style={{ borderColor: `${UNIQUE_POWERS[item.uniquePowerId].colorHex}88` }}
                >
                  <div
                    className="text-[11px] font-extrabold uppercase tracking-wide"
                    style={{ color: UNIQUE_POWERS[item.uniquePowerId].colorHex }}
                  >
                    ★ Nội Tại Độc Bản: {UNIQUE_POWERS[item.uniquePowerId].nameVi}
                  </div>
                  <div className="text-[11px] text-[#e2ebf8] mt-0.5 leading-snug">
                    {UNIQUE_POWERS[item.uniquePowerId].descriptionVi}
                  </div>
                </div>
              )}

              {tab === 'enhance' && <>
              <div className="space-y-1 text-[11px] text-[#cbd8ed]">
                <div className="flex justify-between gap-2">
                  <span>{nextMilestone ? `Còn ${nextMilestone - item.enhanceLevel} cấp tới +${nextMilestone} · +25% một dòng` : 'Đã đạt mốc +15'}</span>
                  {nextMilestone && <span className="text-[#86efac]">+{powerGain} Lực cấp kế</span>}
                </div>
                <progress aria-label="Mốc cường hóa" className="block w-full accent-[#e6b85c]" value={item.enhanceLevel} max={MAX_ENHANCE_LEVEL} />
                <div className="grid grid-cols-3 text-right text-[#e6b85c]"><span>+5</span><span>+10</span><span>+15</span></div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#9cb0cf]">
                  <span>Thuộc Tính (Khóa để giữ khi Tẩy Luyện):</span>
                  <span className="text-[10px] text-[#fde047] font-semibold">
                    Mốc +5/+10/+15: +25% 1 dòng
                  </span>
                </div>
                {item.affixes.map((af) => (
                  <div
                    key={af.id}
                    className="flex items-center justify-between bg-[#0f1628] border border-[#25314f] rounded px-3 py-1.5 text-xs"
                  >
                    <span className="text-[#e2ebf8] tabular-nums flex items-center gap-1.5">
                      <span>
                        +{af.value}
                        {af.isPercent ? '%' : ''} {af.label}
                      </span>
                      {(af.milestoneBoosts ?? 0) > 0 && (
                        <span className="text-[10px] font-extrabold text-[#fde047]">
                          ★×{af.milestoneBoosts}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleLockAffix(item.uid, af.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        af.locked
                          ? 'bg-[#3b2c12] text-[#fde047] border border-[#fde047]/60'
                          : 'bg-[#1a233b] text-[#8fa4c4] hover:text-[#f4efe4]'
                      }`}
                    >
                      {af.locked ? 'Đã Khóa' : 'Khóa'}
                    </button>
                  </div>
                ))}
                {item.temperAffix && (
                  <div className="flex items-center justify-between bg-[#121f2e] border border-[#38bdf8]/55 rounded px-3 py-1.5 text-xs">
                    <span className="text-[#67e8f9] font-bold tabular-nums">
                      ✦ +{item.temperAffix.value}
                      {item.temperAffix.isPercent ? '%' : ''} {item.temperAffix.label}
                    </span>
                    <span className="text-[10px] font-bold text-[#9cb0cf]">
                      {TEMPER_RECIPES[item.temperAffix.recipeId]?.nameVi}
                    </span>
                  </div>
                )}
                {item.engraving && (
                  <div className="flex items-center gap-1.5 text-xs text-[#4ade80] font-semibold">
                    <ElementMaterialTile element={item.engraving.element} size="xs" />
                    Khắc Ấn: +{item.engraving.bonusPercent}% Sát thương {ELEMENTS[item.engraving.element].name}
                  </div>
                )}
              </div>

              {/* Action Grid: Enhance, Reforge, Ascend.
                  Unaffordable actions stay tappable so the App can explain what is missing (GDD §12.4). */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={item.enhanceLevel >= MAX_ENHANCE_LEVEL}
                  onClick={() => onEnhance(item.uid)}
                  className={`min-h-[44px] py-2.5 px-3 rounded-lg text-xs font-extrabold cursor-pointer ${
                    item.enhanceLevel < MAX_ENHANCE_LEVEL &&
                    save.player.essence >= enhCost.essence &&
                    save.player.holyDust >= enhCost.holyDust
                      ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                      : 'bg-[#1a2236] text-[#6f82a3]'
                  }`}
                >
                  {item.enhanceLevel >= MAX_ENHANCE_LEVEL ? `Tối Đa +${MAX_ENHANCE_LEVEL}` : 'Cường Hóa +1'}
                  {item.enhanceLevel < MAX_ENHANCE_LEVEL && (
                    <div className="text-[11px] font-semibold opacity-85 tabular-nums">
                      {enhCost.essence} TH {enhCost.holyDust > 0 ? `· ${enhCost.holyDust} Bụi` : ''}
                    </div>
                  )}
                </button>

                <ConfirmButton
                  onConfirm={() => onReforge(item.uid)}
                  confirmLabel={
                    <>
                      Xác nhận tẩy luyện?
                      <div className="text-[11px] font-semibold">
                        Giữ {item.affixes.filter((a) => a.locked).length} · Đổi{' '}
                        {item.affixes.filter((a) => !a.locked).length} dòng
                      </div>
                    </>
                  }
                  className="min-h-[44px] py-2.5 px-3 rounded-lg text-xs font-extrabold cursor-pointer"
                  idleClassName={
                    save.player.essence >= refCost.essence && save.player.holyDust >= refCost.holyDust
                      ? 'bg-[#38bdf8] hover:bg-[#5ccbfa] text-[#090d18]'
                      : 'bg-[#1a2236] text-[#6f82a3]'
                  }
                >
                  Tẩy Luyện
                  <div className="text-[11px] font-semibold opacity-85 tabular-nums">
                    {refCost.essence} TH · {refCost.holyDust} Bụi
                  </div>
                </ConfirmButton>

                <ConfirmButton
                  disabled={!nextRarity}
                  onConfirm={() => onAscend(item.uid)}
                  confirmLabel={
                    <>
                      Xác nhận thăng phẩm?
                      <div className="text-[11px] font-semibold">Tốn 600 TH · 1 Mảnh</div>
                    </>
                  }
                  className="min-h-[44px] py-2.5 px-3 rounded-lg text-xs font-extrabold cursor-pointer"
                  idleClassName={
                    nextRarity && save.player.essence >= 600 && save.player.astralShards >= 1
                      ? 'bg-[#a855f7] hover:bg-[#c084fc] text-white'
                      : 'bg-[#1a2236] text-[#6f82a3]'
                  }
                >
                  {nextRarity ? `Thăng ${RARITY_META[nextRarity].label}` : 'Phẩm Tối Đa'}
                  {nextRarity && <div className="text-[11px] font-semibold opacity-85">600 TH · 1 Mảnh</div>}
                </ConfirmButton>
              </div>
              </>}

              {/* Doc 02 §2.2A: Rune Sockets & 2-Rune Words (Free Insert/Swap/Remove) */}
              {tab === 'runes' && <>
              <div className="space-y-2 pt-2 border-t border-[#263250]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold text-[#c084fc] uppercase tracking-wide">
                    Khảm Cổ Ngữ ({itemSockets.length}/2 Lỗ) · Tháo Lắp Miễn Phí
                  </div>
                  {canAddSocketWithHammer(item) && (
                    <button
                      type="button"
                      onClick={() => onPunchSocket(item.uid)}
                      className={`min-h-10 px-2.5 py-1 rounded text-[11px] font-extrabold cursor-pointer ${
                        runeHammers > 0
                          ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#101522]'
                          : 'bg-[#1a2236] text-[#8fa4c4]'
                      }`}
                    >
                      Đục Lỗ (+1) · Búa ({runeHammers})
                    </button>
                  )}
                </div>

                {activeRuneWord && (
                  <div
                    className="rounded-lg px-3 py-1.5 border bg-[#1d1934] text-xs"
                    style={{ borderColor: `${activeRuneWord.colorHex}88` }}
                  >
                    <span className="font-extrabold" style={{ color: activeRuneWord.colorHex }}>
                      ✦ <KeywordTooltip keyword="Từ Ngữ Cổ Ngữ" /> [{activeRuneWord.nameVi}]
                    </span>{' '}
                    <span className="text-[#f4efe4]">{activeRuneWord.descriptionVi}</span>
                  </div>
                )}

                {itemSockets.length === 0 ? (
                  <div className="text-[11px] text-[#8fa4c4] bg-[#0d1424] rounded px-2.5 py-1.5 border border-[#243252]">
                    Trang bị Sử Thi (1 lỗ) hoặc Huyền Thoại / Thần Thoại (2 lỗ) mới có lỗ Khảm Cổ Ngữ. Hãy Thăng Phẩm hoặc chọn món Sử Thi+.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <ChoiceGrid label="Chọn Cổ Ngữ để khảm" value={effectivePickRune} onChange={setSocketPickRune}
                      options={ALL_RUNE_IDS.map((value) => ({ value, label: `${RUNES[value].shortTag} ×${ownedRunes[value] ?? 0}`, description: RUNES[value].descriptionVi, disabled: !(ownedRunes[value] ?? 0), icon: <span style={{ color: RUNES[value].colorHex }}>✦</span> }))} />

                    <div className="relative grid grid-cols-2 items-start gap-2">
                      {activeRuneWord && <span aria-hidden="true" className="pointer-events-none absolute left-1/4 right-1/4 top-5 h-0.5 bg-[#fde047] shadow-[0_0_10px_#fde047]" />}
                      {itemSockets.map((sockRuneId, idx) => {
                        const rDef = sockRuneId ? RUNES[sockRuneId] : null;
                        return (
                          <div
                            key={idx}
                            className="relative flex min-w-0 flex-col items-center gap-1.5 text-center"
                          >
                            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full border-2 bg-[#15182e] text-xl"
                              style={{ borderColor: rDef?.colorHex ?? '#475569', color: rDef?.colorHex ?? '#64748b' }}>
                              {rDef ? '✦' : '○'}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[10px] text-[#8fa4c4] font-semibold">
                                Lỗ Cổ Ngữ #{idx + 1}
                              </div>
                              {rDef ? (
                                <>
                                  <div
                                    className="text-xs font-extrabold truncate"
                                    style={{ color: rDef.colorHex }}
                                  >
                                    {rDef.nameVi}
                                  </div>
                                  <div className="text-[10px] text-[#cbd8ed] truncate">
                                    {rDef.descriptionVi}
                                  </div>
                                </>
                              ) : (
                                <div className="text-xs text-[#64748b] italic">Lỗ trống</div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {rDef ? (
                                <button
                                  type="button"
                                  onClick={() => onUnsocketRune(item.uid, idx)}
                                  className="min-h-10 px-2.5 py-1.5 rounded bg-[#243252] hover:bg-[#324670] text-[11px] font-bold text-[#fde047] cursor-pointer"
                                >
                                  Tháo
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={availableRuneIds.length === 0}
                                  onClick={() => onSocketRune(item.uid, idx, effectivePickRune)}
                                  className={`min-h-10 px-2.5 py-1.5 rounded text-[11px] font-extrabold cursor-pointer ${
                                    availableRuneIds.length > 0
                                      ? 'bg-[#a855f7] hover:bg-[#c084fc] text-white'
                                      : 'bg-[#1a2236] text-[#6f82a3] cursor-not-allowed'
                                  }`}
                                >
                                  Khảm
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="text-xs text-[#c4b5fd]"><KeywordTooltip keyword="Từ Ngữ Cổ Ngữ" /></div>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {evaluateRuneWordMatches(ownedRunes, itemSockets).map((word) => (
                    <li key={word.id} className={`rounded border p-1.5 text-[10px] ${word.ready ? 'border-[#86efac] bg-[#132924] text-[#bbf7d0]' : 'border-[#2c3b5e] text-[#cbd8ed]'}`}>
                      <strong>{word.ready ? '✓ ' : ''}{word.nameVi}</strong>
                      <span className="block">{word.pair.map((rune) => RUNES[rune].shortTag).join(' + ')}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Doc 02 §2.2B: Deterministic Tempering (5 Manuals, Max 5 Charges + 1x Restore Stone) */}
              <div className="space-y-2 pt-2 border-t border-[#263250]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold text-[#38bdf8] uppercase tracking-wide">
                    <KeywordTooltip keyword="Tôi Luyện" /> Định Hướng
                  </div>
                  {isEpicPlus && (
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        temperRemaining > 0 ? 'text-[#67e8f9]' : 'text-[#fda4af]'
                      }`}
                    >
                      Lượt còn lại: {temperRemaining}/{MAX_TEMPER_CHARGES}
                      {item.temperRestored ? ' (Đã phục hồi)' : ''}
                    </span>
                  )}
                </div>

                {!isEpicPlus ? (
                  <div className="text-[11px] text-[#8fa4c4] bg-[#0d1424] rounded px-2.5 py-1.5 border border-[#243252]">
                    Chỉ trang bị Sử Thi trở lên mới có thể Tôi Luyện Định Hướng theo Bí Kíp.
                  </div>
                ) : (
                  <div className="bg-[#0d1424] border border-[#243252] rounded-lg p-2.5 space-y-2">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <ChoiceGrid label="Chọn Bí Kíp Tôi Luyện" value={selectedTemperRecipe} onChange={setSelectedTemperRecipe}
                        options={ALL_TEMPER_RECIPE_IDS.map((value) => ({ value, label: TEMPER_RECIPES[value].nameVi, description: TEMPER_RECIPES[value].descriptionVi, icon: <span style={{ color: TEMPER_RECIPES[value].colorHex }}>◆</span> }))} />
                      <button
                        type="button"
                        disabled={!canTemperEquipment(item)}
                        onClick={() => onTemperItem(item.uid, selectedTemperRecipe)}
                        className={`min-h-10 px-3 py-1.5 rounded-lg text-xs font-extrabold shrink-0 whitespace-nowrap cursor-pointer ${
                          canTemperEquipment(item) &&
                          save.player.essence >= TEMPER_ESSENCE_COST &&
                          save.player.holyDust >= TEMPER_DUST_COST
                            ? 'bg-[#38bdf8] hover:bg-[#60cdfa] text-[#090d18]'
                            : 'bg-[#1a2236] text-[#6f82a3]'
                        }`}
                      >
                        Tôi Luyện ({TEMPER_ESSENCE_COST} TH · {TEMPER_DUST_COST} Bụi)
                      </button>
                    </div>
                    <div className="text-[10.5px] text-[#9cb0cf] leading-snug">
                      {TEMPER_RECIPES[selectedTemperRecipe].descriptionVi} (
                      {TEMPER_RECIPES[selectedTemperRecipe].pool
                        .map((p) => `${p.label.replace(' (Tôi Luyện)', '')} ${p.min}-${p.max}${p.isPercent ? '%' : ''}`)
                        .join(' / ')}
                      )
                    </div>
                    {canRestoreTemperCharges(item) && (
                      <button
                        type="button"
                        onClick={() => onRestoreTemper(item.uid)}
                        className={`w-full min-h-10 py-1 px-2.5 rounded text-[11px] font-extrabold cursor-pointer ${
                          restoreStones > 0
                            ? 'bg-[#173d2c] hover:bg-[#1f543c] text-[#4ade80] border border-[#4ade80]/50'
                            : 'bg-[#1a2236] text-[#8fa4c4]'
                        }`}
                      >
                        Dùng Tinh Thạch Phục Hồi (Còn: {restoreStones}) → Làm mới {MAX_TEMPER_CHARGES}/{MAX_TEMPER_CHARGES} lượt (1 lần/món)
                      </button>
                    )}
                  </div>
                )}
              </div>
              </>}

              {/* Engrave Element + Transfer Enhancement */}
              {tab === 'enhance' && <>
              <div className="space-y-2 pt-2 border-t border-[#263250]">
                <div className="flex items-center gap-2 min-w-0">
                  <ElementMaterialTile
                    element={engraveEl}
                    size="sm"
                    count={save.inventory.materials[engraveEl] ?? 0}
                  />
                  <ChoicePopover label="Chọn nguyên tố khắc ấn" value={engraveEl} onChange={setEngraveEl}
                    options={ELEMENT_LIST.map((el) => ({ value: el.id, label: el.name, icon: <ElementSvgIcon element={el.id} className="h-4 w-4 shrink-0" /> }))} className="flex-1" />
                  {item.engraving ? (
                    // Overwriting an existing engraving loses it: ask first
                    <ConfirmButton
                      onConfirm={() => onEngrave(item.uid, engraveEl)}
                      confirmLabel="Đè ấn cũ?"
                      className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer"
                      idleClassName={
                        (save.inventory.materials[engraveEl] ?? 0) >= 3
                          ? 'bg-[#173d2c] hover:bg-[#1f543c] text-[#4ade80] border border-[#4ade80]/50'
                          : 'bg-[#1a2236] text-[#6f82a3]'
                      }
                    >
                      Khắc Lại (3)
                    </ConfirmButton>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEngrave(item.uid, engraveEl)}
                      className={`min-h-[44px] px-3 py-1.5 rounded text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer ${
                        (save.inventory.materials[engraveEl] ?? 0) >= 3
                          ? 'bg-[#173d2c] hover:bg-[#1f543c] text-[#4ade80] border border-[#4ade80]/50'
                          : 'bg-[#1a2236] text-[#6f82a3]'
                      }`}
                    >
                      Khắc Ấn (3)
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 min-w-0">
                  <ChoicePopover label="Chọn trang bị nguồn chuyển cường hóa" value={transferSourceUid} onChange={setTransferSourceUid}
                    options={[{ value: '', label: 'Chọn trang bị nguồn' }, ...transferCandidates.map((item) => ({ value: item.uid, label: `${item.name} +${item.enhanceLevel}` }))]} className="flex-1" />
                  <button
                    type="button"
                    disabled={!transferSourceUid}
                    onClick={() => {
                      if (transferSourceUid) {
                        onTransferEnhance(transferSourceUid, item.uid);
                        setTransferSourceUid('');
                      }
                    }}
                    className={`min-h-10 px-3 py-1.5 rounded text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer ${
                      transferSourceUid
                        ? 'bg-[#362814] hover:bg-[#4a361a] text-[#fde047] border border-[#fde047]/50'
                        : 'bg-[#1a2236] text-[#6f82a3] cursor-not-allowed'
                    }`}
                  >
                    Chuyển 75%
                  </button>
                </div>
              </div>

              {/* Dismantle Bar (GDD §8.5) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#263250] text-xs">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#9cb0cf] tabular-nums">
                  <span>Tháo dỡ thu hồi:</span>
                  <strong className="inline-flex items-center gap-1 text-[#fde047]">
                    <CurrencyIcon currency="essence" size="xs" />+{dismantleYield.essence} TH
                  </strong>
                  <span aria-hidden="true">·</span>
                  <strong className="inline-flex items-center gap-1 text-[#f5d0fe]">
                    <CurrencyIcon currency="holyDust" size="xs" />+{dismantleYield.holyDust} Bụi
                  </strong>
                  {dismantleYield.materialElement && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#4ade80] font-semibold">
                        <ElementMaterialTile element={dismantleYield.materialElement} size="xs" />
                        +{dismantleYield.materialAmount} {ELEMENTS[dismantleYield.materialElement].materialName}
                      </span>
                    </>
                  )}
                </div>
                <ConfirmButton
                  disabled={isItemEquipped || Boolean(item.locked)}
                  onConfirm={() => onDismantleItem(item.uid)}
                  confirmLabel="Chắc chắn tháo dỡ?"
                  className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer"
                  idleClassName={
                    isItemEquipped || item.locked
                      ? 'bg-[#1a2236] text-[#6f82a3] cursor-not-allowed'
                      : 'bg-[#361520] hover:bg-[#4e1d2e] text-[#fda4af] border border-[#f43f5e]/50'
                  }
                >
                  {isItemEquipped
                    ? 'Đang Đeo (Không thể tháo)'
                    : item.locked
                      ? 'Đã Khóa (Không thể tháo)'
                      : 'Tháo Dỡ Trang Bị'}
                </ConfirmButton>
              </div>
              </>}
            </div>
          )}
          {tab !== 'craft' && !item && <p className="p-2 text-xs text-[#a9bbd6] sm:col-span-7">Không có trang bị phù hợp.</p>}
        </div>
        )}
      </div>
    </div>
  );
};

export const InventoryRelicPanel: React.FC<{
  save: SaveGame;
  stats: ComputedPlayerStats;
  inDungeon?: boolean;
  onEquipItem: (uid: string) => void;
  onDismantleItem: (uid: string) => void;
  onOpenArcaneChest: () => void;
  onUpgradeRelic: (relicId: string) => void;
  onAllocateAttribute?: (key: AttributeKey, amount: number) => void;
  onResetAttributes?: () => void;
  onToggleLockItem?: (uid: string) => void;
  onUpdateAutoSalvage?: (config: AutoSalvageConfig) => void;
  onOpenForge?: (uid: string) => void;
  showDevTools?: boolean;
  onClose: () => void;
}> = ({
  save,
  stats,
  inDungeon = false,
  onEquipItem,
  onDismantleItem,
  onOpenArcaneChest,
  onUpgradeRelic,
  onAllocateAttribute,
  onResetAttributes,
  onToggleLockItem,
  onUpdateAutoSalvage,
  onOpenForge,
  showDevTools = false,
  onClose,
}) => {
  const [tab, setTab] = useState<'gear' | 'relics' | 'items'>('gear');
  const inventoryDialogRef = useRef<HTMLDivElement>(null);
  const [selectedInventoryUid, setSelectedInventoryUid] = useState<string | null>(null);
  const [salvageExpanded, setSalvageExpanded] = useState(false);
  const autoSalvage = save.settings.autoSalvage ?? DEFAULT_AUTO_SALVAGE_CONFIG;
  const showSalvage = showDevTools || save.settings.showAllSystems || autoSalvage.enabled || computeUiUnlockStage(save).autoSalvage;
  const bagCount = save.inventory.items.length;
  const bagFull = bagCount >= MAX_INVENTORY_CAPACITY;
  const totalMaterialsCount = ELEMENT_LIST.reduce(
    (sum, el) => sum + (save.inventory.materials[el.id] ?? 0),
    0,
  );
  const attrs = save.player.attributes ?? DEFAULT_PLAYER_ATTRIBUTES;
  const totalAttrPts = totalAttributePointsForLevel(save.player.level);
  const spentAttrPts = spentAttributePoints(attrs);
  const freeAttrPts = Math.max(0, totalAttrPts - spentAttrPts);
  const expReq = expRequiredForLevel(save.player.level);
  const expPct = Math.min(100, Math.round((save.player.exp / Math.max(1, expReq)) * 100));
  const unlockedSlots = getUnlockedSpellSlots(save.player.level);
  const nextSlotUnlock = getNextSpellSlotUnlock(save.player.level);
  useEffect(() => {
    if (!inDungeon) return;
    const previous = document.activeElement;
    inventoryDialogRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [inDungeon]);

  return (
    <div className={inDungeon ? PANEL_COMBAT_OVERLAY_CLASS : PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Nhân Vật, Chỉ Số và Trang Bị"
        aria-modal={inDungeon || undefined}
        ref={inventoryDialogRef}
        tabIndex={inDungeon ? -1 : undefined}
        className={panelBoxClass('lg')}
      >
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#f8f2e2] truncate">
                {tab === 'gear'
                  ? `Pháp Sư Cấp ${save.player.level} · Túi Đồ (${bagCount}/${MAX_INVENTORY_CAPACITY})`
                  : tab === 'relics'
                    ? 'Điện Thờ Cổ Vật'
                    : 'Kho Vật Phẩm & Nguyên Liệu'}
              </h2>
              {inDungeon && (
                <div className="text-[10px] font-bold text-[#4ade80] truncate">
                  Cộng điểm & mặc đồ áp dụng ngay lập tức — không reset tiến trình tầng!
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="sm:hidden min-h-[34px] px-2.5 py-1 rounded bg-[#1b243d] text-xs font-bold text-[#e6b85c] shrink-0"
            >
              Đóng
            </button>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('gear')}
              className={`min-h-[34px] px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                tab === 'gear' ? 'bg-[#e6b85c] text-[#101522]' : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              <span>Chỉ Số & Đồ</span>
              {freeAttrPts > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#e11d48] text-white text-[9px] font-extrabold tabular-nums">
                  +{freeAttrPts}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('relics')}
              className={`min-h-[34px] px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'relics' ? 'bg-[#e6b85c] text-[#101522]' : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              Cổ Vật ({Object.keys(save.inventory.relics).length}/{RELICS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('items')}
              className={`min-h-[34px] px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'items' ? 'bg-[#e6b85c] text-[#101522]' : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              Vật Phẩm ({totalMaterialsCount})
            </button>
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="hidden sm:inline-flex min-h-[34px] items-center px-2.5 py-1 rounded bg-[#1b243d] hover:bg-[#263354] border border-[#e6b85c]/35 text-[11px] font-bold text-[#e6b85c] cursor-pointer shrink-0 whitespace-nowrap"
            >
              Đóng
            </button>
          </div>
        </div>

        {tab === 'gear' ? (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-4 phone:grid-cols-12 phone:overflow-hidden phone:min-h-0 phone:p-2.5">
            {/* Left RPG Attributes + 4-Group Stats & Active Sets */}
            <div className="md:col-span-5 phone:col-span-5 phone:overflow-y-auto phone:min-h-0 bg-[#121a2e] border border-[#2a3759] rounded-xl p-3 sm:p-3.5 space-y-2.5 text-xs tabular-nums">
              {/* Level & EXP Bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="text-[#e6b85c]">Cấp {save.player.level} · Tháp Cao Nhất: Tầng {save.progression.highestTowerFloor ?? 1}</span>
                  <span className="text-[#67e8f9]">{save.player.exp.toLocaleString()}/{expReq.toLocaleString()} EXP</span>
                </div>
                <div className="h-1.5 w-full bg-[#1a2235] rounded-full overflow-hidden">
                  <div className="h-full bg-[#e6b85c]" style={{ width: `${expPct}%` }} />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-[#9cb0cf]">
                  <span>
                    Ô Phép Đã Mở: <strong className="text-[#67e8f9]">{unlockedSlots}/{MAX_SPELL_SLOTS}</strong>
                  </span>
                  <span className="text-[#e6b85c]">
                    {nextSlotUnlock
                      ? `Cấp ${nextSlotUnlock.requiredLevel} mở Ô ${nextSlotUnlock.slotIndex + 1}`
                      : 'Tối đa 5/5 ô'}
                  </span>
                </div>
              </div>

              {/* Persistent RPG Attribute Allocation (INT / VIT / WIS / AGI) */}
              {onAllocateAttribute && (
                <div className="bg-[#0e1526] border border-[#314168] rounded-lg p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-extrabold text-[#fde047] uppercase tracking-wider">
                      Điểm Tiềm Năng: {freeAttrPts} / {totalAttrPts}
                    </div>
                    {onResetAttributes && spentAttrPts > 0 && (
                      <button
                        type="button"
                        onClick={onResetAttributes}
                        className="px-2 py-0.5 rounded bg-[#1b243d] hover:bg-[#273457] text-[10px] font-bold text-[#9cb0cf] hover:text-[#fde047] cursor-pointer"
                      >
                        Tẩy Điểm
                      </button>
                    )}
                  </div>

                  <div className="space-y-1">
                    {(['int', 'vit', 'wis', 'agi'] as AttributeKey[]).map((attrKey) => {
                      const meta = ATTRIBUTE_META[attrKey];
                      const val = attrs[attrKey] ?? 0;
                      return (
                        <div
                          key={attrKey}
                          className="flex items-center justify-between gap-1.5 bg-[#131c33] rounded px-2 py-1 border border-[#243252]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-[10px] font-black px-1 rounded bg-[#0a0f1c]"
                                style={{ color: meta.colorHex }}
                              >
                                {meta.code}
                              </span>
                              <span className="font-bold text-[#f4efe4] text-[11px]">{meta.name}</span>
                              <span className="font-extrabold text-[#fde047] text-xs">{val}</span>
                            </div>
                            <div className="text-[9.5px] text-[#8fa4c4] truncate">{meta.summary}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={freeAttrPts < 1}
                              onClick={() => onAllocateAttribute(attrKey, 1)}
                              className={`min-w-[30px] h-7 px-1.5 rounded text-[11px] font-extrabold cursor-pointer ${
                                freeAttrPts >= 1
                                  ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                                  : 'bg-[#1a2236] text-[#5e7091] cursor-not-allowed'
                              }`}
                            >
                              +1
                            </button>
                            {freeAttrPts >= 5 && (
                              <button
                                type="button"
                                onClick={() => onAllocateAttribute(attrKey, 5)}
                                className="min-w-[30px] h-7 px-1.5 rounded text-[10px] font-extrabold bg-[#38bdf8] hover:bg-[#60cdfa] text-[#0b0e17] cursor-pointer"
                              >
                                +5
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <div className="bg-[#0f1628] p-2 rounded border border-[#24304d]">
                  <div className="text-[10px] text-[#8fa4c4]">Tấn Công</div>
                  <div>Pháp Lực: <strong className="text-[#fde047]">{stats.spellPower}</strong></div>
                  <div>Chí Mạng: <strong>{Math.round(stats.critRate * 100)}%</strong> (×{stats.critDamage.toFixed(2)})</div>
                </div>
                <div className="bg-[#0f1628] p-2 rounded border border-[#24304d]">
                  <div className="text-[10px] text-[#8fa4c4]">Nguyên Tố</div>
                  <div>Phản Ứng: <strong className="text-[#c084fc]">+{Math.round(stats.reactionDamage * 100)}%</strong></div>
                  <div>Tam Nguyên: <strong className="text-[#fde047]">+{Math.round(stats.triReactionBonus * 100)}%</strong></div>
                </div>
                <div className="bg-[#0f1628] p-2 rounded border border-[#24304d]">
                  <div className="text-[10px] text-[#8fa4c4]">Sinh Tồn</div>
                  <div>HP: <strong className="text-[#fda4af]">{stats.maxHp}</strong></div>
                  <div>Mana: <strong className="text-[#7dd3fc]">{stats.maxMana}</strong> ({stats.manaRegen}/s)</div>
                </div>
                <div className="bg-[#0f1628] p-2 rounded border border-[#24304d]">
                  <div className="text-[10px] text-[#8fa4c4]">Cơ Động</div>
                  <div>Tốc Niệm: <strong>{Math.round(stats.castSpeed * 100)}%</strong> · CD -{Math.round(stats.cdr * 100)}%</div>
                  <div>Tốc Chạy: <strong className="text-[#4ade80]">+{Math.round((stats.moveSpeedBonus ?? 0) * 100)}%</strong></div>
                </div>
              </div>

              <div className="pt-1.5 border-t border-[#263250]">
                <div className="text-[11px] font-bold text-[#4ade80] mb-1">Hiệu Ứng Bộ Trang Bị</div>
                {stats.activeSets.length === 0 ? (
                  <div className="text-[#7b8eac]">Đeo 2 hoặc 4 món cùng bộ để kích hoạt thưởng bộ.</div>
                ) : (
                  stats.activeSets.map((s) => (
                    <div key={s.setId} className="mb-1 text-[#cbd8ed]">
                      <strong style={{ color: EQUIPMENT_SETS[s.setId].colorHex }}>
                        {EQUIPMENT_SETS[s.setId].name} ({s.count}/4):
                      </strong>{' '}
                      {s.bonusText}
                    </div>
                  ))
                )}
              </div>

              {((stats.activeRuneWords && stats.activeRuneWords.length > 0) ||
                (stats.activeUniquePowers && stats.activeUniquePowers.length > 0)) && (
                <div className="pt-1.5 border-t border-[#263250] space-y-1">
                  <div className="text-[11px] font-bold text-[#c084fc]">
                    Cổ Ngữ & Độc Bản Đang Kích Hoạt
                  </div>
                  {stats.activeRuneWords?.map((rw) => (
                    <div key={`${rw.itemUid}_${rw.id}`} className="text-[11px] text-[#e2ebf8]">
                      <strong className="text-[#fde047]">✦ {rw.nameVi}:</strong> {rw.descriptionVi}
                    </div>
                  ))}
                  {stats.activeUniquePowers?.map((pid) => {
                    const up = UNIQUE_POWERS[pid];
                    return up ? (
                      <div key={pid} className="text-[11px] text-[#e2ebf8]">
                        <strong style={{ color: up.colorHex }}>★ {up.nameVi}:</strong> {up.descriptionVi}
                      </div>
                    ) : null;
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={bagFull}
                onClick={onOpenArcaneChest}
                className={`w-full min-h-[44px] py-1.5 px-3 rounded-lg text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2.5 ${
                  !bagFull && save.player.essence >= ARCANE_CHEST_COST
                    ? 'bg-[#a855f7] hover:bg-[#c084fc] text-white'
                    : 'bg-[#1a2236] text-[#6f82a3]'
                }`}
              >
                <ArcaneChestArt size="xs" />
                <span>
                  {bagFull ? 'Túi Đồ Đã Đầy (40/40)' : `Mở Rương Cổ Ngữ (${ARCANE_CHEST_COST} Tinh Hoa)`}
                </span>
              </button>
            </div>

            {/* Right Equipped 4-Slot Loadout + Inventory Items */}
            <div className="md:col-span-7 phone:col-span-7 phone:overflow-y-auto phone:min-h-0 space-y-2.5">
              {/* 4-Slot Equipped Gear Loadout Showcase */}
              <div className="bg-[#101729] border border-[#2a3759] rounded-xl p-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#e6b85c] mb-2">
                  <span>Trang Bị Đang Mặc (4 Ô)</span>
                  <span className="text-[10.5px] font-normal text-[#9cb0cf]">
                    {Object.values(save.inventory.equipped).filter(Boolean).length}/4 ô kích hoạt
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['staff', 'robe', 'ring', 'core'] as EquipmentSlot[]).map((slot) => {
                    const equippedUid = save.inventory.equipped[slot];
                    const eqItem = save.inventory.items.find((x) => x.uid === equippedUid);
                    const rarity = eqItem ? RARITY_META[eqItem.rarity] : null;
                    return (
                      <button type="button"
                        key={slot}
                        disabled={!eqItem}
                        onClick={() => setSelectedInventoryUid(eqItem?.uid ?? null)}
                        aria-pressed={Boolean(eqItem && selectedInventoryUid === eqItem.uid)}
                        className="flex min-h-11 items-center gap-2.5 rounded-lg p-2 bg-[#141d34] border border-[#283656] min-w-0 text-left aria-pressed:border-[#e6b85c]"
                      >
                        <EquipmentIconFrame
                          slot={slot}
                          rarity={eqItem?.rarity ?? 'common'}
                          enhanceLevel={eqItem?.enhanceLevel ?? 0}
                          elementAccent={eqItem?.engraving?.element ?? eqItem?.elementBias}
                          setId={eqItem?.setId}
                          size="sm"
                          name={eqItem?.name}
                          empty={!eqItem}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1 text-[10px] text-[#8fa4c4] tabular-nums">
                            <span className="truncate">{SLOT_LABELS[slot]}</span>
                            {eqItem && (
                              <span className="text-[#fde047] font-bold shrink-0">
                                Lực {computeItemEffectivePower(eqItem)}
                              </span>
                            )}
                          </div>
                          {eqItem && rarity ? (
                            <div
                              className="text-xs font-bold truncate leading-snug mt-0.5"
                              style={{ color: rarity.colorHex }}
                            >
                              {eqItem.name}
                            </div>
                          ) : (
                            <div className="text-[11px] text-[#64748b] italic mt-0.5">Chưa trang bị</div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Doc 02 §2.3: Auto-Salvage Smart Loot Filter */}
              {onUpdateAutoSalvage && !showSalvage && (
                <p className="text-[11px] text-[#a9bbd6]">Tự động phân giải mở ở Cấp 4 hoặc khi túi có 8 món.</p>
              )}
              {onUpdateAutoSalvage && showSalvage && (
                <div className="bg-[#101729] border border-[#2a3759] rounded-xl p-2.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#67e8f9]">
                      Tự Động Phân Giải · {autoSalvage.enabled ? `Bật · ≤ ${RARITY_META[autoSalvage.maxRarity].label} · -${autoSalvage.minLevelDelta} cấp` : 'Tắt'}
                    </span>
                    <button
                      type="button"
                      aria-expanded={salvageExpanded}
                      onClick={() => setSalvageExpanded((value) => !value)}
                      className="min-h-10 px-3 rounded-lg text-[11px] font-extrabold bg-[#1b243d] text-[#9cb0cf] border border-[#2c3a5c]"
                    >
                      Cấu Hình {salvageExpanded ? '▴' : '▾'}
                    </button>
                  </div>

                  {salvageExpanded && (
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#1e2944]">
                      <button type="button" aria-pressed={autoSalvage.enabled}
                        onClick={() => onUpdateAutoSalvage({ ...autoSalvage, enabled: !autoSalvage.enabled })}
                        className="min-h-10 rounded border border-[#3d4d71] bg-[#142037] text-xs font-bold aria-pressed:text-[#86efac]">
                        {autoSalvage.enabled ? 'Tắt tự động' : 'Bật tự động'}
                      </button>
                      <select
                        aria-label="Phẩm chất tối đa tự động phân giải"
                        value={autoSalvage.maxRarity}
                        onChange={(e) =>
                          onUpdateAutoSalvage({
                            ...autoSalvage,
                            maxRarity: e.target.value as 'common' | 'rare',
                          })
                        }
                        className="bg-[#0c1120] border border-[#324166] rounded px-2 py-1 text-[11px] text-[#f4efe4]"
                      >
                        <option value="common">Tối đa: Thường</option>
                        <option value="rare">Tối đa: Lam</option>
                      </select>

                      <select
                        aria-label="Chênh lệch cấp tự động phân giải"
                        value={autoSalvage.minLevelDelta}
                        onChange={(e) =>
                          onUpdateAutoSalvage({
                            ...autoSalvage,
                            minLevelDelta: Number(e.target.value),
                          })
                        }
                        className="bg-[#0c1120] border border-[#324166] rounded px-2 py-1 text-[11px] text-[#f4efe4]"
                      >
                        <option value={5}>Thấp hơn ≥ 5 cấp</option>
                        <option value={3}>Thấp hơn ≥ 3 cấp</option>
                        <option value={0}>Mọi cấp (theo phẩm)</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAutoSalvage({
                            ...autoSalvage,
                            keepUpgrades: !autoSalvage.keepUpgrades,
                          })
                        }
                        className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                          autoSalvage.keepUpgrades
                            ? 'bg-[#173629] text-[#4ade80] border-[#4ade80]/50'
                            : 'bg-[#1b243d] text-[#9cb0cf] border-[#2c3a5c]'
                        }`}
                      >
                        {autoSalvage.keepUpgrades ? '✓ Giữ đồ mạnh hơn' : 'Không lọc lực chiến'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <EquipmentInventory
                inventory={save.inventory}
                selectedUid={selectedInventoryUid}
                onSelect={setSelectedInventoryUid}
                onEquip={onEquipItem}
                onDismantle={onDismantleItem}
                onToggleLock={onToggleLockItem}
                onOpenForge={onOpenForge}
              />
            </div>
          </div>
        ) : tab === 'relics' ? (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3 phone:grid-cols-2">
            {RELICS.map((r) => {
              const lvl = save.inventory.relics[r.id] ?? 0;
              const unlocked = lvl > 0;
              const cost = (lvl + 1) * 420;
              const rarityMeta = RARITY_META[r.rarity];
              const currentBonus = formatRelicBonusValue(r, unlocked ? lvl : 1);
              const nextBonus = unlocked ? formatRelicBonusValue(r, lvl + 1) : null;
              return (
                <div
                  key={r.id}
                  className={`rounded-xl p-3.5 sm:p-4 border flex flex-col justify-between gap-3 transition-colors ${
                    unlocked ? 'bg-[#141e35] border-[#c8a258]/65' : 'bg-[#101626] border-[#24304d]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <RelicIconFrame
                      relicId={r.id}
                      rarity={r.rarity}
                      level={lvl}
                      size="lg"
                      name={r.name}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold tabular-nums">
                        <span style={{ color: rarityMeta.colorHex }}>{rarityMeta.label}</span>
                        <span className={unlocked ? 'text-[#fde047] font-bold' : 'text-[#8fa4c4]'}>
                          {unlocked ? `Cấp ${lvl}` : 'Chưa mở khóa'}
                        </span>
                      </div>
                      <h3
                        className="font-display font-bold text-sm sm:text-[15px] mt-0.5 truncate"
                        style={{ color: unlocked ? r.colorHex : '#dbe5f5' }}
                      >
                        {r.name}
                      </h3>
                      <p className="text-xs text-[#b8c8e2] mt-1 leading-relaxed">{r.description}</p>
                      <div className="mt-1.5 text-[11px] font-semibold tabular-nums text-[#67e8f9]">
                        {unlocked ? (
                          <span>
                            Hiện tại: {currentBonus}
                            {nextBonus && (
                              <span className="text-[#9cb0cf]"> · Cấp {lvl + 1}: {nextBonus}</span>
                            )}
                          </span>
                        ) : (
                          <span className="text-[#9cb0cf]">Mở khóa Cấp 1: {currentBonus}</span>
                        )}
                      </div>
                      {r.uniquePowerId && UNIQUE_POWERS[r.uniquePowerId] && (
                        <div className="mt-1.5 rounded bg-[#0c1222] border border-[#2a385c] px-2 py-1 text-[10.5px]">
                          <strong style={{ color: UNIQUE_POWERS[r.uniquePowerId].colorHex }}>
                            ★ Độc Bản · {UNIQUE_POWERS[r.uniquePowerId].nameVi}:
                          </strong>{' '}
                          <span className="text-[#cbd8ed]">
                            {UNIQUE_POWERS[r.uniquePowerId].descriptionVi}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpgradeRelic(r.id)}
                    className={`w-full min-h-[44px] py-2 rounded-lg text-xs font-extrabold cursor-pointer tabular-nums inline-flex items-center justify-center gap-1.5 ${
                      save.player.essence >= cost
                        ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                        : 'bg-[#1a2236] text-[#6f82a3]'
                    }`}
                  >
                    <span>
                      {unlocked
                        ? `Nâng Cấp · ${cost.toLocaleString()}`
                        : `Khai Mở Cổ Vật · ${cost.toLocaleString()}`}
                    </span>
                    <CurrencyIcon currency="essence" size="xs" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
            {/* Section 1: Core Currencies & Arcane Chest */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.16em] text-[#e6b85c] font-bold">
                    Tiền Tệ & Kho Báu Thánh Điện
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#f8f2e2]">
                    Tài Nguyên Cường Hóa & Rương Cổ Ngữ
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 phone:grid-cols-2">
                {CURRENCY_LIST.map((cur) => {
                  const amount =
                    cur.id === 'essence'
                      ? save.player.essence
                      : cur.id === 'holyDust'
                        ? save.player.holyDust
                        : save.player.astralShards;
                  return (
                    <div
                      key={cur.id}
                      className="rounded-xl p-3.5 bg-[#131c33] border border-[#2a385b] flex items-start gap-3.5"
                    >
                      <CurrencyIcon currency={cur.id} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <h4
                            className="font-display font-bold text-sm truncate"
                            style={{ color: cur.colorHex }}
                          >
                            {cur.name}
                          </h4>
                          <span
                            className="font-display text-base font-extrabold tabular-nums shrink-0"
                            style={{ color: cur.colorHex }}
                          >
                            {amount.toLocaleString()}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#cbd8ed] mt-1 leading-snug">{cur.description}</p>
                        <div className="text-[10.5px] text-[#8fa4c4] mt-1.5">{cur.usageHint}</div>
                      </div>
                    </div>
                  );
                })}

                {/* Arcane Chest Consumable Card */}
                <div className="rounded-xl p-3.5 bg-[#171c36] border border-[#a855f7]/60 flex items-start gap-3.5">
                  <ArcaneChestArt size="lg" />
                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-display font-bold text-sm text-[#e9d5ff] truncate">
                          Rương Cổ Ngữ Huyền Bí
                        </h4>
                        <span className="text-[11px] font-bold text-[#fde047] tabular-nums shrink-0">
                          {ARCANE_CHEST_COST} Tinh Hoa
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#cbd8ed] mt-1 leading-snug">
                        Khai mở ngay 1 trang bị ngẫu nhiên theo Cấp {save.player.level}, có tỷ lệ xuất hiện Sử Thi & Huyền Thoại.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={bagFull}
                      onClick={onOpenArcaneChest}
                      className={`w-full min-h-[38px] py-1.5 px-3 rounded-lg text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        !bagFull && save.player.essence >= ARCANE_CHEST_COST
                          ? 'bg-[#a855f7] hover:bg-[#c084fc] text-white'
                          : 'bg-[#1a2236] text-[#6f82a3]'
                      }`}
                    >
                      {bagFull ? (
                        'Túi Đồ Đã Đầy (40/40)'
                      ) : (
                        <>
                          <span>Mở Rương Ngay · {ARCANE_CHEST_COST}</span>
                          <CurrencyIcon currency="essence" size="xs" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Spell Tomes & Elemental Breakthrough Cores */}
            {(() => {
              const coresMap = getPlayerBreakthroughCores(save);
              const tomesMap = getPlayerSpellTomes(save);
              const totalCores = Object.values(coresMap).reduce((s, n) => s + (n ?? 0), 0);
              const totalTomes = Object.values(tomesMap).reduce((s, n) => s + (n ?? 0), 0);
              return (
                <>
                  <div className="pt-2 border-t border-[#263250]">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
                      <div>
                        <div className="text-[10px] uppercase tracking-[0.16em] text-[#2dd4bf] font-bold">
                          Cổ Thư Phép Chiến Thuật · 3 Hệ Vai Trò
                        </div>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#f8f2e2]">
                          Cổ Thư Lĩnh Hội Phép Phụ Trợ, Khống Chế & Môi Trường
                        </h3>
                      </div>
                      <span className="text-[11px] text-[#9cb0cf] tabular-nums">
                        Tổng sở hữu: <strong className="text-[#5eead4]">{totalTomes}</strong> cổ thư
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 phone:grid-cols-3">
                      {SPELL_TOME_TYPES.map((tType) => {
                        const meta = SPELL_TOME_META[tType];
                        const qty = tomesMap[tType] ?? 0;
                        return (
                          <div
                            key={tType}
                            className={`rounded-xl p-3 border space-y-1 ${
                              qty > 0
                                ? 'bg-[#142038] border-[#2dd4bf]/55'
                                : 'bg-[#101729] border-[#24304d]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="font-display font-bold text-xs sm:text-sm truncate"
                                style={{ color: meta.colorHex }}
                              >
                                {meta.name}
                              </span>
                              <span
                                className={`text-sm font-extrabold tabular-nums shrink-0 ${
                                  qty > 0 ? 'text-[#4ade80]' : 'text-[#64748b]'
                                }`}
                              >
                                ×{qty}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#cbd8ed] leading-snug">{meta.description}</p>
                            <div className="text-[10px] text-[#8fa4c4]">{meta.dropHint}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#263250]">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
                      <div>
                        <div className="text-[10px] uppercase tracking-[0.16em] text-[#fde047] font-bold">
                          Lõi Đột Phá Nguyên Tố · 9 Hệ Phái
                        </div>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#f8f2e2]">
                          Vật Phẩm Khai Mở Thiên Phú Tầng 4 & Tầng 5
                        </h3>
                      </div>
                      <span className="text-[11px] text-[#9cb0cf] tabular-nums">
                        Tổng sở hữu: <strong className="text-[#fde047]">{totalCores}</strong> lõi đột phá · Rơi từ Boss/Tinh Anh & Điều Chế Lò Rèn
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 phone:grid-cols-3">
                      {ELEMENT_LIST.map((el) => {
                        const qty = coresMap[el.id] ?? 0;
                        const coreMeta = BREAKTHROUGH_CORE_META[el.id];
                        return (
                          <div
                            key={el.id}
                            className={`rounded-xl p-3 border flex items-center gap-3 ${
                              qty > 0
                                ? 'bg-[#1a1f36] border-[#e6b85c]/60'
                                : 'bg-[#101729] border-[#24304d]'
                            }`}
                          >
                            <div
                              className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                              style={{
                                borderColor: `${el.colorHex}88`,
                                backgroundColor: '#0c1222',
                              }}
                            >
                              <ElementSvgIcon element={el.id} className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className="font-display font-bold text-xs sm:text-sm truncate"
                                  style={{ color: el.colorHex }}
                                >
                                  {coreMeta.name}
                                </span>
                                <span
                                  className={`text-xs font-extrabold tabular-nums shrink-0 ${
                                    qty > 0 ? 'text-[#fde047]' : 'text-[#64748b]'
                                  }`}
                                >
                                  ×{qty}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-[#b4c5e0] truncate mt-0.5">
                                Mở nhánh Đột Phá hệ {el.name}
                              </div>
                              <div className="text-[10px] text-[#8fa4c4] truncate mt-0.5">
                                {qty > 0 ? 'Sẵn sàng khai mở Đột Phá Tầng 4' : 'Săn Boss / Điều Chế Lò Rèn'}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Section 2.5: Runes & Forging Tools (Doc 02) */}
            <div className="pt-2 border-t border-[#263250] space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.16em] text-[#c084fc] font-bold">
                    Cổ Ngữ & Dụng Cụ Chế Tác · Itemization 2.0
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#f8f2e2]">
                    Kho Cổ Ngữ, Búa Đục Lỗ & Tinh Thạch Phục Hồi
                  </h3>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#cbd8ed] tabular-nums">
                  <span>
                    Búa Cổ Ngữ: <strong className="text-[#c084fc]">×{save.inventory.runeHammers ?? 0}</strong>
                  </span>
                  <span>
                    Tinh Thạch Phục Hồi: <strong className="text-[#4ade80]">×{save.inventory.restoreStones ?? 0}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {ALL_RUNE_IDS.map((rid) => {
                  const r = RUNES[rid];
                  const qty = save.inventory.runes?.[rid] ?? 0;
                  return (
                    <div
                      key={rid}
                      className={`rounded-lg p-2.5 border ${
                        qty > 0
                          ? 'bg-[#141f38] border-[#7c3aed]/55'
                          : 'bg-[#101729] border-[#24304d] opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold truncate" style={{ color: r.colorHex }}>
                          {r.nameVi}
                        </span>
                        <span
                          className={`text-xs font-extrabold tabular-nums ${
                            qty > 0 ? 'text-[#4ade80]' : 'text-[#64748b]'
                          }`}
                        >
                          ×{qty}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#b4c5e0] mt-0.5 leading-snug">{r.descriptionVi}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 3: 9 Elemental Crafting Materials */}
            <div className="pt-2 border-t border-[#263250]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.16em] text-[#67e8f9] font-bold">
                    Kho Tinh Thể Nguyên Tố · 9 Hệ Phái
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#f8f2e2]">
                    Nguyên Liệu Khắc Ấn, Thiên Phú & Phép Thuật
                  </h3>
                </div>
                <span className="text-[11px] text-[#9cb0cf] tabular-nums">
                  Tổng sở hữu: <strong className="text-[#4ade80]">{totalMaterialsCount}</strong> tinh thể · Cần 3 tinh thể mỗi lần Khắc Ấn
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 phone:grid-cols-3">
                {ELEMENT_LIST.map((el) => {
                  const qty = save.inventory.materials[el.id] ?? 0;
                  const matMeta = getMaterialAsset(el.id);
                  return (
                    <div
                      key={el.id}
                      className={`rounded-xl p-3 border flex items-center gap-3 ${
                        qty >= 3
                          ? 'bg-[#141f38] border-[#38507d]'
                          : 'bg-[#101729] border-[#24304d]'
                      }`}
                    >
                      <ElementMaterialTile element={el.id} size="md" count={qty} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="font-display font-bold text-xs sm:text-sm truncate"
                            style={{ color: el.colorHex }}
                          >
                            {matMeta.materialName}
                          </span>
                          <span
                            className={`text-xs font-extrabold tabular-nums shrink-0 ${
                              qty >= 3 ? 'text-[#4ade80]' : qty > 0 ? 'text-[#e2ebf8]' : 'text-[#64748b]'
                            }`}
                          >
                            ×{qty}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-[#b4c5e0] truncate mt-0.5">
                          Hệ {el.name} · {el.identity}
                        </div>
                        <div className="text-[10px] text-[#8fa4c4] truncate mt-0.5">
                          {qty >= 3 ? 'Đủ nguyên liệu Khắc Ấn (+ST hệ)' : `Cần thêm ${3 - qty} để Khắc Ấn`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const STRATEGY_LABELS: { id: AutoBattleStrategy; label: string }[] = [
  { id: 'max_dps', label: 'Tối Đa DPS' },
  { id: 'reaction_first', label: 'Ưu Tiên Phản Ứng' },
  { id: 'mana_efficient', label: 'Tiết Kiệm Mana' },
  { id: 'survival', label: 'Sinh Tồn / Hộ Thuẫn' },
  { id: 'boss_break', label: 'Phá Giáp Boss' },
];

export function ArcaneChestReveal({ item, equipped, onEquip, onClose }: {
  item: EquipmentItem;
  equipped?: EquipmentItem;
  onEquip: () => void;
  onClose: () => void;
}) {
  const { colorHex, label } = RARITY_META[item.rarity];
  const upgrade = !equipped || computeItemEffectivePower(item) > computeItemEffectivePower(equipped);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#060913]/80 p-3">
      <div role="dialog" aria-modal="true" aria-label="Rương Cổ Ngữ đã mở"
        className="animate-craft-milestone w-full max-w-sm rounded-2xl border-2 bg-[#11192d] p-4 shadow-2xl"
        style={{ borderColor: colorHex }}
        onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
        <div className="flex items-center gap-3">
          <EquipmentIconFrame slot={item.slot} rarity={item.rarity} name={item.name} setId={item.setId}
            elementAccent={item.elementBias} size="lg" />
          <div className="min-w-0">
            <p className="text-xs font-bold" style={{ color: colorHex }}>{label}</p>
            <h2 className="text-sm font-extrabold text-[#f4efe4]">{item.name}</h2>
            <p className="text-xs text-[#cbd8ed]">Lực {computeItemEffectivePower(item)} {upgrade && <strong className="text-[#86efac]">▲</strong>}</p>
          </div>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" autoFocus onClick={onClose}
            className="min-h-11 rounded-lg border border-[#516480] px-3 text-xs font-bold text-[#dae7f8]">Đóng</button>
          <button type="button" onClick={onEquip}
            className="min-h-11 rounded-lg bg-[#e6b85c] px-3 text-xs font-bold text-[#101522]">Trang Bị Ngay</button>
        </div>
      </div>
    </div>
  );
}

export const SettingsSavePanel: React.FC<{
  save: SaveGame;
  /** Shows the R&D balance simulator (dev builds or ?dev=1 only, GDD §14.4). */
  showDevTools: boolean;
  onChangeQuality: (q: AnimationQuality) => void;
  onChangeSfxVolume: (vol: number) => void;
  onToggleScreenShake: () => void;
  onChangeInterfaceSettings: (settings: Partial<Pick<SaveGame['settings'],
    'hudScale' | 'showReactionHints' | 'autoHideJoystickOnKeyboard' | 'showAllSystems'>>) => void;
  onExportJson: () => void;
  onImportJson: (text: string) => string | null;
  onResetSave: () => void;
  onClose: () => void;
}> = ({
  save,
  showDevTools,
  onChangeQuality,
  onChangeSfxVolume,
  onToggleScreenShake,
  onChangeInterfaceSettings,
  onExportJson,
  onImportJson,
  onResetSave,
  onClose,
}) => {
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [simTarget, setSimTarget] = useState<'boss_aetherion' | 'boss_ignis'>('boss_aetherion');
  const [simResults, setSimResults] = useState<
    { strategyLabel: string; report: HeadlessSimResult }[] | null
  >(null);

  const handleRunBalanceSim = () => {
    const stats = computePlayerStats(save);
    const areaId = simTarget === 'boss_ignis' ? 'inferno_abyss' : 'origin_plains';
    const rows = STRATEGY_LABELS.map((st, idx) => ({
      strategyLabel: st.label,
      report: runHeadlessBattle(
        {
          mode: 'boss',
          areaId,
          bossId: simTarget,
          seed: 2026 + idx * 17,
          playerLevel: save.player.level,
          playerStats: stats,
          progression: getCombatProgression(save),
          equippedSpellIds: save.magic.equippedSpells,
          spellMastery: save.magic.spellMastery,
          autoEnabled: true,
          strategy: st.id,
        },
        120,
        0.05,
      ),
    }));
    setSimResults(rows);
  };

  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Cài Đặt và Lưu Trữ Ngoại Tuyến"
        className={panelBoxClass('md')}
      >
        <div className={`flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#f8f2e2] truncate">
            Cài Đặt · Trợ Năng · Lưu Trữ & R&D
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={PANEL_CLOSE_BUTTON_CLASS}
          >
            Đóng
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 text-xs">
          {/* Animation Quality Scaling */}
          <div>
            <div className="font-bold text-[#e6b85c] mb-1.5">Animation Quality Scaling (Hiệu Ứng Phép 3D)</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'cinematic', label: 'Điện Ảnh (Đầy Đủ)' },
                  { id: 'balanced', label: 'Cân Bằng' },
                  { id: 'performance', label: 'Hiệu Năng Cao' },
                ] as const
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangeQuality(q.id)}
                  className={`py-2 rounded-lg font-bold border cursor-pointer ${
                    save.settings.animationQuality === q.id
                      ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
                      : 'bg-[#151e34] text-[#cbd8ed] border-[#2c3a5c]'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <section className="space-y-2 rounded-lg border border-[#283556] bg-[#121a2e] p-3" aria-label="Giao diện chiến đấu">
            <div className="font-bold text-[#e6b85c]">Kích thước điều khiển chiến đấu</div>
            <ChoiceGrid label="Kích thước HUD" value={save.settings.hudScale ?? 'normal'}
              onChange={(hudScale) => onChangeInterfaceSettings({ hudScale })}
              options={[{ value: 'compact', label: 'Gọn' }, { value: 'normal', label: 'Thường' }, { value: 'large', label: 'Lớn' }]} />
            <div className="grid gap-x-3 sm:grid-cols-2">
              {([
                ['showReactionHints', 'Gợi ý phản ứng trên nút phép', true],
                ['autoHideJoystickOnKeyboard', 'Làm mờ joystick khi dùng bàn phím', true],
                ['showAllSystems', 'Hiện tất cả hệ thống', false],
              ] as const).map(([key, label, defaultValue]) => (
                <label key={key} className="flex min-h-10 items-center gap-2 text-[#e2e8f0]">
                  <input type="checkbox" checked={save.settings[key] ?? defaultValue}
                    onChange={(event) => onChangeInterfaceSettings({ [key]: event.target.checked })} />
                  {label}
                </label>
              ))}
            </div>
          </section>
          {/* Accessibility & Audio Controls (GDD §12.5) */}
          <div className="pt-3 border-t border-[#263250] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#121a2e] border border-[#283556] rounded-lg p-3">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="sfx-volume-slider" className="font-bold text-[#e6b85c]">
                  Âm Lượng SFX
                </label>
                <span className="tabular-nums font-bold text-[#fde047]">
                  {Math.round((save.settings.sfxVolume ?? 0.85) * 100)}%
                </span>
              </div>
              <input
                id="sfx-volume-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round((save.settings.sfxVolume ?? 0.85) * 100)}
                onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                className="w-full accent-[#e6b85c] cursor-pointer"
              />
            </div>

            <div className="bg-[#121a2e] border border-[#283556] rounded-lg p-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-[#e6b85c]">Rung Màn Hình (Screen Shake)</div>
                <div className="text-[10px] text-[#9cb0cf]">Tắt để giảm chấn động thị giác khi nổ phản ứng</div>
              </div>
              <button
                type="button"
                onClick={onToggleScreenShake}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs shrink-0 cursor-pointer ${
                  save.settings.screenShake
                    ? 'bg-[#173d2c] text-[#4ade80] border border-[#4ade80]/50'
                    : 'bg-[#2a1a24] text-[#fda4af] border border-[#f43f5e]/50'
                }`}
              >
                {save.settings.screenShake ? 'Đang Bật' : 'Đã Tắt'}
              </button>
            </div>
          </div>

          {/* Built-In R&D Headless Combat Balance Simulator (GDD §14.4 & §15) — developer mode only */}
          {showDevTools && (
          <div className="pt-3 border-t border-[#263250] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-[#67e8f9]">
                  Mô Phỏng Cân Bằng R&D (Headless 5 Chiến Thuật Auto-AI)
                </div>
                <div className="text-[10px] text-[#9cb0cf]">
                  Chạy mô phỏng trực tiếp bộ build hiện tại qua cả 5 chiến thuật để đo DPS và tần suất phản ứng.
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Chọn Boss mô phỏng cân bằng"
                  value={simTarget}
                  onChange={(e) => setSimTarget(e.target.value as 'boss_aetherion' | 'boss_ignis')}
                  className="bg-[#0c1120] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                >
                  <option value="boss_aetherion">AETHERION (Cấp 1)</option>
                  <option value="boss_ignis">IGNIS (Cấp 12 · 3 Phase)</option>
                </select>
                <button
                  type="button"
                  onClick={handleRunBalanceSim}
                  className="px-3 py-1.5 rounded-lg bg-[#38bdf8] hover:bg-[#60cdfa] text-[#090d18] font-extrabold text-xs cursor-pointer whitespace-nowrap"
                >
                  Chạy Mô Phỏng
                </button>
              </div>
            </div>

            {simResults && (
              <div className="overflow-x-auto bg-[#0b101d] border border-[#2a3759] rounded-lg">
                <table className="w-full text-left text-[11px] tabular-nums">
                  <thead className="bg-[#141d33] text-[#e6b85c]">
                    <tr>
                      <th className="px-2.5 py-1.5">Chiến Thuật</th>
                      <th className="px-2.5 py-1.5">Kết Quả</th>
                      <th className="px-2.5 py-1.5">Thời Gian</th>
                      <th className="px-2.5 py-1.5">Tổng ST</th>
                      <th className="px-2.5 py-1.5">Phản Ứng</th>
                      <th className="px-2.5 py-1.5">Tam Nguyên</th>
                    </tr>
                  </thead>
                  <tbody>
                    {simResults.map((row) => (
                      <tr key={row.strategyLabel} className="border-t border-[#1e2944] text-[#cbd8ed]">
                        <td className="px-2.5 py-1.5 font-bold text-[#f4efe4]">{row.strategyLabel}</td>
                        <td
                          className={`px-2.5 py-1.5 font-bold ${
                            row.report.victory ? 'text-[#4ade80]' : 'text-[#fb7185]'
                          }`}
                        >
                          {row.report.victory ? 'Thắng' : 'Thua'}
                        </td>
                        <td className="px-2.5 py-1.5">{row.report.duration.toFixed(1)}s</td>
                        <td className="px-2.5 py-1.5 text-[#fde047]">{row.report.totalDamage.toLocaleString()}</td>
                        <td className="px-2.5 py-1.5">{row.report.reactionsTriggered}</td>
                        <td className="px-2.5 py-1.5 text-[#c084fc]">{row.report.triReactionsTriggered}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}

          {/* Export / Import Save JSON */}
          <div className="pt-3 border-t border-[#263250] space-y-2">
            <div className="font-bold text-[#e6b85c]">Xuất / Nhập File Save JSON</div>
            <button
              type="button"
              onClick={() => {
                onExportJson();
                setFeedback('Đã tải xuống tệp sao lưu elemental-saga-save.json.');
              }}
              className="w-full py-2.5 rounded-lg bg-[#1c2947] hover:bg-[#25365e] text-[#67e8f9] font-bold border border-[#38bdf8]/50 cursor-pointer"
            >
              Xuất Save Game (.JSON)
            </button>

            {/* File picker is far easier than pasting JSON on a phone */}
            <label className="w-full min-h-[44px] py-2.5 rounded-lg bg-[#1d3b2d] hover:bg-[#254d3a] text-[#4ade80] font-bold border border-[#4ade80]/40 cursor-pointer flex items-center justify-center">
              Chọn Tệp Save (.json) Để Nhập
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  void file.text().then((text) => {
                    const err = onImportJson(text);
                    setFeedback(err ?? 'Nhập Save Game thành công! Bản cũ đã được sao lưu.');
                  });
                }}
              />
            </label>

            <textarea
              aria-label="Dán nội dung JSON Save Game"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Dán nội dung JSON tệp lưu vào đây để khôi phục..."
              rows={2}
              className="w-full bg-[#0b101d] border border-[#2c3a5c] rounded-lg p-2 text-[11px] text-[#cbd8ed]"
            />
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={() => {
                const err = onImportJson(importText);
                setFeedback(err ?? 'Nhập Save Game thành công!');
                if (!err) setImportText('');
              }}
              className="w-full py-2 rounded-lg bg-[#1d3b2d] hover:bg-[#254d3a] text-[#4ade80] font-bold border border-[#4ade80]/40 disabled:opacity-50 cursor-pointer"
            >
              Nhập Save Từ JSON
            </button>
            {feedback && <div className="text-[#fde047] font-semibold">{feedback}</div>}
          </div>

          <div className="pt-3 border-t border-[#263250] flex items-center justify-between">
            <span className="text-[#9cb0cf]">Xóa toàn bộ tiến trình hiện tại và bắt đầu lại:</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3 py-1.5 rounded bg-[#361520] hover:bg-[#4a1c2b] text-[#fda4af] font-bold cursor-pointer"
              >
                Xóa Tiến Trình
              </button>
            ) : (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 rounded bg-[#e11d48] text-white font-bold cursor-pointer"
                >
                  Xác Nhận Xóa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded bg-[#1b243d] text-[#cbd8ed] font-bold cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
