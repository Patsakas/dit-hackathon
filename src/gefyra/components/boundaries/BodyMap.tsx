import { useId, type KeyboardEvent } from 'react';
import type { BodyRegion, BoundaryMap, ZoneKind } from '../../types';

export const ZONE_LABELS: Record<ZoneKind, string> = {
  numb: 'Δεν έχω αίσθηση',
  pain: 'Πονάω',
  like: 'Μου αρέσει',
  noTouch: 'Μην αγγίζεις',
};

const ZONE_COLORS: Record<Exclude<ZoneKind, 'noTouch'>, string> = {
  numb: 'var(--gf-zone-numb)',
  pain: 'var(--gf-zone-pain)',
  like: 'var(--gf-zone-like)',
};

/**
 * Regions on a schematic, front-facing, genderless outline (viewBox 200×360).
 * Left/right are from the person's point of view, so the person's right side
 * is on the viewer's left.
 */
export const BODY_REGIONS: Array<{ id: BodyRegion; label: string; cx: number; cy: number; rx: number; ry: number }> = [
  { id: 'rightShoulder', label: 'Δεξιός ώμος', cx: 63, cy: 96, rx: 14, ry: 10 },
  { id: 'leftShoulder', label: 'Αριστερός ώμος', cx: 137, cy: 96, rx: 14, ry: 10 },
  { id: 'rightHand', label: 'Δεξί χέρι', cx: 39, cy: 178, rx: 11, ry: 12 },
  { id: 'leftHand', label: 'Αριστερό χέρι', cx: 161, cy: 178, rx: 11, ry: 12 },
  { id: 'belly', label: 'Κοιλιά', cx: 100, cy: 158, rx: 24, ry: 18 },
  { id: 'rightKnee', label: 'Δεξί γόνατο', cx: 78, cy: 250, rx: 13, ry: 13 },
  { id: 'leftKnee', label: 'Αριστερό γόνατο', cx: 122, cy: 250, rx: 13, ry: 13 },
  { id: 'rightLowerLeg', label: 'Δεξιά κνήμη', cx: 78, cy: 300, rx: 13, ry: 24 },
  { id: 'leftLowerLeg', label: 'Αριστερή κνήμη', cx: 122, cy: 300, rx: 13, ry: 24 },
];

const OUTLINE =
  'M90 66 C90 74 80 78 66 80 C52 82 44 92 42 106 L32 172 C30 184 46 186 46 174 L56 118 L60 196 L62 330 C62 342 92 342 94 330 L96 222 C97 212 103 212 104 222 L106 330 C108 342 138 342 138 330 L140 196 L144 118 L154 174 C154 186 170 184 168 172 L158 106 C156 92 148 82 134 80 C120 78 110 74 110 66';

export interface BodyMapProps {
  value: BoundaryMap;
  /** Called with the region the person tapped. The screen decides what kind to apply. */
  onRegionPress?: (region: BodyRegion) => void;
  readOnly?: boolean;
}

/** Abstract, non-anatomical body outline with soft coloured zones. Each zone is a focusable button. */
export function BodyMap({ value, onRegionPress, readOnly = false }: BodyMapProps) {
  const filterId = `gf-soft-${useId().replace(/:/g, '')}`;

  function handleKey(e: KeyboardEvent<SVGGElement>, region: BodyRegion) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onRegionPress?.(region);
    }
  }

  return (
    <svg className="gf-bodymap__svg" viewBox="0 0 200 360" role="group" aria-label="Χάρτης σώματος">
      <defs>
        <filter id={filterId} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>

      {BODY_REGIONS.map((r) => {
        const kind = value[r.id];
        return kind && kind !== 'noTouch' ? (
          <ellipse
            key={`fill-${r.id}`}
            cx={r.cx}
            cy={r.cy}
            rx={r.rx}
            ry={r.ry}
            fill={ZONE_COLORS[kind]}
            opacity={0.88}
            filter={`url(#${filterId})`}
          />
        ) : null;
      })}

      <circle cx="100" cy="40" r="26" fill="rgba(255,255,255,0.05)" stroke="#FFFFFF" strokeWidth="2.5" pointerEvents="none" />
      <path
        d={OUTLINE}
        fill="rgba(255,255,255,0.05)"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pointerEvents="none"
      />

      {BODY_REGIONS.map((r) => {
        const kind = value[r.id];
        const name = `${r.label}: ${kind ? ZONE_LABELS[kind] : 'χωρίς σημείωση'}`;
        return (
          <g
            key={r.id}
            className="gf-zone"
            role={readOnly ? 'img' : 'button'}
            tabIndex={readOnly ? undefined : 0}
            aria-label={name}
            onClick={readOnly ? undefined : () => onRegionPress?.(r.id)}
            onKeyDown={readOnly ? undefined : (e) => handleKey(e, r.id)}
          >
            {kind === 'noTouch' && (
              <ellipse
                cx={r.cx}
                cy={r.cy}
                rx={r.rx}
                ry={r.ry}
                fill="rgba(255,255,255,0.08)"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeDasharray="5 5"
              />
            )}
            <ellipse className="gf-zone__hit" cx={r.cx} cy={r.cy} rx={r.rx + 4} ry={r.ry + 4} />
          </g>
        );
      })}
    </svg>
  );
}
