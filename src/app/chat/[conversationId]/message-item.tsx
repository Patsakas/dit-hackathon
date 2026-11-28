"use client";

/**
 * Ένα μήνυμα, σε φούσκα του σχεδίου «Γέφυρα», όπως το ορίζει το DeliveryPlan (docs/communication-contract.md §10).
 * Σειρά ανάγνωσης: αποστολέας → κείμενο → πώς μεταφράστηκε («Φωνή → κείμενο») → ώρα → ενέργειες.
 * Το κείμενο υπάρχει ΠΑΝΤΑ· ο ήχος είναι επιπλέον.
 *
 * «Πες το απλά»: σε κάθε εισερχόμενο μήνυμα, για όλους (όχι μόνο με Εύκολη Ανάγνωση). Απλοποίηση από AI
 * με ετικέτα, και το αρχικό ένα πάτημα μακριά (κανόνες §5.5). Με `easyRead` γίνεται αυτόματα.
 */

import { useEffect, useMemo, useState } from "react";
import { formatTime } from "@/components/greek";
import { Button } from "@/components/ui/button";
import {
  FlagIcon,
  LinesIcon,
  LockIcon,
  MicIcon,
  PlayIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparkleIcon,
  StopIcon,
} from "@/components/ui/icons";
import { bridge, checkMessage } from "@/features/bridge";
import { data } from "@/features/data";
import type { DeliveryPlan, Message, PublicProfile } from "@/lib/types";

type Props = {
  message: Message;
  isOwn: boolean;
  sender: PublicProfile | null;
  plan: DeliveryPlan;
  speaking: boolean;
  onPlay(): void;
  onStop(): void;
};

/** Πώς έφτασε το μήνυμα, όπως η ετικέτα κάτω από τη φούσκα στο σχέδιο. */
function modeTag(message: Message, plan: DeliveryPlan) {
  if (plan.isTranscript) return { Icon: MicIcon, label: "Φωνή → κείμενο" };
  return null;
}

export function MessageItem({ message, isOwn, sender, plan, speaking, onPlay, onStop }: Props) {
  const [simple, setSimple] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [simplifying, setSimplifying] = useState(false);
  const [simplifyNote, setSimplifyNote] = useState<string | null>(null);
  // Φύλακας: μόνο για εισερχόμενα, μόνο σε αυτή τη συσκευή.
  const guard = useMemo(() => (isOwn ? null : checkMessage(message.text)), [isOwn, message.text]);
  const [guardState, setGuardState] = useState<"alert" | "reporting" | "reported" | "ignored">("alert");
  const [guardError, setGuardError] = useState<string | null>(null);
  const guarded = guard !== null && guardState !== "ignored";

  async function report() {
    if (!guard) return;
    setGuardError(null);
    setGuardState("reporting");
    try {
      await data.reportUser(message.senderId, `Φύλακας (${guard.reason}): «${message.text.slice(0, 500)}»`);
      setGuardState("reported");
    } catch {
      setGuardState("alert");
      setGuardError("Η αναφορά δεν στάλθηκε. Έλεγξε τη σύνδεσή σου και πάτα ξανά «Αναφορά».");
    }
  }

  // Εύκολη Ανάγνωση: απλοποίηση από AI αυτόματα, με το πρωτότυπο ένα πάτημα μακριά.
  useEffect(() => {
    if (!plan.easyRead) return;
    let alive = true;
    bridge
      .simplify(message.text)
      .then((text) => {
        const t = text.trim();
        if (alive && t && t !== message.text.trim()) setSimple(t);
      })
      .catch(() => {
        // Αν αποτύχει: μένει το πρωτότυπο.
      });
    return () => {
      alive = false;
    };
  }, [plan.easyRead, message.text]);

  async function sayItSimply() {
    setSimplifyNote(null);
    if (simple !== null) {
      setShowOriginal(false);
      return;
    }
    setSimplifying(true);
    try {
      const t = (await bridge.simplify(message.text)).trim();
      if (t && t !== message.text.trim()) {
        setSimple(t);
        setShowOriginal(false);
      } else {
        setSimplifyNote("Το μήνυμα είναι ήδη απλό.");
      }
    } catch {
      setSimplifyNote("Η απλοποίηση δεν έγινε. Πάτα ξανά «Πες το απλά».");
    } finally {
      setSimplifying(false);
    }
  }

  const time = formatTime(message.createdAt);
  const showSimple = simple !== null && !showOriginal;
  const tag = modeTag(message, plan);

  return (
    <li
      className={`flex flex-col gap-1 ${guarded ? "w-full max-w-[34rem]" : "max-w-[min(34rem,85%)]"} ${isOwn ? "items-end self-end" : "items-start self-start"}`}
    >
      <p className="px-3 text-caption font-semibold text-ink-2">{isOwn ? "Εσύ" : (sender?.displayName ?? "Χρήστης")}</p>
      {guarded && guard ? (
        <div className="flex w-full flex-col gap-3">
          {/* Το μήνυμα θολωμένο οπτικά, και κρυμμένο από τον screen reader μέχρι το «Αγνόησε». */}
          <p
            aria-hidden="true"
            className="select-none rounded-3xl rounded-bl-md bg-surface-2 px-4 py-3 text-body blur-[6px]"
          >
            {message.text.slice(0, 60)}
          </p>
          <section
            aria-labelledby={`guard-${message.id}`}
            className="card flex flex-col gap-3 rounded-3xl p-4 shadow-[var(--shadow-card)]"
          >
            <h3 id={`guard-${message.id}`} className="flex items-center gap-2 text-title3 font-extrabold">
              <span className="grid size-11 place-items-center rounded-full bg-tint text-accent">
                {guardState === "reported" ? (
                  <ShieldCheckIcon className="size-6" />
                ) : (
                  <ShieldAlertIcon className="size-6" />
                )}
              </span>
              {guardState === "reported" ? "Έγινε αναφορά" : "Φύλακας"}
            </h3>
            {guardState === "reported" ? (
              <p role="status" className="text-body">
                Ευχαριστούμε. Η ομάδα θα το ελέγξει. Αν θέλεις να μη σου ξαναγράψει, πάτα «Ασφάλεια» πάνω πάνω και
                «Αποκλεισμός».
              </p>
            ) : (
              <>
                <p className="text-body font-semibold">{guard.warning}</p>
                {guardError ? (
                  <p role="alert" className="font-semibold text-danger">
                    {guardError}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button variant="cta" onClick={report} busy={guardState === "reporting"} className="min-w-36 flex-1">
                    <FlagIcon className="size-5" />
                    {guardState === "reporting" ? "Αναφορά…" : "Αναφορά"}
                  </Button>
                  <Button variant="secondary" onClick={() => setGuardState("ignored")} className="min-w-36 flex-1">
                    Αγνόησε<span className="sr-only"> και δείξε το μήνυμα</span>
                  </Button>
                </div>
              </>
            )}
            <p className="flex items-center gap-1.5 text-footnote text-ink-2">
              <LockIcon className="size-4" />
              Μόνο εσύ βλέπεις αυτή την ειδοποίηση.
            </p>
          </section>
        </div>
      ) : (
        <div
          className={`flex flex-col gap-1.5 rounded-3xl px-4 py-3 ${
            isOwn ? "rounded-br-md bg-primary text-on-primary" : "rounded-bl-md bg-surface-2 text-ink"
          }`}
        >
          {guard ? (
            <p className="flex items-center gap-1 text-caption font-bold text-ink-2">
              <ShieldAlertIcon className="size-3.5" />Ο Φύλακας είχε προειδοποιήσει για αυτό το μήνυμα
            </p>
          ) : null}
          {showSimple ? (
            <>
              <p className="flex items-center gap-1 text-caption font-bold">
                <SparkleIcon className="size-3.5" />
                Απλοποίηση από AI
              </p>
              <p className="text-body font-medium">{simple}</p>
            </>
          ) : (
            <p className="whitespace-pre-wrap text-body font-medium">{message.text}</p>
          )}

          {message.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- εικόνες χρηστών από εξωτερικό storage
            <img src={message.imageUrl} alt={message.imageAlt ?? ""} className="max-h-72 rounded-2xl" />
          ) : null}

          {tag ? (
            <p className={`flex items-center gap-1.5 text-footnote font-semibold ${isOwn ? "" : "text-ink-2"}`}>
              <tag.Icon className="size-4" />
              {tag.label}
            </p>
          ) : null}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 px-2">
        <time dateTime={message.createdAt} className="px-1 text-caption text-ink-2">
          {time}
        </time>
        {plan.speak && !guarded ? (
          <Button variant="quiet" onClick={speaking ? onStop : onPlay} className="px-2 py-1 text-subheadline">
            {speaking ? <StopIcon className="size-4" /> : <PlayIcon className="size-4" />}
            {speaking ? "Σταμάτα" : "Άκου"}
            <span className="sr-only"> το μήνυμα των {time}</span>
          </Button>
        ) : null}
        {!guarded && (!isOwn || simple !== null) ? (
          <Button
            variant="accent"
            onClick={showSimple ? () => setShowOriginal(true) : sayItSimply}
            busy={simplifying}
            className="rounded-full px-3 py-1 text-subheadline"
          >
            <LinesIcon className="size-4" />
            {simplifying ? "Απλοποίηση…" : showSimple ? "Δείξε το αρχικό" : "Πες το απλά"}
            <span className="sr-only"> το μήνυμα των {time}</span>
          </Button>
        ) : null}
      </div>
      {simplifyNote ? (
        <p role="status" className="px-3 text-footnote text-ink-2">
          {simplifyNote}
        </p>
      ) : null}
    </li>
  );
}
