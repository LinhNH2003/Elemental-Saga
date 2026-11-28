import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { LockKeyhole, Maximize2, Minimize2, Waves } from 'lucide-react';
import { ELITE_AFFIXES } from '../../content/eliteAffixes';
import { ELEMENTS } from '../../content/elements';
import {
  DUNGEON_EVENT_META,
  PACT_ALTAR_OPTIONS,
  SHRINE_BLESSINGS,
  TOWER_MUTATOR_MAP,
} from '../../content/endgame';
import { SPELL_MAP } from '../../content/spells';
import {
  AnimationQuality,
  AutoBattleStrategy,
  CombatSnapshot,
  DungeonSnapshot,
  EnemyTier,
  SaveGame,
} from '../../core/types';
import { FloatingCallout } from '../../scene/GameViewport';
import { expRequiredForLevel, getSpellSlotUnlockLevel, getUnlockedSpellSlots } from '../../sim/characterStats';
import { evaluateSkillReactionHints } from '../../sim/uiViewModels';
import { DUNGEON_MIST_MOVE_MULTIPLIER, ENEMY_DROP_RATES, isInDungeonMist } from '../../sim/dungeonMap';
import {
  computeCooldownRatio,
  computeMobileSkillClusterLayout,
  RadialButtonPlacement,
} from '../../sim/touchInput';
import { ElementSvgIcon } from '../shared/ElementIcons';
import { CombatSkillArt, SpellIconFrame } from '../shared/SpellAndResourceArt';
import { VirtualJoystick } from './VirtualJoystick';
import { ChoicePopover } from '../shared/CustomSelectors';
import { KeywordTooltip } from '../shared/KeywordTooltip';
import { TowerRouteChoices } from '../pve/PveUpgradeControls';
import { RIFT_MODIFIERS } from '../../content/pveUpgrades';
import { BoonChoiceCard } from './BoonChoiceCard';

export interface LootFeedEntry {
  id: number;
  text: string;
  color: string;
}

interface CombatHudProps {
  snapshot: CombatSnapshot;
  equippedSpells: string[];
  floatingCallouts: FloatingCallout[];
  animationQuality: AnimationQuality;
  muted: boolean;
  playerLevel?: number;
  playerExp?: number;
  unspentAttrPoints?: number;
  lootFeed?: LootFeedEntry[];
  screenShakeEnabled?: boolean;
  hudScale?: SaveGame['settings']['hudScale'];
  showReactionHints?: boolean;
  autoHideJoystickOnKeyboard?: boolean;
  onMoveVector: (x: number, z: number) => void;
  onCastSlot: (slotIndex: number, heldSeconds?: number) => void;
  onLockedSlotTap?: (slotIndex: number, requiredLevel: number) => void;
  onDodge: () => void;
  onChannelChange: (held: boolean) => void;
  onUltimate: () => void;
  onToggleAuto: () => void;
  onChangeStrategy: (strategy: AutoBattleStrategy) => void;
  onCycleQuality: () => void;
  onSelectSurvivalUpgrade: (upgradeId: string) => void;
  onCycleTarget?: () => void;
  onAdvanceFloor?: () => void;
  onChooseTowerBranch: (id: string) => void;
  onChooseTowerBoon: (id: string) => void;
  onInteractDungeonEvent?: (eventId?: string, choiceId?: string) => void;
  onDismissEventChoice?: () => void;
  onOpenCharacterBag?: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRetreatToHub: () => void;
}

const STRATEGIES: { value: AutoBattleStrategy; label: string; icon: string; description: string }[] = [
  { value: 'max_dps', label: 'Tối Đa DPS', icon: '✦', description: 'Dồn sát thương' },
  { value: 'reaction_first', label: 'Ưu Tiên Phản Ứng', icon: '◇', description: 'Phối hợp ấn' },
  { value: 'mana_efficient', label: 'Tiết Kiệm Mana', icon: '◈', description: 'Giữ ma lực' },
  { value: 'survival', label: 'Sinh Tồn', icon: '✚', description: 'Ưu tiên sống sót' },
  { value: 'boss_break', label: 'Phá Giáp Boss', icon: '⚡', description: 'Bào Định Lực' },
];

const QUALITY_LABELS: Record<AnimationQuality, { full: string; short: string }> = {
  cinematic: { full: 'Điện Ảnh', short: 'Cao' },
  balanced: { full: 'Cân Bằng', short: 'Vừa' },
  performance: { full: 'Hiệu Năng', short: 'Nhẹ' },
};

const DODGE_BASE_CD = 2.6;

function CombatContext({ snapshot }: { snapshot: CombatSnapshot }) {
  const dungeon = snapshot.dungeon;
  const modifiers = snapshot.activeRiftModifiers ?? [];
  const time = snapshot.restedInsightRemainingSec ?? 0;
  const mutators = snapshot.activeMutators ?? [];
  const activeEvents = dungeon?.events?.filter((event) => event.status === 'active') ?? [];
  const entries = [
    ...(snapshot.pinnacleBossId ? [{ id: 'pinnacle', text: '★', detail: 'Thủ Hộ Giác Tỉnh' }] : []),
    ...(snapshot.riftSeedCode ? [{ id: 'rift', text: '◈', detail: `Seed ${snapshot.riftSeedCode} · Combo ${dungeon?.riftComboCurrent ?? 0} (Max ${dungeon?.riftComboMax ?? 0})` }] : []),
    ...(mutators.length ? [{ id: 'mutator', text: `Ấ${snapshot.hazardRank ?? mutators.length}`, detail: `Ấn Ký Hầm Ngục · ${mutators.map((id) => TOWER_MUTATOR_MAP[id].nameVi).join(', ')} · Loot ×${(snapshot.mutatorLootMult ?? 1).toFixed(2)}` }] : []),
    ...(time > 0 ? [{ id: 'rested', text: '✦', detail: `Tĩnh Tâm còn ${Math.ceil(time / 60)} phút` }] : []),
    ...(modifiers.length ? [{ id: 'corrupted', text: '◇', detail: RIFT_MODIFIERS.filter((modifier) => modifiers.includes(modifier.id)).map((modifier) => modifier.name).join(', ') }] : []),
    ...(dungeon?.activePact ? [{ id: 'pact', text: '☥', detail: dungeon.activePact.nameVi }] : []),
    ...(dungeon?.activeContract ? [{ id: 'contract', text: '▤', detail: dungeon.activeContract.titleVi }] : []),
    ...activeEvents.map((event) => ({ id: event.id, text: `${Math.ceil(event.timerRemaining ?? 0)}s`, detail: event.titleVi })),
  ];
  const [active, setActive] = useState<string | null>(null);
  if (!entries.length) return null;
  return (
    <div aria-label="Hiệu ứng trận đấu" className="flex flex-wrap justify-end gap-0.5 max-w-[12rem]">
      {entries.map(({ id, text, detail }) => (
        <div key={id} className="relative">
          <button type="button" aria-label={detail} aria-expanded={active === id} data-testid={`hud-${id}-badge`}
            className="min-h-6 min-w-6 rounded border border-[#c8a258]/55 bg-[#161c35]/95 px-0.5 text-[10px] font-extrabold text-[#fde68a]"
            onClick={() => setActive(active === id ? null : id)}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') setActive(id); }}
            onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActive(null); }}
            onBlur={() => setActive(null)}>{text}</button>
          {active === id && <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-20 w-max max-w-44 rounded bg-[#11192b] p-1.5 text-[10px] text-[#e8edf9] shadow-lg">{detail}</span>}
        </div>
      ))}
    </div>
  );
}

/** SVG Radial Cooldown Overlay (clockwise sweep wedge + center countdown text) */
const RadialCooldownSweep: React.FC<{
  remaining: number;
  total: number;
  size: number;
}> = ({ remaining, total, size }) => {
  const ratio = computeCooldownRatio(remaining, total);
  if (ratio <= 0.001) return null;

  const r = size / 2 - 3;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="pointer-events-none absolute inset-0 rounded-full overflow-hidden flex items-center justify-center bg-[#060913]/72">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#fde047"
          strokeOpacity="0.82"
          strokeWidth="3"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="relative z-10 font-extrabold text-[#fff3c4] tabular-nums text-xs sm:text-sm text-stroke-dark">
        {remaining >= 10 ? Math.ceil(remaining) : remaining.toFixed(1)}
      </span>
    </div>
  );
};

function shortSkillName(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length <= 2) return name;
  return words.slice(0, 2).join(' ');
}

function positionStyle(btn: RadialButtonPlacement): React.CSSProperties {
  return {
    left: `${btn.cx - btn.size / 2}px`,
    top: `${btn.cy - btn.size / 2}px`,
    width: `${btn.size}px`,
    height: `${btn.size}px`,
  };
}

const TIER_BADGE: Record<EnemyTier, { label: string; cls: string }> = {
  normal: {
    label: `Quái Nhỏ · ${Math.round(ENEMY_DROP_RATES.normal.gearChance * 100)}% Đồ`,
    cls: 'bg-[#1a2845] text-[#93c5fd] border border-[#3b82f6]/45',
  },
  elite: {
    label: `Tinh Anh · ${Math.round(ENEMY_DROP_RATES.elite.gearChance * 100)}% Đồ Hiếm`,
    cls: 'bg-[#2c1945] text-[#e9d5ff] border border-[#a855f7]/70',
  },
  boss: {
    label: `Trùm Tầng · ${Math.round(ENEMY_DROP_RATES.boss.gearChance * 100)}% Đồ`,
    cls: 'bg-[#3b151e] text-[#fde047] border border-[#f59e0b]/80',
  },
};

/** Compact Corner SVG Minimap for Explorable Multi-Chamber Dungeon Floors */
const DungeonMinimap: React.FC<{
  dungeon: DungeonSnapshot;
  playerX: number;
  playerZ: number;
  compact: boolean;
}> = ({ dungeon, playerX, playerZ, compact }) => {
  const { layout, enemies, lootDrops, portal, targetEnemyId } = dungeon;
  const [expanded, setExpanded] = useState(false);
  const mistPattern = useId();
  const gate = layout.guardianGate;
  const inMist = isInDungeonMist(playerX, playerZ, layout);
  const slowPercent = Math.round((1 - DUNGEON_MIST_MOVE_MULTIPLIER) * 100);
  const pad = 2.5;
  const minX = layout.minX - pad;
  const minZ = layout.minZ - pad;
  const spanX = Math.max(10, layout.maxX - layout.minX + pad * 2);
  const spanZ = Math.max(10, layout.maxZ - layout.minZ + pad * 2);
  const size = compact ? 90 : 118;
  const mapPosition = compact
    ? 'fixed left-1/2 top-[4.5rem] z-30 -translate-x-1/2'
    : 'absolute right-0 top-0 z-30';

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="relative" style={{ width: size + 10, minHeight: size + 24 }}>
        <button
          type="button"
          data-testid="dungeon-minimap"
          aria-label={expanded ? 'Thu nhỏ bản đồ hầm ngục' : 'Mở rộng bản đồ hầm ngục'}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          style={expanded ? { width: 'calc(min(250px, 52vw, 43dvh) + 10px)' } : undefined}
          className={`${expanded ? mapPosition : 'relative w-full'} block cursor-pointer bg-[#090e1c]/95 border border-[#c8a258]/60 hover:border-[#f4cc78] rounded-xl p-1 shadow-[0_6px_18px_rgba(0,0,0,0.72)]`}
        >
          {expanded
            ? <Minimize2 aria-hidden="true" className="absolute right-2 top-2 size-3 text-[#dce9ff]" />
            : <Maximize2 aria-hidden="true" className="absolute right-2 top-2 size-3 text-[#dce9ff]" />}
          <svg
            width={size}
            height={size}
            viewBox={`${minX} ${minZ} ${spanX} ${spanZ}`}
            className={`block rounded-lg bg-[#060913] ${expanded ? 'h-auto w-full' : ''}`}
            role="img"
            aria-label={`Bản đồ ${dungeon.floorName}`}
          >
            <defs>
              <pattern id={mistPattern} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
                <rect width="3" height="3" fill="#0e4560" />
                <path d="M0 0v3" stroke="#67e8f9" strokeWidth="1.5" />
              </pattern>
            </defs>
            {/* Walkable Dungeon Chambers & Corridors */}
            {layout.rooms.map((r) => (
              <rect
                key={r.id}
                x={r.x - r.w / 2}
                y={r.z - r.d / 2}
                width={r.w}
                height={r.d}
                rx={0.9}
                fill={r.role === 'sanctum' ? '#31213f' : r.role === 'wing' ? '#28324b' : '#162038'}
                stroke="#59709e"
                strokeWidth={0.55}
              />
            ))}

            {layout.terrain.map((terrain) => (
              <rect
                key={terrain.id}
                x={terrain.x - terrain.w / 2}
                y={terrain.z - terrain.d / 2}
                width={terrain.w}
                height={terrain.d}
                fill={terrain.kind === 'mist' ? `url(#${mistPattern})` : '#a4aebc'}
              />
            ))}
            <path
              data-testid="dungeon-minimap-gate"
              data-open={gate.open}
              d={`M${gate.x - gate.w / 2} ${gate.z}h${gate.w}`}
              stroke={gate.open ? '#70e9b0' : '#ffe291'}
              strokeDasharray={gate.open ? '1 1.4' : undefined}
              strokeWidth={gate.open ? 0.9 : 1.7}
            />
            {/* Dynamic Room Event Markers (Side Chambers) */}
            {(dungeon.events ?? []).map((ev) => {
              const meta = DUNGEON_EVENT_META[ev.kind];
              const done = ev.status === 'resolved' || ev.status === 'failed';
              return (
                <polygon
                  key={ev.id}
                  points={`${ev.x},${ev.z - 2.2} ${ev.x + 2.2},${ev.z} ${ev.x},${ev.z + 2.2} ${ev.x - 2.2},${ev.z}`}
                  fill={done ? '#334155' : meta.colorHex}
                  stroke={ev.status === 'active' ? '#fde047' : '#ffffff'}
                  strokeOpacity={done ? 0.35 : 0.9}
                  strokeWidth={0.55}
                />
              );
            })}

            {/* North Floor Portal */}
            <circle
              cx={portal.x}
              cy={portal.z}
              r={portal.unlocked ? 2.4 : 1.7}
              fill={portal.unlocked ? '#38bdf8' : '#334155'}
              stroke={portal.unlocked ? '#fde047' : '#64748b'}
              strokeWidth={0.7}
            />

            {/* Dropped World Loot Orbs */}
            {lootDrops.map((drop) => (
              <circle
                key={drop.id}
                cx={drop.x}
                cy={drop.z}
                r={drop.kind === 'equipment' ? 1.35 : 0.95}
                fill={drop.colorHex}
              />
            ))}

            {/* Living Enemies Colored by Tier */}
            {enemies.map((e) => {
              if (!e.isAlive) return null;
              const isTarget = e.id === targetEnemyId;
              if (e.tier === 'boss') {
                return (
                  <g key={e.id}>
                    <circle
                      cx={e.x}
                      cy={e.z}
                      r={2.5}
                      fill="#ef4444"
                      stroke={isTarget ? '#fde047' : '#fecaca'}
                      strokeWidth={0.8}
                    />
                  </g>
                );
              }
              if (e.tier === 'elite') {
                const guardsGate = !gate.open && gate.guardianIds.includes(e.id);
                return (
                  <g key={e.id}>
                    <polygon
                      points={`${e.x},${e.z - 2.1} ${e.x + 2.1},${e.z} ${e.x},${e.z + 2.1} ${e.x - 2.1},${e.z}`}
                      fill="#c084fc"
                      stroke={isTarget ? '#fde047' : '#f3e8ff'}
                      strokeWidth={0.6}
                    />
                    {guardsGate && <circle data-testid="dungeon-minimap-guardian" cx={e.x} cy={e.z} r={3.7} fill="none" stroke="#ffe291" strokeWidth={1.2} />}
                  </g>
                );
              }
              return (
                <circle
                  key={e.id}
                  cx={e.x}
                  cy={e.z}
                  r={1.15}
                  fill="#fb923c"
                  stroke={isTarget ? '#fde047' : 'none'}
                  strokeWidth={0.55}
                />
              );
            })}

            {/* Player Position Marker */}
            <circle cx={playerX} cy={playerZ} r={2.2} fill="#38bdf8" stroke="#ffffff" strokeWidth={0.75} />
          </svg>
          <span className="mt-0.5 flex items-center justify-between px-1 text-[9px] font-bold text-[#cbd8ed] tabular-nums leading-none">
            <span className="text-[#fde047]">T{dungeon.floor}</span>
            <span>
              {dungeon.enemiesRemaining}/{dungeon.enemiesTotal}
            </span>
          </span>
          {expanded && (
            <span className="mt-2 flex flex-wrap gap-x-2 gap-y-1 px-1 text-left text-[10px] text-[#e5eafa]">
              <span><b className="text-[#ffe291]">◉</b> Tinh Anh giữ ấn</span>
              <span><b style={{ color: gate.open ? '#70e9b0' : '#ffe291' }}>━</b> Cổng {gate.open ? 'mở' : 'khóa'}</span>
              <span><b className="text-[#a4aebc]">■</b> Đá chắn</span>
              <span><b className="text-[#67e8f9]">▨</b> Sương chậm</span>
            </span>
          )}
        </button>
      </div>
      <div className="max-w-[min(9rem,23vw)] rounded-md bg-[#090e1c]/90 px-1.5 py-1 text-right text-[10px] font-semibold leading-tight text-[#e5eafa]" role="status">
        {portal.unlocked ? 'Cổng sang tầng đã mở' : gate.open ? 'Tiến vào Điện Thủ Hộ' : (
          <><LockKeyhole aria-hidden="true" className="mr-1 inline size-3 text-[#ffe291]" />Hạ 1 Tinh Anh giữ ấn</>
        )}
        {inMist && (
          <span className="mt-1 block text-[#67e8f9]">
            <Waves aria-hidden="true" className="mr-1 inline size-3" />Di chuyển −{slowPercent}%
          </span>
        )}
      </div>
    </div>
  );
};

export const CombatHud: React.FC<CombatHudProps> = ({
  snapshot,
  equippedSpells,
  floatingCallouts,
  animationQuality,
  muted,
  playerLevel = 1,
  playerExp = 0,
  unspentAttrPoints = 0,
  lootFeed = [],
  screenShakeEnabled = true,
  hudScale = 'normal',
  showReactionHints = true,
  autoHideJoystickOnKeyboard = true,
  onMoveVector,
  onCastSlot,
  onLockedSlotTap,
  onDodge,
  onChannelChange,
  onUltimate,
  onToggleAuto,
  onChangeStrategy,
  onCycleQuality,
  onSelectSurvivalUpgrade,
  onCycleTarget,
  onAdvanceFloor,
  onChooseTowerBranch,
  onChooseTowerBoon,
  onInteractDungeonEvent,
  onDismissEventChoice,
  onOpenCharacterBag,
  onToggleMute,
  onPause,
  onRetreatToHub,
}) => {
  const [showLog, setShowLog] = useState(false);
  const [isCompact, setIsCompact] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight <= 540 || window.innerWidth <= 920;
  });
  const [lastInputMode, setLastInputMode] = useState<'touch' | 'keyboard'>(() =>
    typeof window !== 'undefined' && !window.matchMedia('(pointer: coarse)').matches && window.innerWidth >= 1024
      ? 'keyboard' : 'touch');
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1024);
  const keyboardMode = lastInputMode === 'keyboard' && wide;
  const dungeon = snapshot.dungeon;
  const expReq = expRequiredForLevel(playerLevel);
  const expPct = Math.min(100, Math.round((playerExp / Math.max(1, expReq)) * 100));

  // Visual tap-burst animation tracking for responsive mobile tactile feel
  const [burstKey, setBurstKey] = useState<Record<string, number>>({});
  const heldSpells = useRef(new Map<number, number>());
  const lastPointerTriggerRef = useRef<Record<string, number>>({});

  // Smooth trailing damage ghost bar ratios for Boss HP and Player HP
  const bossHpPct = Math.max(0, Math.min(100, (snapshot.bossHp / Math.max(1, snapshot.bossMaxHp)) * 100));
  const playerHpPct = Math.max(0, Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100));
  const playerShieldPct = Math.max(
    0,
    Math.min(100, (snapshot.playerShield / Math.max(1, snapshot.playerMaxHp)) * 100),
  );
  const playerMpPct = Math.max(0, Math.min(100, (snapshot.playerMana / Math.max(1, snapshot.playerMaxMana)) * 100));
  const playerRagePct = Math.max(0, Math.min(100, snapshot.playerUltimate));

  const [bossGhostPct, setBossGhostPct] = useState(bossHpPct);
  const [playerGhostPct, setPlayerGhostPct] = useState(playerHpPct);

  useEffect(() => {
    const t = window.setTimeout(() => setBossGhostPct(bossHpPct), 240);
    return () => window.clearTimeout(t);
  }, [bossHpPct]);

  useEffect(() => {
    const t = window.setTimeout(() => setPlayerGhostPct(playerHpPct), 240);
    return () => window.clearTimeout(t);
  }, [playerHpPct]);

  useEffect(() => {
    const onResize = () => {
      setIsCompact(window.innerHeight <= 540 || window.innerWidth <= 920);
      setWide(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (/^[wasdqrect1-5 ]$/i.test(event.key) || event.key === 'Tab') setLastInputMode('keyboard');
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.pointerType === 'pen') setLastInputMode('touch');
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  useEffect(() => {
    const eventChoice = dungeon?.pendingEventChoice;
    const survival = snapshot.pendingSurvivalUpgrades;
    if (!eventChoice && !survival) return;
    const onChoiceKey = (event: KeyboardEvent) => {
      if (!/^[1-3]$/.test(event.key) || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const index = Number(event.key) - 1;
      if (eventChoice && onInteractDungeonEvent) {
        const choice = (eventChoice.kind === 'elemental_shrine' ? SHRINE_BLESSINGS : PACT_ALTAR_OPTIONS)[index];
        if (choice) onInteractDungeonEvent(eventChoice.eventId, choice.id);
      } else if (survival?.[index]) {
        onSelectSurvivalUpgrade(survival[index].id);
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onChoiceKey, true);
    return () => window.removeEventListener('keydown', onChoiceKey, true);
  }, [dungeon?.pendingEventChoice, snapshot.pendingSurvivalUpgrades, onInteractDungeonEvent, onSelectSurvivalUpgrade]);

  // Timed Dodge screen-edge flash & subtle border micro-shake VFX state
  const [dodgeFxSeq, setDodgeFxSeq] = useState(0);
  const [dodgeFxActive, setDodgeFxActive] = useState(false);
  const prevPerfectDodgeRef = useRef(snapshot.perfectDodgeCount ?? 0);
  const dodgeFxTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const count = snapshot.perfectDodgeCount ?? 0;
    if (count > prevPerfectDodgeRef.current) {
      prevPerfectDodgeRef.current = count;
      setDodgeFxSeq((seq) => seq + 1);
      setDodgeFxActive(true);
      if (dodgeFxTimerRef.current !== null) {
        window.clearTimeout(dodgeFxTimerRef.current);
      }
      dodgeFxTimerRef.current = window.setTimeout(() => {
        setDodgeFxActive(false);
        dodgeFxTimerRef.current = null;
      }, 540);
    } else if (count < prevPerfectDodgeRef.current) {
      // Fresh battle reset
      prevPerfectDodgeRef.current = count;
      setDodgeFxActive(false);
    }
  }, [snapshot.perfectDodgeCount]);

  useEffect(() => {
    return () => {
      if (dodgeFxTimerRef.current !== null) window.clearTimeout(dodgeFxTimerRef.current);
    };
  }, []);

  const compactControls = isCompact || hudScale === 'compact';
  const layout = useMemo(() => computeMobileSkillClusterLayout(compactControls), [compactControls]);
  const hints = showReactionHints ? evaluateSkillReactionHints({
    targetAuras: snapshot.bossAuras, equippedSpells, unlockedSlots: getUnlockedSpellSlots(playerLevel),
    spellCooldowns: snapshot.spellCooldowns, playerMana: snapshot.playerMana,
    spellSlotManaCosts: snapshot.spellSlotManaCosts, interruptible: snapshot.bossTelegraph?.interruptible,
  }) : [];

  const triggerBurst = (id: string) => {
    setBurstKey((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  const firePointerAction = (id: string, fn: () => void) => {
    lastPointerTriggerRef.current[id] = performance.now();
    triggerBurst(id);
    fn();
  };

  const fireKeyboardClickFallback = (id: string, fn: () => void) => {
    // Only run click fallback when not already triggered by pointerdown (e.g., keyboard Enter/Space)
    if (performance.now() - (lastPointerTriggerRef.current[id] ?? 0) < 350) return;
    triggerBurst(id);
    fn();
  };

  const lowHpCritical = playerHpPct < 28 && snapshot.outcome === 'ongoing';
  const ultReady = playerRagePct >= 100;
  const ultRingRadius = layout.ultimate.size / 2 - 2.5;
  const ultRingCircumference = 2 * Math.PI * ultRingRadius;
  const ultRingDashOffset = ultRingCircumference * (1 - playerRagePct / 100);

  const renderSkillMedallion = (slotIdx: number, placement: RadialButtonPlacement, isPrimary: boolean) => {
    const isLocked = slotIdx >= snapshot.unlockedSpellSlots;
    if (isLocked) {
      const reqLv = getSpellSlotUnlockLevel(slotIdx);
      const btnId = `locked-skill-${slotIdx}`;
      return (
        <div
          key={`locked-${slotIdx}`}
          className="absolute pointer-events-auto"
          style={positionStyle(placement)}
        >
          <button
            type="button"
            tabIndex={-1}
            data-locked-slot={slotIdx + 1}
            aria-label={`Ô phép ${slotIdx + 1} bị khóa — Mở khóa ở Cấp ${reqLv}`}
            title={`Đạt Pháp Sư Cấp ${reqLv} để mở khóa Ô Phép ${slotIdx + 1}`}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              firePointerAction(btnId, () => onLockedSlotTap?.(slotIdx, reqLv));
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              fireKeyboardClickFallback(btnId, () => onLockedSlotTap?.(slotIdx, reqLv));
            }}
            className="relative w-full h-full rounded-full flex flex-col items-center justify-center border-2 border-dashed border-[#3b4c73] bg-[#0a0f1d]/85 text-[#8ea2c7] touch-none select-none cursor-pointer active:scale-95"
          >
            <svg
              viewBox="0 0 24 24"
              className={isCompact ? 'w-4 h-4' : 'w-4.5 h-4.5'}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span className="mt-0.5 text-[9px] font-extrabold text-[#cbd8ed] tabular-nums leading-none">
              Lv.{reqLv}
            </span>
            <span className="pointer-events-none absolute -top-1 -left-0.5 w-4 h-4 rounded-full bg-[#0a0f1c] border border-[#3b4c73] text-[9px] font-bold text-[#7c90b5] flex items-center justify-center tabular-nums">
              {slotIdx + 1}
            </span>
          </button>
        </div>
      );
    }

    const spellId = equippedSpells[slotIdx];
    const spell = spellId ? SPELL_MAP[spellId] : undefined;
    if (!spell) return null;

    const el = ELEMENTS[spell.element];
    const cd = snapshot.spellCooldowns[spellId] ?? 0;
    const onCd = cd > 0.05;
    const manaCost = snapshot.spellSlotManaCosts?.[slotIdx] ?? spell.manaCost;
    const noMana = snapshot.playerMana < manaCost;
    const isCastingThis = snapshot.playerCasting?.spellId === spell.id;
    const disabledLook = onCd || noMana;
    const btnId = `skill-${slotIdx}`;
    const hint = hints[slotIdx];

    return (
      <div
        key={`${spellId}-${slotIdx}`}
        className="absolute pointer-events-auto"
        style={positionStyle(placement)}
      >
        {/* Tap burst halo */}
        {burstKey[btnId] && (
          <span
            key={burstKey[btnId]}
            className="pointer-events-none absolute -inset-1 rounded-full border-2 animate-skill-burst"
            style={{ borderColor: el.colorHex }}
          />
        )}

        {hint && <span aria-hidden="true" className="pointer-events-none absolute -inset-1 rounded-full border-2 motion-safe:animate-skill-ready"
          style={{ borderColor: hint.tier === 'tri' ? '#fde047' : hint.colorHex ?? '#93c5fd', boxShadow: hint.tier === 'tri' ? '0 0 10px #c084fc' : undefined }} />}
        <button
          type="button"
          aria-label={`${spell.name} (${manaCost} MP, Phím ${slotIdx + 1})${hint?.label ? ` · ${hint.label}` : ''}${hint?.interrupt ? ' · Có thể ngắt chiêu' : ''}`}
          aria-keyshortcuts={String(slotIdx + 1)}
          title={`${spell.name} · Giữ 0,45 giây để niệm Omega`}
          onPointerDown={(e) => {
            if (e.button !== 0 || heldSpells.current.has(e.pointerId)) return;
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            heldSpells.current.set(e.pointerId, e.timeStamp);
          }}
          onPointerUp={(e) => {
            const start = heldSpells.current.get(e.pointerId);
            heldSpells.current.delete(e.pointerId);
            if (start !== undefined) firePointerAction(btnId, () => onCastSlot(slotIdx, (e.timeStamp - start) / 1000));
          }}
          onPointerCancel={(e) => { heldSpells.current.delete(e.pointerId); }}
          onLostPointerCapture={(e) => { heldSpells.current.delete(e.pointerId); }}
          onClick={(e) => {
            if (e.detail === 0) fireKeyboardClickFallback(btnId, () => onCastSlot(slotIdx));
          }}
          className={`relative w-full h-full rounded-full flex flex-col items-center justify-center border-2 transition-transform duration-100 touch-none select-none cursor-pointer active:scale-90 ${
            isCastingThis
              ? 'scale-95 bg-[#1e2d52] shadow-[0_0_20px_rgba(253,224,71,0.55)]'
              : disabledLook
                ? 'bg-[#0c1120]/88 opacity-75'
                : isPrimary
                  ? 'bg-[#16213d]/94 hover:bg-[#203057] shadow-[0_6px_22px_rgba(0,0,0,0.75)]'
                  : 'bg-[#121a30]/92 hover:bg-[#1c2848] shadow-[0_4px_16px_rgba(0,0,0,0.7)]'
          }`}
          style={{
            borderColor: isCastingThis
              ? '#fde047'
              : disabledLook
                ? '#334263'
                : isPrimary
                  ? '#e6b85c'
                  : el.colorHex,
            boxShadow:
              !disabledLook && !isCastingThis
                ? `0 0 ${isPrimary ? 18 : 11}px ${el.colorHex}45, inset 0 1px 0 rgba(255,255,255,0.18)`
                : undefined,
          }}
        >
          {/* Full-bleed painterly elemental spell icon clipped cleanly inside the circular rim */}
          <SpellIconFrame
            element={spell.element}
            tier={spell.tier}
            name={spell.name}
            shape="circle"
            size="fill"
            className={`absolute inset-0 pointer-events-none ${disabledLook ? 'brightness-[0.65] saturate-[0.55]' : ''}`}
          />

          {/* Inner arcane metallic ring for primary button */}
          {isPrimary && (
            <span
              className="pointer-events-none absolute inset-1 rounded-full border border-[#fde047]/45 z-[5]"
              aria-hidden="true"
            />
          )}

          {/* Short spell caption tucked cleanly at bottom of primary button */}
          {isPrimary && (
            <span className="relative z-10 mt-auto mb-1.5 px-1.5 py-[1px] rounded-full bg-[#090e1c]/82 text-[9px] font-extrabold text-[#fff4d2] leading-tight max-w-[88%] truncate text-stroke-dark">
              {shortSkillName(spell.name)}
            </span>
          )}

          {/* Radial Cooldown Overlay */}
          <RadialCooldownSweep remaining={cd} total={spell.cooldown} size={placement.size} />

          {/* Mana cost micro-badge (top-right rim, cleanly separated from bottom caption) */}
          <span
            className={`pointer-events-none absolute -top-1 -right-0.5 px-1 py-[1px] rounded-full text-[9px] font-extrabold tabular-nums leading-none border ${
              noMana
                ? 'bg-[#3b121c] text-[#fda4af] border-[#f43f5e]'
                : 'bg-[#091224] text-[#7dd3fc] border-[#38bdf8]/70'
            }`}
          >
            {manaCost}
          </span>

          {/* Keybind micro-badge (top-left rim, subtle for desktop/keyboard parity) */}
          <span className={`pointer-events-none absolute -top-1 -left-0.5 w-4 h-4 rounded-full border text-[9px] font-bold flex items-center justify-center tabular-nums ${keyboardMode ? 'bg-[#e6b85c] border-[#fde68a] text-[#101522]' : 'bg-[#0a0f1c] border-[#c8a258]/60 text-[#e6b85c]'}`}>
            {slotIdx + 1}
          </span>
        </button>
        {hint && <span aria-hidden="true" title={hint.label}
          className="pointer-events-none absolute bottom-full left-1/2 w-max max-w-[67px] -translate-x-1/2 truncate rounded bg-[#0b1022] px-1 text-center text-[8px] font-extrabold leading-tight"
          style={{ color: hint.tier === 'tri' ? '#fde047' : hint.colorHex ?? '#93c5fd' }}>
          {hint.interrupt ? '⚡ NGẮT' : `${hint.tier === 'tri' ? '★ ' : ''}${hint.label ?? ''}`}
        </span>}

        {/* Compact skill label directly below secondary arc buttons */}
        {!isPrimary && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-0.5 max-w-[66px] truncate whitespace-nowrap text-[8.5px] sm:text-[9.5px] font-bold text-[#e6eefc] text-stroke-dark leading-none text-center">
            {shortSkillName(spell.name)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none select-none overflow-hidden ${
        dodgeFxActive && screenShakeEnabled ? 'animate-dodge-edge-shake' : ''
      }`}
    >
      {/* Subtle critical low-HP peripheral crimson vignette */}
      {lowHpCritical && (
        <div
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            boxShadow: 'inset 0 0 85px rgba(225, 29, 72, 0.55)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Timed Dodge (Né Hoàn Hảo) Screen-Edge Flash & Arcane Border Rim VFX */}
      {dodgeFxActive && (
        <div
          key={dodgeFxSeq}
          data-testid="perfect-dodge-vfx"
          className="pointer-events-none fixed inset-0 z-10 animate-dodge-edge-flash"
          aria-hidden="true"
        >
          {/* Glowing emerald-cyan peripheral edge flash */}
          <div
            className={`absolute -inset-1 ${screenShakeEnabled ? 'animate-dodge-edge-shake' : ''}`}
            style={{
              boxShadow:
                'inset 0 0 72px rgba(52, 211, 153, 0.72), inset 0 0 22px rgba(103, 232, 249, 0.92), inset 0 0 4px rgba(255, 255, 255, 0.85)',
              border: '2px solid rgba(110, 231, 183, 0.88)',
            }}
          />
          {/* Crisp luminous corner brackets for unmistakable arcade-ARPG evasion feedback */}
          <div className="absolute top-2 left-2 w-8 h-8 border-t-[3px] border-l-[3px] border-[#6ee7b7] rounded-tl-lg shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
          <div className="absolute top-2 right-2 w-8 h-8 border-t-[3px] border-r-[3px] border-[#6ee7b7] rounded-tr-lg shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
          <div className="absolute bottom-2 left-2 w-8 h-8 border-b-[3px] border-l-[3px] border-[#6ee7b7] rounded-bl-lg shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
          <div className="absolute bottom-2 right-2 w-8 h-8 border-b-[3px] border-r-[3px] border-[#6ee7b7] rounded-br-lg shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
          {/* Compact timed-dodge flash badge positioned in open bottom-center clear of telegraph banner */}
          <div className="absolute left-1/2 bottom-3 sm:bottom-5 pb-safe animate-dodge-banner-pop px-3 py-1 rounded-full bg-[#0a231c]/92 border border-[#6ee7b7] shadow-[0_0_18px_rgba(52,211,153,0.75)] flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#6ee7b7]" />
            <span className="font-display text-[11px] sm:text-xs font-extrabold tracking-wider text-[#a7f3d0] uppercase">
              Né Hoàn Hảo
            </span>
          </div>
        </div>
      )}

      {/* Projected 3D Floating Damage & Reaction Callouts */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {floatingCallouts.map((c) => (
          <div
            key={c.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-display font-extrabold text-stroke-dark whitespace-nowrap ${
              c.isBig ? 'text-base sm:text-xl' : 'text-xs sm:text-sm'
            }`}
            style={{
              left: `${c.x}px`,
              top: `${c.y}px`,
              color: c.color,
            }}
          >
            {c.text}
          </div>
        ))}
      </div>

      {/* ==================== TOP PERIMETER HUD STRIP (3 NON-OVERLAPPING ZONES) ==================== */}
      <div className="absolute top-1.5 sm:top-2.5 left-2 sm:left-3 right-2 sm:right-3 pt-safe pl-safe pr-safe flex items-start justify-between gap-2">
        {/* TOP-LEFT: Hero Portrait + Vitality Bars + Quick Auto/Strategy Controls */}
        <div className="pointer-events-auto flex flex-col gap-1.5 w-[212px] sm:w-[258px] compact-h:w-[206px] shrink-0">
          <div className="flex items-center gap-1.5 bg-[#0c1120]/90 border border-[#c8a258]/55 rounded-xl p-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.65)]">
            {/* Retreat Button */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Rút về Thánh Điện"
              onClick={(e) => {
                e.currentTarget.blur();
                onRetreatToHub();
              }}
              className="h-10 w-10 rounded-lg bg-[#161f36] hover:bg-[#233154] border border-[#c8a258]/45 flex items-center justify-center text-[#e6b85c] cursor-pointer shrink-0 active:scale-95"
              title="Về Thánh Điện"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {/* Hero Arcane Crest Portrait */}
            <div
              className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center shrink-0 ${
                snapshot.playerChanneling
                  ? 'bg-[#122b52] border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.65)]'
                  : snapshot.playerInvuln > 0.05
                    ? 'bg-[#12382b] border-[#34d399]'
                    : 'bg-[#161f38] border-[#e6b85c]'
              }`}
              aria-hidden="true"
            >
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
                <path
                  d="M12 3l6 4.5-2.5 8.5h-7L6 7.5 12 3z"
                  fill="#1e2c4f"
                  stroke="#e6b85c"
                  strokeWidth="1.5"
                />
                <polygon points="12,6.5 14.8,11 12,15.5 9.2,11" fill="#67e8f9" />
              </svg>
              <span className="absolute -top-1.5 -left-1 px-1 rounded bg-[#0c1120] border border-[#e6b85c]/80 text-[8px] font-black text-[#fde047] tabular-nums">
                L{playerLevel}
              </span>
              {snapshot.playerShield > 0 && (
                <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-[#0e7490] border border-[#67e8f9] text-[8px] font-extrabold text-white tabular-nums">
                  +{Math.round(snapshot.playerShield)}
                </span>
              )}
            </div>

            {/* HP / MP / Rage Stacked Mobile Bars */}
            <div className="flex-1 min-w-0 space-y-1 tabular-nums">
              {/* HP Bar with trailing damage ghost */}
              <div>
                <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold leading-none mb-0.5">
                  <span className="text-[#fda4af]">HP</span>
                  <span className="text-[#ffe4e6]">
                    {Math.ceil(snapshot.playerHp)}/{snapshot.playerMaxHp}
                  </span>
                </div>
                <div className="relative h-2 bg-[#1a2235] rounded-full overflow-hidden border border-[#2c3857]">
                  <div
                    className="absolute inset-y-0 left-0 bg-[#fde68a]/80 transition-all duration-300"
                    style={{ width: `${playerGhostPct}%` }}
                  />
                  <div
                    className="relative h-full bg-[#e11d48] transition-all duration-100"
                    style={{ width: `${playerHpPct}%` }}
                  />
                  {playerShieldPct > 0 && (
                    <div
                      className="absolute inset-y-0 right-0 bg-[#67e8f9]/70"
                      style={{ width: `${Math.min(100, playerShieldPct)}%` }}
                    />
                  )}
                </div>
              </div>

              {/* MP Bar */}
              <div>
                <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold leading-none mb-0.5">
                  <span className="text-[#7dd3fc]">
                    MP{snapshot.playerChanneling ? ' ⚡' : ''}
                  </span>
                  <span className="text-[#e0f2fe]">
                    {Math.floor(snapshot.playerMana)}/{snapshot.playerMaxMana}
                  </span>
                </div>
                <div className="h-1.5 bg-[#1a2235] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      snapshot.playerChanneling ? 'bg-[#67e8f9]' : 'bg-[#2ca8ff]'
                    }`}
                    style={{ width: `${playerMpPct}%` }}
                  />
                </div>
              </div>

              {/* Ultimate Rage & Live EXP Micro Bar */}
              <div className="flex items-center gap-1.5">
                <span className="text-[8px] font-extrabold text-[#fde047] uppercase shrink-0">Nộ</span>
                <div className="flex-1 h-1 bg-[#1a2235] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-all duration-100"
                    style={{ width: `${playerRagePct}%` }}
                  />
                </div>
                <span className="text-[8px] font-bold text-[#fde047] shrink-0">
                  {Math.floor(playerRagePct)}%
                </span>
              </div>
              {dungeon && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[8px] font-extrabold text-[#4ade80] uppercase shrink-0">EXP</span>
                  <div className="flex-1 h-1 bg-[#1a2235] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#4ade80] transition-all duration-150"
                      style={{ width: `${expPct}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-bold text-[#86efac] shrink-0">{expPct}%</span>
                </div>
              )}
            </div>
          </div>

          {/* Compact Auto-Battle & AI Strategy Quick Bar */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAuto();
              }}
              className={`min-h-10 px-2.5 rounded-lg text-[10px] font-extrabold border cursor-pointer whitespace-nowrap transition-colors active:scale-95 ${
                snapshot.autoEnabled
                  ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4] shadow-[0_0_10px_rgba(230,184,92,0.4)]'
                  : 'bg-[#0c1120]/90 text-[#cbd8ed] border-[#3a4a6e]'
              }`}
            >
              {snapshot.autoEnabled ? 'AUTO: BẬT' : 'ĐÁNH TAY'}
            </button>

            <ChoicePopover label="Chiến thuật Auto-AI" value={snapshot.strategy}
              options={STRATEGIES} onChange={onChangeStrategy} className="flex-1" />
          </div>

          {/* Active Self-Buffs, Counter Cue & Environmental Field Aura Strip */}
          {((snapshot.playerBuffs && snapshot.playerBuffs.length > 0) ||
            (snapshot.activeFieldLabels && snapshot.activeFieldLabels.length > 0) ||
            snapshot.perfectDodgeCounterReady) && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5 pointer-events-none">
              {snapshot.perfectDodgeCounterReady && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0c2620]/95 border border-[#34d399] text-[#6ee7b7] text-[9px] font-extrabold whitespace-nowrap shadow">
                  ✦ Phản Công +50% Phá Thế
                </span>
              )}
              {snapshot.playerBuffs?.map((buff) => (
                <span
                  key={buff.id}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0c1120]/92 border text-[9px] font-extrabold tabular-nums whitespace-nowrap shadow"
                  style={{
                    borderColor: `${ELEMENTS[buff.element].colorHex}99`,
                    color: ELEMENTS[buff.element].colorHex,
                  }}
                >
                  <span>{buff.name}</span>
                  <span className="text-[#f8f2e2]">{buff.remaining.toFixed(1)}s</span>
                </span>
              ))}
              {snapshot.activeFieldLabels?.map((fieldLabel) => (
                <span
                  key={fieldLabel}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0d1f26]/92 border border-[#2dd4bf]/70 text-[#5eead4] text-[9px] font-extrabold whitespace-nowrap shadow"
                >
                  ◈ {fieldLabel}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* TOP-CENTER: Sleek Target / Boss Health Bar + Tier Drop Badge & Next-Floor Portal CTA */}
        <div className="pointer-events-auto flex-1 max-w-[440px] compact-h:max-w-[336px] min-w-0 flex flex-col items-center gap-1.5">
          <div data-testid="boss-hp-card" className="w-full bg-[#0c1120]/90 border border-[#c8a258]/55 rounded-xl px-2.5 sm:px-3.5 py-1.5 shadow-[0_6px_22px_rgba(0,0,0,0.72)]">
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <ElementSvgIcon element={snapshot.bossElement} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="font-display font-bold text-[#f8f2e2] truncate">
                  {snapshot.bossName}
                  {snapshot.mode === 'survival' ? ` · Đợt ${snapshot.wave}` : ''}
                </span>
                {!dungeon && (
                  <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#271b38] text-[#e6b85c] shrink-0 whitespace-nowrap">
                    P{snapshot.bossPhaseIndex + 1}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="tabular-nums font-bold text-[#fda4af] text-[10px] sm:text-xs whitespace-nowrap">
                  {Math.ceil(snapshot.bossHp).toLocaleString()}/{snapshot.bossMaxHp.toLocaleString()}
                </span>
                {dungeon && onCycleTarget && dungeon.enemiesRemaining > 1 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleTarget();
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#1a2540] hover:bg-[#26365c] border border-[#c8a258]/50 text-[9px] font-extrabold text-[#fde047] cursor-pointer whitespace-nowrap"
                    title="Đổi mục tiêu [Tab]"
                  >
                    Đổi
                  </button>
                )}
              </div>
            </div>

            {/* Target HP Bar with trailing damage ghost */}
            <div className="relative mt-1 h-2 sm:h-2.5 w-full bg-[#1a2235] rounded-full overflow-hidden border border-[#2c3857]">
              <div
                className="absolute inset-y-0 left-0 bg-[#fef08a]/85 transition-all duration-300"
                style={{ width: `${bossGhostPct}%` }}
              />
              <div
                className="relative h-full transition-all duration-100"
                style={{
                  width: `${bossHpPct}%`,
                  background:
                    dungeon?.targetEnemyTier === 'elite'
                      ? '#a855f7'
                      : dungeon?.targetEnemyTier === 'normal'
                        ? '#f97316'
                        : snapshot.bossPhaseIndex >= 2
                          ? '#e11d48'
                          : '#ef4444',
                }}
              />
            </div>

            {/* Posture Break 2.0 Bar (Bosses & Dungeon Elites) */}
            {(snapshot.bossMaxStagger ?? 0) > 0 && (
              <div className="mt-1 flex items-center gap-1.5" data-testid="posture-bar-row">
                <span
                  className={`text-[8.5px] font-extrabold uppercase tracking-wide shrink-0 whitespace-nowrap ${
                    snapshot.bossPosture?.staggered
                      ? 'text-[#fda4af] animate-pulse'
                      : snapshot.bossTelegraph?.interruptible
                        ? 'text-[#fde047]'
                        : 'text-[#e6b85c]'
                  }`}
                >
                  {snapshot.bossPosture?.staggered
                    ? <>★ <KeywordTooltip keyword="Suy Yếu" /> {snapshot.bossPosture.staggerTimer.toFixed(1)}s</>
                    : snapshot.bossTelegraph?.interruptible
                      ? <>⚡ TỤ LỰC · <KeywordTooltip keyword="Phá Thế" /></>
                      : 'Thế Thủ'}
                </span>
                <div className="relative flex-1 h-1.5 bg-[#161c2e] rounded-full overflow-hidden border border-[#3a3120]">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${
                        snapshot.bossPosture?.staggered
                          ? Math.max(0, Math.min(100, (snapshot.bossPosture.staggerTimer / (snapshot.bossPosture.staggerDuration ?? 4)) * 100))
                          : snapshot.bossPosture
                            ? Math.max(
                                0,
                                Math.min(
                                  100,
                                  (snapshot.bossPosture.posture / Math.max(1, snapshot.bossPosture.maxPosture)) * 100,
                                ),
                              )
                            : Math.max(
                                0,
                                Math.min(
                                  100,
                                  ((snapshot.bossStagger ?? 0) / Math.max(1, snapshot.bossMaxStagger ?? 1)) * 100,
                                ),
                              )
                      }%`,
                      background: snapshot.bossPosture?.staggered
                        ? 'linear-gradient(90deg, #f43f5e, #fbbf24)'
                        : snapshot.bossTelegraph?.interruptible
                          ? '#fde047'
                          : 'linear-gradient(90deg, #d97706, #fbbf24)',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Elite Affixes, Ward, Frost Aegis & Boss Mechanic Hint */}
            {((snapshot.bossActiveAffixes && snapshot.bossActiveAffixes.length > 0) ||
              snapshot.bossFrostAegisActive ||
              snapshot.bossWardElement ||
              snapshot.bossMechanicHint) && (
              <div className="mt-1 flex flex-wrap items-center gap-1 text-[8.5px] font-extrabold">
                {snapshot.bossActiveAffixes?.slice(0, 2).map((affixId) => {
                  const def = ELITE_AFFIXES[affixId];
                  if (!def) return null;
                  return (
                    <span
                      key={affixId}
                      title={def.descriptionVi}
                      data-testid={`elite-affix-${affixId}`}
                      className="px-1.5 py-0.5 rounded bg-[#141a2e] border whitespace-nowrap"
                      style={{ borderColor: `${def.color}aa`, color: def.color }}
                    >
                      ◆ {def.shortTag}
                    </span>
                  );
                })}
                {snapshot.bossFrostAegisActive && (
                  <span className="px-1.5 py-0.5 rounded bg-[#0c2738] border border-[#38bdf8]/80 text-[#7dd3fc] whitespace-nowrap">
                    ❄ Băng Giáp (-40%)
                  </span>
                )}
                {snapshot.bossWardElement && (
                  <span
                    className="px-1.5 py-0.5 rounded bg-[#1b1f33] border whitespace-nowrap"
                    style={{
                      borderColor: `${ELEMENTS[snapshot.bossWardElement].colorHex}99`,
                      color: ELEMENTS[snapshot.bossWardElement].colorHex,
                    }}
                  >
                    Kháng {ELEMENTS[snapshot.bossWardElement].name}
                  </span>
                )}
                {snapshot.bossMechanicHint && (
                  <span className="px-1.5 py-0.5 rounded bg-[#2a1f14] border border-[#f59e0b]/60 text-[#fde68a] truncate max-w-full">
                    ! {snapshot.bossMechanicHint}
                  </span>
                )}
              </div>
            )}

            {/* Elemental Auras, Tier Drop Rate & Floor Status */}
            <div className="mt-1 flex items-center justify-between gap-1.5 min-h-[16px] text-[9px] sm:text-[10px]">
              <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
                {dungeon && (
                  <span
                    className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap ${
                      TIER_BADGE[dungeon.targetEnemyTier].cls
                    }`}
                  >
                    {TIER_BADGE[dungeon.targetEnemyTier].label}
                  </span>
                )}
                {snapshot.bossArmorShred > 0.01 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#3b2e13] text-[#fde047] font-bold tabular-nums shrink-0">
                    Giáp -{Math.round(snapshot.bossArmorShred * 100)}%
                  </span>
                )}
                {snapshot.bossStunned > 0.05 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#3b1d54] text-[#e9d5ff] font-bold tabular-nums shrink-0">
                    Choáng {snapshot.bossStunned.toFixed(1)}s
                  </span>
                )}
                {snapshot.thermalCores.length > 0 && (() => {
                  const firstKind = snapshot.thermalCores[0]?.kind ?? 'thermal_core';
                  const constructLabel =
                    firstKind === 'volt_pylon'
                      ? 'Trụ Tụ Điện'
                      : firstKind === 'ice_wall'
                        ? 'Tường Băng'
                        : firstKind === 'revival_seed'
                          ? 'Hạt Hồi Sinh'
                          : firstKind === 'safe_zone'
                            ? 'Vùng An Toàn'
                            : 'Lõi Nhiệt';
                  return (
                    <span className="px-1.5 py-0.5 rounded bg-[#421c14] text-[#fb923c] font-bold shrink-0">
                      {constructLabel}: {snapshot.thermalCores.length}
                    </span>
                  );
                })()}
                {snapshot.bossAuras.length === 0 ? (
                  <span className="text-[#8a9cb8] truncate">
                    {dungeon
                      ? `${dungeon.floorName} · Diệt ${dungeon.sessionKills} · Nhặt ${dungeon.sessionLootCount} đồ`
                      : 'Chưa gắn nguyên tố'}
                  </span>
                ) : (
                  snapshot.bossAuras.map((g) => (
                    <span
                      key={g.element}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold text-[#0b0e17]"
                      style={{ backgroundColor: ELEMENTS[g.element].colorHex }}
                    >
                      <ElementSvgIcon element={g.element} className="w-4 h-4" />
                      {ELEMENTS[g.element].name}
                    </span>
                  ))
                )}
              </div>
              <div className="text-[#9cb0cf] tabular-nums shrink-0 hidden md:block">
                {snapshot.elapsedTime.toFixed(1)}s · {snapshot.reactionsTriggered} PỨ
              </div>
            </div>
          </div>

          {snapshot.bossTelegraph && (
            <div data-testid="boss-telegraph" role="status"
              className="w-full rounded-lg border border-[#fb7185] bg-[#36121b]/95 px-2 py-1 text-center text-[11px] font-bold text-[#ffe4e6] shadow-lg">
              ⚠ {snapshot.bossTelegraph.label} {snapshot.bossTelegraph.interruptible ? '· Ngắt bằng phản ứng' : '· Né ngay'}
            </div>
          )}
          {/* Nearby Dungeon Room Event Interaction CTA */}
          {dungeon && dungeon.nearbyEventId && !dungeon.pendingEventChoice && onInteractDungeonEvent && (() => {
            const nearby = (dungeon.events ?? []).find((ev) => ev.id === dungeon.nearbyEventId);
            if (!nearby || nearby.status !== 'available') return null;
            const meta = DUNGEON_EVENT_META[nearby.kind];
            return (
              <button
                type="button"
                tabIndex={-1}
                data-testid="interact-dungeon-event-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onInteractDungeonEvent(nearby.id);
                }}
                className="min-h-10 max-w-full px-3 py-1.5 rounded-xl bg-[#101c36] hover:bg-[#1a2b50] text-[#f8f2e2] border-2 font-extrabold text-xs shadow-[0_0_20px_rgba(56,189,248,0.45)] cursor-pointer active:scale-95"
                style={{ borderColor: meta.colorHex }}
              >
                ✦ Tương Tác: {nearby.titleVi} [E]
              </button>
            );
          })()}

          {/* Unlocked Next-Floor Portal CTA (Seamless Zero-Reset Progression) */}
          {dungeon && dungeon.portal.unlocked && onAdvanceFloor && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onAdvanceFloor();
              }}
              className="min-h-10 max-w-full px-3 py-1.5 rounded-xl bg-[#e6b85c] hover:bg-[#f4cb73] text-[#0e1322] border-2 border-[#fff3c4] font-extrabold text-xs shadow-[0_0_22px_rgba(253,224,71,0.55)] cursor-pointer active:scale-95"
            >
              ✦ Cổng Đã Mở · Sang Tầng {dungeon.floor + 1} (Giữ Nguyên Cấp & Đồ) →
            </button>
          )}
        </div>

        {/* TOP-RIGHT: Utility Icons + Live RPG Character/Bag Button + Corner Minimap */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1">
            {onOpenCharacterBag && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Mở Bảng Chỉ Số và Túi Đồ"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCharacterBag();
                }}
                className="relative h-9 sm:h-10 px-2.5 rounded-lg bg-[#152440]/94 hover:bg-[#1e335a] border border-[#e6b85c]/70 text-[10px] sm:text-xs font-extrabold text-[#fde047] cursor-pointer whitespace-nowrap flex items-center gap-1"
                title="Chỉ Số & Trang Bị [C]"
              >
                <span>Túi / Chỉ Số</span>
                {unspentAttrPoints > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#4ade80] text-[#0b0e17] text-[9px] font-black tabular-nums">
                    +{unspentAttrPoints}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label={`Chất lượng hiệu ứng: ${QUALITY_LABELS[animationQuality].full}`}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleQuality();
              }}
              className="hidden sm:inline-flex items-center h-9 sm:h-10 px-2 rounded-lg bg-[#0c1120]/90 hover:bg-[#1a243e] border border-[#3a4a6e] text-[10px] font-bold text-[#a9bbd6] cursor-pointer whitespace-nowrap"
              title={`Hiệu ứng: ${QUALITY_LABELS[animationQuality].full}`}
            >
              VFX: {QUALITY_LABELS[animationQuality].short}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Nhật ký chiến đấu"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowLog((v) => !v);
              }}
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center text-[10px] font-bold cursor-pointer ${
                showLog
                  ? 'bg-[#e6b85c] text-[#101522] border-[#fff0c4]'
                  : 'bg-[#0c1120]/90 hover:bg-[#1a243e] text-[#f4efe4] border-[#c8a258]/45'
              }`}
              title="Nhật ký chiến đấu"
            >
              Log
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0c1120]/90 hover:bg-[#1a243e] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              title="Âm thanh [M]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                {muted ? (
                  <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" />
                ) : (
                  <path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Tạm dừng"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#0c1120]/90 hover:bg-[#1a243e] border border-[#c8a258]/45 flex items-center justify-center text-[#f4efe4] cursor-pointer"
              title="Tạm dừng [Esc]"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>

          <CombatContext snapshot={snapshot} />
          {/* Live Dungeon Corner Minimap */}
          {dungeon ? (
            <DungeonMinimap
              dungeon={dungeon}
              playerX={snapshot.playerX}
              playerZ={snapshot.playerZ}
              compact={isCompact}
            />
          ) : (
            <div className="md:hidden text-[10px] font-bold text-[#cbd8ed] tabular-nums text-stroke-dark pr-0.5">
              {snapshot.elapsedTime.toFixed(1)}s · {snapshot.reactionsTriggered} PỨ
            </div>
          )}
        </div>
      </div>

      {/* Live Farmed Loot & EXP Feed (floating neatly above the left joystick) */}
      {lootFeed.length > 0 && (
        <div className="fixed left-2 sm:left-5 bottom-[134px] sm:bottom-[172px] pb-safe pl-safe z-20 pointer-events-none flex flex-col gap-1 max-w-[235px] sm:max-w-[285px]">
          {lootFeed.slice(-3).map((entry) => (
            <div
              key={entry.id}
              className="px-2.5 py-1 rounded-lg bg-[#0b1020]/88 border border-[#2c3b5e] text-[10px] sm:text-[11px] font-bold truncate shadow-md"
              style={{ color: entry.color }}
            >
              {entry.text}
            </div>
          ))}
        </div>
      )}

      {/* Optional Combat Log Drawer */}
      {showLog && (
        <div className="absolute top-16 sm:top-20 right-2.5 sm:right-3 w-64 sm:w-72 max-h-44 sm:max-h-56 overflow-y-auto pointer-events-auto bg-[#0c1120]/94 border border-[#3a4a6e] rounded-xl p-2.5 text-[11px] space-y-1 z-30 shadow-2xl">
          <div className="font-bold text-[#e6b85c] uppercase tracking-wider text-[10px]">
            Nhật Ký Chiến Đấu
          </div>
          {snapshot.combatLog.length === 0 ? (
            <div className="text-[#8a9cb8]">Bắt đầu giao chiến...</div>
          ) : (
            snapshot.combatLog.map((entry) => (
              <div key={entry.id} className="text-[#cbd8ed] leading-snug">
                • {entry.text}
              </div>
            ))
          )}
        </div>
      )}

      <TowerRouteChoices dungeon={dungeon} onChooseBranch={onChooseTowerBranch} onChooseBoon={onChooseTowerBoon} />

      {/* Survival Mode Roguelike Upgrade Picker Modal */}
      {snapshot.pendingSurvivalUpgrades && (
        <div className="fixed inset-0 z-40 pointer-events-auto bg-[#060912]/78 flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-2xl bg-[#101628] border-2 border-[#e6b85c] rounded-xl p-3.5 sm:p-5 shadow-2xl max-h-[88dvh] overflow-y-auto">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#e6b85c] font-bold">
              Đấu Trường Sinh Tồn · Vượt Đợt {snapshot.wave}
            </div>
            <h3 className="font-display text-base sm:text-xl font-bold text-[#f8f2e2] mt-0.5">
              Chọn 1 Cường Hóa Cho Đợt Tiếp Theo
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-3">
              {snapshot.pendingSurvivalUpgrades.map((up, index) => (
                <BoonChoiceCard key={up.id} index={index} name={up.name} description={up.description} icon="★"
                  onChoose={() => onSelectSurvivalUpgrade(up.id)} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Dungeon Room Event Choice Modal (Elemental Shrine / Pact Altar) */}
      {dungeon?.pendingEventChoice && onInteractDungeonEvent && (
        <div className="fixed inset-0 z-40 pointer-events-auto bg-[#060912]/80 flex items-center justify-center p-3 sm:p-4">
          <div
            role="dialog"
            aria-label={dungeon.pendingEventChoice.kind === 'elemental_shrine' ? 'Đền Thờ Nguyên Tố' : 'Bàn Thờ Đánh Đổi'}
            className="w-full max-w-2xl bg-[#101628] border-2 rounded-xl p-4 sm:p-5 shadow-2xl max-h-[88dvh] overflow-y-auto"
            style={{
              borderColor:
                dungeon.pendingEventChoice.kind === 'elemental_shrine' ? '#38bdf8' : '#f43f5e',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div
                  className="text-[11px] uppercase tracking-[0.2em] font-extrabold"
                  style={{
                    color:
                      dungeon.pendingEventChoice.kind === 'elemental_shrine' ? '#38bdf8' : '#fb7185',
                  }}
                >
                  {dungeon.pendingEventChoice.kind === 'elemental_shrine'
                    ? 'Đền Thờ Nguyên Tố · Chọn 1 Phúc Lợi'
                    : 'Bàn Thờ Đánh Đổi · Giao Kèo Rủi Ro Cao'}
                </div>
                <h3 className="font-display text-base sm:text-xl font-bold text-[#f8f2e2] mt-0.5">
                  {dungeon.pendingEventChoice.kind === 'elemental_shrine'
                    ? 'Nhận 1 Trong 3 Phúc Lợi Tạm Thời'
                    : 'Hiến Tế Sinh Lực Đổi Sức Mạnh & Rương Trùm'}
                </h3>
              </div>
              {onDismissEventChoice && (
                <button
                  type="button"
                  onClick={onDismissEventChoice}
                  className="px-2.5 py-1 rounded bg-[#1a243e] hover:bg-[#253358] text-xs font-bold text-[#cbd8ed] cursor-pointer"
                >
                  Để Sau
                </button>
              )}
            </div>

            {dungeon.pendingEventChoice.kind === 'elemental_shrine' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3.5">
                {SHRINE_BLESSINGS.map((b, index) => (
                  <BoonChoiceCard key={b.id} index={index} name={b.nameVi} icon="✦" color={b.colorHex}
                    description={`${b.descriptionVi} · ${b.duration}s`} testId={`shrine-choice-${b.id}`}
                    onChoose={() => onInteractDungeonEvent(dungeon.pendingEventChoice!.eventId, b.id)} />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3.5">
                {PACT_ALTAR_OPTIONS.map((opt, index) => (
                  <BoonChoiceCard key={opt.id} index={index} name={opt.nameVi} icon="☥" color={opt.colorHex}
                    description={opt.rewardVi} consequence={opt.tradeoffVi} testId={`pact-choice-${opt.id}`}
                    onChoose={() => onInteractDungeonEvent(dungeon.pendingEventChoice!.eventId, opt.id)} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== BOTTOM-CENTER: LIVE SPELL CASTING BAR ==================== */}
      {snapshot.playerCasting && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 pb-safe pointer-events-none z-20 w-[180px] sm:w-[220px]">
          <div className="bg-[#0c1120]/90 border border-[#e6b85c]/60 rounded-lg px-2.5 py-1 shadow-lg">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#f8f2e2] mb-0.5">
              <span className="truncate">
                {snapshot.playerCasting.isOmega && <span className="mr-1 text-[#fde047]">✦ OMEGA</span>}
                {SPELL_MAP[snapshot.playerCasting.spellId]?.name ?? 'Đang niệm phép'}
              </span>
              <span className="tabular-nums text-[#fde047] ml-1">
                {Math.round(snapshot.playerCasting.progress * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#1a2235] rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.min(100, snapshot.playerCasting.progress * 100)}%`,
                  backgroundColor: ELEMENTS[snapshot.playerCasting.element].colorHex,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM-LEFT THUMB ZONE: MOBILE VIRTUAL JOYSTICK ==================== */}
      <div data-testid="combat-joystick" data-input-mode={keyboardMode ? 'keyboard' : 'touch'}
        className={`fixed left-2 sm:left-5 bottom-2 sm:bottom-5 pb-safe pl-safe z-30 pointer-events-auto transition-opacity ${keyboardMode && autoHideJoystickOnKeyboard ? 'opacity-15 hover:opacity-80 focus-within:opacity-80' : ''}`}>
        <VirtualJoystick onMove={onMoveVector} compact={compactControls} />
      </div>

      {/* ==================== BOTTOM-RIGHT THUMB ZONE: MOBILE ARPG RADIAL SKILL WHEEL ==================== */}
      <div
        data-testid="mobile-skill-wheel"
        className={`fixed right-2 sm:right-5 bottom-2 sm:bottom-5 pb-safe pr-safe z-30 pointer-events-none origin-bottom-right ${hudScale === 'large' ? 'scale-[1.08]' : ''}`}
        style={{
          width: `${layout.width}px`,
          height: `${layout.height}px`,
        }}
      >
        {/* Slot 1: Big Primary Attack / Main Spell Anchor */}
        {renderSkillMedallion(0, layout.primary, true)}

        {/* Slots 2..5: 4 Concentric Arc Spell Medallions */}
        {layout.arcSkills.map((placement, idx) => renderSkillMedallion(idx + 1, placement, false))}

        {/* DODGE (Né Tránh) Circular Action Button */}
        <div className="absolute pointer-events-auto" style={positionStyle(layout.dodge)}>
          {burstKey['dodge'] && (
            <span
              key={burstKey['dodge']}
              className="pointer-events-none absolute -inset-1 rounded-full border-2 border-[#34d399] animate-skill-burst"
            />
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Né tránh (Phím Space)"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              firePointerAction('dodge', onDodge);
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              fireKeyboardClickFallback('dodge', onDodge);
            }}
            className={`relative w-full h-full rounded-full border-2 flex flex-col items-center justify-center touch-none select-none cursor-pointer transition-transform active:scale-90 ${
              dodgeFxActive
                ? 'bg-[#134e3a] border-[#a7f3d0] text-[#ecfdf5] shadow-[0_0_24px_rgba(52,211,153,0.95)] scale-105'
                : snapshot.playerDodgeCooldown > 0.05
                  ? 'bg-[#101827]/88 border-[#2d4042] text-[#7c9995]'
                  : 'bg-[#123329]/94 hover:bg-[#194739] border-[#34d399] text-[#6ee7b7] shadow-[0_0_14px_rgba(52,211,153,0.35)]'
            }`}
            title="Né Tránh [Space]"
          >
            <CombatSkillArt
              skillId="dodge"
              active={dodgeFxActive}
              dimmed={snapshot.playerDodgeCooldown > 0.05}
            />
            <span className="relative z-10 mt-auto mb-1 px-1.5 py-[1px] rounded-full bg-[#071915]/85 text-[9px] font-extrabold text-[#ecfdf5] leading-none text-stroke-dark">
              Né
            </span>
            <RadialCooldownSweep
              remaining={snapshot.playerDodgeCooldown}
              total={DODGE_BASE_CD}
              size={layout.dodge.size}
            />
          </button>
        </div>

        {/* CHANNEL (Tụ Linh - Hold to Regen MP & Shield) Circular Button */}
        <div className="absolute pointer-events-auto" style={positionStyle(layout.channel)}>
          {snapshot.playerChanneling && (
            <span className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-[#38bdf8] animate-skill-ready" />
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Tụ Linh hồi Mana (Giữ phím Q)"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              onChannelChange(true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onChannelChange(false);
            }}
            onPointerCancel={() => onChannelChange(false)}
            onPointerLeave={() => onChannelChange(false)}
            className={`relative w-full h-full rounded-full border-2 flex flex-col items-center justify-center touch-none select-none cursor-pointer transition-all ${
              snapshot.playerChanneling
                ? 'scale-95 bg-[#1d4ed8] border-[#bae6fd] text-white shadow-[0_0_18px_rgba(56,189,248,0.75)]'
                : 'bg-[#102240]/92 hover:bg-[#17315c] border-[#38bdf8]/80 text-[#7dd3fc] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
            }`}
            title="Giữ để hồi Mana & Khiên [Q]"
          >
            <CombatSkillArt
              skillId="channel"
              active={snapshot.playerChanneling}
            />
            <span className="relative z-10 mt-auto mb-1 px-1.5 py-[1px] rounded-full bg-[#09152a]/85 text-[8.5px] font-extrabold text-[#e0f2fe] leading-none text-stroke-dark whitespace-nowrap">
              {snapshot.playerChanneling ? 'Đang tụ' : 'Tụ Linh'}
            </span>
          </button>
        </div>

        {/* ULTIMATE (Tuyệt Kỹ Tam Nguyên) Circular Crest with SVG Charge Ring */}
        <div className="absolute pointer-events-auto" style={positionStyle(layout.ultimate)}>
          {ultReady && (
            <span className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-[#fde047] animate-skill-ready" />
          )}
          {burstKey['ultimate'] && (
            <span
              key={burstKey['ultimate']}
              className="pointer-events-none absolute -inset-1 rounded-full border-2 border-[#fde047] animate-skill-burst"
            />
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={!ultReady}
            aria-label={`${snapshot.dynamicUltimateLabel ?? 'Tuyệt Kỹ'} ${Math.floor(playerRagePct)}% (Phím R)`}
            onPointerDown={(e) => {
              if (!ultReady) return;
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              firePointerAction('ultimate', onUltimate);
            }}
            onClick={(e) => {
              if (!ultReady) return;
              e.currentTarget.blur();
              fireKeyboardClickFallback('ultimate', onUltimate);
            }}
            className={`relative w-full h-full rounded-full flex flex-col items-center justify-center touch-none select-none transition-transform ${
              ultReady
                ? 'bg-[#e6b85c] hover:bg-[#f4cb73] text-[#101522] shadow-[0_0_24px_rgba(253,224,71,0.7)] cursor-pointer active:scale-90'
                : 'bg-[#12182b]/92 text-[#94a7c6] cursor-not-allowed'
            }`}
            title={`${snapshot.dynamicUltimateLabel ?? 'Tuyệt Kỹ'} [R]`}
          >
            <CombatSkillArt
              skillId="ultimate"
              active={ultReady}
              dimmed={!ultReady}
            />

            {/* Outer circular charge progress ring */}
            <svg
              width={layout.ultimate.size}
              height={layout.ultimate.size}
              viewBox={`0 0 ${layout.ultimate.size} ${layout.ultimate.size}`}
              className="pointer-events-none absolute inset-0 -rotate-90 z-10"
              aria-hidden="true"
            >
              <circle
                cx={layout.ultimate.size / 2}
                cy={layout.ultimate.size / 2}
                r={ultRingRadius}
                fill="none"
                stroke="#2c3959"
                strokeWidth="3.5"
              />
              <circle
                cx={layout.ultimate.size / 2}
                cy={layout.ultimate.size / 2}
                r={ultRingRadius}
                fill="none"
                stroke={ultReady ? '#fff7d6' : '#f59e0b'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={ultRingCircumference}
                strokeDashoffset={ultRingDashOffset}
              />
            </svg>

            <span
              className={`relative z-20 mt-auto mb-1.5 px-1.5 py-[1px] rounded-full text-[8.5px] font-black leading-none tabular-nums text-stroke-dark ${
                ultReady
                  ? 'bg-[#2b1a04]/88 text-[#fde047]'
                  : 'bg-[#0b1020]/85 text-[#e2ebf8]'
              }`}
            >
              {ultReady ? 'TUYỆT KỸ' : `${Math.floor(playerRagePct)}%`}
            </span>
          </button>
          {snapshot.dynamicUltimateElements && <span aria-hidden="true"
            className="pointer-events-none absolute -top-1 left-1/2 z-20 flex -translate-x-1/2 gap-0.5 rounded-full border border-[#e6b85c]/60 bg-[#0b1022] p-0.5">
            {snapshot.dynamicUltimateElements.map((element) => <ElementSvgIcon key={element} element={element} className="h-3 w-3" />)}
          </span>}
        </div>
      </div>
    </div>
  );
};
