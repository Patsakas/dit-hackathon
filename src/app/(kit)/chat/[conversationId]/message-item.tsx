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
import { MicIcon } from "@/components/ui/icons";
import { Button as KitButton } from "@/gefyra/components/Button";
import { GuardAlert } from "@/gefyra/components/guard/GuardAlert";
import { Icon } from "@/gefyra/components/Icon";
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
    <li className={`gf-msg gf-msg--${isOwn ? "out" : "in"}`} style={guarded ? { maxWidth: "100%", alignSelf: "stretch" } : undefined}>
      <span className="gf-sr-only">{isOwn ? "Εσύ" : (sender?.displayName ?? "Χρήστης")}:</span>
      {guarded && guard ? (
        <div className="gf-guard" style={{ width: "100%" }}>
          {/* Το μήνυμα θολωμένο οπτικά, και κρυμμένο από τον screen reader μέχρι το «Αγνόησε». */}
          <div className="gf-msg gf-guard__msg">
            <div className="gf-bubble gf-bubble--blurred" aria-hidden="true">
              <p className="gf-bubble__text">{message.text.slice(0, 60)}</p>
            </div>
          </div>
          {guardState === "reported" ? (
            <p className="gf-note gf-note--strong" role="status">
              <Icon name="shieldCheck" size={18} />
              <span>Η αναφορά στάλθηκε. Ευχαριστούμε. Για να μη σου ξαναγράψει: «Ασφάλεια» → «Αποκλεισμός».</span>
            </p>
          ) : (
            <>
              <GuardAlert
                className="gf-guard__alert"
                message={guardError ?? guard.warning}
                onReport={() => void report()}
                onIgnore={() => setGuardState("ignored")}
              />
              <p className="gf-note">
                <Icon name="lock" size={16} />
                <span>Μόνο εσύ βλέπεις αυτή την ειδοποίηση.</span>
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="gf-bubble">
          {guard ? (
            <p className="gf-bubble__via">
              <Icon name="shieldAlert" size={16} />
              <span>Ο Φύλακας είχε προειδοποιήσει για αυτό το μήνυμα</span>
            </p>
          ) : null}
          {showSimple ? (
            <p className="gf-bubble__via">
              <Icon name="sparkle" size={16} />
              <span>Απλοποίηση από AI</span>
            </p>
          ) : null}
          <p className="gf-bubble__text" style={{ whiteSpace: "pre-wrap" }}>
            {showSimple ? simple : message.text}
          </p>
          {message.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- εικόνες χρηστών από εξωτερικό storage
            <img src={message.imageUrl} alt={message.imageAlt ?? ""} style={{ maxHeight: 288, borderRadius: 16 }} />
          ) : null}
          <p className="gf-bubble__via">
            {tag ? (
              <>
                <Icon name="mic" size={16} />
                <span>{tag.label} · </span>
              </>
            ) : null}
            <time dateTime={message.createdAt}>{time}</time>
          </p>
        </div>
      )}

      {!guarded && (plan.speak || !isOwn || simple !== null) ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {plan.speak ? (
            <KitButton
              variant="outline"
              size="md"
              icon={speaking ? "stop" : "play"}
              aria-pressed={speaking}
              onClick={speaking ? onStop : onPlay}
            >
              {speaking ? "Σταμάτα" : "Άκου"}
              <span className="gf-sr-only"> το μήνυμα των {time}</span>
            </KitButton>
          ) : null}
          {!isOwn || simple !== null ? (
            <KitButton
              variant="outline"
              size="md"
              icon="simplify"
              aria-pressed={showSimple}
              aria-busy={simplifying || undefined}
              onClick={showSimple ? () => setShowOriginal(true) : sayItSimply}
            >
              {simplifying ? "Απλοποίηση…" : showSimple ? "Δείξε το αρχικό" : "Πες το απλά"}
              <span className="gf-sr-only"> το μήνυμα των {time}</span>
            </KitButton>
          ) : null}
        </div>
      ) : null}
      {simplifyNote ? (
        <p role="status" className="gf-note">
          {simplifyNote}
        </p>
      ) : null}
    </li>
  );
}
