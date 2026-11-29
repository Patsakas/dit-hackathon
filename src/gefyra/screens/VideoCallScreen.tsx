import { useState, type ReactNode } from 'react';
import { IconButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Photo } from '../components/Photo';
import { Screen } from '../components/Screen';
import { TRANSLATION_LABELS } from '../components/chat/MessageBubble';
import type { TranslationMode } from '../types';

export interface VideoCallScreenProps {
  contactName?: string;
  /** Elapsed time, e.g. "02:14". */
  duration?: string;
  /** Latest live caption. */
  caption?: string;
  captionVia?: TranslationMode;
  /** The remote <video> element. Without it a placeholder is shown. */
  remoteVideo?: ReactNode;
  /** Your own camera preview. */
  selfVideo?: ReactNode;
  initialCaptionsOn?: boolean;
  onEnd?: () => void;
  onToggleMic?: (on: boolean) => void;
  onToggleCamera?: (on: boolean) => void;
  onToggleCaptions?: (on: boolean) => void;
  /** Κείμενο κατάστασης στη θέση του «Σε κλήση · 02:14» (π.χ. «Περιμένουμε τη Μαρία…»). */
  statusText?: string;
  /** Επιπλέον κουμπιά στη μπάρα (π.χ. Νοηματική, QR). */
  extraControls?: ReactNode;
  /** Περιεχόμενο πάνω από το βίντεο (π.χ. QR για δεύτερη συσκευή, πάνελ νοηματικής). */
  children?: ReactNode;
}

/** 2 · Βιντεοκλήση με ζωντανούς υπότιτλους — sign language voiced and captioned in the call. */
export function VideoCallScreen({
  contactName = 'Νίκος',
  duration = '02:14',
  caption = 'Σάββατο στις πέντε. Κανονίσαμε!',
  captionVia = 'sign-to-voice',
  remoteVideo,
  selfVideo,
  initialCaptionsOn = true,
  onEnd,
  onToggleMic,
  onToggleCamera,
  onToggleCaptions,
  statusText,
  extraControls,
  children,
}: VideoCallScreenProps) {
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [ccOn, setCcOn] = useState(initialCaptionsOn);
  const via = TRANSLATION_LABELS[captionVia];

  return (
    <Screen theme="dark" fixedHeight label={`Βιντεοκλήση με ${contactName}`}>
      <div className="gf-call">
        <div className="gf-call__remote">
          {remoteVideo ?? (
            <Photo alt={`Βίντεο: ${contactName} · νοηματική`} tone="dusk" people={1} personSize={280} />
          )}
        </div>

        <p className="gf-call__status">
          <span className="gf-live-dot" aria-hidden="true" />
          <span>{statusText ?? `Σε κλήση · ${duration}`}</span>
        </p>

        {extraControls ? <div className="gf-call__extras">{extraControls}</div> : null}

        <div className="gf-call__self">
          {camOn ? (
            selfVideo ?? <Photo alt="Η κάμερά σου" tone="self" people={1} personSize={68} showCaption={false} />
          ) : (
            <span className="gf-call__self-off">
              <Icon name="videoOff" size={28} label="Η κάμερα είναι κλειστή" />
            </span>
          )}
          <span className="gf-call__self-label">Εσύ</span>
        </div>

        {ccOn && (
          <div className="gf-call__captions">
            <span className="gf-badge">
              <Icon name="sparkle" size={16} />
              <span>{via.text}</span>
            </span>
            <p className="gf-caption" aria-live="polite">
              {caption}
            </p>
          </div>
        )}

        <div className="gf-call__controls">
          <IconButton
            label={micOn ? 'Κλείσε το μικρόφωνο' : 'Άνοιξε το μικρόφωνο'}
            icon={micOn ? 'mic' : 'micOff'}
            variant="glass"
            size={64}
            aria-pressed={!micOn}
            onClick={() => {
              setMicOn(!micOn);
              onToggleMic?.(!micOn);
            }}
          />
          <IconButton
            label={camOn ? 'Κλείσε την κάμερα' : 'Άνοιξε την κάμερα'}
            icon={camOn ? 'video' : 'videoOff'}
            variant="glass"
            size={64}
            aria-pressed={!camOn}
            onClick={() => {
              setCamOn(!camOn);
              onToggleCamera?.(!camOn);
            }}
          />
          <IconButton
            label="Υπότιτλοι"
            text="CC"
            variant={ccOn ? 'accent' : 'glass'}
            size={64}
            aria-pressed={ccOn}
            onClick={() => {
              setCcOn(!ccOn);
              onToggleCaptions?.(!ccOn);
            }}
          />
          <IconButton label="Τερματισμός κλήσης" icon="phoneEnd" variant="danger" size={64} onClick={onEnd} />
        </div>
        {children}
      </div>
    </Screen>
  );
}
