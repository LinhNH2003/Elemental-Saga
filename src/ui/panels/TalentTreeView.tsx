import React, { useEffect, useMemo, useState } from 'react';
import { ELEMENT_LIST, ELEMENTS } from '../../content/elements';
import { TALENT_NODE_MAP, getTalentBranchNodes } from '../../content/talents';
import { ElementId, SaveGame, TalentNodeDef } from '../../core/types';
import { spentTalentPoints, totalTalentPointsForLevel } from '../../sim/characterStats';
import {
  BREAKTHROUGH_CORE_META,
  evaluateTalentNode,
  getBranchSpentPoints,
  getPlayerBreakthroughCores,
} from '../../sim/talentTree';
import {
  NodeItemRequirementRow,
  TIER_META,
  TalentBranchId,
  getNodeItemRequirements,
  getNodePathEdgeIds,
  getTierProgressSummary,
} from '../../sim/talentTreeViewModel';
import { ElementSvgIcon } from '../shared/ElementIcons';
import { CurrencyIcon, ElementMaterialTile } from '../shared/SpellAndResourceArt';

interface TalentTreeViewProps {
  save: SaveGame;
  onUpgradeTalent: (nodeId: string) => void;
  onResetTalents: () => void;
  onOpenSynthesis: () => void;
}

const BRANCH_LIST: { id: TalentBranchId; label: string; colorHex: string; isElement: boolean }[] = [
  { id: 'mage', label: 'Cốt Lõi', colorHex: '#e6b85c', isElement: false },
  ...ELEMENT_LIST.map((el) => ({
    id: el.id as TalentBranchId,
    label: el.name,
    colorHex: el.colorHex,
    isElement: true,
  })),
];

const COL_X_PCT: Record<number, number> = {
  0: 17,
  1: 27,
  2: 50,
  3: 73,
  4: 83,
};

function getNodePos(node: TalentNodeDef): { xPct: number; yPct: number } {
  const tierKey = (Math.min(5, Math.max(1, node.tier)) as 1 | 2 | 3 | 4 | 5);
  return {
    xPct: COL_X_PCT[node.col] ?? 50,
    yPct: TIER_META[tierKey].yPct,
  };
}

/**
 * Bespoke faceted hexagonal Breakthrough Core crest SVG tinted per element,
 * used on both talent tree nodes and the Breakthrough Item Inspector.
 */
const BreakthroughCoreIcon: React.FC<{ element: ElementId; className?: string }> = ({
  element,
  className = 'w-4 h-4',
}) => {
  const colorHex = BREAKTHROUGH_CORE_META[element].colorHex;
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" aria-hidden="true">
      <polygon
        points="12,1.8 20.5,6.8 20.5,17.2 12,22.2 3.5,17.2 3.5,6.8"
        fill="#11182c"
        stroke="#e6b85c"
        strokeWidth="1.6"
      />
      <polygon
        points="12,4.6 17.6,8 17.6,16 12,19.4 6.4,16 6.4,8"
        fill={colorHex}
        fillOpacity="0.34"
        stroke={colorHex}
        strokeWidth="1.3"
      />
      <polygon points="12,7.2 15.2,12 12,16.8 8.8,12" fill={colorHex} />
      <polygon points="12,7.2 15.2,12 12,12" fill="#ffffff" fillOpacity="0.55" />
    </svg>
  );
};

const MiniItemGlyph: React.FC<{ row: NodeItemRequirementRow }> = ({ row }) => {
  if (row.kind === 'core' && row.element) {
    return <BreakthroughCoreIcon element={row.element} className="w-3 h-3" />;
  }
  if (row.kind === 'crystal' && row.element) {
    return <ElementSvgIcon element={row.element} className="w-2.5 h-2.5 shrink-0" />;
  }
  if (row.kind === 'astralShards') {
    return (
      <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 shrink-0" fill="none" aria-hidden="true">
        <polygon points="8,1 13,8 8,15 3,8" fill="#c084fc" fillOpacity="0.35" stroke="#d8b4fe" strokeWidth="1.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 shrink-0" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" fill="#f59e0b" fillOpacity="0.35" stroke="#fde047" strokeWidth="1.4" />
    </svg>
  );
};

export const TalentTreeView: React.FC<TalentTreeViewProps> = ({
  save,
  onUpgradeTalent,
  onResetTalents,
  onOpenSynthesis,
}) => {
  const defaultBranch: TalentBranchId = save.player.starterElement ?? 'fire';
  const [branch, setBranch] = useState<TalentBranchId>(defaultBranch);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const branchNodes = useMemo(() => getTalentBranchNodes(branch), [branch]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(() => branchNodes[0]?.id ?? '');

  useEffect(() => {
    if (!branchNodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(branchNodes[0]?.id ?? '');
    }
    setHoveredNodeId(null);
  }, [branchNodes, selectedNodeId]);

  const totalPoints = totalTalentPointsForLevel(save.player.level);
  const usedPoints = spentTalentPoints(save.player.talents);
  const availPoints = Math.max(0, totalPoints - usedPoints);
  const cores = getPlayerBreakthroughCores(save);

  const branchMeta = BRANCH_LIST.find((b) => b.id === branch) ?? BRANCH_LIST[0];
  const branchSpent = getBranchSpentPoints(save, branch);
  const selectedNode = TALENT_NODE_MAP[selectedNodeId] ?? branchNodes[0];
  const selectedEval = selectedNode ? evaluateTalentNode(save, selectedNode.id) : null;
  const selectedItems = useMemo(
    () => (selectedNode ? getNodeItemRequirements(save, selectedNode.id) : null),
    [save, selectedNode],
  );

  const tierSummaries = useMemo(() => getTierProgressSummary(save, branch), [save, branch]);
  const focusNodeId = hoveredNodeId ?? selectedNode?.id ?? null;
  const pathTrace = useMemo(
    () => getNodePathEdgeIds(branchNodes, focusNodeId),
    [branchNodes, focusNodeId],
  );

  const activeBreakthroughCount = useMemo(() => {
    let count = 0;
    for (const [id, rank] of Object.entries(save.player.talents)) {
      if (rank > 0 && TALENT_NODE_MAP[id]?.keystoneId) count += 1;
    }
    return count;
  }, [save.player.talents]);

  const branchElement: ElementId | null = branch === 'mage' ? null : branch;
  const branchCrystalCount = branchElement ? save.inventory.materials[branchElement] ?? 0 : 0;
  const branchCoreCount = branchElement ? cores[branchElement] ?? 0 : 0;

  const activeT4Node = useMemo(
    () => branchNodes.find((n) => n.tier === 4 && (save.player.talents[n.id] ?? 0) > 0),
    [branchNodes, save.player.talents],
  );

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5" data-testid="talent-tree-view">
      {/* Compact Resource & Action Bar (Clean Unboxed Metadata + Single Action) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#121a2e] rounded-xl px-3.5 py-2 border border-[#293654]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#cbd8ed] tabular-nums">
          <span>
            Điểm Thiên Phú:{' '}
            <strong className="text-[#fde047] text-sm">{availPoints}</strong>/{totalPoints}
          </span>
          <span className="text-[#3a4b73]" aria-hidden="true">·</span>
          <span>
            Đột Phá: <strong className="text-[#67e8f9]">{activeBreakthroughCount}</strong>
          </span>
          <span className="text-[#3a4b73]" aria-hidden="true">·</span>
          {branchElement ? (
            <>
              <span className="inline-flex items-center gap-1" style={{ color: ELEMENTS[branchElement].colorHex }}>
                <ElementSvgIcon element={branchElement} className="w-3.5 h-3.5" />
                Tinh Thể {ELEMENTS[branchElement].name}: <strong>{branchCrystalCount}</strong>
              </span>
              <span className="text-[#3a4b73]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#fde047]">
                <BreakthroughCoreIcon element={branchElement} className="w-3.5 h-3.5" />
                {BREAKTHROUGH_CORE_META[branchElement].shortName}: <strong>{branchCoreCount}</strong>
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#d8b4fe]">
              Mảnh Tinh Tú: <strong>{save.player.astralShards}</strong>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onResetTalents}
          disabled={usedPoints <= 0}
          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
            usedPoints > 0
              ? 'bg-[#2d1a24] hover:bg-[#432334] text-[#fda4af] border border-[#f43f5e]/45 cursor-pointer'
              : 'bg-[#171f33] text-[#64748b] border border-[#24304d] cursor-not-allowed'
          }`}
          title="Hoàn lại 100% điểm Thiên Phú miễn phí và giữ nguyên các nhánh Đột Phá đã khai mở bằng vật phẩm"
        >
          Tẩy Điểm Miễn Phí
        </button>
      </div>

      {/* 10-Branch Segmented Selector Strip */}
      <div
        role="tablist"
        aria-label="Chọn nhánh Cây Thiên Phú Nguyên Tố"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      >
        {BRANCH_LIST.map((b) => {
          const pts = getBranchSpentPoints(save, b.id);
          const hasKeystone = getTalentBranchNodes(b.id).some(
            (n) => Boolean(n.keystoneId) && (save.player.talents[n.id] ?? 0) > 0,
          );
          const active = branch === b.id;
          return (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setBranch(b.id)}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e6b85c] ${
                active
                  ? 'bg-[#1c2845] text-[#f8f2e2]'
                  : 'bg-[#101728] text-[#9cb0cf] border-[#253252] hover:bg-[#17213a] hover:text-[#dbe6f7]'
              }`}
              style={{ borderColor: active ? b.colorHex : undefined }}
            >
              {b.isElement ? (
                <ElementSvgIcon element={b.id as ElementId} className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <span className="text-[#fde047] text-xs leading-none" aria-hidden="true">✦</span>
              )}
              <span>{b.label}</span>
              {pts > 0 && (
                <span
                  className="text-[11px] font-extrabold tabular-nums"
                  style={{ color: b.colorHex }}
                >
                  {pts}
                </span>
              )}
              {hasKeystone && (
                <span className="text-[#fde047] text-[10px] leading-none" title="Đã kích hoạt Đột Phá">
                  ◆
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Split: 5-Tier Visual Constellation Tree + Breakthrough Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Left: 5-Tier Elemental Tree Framework */}
        <div className="lg:col-span-7 bg-[#0c1222] border border-[#293654] rounded-xl p-3">
          {/* Tree Sub-Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[#1c2742]">
            <div className="flex items-center gap-2 min-w-0">
              {branchElement ? (
                <ElementSvgIcon element={branchElement} className="w-4 h-4 shrink-0" />
              ) : (
                <span className="text-[#fde047] text-sm" aria-hidden="true">✦</span>
              )}
              <h3
                className="font-display font-bold text-sm sm:text-base truncate"
                style={{ color: branchMeta.colorHex }}
              >
                Cây Thiên Phú {branchMeta.label}
              </h3>
              <span className="hidden sm:inline text-[11px] text-[#7c90b5] whitespace-nowrap">
                · 5 Tầng · 9 Nút
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#9cb0cf] tabular-nums shrink-0">
              <span>
                Đầu tư: <strong className="text-[#fde047]">{branchSpent} điểm</strong>
              </span>
              {activeT4Node && (
                <>
                  <span className="text-[#3a4b73]" aria-hidden="true">·</span>
                  <span className="text-[#fde047] font-semibold truncate max-w-[140px]">
                    ◆ {activeT4Node.name}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Dedicated 5-Tier Rail + Constellation Grid (Zero Overlap Guaranteed) */}
          <div
            className="relative flex rounded-xl bg-[#090e1b] border border-[#1e2a45] overflow-hidden h-[468px] sm:h-[488px]"
            data-testid="talent-5tier-canvas"
          >
            {/* Left 5-Tier Milestone Rail */}
            <div className="w-[74px] sm:w-[106px] shrink-0 border-r border-[#1a2540] bg-[#0b1121] relative select-none">
              {/* Vertical Spine Line */}
              <div
                className="absolute left-2.5 sm:left-3 top-[10%] bottom-[9%] w-[2px] bg-[#1e2c4d]"
                aria-hidden="true"
              />
              {tierSummaries.map((ts) => {
                const yPct = TIER_META[ts.tier].yPct;
                const isSelectedTier = selectedNode?.tier === ts.tier;
                const hasPoints = ts.investedPoints > 0;
                const accent = ts.isApexTier
                  ? '#d8b4fe'
                  : ts.isBreakthroughTier
                    ? '#fde047'
                    : branchMeta.colorHex;
                return (
                  <div
                    key={ts.tier}
                    style={{ top: `${yPct}%` }}
                    className={`absolute inset-x-0 -translate-y-1/2 pl-5 sm:pl-6 pr-1.5 py-1 transition-colors ${
                      isSelectedTier ? 'bg-[#141f38]/85' : ''
                    }`}
                  >
                    {/* Spine Node Marker */}
                    <span
                      aria-hidden="true"
                      className="absolute left-[6px] sm:left-[8px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2"
                      style={{
                        borderColor: hasPoints || isSelectedTier ? accent : '#34466e',
                        backgroundColor: hasPoints ? accent : '#0b1121',
                      }}
                    />
                    <div
                      className="text-[10px] sm:text-[10.5px] font-extrabold leading-tight truncate"
                      style={{
                        color: ts.isApexTier
                          ? '#e9d5ff'
                          : ts.isBreakthroughTier
                            ? '#fde047'
                            : isSelectedTier
                              ? '#f8f2e2'
                              : '#9cb0cf',
                      }}
                    >
                      <span className="sm:hidden">{ts.shortTitle}</span>
                      <span className="hidden sm:inline">Tầng {ts.tier}</span>
                    </div>
                    <div className="text-[9px] text-[#7c90b5] leading-tight truncate hidden sm:block">
                      {ts.tier === 1
                        ? 'Khởi Nguồn'
                        : ts.tier === 2
                          ? 'Chuyên Sâu'
                          : ts.tier === 3
                            ? 'Tinh Thông'
                            : ts.tier === 4
                              ? 'Đột Phá (1/2)'
                              : 'Tối Thượng'}
                    </div>
                    <div
                      className={`text-[9px] font-bold tabular-nums leading-tight mt-0.5 ${
                        hasPoints
                          ? 'text-[#4ade80]'
                          : ts.hasUpgradeable
                            ? 'text-[#38bdf8]'
                            : 'text-[#64748b]'
                      }`}
                    >
                      {ts.investedPoints}/{ts.maxPoints}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Interactive 5-Tier Constellation Canvas */}
            <div className="relative flex-1 min-w-0">
              {/* Subtle Horizontal Tier Hairline Separators */}
              {[2, 3, 4, 5].map((t) => {
                const prevY = TIER_META[(t - 1) as 1 | 2 | 3 | 4].yPct;
                const currY = TIER_META[t as 2 | 3 | 4 | 5].yPct;
                const midY = (prevY + currY) / 2;
                return (
                  <div
                    key={t}
                    aria-hidden="true"
                    style={{ top: `${midY}%` }}
                    className={`absolute inset-x-2 border-t pointer-events-none ${
                      t === 4
                        ? 'border-[#f59e0b]/25 border-dashed'
                        : t === 5
                          ? 'border-[#c084fc]/25 border-dashed'
                          : 'border-[#18233d]'
                    }`}
                  />
                );
              })}

              {/* Tier 4 Exclusive Fork Indicator (Cleanly Centered Between Col 1 & Col 3) */}
              <div
                className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-[5] pointer-events-none px-1.5 py-0.5 rounded bg-[#1a1426] border border-[#f59e0b]/55 text-[9px] font-extrabold text-[#fde047] tracking-wider whitespace-nowrap"
                style={{ top: `${TIER_META[4].yPct}%` }}
              >
                HOẶC
              </div>

              {/* SVG Bezier Dependency Connectors with Live Path Highlighting */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {branchNodes.flatMap((node) =>
                  (node.requires ?? []).map((pid) => {
                    const parent = TALENT_NODE_MAP[pid];
                    if (!parent) return null;
                    const pPos = getNodePos(parent);
                    const cPos = getNodePos(node);
                    const parentRank = save.player.talents[parent.id] ?? 0;
                    const childRank = save.player.talents[node.id] ?? 0;
                    const childEval = evaluateTalentNode(save, node.id);
                    const edgeKey = `${pid}->${node.id}`;
                    const isAncestorHighlight = pathTrace.ancestorEdges.has(edgeKey);
                    const isChildHighlight = pathTrace.descendantEdges.has(edgeKey);

                    let stroke = '#253354';
                    let strokeWidth = 0.55;
                    let dash = '';
                    let opacity = 0.85;

                    if (parentRank > 0 && childRank > 0) {
                      stroke = branchMeta.colorHex;
                      strokeWidth = 0.95;
                      opacity = 1;
                    } else if (childEval?.isExclusiveLocked) {
                      stroke = '#4a2034';
                      strokeWidth = 0.45;
                      dash = '1.2 1.2';
                      opacity = 0.6;
                    } else if (isAncestorHighlight) {
                      stroke = '#fde047';
                      strokeWidth = 0.9;
                      dash = parentRank > 0 ? '' : '1.8 1.1';
                      opacity = 1;
                    } else if (isChildHighlight) {
                      stroke = '#38bdf8';
                      strokeWidth = 0.8;
                      dash = '1.6 1.1';
                      opacity = 0.95;
                    } else if (parentRank > 0) {
                      stroke = '#38bdf8';
                      strokeWidth = 0.65;
                      dash = '1.6 1.2';
                      opacity = 0.9;
                    } else if (hoveredNodeId) {
                      opacity = 0.35;
                    }

                    const midY = (pPos.yPct + cPos.yPct) / 2;
                    const d = `M ${pPos.xPct} ${pPos.yPct} C ${pPos.xPct} ${midY}, ${cPos.xPct} ${midY}, ${cPos.xPct} ${cPos.yPct}`;

                    return (
                      <path
                        key={edgeKey}
                        d={d}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={strokeWidth}
                        strokeDasharray={dash || undefined}
                        strokeLinecap="round"
                        strokeOpacity={opacity}
                      />
                    );
                  }),
                )}
              </svg>

              {/* Interactive Node Cards with Per-Node Item Requirement Readouts */}
              {branchNodes.map((node) => {
                const pos = getNodePos(node);
                const ev = evaluateTalentNode(save, node.id);
                if (!ev) return null;
                const itemInfo = getNodeItemRequirements(save, node.id);
                const isSelected = selectedNode?.id === node.id;
                const isActive = ev.currentRank > 0;
                const isMaxed = ev.isMaxed;
                const isBreakthrough = node.tier === 4 || Boolean(node.isBreakthrough);
                const isApex = node.tier === 5 || Boolean(node.isApex);
                const prereqsMet = ev.missingPrereqNames.length === 0 && ev.missingBranchPoints === 0;
                const isPathRelated = pathTrace.relatedNodeIds.has(node.id);

                let borderColor = '#283657';
                let bgClass = 'bg-[#11192d] hover:bg-[#17223d] text-[#9cb0cf]';

                if (ev.isExclusiveLocked) {
                  borderColor = '#4d2336';
                  bgClass = 'bg-[#140e18] text-[#786173] opacity-65';
                } else if (isActive) {
                  borderColor = isApex ? '#c084fc' : isBreakthrough ? '#fde047' : branchMeta.colorHex;
                  bgClass = isApex
                    ? 'bg-[#23173b] text-[#f8f2e2]'
                    : isBreakthrough
                      ? 'bg-[#2a2112] text-[#fef3c7]'
                      : 'bg-[#172440] text-[#f8f2e2]';
                } else if (ev.canUpgrade) {
                  borderColor = '#38bdf8';
                  bgClass = 'bg-[#12223c] hover:bg-[#182e52] text-[#e2ebf8]';
                } else if (prereqsMet) {
                  borderColor = isBreakthrough ? '#b45309' : isApex ? '#7e22ce' : '#3a4b73';
                  bgClass = 'bg-[#131b30] hover:bg-[#1a2542] text-[#cbd8ed]';
                }

                // Compact live item summary on node face (at most 2 items for crisp single-row fit)
                const compactItemRows = itemInfo.rows.slice(0, 2);

                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Tầng ${node.tier} ${node.name} (${ev.currentRank}/${node.maxRank})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    onMouseEnter={() => setHoveredNodeId(node.id)}
                    onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
                    style={{
                      left: `${pos.xPct}%`,
                      top: `${pos.yPct}%`,
                      borderColor: isSelected ? '#ffffff' : borderColor,
                      boxShadow: isSelected
                        ? `0 0 0 2px ${branchMeta.colorHex}, 0 6px 18px rgba(0,0,0,0.7)`
                        : isActive
                          ? `0 0 12px ${branchMeta.colorHex}35`
                          : undefined,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 w-[86px] sm:w-[116px] px-1.5 sm:px-2 py-1.5 rounded-xl border-2 text-center transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#fde047] ${bgClass} ${
                      hoveredNodeId && !isPathRelated ? 'opacity-65' : ''
                    } ${isSelected ? 'scale-[1.03]' : 'hover:scale-[1.02]'}`}
                  >
                    {/* Top Row: Tier / Keystone Tag + Rank */}
                    <div className="flex items-center justify-between gap-1 text-[8.5px] font-extrabold leading-none mb-0.5">
                      <span
                        className="truncate"
                        style={{
                          color: isApex
                            ? '#e9d5ff'
                            : isBreakthrough
                              ? '#fde047'
                              : branchMeta.colorHex,
                        }}
                      >
                        {isApex ? '★ Tối Thượng' : isBreakthrough ? '◆ Đột Phá' : `T${node.tier}`}
                      </span>
                      <span
                        className={`tabular-nums shrink-0 ${
                          isMaxed ? 'text-[#4ade80]' : isActive ? 'text-[#fde047]' : 'text-[#8fa4c4]'
                        }`}
                      >
                        {ev.currentRank}/{node.maxRank}
                      </span>
                    </div>

                    {/* Node Name */}
                    <div className="text-[10px] sm:text-[11px] font-bold leading-tight line-clamp-2 min-h-[24px] flex items-center justify-center">
                      {node.name}
                    </div>

                    {/* Live Per-Node Breakthrough Item Requirement Strip */}
                    <div className="mt-1 pt-0.5 border-t border-white/10 flex items-center justify-center gap-1.5 text-[8.5px] font-bold tabular-nums leading-none">
                      {ev.isExclusiveLocked ? (
                        <span className="text-[#fb7185] truncate">✗ Nhánh khác</span>
                      ) : itemInfo.permanentlyUnlocked ? (
                        <span className="text-[#4ade80] truncate">✓ Đã khai mở</span>
                      ) : compactItemRows.length > 0 ? (
                        compactItemRows.map((row) => (
                          <span
                            key={row.kind}
                            className={`inline-flex items-center gap-0.5 whitespace-nowrap ${
                              row.satisfied ? 'text-[#4ade80]' : 'text-[#fbbf24]'
                            }`}
                            title={`${row.label}: ${row.owned}/${row.required}`}
                          >
                            <MiniItemGlyph row={row} />
                            <span>
                              {row.owned}/{row.required}
                            </span>
                          </span>
                        ))
                      ) : (
                        <span className="text-[#8fa4c4]">1 Điểm</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quiet Inline Legend (No Pill Clutter) */}
          <div className="flex flex-wrap items-center justify-between gap-2 mt-2 px-1 text-[10.5px] text-[#8fa4c4]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1 text-[#4ade80]">
                ✓ Đủ vật phẩm
              </span>
              <span className="text-[#3a4b73]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#fbbf24]">
                ! Thiếu vật phẩm
              </span>
              <span className="text-[#3a4b73]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#38bdf8]">
                Viền xanh: Sẵn sàng nâng
              </span>
            </div>
            <span className="text-[#7c90b5]">Di chuột để soi đường liên kết</span>
          </div>
        </div>

        {/* Right: Detailed Breakthrough & Item Requirement Inspector */}
        {selectedNode && selectedEval && selectedItems && (
          <div
            className="lg:col-span-5 bg-[#121a2e] border border-[#2c3a5c] rounded-xl p-3.5 space-y-2.5"
            data-testid="talent-detail-inspector"
          >
            {/* Header (Unboxed Typographic Metadata) */}
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#22304f]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#9cb0cf]">
                  <span style={{ color: branchMeta.colorHex }} className="font-bold">
                    {selectedNode.subBranch}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Tầng {selectedNode.tier}</span>
                  {selectedNode.tier === 4 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#fde047] font-bold">Nhánh Đột Phá</span>
                    </>
                  )}
                  {selectedNode.tier === 5 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#e9d5ff] font-bold">Tuyệt Kỹ Tối Thượng</span>
                    </>
                  )}
                </div>
                <h4 className="font-display text-base sm:text-lg font-extrabold text-[#f8f2e2] mt-1 leading-snug">
                  {selectedNode.name}
                </h4>
              </div>

              <div className="text-right shrink-0 tabular-nums">
                <div className="text-[10px] text-[#8fa4c4] font-semibold">Cấp Độ</div>
                <div
                  className={`font-display text-lg font-extrabold leading-tight ${
                    selectedEval.isMaxed
                      ? 'text-[#4ade80]'
                      : selectedEval.currentRank > 0
                        ? 'text-[#fde047]'
                        : 'text-[#cbd8ed]'
                  }`}
                >
                  {selectedEval.currentRank}/{selectedNode.maxRank}
                </div>
              </div>
            </div>

            {/* Stat Bonus */}
            <div className="text-xs text-[#dbe6f7] leading-relaxed">
              <div className="text-[10.5px] font-bold text-[#8fa4c4] mb-1">
                Chỉ số cộng thêm
              </div>
              <p>{selectedNode.description}</p>
            </div>

            {/* Breakthrough Combat Keystone Effect */}
            {selectedNode.mechanicText && (
              <div className="bg-[#1b162a] border border-[#e6b85c]/55 rounded-lg p-3 text-xs leading-relaxed">
                <div className="text-[10.5px] font-extrabold text-[#fde047] mb-1">
                  ◆ Hiệu ứng Đột Phá chiến đấu
                </div>
                <p className="text-[#fef3c7]">{selectedNode.mechanicText}</p>
              </div>
            )}

            {/* Exclusive Branch Strategic Rule */}
            {selectedNode.exclusiveWith && selectedNode.exclusiveWith.length > 0 && (
              <div
                className={`rounded-lg p-2.5 text-[11px] border leading-relaxed ${
                  selectedEval.isExclusiveLocked
                    ? 'bg-[#2b1420] border-[#f43f5e]/55 text-[#fda4af]'
                    : 'bg-[#171d32] border-[#f59e0b]/40 text-[#fde68a]'
                }`}
              >
                {selectedEval.isExclusiveLocked ? (
                  <>
                    <strong>Đang bị khóa:</strong> Bạn đã chọn nhánh đối lập (
                    {selectedEval.exclusiveLockedByName}). Nhấn{' '}
                    <strong>Tẩy Điểm Miễn Phí</strong> nếu muốn đổi hướng!
                  </>
                ) : (
                  <>
                    <strong>Lựa chọn chiến lược:</strong> Mỗi nhánh nguyên tố chỉ kích hoạt{' '}
                    <strong>1 trong 2 nhánh Đột Phá Tầng 4</strong> cùng lúc (tẩy điểm miễn phí để chuyển đổi).
                  </>
                )}
              </div>
            )}

            {/* Dedicated Breakthrough Item & Prerequisite Section */}
            <div className="bg-[#0d1424] border border-[#253252] rounded-lg p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#67e8f9]">
                  Yêu cầu Vật phẩm & Điều kiện mở khóa
                </span>
                {selectedItems.hasItemCost && (
                  <span
                    className={`text-[10.5px] font-bold ${
                      selectedItems.allSatisfied ? 'text-[#4ade80]' : 'text-[#fbbf24]'
                    }`}
                  >
                    {selectedItems.permanentlyUnlocked
                      ? '✓ Đã khai mở vĩnh viễn'
                      : selectedItems.allSatisfied
                        ? '✓ Đủ vật phẩm'
                        : '! Chưa đủ vật phẩm'}
                  </span>
                )}
              </div>

              {/* Tactile Visual Item Requirement Cards */}
              {selectedItems.hasItemCost && (
                selectedItems.permanentlyUnlocked ? (
                  <div className="text-[11px] font-semibold text-[#4ade80] bg-[#102820] border border-[#4ade80]/35 rounded-lg px-2.5 py-2">
                    ✓ Đã nộp vật phẩm khai mở vĩnh viễn — Tẩy điểm vẫn giữ nguyên trạng thái đã mở.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedItems.rows.map((row) => {
                      const shortage = Math.max(0, row.required - row.owned);
                      return (
                        <div
                          key={row.kind}
                          className={`flex items-center gap-2.5 rounded-lg p-2 border ${
                            row.satisfied
                              ? 'bg-[#10221f] border-[#4ade80]/40'
                              : 'bg-[#1a1524] border-[#fb7185]/40'
                          }`}
                        >
                          {row.kind === 'core' && row.element ? (
                            <div className="w-8 h-8 rounded-lg bg-[#0b1020] border border-[#e6b85c]/60 flex items-center justify-center shrink-0">
                              <BreakthroughCoreIcon element={row.element} className="w-6 h-6" />
                            </div>
                          ) : row.kind === 'crystal' && row.element ? (
                            <ElementMaterialTile element={row.element} size="sm" />
                          ) : row.kind === 'astralShards' ? (
                            <CurrencyIcon currency="astralShards" size="sm" />
                          ) : (
                            <CurrencyIcon currency="essence" size="sm" />
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-[#f4efe4] truncate">
                              {row.label}
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[10.5px] tabular-nums mt-0.5">
                              <span
                                className={
                                  row.satisfied
                                    ? 'text-[#4ade80] font-bold'
                                    : 'text-[#fb7185] font-bold'
                                }
                              >
                                {row.owned.toLocaleString()}/{row.required.toLocaleString()}
                              </span>
                              <span
                                className={`text-[10px] font-semibold ${
                                  row.satisfied ? 'text-[#4ade80]' : 'text-[#fda4af]'
                                }`}
                              >
                                {row.satisfied ? 'Đủ ✓' : `Thiếu ${shortage}`}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {!selectedItems.permanentlyUnlocked && selectedItems.rows.some((item) =>
                !item.satisfied && (item.kind === 'core' || item.kind === 'crystal')) && (
                <button type="button" onClick={onOpenSynthesis}
                  className="min-h-10 rounded border border-[#48678d] bg-[#142541] px-2 text-xs font-bold text-[#bae6fd]">
                  Điều Chế Tại Lò Rèn →
                </button>
              )}
              {/* Clickable Prerequisite Nodes */}
              {selectedNode.requires && selectedNode.requires.length > 0 && (
                <div className="pt-2 border-t border-[#1e2a45] space-y-1.5">
                  <div className="text-[10.5px] text-[#9cb0cf]">
                    Thiên phú tiên quyết{' '}
                    <span className="text-[#6c7fa3]">
                      ({selectedNode.requireAny ? 'chỉ cần 1 nút' : 'cần tất cả'}):
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.requires.map((reqId) => {
                      const reqNode = TALENT_NODE_MAP[reqId];
                      if (!reqNode) return null;
                      const met = (save.player.talents[reqId] ?? 0) > 0;
                      return (
                        <button
                          key={reqId}
                          type="button"
                          onClick={() => setSelectedNodeId(reqId)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                            met
                              ? 'bg-[#10261e] border-[#4ade80]/45 text-[#4ade80]'
                              : 'bg-[#211524] border-[#fb7185]/45 text-[#fda4af] hover:bg-[#2c1a2e]'
                          }`}
                          title="Nhấn để chuyển tới nút tiên quyết"
                        >
                          <span>{met ? '✓' : '✗'}</span>
                          <span>
                            T{reqNode.tier} {reqNode.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Branch Point Threshold Progress Bar */}
              {selectedNode.minBranchPoints && (
                <div className="pt-2 border-t border-[#1e2a45] space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-[#9cb0cf]">Điểm đầu tư nhánh {branchMeta.label}:</span>
                    <span
                      className={`font-bold ${
                        selectedEval.missingBranchPoints === 0 ? 'text-[#4ade80]' : 'text-[#fbbf24]'
                      }`}
                    >
                      {branchSpent}/{selectedNode.minBranchPoints}{' '}
                      {selectedEval.missingBranchPoints === 0 ? '✓' : `(cần thêm ${selectedEval.missingBranchPoints})`}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#17223a] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${Math.min(100, Math.round((branchSpent / selectedNode.minBranchPoints) * 100))}%`,
                        backgroundColor:
                          selectedEval.missingBranchPoints === 0 ? '#4ade80' : branchMeta.colorHex,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Drop Source Guidance */}
              {selectedNode.dropHint && !selectedItems.permanentlyUnlocked && (
                <div className="text-[10.5px] text-[#9cb0cf] pt-2 border-t border-[#1e2a45] leading-snug">
                  <span className="text-[#6c7fa3]">Nguồn thu thập: </span>
                  {selectedNode.dropHint}
                </div>
              )}
            </div>

            {/* Single Primary Action CTA */}
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={selectedEval.isMaxed}
                onClick={() => onUpgradeTalent(selectedNode.id)}
                className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-extrabold tracking-wide transition-colors ${
                  selectedEval.isMaxed
                    ? 'bg-[#173629] text-[#4ade80] border border-[#4ade80]/40 cursor-default'
                    : selectedEval.canUpgrade
                      ? selectedNode.tier >= 4
                        ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#101522] cursor-pointer shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                        : 'bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] cursor-pointer'
                      : 'bg-[#1a2236] hover:bg-[#222d47] text-[#8fa4c4] border border-[#2c3a5c] cursor-pointer'
                }`}
              >
                {selectedEval.isMaxed
                  ? 'Đã Đạt Cấp Tối Đa'
                  : selectedNode.tier >= 4 && selectedEval.needsItemPayment
                    ? 'Khai Mở Đột Phá (1 Điểm + Vật Phẩm)'
                    : 'Nâng Cấp Thiên Phú (+1 Điểm)'}
              </button>

              {!selectedEval.canUpgrade && !selectedEval.isMaxed && selectedEval.reason && (
                <div className="text-[11px] font-semibold text-[#fb7185] text-center">
                  {selectedEval.reason}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
