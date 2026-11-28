import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, LockKeyhole } from 'lucide-react';
import { EQUIPMENT_SETS, RARITY_META, SLOT_LABELS } from '../../content/equipment';
import { RUNES, UNIQUE_POWERS, findActiveRuneWord } from '../../content/itemization';
import type { ComputedPlayerStats, EquipmentItem, EquipmentSlot, ItemRarity, SaveGame } from '../../core/types';
import { getDismantleYield } from '../../sim/crafting';
import { EQUIPMENT_SLOT_FOCUS, getEquipmentCandidates, LOADOUT_STATS, loadoutStatValue, type LoadoutStat } from '../../sim/equipmentLoadout';
import { compareEquipmentItems } from '../../sim/uiViewModels';
import { ConfirmButton } from '../shared/ConfirmButton';
import { EquipmentIconFrame } from '../shared/ItemArtwork';

type SortKey = 'power' | 'level' | 'recent' | LoadoutStat['key'];

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const selectClass = 'min-h-8 min-w-0 rounded-md border border-[#44516a] bg-[#182337] px-1.5 text-xs text-[#e4eaf4]';
const actionClass = 'min-h-8 rounded-md border border-[#485773] bg-[#1b2840] px-2 py-1 text-xs font-semibold hover:bg-[#2a3a57] disabled:opacity-50';
const columns = 'grid grid-cols-[minmax(0,1fr)_70px_65px] items-center gap-1.5 px-2 sm:gap-2.5 sm:px-3';

function signed(value: number, suffix = '') {
  return (value > 0 ? '+' : '') + number.format(value) + suffix;
}

export function EquipmentInventory({ save, stats, slot, notice, onClose, onEquip, onDismantle, onToggleLock, onOpenForge }: {
  save: SaveGame;
  stats: ComputedPlayerStats;
  slot: EquipmentSlot;
  notice?: string | null;
  onClose: () => void;
  onEquip: (uid: string) => void;
  onDismantle: (uid: string) => void;
  onToggleLock?: (uid: string) => void;
  onOpenForge?: (uid: string) => void;
}) {
  const [rarity, setRarity] = useState<ItemRarity | 'all'>('all');
  const [sort, setSort] = useState<SortKey>(EQUIPMENT_SLOT_FOCUS[slot].stat);
  const [strongerOnly, setStrongerOnly] = useState(false);
  const [selectedUid, setSelectedUid] = useState(save.inventory.equipped[slot]);
  const [equippedUid, setEquippedUid] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const candidates = useMemo(() => getEquipmentCandidates(save, slot, stats), [save, slot, stats]);
  const current = candidates.find((entry) => entry.equipped);
  const metric = LOADOUT_STATS.find((stat) => stat.key === sort);
  const visible = candidates.filter(({ item, power, stats: candidateStats }) =>
    (rarity === 'all' || item.rarity === rarity) && (!strongerOnly || (metric
      ? loadoutStatValue(candidateStats, metric) > loadoutStatValue(stats, metric)
      : power > (current?.power ?? 0))));
  if (metric) {
    visible.sort((a, b) => b.stats[metric.key] - a.stats[metric.key] || b.power - a.power);
  } else if (sort === 'power') {
    visible.sort((a, b) => b.power - a.power);
  } else if (sort === 'level') {
    visible.sort((a, b) => b.item.itemLevel - a.item.itemLevel || b.power - a.power);
  }

  const selected = visible.find(({ item }) => item.uid === selectedUid) ?? visible[0];
  const item = selected?.item;
  const allEquipped = save.inventory.items.filter((entry) => save.inventory.equipped[entry.slot] === entry.uid);
  const setChanges = item && !selected.equipped ? compareEquipmentItems(item, current?.item, allEquipped).setChanges : [];
  const word = item && findActiveRuneWord(item.sockets);
  const unique = item?.uniquePowerId ? UNIQUE_POWERS[item.uniquePowerId] : undefined;
  const status = equippedUid === current?.item.uid ? `Đã mặc ${current?.item.name}` : notice;

  useEffect(() => {
    const worn = dialogRef.current?.querySelector<HTMLButtonElement>('[data-worn="true"]');
    (worn ?? backRef.current)?.focus();
  }, []);

  const equip = (candidate: EquipmentItem) => {
    setSelectedUid(candidate.uid);
    setEquippedUid(candidate.uid);
    setStrongerOnly(false);
    onEquip(candidate.uid);
    dialogRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"][data-gear-item]')?.focus();
  };

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#070a11b0] p-2 sm:p-3"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" data-testid="equipment-picker"
        aria-label={`Chọn ${SLOT_LABELS[slot]}`}
        className="flex max-h-full min-h-0 w-full max-w-[760px] flex-col overflow-hidden rounded-lg border border-[#53617a] bg-[#111827] shadow-xl"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onClose();
            return;
          }
          if (event.key !== 'Tab') return;
          const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled)');
          const first = controls[0];
          const last = controls[controls.length - 1];
          if ((event.shiftKey && event.target === first) || (!event.shiftKey && event.target === last)) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
          }
        }}>
        <header className="flex min-h-9 shrink-0 items-center justify-between gap-2 border-b border-[#39475f] px-2 sm:px-3">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-bold text-[#f1f3f8]">{SLOT_LABELS[slot]}</h3>
            <span className="text-[11px] tabular-nums text-[#aebdd5]">{visible.length} món</span>
          </div>
          <button ref={backRef} type="button" onClick={onClose} aria-label="Về Nhân vật"
            className="grid size-8 cursor-pointer place-items-center rounded-md text-[#d9e4f5] hover:bg-[#25354e]">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
        </header>
        <div className="grid min-h-0 overflow-y-auto sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:overflow-hidden compact-h:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] compact-h:overflow-hidden">
          <section className="flex min-h-0 min-w-0 flex-col" aria-label="Trang bị cùng loại">
            <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[#39475f] px-2 py-1 sm:px-3">
              <select aria-label="Lọc theo phẩm chất" className={selectClass} value={rarity}
                onChange={(event) => setRarity(event.target.value as ItemRarity | 'all')}>
                <option value="all">Mọi phẩm chất</option>
                {(Object.keys(RARITY_META) as ItemRarity[]).map((value) => <option key={value} value={value}>{RARITY_META[value].label}</option>)}
              </select>
              <label className="flex min-w-0 items-center gap-1 text-[11px] text-[#aebdd5]">
                <span className="hidden lg:inline">Sắp xếp</span>
                <select aria-label="Sắp xếp trang bị" className={selectClass} value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as SortKey);
                    setStrongerOnly(false);
                  }}>
                  <option value="power">Lực ↓</option>
                  {LOADOUT_STATS.map(({ key, label }) => <option key={key} value={key}>{label} ↓</option>)}
                  <option value="level">Cấp đồ ↓</option>
                  <option value="recent">Mới nhất</option>
                </select>
              </label>
              <button type="button" aria-pressed={strongerOnly} onClick={() => setStrongerOnly((value) => !value)}
                className={actionClass + ' whitespace-nowrap aria-pressed:border-[#baa16c] aria-pressed:text-[#f4e1b2]'}
                title={metric ? `Chỉ hiện món cải thiện ${metric.label.toLowerCase()}` : 'Chỉ hiện món có lực cao hơn món đang mặc'}>
                {metric ? 'Tăng chỉ số này' : 'Lực cao hơn'}
              </button>
            </div>
            <div aria-hidden="true" className={columns + ' shrink-0 border-b border-[#29364b] py-1 text-[10px] text-[#aebdd5]'}>
              <span>Trang bị cùng loại</span>
              <span className="text-right" title={metric ? 'Chỉ số của nhân vật sau khi mặc' : undefined}>{metric?.label ?? (sort === 'level' ? 'Cấp' : 'Lực')}</span>
              <span className="text-right">Trạng thái</span>
            </div>
            <div className="min-h-0 sm:overflow-y-auto compact-h:overflow-y-auto">
              {visible.map((entry) => (
                <button key={entry.item.uid} type="button" data-gear-item={entry.item.uid} data-worn={entry.equipped}
                  aria-pressed={item?.uid === entry.item.uid} title={entry.item.name}
                  onClick={() => { setSelectedUid(entry.item.uid); setEquippedUid(null); }}
                  className={columns + ' min-h-8 w-full cursor-pointer border-b border-[#29364b] py-1 text-left text-xs text-[#e9edf7] hover:bg-[#1f2b43] focus-visible:outline-offset-[-2px] aria-pressed:bg-[#28364f] aria-pressed:shadow-[inset_2px_0_#dec38a]'}>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span aria-hidden="true" className="size-1.5 shrink-0 rotate-45" style={{ backgroundColor: RARITY_META[entry.item.rarity].colorHex }} />
                    <span className="min-w-0 truncate font-semibold">{entry.item.name}</span>
                    {entry.item.locked && <LockKeyhole className="size-3 shrink-0 text-[#e6d6ad]" aria-label="Đã khóa" />}
                  </span>
                  <span className="text-right tabular-nums">
                    {metric ? number.format(loadoutStatValue(entry.stats, metric)) + metric.suffix : sort === 'level' ? entry.item.itemLevel : entry.power}
                  </span>
                  <span className="text-right text-[10px] whitespace-nowrap text-[#e6d6ad]">
                    {entry.equipped && <><Check className="mr-0.5 inline size-3" aria-hidden="true" />Đang mặc</>}
                  </span>
                </button>
              ))}
              {visible.length === 0 && <p className="px-2 py-3 text-xs text-[#b6c2d8]">Không có trang bị phù hợp trong ô này.</p>}
            </div>
          </section>
          {item && selected && (
            <section aria-label="Chi tiết trang bị" data-testid="equipment-inspector"
              className="min-h-0 min-w-0 space-y-1.5 border-t border-[#39475f] p-2 text-xs text-[#d4dded] sm:overflow-y-auto sm:border-l sm:border-t-0 sm:px-3 compact-h:overflow-y-auto compact-h:border-l compact-h:border-t-0">
              <div className="flex min-w-0 gap-2">
                <EquipmentIconFrame slot={slot} rarity={item.rarity} enhanceLevel={item.enhanceLevel} setId={item.setId}
                  elementAccent={item.engraving?.element ?? item.elementBias} size="xs" name={item.name} />
                <div className="min-w-0">
                  <h4 className="text-[13px] font-semibold leading-snug text-[#f1f3f8]">{item.name}</h4>
                  <p className="text-[11px] text-[#b6c2d8]">{RARITY_META[item.rarity].label} · Cấp {item.itemLevel} · Lực {selected.power}</p>
                  <p className="text-[11px] text-[#e6d6ad]">{EQUIPMENT_SLOT_FOCUS[slot].label}</p>
                </div>
              </div>
              <p className="text-[11px] text-[#b6c2d8]">
                {selected.equipped ? 'Trang bị đang mặc' : current ? `So với ${current.item.name}` : 'So với ô đang trống'}
              </p>
              {!selected.equipped && (
                <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 border-y border-[#29364b] py-0.5">
                  {LOADOUT_STATS.map((stat) => {
                    const diff = loadoutStatValue(selected.stats, stat) - loadoutStatValue(stats, stat);
                    if (diff === 0) return null;
                    return <React.Fragment key={stat.key}>
                      <dt>{stat.label}</dt>
                      <dd className={`text-right tabular-nums ${diff > 0 ? 'text-[#a0dcb5]' : 'text-[#f5a4a8]'}`}>{signed(diff, stat.suffix)}</dd>
                    </React.Fragment>;
                  })}
                </dl>
              )}
              {setChanges.map(({ setId, threshold, active, afterCount }) => (
                <p key={`${setId}-${threshold}`} className={`text-[11px] ${active ? 'text-[#a0dcb5]' : 'text-[#f5a4a8]'}`}>
                  {active ? 'Kích hoạt' : 'Mất hiệu ứng'} {EQUIPMENT_SETS[setId].name} ({afterCount}/{threshold})
                </p>
              ))}
              <div className="flex flex-wrap gap-1">
                <button type="button" disabled={selected.equipped} onClick={() => equip(item)}
                  className="min-h-8 rounded-md border border-[#bda36c] bg-[#dec38a] px-2 py-1 text-xs font-bold text-[#191b21] enabled:hover:bg-[#ecd6a8] disabled:border-[#485773] disabled:bg-[#26334b] disabled:text-[#c6d2e7]">
                  {selected.equipped ? 'Đang mặc' : 'Mặc trang bị'}
                </button>
                {onOpenForge && <button type="button" className={actionClass} onClick={() => onOpenForge(item.uid)}>Tới Lò Rèn</button>}
                {onToggleLock && <button type="button" className={actionClass} onClick={() => onToggleLock(item.uid)}>{item.locked ? 'Mở khóa' : 'Khóa'}</button>}
                {!selected.equipped && (
                  <ConfirmButton key={item.uid} className={actionClass} idleClassName="text-[#fda4af]"
                    disabled={Boolean(item.locked)} confirmLabel={`+${getDismantleYield(item).essence} Tinh Hoa?`}
                    onConfirm={() => { onDismantle(item.uid); setSelectedUid(null); }}>
                    Tháo dỡ
                  </ConfirmButton>
                )}
              </div>
              <div className="flex flex-wrap gap-x-2 text-[11px] leading-snug">
                {item.affixes.map((affix) => <span key={affix.id}>{affix.milestoneBoosts ? '★ ' : ''}+{affix.value}{affix.isPercent ? '%' : ''} {affix.label}</span>)}
                {item.temperAffix && <span className="text-[#67e8f9]">✦ +{item.temperAffix.value}{item.temperAffix.isPercent ? '%' : ''} {item.temperAffix.label}</span>}
                {item.engraving && <span>Khắc ấn +{item.engraving.bonusPercent}%</span>}
              </div>
              {item.sockets?.some(Boolean) && (
                <p className="text-[#c4b5fd]">
                  {item.sockets.flatMap((rune) => rune ? [RUNES[rune].nameVi] : []).join(' · ')}
                  {word && ` · ${word.nameVi}`}
                </p>
              )}
              {(unique || item.legendaryPassive) && <p className="text-[#fde68a]">★ {unique?.nameVi ?? item.legendaryPassive}</p>}
            </section>
          )}
        </div>
        {status && <p role="status" className="shrink-0 border-t border-[#39475f] bg-[#1b273b] px-2 py-1 text-xs text-[#f3dfb3] sm:px-3">{status}</p>}
      </div>
    </div>
  );
}
