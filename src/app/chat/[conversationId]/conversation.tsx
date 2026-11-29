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
import { fromPerson, themPronoun } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { Button, ButtonLink } from "@/components/ui/button";
import { BackIcon, LiveIcon, PlaceIcon, PlayIcon, SparkleIcon, StopIcon } from "@/components/ui/icons";
import { Avatar } from "@/components/ui/avatar";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { useSpeechQueue, type SpeechItem } from "@/components/use-speech-queue";
import { NO_NEEDS, useAccessibility, useVisualAlert } from "@/features/accessibility/provider";
import { bridge, checkMessage, planDelivery } from "@/features/bridge";
import { data } from "@/features/data";
import type { AccessibilityProfile, DeliveryPlan, Message, PublicProfile } from "@/lib/types";
import { Composer } from "./composer";
import { MessageItem } from "./message-item";
import { SafetyActions } from "@/components/safety-actions";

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

  if (state === "loading")
    return (
      <p role="status" className="p-6 text-body text-ink-2">
        Φόρτωση συνομιλίας…
      </p>
    );
  if (state === "not-found" || state === "error") {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-8">
        <ErrorNote
          title={state === "not-found" ? "Δεν βρέθηκε αυτή η συνομιλία." : "Η συνομιλία δεν φορτώθηκε."}
          action={<Link href="/chat">Πίσω στα Μηνύματα</Link>}
        >
          {state === "not-found" ? "Μπορεί να έχει διαγραφεί, ή να μην είσαι μέλος της." : "Έλεγξε τη σύνδεσή σου."}
        </ErrorNote>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-4 sm:py-6">
      {/* Κεφαλίδα συνομιλίας («Γέφυρα»): Πίσω · avatar · όνομα · πώς επικοινωνεί. */}
      <header className="flex items-center gap-3">
        <Link
          href="/chat"
          className="target grid shrink-0 place-items-center rounded-full text-accent no-underline hover:bg-tint"
        >
          <BackIcon className="size-7" />
          <span className="sr-only">Πίσω στα Μηνύματα</span>
        </Link>
        {other ? <Avatar name={other.displayName} tone="primary" className="size-13 text-title2" /> : null}
        <div className="flex min-w-0 flex-col">
          <PageTitle className="text-title2! leading-tight">
            <span className="sr-only">Συνομιλία με </span>
            {other?.displayName ?? "Συνομιλία"}
          </PageTitle>
          {other ? (
            <p className="text-subheadline font-medium text-ink-2">
              <span className="sr-only">Πώς επικοινωνεί: </span>
              {other.communicationSummary}
            </p>
          ) : null}
        </div>
      </header>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/live/${conversationId}`} variant="accent" className="rounded-full">
          <LiveIcon className="size-5" />
          Ζωντανή συζήτηση
        </ButtonLink>
        {other ? (
          <ButtonLink href={`/places?with=${encodeURIComponent(other.id)}`} variant="accent" className="rounded-full">
            <PlaceIcon className="size-5" />
            Μέρος για τους δυο σας
          </ButtonLink>
        ) : null}
        {other ? <SafetyActions other={other} /> : null}
      </div>

      {speech.speakingId ? (
        <div className="card flex items-center justify-between gap-3 rounded-full py-1.5 pr-1.5 pl-5">
          <p className="flex items-center gap-2 text-subheadline font-semibold">
            <PlayIcon className="size-4 text-accent" />
            Εκφώνηση μηνύματος…
          </p>
          <Button variant="secondary" onClick={speech.stop} className="rounded-full py-1.5 text-subheadline">
            <StopIcon className="size-4" />
            Σταμάτα
          </Button>
        </div>
      ) : null}

      <section aria-labelledby="messages-title" className="flex flex-1 flex-col gap-3">
        <h2 id="messages-title" className="sr-only">
          Μηνύματα
        </h2>
        {messages.length === 0 ? (
          <InfoNote title="Δεν υπάρχουν μηνύματα ακόμα.">Γράψε ή μίλα για να ξεκινήσεις τη συζήτηση.</InfoNote>
        ) : (
          <ol className="flex flex-col gap-2">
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

      {/* «Το UNIFY προσαρμόζει»: στατικό κείμενο (όχι live region), λέει τι κάνει η εφαρμογή. */}
      {other ? (
        <p className="flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-center text-subheadline font-bold text-on-primary">
          <SparkleIcon className="size-5" />
          Το UNIFY προσαρμόζει όσα γράφεις ή λες, για {themPronoun(other)}
        </p>
      ) : null}

      <Composer
        other={other}
        sendMode={prefs.sendMode}
        suggestions={suggestions}
        initialDraft={initialDraft}
        onSend={send}
      />
    </div>
  );
}
