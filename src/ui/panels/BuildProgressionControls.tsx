import { ELEMENT_LIST, ELEMENTS } from '../../content/elements';
import {
  ASCENSIONS, ASCENSION_UNLOCK_LEVEL, getFamiliarStats, MAX_FAMILIAR_LEVEL,
  MAX_SPELL_MASTERY, SPELL_EVOLUTIONS, SPELL_EVOLUTION_UNLOCK_MASTERY,
  SPELL_RANKS, SPELL_TRAINING_UNLOCK_LEVEL, SUPPORT_RUNES,
} from '../../content/progressionUpgrades';
import { SaveGame } from '../../core/types';
import { getSpellTraining, ProgressionAction, sanitizeFamiliar } from '../../sim/progression';
import { ElementSvgIcon } from '../shared/ElementIcons';
import { CurrencyIcon } from '../shared/SpellAndResourceArt';

const actionClass = 'min-h-10 px-2 py-1 rounded border text-left border-[#364362] text-[#cfdbef] hover:bg-[#263656] disabled:opacity-45 disabled:cursor-not-allowed';
const sectionClass = 'rounded-lg border border-[#293554] bg-[#131c30] px-3 py-2';

interface BuildProgressionProps {
  save: SaveGame;
  activeSlot: number;
  onUpdate: (action: ProgressionAction) => void;
}

export function BuildProgressionControls({ save, activeSlot, onUpdate }: BuildProgressionProps) {
  const familiar = sanitizeFamiliar(save.player.familiar, save.player.starterElement);
  const { level, element } = familiar;
  const crystals = save.inventory.materials[element] ?? 0;
  const familiarStats = getFamiliarStats(level);
  const canUpgrade = level < MAX_FAMILIAR_LEVEL && save.player.essence >= familiarStats.upgradeEssenceCost &&
    crystals >= familiarStats.upgradeMaterialCost;
  const selectedRune = save.magic.slotRunes?.[activeSlot] ?? null;
  const ascension = ASCENSIONS.find((entry) => entry.id === save.player.ascension);

  return (
    <div className="grid gap-2 lg:grid-cols-3">
      <details className={sectionClass}>
        <summary className="min-h-10 cursor-pointer py-2 text-xs font-bold text-[#e6b85c]">
          Cổ Ngữ Hỗ Trợ · Ô {activeSlot + 1}{selectedRune ? ` · ${SUPPORT_RUNES.find((rune) => rune.id === selectedRune)?.shortTag ?? ''}` : ''}
        </summary>
        <div className="grid gap-2 text-xs">
          {SUPPORT_RUNES.map((rune) => (
            <button
              key={rune.id} type="button" className={actionClass} aria-pressed={selectedRune === rune.id}
              onClick={() => onUpdate({ kind: 'rune', slot: activeSlot, id: selectedRune === rune.id ? null : rune.id })}
            >
              <span className="font-bold" style={{ color: rune.colorHex }}>{rune.name}</span>
              {selectedRune === rune.id && <span className="ml-1 text-[#92cba9]">Đã gắn</span>}
              <span className="block text-[#9cb0cf]">{rune.description} {rune.tradeoff}</span>
            </button>
          ))}
        </div>
      </details>

      <details className={sectionClass}>
        <summary className="min-h-10 cursor-pointer py-2 text-xs font-bold text-[#e6b85c]">
          Thăng Hoa · {ascension?.name ?? (save.player.level >= ASCENSION_UNLOCK_LEVEL ? 'Chọn chức nghiệp' : `Mở ở cấp ${ASCENSION_UNLOCK_LEVEL}`)}
        </summary>
        <div className="grid gap-2 text-xs">
          {ASCENSIONS.map((entry) => (
            <div key={entry.id} className="space-y-1 rounded border border-[#364362] px-2 py-1">
              <button
                type="button" className={`${actionClass} w-full`} aria-pressed={ascension?.id === entry.id}
                disabled={save.player.level < entry.unlockLevel}
                onClick={() => onUpdate({ kind: 'ascension', id: ascension?.id === entry.id ? null : entry.id })}
              >
                <span className="font-bold" style={{ color: entry.colorHex }}>{entry.name}</span>
                {ascension?.id === entry.id && <span className="ml-1 text-[#92cba9]">Đang dùng</span>}
              </button>
              <ul className="text-[#afc0dc]">{entry.mechanics.map((mechanic) => <li key={mechanic}>{mechanic}</li>)}</ul>
            </div>
          ))}
        </div>
      </details>

      <details className={sectionClass}>
        <summary className="min-h-10 cursor-pointer py-2 text-xs font-bold text-[#e6b85c]">
          Tinh Linh · {ELEMENTS[element].name} · Cấp {level}
        </summary>
        <div className="grid gap-2 text-xs">
          <label className="flex min-h-10 items-center gap-2 text-[#cfdbef]">
            <input type="checkbox" checked={familiar.enabled}
              onChange={(event) => onUpdate({ kind: 'familiar_enabled', enabled: event.target.checked })} />
            Triệu hồi Tinh Linh
          </label>
          <div className="grid grid-cols-5 gap-1" aria-label="Nguyên tố Tinh Linh">
            {ELEMENT_LIST.map((entry) => (
              <button
                key={entry.id} type="button" className={`${actionClass} grid min-w-0 place-items-center px-0`}
                title={entry.name} aria-label={`Tinh Linh ${entry.name}`} aria-pressed={element === entry.id}
                style={{ borderColor: element === entry.id ? entry.colorHex : undefined }}
                onClick={() => onUpdate({ kind: 'familiar_element', element: entry.id })}
              >
                <ElementSvgIcon element={entry.id} className="h-[17px] w-[17px]" />
              </button>
            ))}
          </div>
          <p className="text-[#afc0dc]">
            Đánh mỗi {familiarStats.attackInterval}s · {Math.round(familiarStats.powerRatio * 100)}% Pháp Lực · +{familiarStats.manaOnReaction} Mana khi kích Phản Ứng
          </p>
          {level < MAX_FAMILIAR_LEVEL && (
            <button type="button" className={actionClass} disabled={!canUpgrade}
              onClick={() => onUpdate({ kind: 'familiar_upgrade' })}>
              Lên cấp {level + 1} · {familiarStats.upgradeEssenceCost} Tinh Hoa · {familiarStats.upgradeMaterialCost} Tinh Thể {ELEMENTS[element].name}
            </button>
          )}
        </div>
      </details>
    </div>
  );
}

export function SpellUpgradeControls({ save, training, onUpdate }: {
  save: SaveGame;
  training: NonNullable<ReturnType<typeof getSpellTraining>>;
  onUpdate: (action: ProgressionAction) => void;
}) {
  const { spell, rank, mastery, canTrain, masteryCost, materials, requirement, canBreakthrough } = training;
  const rankDef = SPELL_RANKS[rank];
  const element = ELEMENTS[spell.element];
  const costs = requirement ? [
    ['Tinh Hoa', materials.essence, requirement.essence],
    [element.materialName, materials.crystals, requirement.crystals],
    [`Lõi Đột Phá ${element.name}`, materials.cores, requirement.cores],
    ['Mảnh Tinh Tú', materials.shards, requirement.shards],
  ] as const : [];
  return (
    <section aria-label="Nâng cấp chiêu thức" data-testid="spell-upgrade" className="grid gap-2 rounded-md border border-[#44516a] bg-[#151e30] p-2 text-xs text-[#c5cee0]">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span data-testid="spell-rank" className="rounded border px-1.5 py-0.5 font-bold" style={{ color: rankDef.colorHex, borderColor: `${rankDef.colorHex}85` }}>
          Bậc {rankDef.label}
        </span>
        <span className="tabular-nums">Thông Thạo {mastery.level}/{MAX_SPELL_MASTERY}</span>
      </div>
      {rankDef.bonus > 0 && <p className="text-[#e4eaf4]">
        +{Math.round(rankDef.bonus * 100)}% uy lực theo hiệu ứng của chiêu
        {(spell.fieldConfig || spell.buffConfig) && ` · +${Math.round(rankDef.bonus * 50)}% thời lượng vùng/buff`}
      </p>}
      {!canTrain ? (
        <p>Mở nâng cấp ở cấp nhân vật {SPELL_TRAINING_UNLOCK_LEVEL}. EXP dùng phép vẫn được tích lũy{mastery.exp > 0 ? ` (${mastery.exp})` : ''}.</p>
      ) : (
        <>
          {mastery.level < MAX_SPELL_MASTERY && <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="tabular-nums">EXP {mastery.exp}/{mastery.level * 100}</span>
            <button type="button" className={`${actionClass} inline-flex items-center gap-1 font-semibold tabular-nums`}
              disabled={materials.essence < masteryCost}
              onClick={() => onUpdate({ kind: 'spell_mastery', spellId: spell.id })}>
              Nâng Thông Thạo · {masteryCost.toLocaleString('vi-VN')}
              <CurrencyIcon currency="essence" size="xs" />
            </button>
          </div>}
          {requirement && <div className="grid gap-1.5 border-t border-[#364362] pt-1.5">
            <p className="font-semibold" style={{ color: requirement.colorHex }}>Bậc kế tiếp {requirement.label} · +{Math.round(requirement.bonus * 100)}% uy lực</p>
            <p className={save.player.level < requirement.playerLevel || mastery.level < requirement.masteryLevel ? 'text-[#fda4af]' : ''}>
              Cấp nhân vật {requirement.playerLevel} · Thông Thạo {requirement.masteryLevel}
            </p>
            <ul className="flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums" aria-label="Chi phí đột phá">
              {costs.filter(([, , required]) => required > 0).map(([label, owned, required]) => (
                <li key={label} className={owned < required ? 'text-[#fda4af]' : undefined}>
                  {label} {owned.toLocaleString('vi-VN')}/{required.toLocaleString('vi-VN')}
                </li>
              ))}
            </ul>
            <button type="button" className={`${actionClass} font-bold`} disabled={!canBreakthrough}
              style={{ color: requirement.colorHex }}
              onClick={() => onUpdate({ kind: 'spell_breakthrough', spellId: spell.id })}>
              Đột phá lên {requirement.label}
            </button>
          </div>}
          <SpellEvolutionControls save={save} spellId={spell.id} mastery={mastery.level} onUpdate={onUpdate} />
        </>
      )}
    </section>
  );
}

function SpellEvolutionControls({ save, spellId, mastery, onUpdate }: {
  save: SaveGame;
  spellId: string;
  mastery: number;
  onUpdate: (action: ProgressionAction) => void;
}) {
  const selected = save.magic.spellEvolutions?.[spellId];
  if (mastery < SPELL_EVOLUTION_UNLOCK_MASTERY) {
    return <p className="text-[10px] text-[#9cb0cf]">Tiến hóa ở Thông Thạo cấp {SPELL_EVOLUTION_UNLOCK_MASTERY}</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-1" aria-label="Nhánh tiến hóa phép">
      {(['a', 'b'] as const).map((branch) => (
        <button key={branch} type="button" className={`${actionClass} text-[10px]`} title={SPELL_EVOLUTIONS[branch].description}
          aria-pressed={selected === branch}
          onClick={() => onUpdate({ kind: 'evolution', spellId, branch: selected === branch ? null : branch })}>
          <strong className="block" style={{ color: selected === branch ? '#e6b85c' : undefined }}>{SPELL_EVOLUTIONS[branch].name}</strong>
          {SPELL_EVOLUTIONS[branch].description}
        </button>
      ))}
    </div>
  );
}
