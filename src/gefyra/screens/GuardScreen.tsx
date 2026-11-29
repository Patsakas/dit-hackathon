import { useState } from 'react';
import { ChatHeader } from '../components/chat/ChatHeader';
import { Composer } from '../components/chat/Composer';
import { MessageBubble } from '../components/chat/MessageBubble';
import { GuardAlert } from '../components/guard/GuardAlert';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { scamMessage } from '../data/sample';

export interface GuardScreenProps {
  senderName?: string;
  messageText?: string;
  warning?: string;
  onReport?: () => void;
  onIgnore?: () => void;
  onBack?: () => void;
}

type GuardState = 'warning' | 'ignored' | 'reported';

/** 4 · Φύλακας — plain-language warning, one-tap report, no guardian involved. */
export function GuardScreen({
  senderName = scamMessage.sender,
  messageText = scamMessage.text,
  warning = scamMessage.warning,
  onReport,
  onIgnore,
  onBack,
}: GuardScreenProps) {
  const [state, setState] = useState<GuardState>('warning');

  return (
    <Screen label={`Συνομιλία με ${senderName}`}>
      <ChatHeader contact={{ name: senderName }} onBack={onBack} />

      <div className="gf-messages gf-messages--bottom">
        <ol className="gf-guard">
          <MessageBubble side="in" blurred={state === 'warning'} className="gf-guard__msg">
            {messageText}
          </MessageBubble>
        </ol>

        {state === 'warning' && (
          <>
            <GuardAlert
              className="gf-guard__alert"
              message={warning}
              onReport={() => {
                setState('reported');
                onReport?.();
              }}
              onIgnore={() => {
                setState('ignored');
                onIgnore?.();
              }}
            />
            <p className="gf-note">
              <Icon name="lock" size={16} />
              <span>Μόνο εσύ βλέπεις αυτή την ειδοποίηση.</span>
            </p>
          </>
        )}

        {state === 'reported' && (
          <p className="gf-note gf-note--strong" role="status">
            <Icon name="shieldCheck" size={18} />
            <span>Η αναφορά στάλθηκε. Ευχαριστούμε.</span>
          </p>
        )}
      </div>

      <Composer />
    </Screen>
  );
}
