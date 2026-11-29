import type { Venue } from '../../types';
import { ACCESS_FEATURES } from '../AccessTag';
import { Icon } from '../Icon';

export interface VenueCardProps {
  venue: Venue;
  selected?: boolean;
  onSelect?: (venue: Venue) => void;
}

/** Selectable venue card with accessibility tiles and the "fits both" label. */
export function VenueCard({ venue, selected = false, onSelect }: VenueCardProps) {
  const featureNames = venue.features.map((f) => ACCESS_FEATURES[f].label).join(', ');
  return (
    <button
      type="button"
      className="gf-venue"
      aria-pressed={selected}
      onClick={() => onSelect?.(venue)}
    >
      <span className="gf-venue__title">
        <span className="gf-venue__name">{venue.name}</span>
        <span className="gf-venue__dist">· {venue.distance}</span>
      </span>
      <span className="gf-sr-only">{featureNames}</span>
      <span className="gf-access-row" aria-hidden="true">
        {venue.features.map((f) => (
          <span key={f} className="gf-access" title={ACCESS_FEATURES[f].label}>
            <Icon name={ACCESS_FEATURES[f].icon} size={22} />
          </span>
        ))}
      </span>
      {venue.matchesBoth && (
        <span className="gf-match">
          <Icon name="check" size={14} strokeWidth={3} />
          <span>Ταιριάζει και στους δύο</span>
        </span>
      )}
    </button>
  );
}
