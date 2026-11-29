import { useId, useState, type FormEvent } from 'react';
import { IconButton } from '../Button';
import { Icon } from '../Icon';

export interface ComposerProps {
  onSend?: (text: string) => void;
  onMic?: () => void;
  /** Shows the "Νοηματική" button (camera-based sign input). */
  onSign?: () => void;
  placeholder?: string;
}

/**
 * Message input. Empty → large orange mic button; with text → send button.
 * Every way of talking is one tap away: type, speak, or sign.
 */
export function Composer({ onSend, onMic, onSign, placeholder = 'Γράψε…' }: ComposerProps) {
  const [text, setText] = useState('');
  const inputId = useId();
  const hasText = text.trim().length > 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!hasText) return;
    onSend?.(text.trim());
    setText('');
  }

  return (
    <form className="gf-composer" onSubmit={submit}>
      <label htmlFor={inputId} className="gf-sr-only">
        Μήνυμα
      </label>
      <input
        id={inputId}
        className="gf-input"
        type="text"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoComplete="off"
        enterKeyHint="send"
      />
      {onSign && (
        <button type="button" className="gf-sign-btn" onClick={onSign}>
          <Icon name="hand" size={24} />
          <span>Νοηματική</span>
        </button>
      )}
      {hasText ? (
        <IconButton type="submit" label="Αποστολή" icon="send" variant="violet" size={64} iconSize={26} />
      ) : (
        <IconButton label="Μίλα" icon="mic" variant="accent" size={64} iconSize={28} onClick={onMic} />
      )}
    </form>
  );
}
