import { cx } from '../../lib/utils';
import type { ZoneKind } from '../../types';
import { ZONE_LABELS } from './BodyMap';

const ORDER: ZoneKind[] = ['numb', 'pain', 'like', 'noTouch'];

export interface BoundaryLegendProps {
  /** The kind that a tap on the body will apply. */
  active: ZoneKind;
  onChange: (kind: ZoneKind) => void;
}

/** Legend that doubles as the brush picker. */
export function BoundaryLegend({ active, onChange }: BoundaryLegendProps) {
  return (
    <div className="gf-legend" role="group" aria-label="Τι θέλεις να σημειώσεις">
      {ORDER.map((kind) => (
        <button
          key={kind}
          type="button"
          className="gf-legend__item"
          aria-pressed={kind === active}
          onClick={() => onChange(kind)}
        >
          <span className={cx('gf-dot', `gf-dot--${kind}`)} aria-hidden="true" />
          <span>{ZONE_LABELS[kind]}</span>
        </button>
      ))}
    </div>
  );
}
