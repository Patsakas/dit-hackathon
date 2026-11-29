import type { ReactNode } from 'react';
import { cx } from '../lib/utils';

export interface ScreenProps {
  /** light = lavender, dark = video call, gradient = plum → violet (Τα όρια μου). */
  theme?: 'light' | 'dark' | 'gradient';
  /** Lock to exactly one viewport height (for screens with overlaid controls). */
  fixedHeight?: boolean;
  label: string;
  className?: string;
  children: ReactNode;
}

/** Mobile screen shell: full viewport height, max 480px wide, safe-area aware. */
export function Screen({ theme = 'light', fixedHeight = false, label, className, children }: ScreenProps) {
  return (
    <main
      id="main"
      tabIndex={-1}
      aria-label={label}
      className={cx('gf-screen', `gf-screen--${theme}`, fixedHeight && 'gf-screen--fixed', className)}
    >
      {children}
    </main>
  );
}
