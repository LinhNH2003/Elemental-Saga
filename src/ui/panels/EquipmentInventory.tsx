import React, { useState } from 'react';
import { EQUIPMENT_SETS, RARITY_META, SLOT_LABELS } from '../../content/equipment';
import { RUNES, UNIQUE_POWERS, findActiveRuneWord } from '../../content/itemization';
import type { EquipmentSlot, ItemRarity, SaveGame } from '../../core/types';
import { computeItemEffectivePower } from '../../sim/characterStats';
import { getDismantleYield } from '../../sim/crafting';
import { compareEquipmentItems, filterAndSortInventory, type InventorySortMode } from '../../sim/uiViewModels';
import { ChoicePopover } from '../shared/CustomSelectors';
import { ConfirmButton } from '../shared/ConfirmButton';
import { EquipmentIconFrame } from '../shared/ItemArtwork';

const SLOT_FILTERS = (Object.keys(SLOT_LABELS) as EquipmentSlot[]).map((value) => ({ value, label: SLOT_LABELS[value] }));
const RARITY_FILTERS = (Object.keys(RARITY_META) as ItemRarity[]).map((value) => ({ value, label: RARITY_META[value].label }));
const SORT_OPTIONS = [
  { value: 'power', label: 'Lực Chiến ↓' }, { value: 'rarity', label: 'Phẩm Chất ↓' },
  { value: 'level', label: 'Cấp Độ ↓' }, { value: 'recent', label: 'Mới Nhất' },
] satisfies { value: InventorySortMode; label: string }[];
const actionClass = 'min-h-10 rounded-lg border border-[#526284] bg-[#192642] px-2 py-1 text-xs font-bold hover:bg-[#273a62] disabled:opacity-45';

function deltaLabel(value: number) {
  return value > 0 ? `+${value} ▲` : value < 0 ? `${value} ▼` : '0';
}

export function EquipmentInventory({
  inventory, selectedUid, onSelect, onEquip, onDismantle, onToggleLock, onOpenForge,
}: {
  inventory: SaveGame['inventory'];
  selectedUid: string | null;
  onSelect: (uid: string | null) => void;
  onEquip: (uid: string) => void;
  onDismantle: (uid: string) => void;
  onToggleLock?: (uid: string) => void;
  onOpenForge?: (uid: string) => void;
}) {
  const [slot, setSlot] = useState<EquipmentSlot | 'all'>('all');
  const [rarity, setRarity] = useState<ItemRarity | 'all'>('all');
  const [sort, setSort] = useState<InventorySortMode>('power');
  const { items, equipped } = inventory;
  const visible = filterAndSortInventory(items, equipped, slot, sort, rarity);
  const selected = items.find((item) => item.uid === selectedUid) ?? visible[0]?.item;
  const worn = Object.values(equipped).flatMap((uid) => {
    const item = items.find((entry) => entry.uid === uid);
    return item ? [item] : [];
  });
  const current = selected && worn.find((item) => item.slot === selected.slot);
  const comparison = selected && compareEquipmentItems(selected, current, worn);
  const word = selected && findActiveRuneWord(selected.sockets);
  const unique = selected?.uniquePowerId ? UNIQUE_POWERS[selected.uniquePowerId] : undefined;
  return (
    <section aria-label="Túi Đồ">
      <div className="grid grid-cols-3 gap-1.5">
        <ChoicePopover label="Lọc theo ô trang bị" value={slot} onChange={setSlot}
          options={[{ value: 'all', label: 'Mọi ô' }, ...SLOT_FILTERS]} />
        <ChoicePopover label="Lọc theo phẩm chất" value={rarity} onChange={setRarity}
          options={[{ value: 'all', label: 'Mọi phẩm chất' }, ...RARITY_FILTERS]} />
        <ChoicePopover label="Sắp xếp trang bị" value={sort} onChange={setSort} options={SORT_OPTIONS} />
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5 xl:grid-cols-5">
        {visible.map(({ item, equipped: isWorn }) => {
          const compareTo = worn.find((entry) => entry.slot === item.slot);
          const upgrade = !compareTo || computeItemEffectivePower(item) > computeItemEffectivePower(compareTo);
          return (
            <button key={item.uid} type="button" aria-label={item.name} aria-pressed={selected?.uid === item.uid}
              title={item.name} onClick={() => onSelect(item.uid)}
              className="relative flex min-h-11 min-w-0 flex-col items-center justify-center rounded-lg border border-[#344568] bg-[#101829] px-0.5 py-1 aria-pressed:border-[#e6b85c] aria-pressed:bg-[#26334d]">
              <EquipmentIconFrame slot={item.slot} rarity={item.rarity} enhanceLevel={item.enhanceLevel}
                elementAccent={item.engraving?.element ?? item.elementBias} setId={item.setId} size="sm" name={item.name} />
              <span className="w-full truncate text-[9px] font-bold" style={{ color: RARITY_META[item.rarity].colorHex }}>
                {isWorn ? 'Đang đeo' : item.name}
              </span>
              <span aria-hidden="true" className="absolute left-0.5 top-0.5 text-[9px]"
                style={{ color: EQUIPMENT_SETS[item.setId].colorHex }}>{item.locked ? '🔒' : '●'}</span>
              {upgrade && <span className="absolute right-0.5 top-0.5 text-[11px] font-bold text-[#86efac]" aria-label="Nâng cấp">▲</span>}
            </button>
          );
        })}
      </div>
      {visible.length === 0 && <p className="my-2 text-xs text-[#a9bbd6]">Không có trang bị phù hợp.</p>}
      {selected && comparison && (
        <div data-testid="equipment-inspector" className="mt-2 rounded-xl border border-[#344568] bg-[#101829] p-2.5 text-xs text-[#cbd8ed]">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h3 className="text-sm font-bold" style={{ color: RARITY_META[selected.rarity].colorHex }}>{selected.name}</h3>
            <span className="font-bold">
              Lực {computeItemEffectivePower(selected)} <span className={comparison.powerDelta < 0 ? 'text-[#fda4af]' : comparison.powerDelta > 0 ? 'text-[#86efac]' : ''}>({deltaLabel(comparison.powerDelta)})</span>
            </span>
          </div>
          <p className="text-[#a9bbd6]">{SLOT_LABELS[selected.slot]} · Cấp {selected.itemLevel} · {EQUIPMENT_SETS[selected.setId].name}</p>
          <div className="mt-1 flex flex-wrap gap-x-2">
            {selected.affixes.map((affix) => (
              <span key={affix.id}>{affix.milestoneBoosts ? '★ ' : ''}+{affix.value}{affix.isPercent ? '%' : ''} {affix.label}</span>
            ))}
            {selected.temperAffix && <span className="text-[#67e8f9]">✦ +{selected.temperAffix.value}{selected.temperAffix.isPercent ? '%' : ''} {selected.temperAffix.label}</span>}
            {selected.engraving && <span>Khắc ấn +{selected.engraving.bonusPercent}%</span>}
          </div>
          {comparison.statDeltas.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-x-2">
              {comparison.statDeltas.map(({ stat, delta, label, isPercent }) => (
                <li key={stat} className={delta > 0 ? 'text-[#86efac]' : 'text-[#fda4af]'}>
                  {delta > 0 ? '+' : ''}{delta}{isPercent ? '%' : ''} {label} {delta > 0 ? '▲' : '▼'}
                </li>
              ))}
            </ul>
          )}
          {comparison.setChanges.map(({ setId, threshold, active, afterCount }) => (
            <p key={`${setId}-${threshold}`} className={active ? 'text-[#86efac]' : 'text-[#fda4af]'}>
              {active ? 'Kích hoạt' : 'Mất thưởng'} {EQUIPMENT_SETS[setId].name} ({afterCount}/{threshold})
            </p>
          ))}
          {selected.sockets?.some(Boolean) && (
            <p className="text-[#c4b5fd]">
              {selected.sockets.flatMap((rune) => rune ? [RUNES[rune].nameVi] : []).join(' · ')}
              {word && ` · ${word.nameVi}`}
            </p>
          )}
          {(unique || selected.legendaryPassive) && <p className="text-[#fde68a]">★ {unique?.nameVi ?? selected.legendaryPassive}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button className={actionClass} type="button" disabled={current?.uid === selected.uid} onClick={() => onEquip(selected.uid)}>
              {current?.uid === selected.uid ? 'Đang đeo' : 'Trang Bị'}
            </button>
            {onOpenForge && <button className={actionClass} type="button" onClick={() => onOpenForge(selected.uid)}>Tới Lò Rèn</button>}
            {onToggleLock && <button className={actionClass} type="button" onClick={() => onToggleLock(selected.uid)}>{selected.locked ? 'Mở Khóa' : 'Khóa'}</button>}
            {current?.uid !== selected.uid && <ConfirmButton key={selected.uid} className={actionClass} idleClassName="text-[#fda4af]"
              disabled={Boolean(selected.locked)} confirmLabel={`+${getDismantleYield(selected).essence} Tinh Hoa?`}
              onConfirm={() => { onDismantle(selected.uid); onSelect(null); }}>
              Tháo Dỡ
            </ConfirmButton>}
          </div>
        </div>
      )}
    </section>
  );
}
