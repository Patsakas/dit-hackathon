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
import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fromPerson, themPronoun, thePerson, withPerson } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { BackIcon, LiveIcon, PlayIcon, StopIcon } from "@/components/ui/icons";
import { Avatar } from "@/components/ui/avatar";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { useSpeechQueue, type SpeechItem } from "@/components/use-speech-queue";
import { NO_NEEDS, useAccessibility, useVisualAlert } from "@/features/accessibility/provider";
import { bridge, planDelivery } from "@/features/bridge";
import { data } from "@/features/data";
import type { AccessibilityProfile, DeliveryPlan, Message, PublicProfile } from "@/lib/types";
import { Composer } from "./composer";
import { MessageItem } from "./message-item";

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
      const plan = planDelivery(message, myProfile, other, false);
      const name = other?.displayName ?? "Χρήστης";
      if (plan.announce) announce(`${name}: ${message.text}`);
      if (plan.visualAlert) visual.show(`Νέο μήνυμα ${other ? fromPerson(other) : ""}`.trim());
      if (plan.autoPlay) speech.enqueue(speechItem(message, plan));
    });
  }, [conversationId, meId]);

  // Προτάσεις AI όταν το τελευταίο μήνυμα είναι του άλλου.
  const lastIncomingId = useMemo(() => {
    const last = messages.at(-1);
    return last && last.senderId !== meId ? last.id : null;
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
      <Link href="/chat" className="target flex items-center gap-0.5 self-start rounded-lg pr-2 text-body text-accent no-underline">
        <BackIcon className="size-6" />
        Μηνύματα
      </Link>

      <div className="flex flex-col items-center gap-2 text-center">
        {other ? <Avatar name={other.displayName} className="size-16 text-title1" /> : null}
        <PageTitle className="text-title2!">Συνομιλία {other ? withPerson(other) : ""}</PageTitle>
        {other ? (
          <p className="max-w-md text-subheadline text-ink-2">
            <span className="font-semibold text-ink">Πώς επικοινωνεί:</span> {other.communicationSummary}. Γράψε ή
            μίλα όπως σε βολεύει: το UNIFY το προσαρμόζει για {themPronoun(other)}.
          </p>
        ) : null}
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <ButtonLink href={`/live/${conversationId}`} variant="accent">
            <LiveIcon className="size-5" />
            Ζωντανή συζήτηση
          </ButtonLink>
          {other ? <SafetyActions other={other} /> : null}
        </div>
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

      <Composer other={other} sendMode={prefs.sendMode} suggestions={suggestions} onSend={send} />
    </div>
  );
}

/** Αποκλεισμός / Αναφορά, με επιβεβαίωση που λέει ακριβώς τι θα γίνει (WCAG 3.3.4). */
function SafetyActions({ other }: { other: PublicProfile }) {
  const router = useRouter();
  const announce = useAnnounce();
  const [open, setOpen] = useState<"none" | "menu" | "block" | "report" | "reported">("none");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const panelId = "safety-panel";
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const prevOpen = useRef(open);

  // Κάθε βήμα αντικαθιστά τα κουμπιά του προηγούμενου, οπότε το focus θα χανόταν στην αρχή της σελίδας
  // (WCAG 2.4.3). Το πηγαίνουμε στο πρώτο στοιχείο του νέου βήματος ([data-autofocus]).
  // Εξαίρεση: όταν το μενού ανοίγει από το κουμπί «Ασφάλεια», το focus μένει εκεί (μοτίβο disclosure).
  useEffect(() => {
    const prev = prevOpen.current;
    prevOpen.current = open;
    if (open === "none" || prev === open || (prev === "none" && open === "menu")) return;
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [open]);

  // Escape κλείνει το πάνελ και γυρίζει το focus στο «Ασφάλεια».
  useEffect(() => {
    if (open === "none") return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen("none");
      setError(null);
      setReasonError(null);
      toggleRef.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function block() {
    try {
      await data.blockUser(other.id);
      announce(`Απέκλεισες ${other.displayName}.`);
      router.push("/discover");
    } catch {
      setError("Ο αποκλεισμός δεν έγινε. Δοκίμασε ξανά.");
    }
  }

  async function report() {
    if (!reason.trim()) {
      // Το λάθος δένεται με το πεδίο (aria-invalid + aria-describedby) και το focus πάει εκεί.
      setReasonError("Γράψε με λίγα λόγια τι συνέβη, για να μπορέσουμε να το ελέγξουμε.");
      reasonRef.current?.focus();
      return;
    }
    try {
      await data.reportUser(other.id, reason.trim());
      setOpen("reported");
      setReason("");
      setReasonError(null);
      setError(null);
    } catch {
      setError("Η αναφορά δεν στάλθηκε. Δοκίμασε ξανά.");
    }
  }

  return (
    <div className="contents">
      <Button
        ref={toggleRef}
        aria-expanded={open !== "none"}
        aria-controls={panelId}
        onClick={() => {
          setOpen(open === "none" ? "menu" : "none");
          setError(null);
          setReasonError(null);
        }}
      >
        Ασφάλεια
      </Button>
      {open !== "none" ? (
        <div id={panelId} ref={panelRef} className="card flex w-full flex-col gap-3 p-4 text-left">
          {open === "menu" ? (
            <div className="list-group bg-surface-2/40">
              <button
                type="button"
                data-autofocus
                className="target w-full px-4 py-3 text-left text-body text-danger"
                onClick={() => setOpen("block")}
              >
                Αποκλεισμός
              </button>
              <button type="button" className="target w-full px-4 py-3 text-left text-body text-danger" onClick={() => setOpen("report")}>
                Αναφορά
              </button>
            </div>
          ) : null}
          {open === "block" ? (
            <>
              <p tabIndex={-1} data-autofocus className="text-headline font-semibold">
                Να αποκλείσεις {thePerson(other)}; Δεν θα μπορεί να σου στέλνει μηνύματα και δεν θα
                εμφανίζεται στα Άτομα.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="danger" onClick={block}>
                  Ναι, αποκλεισμός
                </Button>
                <Button onClick={() => setOpen("menu")}>Άκυρο</Button>
              </div>
            </>
          ) : null}
          {open === "report" ? (
            <>
              <TextArea
                ref={reasonRef}
                data-autofocus
                label="Τι συνέβη;"
                hint="Η αναφορά πάει στην ομάδα ασφάλειας, όχι στον άλλον χρήστη."
                value={reason}
                error={reasonError ?? undefined}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError(null);
                }}
              />
              <div className="flex flex-wrap gap-3">
                <Button variant="danger" onClick={report}>
                  Αποστολή αναφοράς
                </Button>
                <Button onClick={() => setOpen("menu")}>Άκυρο</Button>
              </div>
            </>
          ) : null}
          {open === "reported" ? (
            <div tabIndex={-1} data-autofocus>
              <InfoNote live title="Η αναφορά στάλθηκε.">
                Θα την ελέγξουμε. Αν νιώθεις ότι κινδυνεύεις, κάλεσε το 112.
              </InfoNote>
            </div>
          ) : null}
          {error ? <ErrorNote title={error} /> : null}
        </div>
      ) : null}
    </div>
  );
}
