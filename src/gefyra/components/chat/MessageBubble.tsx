import type { ReactNode } from 'react';
import { cx } from '../../lib/utils';
import type { TranslationMode } from '../../types';
import { Icon } from '../Icon';

export const TRANSLATION_LABELS: Record<TranslationMode, { icon: 'hand' | 'mic'; text: string }> = {
  'sign-to-voice': { icon: 'hand', text: 'Νοηματική → φωνή' },
  'voice-to-text': { icon: 'mic', text: 'Φωνή → κείμενο' },
};

export interface MessageBubbleProps {
  side: 'in' | 'out';
  children: ReactNode;
  /** Shows how Γέφυρα translated the message. */
  via?: TranslationMode;
  /** Blurs the text (used behind a Φύλακας warning). */
  blurred?: boolean;
  /** Rendered under the bubble, e.g. the "Πες το απλά" button. */
  action?: ReactNode;
  className?: string;
}

export function MessageBubble({ side, children, via, blurred = false, action, className }: MessageBubbleProps) {
  const translation = via ? TRANSLATION_LABELS[via] : null;
  return (
    <li className={cx('gf-msg', `gf-msg--${side}`, className)}>
      <div className={cx('gf-bubble', blurred && 'gf-bubble--blurred')} aria-hidden={blurred || undefined}>
        <p className="gf-bubble__text">{children}</p>
        {translation && (
          <p className="gf-bubble__via">
            <Icon name={translation.icon} size={16} />
            <span>{translation.text}</span>
          </p>
        )}
      </div>
      {action}
    </li>
  );
}
