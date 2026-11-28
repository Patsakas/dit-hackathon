"use client";

/**
 * Ουρά εκφώνησης: ένα μήνυμα τη φορά, ποτέ επικάλυψη, πάντα με «Σταμάτα».
 * Παίζει είτε την αρχική ηχογράφηση (url) είτε TTS με τη φωνή του αποστολέα (bridge.speak).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { bridge } from "@/features/bridge";

export interface SpeechItem {
  /** Συνήθως το id του μηνύματος (για να ξέρει το UI ποιο «παίζει»). */
  id: string;
  text: string;
  voiceId?: string;
  /** Αν υπάρχει: η αρχική ηχογράφηση. Αλλιώς TTS. */
  url?: string;
}

export function useSpeechQueue() {
  const queue = useRef<SpeechItem[]>([]);
  const running = useRef(false);
  const generation = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const finishAudio = useRef<(() => void) | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const playUrl = useCallback((url: string) => {
    return new Promise<void>((resolve) => {
      const el = new Audio(url);
      audio.current = el;
      const done = () => {
        finishAudio.current = null;
        resolve();
      };
      finishAudio.current = done;
      el.onended = done;
      el.onerror = done;
      el.play().catch(done);
    });
  }, []);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    const gen = generation.current;
    while (queue.current.length > 0 && gen === generation.current) {
      const item = queue.current.shift()!;
      setSpeakingId(item.id);
      try {
        if (item.url) await playUrl(item.url);
        else await bridge.speak(item.text, { voiceId: item.voiceId });
      } catch {
        // Ποτέ δεν σταματάμε την εφαρμογή για ήχο: το κείμενο είναι ήδη στην οθόνη.
      }
    }
    if (gen === generation.current) setSpeakingId(null);
    running.current = false;
  }, [playUrl]);

  const stop = useCallback(() => {
    generation.current += 1;
    queue.current = [];
    bridge.stopSpeaking();
    audio.current?.pause();
    finishAudio.current?.();
    running.current = false;
    setSpeakingId(null);
  }, []);

  /** Στο τέλος της ουράς (αυτόματη εκφώνηση νέων μηνυμάτων). */
  const enqueue = useCallback(
    (item: SpeechItem) => {
      queue.current.push(item);
      void run();
    },
    [run],
  );

  /** Τώρα, διακόπτοντας ό,τι παίζει (κουμπί «Άκου»). */
  const playNow = useCallback(
    (item: SpeechItem) => {
      stop();
      queue.current = [item];
      void run();
    },
    [run, stop],
  );

  useEffect(() => stop, [stop]);

  return { speakingId, enqueue, playNow, stop };
}
