import { useId } from 'react';
import { cx } from '../../lib/utils';
import { Button } from '../Button';
import { Icon } from '../Icon';

export interface GuardAlertProps {
  /** Plain-language explanation of the risk. */
  message: string;
  onReport?: () => void;
  onIgnore?: () => void;
  className?: string;
}

/** Φύλακας: a private, plain-language warning with a one-tap report. No guardian is notified. */
export function GuardAlert({ message, onReport, onIgnore, className }: GuardAlertProps) {
  const titleId = useId();
  return (
    <section className={cx('gf-alert', className)} role="alert" aria-labelledby={titleId}>
      <div className="gf-alert__head">
        <span className="gf-alert__icon">
          <Icon name="shieldAlert" size={26} />
        </span>
        <h2 id={titleId} className="gf-alert__title">
          Φύλακας
        </h2>
      </div>
      <p className="gf-alert__text">{message}</p>
      <div className="gf-alert__actions">
        <Button variant="accent" icon="flag" onClick={onReport}>
          Αναφορά
        </Button>
        <Button variant="outline" onClick={onIgnore}>
          Αγνόησε
        </Button>
      </div>
    </section>
  );
}
