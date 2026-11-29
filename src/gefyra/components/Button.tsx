import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { cx } from '../lib/utils';
import { Icon, type IconName } from './Icon';

type ButtonVariant = 'primary' | 'accent' | 'outline' | 'soft';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = violet, accent = orange (plum text for contrast), outline = violet border, soft = lavender tile. */
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  /** Stretch to the full width of the parent. */
  block?: boolean;
  icon?: IconName;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'lg',
  block = false,
  icon,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('gf-btn', `gf-btn--${variant}`, `gf-btn--${size}`, block && 'gf-btn--block', className)}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'lg' ? 20 : 18} strokeWidth={2.25} />}
      <span>{children}</span>
    </button>
  );
}

type IconButtonVariant = 'ghost' | 'glass' | 'accent' | 'danger' | 'white' | 'violet';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Accessible name — required, because the button has no visible text. */
  label: string;
  icon?: IconName;
  /** Short visible text instead of an icon (e.g. "CC"). */
  text?: string;
  variant?: IconButtonVariant;
  /** Diameter in px (min 44). */
  size?: number;
  iconSize?: number;
}

export function IconButton({
  label,
  icon,
  text,
  variant = 'ghost',
  size = 44,
  iconSize,
  className,
  style,
  type = 'button',
  ...rest
}: IconButtonProps) {
  const diameter = Math.max(size, 44);
  return (
    <button
      type={type}
      aria-label={label}
      className={cx('gf-icon-btn', `gf-icon-btn--${variant}`, className)}
      style={{ '--size': `${diameter}px`, ...style } as CSSProperties}
      {...rest}
    >
      {icon ? <Icon name={icon} size={iconSize ?? Math.round(diameter * 0.44)} strokeWidth={2.1} /> : text}
    </button>
  );
}
