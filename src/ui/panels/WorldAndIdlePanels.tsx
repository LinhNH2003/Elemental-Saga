import React, { useState } from 'react';
import { AREAS, BOSSES } from '../../content/areas';
import { ELEMENTS } from '../../content/elements';
import { RARITY_META, RELICS, SLOT_LABELS } from '../../content/equipment';
import { ACHIEVEMENTS, QUESTS } from '../../content/talents';
import {
  CombatMode,
  DungeonDifficulty,
  IdleActivityType,
  SaveGame,
} from '../../core/types';
import { ENEMY_DROP_RATES, getTowerFloorTheme } from '../../sim/dungeonMap';
import { ElementSvgIcon } from '../shared/ElementIcons';
import { PANEL_CLOSE_BUTTON_CLASS, PANEL_HEADER_PHONE, PANEL_OVERLAY_CLASS, panelBoxClass } from '../shared/panelLayout';

interface WorldPanelProps {
  save: SaveGame;
  onClose: () => void;
  onStartCombat: (params: {
    mode: CombatMode;
    areaId: string;
    bossId: string;
    dungeonDifficulty?: DungeonDifficulty;
    towerFloor?: number;
  }) => void;
}

export const WorldMapPanel: React.FC<WorldPanelProps> = ({ save, onClose, onStartCombat }) => {
  const highestFloor = Math.max(1, save.progression.highestTowerFloor ?? 1);
  const [selectedFloor, setSelectedFloor] = useState(highestFloor);
  const [selectedAreaId, setSelectedAreaId] = useState(save.progression.unlockedAreas[0] ?? 'origin_plains');
  const [dungeonDiff, setDungeonDiff] = useState<DungeonDifficulty>('normal');

  const floorTheme = getTowerFloorTheme(selectedFloor);
  const selectedArea = AREAS.find((a) => a.id === selectedAreaId) ?? AREAS[0];
  const boss = BOSSES[selectedArea.bossId];
  const isUnlocked = save.progression.unlockedAreas.includes(selectedArea.id);
  const kills = save.progression.defeatedBosses[boss.id] ?? 0;

  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Bản Đồ Thế Giới"
        className={panelBoxClass('lg')}
      >
        <div className={`flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#e6b85c] font-bold truncate">
              Cổng Thám Hiểm · 11 Khu Vực & Vệ Thần
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#f8f2e2] truncate">Bản Đồ Thế Giới</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={PANEL_CLOSE_BUTTON_CLASS}
          >
            Đóng
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 compact-h:p-2.5 phone:p-2.5">
          {/* Featured RPG Dungeon Tower Card — Wide Multi-Chamber Map, Zero-Reset Progression */}
          <div className="bg-[#141f38] border-2 border-[#e6b85c]/75 rounded-xl p-3 sm:p-3.5 shadow-[0_6px_22px_rgba(0,0,0,0.5)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] px-2 py-0.5 rounded bg-[#e6b85c] text-[#101522]">
                    Tháp Hầm Ngục RPG · Không Reset
                  </span>
                  <span className="text-[11px] font-bold text-[#67e8f9] tabular-nums">
                    Kỷ lục: Tầng {highestFloor} · Đã diệt {(save.progression.totalMonstersSlain ?? 0).toLocaleString()} quái
                  </span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#f8f2e2] mt-1">
                  Tầng {selectedFloor}: {floorTheme.area.name} — Trùm {floorTheme.boss.name}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#cbd8ed] tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-[#0e1526] border border-[#2c3c60]">
                    Quái Nhỏ: <strong className="text-[#93c5fd]">{Math.round(ENEMY_DROP_RATES.normal.gearChance * 100)}%</strong> đồ
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#1b1530] border border-[#a855f7]/50">
                    Quái To Tinh Anh: <strong className="text-[#d8b4fe]">{Math.round(ENEMY_DROP_RATES.elite.gearChance * 100)}%</strong> đồ hiếm
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#2d1812] border border-[#f59e0b]/60">
                    Trùm Tầng: <strong className="text-[#fde047]">{Math.round(ENEMY_DROP_RATES.boss.gearChance * 100)}%</strong> đồ + Mở Cổng
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 bg-[#0c1120] border border-[#34466e] rounded-lg p-1 tabular-nums">
                  <button
                    type="button"
                    disabled={selectedFloor <= 1}
                    onClick={() => setSelectedFloor((f) => Math.max(1, f - 1))}
                    className="w-8 h-8 rounded bg-[#18233d] hover:bg-[#233256] disabled:opacity-40 text-sm font-bold text-[#f4efe4] cursor-pointer"
                    aria-label="Giảm tầng Tháp"
                  >
                    −
                  </button>
                  <span className="px-2 text-xs font-extrabold text-[#fde047] whitespace-nowrap">
                    Tầng {selectedFloor}
                  </span>
                  <button
                    type="button"
                    disabled={selectedFloor >= highestFloor}
                    onClick={() => setSelectedFloor((f) => Math.min(highestFloor, f + 1))}
                    className="w-8 h-8 rounded bg-[#18233d] hover:bg-[#233256] disabled:opacity-40 text-sm font-bold text-[#f4efe4] cursor-pointer"
                    aria-label="Tăng tầng Tháp"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onStartCombat({
                      mode: 'tower',
                      areaId: floorTheme.area.id,
                      bossId: floorTheme.boss.id,
                      towerFloor: selectedFloor,
                    })
                  }
                  className="min-h-[44px] px-4 sm:px-5 py-2 rounded-xl bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap shadow-[0_4px_16px_rgba(230,184,92,0.35)]"
                >
                  Vào Tháp Tầng {selectedFloor}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
          {/* Left 11 Realms List */}
          <div className="sm:col-span-5 max-h-[360px] overflow-y-auto space-y-1.5 pr-1">
            {AREAS.map((area) => {
              const unlocked = save.progression.unlockedAreas.includes(area.id);
              const selected = area.id === selectedArea.id;
              const areaBoss = BOSSES[area.bossId];
              const cleared = (save.progression.defeatedBosses[areaBoss.id] ?? 0) > 0;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setSelectedAreaId(area.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#1c2744] border-[#e6b85c]'
                      : unlocked
                        ? 'bg-[#131b30] border-[#283452] hover:bg-[#19233d]'
                        : 'bg-[#0f1423] border-[#1f273d] opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {area.element !== 'mixed' && area.element !== 'chaos' ? (
                      <ElementSvgIcon element={area.element} className="w-5 h-5 shrink-0" />
                    ) : (
                      <span
                        className="w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-bold shrink-0"
                        style={{ borderColor: area.accentColorHex, color: area.accentColorHex }}
                      >
                        {area.index}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#f4efe4] truncate">
                        {area.index}. {area.name}
                      </div>
                      <div className="text-[10px] text-[#9cb0cf] truncate">
                        Cấp đề xuất {area.recommendedLevel} · {areaBoss.name}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                      !unlocked
                        ? 'bg-[#1f2638] text-[#8495b3]'
                        : cleared
                          ? 'bg-[#153629] text-[#4ade80]'
                          : 'bg-[#362814] text-[#fde047]'
                    }`}
                  >
                    {!unlocked ? 'Khóa' : cleared ? 'Đã Hạ' : 'Mới'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Area & Boss Detail + Launch Modes */}
          <div className="sm:col-span-7 compact-h:col-span-7 compact-h:overflow-y-auto compact-h:min-h-0 phone:col-span-7 phone:overflow-y-auto phone:min-h-0 flex flex-col justify-between bg-[#121a2e] border border-[#2a3759] rounded-xl p-3 sm:p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-[#e6b85c] font-bold">
                    Chương {selectedArea.index} · {boss.tier.toUpperCase()} BOSS
                  </span>
                  <h3 className="font-display text-xl font-extrabold text-[#f8f2e2]">
                    {boss.name} — {boss.title}
                  </h3>
                </div>
                <ElementSvgIcon element={boss.element} className="w-8 h-8" />
              </div>

              <p className="text-xs text-[#b8c8e2] mt-2 leading-relaxed">{boss.lore}</p>

              <div className="mt-3 p-2.5 rounded-lg bg-[#18223a] border border-[#314166] text-xs space-y-1">
                <div className="text-[#fde047] font-semibold">Mẹo chiến thuật: {boss.weakReactionHint}</div>
                <div className="text-[#9cb0cf]">Môi trường: {selectedArea.ambientElementEffect}</div>
              </div>

              {/* Boss Phases Preview */}
              <div className="mt-3 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#e6b85c]">
                  Cơ chế {boss.phases.length} Giai Đoạn
                </div>
                {boss.phases.map((p) => (
                  <div key={p.name} className="text-xs bg-[#0f1628] rounded px-2.5 py-1.5 border border-[#24304d]">
                    <span className="font-bold text-[#f4efe4]">{p.name}:</span>{' '}
                    <span className="text-[#9cb0cf]">{p.description}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-3 text-xs tabular-nums text-[#cbd8ed]">
                <span>HP: <strong className="text-[#fda4af]">{boss.maxHp.toLocaleString()}</strong></span>
                <span>DEF: <strong>{boss.def}</strong></span>
                <span>Thưởng: <strong className="text-[#fde047]">{boss.rewardEssence} Tinh Hoa</strong></span>
                <span>Đã hạ: <strong className="text-[#4ade80]">{kills} lần</strong></span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#263250] space-y-2.5">
              {!isUnlocked ? (
                <div className="text-xs text-[#fb7185] font-semibold bg-[#2d141d] border border-[#881337] rounded-lg p-2.5 text-center">
                  Hãy đánh bại Guardian Boss của khu vực trước để mở khóa {selectedArea.name}.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onStartCombat({
                          mode: 'boss',
                          areaId: selectedArea.id,
                          bossId: boss.id,
                        })
                      }
                      className="py-3 px-4 rounded-lg bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] font-extrabold text-sm cursor-pointer"
                    >
                      Khiêu Chiến {boss.name}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onStartCombat({
                          mode: 'survival',
                          areaId: selectedArea.id,
                          bossId: boss.id,
                        })
                      }
                      className="py-3 px-4 rounded-lg bg-[#2a1d47] hover:bg-[#38265e] text-[#e9d5ff] font-bold text-sm border border-[#a855f7]/70 cursor-pointer"
                    >
                      Đấu Trường Sinh Tồn (Kỷ lục: Đợt {save.progression.bestSurvivalWave})
                    </button>
                  </div>

                  {/* Dungeon Mode with Normal / Hard / Nightmare */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0f1628] border border-[#263250] rounded-lg p-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#9cb0cf] px-1">Hầm Ngục:</span>
                      {(['normal', 'hard', 'nightmare'] as DungeonDifficulty[]).map((diff) => (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => setDungeonDiff(diff)}
                          className={`px-2 py-1 rounded text-[11px] font-bold uppercase cursor-pointer ${
                            dungeonDiff === diff
                              ? 'bg-[#38bdf8] text-[#0b0e17]'
                              : 'bg-[#18223a] text-[#9cb0cf] hover:text-[#f4efe4]'
                          }`}
                        >
                          {diff}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onStartCombat({
                          mode: 'dungeon',
                          areaId: selectedArea.id,
                          bossId: boss.id,
                          dungeonDifficulty: dungeonDiff,
                        })
                      }
                      className="px-3.5 py-1.5 rounded bg-[#1d4ed8] hover:bg-[#2563eb] text-white text-xs font-bold cursor-pointer"
                    >
                      Vào Hầm Ngục
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const QuestPanel: React.FC<{
  save: SaveGame;
  getQuestProgress: (questId: string) => number;
  getAchievementProgress: (achId: string) => number;
  onClaimQuest: (questId: string) => void;
  onClaimAchievement: (achId: string) => void;
  onClose: () => void;
}> = ({
  save,
  getQuestProgress,
  getAchievementProgress,
  onClaimQuest,
  onClaimAchievement,
  onClose,
}) => {
  const [tab, setTab] = useState<'quests' | 'achievements' | 'gallery'>('quests');

  const defeatedUniqueCount = Object.values(save.progression.defeatedBosses).filter((n) => n > 0).length;
  const rareShowcaseItems = save.inventory.items.filter(
    (it) => it.rarity === 'epic' || it.rarity === 'legendary' || it.rarity === 'mythic',
  );

  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Bảng Nhiệm Vụ, Thành Tựu và Khu Trưng Bày"
        className={panelBoxClass('lg')}
      >
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#e6b85c] font-bold truncate">
                Thánh Điện Khởi Nguyên · Nhật Ký Hành Trình
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f8f2e2] truncate">
                {tab === 'quests'
                  ? 'Nhiệm Vụ Chính, Phụ & Hằng Ngày'
                  : tab === 'achievements'
                    ? `Thành Tựu (${save.progression.claimedAchievements.length}/${ACHIEVEMENTS.length})`
                    : 'Khu Trưng Bày & Nhật Ký 11 Boss'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded bg-[#1b243d] text-xs font-bold text-[#e6b85c] shrink-0"
            >
              Đóng
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTab('quests')}
              className={`min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'quests' ? 'bg-[#e6b85c] text-[#101522]' : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              Nhiệm Vụ
            </button>
            <button
              type="button"
              onClick={() => setTab('achievements')}
              className={`min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'achievements'
                  ? 'bg-[#e6b85c] text-[#101522]'
                  : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              Thành Tựu ({ACHIEVEMENTS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('gallery')}
              className={`min-h-[36px] phone:min-h-[44px] px-3 py-1.5 rounded text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'gallery' ? 'bg-[#e6b85c] text-[#101522]' : 'bg-[#1a243e] text-[#cbd8ed]'
              }`}
            >
              Khu Trưng Bày
            </button>
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex min-h-[36px] phone:min-h-[44px] items-center px-3 py-1.5 rounded bg-[#1b243d] hover:bg-[#263354] text-xs font-bold text-[#e6b85c] cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        </div>

        {tab === 'quests' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {QUESTS.map((q) => {
              const claimed = save.progression.claimedQuests.includes(q.id);
              const progress = Math.min(q.targetCount, getQuestProgress(q.id));
              const ready = !claimed && progress >= q.targetCount;
              return (
                <div
                  key={q.id}
                  className={`rounded-lg p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    ready
                      ? 'bg-[#1d273e] border-[#e6b85c]'
                      : claimed
                        ? 'bg-[#101626] border-[#222d47] opacity-65'
                        : 'bg-[#141c30] border-[#293654]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          q.type === 'main'
                            ? 'bg-[#3b2c12] text-[#fde047]'
                            : q.type === 'daily'
                              ? 'bg-[#2c1942] text-[#d8b4fe]'
                              : 'bg-[#173042] text-[#7dd3fc]'
                        }`}
                      >
                        {q.type === 'main'
                          ? 'Chính Tuyến'
                          : q.type === 'daily'
                            ? 'Hằng Ngày'
                            : 'Nhiệm Vụ Phụ'}
                      </span>
                      <span className="font-bold text-sm text-[#f8f2e2]">{q.title}</span>
                    </div>
                    <p className="text-xs text-[#9cb0cf] mt-1">{q.description}</p>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] tabular-nums text-[#cbd8ed]">
                      <span>Tiến độ: <strong>{progress}/{q.targetCount}</strong></span>
                      <span className="text-[#fde047]">+{q.rewardEssence} Tinh Hoa</span>
                      <span className="text-[#67e8f9]">+{q.rewardExp} EXP</span>
                      <span className="text-[#c084fc]">+{q.rewardShards} Mảnh Tinh Tú</span>
                      {q.rewardCoreElement && q.rewardCoreCount && (
                        <span className="text-[#fb923c] font-bold">
                          +{q.rewardCoreCount} Lõi Đột Phá {ELEMENTS[q.rewardCoreElement].name}
                        </span>
                      )}
                      {q.rewardTomeType && q.rewardTomeCount && (
                        <span className="text-[#2dd4bf] font-bold">
                          +{q.rewardTomeCount} Cổ Thư{' '}
                          {q.rewardTomeType === 'support'
                            ? 'Phụ Trợ'
                            : q.rewardTomeType === 'control'
                              ? 'Khống Chế'
                              : 'Môi Trường'}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onClaimQuest(q.id)}
                    className={`px-4 py-2 rounded-lg text-xs font-extrabold shrink-0 cursor-pointer ${
                      claimed
                        ? 'bg-[#152e24] text-[#4ade80] cursor-default'
                        : ready
                          ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                          : 'bg-[#1a2236] text-[#6f82a3] cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Đã Nhận' : ready ? 'Nhận Thưởng' : 'Đang Làm'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'achievements' && (
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 phone:grid-cols-2">
            {ACHIEVEMENTS.map((ach) => {
              const claimed = save.progression.claimedAchievements.includes(ach.id);
              const progress = Math.min(ach.targetCount, getAchievementProgress(ach.id));
              const ready = !claimed && progress >= ach.targetCount;
              return (
                <div
                  key={ach.id}
                  className={`rounded-lg p-3.5 border flex flex-col justify-between gap-2.5 ${
                    ready
                      ? 'bg-[#1d273e] border-[#e6b85c]'
                      : claimed
                        ? 'bg-[#101626] border-[#222d47] opacity-70'
                        : 'bg-[#141c30] border-[#293654]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#f8f2e2]">{ach.title}</span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#1b2742] text-[#e6b85c]">
                        {ach.category === 'combat'
                          ? 'Chiến Đấu'
                          : ach.category === 'collection'
                            ? 'Sưu Tập'
                            : 'Tiến Trình'}
                      </span>
                    </div>
                    <p className="text-xs text-[#9cb0cf] mt-1">{ach.description}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-[11px] tabular-nums text-[#cbd8ed]">
                      <span>Tiến độ: <strong>{progress}/{ach.targetCount}</strong></span>
                      <span className="text-[#fde047]">+{ach.rewardEssence} TH</span>
                      <span className="text-[#c084fc]">+{ach.rewardShards} Mảnh</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onClaimAchievement(ach.id)}
                    className={`w-full py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                      claimed
                        ? 'bg-[#152e24] text-[#4ade80] cursor-default'
                        : ready
                          ? 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522]'
                          : 'bg-[#1a2236] text-[#6f82a3] cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Đã Đạt & Nhận' : ready ? 'Nhận Thành Tựu' : 'Chưa Đạt'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'gallery' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Collection Overview Stats (Sanctuary Gallery §3.1) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center tabular-nums">
              <div className="bg-[#131b30] border border-[#293654] rounded-lg p-3">
                <div className="text-[10px] uppercase text-[#9cb0cf] font-bold">Guardian Bosses</div>
                <div className="text-lg font-extrabold text-[#fde047]">
                  {defeatedUniqueCount}/{AREAS.length}
                </div>
              </div>
              <div className="bg-[#131b30] border border-[#293654] rounded-lg p-3">
                <div className="text-[10px] uppercase text-[#9cb0cf] font-bold">Phản Ứng Khám Phá</div>
                <div className="text-lg font-extrabold text-[#c084fc]">
                  {save.magic.discoveredReactions.length}/53
                </div>
              </div>
              <div className="bg-[#131b30] border border-[#293654] rounded-lg p-3">
                <div className="text-[10px] uppercase text-[#9cb0cf] font-bold">Phép Đã Học</div>
                <div className="text-lg font-extrabold text-[#67e8f9]">
                  {save.magic.learnedSpells.length}/45
                </div>
              </div>
              <div className="bg-[#131b30] border border-[#293654] rounded-lg p-3">
                <div className="text-[10px] uppercase text-[#9cb0cf] font-bold">Cổ Vật Sở Hữu</div>
                <div className="text-lg font-extrabold text-[#4ade80]">
                  {Object.keys(save.inventory.relics).length}/{RELICS.length}
                </div>
              </div>
            </div>

            {/* 11 Guardian Boss Trophy Codex */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#e6b85c] mb-2">
                Hội Trường Chiến Tích — 11 Vệ Thần Nguyên Tố
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {AREAS.map((area) => {
                  const b = BOSSES[area.bossId];
                  const kills = save.progression.defeatedBosses[b.id] ?? 0;
                  return (
                    <div
                      key={b.id}
                      className={`rounded-lg p-3 border ${
                        kills > 0
                          ? 'bg-[#162038] border-[#c8a258]/60'
                          : 'bg-[#0f1525] border-[#1f2942] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ElementSvgIcon element={b.element} className="w-4 h-4 shrink-0" />
                          <span className="font-bold text-xs text-[#f8f2e2] truncate">{b.name}</span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                            kills > 0 ? 'bg-[#153629] text-[#4ade80]' : 'bg-[#1c2336] text-[#7b8eac]'
                          }`}
                        >
                          {kills > 0 ? `Hạ ${kills}×` : 'Chưa hạ'}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#e6b85c] mt-0.5 truncate">
                        {area.index}. {area.name} · {b.title}
                      </div>
                      <p className="text-[11px] text-[#9cb0cf] mt-1 line-clamp-2">{b.weakReactionHint}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rare / Legendary Gear Trophy Display */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#e6b85c] mb-2">
                Bộ Sưu Tập Trang Bị Quý Hiếm (Sử Thi / Huyền Thoại / Thần Thoại)
              </div>
              {rareShowcaseItems.length === 0 ? (
                <div className="text-xs text-[#8fa4c4] bg-[#111829] border border-[#222f4d] rounded-lg p-3">
                  Chưa có trang bị Sử Thi trở lên. Hãy săn Boss, mở Rương Cổ Ngữ hoặc Thăng Phẩm Chất tại Lò Rèn!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {rareShowcaseItems.slice(0, 6).map((it) => (
                    <div
                      key={it.uid}
                      className="rounded-lg p-2.5 bg-[#141d33] border border-[#314166] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div
                          className="text-xs font-bold truncate"
                          style={{ color: RARITY_META[it.rarity].colorHex }}
                        >
                          {it.name} {it.enhanceLevel > 0 ? `+${it.enhanceLevel}` : ''}
                        </div>
                        <div className="text-[10px] text-[#9cb0cf]">
                          {RARITY_META[it.rarity].label} · {SLOT_LABELS[it.slot]} · Lv.{it.itemLevel}
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-[#fde047] shrink-0">Chiến Tích</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const IdlePanel: React.FC<{
  save: SaveGame;
  onUpdateIdleConfig: (activity: IdleActivityType, areaId: string, bossId: string) => void;
  /** Dev-only instant claim (?dev=1); hidden from players to prevent unlimited farming. */
  showDevTools: boolean;
  onSimulateOfflineClaim: (hours: number) => void;
  onClose: () => void;
}> = ({ save, onUpdateIdleConfig, showDevTools, onSimulateOfflineClaim, onClose }) => {
  const isDungeon = save.idle.activity === 'offline_dungeon';
  // Offline dungeons only run in areas whose dungeon was already cleared (GDD 10.2)
  const unlockedAreas = AREAS.filter(
    (a) =>
      save.progression.unlockedAreas.includes(a.id) &&
      (!isDungeon || (save.progression.clearedDungeons?.[a.id] ?? []).length > 0),
  );
  const defeatedBosses = Object.values(BOSSES).filter(
    (b) => (save.progression.defeatedBosses[b.id] ?? 0) > 0,
  );

  return (
    <div className={PANEL_OVERLAY_CLASS}>
      <div
        role="dialog"
        aria-label="Tiến Trình Ngoại Tuyến"
        className={panelBoxClass('md')}
      >
        <div className={`flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#293554] bg-[#121a2e] ${PANEL_HEADER_PHONE}`}>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#e6b85c] font-bold truncate">
              Tiến Trình Idle · Tích Lũy Tối Đa 8 Giờ
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#f8f2e2] truncate">Hoạt Động Ngoại Tuyến</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={PANEL_CLOSE_BUTTON_CLASS}
          >
            Đóng
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: 'expedition',
                  title: 'Thám Hiểm Khu Vực',
                  desc: 'Thu thập Tinh Hoa, Bụi Thánh Quang và tinh thể nguyên tố.',
                },
                {
                  id: 'boss_farm',
                  title: 'Auto Farm Boss',
                  desc: 'Tự động đánh Boss đã hạ gục để săn trang bị và nguyên liệu.',
                },
                {
                  id: 'offline_dungeon',
                  title: 'Hầm Ngục Ngoại Tuyến',
                  desc: 'Hoàn thành tự động Hầm Ngục đã mở khóa với lượng EXP cao.',
                },
              ] as const
            ).map((act) => {
              const active = save.idle.activity === act.id;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() =>
                    onUpdateIdleConfig(act.id, save.idle.targetAreaId, save.idle.targetBossId)
                  }
                  className={`p-3.5 rounded-lg border text-left cursor-pointer ${
                    active
                      ? 'bg-[#1e2a47] border-[#e6b85c]'
                      : 'bg-[#131b30] border-[#283452] hover:bg-[#19233d]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#fde047]">{act.title}</div>
                  <p className="text-[11px] text-[#9cb0cf] mt-1 leading-relaxed">{act.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#131b30] p-4 rounded-lg border border-[#283452]">
            <div>
              <label htmlFor="idle-area-select" className="block text-[11px] font-bold text-[#e6b85c] mb-1">
                Khu Vực Thám Hiểm
              </label>
              <select
                id="idle-area-select"
                value={save.idle.targetAreaId}
                onChange={(e) =>
                  onUpdateIdleConfig(save.idle.activity, e.target.value, save.idle.targetBossId)
                }
                className="w-full bg-[#0c1120] border border-[#36466d] rounded px-2.5 py-2 text-xs text-[#f4efe4]"
              >
                {unlockedAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.index}. {a.name} (Cấp {a.recommendedLevel})
                  </option>
                ))}
              </select>
              {isDungeon && unlockedAreas.length === 0 && (
                <p className="text-[11px] text-[#fbbf24] mt-1">
                  Chưa clear Hầm Ngục nào — hãy thắng một Hầm Ngục trong Bản Đồ Thế Giới trước. Tạm thời
                  được tính như Thám Hiểm.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="idle-boss-select" className="block text-[11px] font-bold text-[#e6b85c] mb-1">
                Boss Tự Động Farm
              </label>
              <select
                id="idle-boss-select"
                value={save.idle.targetBossId}
                onChange={(e) =>
                  onUpdateIdleConfig(save.idle.activity, save.idle.targetAreaId, e.target.value)
                }
                className="w-full bg-[#0c1120] border border-[#36466d] rounded px-2.5 py-2 text-xs text-[#f4efe4]"
              >
                {(defeatedBosses.length > 0 ? defeatedBosses : [BOSSES['boss_aetherion']]).map(
                  (b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({ELEMENTS[b.element].name})
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <p className="text-[11px] text-[#9cb0cf]">
            Khi thoát game và quay lại, phần thưởng ngoại tuyến sẽ tự động tính lên tới 8 giờ.
          </p>

          {showDevTools && (
            <div className="bg-[#151e34] border border-dashed border-[#38bdf8]/60 rounded-lg p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#67e8f9]">[DEV] Tua nhanh đồng hồ ngoại tuyến 2 giờ</div>
                <p className="text-[11px] text-[#9cb0cf] mt-0.5">Chỉ hiện với ?dev=1 — dùng để QA luồng thưởng.</p>
              </div>
              <button
                type="button"
                onClick={() => onSimulateOfflineClaim(2)}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#38bdf8] hover:bg-[#5ccbfa] text-[#090d18] font-extrabold text-xs shrink-0 cursor-pointer"
              >
                Tua 2 Giờ
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
