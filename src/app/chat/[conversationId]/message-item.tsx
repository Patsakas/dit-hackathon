"use client";

/**
 * Ένα μήνυμα, όπως το ορίζει το DeliveryPlan (docs/communication-contract.md §10).
 * Σειρά ανάγνωσης: αποστολέας → (ετικέτα) → κείμενο → ώρα → ενέργειες.
 * Το κείμενο υπάρχει ΠΑΝΤΑ· ο ήχος είναι επιπλέον.
 */

import { useEffect, useState } from "react";
import { formatTime } from "@/components/greek";
import { Button } from "@/components/ui/button";
import { MicIcon, PlayIcon, SparkleIcon, StopIcon } from "@/components/ui/icons";
import { bridge } from "@/features/bridge";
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

export function MessageItem({ message, isOwn, sender, plan, speaking, onPlay, onStop }: Props) {
  const [simple, setSimple] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  // Εύκολη Ανάγνωση: απλοποίηση από AI, με το πρωτότυπο ένα πάτημα μακριά.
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

  const time = formatTime(message.createdAt);
  const showSimple = simple !== null && !showOriginal;

  return (
    <li className={`flex max-w-[min(36rem,90%)] flex-col ${isOwn ? "self-end" : "self-start"}`}>
      <div
        className={`flex flex-col gap-2 rounded-3xl px-5 py-4 [border-width:var(--border-w)] border-solid ${
          isOwn ? "rounded-br-md border-ink bg-ink text-bg" : "rounded-bl-md border-line bg-surface text-ink"
        }`}
      >
        <p className="text-sm font-bold">{isOwn ? "Εσύ" : (sender?.displayName ?? "Χρήστης")}</p>

        {plan.isTranscript ? (
          <p className="flex items-center gap-1 text-sm font-semibold">
            <MicIcon className="size-4" />
            Μεταγραφή φωνής
          </p>
        ) : null}

        {showSimple ? (
          <>
            <p className="flex items-center gap-1 text-sm font-semibold">
              <SparkleIcon className="size-4" />
              Απλοποίηση από AI
            </p>
            <p className="text-lg">{simple}</p>
          </>
        ) : (
          <p className="whitespace-pre-wrap text-lg">{message.text}</p>
        )}

        {message.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- εικόνες χρηστών από εξωτερικό storage
          <img src={message.imageUrl} alt={message.imageAlt ?? ""} className="max-h-72 rounded-2xl" />
        ) : null}

        <p className="text-sm">
          <time dateTime={message.createdAt}>{time}</time>
        </p>

        {plan.speak || simple !== null ? (
          <div className="flex flex-wrap gap-2">
            {plan.speak ? (
              <Button onClick={speaking ? onStop : onPlay}>
                {speaking ? <StopIcon className="size-5" /> : <PlayIcon className="size-5" />}
                {speaking ? "Σταμάτα" : "Άκου"}
                <span className="sr-only"> το μήνυμα των {time}</span>
              </Button>
            ) : null}
            {simple !== null ? (
              <Button variant={isOwn ? "secondary" : "quiet"} onClick={() => setShowOriginal((v) => !v)}>
                {showOriginal ? "Δείξε την απλοποίηση" : "Δείξε το πρωτότυπο"}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}
