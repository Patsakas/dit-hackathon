"use client";

import { useSyncExternalStore, type ReactElement } from 'react';
import { BoundariesScreen } from '@/gefyra/screens/BoundariesScreen';
import { ChatScreen } from '@/gefyra/screens/ChatScreen';
import { CommunityScreen } from '@/gefyra/screens/CommunityScreen';
import { DiscoverScreen } from '@/gefyra/screens/DiscoverScreen';
import { GuardScreen } from '@/gefyra/screens/GuardScreen';
import { PlaceMatchScreen } from '@/gefyra/screens/PlaceMatchScreen';
import { VideoCallScreen } from '@/gefyra/screens/VideoCallScreen';
import type { Tab } from '@/gefyra/types';

/*
 * Preview shell: a tiny hash router so every screen can be opened on a phone
 * (e.g. http://<your-ip>:5173/#discover). Replace with your own router.
 */

type Route = 'discover' | 'chat' | 'video' | 'place' | 'guard' | 'boundaries' | 'community';

const TAB_ROUTES: Record<Tab, Route> = {
  discover: 'discover',
  messages: 'chat',
  community: 'community',
  profile: 'boundaries',
};

function go(route: Route | '') {
  window.location.hash = route;
}

const ROUTES: Record<Route, { title: string; render: () => ReactElement }> = {
  chat: { title: '1 · Συνομιλία με τη Γέφυρα', render: () => <ChatScreen onBack={() => go('')} /> },
  video: { title: '2 · Βιντεοκλήση με υπότιτλους', render: () => <VideoCallScreen onEnd={() => go('chat')} /> },
  place: { title: '3 · Γέφυρα Χώρου', render: () => <PlaceMatchScreen onSuggest={() => go('chat')} /> },
  guard: { title: '4 · Φύλακας', render: () => <GuardScreen onBack={() => go('')} /> },
  boundaries: { title: '5 · Τα όρια μου (18+)', render: () => <BoundariesScreen /> },
  community: {
    title: '6 · Κοινότητα',
    render: () => <CommunityScreen onNavigate={(t) => go(TAB_ROUTES[t])} />,
  },
  discover: {
    title: '7 · Γνωριμίες',
    render: () => <DiscoverScreen onNavigate={(t) => go(TAB_ROUTES[t])} />,
  },
};

function readRoute(): Route | null {
  const hash = window.location.hash.replace('#', '');
  return hash in ROUTES ? (hash as Route) : null;
}

function subscribe(onChange: () => void) {
  const handler = () => {
    onChange();
    window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', handler);
  return () => window.removeEventListener('hashchange', handler);
}

export function Preview() {
  // Το hash υπάρχει μόνο στον browser: στον server null (όχι hydration mismatch).
  const route = useSyncExternalStore(subscribe, readRoute, () => null);

  if (route) return ROUTES[route].render();

  return (
    <main className="gf-screen gf-screen--light gf-index" aria-label="Οθόνες">
      <h1 className="gf-page-title gf-page-title--top">Γέφυρα · οθόνες</h1>
      <ul className="gf-index__list">
        {(Object.keys(ROUTES) as Route[]).map((r) => (
          <li key={r}>
            <a className="gf-index__link" href={`#${r}`}>
              {ROUTES[r].title}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
