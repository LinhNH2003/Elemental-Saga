import React from 'react';
import { ELEMENTS } from '../../content/elements';
import { EQUIPMENT_SETS, RARITY_META, SLOT_LABELS } from '../../content/equipment';
import { AutoDismantleSummary, EquipmentItem, OfflineReport } from '../../core/types';
import { ConfirmButton } from '../shared/ConfirmButton';
import { EquipmentIconFrame } from '../shared/ItemArtwork';
import { CurrencyIcon, ElementMaterialTile } from '../shared/SpellAndResourceArt';

/** Shows drops that did not fit the full bag and were converted into resources. */
const AutoDismantleNotice: React.FC<{ summary: AutoDismantleSummary }> = ({ summary }) => (
  <div className="rounded-lg border border-[#f59e0b]/50 bg-[#2a1f0e] p-2.5 text-xs text-[#fde68a] leading-relaxed">
    <div className="font-bold">Túi đồ đầy — đã tự tháo dỡ {summary.names.length} món:</div>
    <div className="text-[#fcd34d]/90">{summary.names.join(', ')}</div>
    <div className="tabular-nums mt-0.5">
      +{summary.essence.toLocaleString()} Tinh Hoa · +{summary.holyDust} Bụi
      {Object.entries(summary.materials).map(([el, amt]) => (
        <span key={el}>
          {' '}
          · +{amt} {ELEMENTS[el as keyof typeof ELEMENTS].materialName}
        </span>
      ))}
    </div>
  </div>
);

interface PauseModalProps {
  inCombat: boolean;
  saveNotice: string;
  onExportSave?: () => void;
  onResume: () => void;
  onRestartCombat?: () => void;
  onReturnHub?: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  inCombat,
  saveNotice,
  onExportSave,
  onResume,
  onRestartCombat,
  onReturnHub,
  onReturnTitle,
}) => (
  <div className="fixed inset-0 z-50 bg-[#060912]/80 flex items-center justify-center p-4">
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tạm Dừng"
      className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#101628] border-2 border-[#e6b85c] rounded-xl p-5 sm:p-6 shadow-2xl text-center"
    >
      <h2 className="font-display text-2xl font-bold text-[#f8f2e2] tracking-wider">TẠM DỪNG</h2>
      <p role="status" className="text-xs text-[#9cb0cf] mt-1 mb-5">{saveNotice}</p>

      <div className="flex flex-col gap-2.5">
        {onExportSave && (
          <button
            type="button"
            onClick={onExportSave}
            className="w-full py-2.5 rounded-lg bg-[#1a243e] text-[#67e8f9] font-semibold text-sm border border-[#3a4a6e] cursor-pointer"
          >
            Xuất Bản Lưu JSON
          </button>
        )}
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 rounded-lg bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] font-bold text-sm cursor-pointer"
        >
          Tiếp Tục [Esc]
        </button>
        {inCombat && onRestartCombat && (
          <button
            type="button"
            onClick={onRestartCombat}
            className="w-full py-2.5 rounded-lg bg-[#1a243e] hover:bg-[#233154] text-[#f4efe4] font-semibold text-sm border border-[#3a4a6e] cursor-pointer"
          >
            Đánh Lại Trận Này
          </button>
        )}
        {inCombat && onReturnHub && (
          <button
            type="button"
            onClick={onReturnHub}
            className="w-full py-2.5 rounded-lg bg-[#1a243e] hover:bg-[#233154] text-[#f4efe4] font-semibold text-sm border border-[#3a4a6e] cursor-pointer"
          >
            Về Thánh Điện Khởi Nguyên
          </button>
        )}
        <button
          type="button"
          onClick={onReturnTitle}
          className="w-full py-2.5 rounded-lg bg-[#151b2d] hover:bg-[#202944] text-[#a9bbd6] font-semibold text-sm border border-[#2c3754] cursor-pointer"
        >
          Màn Hình Chính
        </button>
      </div>
    </div>
  </div>
);

export interface BattleResultSummary {
  victory: boolean;
  bossName: string;
  duration: number;
  totalDamage: number;
  damageTaken: number;
  reactionsTriggered: number;
  triReactionsTriggered: number;
  bossHpRemaining: number;
  waveReached?: number;
  rewardEssence: number;
  rewardExp: number;
  rewardMaterial?: { element: keyof typeof ELEMENTS; amount: number };
  droppedItem?: EquipmentItem | null;
  /** Set when the bag was full and the drop was auto-dismantled. */
  autoDismantled?: AutoDismantleSummary;
  unlockedAreaName?: string | null;
  levelUpTo?: number;
  newlyUnlockedSlots?: number[];
  /** Dungeon/Tower zero-reset revive metadata */
  isDungeonRevive?: boolean;
  floorNumber?: number;
  sessionKills?: number;
  sessionLootCount?: number;
  /** Doc 03: Pinnacle & Seeded Rift summary rewards */
  rewardAstralShards?: number;
  pinnacleTrophyTitle?: string;
  riftSummary?: {
    seedCode: string;
    floorReached: number;
    highestCombo: number;
    isNewRecord: boolean;
  };
}

export const BattleOutcomeModal: React.FC<{
  summary: BattleResultSummary;
  onRetry: () => void;
  onReviveOnFloor?: () => void;
  onReturnHub: () => void;
}> = ({ summary, onRetry, onReviveOnFloor, onReturnHub }) => (
  <div className="fixed inset-0 z-50 bg-[#060912]/84 flex items-center justify-center p-4">
    <div
      role="dialog"
      aria-modal="true"
      aria-label={summary.victory ? 'Chiến Thắng' : 'Kiệt Sức'}
      className={`w-full max-w-md max-h-[88dvh] overflow-y-auto bg-[#101628] border-2 rounded-xl p-5 sm:p-6 shadow-2xl ${
        summary.victory ? 'border-[#e6b85c]' : 'border-[#e11d48]'
      }`}
    >
      <div className="text-center">
        <div
          className={`text-xs font-bold uppercase tracking-[0.2em] ${
            summary.victory ? 'text-[#e6b85c]' : 'text-[#fb7185]'
          }`}
        >
          {summary.isDungeonRevive ? `Tháp Hầm Ngục · Tầng ${summary.floorNumber ?? 1}` : summary.bossName}
        </div>
        <h2 className="font-display text-3xl font-extrabold text-[#f8f2e2] mt-1">
          {summary.victory ? 'CHIẾN THẮNG' : 'KIỆT SỨC'}
        </h2>
      </div>

      {/* 3 Tabular-nums Stat Tiles */}
      <div className="grid grid-cols-3 gap-2.5 my-5 tabular-nums">
        <div className="bg-[#172038] rounded-lg p-2.5 text-center border border-[#2c3959]">
          <div className="text-[10px] uppercase text-[#8fa4c4]">
            {summary.isDungeonRevive ? 'Quái Đã Diệt' : 'Thời Gian'}
          </div>
          <div className="text-base font-extrabold text-[#f4efe4]">
            {summary.isDungeonRevive ? (summary.sessionKills ?? 0) : `${summary.duration.toFixed(1)}s`}
          </div>
        </div>
        <div className="bg-[#172038] rounded-lg p-2.5 text-center border border-[#2c3959]">
          <div className="text-[10px] uppercase text-[#8fa4c4]">
            {summary.isDungeonRevive ? 'Đồ Đã Nhặt' : 'Phản Ứng'}
          </div>
          <div className="text-base font-extrabold text-[#c084fc]">
            {summary.isDungeonRevive
              ? `${summary.sessionLootCount ?? 0} món`
              : `${summary.reactionsTriggered}${summary.triReactionsTriggered > 0 ? ` (${summary.triReactionsTriggered}★)` : ''}`}
          </div>
        </div>
        <div className="bg-[#172038] rounded-lg p-2.5 text-center border border-[#2c3959]">
          <div className="text-[10px] uppercase text-[#8fa4c4]">
            {summary.isDungeonRevive
              ? 'EXP Tích Lũy'
              : summary.victory
                ? 'Tổng Sát Thương'
                : 'HP Boss Còn'}
          </div>
          <div className="text-base font-extrabold text-[#fde047]">
            {summary.isDungeonRevive
              ? `+${summary.rewardExp.toLocaleString()}`
              : (summary.victory ? summary.totalDamage : summary.bossHpRemaining).toLocaleString()}
          </div>
        </div>
      </div>

      {summary.victory ? (
        <div className="bg-[#141c30] rounded-lg p-3.5 border border-[#c8a258]/40 space-y-1.5 text-xs tabular-nums mb-5">
          <div className="font-bold text-[#e6b85c] uppercase tracking-wider text-[11px]">
            Chiến Lợi Phẩm
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[#b8c8e2]">
              <CurrencyIcon currency="essence" size="xs" />
              Tinh Hoa
            </span>
            <span className="font-bold text-[#fde047]">+{summary.rewardEssence.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#b8c8e2]">Kinh Nghiệm</span>
            <span className="font-bold text-[#67e8f9]">+{summary.rewardExp.toLocaleString()} EXP</span>
          </div>
          {summary.rewardMaterial && (
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#b8c8e2]">
                <ElementMaterialTile element={summary.rewardMaterial.element} size="xs" />
                {ELEMENTS[summary.rewardMaterial.element].materialName}
              </span>
              <span className="font-bold text-[#4ade80]">+{summary.rewardMaterial.amount}</span>
            </div>
          )}
          {summary.droppedItem && !summary.autoDismantled && (
            <div className="pt-2 mt-1 border-t border-[#293554] flex items-center gap-2.5">
              <EquipmentIconFrame
                slot={summary.droppedItem.slot}
                rarity={summary.droppedItem.rarity}
                enhanceLevel={summary.droppedItem.enhanceLevel}
                elementAccent={summary.droppedItem.engraving?.element ?? summary.droppedItem.elementBias}
                setId={summary.droppedItem.setId}
                size="sm"
                name={summary.droppedItem.name}
              />
              <div className="min-w-0 flex-1">
                <div
                  className="font-bold text-xs truncate"
                  style={{ color: RARITY_META[summary.droppedItem.rarity].colorHex }}
                >
                  {summary.droppedItem.name}
                </div>
                <div className="text-[10.5px] text-[#9cb0cf] truncate">
                  {RARITY_META[summary.droppedItem.rarity].label} · {SLOT_LABELS[summary.droppedItem.slot]} · Lv.{summary.droppedItem.itemLevel} · {EQUIPMENT_SETS[summary.droppedItem.setId].name}
                </div>
              </div>
            </div>
          )}
          {summary.autoDismantled && <AutoDismantleNotice summary={summary.autoDismantled} />}
          {summary.rewardAstralShards && summary.rewardAstralShards > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-[#b8c8e2]">Mảnh Tinh Tú</span>
              <span className="font-bold text-[#c084fc]">+{summary.rewardAstralShards}</span>
            </div>
          )}
          {summary.pinnacleTrophyTitle && (
            <div className="pt-1 border-t border-[#f43f5e]/40 text-[#fda4af] font-extrabold">
              ★ Chiến Tích Thủ Hộ Giác Tỉnh: Danh hiệu 「{summary.pinnacleTrophyTitle}」 đã khắc vào Khu Trưng Bày!
            </div>
          )}
          {summary.riftSummary && (
            <div className="pt-1 border-t border-[#a855f7]/40 text-[#e9d5ff] font-bold">
              ◈ Khe Nứt {summary.riftSummary.seedCode}: Đạt Tầng {summary.riftSummary.floorReached} · Chuỗi PỨ {summary.riftSummary.highestCombo}
              {summary.riftSummary.isNewRecord ? ' (★ Kỷ Lục Mới!)' : ''}
            </div>
          )}
          {summary.unlockedAreaName && (
            <div className="pt-1 border-t border-[#293554] text-[#4ade80] font-bold">
              Mở khóa khu vực mới: {summary.unlockedAreaName}!
            </div>
          )}
          {summary.levelUpTo && (
            <div className="pt-1 border-t border-[#293554] text-[#fde047] font-bold">
              ★ Lên Cấp {summary.levelUpTo}! Nhận thêm Điểm Tiềm Năng & Thiên Phú.
            </div>
          )}
          {summary.newlyUnlockedSlots && summary.newlyUnlockedSlots.length > 0 && (
            <div className="text-[#67e8f9] font-extrabold">
              ✦ Mở khóa Ô Phép {summary.newlyUnlockedSlots.map((idx) => idx + 1).join(', ')}! Đã tự động gắn phép mới.
            </div>
          )}
        </div>
      ) : summary.isDungeonRevive ? (
        <p className="text-xs text-[#b8c8e2] text-center mb-5 leading-relaxed">
          Toàn bộ <strong className="text-[#4ade80]">Cấp Độ, Điểm Tiềm Năng, Tinh Hoa và Trang Bị đã nhặt</strong> đều được lưu vĩnh viễn! Bạn có thể hồi sinh ngay tại Tầng {summary.floorNumber ?? 1} hoặc về Thánh Điện nâng cấp đồ.
        </p>
      ) : (
        <p className="text-xs text-[#b8c8e2] text-center mb-5 leading-relaxed">
          Thử lại ngay không mất tài nguyên. Bạn có thể nâng cấp trang bị tại Lò Rèn hoặc đổi chiến thuật Phản Ứng!
        </p>
      )}

      <div className="flex gap-2.5">
        {summary.isDungeonRevive && onReviveOnFloor ? (
          <button
            type="button"
            data-start="true"
            onClick={onReviveOnFloor}
            className="flex-1 py-3 rounded-lg bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] font-bold text-sm cursor-pointer"
          >
            Hồi Sinh Tầng {summary.floorNumber ?? 1}
          </button>
        ) : (
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="flex-1 py-3 rounded-lg bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] font-bold text-sm cursor-pointer"
          >
            {summary.victory ? 'Đánh Lại Farm' : 'Thử Lại Ngay'}
          </button>
        )}
        <button
          type="button"
          onClick={onReturnHub}
          className="flex-1 py-3 rounded-lg bg-[#1a243e] hover:bg-[#233154] text-[#f4efe4] font-bold text-sm border border-[#3a4a6e] cursor-pointer"
        >
          Về Thánh Điện
        </button>
      </div>
    </div>
  </div>
);

export const OfflineReportModal: React.FC<{
  report: OfflineReport;
  onClaim: () => void;
}> = ({ report, onClaim }) => {
  const hours = Math.floor(report.cappedSeconds / 3600);
  const mins = Math.floor((report.cappedSeconds % 3600) / 60);

  return (
    <div className="fixed inset-0 z-50 bg-[#060912]/84 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Báo cáo thám hiểm ngoại tuyến"
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto bg-[#101628] border-2 border-[#e6b85c] rounded-xl p-5 sm:p-6 shadow-2xl"
      >
        <div className="text-xs font-bold uppercase tracking-[0.18em] text-[#e6b85c]">
          Báo Cáo Thám Hiểm Ngoại Tuyến
        </div>
        <h2 className="font-display text-xl font-bold text-[#f8f2e2] mt-1">{report.targetName}</h2>
        <p className="text-xs text-[#9cb0cf] mt-1 tabular-nums">
          Thời gian tích lũy: {hours} giờ {mins} phút ({report.cyclesCompleted} lượt hoàn thành · Tối đa 8 giờ)
        </p>
        {(report.clearSpeedBonusRatio ?? 0) > 0 && (
          <p className="text-[11px] text-[#4ade80] font-bold mt-1 tabular-nums">
            ✦ Cộng hưởng Clear-Speed: +{Math.round((report.clearSpeedBonusRatio ?? 0) * 100)}% sản lượng ngoại tuyến!
          </p>
        )}
        {report.elapsedSeconds > report.cappedSeconds && (
          <p className="text-[11px] text-[#67e8f9] mt-0.5 tabular-nums">
            Vắng mặt {Math.floor(report.elapsedSeconds / 3600)} giờ — phần vượt quá 8 giờ đã chuyển hóa thành{' '}
            <strong className="text-[#fde047]">
              +{Math.max(1, Math.round((report.restedInsightSecondsAdded ?? 0) / 60))} phút Tĩnh Tâm (+25% EXP & +15% Cổ Ngữ)
            </strong>
            !
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 my-4 tabular-nums">
          <div className="bg-[#172038] rounded-lg p-3 border border-[#2c3959]">
            <div className="flex items-center gap-1.5 text-[11px] text-[#9cb0cf]">
              <CurrencyIcon currency="essence" size="xs" />
              <span>Tinh Hoa</span>
            </div>
            <div className="text-lg font-extrabold text-[#fde047] mt-0.5">+{report.essence.toLocaleString()}</div>
          </div>
          <div className="bg-[#172038] rounded-lg p-3 border border-[#2c3959]">
            <div className="text-[11px] text-[#9cb0cf]">Kinh Nghiệm</div>
            <div className="text-lg font-extrabold text-[#67e8f9] mt-0.5">+{report.exp.toLocaleString()}</div>
          </div>
          <div className="bg-[#172038] rounded-lg p-3 border border-[#2c3959]">
            <div className="flex items-center gap-1.5 text-[11px] text-[#9cb0cf]">
              <CurrencyIcon currency="holyDust" size="xs" />
              <span>Bụi Thánh Quang</span>
            </div>
            <div className="text-lg font-extrabold text-[#f5d0fe] mt-0.5">+{report.holyDust}</div>
          </div>
          <div className="bg-[#172038] rounded-lg p-3 border border-[#2c3959]">
            <div className="text-[11px] text-[#9cb0cf]">Trang Bị</div>
            <div className="text-lg font-extrabold text-[#f59e0b] mt-0.5">{report.droppedItems.length} món</div>
          </div>
        </div>

        {report.droppedItems.length > 0 && (
          <div className="mb-4">
            <div className="text-[11px] font-bold text-[#e6b85c] mb-1.5">
              Trang Bị Thu Hoạch ({report.droppedItems.length})
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {report.droppedItems.slice(0, 6).map((item) => (
                <EquipmentIconFrame
                  key={item.uid}
                  slot={item.slot}
                  rarity={item.rarity}
                  enhanceLevel={item.enhanceLevel}
                  elementAccent={item.engraving?.element ?? item.elementBias}
                  setId={item.setId}
                  size="sm"
                  name={item.name}
                />
              ))}
              {report.droppedItems.length > 6 && (
                <span className="text-xs font-bold text-[#9cb0cf] tabular-nums">
                  +{report.droppedItems.length - 6} món khác
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 mb-5">
          {Object.entries(report.materials).map(([el, amt]) => (
            <span
              key={el}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#151e34] border border-[#2f3d61] text-xs font-semibold text-[#4ade80] tabular-nums"
            >
              <ElementMaterialTile element={el as keyof typeof ELEMENTS} size="xs" />
              {ELEMENTS[el as keyof typeof ELEMENTS].materialName} +{amt}
            </span>
          ))}
        </div>

        {(report.awardedContract || report.pinnacleKeyDropped) && (
          <div className="mb-4 space-y-2">
            {report.awardedContract && (
              <div
                data-testid="offline-awarded-contract"
                className="rounded-lg border p-2.5 bg-[#121c33] text-xs"
                style={{ borderColor: `${report.awardedContract.colorHex}80` }}
              >
                <div className="font-extrabold" style={{ color: report.awardedContract.colorHex }}>
                  ✦ Nhận Khế Ước Hầm Ngục: {report.awardedContract.titleVi}
                </div>
                <div className="text-[11px] text-[#cbd8ed] mt-0.5">
                  {report.awardedContract.descriptionVi}
                </div>
              </div>
            )}
            {report.pinnacleKeyDropped && (
              <div className="rounded-lg border border-[#f43f5e]/60 bg-[#2b1321] p-2 text-xs font-extrabold text-[#fda4af]">
                ✦ Nhặt +1 Chìa Khóa Thủ Hộ Giác Tỉnh!
              </div>
            )}
          </div>
        )}

        {report.autoDismantled && (
          <div className="mb-4">
            <AutoDismantleNotice summary={report.autoDismantled} />
          </div>
        )}

        <button
          type="button"
          onClick={onClaim}
          className="w-full py-3 rounded-lg bg-[#e6b85c] hover:bg-[#f2ca74] text-[#101522] font-bold text-sm cursor-pointer"
        >
          Đã Nhận — Tiếp Tục
        </button>
      </div>
    </div>
  );
};

/**
 * Shown when every stored save copy is unreadable (GDD §13.5). Progress is never reset
 * silently: the player can export the broken data first, then explicitly start over.
 */
export const CorruptSaveModal: React.FC<{
  reason: string;
  onExportRaw: () => void;
  onStartFresh?: () => Promise<string | null>;
}> = ({ reason, onExportRaw, onStartFresh }) => {
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const startFresh = async () => {
    if (!onStartFresh) return;
    setPending(true);
    try {
      setError(await onStartFresh());
    } catch {
      setError('Không thể ghi bản lưu mới. Hãy thử lại.');
    } finally {
      setPending(false);
    }
  };
  return (
  <div className="fixed inset-0 z-[60] bg-[#060912]/90 flex items-center justify-center p-4">
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Không thể đọc tiến trình"
      className="w-full max-w-md max-h-[88dvh] overflow-y-auto bg-[#101628] border-2 border-[#e11d48] rounded-xl p-5 sm:p-6 shadow-2xl"
    >
      <h2 className="font-display text-xl font-bold text-[#f8f2e2] mt-1">Không thể đọc tiến trình</h2>
      <p className="text-xs text-[#b8c8e2] mt-2 leading-relaxed">
        {reason}
      </p>
      {error && <p role="alert" className="text-xs text-[#fda4af] mt-2">{error}</p>}
      <div className="flex flex-col gap-2.5 mt-5">
        <button
          type="button"
          onClick={onExportRaw}
          className="w-full min-h-[44px] py-2.5 rounded-lg bg-[#1c2947] hover:bg-[#25365e] text-[#67e8f9] font-bold text-sm border border-[#38bdf8]/50 cursor-pointer"
        >
          Xuất Bản Lưu Gốc (.json)
        </button>
        {onStartFresh && <ConfirmButton
          onConfirm={() => void startFresh()}
          disabled={pending}
          confirmLabel="Chắc chắn? Nhấn lần nữa để bắt đầu lại"
          className="w-full min-h-[44px] py-2.5 rounded-lg font-bold text-sm cursor-pointer"
          idleClassName="bg-[#361520] hover:bg-[#4a1c2b] text-[#fda4af] border border-[#f43f5e]/50"
        >
          {pending ? 'Đang ghi bản lưu mới…' : 'Bắt Đầu Tiến Trình Mới'}
        </ConfirmButton>}
      </div>
    </div>
  </div>
  );
};
