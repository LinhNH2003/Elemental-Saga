import { RIFT_MODIFIERS, MAX_ACTIVE_RIFT_MODIFIERS } from '../../content/pveUpgrades';
import { CombatSnapshot, RiftModifierId } from '../../core/types';

export function RiftModifierPicker({ active, onToggle }: { active: RiftModifierId[]; onToggle: (id: RiftModifierId) => void }) {
  return (
    <fieldset className="space-y-2 rounded-xl border border-purple-400/30 bg-slate-950/70 p-3">
      <legend className="px-2 text-sm font-bold text-purple-200">Bùa Biến Dị · {active.length}/{MAX_ACTIVE_RIFT_MODIFIERS}</legend>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {RIFT_MODIFIERS.map((modifier) => {
          const selected = active.includes(modifier.id);
          return (
            <button type="button" key={modifier.id} aria-pressed={selected}
              disabled={!selected && active.length >= MAX_ACTIVE_RIFT_MODIFIERS}
              onClick={() => onToggle(modifier.id)}
              className={`min-h-11 rounded-lg border px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-purple-200 disabled:opacity-45 ${selected ? 'border-purple-300 bg-purple-950/80' : 'border-white/10 bg-slate-900/80'}`}>
              <span className="block text-xs font-bold" style={{ color: modifier.colorHex }}>{modifier.name}</span>
              <span className="block text-[11px] text-slate-300">{modifier.effectText}</span>
              <span className="block text-[11px] font-semibold text-amber-300">{modifier.rewardText}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function TowerRouteChoices({
  dungeon,
  onChooseBranch,
  onChooseBoon,
}: {
  dungeon?: CombatSnapshot['dungeon'];
  onChooseBranch: (id: string) => void;
  onChooseBoon: (id: string) => void;
}) {
  const branches = dungeon?.pendingBranchChoices;
  const boons = dungeon?.pendingTowerBoons;
  if (!branches?.length && !boons?.length) return null;
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm">
      <section className="max-h-full w-full max-w-2xl space-y-3 overflow-auto rounded-2xl border border-amber-300/40 bg-slate-950/95 p-3 shadow-2xl"
        role="dialog" aria-modal="true" aria-label={boons ? 'Chọn Phúc Lợi Tháp' : 'Chọn Nhánh Cổng'}>
        <h2 className="text-center text-base font-bold text-amber-100">{boons ? 'Chọn Phúc Lợi Tháp' : `Chọn Nhánh Cổng tới tầng ${(dungeon?.floor ?? 0) + 1}`}</h2>
        <div className="grid grid-cols-1 gap-2 min-[580px]:grid-cols-3">
          {(boons ?? branches ?? []).map((choice, index) => {
            const isBranch = 'title' in choice;
            return (
              <button type="button" key={choice.id} autoFocus={index === 0}
                onClick={() => isBranch ? onChooseBranch(choice.id) : onChooseBoon(choice.id)}
                className="min-h-11 rounded-xl border border-white/15 bg-slate-900 p-2.5 text-left hover:border-amber-300 focus-visible:outline-2 focus-visible:outline-amber-300">
                <span className="block text-sm font-bold" style={{ color: choice.colorHex }}>{isBranch ? choice.title : choice.name}</span>
                <span className="mt-1 block text-xs text-slate-200">{isBranch ? choice.subtitle : choice.description}</span>
                {isBranch && <span className="mt-1 block text-xs text-amber-200">{choice.rewardHint}</span>}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
