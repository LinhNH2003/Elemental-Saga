import { ASPECT_MAP } from '../content/aspects';
import { ELEMENT_IDS } from '../content/elements';
import { EQUIPMENT_SETS, RARITY_META } from '../content/equipment';
import { RUNES, UNIQUE_POWERS } from '../content/itemization';
import { SPELL_RANK_ORDER } from '../content/progressionUpgrades';
import { SPELL_MAP } from '../content/spells';

type Data = Record<string, unknown>;
type Check = (value: unknown) => boolean;

export const isSaveRecord = (value: unknown): value is Data =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const nonnegative = (value: unknown) => finite(value) && value >= 0;
const integer = (value: unknown) => nonnegative(value) && Number.isInteger(value);
const timestamp = (value: unknown) => nonnegative(value) && Number.isSafeInteger(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const boolean = (value: unknown) => typeof value === 'boolean';
const array = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const dictionary = (check: Check): Check => (value) => isSaveRecord(value) && Object.values(value).every(check);
const optional = (check: Check): Check => (value) => value === undefined || check(value);
const nullable = (check: Check): Check => (value) => value === null || check(value);
const oneOf = (values: readonly string[]): Check => (value) => text(value) && values.includes(value);
const known = (table: object): Check => (value) => text(value) && Object.hasOwn(table, value);
const fields = (checks: Record<string, Check>): Check =>
  (value) => isSaveRecord(value) && Object.entries(checks).every(([key, check]) => check(value[key]));

const element = oneOf(ELEMENT_IDS);
const spell = known(SPELL_MAP);
const equippedSpells: Check = (value) => Array.isArray(value) && value.length <= 5 && value.every(spell);
const strategy = oneOf(['max_dps', 'reaction_first', 'mana_efficient', 'survival', 'boss_break']);
const slot = oneOf(['staff', 'robe', 'ring', 'core']);
const affix = fields({
  id: text, label: text, isPercent: boolean,
  stat: oneOf([
    'spellPower', 'maxHp', 'maxMana', 'manaRegen', 'critRate', 'critDamage',
    'elementDamage', 'reactionDamage', 'castSpeed', 'cdr', 'shieldPower',
  ]),
  value: finite,
  locked: optional(boolean),
  milestoneBoosts: optional(integer),
});
const item = fields({
  uid: text,
  name: text,
  slot,
  rarity: known(RARITY_META),
  setId: known(EQUIPMENT_SETS),
  itemLevel: (value) => finite(value) && Number.isInteger(value) && value >= 1,
  enhanceLevel: integer,
  basePower: nonnegative,
  affixes: array(affix),
  elementBias: optional(element),
  engraving: optional(fields({ element, bonusPercent: nonnegative })),
  sockets: optional((value) => Array.isArray(value) && value.length <= 2 && value.every(nullable(known(RUNES)))),
  uniquePowerId: optional(known(UNIQUE_POWERS)),
  temperAffix: optional(affix),
  temperCharges: optional(integer),
  temperRestored: optional(boolean),
  locked: optional(boolean),
});
const equippedAspects = dictionary(known(ASPECT_MAP));

export function checkSaveContents(raw: Data, hydrated: boolean, requireCore = hydrated): string | null {
  const required = (check: Check) => hydrated ? check : optional(check);
  const counter = required(nonnegative);
  const coreCounter = requireCore ? nonnegative : optional(nonnegative);
  const clock = requireCore ? timestamp : optional(timestamp);
  const metadata = fields({ createdAt: clock, updatedAt: clock, playTimeSeconds: coreCounter });
  const player = fields({
    name: required(text),
    starterElement: optional(element),
    level: (value) => finite(value) && Number.isInteger(value) && value >= 1 && value <= 100,
    exp: coreCounter, essence: coreCounter, holyDust: coreCounter, astralShards: coreCounter,
    attributes: required(fields({ int: counter, vit: counter, wis: counter, agi: counter })),
    talents: required(dictionary(integer)),
    unlockedTalentNodes: optional(array(text)),
    activeBuildIndex: required(integer),
    savedBuilds: required(array(fields({
      name: text, equippedSpells, strategy, equippedAspects: optional(equippedAspects),
    }))),
  });
  const magic = fields({
    equippedSpells,
    learnedSpells: required(array(spell)),
    milestoneSpells: optional(fields({ 6: optional(spell), 10: optional(spell) })),
    equippedAspects: required(equippedAspects),
    spellMastery: required(dictionary(fields({ level: integer, exp: nonnegative }))),
    spellRanks: optional(dictionary(oneOf(SPELL_RANK_ORDER))),
    discoveredReactions: required(array(text)),
    savedExperiments: required(array(fields({
      id: text, elements: array(element), reactionId: nullable(text),
      reactionName: (value) => typeof value === 'string', createdAt: timestamp,
    }))),
  });
  const progression = fields({
    unlockedAreas: array(text),
    defeatedBosses: required(dictionary(integer)),
    clearedDungeons: required(dictionary(array(oneOf(['normal', 'hard', 'nightmare'])))),
    bestSurvivalWave: counter, highestTowerFloor: counter, totalMonstersSlain: counter,
    totalReactionsTriggered: counter, totalEnhances: counter, totalDismantles: counter,
    completedQuests: required(array(text)), claimedQuests: required(array(text)),
    claimedAchievements: required(array(text)), questProgress: required(dictionary(nonnegative)),
    pityCounters: optional(fields({ legendaryMisses: optional(integer), mythicMisses: optional(integer) })),
    activeTowerMutators: optional(array(text)),
    activeRiftModifiers: optional(array(text)),
    selectedContractId: optional(nullable(text)),
    restedInsight: optional(fields({ remainingSeconds: nonnegative })),
    clearSpeed: optional(fields({
      bestClearDps: optional(nonnegative), fastestBossSec: optional(nonnegative),
      fastestFloorSec: optional(nonnegative), idleBonusRatio: optional(nonnegative),
    })),
    pinnacleTrophies: optional(dictionary(fields({
      bossId: text, kills: integer, fastestClearSec: nonnegative, firstClearedAt: timestamp, titleVi: text,
    }))),
    riftRecords: optional(dictionary(fields({
      seedCode: text, mode: oneOf(['daily', 'weekly', 'custom']), bestFloor: integer,
      fastestClearSec: nonnegative, highestReactionCombo: integer, updatedAt: timestamp,
      buildSnapshot: fields({ level: integer, equippedSpells, activeMutators: array(text), spellPower: nonnegative }),
    }))),
  });
  const inventory = fields({
    items: array(item), equipped: required(dictionary(nullable(text))),
    relics: required(dictionary(integer)), materials: required(dictionary(nonnegative)),
    breakthroughCores: optional(dictionary(integer)), spellTomes: optional(dictionary(integer)),
    runes: optional(dictionary(integer)), runeHammers: optional(integer), restoreStones: optional(integer),
    pinnacleKeys: optional(integer),
    dungeonContracts: optional(array(fields({
      id: text, kind: oneOf(['cursed_chest', 'secret_rift', 'pinnacle_key']),
      titleVi: text, descriptionVi: text, colorHex: text, createdAt: timestamp,
    }))),
  });
  const idleFields = fields({
    activity: required(oneOf(['boss_farm', 'expedition', 'offline_dungeon'])),
    targetAreaId: required(text), targetBossId: required(text), lastLogoutAt: clock,
  });
  const idle = requireCore ? idleFields : optional(idleFields);
  const settings = required(fields({
    animationQuality: required(oneOf(['cinematic', 'balanced', 'performance'])),
    autoStrategy: required(strategy), autoBattleEnabled: required(boolean), muted: required(boolean),
    screenShake: required(boolean), sfxVolume: required((value) => nonnegative(value) && (value as number) <= 1),
    autoSalvage: optional(fields({
      enabled: required(boolean),
      maxRarity: required(oneOf(['common', 'rare'])),
      minLevelDelta: required(nonnegative),
      keepUpgrades: required(boolean),
      keepPreferredSets: required(array(known(EQUIPMENT_SETS))),
    })),
  }));
  for (const [key, check, label] of [
    ['metadata', metadata, 'thông tin phiên bản và thời gian'],
    ['player', player, 'chỉ số hoặc tài nguyên nhân vật'],
    ['magic', magic, 'phép thuật hoặc cấu hình phép'],
    ['progression', progression, 'tiến trình'],
    ['inventory', inventory, 'trang bị hoặc nguyên liệu'],
    ['idle', idle, 'hoạt động ngoại tuyến'],
    ['settings', settings, 'cài đặt'],
  ] as const) {
    if (!check(raw[key])) return `Dữ liệu ${label} không hợp lệ.`;
  }

  const bag = raw.inventory as { items: { uid: string; slot: string }[]; equipped?: Record<string, string | null> };
  const byId = new Map(bag.items.map((entry) => [entry.uid, entry.slot]));
  if (byId.size !== bag.items.length) return 'Có mã vật phẩm bị trùng.';
  for (const [name, uid] of Object.entries(bag.equipped ?? {})) {
    if (!slot(name) || (uid !== null && byId.get(uid) !== name)) {
      return 'Trang bị đang mặc không tồn tại hoặc không đúng ô.';
    }
  }
  return null;
}
