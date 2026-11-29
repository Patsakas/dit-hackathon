import { useState } from 'react';
import { BodyMap } from '../components/boundaries/BodyMap';
import { BoundaryLegend } from '../components/boundaries/BoundaryLegend';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { defaultBoundaries } from '../data/sample';
import type { BodyRegion, BoundaryMap, ZoneKind } from '../types';

export interface BoundariesScreenProps {
  initialValue?: BoundaryMap;
  onSave?: (value: BoundaryMap) => void;
}

/**
 * 5 · Τα όρια μου (Οικειότητα, 18+) — consent, boundaries, privacy.
 * Only reachable if the person opts in; shared only with mutual consent.
 */
export function BoundariesScreen({ initialValue = defaultBoundaries, onSave }: BoundariesScreenProps) {
  const [value, setValue] = useState<BoundaryMap>(initialValue);
  const [brush, setBrush] = useState<ZoneKind>('like');

  function press(region: BodyRegion) {
    setValue((prev) => {
      const next = { ...prev };
      // Tapping a zone with the same kind clears it.
      if (next[region] === brush) delete next[region];
      else next[region] = brush;
      return next;
    });
  }

  return (
    <Screen theme="gradient" label="Τα όρια μου">
      <div className="gf-bounds">
        <header className="gf-bounds__head">
          <span className="gf-pill-outline">18+ · μόνο αν το επιλέξεις</span>
          <h1 className="gf-page-title">Τα όρια μου</h1>
          <p className="gf-bounds__hint">Διάλεξε τι θέλεις να δείξεις και πάτησε σε ένα σημείο.</p>
        </header>

        <div className="gf-bodymap">
          <BodyMap value={value} onRegionPress={press} />
        </div>

        <BoundaryLegend active={brush} onChange={setBrush} />

        <p className="gf-bounds__privacy">
          <Icon name="lock" size={18} />
          <span>Φαίνεται μόνο με αμοιβαία συναίνεση</span>
        </p>

        <Button variant="accent" block onClick={() => onSave?.(value)}>
          Αποθήκευση
        </Button>
      </div>
    </Screen>
  );
}
