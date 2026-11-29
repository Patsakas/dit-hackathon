import type { AccessFeature } from '../types';
import { Icon, type IconName } from './Icon';

export const ACCESS_FEATURES: Record<AccessFeature, { icon: IconName; label: string }> = {
  ramp: { icon: 'wheelchair', label: 'Ράμπα στην είσοδο' },
  light: { icon: 'bulb', label: 'Καλός φωτισμός' },
  guideDog: { icon: 'dog', label: 'Φιλικό σε σκύλο-οδηγό' },
  quiet: { icon: 'quiet', label: 'Ήσυχος χώρος' },
  signLanguage: { icon: 'hand', label: 'Διερμηνεία νοηματικής' },
  captions: { icon: 'captions', label: 'Υπότιτλοι' },
  toilet: { icon: 'wheelchair', label: 'Προσβάσιμη τουαλέτα' },
  braille: { icon: 'hand', label: 'Απτική σήμανση ή braille' },
  space: { icon: 'wheelchair', label: 'Άνετος χώρος για αμαξίδιο' },
};

/** Square icon tile for one accessibility feature. The label is the accessible name and the tooltip. */
export function AccessTag({ feature }: { feature: AccessFeature }) {
  const { icon, label } = ACCESS_FEATURES[feature];
  return (
    <li className="gf-access" title={label}>
      <Icon name={icon} size={22} label={label} />
    </li>
  );
}

export function AccessTagList({ features, label = 'Προσβασιμότητα' }: { features: AccessFeature[]; label?: string }) {
  return (
    <ul className="gf-access-row" aria-label={label}>
      {features.map((f) => (
        <AccessTag key={f} feature={f} />
      ))}
    </ul>
  );
}
