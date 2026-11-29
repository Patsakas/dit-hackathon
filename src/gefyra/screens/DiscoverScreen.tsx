import { useRef, useState, type ReactNode } from 'react';
import { IconButton } from '../components/Button';
import { ProfileCard } from '../components/discover/ProfileCard';
import { Icon, type IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { TabBar } from '../components/TabBar';
import { profiles as sampleProfiles } from '../data/sample';
import type { Profile, SwipeDecision, Tab } from '../types';

const EXIT_MS = 240;

export interface DiscoverScreenProps {
  profiles?: Profile[];
  onDecision?: (profile: Profile, decision: SwipeDecision) => void;
  onOpenFilters?: () => void;
  onNavigate?: (tab: Tab) => void;
  /** Άνοιγμα του πλήρους προφίλ από την κάρτα. */
  onOpenProfile?: (profile: Profile) => void;
  /** Ειδοποίηση πάνω από τη στοίβα (π.χ. «Σου έκαναν like», «Κάνατε match!»). */
  banner?: ReactNode;
  /** Κείμενο όταν τελειώσουν τα προφίλ. */
  emptyText?: string;
}

const ACTIONS: Array<{ id: SwipeDecision; label: string; icon: IconName }> = [
  { id: 'pass', label: 'Πάσο', icon: 'close' },
  { id: 'like', label: 'Μου αρέσει', icon: 'heart' },
  { id: 'hello', label: 'Πες γεια', icon: 'sparkle' },
];

/** 7 · Γνωριμίες — a swipeable stack of profiles, with labelled buttons as the no-swipe alternative. */
export function DiscoverScreen({
  profiles = sampleProfiles,
  onDecision,
  onOpenFilters,
  onNavigate,
  onOpenProfile,
  banner,
  emptyText = 'Είδες όλα τα προφίλ για τώρα.',
}: DiscoverScreenProps) {
  const [index, setIndex] = useState(0);
  const [exiting, setExiting] = useState<SwipeDecision | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const current = profiles[index];
  const upcoming = profiles.slice(index + 1, index + 3);

  function decide(decision: SwipeDecision) {
    if (!current || exiting) return;
    setExiting(decision);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      onDecision?.(current, decision);
      setExiting(null);
      setIndex((i) => i + 1);
    }, EXIT_MS);
  }

  return (
    <Screen label="Γνωριμίες">
      <header className="gf-discover__head">
        <h1 className="gf-page-title">Γνωριμίες</h1>
        <IconButton label="Φίλτρα" icon="filter" variant="white" size={48} iconSize={22} onClick={onOpenFilters} />
      </header>

      {banner}

      <section className="gf-stack" aria-label="Προφίλ" aria-live="polite">
        {current ? (
          <>
            {upcoming.length > 1 && <div className="gf-stack__layer gf-stack__layer--2" aria-hidden="true" />}
            {upcoming.length > 0 && <div className="gf-stack__layer gf-stack__layer--1" aria-hidden="true" />}
            <ProfileCard
              key={current.id}
              profile={current}
              exiting={exiting}
              onSwipe={decide}
              onOpen={onOpenProfile ? () => onOpenProfile(current) : undefined}
            />
          </>
        ) : (
          <div className="gf-empty gf-empty--card">
            <Icon name="heart" size={32} />
            <p>{emptyText}</p>
          </div>
        )}
      </section>

      <div className="gf-actions">
        {ACTIONS.map((a) => (
          <button
            key={a.id}
            type="button"
            className={`gf-action gf-action--${a.id}`}
            onClick={() => decide(a.id)}
            disabled={!current}
          >
            <span className="gf-action__circle">
              <Icon name={a.icon} size={a.id === 'like' ? 32 : 26} strokeWidth={a.id === 'pass' ? 2.5 : 2} filled={a.id === 'like'} />
            </span>
            <span>{a.label}</span>
          </button>
        ))}
      </div>

      <TabBar active="discover" onNavigate={onNavigate} />
    </Screen>
  );
}
