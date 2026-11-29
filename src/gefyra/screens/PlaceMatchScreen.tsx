import { useState } from 'react';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { CityMap } from '../components/place/CityMap';
import { VenueCard } from '../components/place/VenueCard';
import { Screen } from '../components/Screen';
import { me, nikos, venues as sampleVenues } from '../data/sample';
import type { Contact, Venue } from '../types';

export interface PlaceMatchScreenProps {
  self?: Contact;
  partner?: Contact;
  venues?: Venue[];
  onSuggest?: (venue: Venue) => void;
}

/** 3 · Γέφυρα Χώρου — a place that fits both people's needs. */
export function PlaceMatchScreen({
  self = me,
  partner = nikos,
  venues = sampleVenues,
  onSuggest,
}: PlaceMatchScreenProps) {
  const [selectedId, setSelectedId] = useState(venues.find((v) => v.matchesBoth)?.id ?? venues[0]?.id);
  const selected = venues.find((v) => v.id === selectedId);

  return (
    <Screen label="Μέρος για ραντεβού">
      <header className="gf-place__head">
        <h1 className="gf-heading">Μέρος για τους δυο σας</h1>
        <div className="gf-pair">
          <Avatar initial={self.initial} tone="orange" size={40} ring label={self.name} />
          <span className="gf-pair__line" aria-hidden="true" />
          <Avatar initial={partner.initial} tone="violet" size={40} ring label={partner.name} />
        </div>
      </header>

      <CityMap venues={venues} selectedId={selectedId} />

      <div className="gf-venues" role="group" aria-label="Προτεινόμενα μέρη">
        {venues.map((v) => (
          <VenueCard key={v.id} venue={v} selected={v.id === selectedId} onSelect={(x) => setSelectedId(x.id)} />
        ))}
      </div>

      <div className="gf-footer-action">
        <Button block disabled={!selected} onClick={() => selected && onSuggest?.(selected)}>
          Πρότεινέ το στον {partner.name}
        </Button>
      </div>
    </Screen>
  );
}
