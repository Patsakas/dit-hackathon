import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../lib/utils';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onSelect'> {
  label: string;
  selected?: boolean;
}

/** Selectable pill (circles in Κοινότητα, filters). */
export function Chip({ label, selected = false, className, type = 'button', ...rest }: ChipProps) {
  return (
    <button type={type} aria-pressed={selected} className={cx('gf-chip', className)} {...rest}>
      {label}
    </button>
  );
}
