import { useState } from 'react';
import { Button } from '../components/Button';
import { ChatHeader } from '../components/chat/ChatHeader';
import { Composer } from '../components/chat/Composer';
import { MessageBubble } from '../components/chat/MessageBubble';
import { TranslateStrip } from '../components/chat/TranslateStrip';
import { Screen } from '../components/Screen';
import { chatMessages, nikos } from '../data/sample';
import type { ChatMessage, Contact } from '../types';

export interface ChatScreenProps {
  contact?: Contact;
  messages?: ChatMessage[];
  /** Live translation running (shows the violet strip). */
  translating?: boolean;
  onBack?: () => void;
  onSend?: (text: string) => void;
  onMic?: () => void;
  onSign?: () => void;
}

/** 1 · Συνομιλία με τη Γέφυρα — everyone talks their own way. */
export function ChatScreen({
  contact = nikos,
  messages = chatMessages,
  translating = true,
  onBack,
  onSend,
  onMic,
  onSign,
}: ChatScreenProps) {
  const [simplified, setSimplified] = useState<Set<string>>(new Set());

  function toggleSimple(id: string) {
    setSimplified((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Screen label={`Συνομιλία με ${contact.name}`}>
      <ChatHeader contact={contact} onBack={onBack} />

      <ol className="gf-messages" aria-live="polite">
        {messages.map((m) => {
          const isSimple = simplified.has(m.id);
          return (
            <MessageBubble
              key={m.id}
              side={m.side}
              via={m.via}
              action={
                m.simpleText ? (
                  <Button
                    variant="outline"
                    size="md"
                    icon="simplify"
                    aria-pressed={isSimple}
                    onClick={() => toggleSimple(m.id)}
                  >
                    {isSimple ? 'Δείξε το αρχικό' : 'Πες το απλά'}
                  </Button>
                ) : undefined
              }
            >
              {isSimple && m.simpleText ? m.simpleText : m.text}
            </MessageBubble>
          );
        })}
      </ol>

      {translating && <TranslateStrip />}
      <Composer onSend={onSend} onMic={onMic} onSign={onSign ?? (() => undefined)} />
    </Screen>
  );
}
