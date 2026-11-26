import React, { useState } from 'react';
import { ELEMENT_LIST, ELEMENTS } from '../../content/elements';
import { EQUIPMENT_SETS, RARITY_META, RELICS, SLOT_LABELS } from '../../content/equipment';
import {
  AnimationQuality,
  AttributeKey,
  AutoBattleStrategy,
  ComputedPlayerStats,
  ElementId,
  EquipmentSetId,
  EquipmentSlot,
  SaveGame,
  SpellTomeType,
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
import {
  ARCANE_CHEST_COST,
  MAX_ENHANCE_LEVEL,
  MAX_INVENTORY_CAPACITY,
  getDismantleYield,
  getEnhanceCost,
  getNextRarity,
  getReforgeCost,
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
import { ElementSvgIcon } from '../shared/ElementIcons';
import { ArcaneChestArt, EquipmentIconFrame, RelicIconFrame } from '../shared/ItemArtwork';
import { CurrencyIcon, ElementMaterialTile } from '../shared/SpellAndResourceArt';
import { PANEL_CLOSE_BUTTON_CLASS, PANEL_HEADER_PHONE, PANEL_OVERLAY_CLASS, panelBoxClass } from '../shared/panelLayout';

interface ForgePanelProps {
  save: SaveGame;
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
  onClose: () => void;
}

export const ForgePanel: React.FC<ForgePanelProps> = ({
  save,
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
  onClose,
}) => {
  const [selectedUid, setSelectedUid] = useState(save.inventory.items[0]?.uid ?? '');
  const [engraveEl, setEngraveEl] = useState<ElementId>('fire');
  const [craftSlot, setCraftSlot] = useState<EquipmentSlot>('staff');
  const [craftSet, setCraftSet] = useState<EquipmentSetId>('reaction');
  const [synthCoreEl, setSynthCoreEl] = useState<ElementId>(save.player.starterElement ?? 'fire');
  const [synthTomeType, setSynthTomeType] = useState<SpellTomeType>('support');
  const [synthTomeCrystalEl, setSynthTomeCrystalEl] = useState<ElementId>(save.player.starterElement ?? 'fire');
  const [transferSourceUid, setTransferSourceUid] = useState('');

  const playerCores = getPlayerBreakthroughCores(save);
  const playerTomes = getPlayerSpellTomes(save);
  const canSynthCore =
    save.player.essence >= SYNTH_CORE_RECIPE.essence &&
    save.player.holyDust >= SYNTH_CORE_RECIPE.holyDust &&
    (save.inventory.materials[synthCoreEl] ?? 0) >= SYNTH_CORE_RECIPE.materialCount;
  const canSynthTome =
    save.player.essence >= SYNTH_TOME_RECIPE.essence &&
    save.player.holyDust >= SYNTH_TOME_RECIPE.holyDust &&
    (save.inventory.materials[synthTomeCrystalEl] ?? 0) >= SYNTH_TOME_RECIPE.materialCount;

  const item = save.inventory.items.find((i) => i.uid === selectedUid) ?? save.inventory.items[0];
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
              Cường Hóa · Tẩy Luyện · Khắc Ấn & Rương Cổ Ngữ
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

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 compact-h:grid-cols-12 compact-h:overflow-hidden compact-h:min-h-0 compact-h:p-2.5 phone:grid-cols-12 phone:overflow-hidden phone:min-h-0 phone:p-2.5">
          {/* Left item list + Arcane Chest + Targeted Crafting */}
          <div className="sm:col-span-5 compact-h:col-span-5 compact-h:overflow-y-auto compact-h:min-h-0 phone:col-span-5 phone:overflow-y-auto phone:min-h-0 space-y-3">
            <div className="space-y-1.5 max-h-60 sm:max-h-72 compact-h:max-h-none phone:max-h-none overflow-y-auto pr-1">
              {save.inventory.items.map((it) => {
                const rarity = RARITY_META[it.rarity];
                const equipped = Object.values(save.inventory.equipped).includes(it.uid);
                return (
                  <button
                    key={it.uid}
                    type="button"
                    onClick={() => setSelectedUid(it.uid)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer flex items-center gap-2.5 ${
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

            {/* Arcane Chest (60 Essence — GDD §8.7) */}
            <div className="bg-[#171d33] border border-[#a855f7]/55 rounded-xl p-2.5 flex items-center justify-between gap-2.5">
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
                <select
                  aria-label="Chọn loại trang bị chế tạo"
                  value={craftSlot}
                  onChange={(e) => setCraftSlot(e.target.value as EquipmentSlot)}
                  className="bg-[#0c1120] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                >
                  {(Object.keys(SLOT_LABELS) as EquipmentSlot[]).map((s) => (
                    <option key={s} value={s}>
                      {SLOT_LABELS[s]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Chọn bộ trang bị chế tạo"
                  value={craftSet}
                  onChange={(e) => setCraftSet(e.target.value as EquipmentSetId)}
                  className="bg-[#0c1120] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                >
                  {(Object.keys(EQUIPMENT_SETS) as EquipmentSetId[]).map((sid) => (
                    <option key={sid} value={sid}>
                      {EQUIPMENT_SETS[sid].name}
                    </option>
                  ))}
                </select>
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
                  <select
                    aria-label="Chọn hệ Lõi Đột Phá"
                    value={synthCoreEl}
                    onChange={(e) => setSynthCoreEl(e.target.value as ElementId)}
                    className="flex-1 min-w-0 bg-[#121b30] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                  >
                    {ELEMENT_LIST.map((el) => (
                      <option key={el.id} value={el.id}>
                        {BREAKTHROUGH_CORE_META[el.id].name} (Tinh Thể: {save.inventory.materials[el.id] ?? 0})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onSynthesizeCore(synthCoreEl)}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-extrabold shrink-0 whitespace-nowrap cursor-pointer ${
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
                  <select
                    aria-label="Chọn loại Cổ Thư"
                    value={synthTomeType}
                    onChange={(e) => setSynthTomeType(e.target.value as SpellTomeType)}
                    className="bg-[#121b30] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                  >
                    {SPELL_TOME_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {SPELL_TOME_META[t].name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Chọn tinh thể tiêu hao điều chế Cổ Thư"
                    value={synthTomeCrystalEl}
                    onChange={(e) => setSynthTomeCrystalEl(e.target.value as ElementId)}
                    className="bg-[#121b30] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                  >
                    {ELEMENT_LIST.map((el) => (
                      <option key={el.id} value={el.id}>
                        Tinh Thể {el.name} ({save.inventory.materials[el.id] ?? 0})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => onSynthesizeTome(synthTomeType, synthTomeCrystalEl)}
                  className={`w-full min-h-[36px] py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    canSynthTome
                      ? 'bg-[#2dd4bf] hover:bg-[#5eead4] text-[#0b1322]'
                      : 'bg-[#1a2236] text-[#8fa4c4]'
                  }`}
                >
                  Điều Chế {SPELL_TOME_META[synthTomeType].name}
                </button>
              </div>
            </div>
          </div>

          {/* Right Forge Operations */}
          {item && enhCost && refCost && dismantleYield && (
            <div className="sm:col-span-7 compact-h:col-span-7 compact-h:overflow-y-auto compact-h:min-h-0 phone:col-span-7 phone:overflow-y-auto phone:min-h-0 bg-[#121a2e] border border-[#2a3759] rounded-xl p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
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

              {/* Affixes with Lock toggle */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#9cb0cf]">
                  Thuộc Tính (Nhấn Khóa để giữ dòng khi Tẩy Luyện):
                </div>
                {item.affixes.map((af) => (
                  <div
                    key={af.id}
                    className="flex items-center justify-between bg-[#0f1628] border border-[#25314f] rounded px-3 py-1.5 text-xs"
                  >
                    <span className="text-[#e2ebf8] tabular-nums">
                      +{af.value}
                      {af.isPercent ? '%' : ''} {af.label}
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

              {/* Engrave Element + Transfer Enhancement */}
              <div className="space-y-2 pt-2 border-t border-[#263250]">
                <div className="flex items-center gap-2 min-w-0">
                  <ElementMaterialTile
                    element={engraveEl}
                    size="sm"
                    count={save.inventory.materials[engraveEl] ?? 0}
                  />
                  <select
                    aria-label="Chọn nguyên tố khắc ấn"
                    value={engraveEl}
                    onChange={(e) => setEngraveEl(e.target.value as ElementId)}
                    className="flex-1 min-w-0 bg-[#0c1120] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                  >
                    {ELEMENT_LIST.map((el) => (
                      <option key={el.id} value={el.id}>
                        {el.materialName} ({save.inventory.materials[el.id] ?? 0})
                      </option>
                    ))}
                  </select>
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
                  <select
                    aria-label="Chọn trang bị nguồn chuyển cường hóa"
                    value={transferSourceUid}
                    onChange={(e) => setTransferSourceUid(e.target.value)}
                    className="flex-1 min-w-0 bg-[#0c1120] border border-[#324166] rounded px-2 py-1.5 text-xs text-[#f4efe4]"
                  >
                    <option value="">Chuyển cường hóa từ...</option>
                    {transferCandidates.map((c) => (
                      <option key={c.uid} value={c.uid}>
                        {c.name} (+{c.enhanceLevel})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!transferSourceUid}
                    onClick={() => {
                      if (transferSourceUid) {
                        onTransferEnhance(transferSourceUid, item.uid);
                        setTransferSourceUid('');
                      }
                    }}
                    className={`px-3 py-1.5 rounded text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer ${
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
                  disabled={isItemEquipped}
                  onConfirm={() => onDismantleItem(item.uid)}
                  confirmLabel="Chắc chắn tháo dỡ?"
                  className="min-h-[44px] px-3 py-1.5 rounded text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer"
                  idleClassName={
                    isItemEquipped
                      ? 'bg-[#1a2236] text-[#6f82a3] cursor-not-allowed'
                      : 'bg-[#361520] hover:bg-[#4e1d2e] text-[#fda4af] border border-[#f43f5e]/50'
                  }
                >
                  {isItemEquipped ? 'Đang Đeo (Không thể tháo)' : 'Tháo Dỡ Trang Bị'}
                </ConfirmButton>
              </div>
            </div>
          )}
        </div>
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
  onClose,
}) => {
  const [tab, setTab] = useState<'gear' | 'relics' | 'items'>('gear');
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

  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Nhân Vật, Chỉ Số và Trang Bị"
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
                      <div
                        key={slot}
                        className="flex items-center gap-2.5 rounded-lg p-2 bg-[#141d34] border border-[#283656] min-w-0"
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
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Inventory Bag Items */}
              <div className="space-y-2">
                {save.inventory.items.map((it) => {
                  const rarity = RARITY_META[it.rarity];
                  const isEquipped = save.inventory.equipped[it.slot] === it.uid;
                  const yld = getDismantleYield(it);
                  return (
                    <div
                      key={it.uid}
                      className={`p-2.5 sm:p-3 rounded-lg border flex items-center justify-between gap-3 ${
                        isEquipped
                          ? 'bg-[#1a2640] border-[#e6b85c]'
                          : 'bg-[#121a2e] border-[#283452]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <EquipmentIconFrame
                          slot={it.slot}
                          rarity={it.rarity}
                          enhanceLevel={it.enhanceLevel}
                          elementAccent={it.engraving?.element ?? it.elementBias}
                          setId={it.setId}
                          size="md"
                          name={it.name}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="font-bold text-xs sm:text-[13px] truncate" style={{ color: rarity.colorHex }}>
                              {it.name} {it.enhanceLevel > 0 ? `+${it.enhanceLevel}` : ''}
                            </span>
                            <span className="text-[10.5px] text-[#9cb0cf] tabular-nums">
                              {rarity.label} · {SLOT_LABELS[it.slot]} · Lv.{it.itemLevel} · Lực {computeItemEffectivePower(it)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#b4c5e0] mt-0.5 truncate">
                            {it.affixes.map((a) => `+${a.value}${a.isPercent ? '%' : ''} ${a.label}`).join(' · ')}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 text-[10.5px] mt-0.5">
                            <span style={{ color: EQUIPMENT_SETS[it.setId].colorHex }}>
                              {EQUIPMENT_SETS[it.setId].name}
                            </span>
                            {it.legendaryPassive && (
                              <span className="text-[#f59e0b]">· ★ {it.legendaryPassive}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isEquipped && (
                          <ConfirmButton
                            ariaLabel={`Tháo dỡ ${it.name}`}
                            onConfirm={() => onDismantleItem(it.uid)}
                            confirmLabel={`+${yld.essence} TH?`}
                            className="min-h-[44px] px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            idleClassName="bg-[#361520] hover:bg-[#4e1d2e] text-[#fda4af] border border-[#f43f5e]/45"
                          >
                            Tháo Dỡ
                          </ConfirmButton>
                        )}
                        <button
                          type="button"
                          disabled={isEquipped}
                          onClick={() => onEquipItem(it.uid)}
                          className={`min-h-[38px] px-3 py-1.5 rounded text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap ${
                            isEquipped
                              ? 'bg-[#173629] text-[#4ade80] cursor-default'
                              : 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                          }`}
                        >
                          {isEquipped ? 'Đang Đeo' : 'Trang Bị'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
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

export const SettingsSavePanel: React.FC<{
  save: SaveGame;
  /** Shows the R&D balance simulator (dev builds or ?dev=1 only, GDD §14.4). */
  showDevTools: boolean;
  onChangeQuality: (q: AnimationQuality) => void;
  onChangeSfxVolume: (vol: number) => void;
  onToggleScreenShake: () => void;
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
          playerStats: stats,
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
