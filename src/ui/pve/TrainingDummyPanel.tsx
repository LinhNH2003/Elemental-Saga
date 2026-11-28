import { useState } from 'react';
import { SaveGame } from '../../core/types';
import { TrainingDummyKind } from '../../sim/combatSim';
import { runTrainingDummy, TrainingDuration } from '../../sim/trainingDummy';

const targets: Record<TrainingDummyKind, string> = {
  normal: 'Bù Nhìn Thường',
  armored: 'Bù Nhìn Giáp Cao',
  stagger: 'Bù Nhìn Khắc Chế / Định Lực',
};

const sourceNames = {
  direct: 'Phép trực tiếp',
  reaction: 'Phản Ứng',
  field: 'Vùng Trận Địa',
  dot: 'Sát thương theo thời gian',
  familiar: 'Tinh Linh',
  biome: 'Vật Thể Môi Trường',
};

const control = 'min-h-10 rounded-lg border px-3 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-amber-300';
const fmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

export function TrainingDummyPanel({ save }: { save: SaveGame }) {
  const [kind, setKind] = useState<TrainingDummyKind>('normal');
  const [duration, setDuration] = useState<TrainingDuration>(15);
  const [result, setResult] = useState<ReturnType<typeof runTrainingDummy>>();

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/70 p-3 text-slate-100">
      <p className="text-sm text-slate-300">Mô phỏng bộ phép, trang bị, Thiên Phú và Tinh Linh hiện tại bằng chiến thuật tự động đã chọn.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Mục tiêu luyện tập">
        {(Object.keys(targets) as TrainingDummyKind[]).map((id) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}
            className={`${control} ${kind === id ? 'border-amber-400 bg-amber-500/15 text-amber-200' : 'border-white/15 text-slate-300'}`}>
            {targets[id]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Thời lượng thử nghiệm">
        {([15, 30] as const).map((seconds) => (
          <button key={seconds} type="button" aria-pressed={duration === seconds} onClick={() => setDuration(seconds)}
            className={`${control} ${duration === seconds ? 'border-amber-400 bg-amber-500/15 text-amber-200' : 'border-white/15 text-slate-300'}`}>
            {seconds} giây
          </button>
        ))}
        <button type="button" onClick={() => setResult(runTrainingDummy(save, kind, duration))}
          className={`${control} border-cyan-400/60 bg-cyan-950 text-cyan-100`}>
          Đo DPS
        </button>
      </div>
      {result && (
        <div className="space-y-3" aria-live="polite">
          <h3 className="text-sm font-bold">{targets[result.kind]} · {result.duration} giây</h3>
          <dl className="grid grid-cols-2 gap-2 text-sm md:grid-cols-3">
            <div><dt className="text-slate-400">DPS trung bình</dt><dd className="font-bold text-cyan-300">{fmt.format(result.dps)}</dd></div>
            <div><dt className="text-slate-400">Tổng sát thương</dt><dd>{fmt.format(result.totalDamage)}</dd></div>
            <div><dt className="text-slate-400">Phản Ứng / Tam Nguyên</dt><dd>{result.reactions} / {result.triReactions}</dd></div>
            <div><dt className="text-slate-400">Lần Vỡ Giáp</dt><dd>{result.staggerBreaks}</dd></div>
            <div><dt className="text-slate-400">Chi phí Mana/s</dt><dd>{fmt.format(result.manaPerSecond)}</dd></div>
          </dl>
          <dl className="space-y-1.5 text-xs">
            {(Object.keys(sourceNames) as (keyof typeof sourceNames)[]).filter((source) => source !== 'biome' || result.damage.biome > 0).map((source) => {
              const value = result.damage[source];
              const share = result.totalDamage > 0 ? value / result.totalDamage * 100 : 0;
              return (
                <div key={source} className="grid grid-cols-[minmax(7rem,1fr)_minmax(4rem,2fr)_3.5rem] items-center gap-2">
                  <dt>{sourceNames[source]}</dt>
                  <dd className="h-2 overflow-hidden rounded bg-slate-800" aria-hidden="true">
                    <span className="block h-full rounded bg-cyan-400" style={{ width: `${share}%` }} />
                  </dd>
                  <dd className="text-right">{fmt.format(share)}%</dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </div>
  );
}
