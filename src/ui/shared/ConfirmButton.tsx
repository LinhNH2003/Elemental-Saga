import React, { useEffect, useRef, useState } from 'react';

interface ConfirmButtonProps {
  onConfirm: () => void;
  children: React.ReactNode;
  /** Label shown on the armed second tap (e.g. "Chắc chắn tháo dỡ?"). */
  confirmLabel?: React.ReactNode;
  disabled?: boolean;
  /** Layout/size classes applied in every state. */
  className?: string;
  /** Color classes while idle (kept separate so armed colors never fight them in the cascade). */
  idleClassName?: string;
  /** Color classes while armed; defaults to a warning red highlight. */
  armedClassName?: string;
  ariaLabel?: string;
}

const ARM_TIMEOUT_MS = 3000;

/**
 * Two-tap confirmation for irreversible or costly actions (GDD §12.4 Confirmation state).
 * First tap arms the button, second tap within 3s performs the action; it disarms on its own.
 */
export const ConfirmButton: React.FC<ConfirmButtonProps> = ({
  onConfirm,
  children,
  confirmLabel = 'Nhấn lần nữa để xác nhận',
  disabled = false,
  className = '',
  idleClassName = '',
  armedClassName = 'bg-[#e11d48] text-white border border-[#fda4af]',
  ariaLabel,
}) => {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (disabled) setArmed(false);
  }, [disabled]);

  const handleClick = () => {
    if (disabled) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (!armed) {
      setArmed(true);
      timerRef.current = window.setTimeout(() => setArmed(false), ARM_TIMEOUT_MS);
      return;
    }
    setArmed(false);
    onConfirm();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={handleClick}
      className={`${className} ${armed ? armedClassName : idleClassName}`}
    >
      {armed ? confirmLabel : children}
    </button>
  );
};
