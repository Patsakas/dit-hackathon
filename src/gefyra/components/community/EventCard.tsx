import type { CommunityEvent } from '../../types';
import { ACCESS_FEATURES, AccessTagList } from '../AccessTag';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Photo } from '../Photo';

export interface EventCardProps {
  event: CommunityEvent;
  going?: boolean;
  onToggleGoing?: (event: CommunityEvent) => void;
}

export function EventCard({ event, going = false, onToggleGoing }: EventCardProps) {
  return (
    <article className="gf-event" aria-labelledby={`ev-${event.id}`}>
      <Photo src={event.imageUrl} alt={event.imageAlt} tone="warm" people={3} personSize={86} captionPosition="top" />
      <div className="gf-event__body">
        <div className="gf-event__heading">
          <h2 id={`ev-${event.id}`} className="gf-event__title">
            {event.title}
          </h2>
          <p className="gf-meta">
            <Icon name="calendar" size={18} />
            <span>
              {event.when}
              {event.where ? ` · ${event.where}` : ''}
            </span>
          </p>
        </div>
        <AccessTagList features={event.features} />
        {/* Το ίδιο και ως κείμενο: τα εικονίδια μόνα τους δεν αρκούν. */}
        <p className="gf-meta" style={{ fontSize: 15 }}>
          {event.features.map((f) => ACCESS_FEATURES[f].label).join(' · ')}
        </p>
        {event.unknown && (
          <p className="gf-meta" style={{ fontSize: 15 }}>
            <span style={{ fontWeight: 800 }}>Δεν ξέρουμε ακόμα:</span>&nbsp;{event.unknown}
          </p>
        )}
        <Button
          variant={going ? 'outline' : 'accent'}
          icon={going ? 'check' : undefined}
          block
          aria-pressed={going}
          onClick={() => onToggleGoing?.(event)}
        >
          {going ? 'Έρχεσαι' : 'Θα έρθω'}
        </Button>
      </div>
    </article>
  );
}
