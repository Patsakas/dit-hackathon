import type { CSSProperties } from 'react';
import { cx } from '../lib/utils';
import { Icon } from './Icon';

export interface AvatarProps {
  /** One letter. Omit to show a generic person icon (e.g. unknown sender). */
  initial?: string;
  src?: string;
  tone?: 'violet' | 'orange' | 'neutral';
  size?: number;
  /** Accessible name. Omit when the name is already shown next to the avatar. */
  label?: string;
  /** Adds a lavender ring, used when avatars sit next to each other. */
  ring?: boolean;
}

export function Avatar({ initial, src, tone = 'violet', size = 48, label, ring = false }: AvatarProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  return (
    <span
      className={cx('gf-avatar', `gf-avatar--${initial || src ? tone : 'neutral'}`, ring && 'gf-avatar--ring')}
      style={{ '--size': `${size}px` } as CSSProperties}
      {...a11y}
    >
      {src ? (
        <img src={src} alt="" />
      ) : initial ? (
        initial
      ) : (
        <Icon name="user" size={Math.round(size * 0.54)} />
      )}
    </span>
  );
}
