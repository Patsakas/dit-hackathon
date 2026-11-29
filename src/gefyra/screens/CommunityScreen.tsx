import { useState } from 'react';
import { Chip } from '../components/Chip';
import { EventCard } from '../components/community/EventCard';
import { Screen } from '../components/Screen';
import { TabBar } from '../components/TabBar';
import { circles as sampleCircles, events as sampleEvents } from '../data/sample';
import type { Circle, CommunityEvent, Tab } from '../types';

export interface CommunityScreenProps {
  circles?: Circle[];
  events?: CommunityEvent[];
  onNavigate?: (tab: Tab) => void;
  onRsvp?: (event: CommunityEvent, going: boolean) => void;
  /** Εκδηλώσεις που έχει ήδη πει «Θα έρθω» (π.χ. από τη συσκευή). */
  initialGoing?: string[];
}

/** 6 · Κοινότητα — moderated circles and accessible events. */
export function CommunityScreen({
  circles = sampleCircles,
  events = sampleEvents,
  onNavigate,
  onRsvp,
  initialGoing = [],
}: CommunityScreenProps) {
  const [circleId, setCircleId] = useState(circles[0]?.id);
  const [going, setGoing] = useState<Set<string>>(() => new Set(initialGoing));
  const visible = events.filter((e) => e.circleId === circleId);

  function toggle(event: CommunityEvent) {
    const isGoing = !going.has(event.id);
    setGoing((prev) => {
      const next = new Set(prev);
      if (isGoing) next.add(event.id);
      else next.delete(event.id);
      return next;
    });
    onRsvp?.(event, isGoing);
  }

  return (
    <Screen label="Κοινότητα">
      <h1 className="gf-page-title gf-page-title--top">Κοινότητα</h1>

      <div className="gf-chips" role="group" aria-label="Κύκλοι">
        {circles.map((c) => (
          <Chip key={c.id} label={c.label} selected={c.id === circleId} onClick={() => setCircleId(c.id)} />
        ))}
      </div>

      <div className="gf-feed">
        {visible.length > 0 ? (
          visible.map((e) => <EventCard key={e.id} event={e} going={going.has(e.id)} onToggleGoing={toggle} />)
        ) : (
          <p className="gf-empty">Δεν υπάρχουν εκδηλώσεις σε αυτόν τον κύκλο ακόμα.</p>
        )}
      </div>

      <TabBar active="community" onNavigate={onNavigate} />
    </Screen>
  );
}
