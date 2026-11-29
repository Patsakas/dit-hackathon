import type { Venue } from '../../types';

export interface CityMapProps {
  venues: Venue[];
  selectedId?: string;
  label?: string;
}

/**
 * Flat illustrative map with one orange pin per venue.
 * Swap for a real map SDK (Mapbox, Google Maps, MapLibre) when wiring up data;
 * keep the orange pin style and the selected-pin emphasis.
 */
export function CityMap({ venues, selectedId, label = 'Χάρτης με τα προτεινόμενα μέρη' }: CityMapProps) {
  return (
    <div className="gf-map">
      <svg viewBox="0 0 358 236" role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
        <rect width="358" height="236" fill="#EAE4F8" />
        <g fill="#DDD3F3">
          <rect x="12" y="12" width="40" height="80" rx="6" />
          <rect x="72" y="12" width="64" height="80" rx="6" />
          <rect x="216" y="12" width="44" height="80" rx="6" />
          <rect x="12" y="128" width="40" height="44" rx="6" />
          <rect x="72" y="128" width="64" height="36" rx="6" />
          <rect x="166" y="128" width="96" height="30" rx="6" />
          <rect x="282" y="128" width="68" height="20" rx="6" />
          <rect x="72" y="190" width="64" height="40" rx="6" />
          <rect x="282" y="196" width="68" height="34" rx="6" />
        </g>
        <rect x="282" y="10" width="68" height="84" rx="12" fill="#D4EBDA" />
        <g stroke="#FFFFFF" fill="none">
          <path d="M0 110 H358" strokeWidth="16" />
          <path d="M152 0 V236" strokeWidth="16" />
          <path d="M-10 214 L368 160" strokeWidth="12" />
          <path d="M62 0 V236" strokeWidth="7" />
          <path d="M271 0 V236" strokeWidth="7" />
          <path d="M152 52 H271" strokeWidth="7" />
        </g>
        {venues.map((v) => {
          const selected = v.id === selectedId;
          const scale = selected ? 2 : 1.7;
          // Pin tip sits at (12, 22) in the 24-unit pin glyph.
          const tx = v.pin.x - 12 * scale;
          const ty = v.pin.y - 22 * scale;
          return (
            <g key={v.id} transform={`translate(${tx} ${ty}) scale(${scale})`}>
              <path
                d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"
                fill="#FF7A45"
                stroke="#2A1257"
                strokeWidth={selected ? 1.6 : 1.2}
              />
              <circle cx="12" cy="10" r="3" fill="#2A1257" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
