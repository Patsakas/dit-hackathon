"use client";

/**
 * Υπαγόρευση: «πάτα για να ξεκινήσεις, πάτα για να σταματήσεις» (όχι κράτημα), μέσω του bridge.
 * Κρατάει και την αρχική ηχογράφηση (`audio`), για όταν θέλουμε την αληθινή φωνή (π.χ. απάντηση προφίλ).
 * Το κείμενο το ΕΠΙΒΕΒΑΙΩΝΕΙ πάντα ο χρήστης πριν σταλεί ή αποθηκευτεί (μεταγραφή = έξοδος AI).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { bridge, describeSpeechError } from "@/features/bridge";
import type { ListenHandle } from "@/lib/contracts";

export function useDictation(onText: (text: string) => void, options?: { recordAudio?: boolean }) {
  const [supported] = useState(() => (typeof window === "undefined" ? false : bridge.isListeningSupported()));
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handle = useRef<ListenHandle | null>(null);
  const finals = useRef<string[]>([]);
  const audio = useRef<Blob | undefined>(undefined);
  const textRef = useRef(onText);
  useEffect(() => {
    textRef.current = onText;
  }, [onText]);

  const start = useCallback(
    (existing = "") => {
      setError(null);
      finals.current = existing.trim() ? [existing.trim()] : [];
      audio.current = undefined;
      handle.current = bridge.listen(
        {
          onPartial: (partial) => textRef.current([...finals.current, partial].join(" ")),
          onFinal: (text) => {
            finals.current.push(text);
            textRef.current(finals.current.join(" "));
          },
          onAudio: (blob) => {
            audio.current = blob;
          },
          onError: (e) => setError(describeSpeechError(e)),
          onEnd: () => {
            handle.current = null;
            setListening(false);
          },
        },
        { continuous: true, recordAudio: options?.recordAudio ?? false },
      );
      setListening(true);
    },
    [options?.recordAudio],
  );

  const stop = useCallback(() => {
    handle.current?.stop();
    setListening(false);
  }, []);

  const reset = useCallback(() => {
    handle.current?.stop();
    audio.current = undefined;
    finals.current = [];
    setError(null);
    setListening(false);
  }, []);

  useEffect(() => () => handle.current?.stop(), []);

  return { supported, listening, error, start, stop, reset, audio };
}
