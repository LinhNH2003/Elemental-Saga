import React, { useEffect, useId, useRef, useState } from 'react';

export interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  description?: string;
  disabled?: boolean;
}

const choiceClass = 'min-w-10 rounded-lg border border-[#3d4d71] bg-[#11192c] px-2 text-left text-xs font-semibold text-[#e8ddc4] hover:border-[#e6b85c] focus-visible:outline-2 focus-visible:outline-[#e6b85c] disabled:opacity-45';

export function ChoiceGrid<T extends string>({ label, value, options, onChange, className = '' }: {
  label: string;
  value: T;
  options: readonly Choice<T>[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap gap-1 ${className}`}>
      {options.map((option) => (
        <button key={option.value} type="button" disabled={option.disabled}
          aria-pressed={value === option.value} aria-label={option.label} title={option.description}
          className={`${choiceClass} min-h-10 py-1.5 aria-pressed:border-[#e6b85c] aria-pressed:bg-[#332b25] flex items-center gap-1.5`}
          onClick={() => onChange(option.value)}>
          {option.icon}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ChoicePopover<T extends string>({ label, value, options, onChange, className = '', compact = false }: {
  label: string;
  value: T;
  options: readonly Choice<T>[];
  onChange: (value: T) => void;
  className?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [alignEnd, setAlignEnd] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function moveFocus(index: number) {
    const buttons = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    if (buttons.length) buttons[(index + buttons.length) % buttons.length].focus();
  }

  function toggle(next: boolean, focusOption = false) {
    const rect = trigger.current?.getBoundingClientRect();
    setAbove(Boolean(rect && window.innerHeight - rect.bottom < 200 && rect.top > window.innerHeight - rect.bottom));
    setAlignEnd(Boolean(rect && rect.left + Math.max(rect.width, 240) > window.innerWidth - 8));
    setOpen(next);
    if (next && focusOption) requestAnimationFrame(() => moveFocus(0));
  }

  return (
    <div ref={root} data-game-input-scope="ui" className={`relative min-w-0 ${open ? 'z-30' : ''} ${className}`}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        event.stopPropagation();
        if (!open) return toggle(true, true);
        const buttons = Array.from(list.current?.querySelectorAll('button:not(:disabled)') ?? []);
        const active = buttons.indexOf(document.activeElement as Element);
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        moveFocus(active < 0 ? (direction > 0 ? 0 : buttons.length - 1) : active + direction);
      }}>
      <button ref={trigger} type="button" aria-label={label} aria-expanded={open} aria-controls={id}
        className={`${choiceClass} ${compact ? 'min-h-8 py-1' : 'min-h-10 py-1.5'} w-full flex items-center justify-between gap-1`}
        onClick={() => toggle(!open, true)}>
        <span className="flex min-w-0 items-center gap-1">{selected?.icon}<span className="truncate">{selected?.label ?? label}</span></span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id={id} ref={list} role="group" aria-label={label}
          className={`absolute z-30 w-max min-w-full max-w-[min(15rem,80vw)] max-h-44 overflow-y-auto rounded-lg border border-[#c8a258]/70 bg-[#0d1323] p-1 shadow-xl ${alignEnd ? 'right-0' : 'left-0'} ${above ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
          {options.map((option) => (
            <button key={option.value} type="button" disabled={option.disabled} aria-pressed={value === option.value}
              className={`${choiceClass} ${compact ? 'min-h-8 py-1' : 'min-h-10 py-1.5'} w-full mb-0.5 flex items-center gap-2 aria-pressed:border-[#e6b85c]`}
              onClick={() => { onChange(option.value); setOpen(false); trigger.current?.focus(); }}>
              {option.icon}
              <span>{option.label}{option.description && <small className="block text-[#a9bbd6]">{option.description}</small>}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
