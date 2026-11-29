import type { Tab } from '../types';
import { Icon, type IconName } from './Icon';

const TABS: Array<{ id: Tab; label: string; icon: IconName }> = [
  { id: 'discover', label: 'Γνωριμίες', icon: 'heart' },
  { id: 'messages', label: 'Μηνύματα', icon: 'message' },
  { id: 'community', label: 'Κοινότητα', icon: 'users' },
  { id: 'profile', label: 'Προφίλ', icon: 'user' },
];

export interface TabBarProps {
  active: Tab;
  onNavigate?: (tab: Tab) => void;
}

export function TabBar({ active, onNavigate }: TabBarProps) {
  return (
    <nav className="gf-tabbar" aria-label="Κύρια πλοήγηση">
      {TABS.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            className="gf-tab"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onNavigate?.(tab.id)}
          >
            <Icon name={tab.icon} size={24} strokeWidth={isActive ? 2.25 : 2} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
