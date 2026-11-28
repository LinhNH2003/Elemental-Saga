import React from 'react';

export function BoonChoiceCard({ index, name, description, consequence, icon, color = '#fde047', testId, onChoose }: {
  index: number;
  name: string;
  description: string;
  consequence?: string;
  icon: React.ReactNode;
  color?: string;
  testId?: string;
  onChoose: () => void;
}) {
  return (
    <button type="button" onClick={onChoose} data-testid={testId} aria-keyshortcuts={String(index + 1)}
      className="boon-choice-card min-h-11 rounded-xl border border-[#c8a258]/55 bg-[#152139] p-2.5 text-left hover:border-[#fde047] hover:bg-[#213156] focus-visible:outline-2 focus-visible:outline-[#e6b85c]"
      style={{ '--boon-color': color, animationDelay: `${index * 60}ms` } as React.CSSProperties}>
      <span className="flex items-center gap-2 font-bold text-[var(--boon-color)]">
        <span className="text-xl leading-none" aria-hidden="true">{icon}</span>
        <span className="text-xs sm:text-sm">{name}</span>
        <kbd className="ml-auto hidden text-[10px] text-[#a9bbd6] sm:block">{index + 1}</kbd>
      </span>
      <span className="mt-1.5 block text-[11px] leading-snug text-[#bbf7d0]">{description}</span>
      {consequence && <span className="mt-1 block rounded bg-[#361421] px-1.5 py-1 text-[11px] leading-snug text-[#fda4af]">{consequence}</span>}
    </button>
  );
}
