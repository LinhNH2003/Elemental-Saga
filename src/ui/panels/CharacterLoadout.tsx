import React, { useMemo } from 'react';
import portrait from '../../assets/images/character_loadout_mage.png';
import { ELEMENTS } from '../../content/elements';
import { EQUIPMENT_SETS, SLOT_LABELS } from '../../content/equipment';
import type { ComputedPlayerStats, EquipmentSlot, SaveGame } from '../../core/types';
import { computeItemEffectivePower } from '../../sim/characterStats';
import { getStatsWithoutEquipment, LOADOUT_STATS, loadoutStatValue } from '../../sim/equipmentLoadout';
import { EquipmentIconFrame } from '../shared/ItemArtwork';

const SLOT_POSITIONS = {
  staff: 'col-start-1 row-start-1',
  robe: 'col-start-3 row-start-1',
  ring: 'col-start-1 row-start-2',
  core: 'col-start-3 row-start-2',
} satisfies Record<EquipmentSlot, string>;

const slotOrder = ['staff', 'robe', 'ring', 'core'] as const satisfies readonly EquipmentSlot[];
const formatNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

export function CharacterLoadout({ save, stats, activeSlot, onOpenSlot }: {
  save: SaveGame;
  stats: ComputedPlayerStats;
  activeSlot: EquipmentSlot | null;
  onOpenSlot: (slot: EquipmentSlot, trigger: HTMLButtonElement) => void;
}) {
  const base = useMemo(() => getStatsWithoutEquipment(save), [save]);
  const worn = slotOrder.map((slot) => save.inventory.items.find((item) => item.uid === save.inventory.equipped[slot]));
  const power = worn.reduce((sum, item) => sum + (item ? computeItemEffectivePower(item) : 0), 0);
  const starterElement = save.player.starterElement;

  return (
    <div data-testid="character-loadout" className="grid min-w-0 rounded-lg border border-[#44516a] bg-[#111827] sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] compact-h:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="grid min-h-[232px] grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] grid-rows-2 items-center gap-2 rounded-t-lg bg-[radial-gradient(ellipse_at_50%_58%,#263852,#131c2d_68%)] px-2 py-2 sm:min-h-[264px] sm:rounded-l-lg sm:rounded-tr-none sm:px-3.5 sm:py-3 compact-h:min-h-[222px] compact-h:rounded-l-lg compact-h:rounded-tr-none compact-h:px-2 compact-h:py-2">
        <figure className="col-start-2 row-start-1 row-span-2 grid min-h-0 min-w-0 self-stretch grid-rows-[minmax(0,1fr)_auto] text-center">
          <div className="relative grid min-h-0 place-items-center">
            <div aria-hidden="true" className="pointer-events-none absolute aspect-square w-[72%] max-w-36 rotate-45 border border-[#a49263]/30" />
            <div aria-hidden="true" className="pointer-events-none absolute aspect-square w-[72%] max-w-36 rounded-full border border-[#a49263]/35" />
            <img src={portrait} alt="" className="absolute z-10 h-[106%] w-full max-w-none object-contain drop-shadow-[0_6px_5px_#05081299] sm:w-[116%]" />
          </div>
          <figcaption className="z-10 pt-1 text-xs leading-tight">
            <strong className="block text-[#f1f3f8]">{save.player.name}</strong>
            <span className="text-[11px] text-[#e6d6ad]">
              Cấp {save.player.level}{starterElement ? ` · ${ELEMENTS[starterElement].name}` : ''}
            </span>
          </figcaption>
        </figure>
        {slotOrder.map((slot, index) => {
          const item = worn[index];
          return (
            <button key={slot} type="button" data-gear-slot={slot} aria-haspopup="dialog" aria-expanded={activeSlot === slot}
              aria-label={`${SLOT_LABELS[slot]}: ${item?.name ?? 'Ô trống'}`}
              onClick={(event) => onOpenSlot(slot, event.currentTarget)}
              className={`${SLOT_POSITIONS[slot]} grid min-h-16 min-w-0 content-start gap-1 rounded-md border border-[#53617a] bg-[#182337] p-1.5 text-left text-[11px] leading-tight text-[#e9edf7] hover:border-[#dec38a] hover:bg-[#243147] aria-expanded:border-[#dec38a]`}>
              <div className="flex min-w-0 items-center gap-1.5">
                <EquipmentIconFrame slot={slot} rarity={item?.rarity} enhanceLevel={item?.enhanceLevel} setId={item?.setId}
                  elementAccent={item?.engraving?.element ?? item?.elementBias} size="xs" name={item?.name} empty={!item} />
                <div className="min-w-0">
                  <div className="text-[#c1cce0]">{SLOT_LABELS[slot]}</div>
                  {item && <div className="text-xs font-semibold tabular-nums text-[#e6d6ad]">Lực {computeItemEffectivePower(item)}</div>}
                </div>
              </div>
              <strong className="line-clamp-2" title={item?.name}>{item?.name ?? 'Chưa trang bị'}</strong>
            </button>
          );
        })}
      </div>
      <section aria-label="Tổng hợp chỉ số" className="min-w-0 border-t border-[#39475f] p-2.5 sm:border-l sm:border-t-0 compact-h:border-l compact-h:border-t-0">
        <h3 className="mb-1 flex flex-wrap items-center justify-between gap-x-2 text-sm font-semibold text-[#f1f3f8]">
          Tổng hợp chỉ số <span className="whitespace-nowrap text-xs tabular-nums text-[#e6d6ad]">Lực {formatNumber.format(power)}</span>
        </h3>
        <table className="w-full text-xs tabular-nums" data-testid="equipment-stat-summary">
          <thead className="text-[11px] text-[#aebdd5]">
            <tr className="border-b border-[#39475f]">
              <th scope="col" className="py-0.5 pr-1 text-left font-medium">Chỉ số</th>
              <th scope="col" className="py-0.5 pr-2 text-right font-medium">Từ trang bị</th>
              <th scope="col" className="py-0.5 text-right font-medium">Tổng</th>
            </tr>
          </thead>
          <tbody>
            {LOADOUT_STATS.map((stat) => {
              const total = loadoutStatValue(stats, stat);
              const bonus = total - loadoutStatValue(base, stat);
              return (
                <tr key={stat.key} data-loadout-stat={stat.key} className="border-b border-[#29364b]">
                  <th scope="row" className="py-0.5 pr-1 text-left font-normal text-[#c5cee0]">{stat.label}</th>
                  <td className="whitespace-nowrap py-0.5 pr-2 text-right text-[#c5cee0]">
                    {bonus === 0 ? '—' : `${bonus > 0 ? '+' : ''}${formatNumber.format(bonus)}${stat.suffix}`}
                  </td>
                  <td className="whitespace-nowrap py-0.5 text-right font-bold text-[#f1f3f8]">{formatNumber.format(total)}{stat.suffix}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {stats.activeSets.map(({ setId, count, bonusText }) => (
          <p key={setId} className="mt-1.5 text-[11px] leading-snug text-[#e6d6ad]" title={bonusText}>
            {EQUIPMENT_SETS[setId].name} · {count}/4
          </p>
        ))}
      </section>
    </div>
  );
}
