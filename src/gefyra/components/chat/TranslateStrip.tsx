import { Icon } from '../Icon';

/** Thin violet strip above the composer while live translation is on. */
export function TranslateStrip({ text = 'Η Γέφυρα μεταφράζει' }: { text?: string }) {
  return (
    <div className="gf-translate-strip" role="status">
      <Icon name="sparkle" size={18} />
      <span>{text}</span>
    </div>
  );
}
