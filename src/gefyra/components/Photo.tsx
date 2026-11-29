import type { CSSProperties } from 'react';
import { cx } from '../lib/utils';

export interface PhotoProps {
  /** Image or video poster URL. Without it a tinted placeholder with silhouettes is shown. */
  src?: string;
  alt: string;
  /** Placeholder tint. */
  tone?: 'dusk' | 'warm' | 'profile' | 'self';
  /** Number of silhouettes drawn in the placeholder. */
  people?: number;
  /** Silhouette width in px. */
  personSize?: number;
  /** Show the alt text as a caption on the placeholder (useful while designing). */
  showCaption?: boolean;
  captionPosition?: 'top' | 'center' | 'bottom';
  className?: string;
  style?: CSSProperties;
}

export function Photo({
  src,
  alt,
  tone = 'warm',
  people = 1,
  personSize = 200,
  showCaption = true,
  captionPosition = 'center',
  className,
  style,
}: PhotoProps) {
  if (src) {
    return (
      <div className={cx('gf-photo', className)} style={style}>
        <img src={src} alt={alt} />
      </div>
    );
  }
  return (
    <div
      className={cx('gf-photo', `gf-photo--${tone}`, className)}
      style={{ '--person': `${personSize}px`, ...style } as CSSProperties}
      role="img"
      aria-label={alt}
    >
      <div className="gf-photo__people" aria-hidden="true">
        {Array.from({ length: people }, (_, i) => (
          <span key={i} className="gf-photo__person" style={{ '--lift': `${i % 2 === 1 ? 16 : 0}px` } as CSSProperties}>
            <span className="gf-photo__head" />
            <span className="gf-photo__body" />
          </span>
        ))}
      </div>
      {showCaption && (
        <span className={cx('gf-photo__caption', `gf-photo__caption--${captionPosition}`)} aria-hidden="true">
          [{alt}]
        </span>
      )}
    </div>
  );
}
