"use client";

/**
 * Ένα μήνυμα, σε φούσκα τύπου iMessage, όπως το ορίζει το DeliveryPlan (docs/communication-contract.md §10).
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
    <li className={`flex max-w-[min(34rem,85%)] flex-col gap-1 ${isOwn ? "items-end self-end" : "items-start self-start"}`}>
      <p className="px-3 text-caption font-medium text-ink-2">{isOwn ? "Εσύ" : (sender?.displayName ?? "Χρήστης")}</p>
      <div
        className={`flex flex-col gap-1 rounded-3xl px-4 py-2.5 ${
          isOwn ? "rounded-br-md bg-primary text-on-primary" : "rounded-bl-md bg-surface-2 text-ink"
        }`}
      >
        {plan.isTranscript ? (
          <p className="flex items-center gap-1 text-caption font-semibold">
            <MicIcon className="size-3.5" />
            Μεταγραφή φωνής
          </p>
        ) : null}

        {showSimple ? (
          <>
            <p className="flex items-center gap-1 text-caption font-semibold">
              <SparkleIcon className="size-3.5" />
              Απλοποίηση από AI
            </p>
            <p className="text-body">{simple}</p>
          </>
        ) : (
          <p className="whitespace-pre-wrap text-body">{message.text}</p>
        )}

        {message.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- εικόνες χρηστών από εξωτερικό storage
          <img src={message.imageUrl} alt={message.imageAlt ?? ""} className="max-h-72 rounded-2xl" />
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-1 px-2">
        <time dateTime={message.createdAt} className="px-1 text-caption text-ink-2">
          {time}
        </time>
        {plan.speak ? (
          <Button variant="quiet" onClick={speaking ? onStop : onPlay} className="px-2 py-1 text-subheadline">
            {speaking ? <StopIcon className="size-4" /> : <PlayIcon className="size-4" />}
            {speaking ? "Σταμάτα" : "Άκου"}
            <span className="sr-only"> το μήνυμα των {time}</span>
          </Button>
        ) : null}
        {simple !== null ? (
          <Button variant="quiet" onClick={() => setShowOriginal((v) => !v)} className="px-2 py-1 text-subheadline">
            {showOriginal ? "Δείξε την απλοποίηση" : "Δείξε το πρωτότυπο"}
          </Button>
        ) : null}
      </div>
    </li>
  );
}
