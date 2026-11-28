import { ELEMENT_LIST, ELEMENTS } from '../../content/elements';
import {
  ASCENSIONS, ASCENSION_UNLOCK_LEVEL, getFamiliarStats, MAX_FAMILIAR_LEVEL,
  SPELL_EVOLUTIONS, SPELL_EVOLUTION_UNLOCK_MASTERY, SUPPORT_RUNES,
} from '../../content/progressionUpgrades';
import { SaveGame } from '../../core/types';
import { ProgressionAction, sanitizeFamiliar } from '../../sim/progression';
import { ElementSvgIcon } from '../shared/ElementIcons';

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

export function SpellEvolutionControls({ save, spellId, onUpdate }: {
  save: SaveGame;
  spellId: string;
  onUpdate: (action: ProgressionAction) => void;
}) {
  const mastery = save.magic.spellMastery[spellId]?.level ?? 1;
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
