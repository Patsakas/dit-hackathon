"use client";

/**
 * Η συνομιλία. Εδώ το frontend ΕΚΤΕΛΕΙ το συμβόλαιο επικοινωνίας (docs/communication-contract.md):
 * για κάθε εισερχόμενο μήνυμα, `planDelivery(μήνυμα, ΔΙΚΟ ΜΟΥ προφίλ, αποστολέας)` →
 *   announce     → aria-live (μόνο αν ΔΕΝ θα εκφωνηθεί ήδη αυτόματα)
 *   visualAlert  → οπτική ειδοποίηση
 *   autoPlay     → ουρά εκφώνησης (αρχική ηχογράφηση ή TTS με τη φωνή του αποστολέα)
 *   isTranscript → ετικέτα «Μεταγραφή φωνής», easyRead → απλοποίηση (MessageItem)
 * Δεν υπάρχει κώδικας «ανά ζευγάρι»: όλα εξαρτώνται από το δικό μου προφίλ.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fromPerson, themPronoun, withPerson } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { useSpeechQueue, type SpeechItem } from "@/components/use-speech-queue";
import { NO_NEEDS, useAccessibility, useVisualAlert } from "@/features/accessibility/provider";
import { bridge, checkMessage, planDelivery } from "@/features/bridge";
import { data, listPhotos } from "@/features/data";
import type { AccessibilityProfile, DeliveryPlan, Message, PublicProfile } from "@/lib/types";
import { Composer } from "./composer";
import { MessageItem } from "./message-item";
import { SafetyActions } from "@/components/safety-actions";
import { Avatar as KitAvatar } from "@/gefyra/components/Avatar";
import { Button as KitButton } from "@/gefyra/components/Button";
import { Icon } from "@/gefyra/components/Icon";
import { Screen } from "@/gefyra/components/Screen";
import { TranslateStrip } from "@/gefyra/components/chat/TranslateStrip";
import { SignPanel } from "@/app/(app)/live/[conversationId]/SignPanel";

function speechItem(message: Message, plan: DeliveryPlan): SpeechItem {
  return {
    id: message.id,
    text: message.text,
    voiceId: plan.voiceId,
    url: plan.audioSource === "original" ? message.audioUrl : undefined,
  };
}

export function Conversation({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = use(params);
  const searchParams = useSearchParams();
  const { user, profile, prefs } = useAccessibility();
  const announce = useAnnounce();
  const visual = useVisualAlert();
  const speech = useSpeechQueue();

  const [state, setState] = useState<"loading" | "ready" | "not-found" | "error">("loading");
  const [other, setOther] = useState<PublicProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replies, setReplies] = useState<{ forId: string; texts: string[] } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const meId = user?.id ?? "";
  const [signOpen, setSignOpen] = useState(false);
  const [otherPhoto, setOtherPhoto] = useState<string | undefined>(undefined);
  // `?draft=` (π.χ. «Πρότεινέ το» από τους Χώρους): μπαίνει στο πεδίο, ΔΕΝ στέλνεται.
  // (Το Conversation είναι ήδη μέσα σε <Suspense>, όπως θέλει το useSearchParams.)
  const [initialDraft] = useState<string | null>(() => searchParams.get("draft")?.slice(0, 500) ?? null);
  const router = useRouter();
  useEffect(() => {
    if (initialDraft) router.replace(`/chat/${encodeURIComponent(conversationId)}`, { scroll: false }); // όχι ξανά μετά από ανανέωση
  }, [initialDraft, router, conversationId]);

  // Το ΔΙΚΟ μου προφίλ (αν δεν έχω κάνει onboarding: οι ουδέτερες ρυθμίσεις).
  const myProfile = useMemo<AccessibilityProfile>(
    () => profile ?? { userId: meId, needs: NO_NEEDS, prefs },
    [profile, meId, prefs],
  );

  // Τα callbacks του realtime διαβάζουν πάντα τις τρέχουσες τιμές.
  const live = useRef({ myProfile, other, announce, visual, speech });
  useEffect(() => {
    live.current = { myProfile, other, announce, visual, speech };
  });

  // Φόρτωση: συνομιλία, ο άλλος, ιστορικό (χωρίς αυτόματη εκφώνηση του ιστορικού).
  useEffect(() => {
    if (!meId) return;
    let alive = true;
    (async () => {
      try {
        const conversation = (await data.listConversations()).find((c) => c.id === conversationId);
        if (!conversation) {
          if (alive) setState("not-found");
          return;
        }
        const otherId = conversation.memberIds.find((id) => id !== meId);
        const [otherProfile, history] = await Promise.all([
          otherId ? data.getProfile(otherId) : Promise.resolve(null),
          data.listMessages(conversationId),
        ]);
        if (!alive) return;
        setOther(otherProfile);
        setMessages(history);
        setState("ready");
      } catch {
        if (alive) setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [conversationId, meId]);

  // Realtime: νέα μηνύματα → εκτέλεση του DeliveryPlan.
  useEffect(() => {
    if (!meId) return;
    return data.subscribeToMessages(conversationId, (message) => {
      setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      if (message.senderId === meId) return;

      const { myProfile, other, announce, visual, speech } = live.current;
      const name = other?.displayName ?? "Χρήστης";
      // Φύλακας: το ύποπτο μήνυμα ΔΕΝ εκφωνείται ούτε ανακοινώνεται. Ανακοινώνεται η προειδοποίηση.
      const guard = checkMessage(message.text);
      if (guard) {
        announce(`Φύλακας: νέο μήνυμα από ${name}. ${guard.warning} Το μήνυμα είναι κρυμμένο.`);
        visual.show("Φύλακας: προειδοποίηση για νέο μήνυμα");
        return;
      }
      const plan = planDelivery(message, myProfile, other, false);
      if (plan.announce) announce(`${name}: ${message.text}`);
      if (plan.visualAlert) visual.show(`Νέο μήνυμα ${other ? fromPerson(other) : ""}`.trim());
      if (plan.autoPlay) speech.enqueue(speechItem(message, plan));
    });
  }, [conversationId, meId]);

  // Προτάσεις AI όταν το τελευταίο μήνυμα είναι του άλλου.
  // (Όχι σε μήνυμα που σημείωσε ο Φύλακας: καμία πρόταση τύπου «Εντάξει, στέλνω».)
  const lastIncomingId = useMemo(() => {
    const last = messages.at(-1);
    return last && last.senderId !== meId && !checkMessage(last.text) ? last.id : null;
  }, [messages, meId]);
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  });

  useEffect(() => {
    if (!prefs.smartReplies || !lastIncomingId) return;
    let alive = true;
    bridge
      .suggestReplies(messagesRef.current, meId)
      .then((texts) => alive && setReplies({ forId: lastIncomingId, texts: texts.slice(0, 3) }))
      .catch(() => {
        // Χωρίς προτάσεις: ο χρήστης γράφει ή μιλάει κανονικά.
      });
    return () => {
      alive = false;
    };
  }, [lastIncomingId, prefs.smartReplies, meId]);

  // Οι προτάσεις ισχύουν μόνο για το τελευταίο μήνυμα του άλλου (μετά την απάντησή μου, χάνονται).
  const suggestions = prefs.smartReplies && replies && replies.forId === lastIncomingId ? replies.texts : [];

  // Το νεότερο μήνυμα στο οπτικό πεδίο (χωρίς να μετακινείται το focus).
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: prefs.reduceMotion ? "auto" : "smooth" });
  }, [messages.length, prefs.reduceMotion]);

  const send = useCallback(
    async (text: string, kind: "text" | "voice", audio?: Blob): Promise<string | null> => {
      try {
        const audioUrl =
          kind === "voice" && audio
            ? await data.uploadVoiceNote(conversationId, audio).catch(() => undefined) // το κείμενο αρκεί
            : undefined;
        const sent = await data.sendMessage({ conversationId, kind, text, audioUrl });
        setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
        announce("Στάλθηκε.");
        return null;
      } catch {
        return "Το μήνυμα δεν στάλθηκε. Έλεγξε τη σύνδεσή σου και πάτα ξανά «Αποστολή». Το κείμενο δεν χάθηκε.";
      }
    },
    [conversationId, announce],
  );

  // Η φωτογραφία του άλλου στην κεφαλίδα (αν επιτρέπεται να τη δω).
  const otherId = other?.id;
  useEffect(() => {
    if (!otherId) return;
    let alive = true;
    listPhotos([otherId])
      .then((photos) => {
        if (alive) setOtherPhoto(photos[otherId]?.[0]?.url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [otherId]);

  if (state === "loading")
    return (
      <Screen label="Συνομιλία">
        <p role="status" className="gf-empty">
          Φόρτωση συνομιλίας…
        </p>
      </Screen>
    );
  if (state === "not-found" || state === "error") {
    return (
      <Screen label="Συνομιλία">
        <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 20 }}>
          <p className="gf-note gf-note--strong" role="alert">
            {state === "not-found"
              ? "Δεν βρέθηκε αυτή η συνομιλία. Μπορεί να έχει διαγραφεί, ή να μην είσαι μέλος της."
              : "Η συνομιλία δεν φορτώθηκε. Έλεγξε τη σύνδεσή σου."}
          </p>
          <Link href="/chat" className="gf-btn gf-btn--outline gf-btn--md" style={{ textDecoration: "none" }}>
            Πίσω στα Μηνύματα
          </Link>
        </div>
      </Screen>
    );
  }

  return (
    <Screen label={`Συνομιλία με ${other?.displayName ?? ""}`}>
      {/* Κεφαλίδα του UI kit (ChatHeader): Πίσω · avatar · όνομα · πώς επικοινωνεί · βιντεοκλήση. */}
      <header className="gf-chat-header">
        <Link
          href="/chat"
          className="gf-icon-btn gf-icon-btn--ghost"
          style={{ "--size": "44px" } as React.CSSProperties}
          aria-label="Πίσω στα Μηνύματα"
        >
          <Icon name="back" size={26} />
        </Link>
        <KitAvatar initial={other?.displayName.charAt(0)} src={otherPhoto} size={48} />
        <div className="gf-chat-header__text">
          <h1 className="gf-chat-header__name">
            <span className="gf-sr-only">Συνομιλία με </span>
            {other?.displayName ?? "Συνομιλία"}
          </h1>
          {other ? (
            <p className="gf-chat-header__sub">
              <span className="gf-sr-only">Πώς επικοινωνεί: </span>
              {other.communicationSummary}
            </p>
          ) : null}
        </div>
        <Link
          href={`/call/${conversationId}`}
          className="gf-icon-btn gf-icon-btn--violet"
          style={{ "--size": "48px", marginLeft: "auto" } as React.CSSProperties}
          aria-label={other ? `Βιντεοκλήση ${withPerson(other)}` : "Βιντεοκλήση"}
        >
          <Icon name="video" size={22} />
        </Link>
      </header>

      <div className="gf-chips" style={{ paddingTop: 12, flexWrap: "wrap" }}>
        {other ? (
          <Link
            href={`/places?with=${encodeURIComponent(other.id)}`}
            className="gf-chip"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
          >
            <Icon name="bulb" size={18} />
            Μέρος για τους δυο σας
          </Link>
        ) : null}
        {other && user && other.age >= 18 && user.age >= 18 ? (
          <Link
            href={`/romance/${conversationId}`}
            className="gf-chip"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
          >
            <Icon name="heart" size={18} />
            Έρωτας · 18+
          </Link>
        ) : null}
        {other ? <SafetyActions other={other} /> : null}
      </div>

      {speech.speakingId ? (
        <p className="gf-note gf-note--strong" style={{ margin: "12px 16px 0", justifyContent: "space-between" }}>
          <span>Εκφώνηση μηνύματος…</span>
          <KitButton variant="outline" size="md" icon="stop" onClick={speech.stop}>
            Σταμάτα
          </KitButton>
        </p>
      ) : null}

      <section aria-labelledby="messages-title" style={{ display: "flex", flex: 1, flexDirection: "column" }}>
        <h2 id="messages-title" className="gf-sr-only">
          Μηνύματα
        </h2>
        {messages.length === 0 ? (
          <p className="gf-empty">Δεν υπάρχουν μηνύματα ακόμα. Γράψε, μίλα ή κάνε νοήματα για να ξεκινήσεις.</p>
        ) : (
          <ol className="gf-messages">
            {messages.map((message) => {
              const isOwn = message.senderId === meId;
              const plan = planDelivery(message, myProfile, isOwn ? user : other, isOwn);
              return (
                <MessageItem
                  key={message.id}
                  message={message}
                  isOwn={isOwn}
                  sender={isOwn ? user : other}
                  plan={plan}
                  speaking={speech.speakingId === message.id}
                  onPlay={() => speech.playNow(speechItem(message, plan))}
                  onStop={speech.stop}
                />
              );
            })}
          </ol>
        )}
        <div ref={endRef} />
      </section>

      {signOpen ? (
        <section
          aria-label="Νοηματική"
          style={{ background: "var(--gf-white)", borderTop: "1px solid var(--gf-border)", padding: 16 }}
        >
          <SignPanel
            large={false}
            previous={messages.filter((m) => m.senderId !== meId).at(-1)?.text}
            onPartial={() => {}}
            onSend={async (text) => {
              const failure = await send(text, "text");
              if (!failure) setSignOpen(false);
            }}
          />
        </section>
      ) : null}

      {/* «Το UNIFY προσαρμόζει» (TranslateStrip του kit): στατικό κείμενο, λέει τι κάνει η εφαρμογή. */}
      {other ? <TranslateStrip text={`Το UNIFY προσαρμόζει όσα γράφεις ή λες, για ${themPronoun(other)}`} /> : null}

      <Composer
        other={other}
        sendMode={prefs.sendMode}
        suggestions={suggestions}
        initialDraft={initialDraft}
        onSend={send}
        signOpen={signOpen}
        onSign={() => setSignOpen((open) => !open)}
      />
    </Screen>
  );
}
