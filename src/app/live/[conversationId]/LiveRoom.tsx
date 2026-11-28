"use client";

/**
 * Live mode: δύο άνθρωποι, διαφορετικοί τρόποι επικοινωνίας, μία ζωντανή συζήτηση.
 * Ιδιοκτησία: branch `ai-bridge`. Συμβόλαιο: docs/communication-contract.md §2 (Live), §3.2, §6.
 *
 * - Η οθόνη προσαρμόζεται στο ΔΙΚΟ μου profile (`sendMode`): πρώτα μικρόφωνο ή πρώτα πεδίο κειμένου.
 * - Κάθε εισερχόμενο event αποδίδεται ΜΟΝΟ με το `planLiveDelivery` (κανένα «ανά ζευγάρι»).
 * - Ανακοινώσεις: ξεχωριστή περιοχή aria-live, μόνο ό,τι λέει το plan (ποτέ partial, ποτέ ό,τι εκφωνείται).
 * - Μικρόφωνο: toggle, χωρίς χρονικό όριο (ξαναξεκινά μόνο του μετά από σιωπή) και σε παύση όσο
 *   ακούγεται εκφώνηση, για να μην «ακούσει» την εφαρμογή και τη στείλει πίσω ως υπότιτλο.
 */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  bridge,
  describeSpeechError,
  planLiveDelivery,
  prewarmSpeech,
  speechErrorCode,
  type LiveDeliveryPlan,
} from "@/features/bridge";
import { data } from "@/features/data";
import type { ListenHandle } from "@/lib/contracts";
import type { AccessibilityProfile, LiveEvent, LiveRoom as Room, Message, PublicProfile } from "@/lib/types";
import { withPerson } from "@/components/greek";
import { playCue } from "../_components/cue";
import { SignPanel } from "./SignPanel";
import { button, focusRing } from "../_components/ui";

type Phase = "lobby" | "live" | "ended";

interface Entry {
  id: string;
  senderId: string;
  text: string;
  /** Πώς ειπώθηκε: φωνή (μεταγραφή), γραπτό, ή νοηματική (πρόταση που ενέκρινε ο χρήστης). */
  via: "voice" | "text" | "sign";
  at: number;
  /** Εύκολη Ανάγνωση (μόνο αν το ζητά το ΔΙΚΟ μου profile). */
  simplified?: string;
}

interface Announcement {
  id: number;
  text: string;
}

/** Contract §3.2: partial υπότιτλοι με throttle ~150 ms. */
const PARTIAL_THROTTLE_MS = 150;
/** Το `typing` δεν έχει αρχή/τέλος: το στέλνουμε στην αρχή και ξανά το πολύ ανά 4 s όσο γράφει… */
const TYPING_HEARTBEAT_MS = 4000;
/** …και ο παραλήπτης το σβήνει όταν έρθει το κείμενο ή αν δεν ξανάρθει για 7 s. */
const TYPING_EXPIRES_MS = 7000;
const RESTART_DELAY_MS = 300;
const VISUAL_ALERT_MS = 4000;

const wantsAudio = (format: string) => format !== "text";
const without = <T,>(record: Record<string, T>, key: string): Record<string, T> => {
  if (!(key in record)) return record;
  const copy = { ...record };
  delete copy[key];
  return copy;
};
const formatTime = (at: number) => new Date(at).toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit" });

let entryCounter = 0;

export function LiveRoom({
  conversationId,
  me,
  myProfile,
}: {
  conversationId: string;
  me: PublicProfile;
  myProfile: AccessibilityProfile;
}) {
  const { prefs } = myProfile;
  const large = prefs.largeTargets;
  const speaksFirst = prefs.sendMode === "voice";

  const [phase, setPhase] = useState<Phase>("lobby");
  const [membership, setMembership] = useState<"loading" | "member" | "not-found">("loading");
  const [others, setOthers] = useState<PublicProfile[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PublicProfile>>({ [me.id]: me });
  const [colocated, setColocated] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [partials, setPartials] = useState<Record<string, string>>({});
  /** Ποιοι κάνουν τώρα νοήματα (όχι ομιλία), για την ετικέτα του ζωντανού υπότιτλου. */
  const [signingIds, setSigningIds] = useState<Record<string, true>>({});
  const [typingIds, setTypingIds] = useState<string[]>([]);
  const [presence, setPresence] = useState<Record<string, "joined" | "left">>({});
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [visualAlert, setVisualAlert] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [sentStatus, setSentStatus] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [myPartial, setMyPartial] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [alternativeOpen, setAlternativeOpen] = useState(false);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const [sttSupported] = useState(() => bridge.isListeningSupported());
  const [savedIds, setSavedIds] = useState<Record<string, true>>({});
  const [saveStatus, setSaveStatus] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  /** `onStatus` του `joinLiveRoom`: «Η ζωντανή σύνδεση χάθηκε» (contract §7). */
  const [connectionLost, setConnectionLost] = useState(false);

  const roomRef = useRef<Room | null>(null);
  const profilesRef = useRef<Record<string, PublicProfile>>({ [me.id]: me });
  const colocatedRef = useRef(colocated);
  const eventChainRef = useRef<Promise<void>>(Promise.resolve());
  const handleEventRef = useRef<(event: LiveEvent) => Promise<void>>(async () => {});
  const listenRef = useRef<ListenHandle | null>(null);
  const startRecognitionRef = useRef<() => void>(() => {});
  const wantListeningRef = useRef(false);
  const pendingSpeechRef = useRef(0);
  const partialTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPartialRef = useRef("");
  const unfinishedPhraseRef = useRef("");
  const lastPartialAtRef = useRef(0);
  const typingSentAtRef = useRef(0);
  const typingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const alertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announceIdRef = useRef(0);
  const lastSuggestedForRef = useRef<string | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const micButtonRef = useRef<HTMLButtonElement>(null);
  const endedHeadingRef = useRef<HTMLHeadingElement>(null);
  const savingRef = useRef(false);
  const savedConfirmRef = useRef<HTMLParagraphElement>(null);
  const focusSavedConfirmRef = useRef(false);

  useEffect(() => {
    colocatedRef.current = colocated;
  }, [colocated]);

  // ── Βοηθητικά ──

  const resolveProfile = useCallback(async (userId: string): Promise<PublicProfile | null> => {
    const cached = profilesRef.current[userId];
    if (cached) return cached;
    try {
      const profile = await data.getProfile(userId);
      if (profile) {
        profilesRef.current[userId] = profile;
        setProfiles((current) => ({ ...current, [userId]: profile }));
      }
      return profile;
    } catch {
      return null;
    }
  }, []);

  const sendEvent = useCallback((event: LiveEvent) => roomRef.current?.send(event), []);

  const announce = useCallback((text: string) => {
    const id = ++announceIdRef.current;
    setAnnouncements((list) => [...list.slice(-4), { id, text }]);
  }, []);

  const flash = useCallback((text: string) => {
    setVisualAlert(text);
    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    alertTimerRef.current = setTimeout(() => setVisualAlert(null), VISUAL_ALERT_MS);
  }, []);

  const addEntry = useCallback((entry: Omit<Entry, "id">): Entry => {
    const full = { ...entry, id: `entry-${++entryCounter}` };
    setEntries((list) => [...list, full]);
    return full;
  }, []);

  // ── Ομιλία → υπότιτλοι (το μικρόφωνο μου) ──

  const cancelPartial = useCallback(() => {
    if (partialTimerRef.current) clearTimeout(partialTimerRef.current);
    partialTimerRef.current = null;
    pendingPartialRef.current = "";
  }, []);

  const queuePartial = useCallback(
    (text: string) => {
      pendingPartialRef.current = text;
      if (partialTimerRef.current) return;
      const wait = Math.max(0, PARTIAL_THROTTLE_MS - (Date.now() - lastPartialAtRef.current));
      partialTimerRef.current = setTimeout(() => {
        partialTimerRef.current = null;
        lastPartialAtRef.current = Date.now();
        const latest = pendingPartialRef.current;
        if (latest) sendEvent({ type: "caption", senderId: me.id, text: latest, final: false, at: Date.now() });
      }, wait);
    },
    [me.id, sendEvent],
  );

  const sendFinalPhrase = useCallback(
    (text: string) => {
      cancelPartial();
      unfinishedPhraseRef.current = "";
      setMyPartial("");
      if (!text.trim()) return;
      sendEvent({ type: "caption", senderId: me.id, text, final: true, at: Date.now() });
      addEntry({ senderId: me.id, text, via: "voice", at: Date.now() });
    },
    [addEntry, cancelPartial, me.id, sendEvent],
  );

  const startRecognition = useCallback(() => {
    if (listenRef.current || !wantListeningRef.current || pendingSpeechRef.current > 0) return;
    listenRef.current = bridge.listen(
      {
        onPartial: (text) => {
          unfinishedPhraseRef.current = text;
          setMyPartial(text);
          queuePartial(text);
        },
        onFinal: sendFinalPhrase,
        onError: (error) => {
          if (speechErrorCode(error) === "no-speech") return; // σιωπή: συνεχίζουμε να ακούμε
          wantListeningRef.current = false;
          setListening(false);
          setMicError(describeSpeechError(error));
          setAlternativeOpen(true); // contract §7: «…ή γράψε», με το πεδίο κειμένου ανοιχτό
        },
        onEnd: () => {
          listenRef.current = null;
          // Ό,τι ειπώθηκε αλλά δεν «κλείδωσε» ως τελικό δεν χάνεται (contract Ι6).
          if (unfinishedPhraseRef.current) sendFinalPhrase(unfinishedPhraseRef.current);
          // Ο browser σταματά μόνος του μετά από σιωπή. Χωρίς χρονικά όρια: ξαναξεκινάμε.
          if (wantListeningRef.current && pendingSpeechRef.current === 0) {
            setTimeout(() => startRecognitionRef.current(), RESTART_DELAY_MS);
          }
        },
      },
      { continuous: true, lang: "el-GR" },
    );
  }, [queuePartial, sendFinalPhrase]);

  useEffect(() => {
    startRecognitionRef.current = startRecognition;
  }, [startRecognition]);

  const toggleMic = useCallback(() => {
    if (wantListeningRef.current) {
      wantListeningRef.current = false;
      setListening(false);
      listenRef.current?.stop();
      return;
    }
    setMicError(null);
    wantListeningRef.current = true;
    setListening(true);
    startRecognition();
  }, [startRecognition]);

  // ── Εκφώνηση (σε ουρά, με το μικρόφωνο σε παύση στο μεταξύ) ──

  const speakText = useCallback((text: string, voiceId?: string) => {
    pendingSpeechRef.current += 1;
    setSpeaking(true);
    listenRef.current?.stop();
    void bridge.speak(text, { voiceId }).finally(() => {
      pendingSpeechRef.current -= 1;
      if (pendingSpeechRef.current === 0) {
        setSpeaking(false);
        startRecognitionRef.current();
      }
    });
  }, []);

  // ── Εισερχόμενα events ──

  const clearTyping = useCallback((userId: string) => {
    clearTimeout(typingTimersRef.current[userId]);
    delete typingTimersRef.current[userId];
    setTypingIds((ids) => ids.filter((id) => id !== userId));
  }, []);

  /** `true` αν μόλις ξεκίνησε να γράφει (όχι σε κάθε heartbeat). */
  const markTyping = useCallback(
    (userId: string) => {
      const started = !(userId in typingTimersRef.current);
      clearTimeout(typingTimersRef.current[userId]);
      typingTimersRef.current[userId] = setTimeout(() => clearTyping(userId), TYPING_EXPIRES_MS);
      if (started) setTypingIds((ids) => [...ids, userId]);
      return started;
    },
    [clearTyping],
  );

  const deliver = useCallback(
    (senderId: string, text: string, via: Entry["via"], plan: LiveDeliveryPlan, name: string) => {
      const entry = addEntry({ senderId, text, via, at: Date.now() });
      if (plan.announce) announce(`${name}: ${text}`);
      if (plan.speak) speakText(text, plan.voiceId);
      if (plan.visualAlert) flash(`Νέο από ${name}`);
      if (plan.easyRead) {
        void bridge.simplify(text).then((simplified) => {
          if (simplified.trim() && simplified.trim() !== text.trim()) {
            setEntries((list) => list.map((e) => (e.id === entry.id ? { ...e, simplified } : e)));
          }
        });
      }
    },
    [addEntry, announce, flash, speakText],
  );

  const handleEvent = useCallback(
    async (event: LiveEvent) => {
      if (event.senderId === me.id) return;
      const sender = await resolveProfile(event.senderId);
      const name = sender?.displayName ?? "Συμμετέχων";
      const plan = planLiveDelivery(event, myProfile, sender, { colocated: colocatedRef.current });

      if (event.type !== "presence") {
        setPresence((current) => (current[event.senderId] === "joined" ? current : { ...current, [event.senderId]: "joined" }));
      }

      switch (event.type) {
        case "caption": {
          const signed = event.via === "sign";
          setSigningIds((current) => (signed ? { ...current, [event.senderId]: true } : without(current, event.senderId)));
          if (!event.final) {
            // Νοηματική: τα νοήματα σε εξέλιξη («ΕΓΩ · ΘΕΛΩ»), μόνο οπτικά (L18). Κενό = τα έσβησε.
            setPartials((current) =>
              event.text ? { ...current, [event.senderId]: event.text } : without(current, event.senderId),
            );
            return;
          }
          setPartials((current) => without(current, event.senderId));
          deliver(event.senderId, event.text, signed ? "sign" : "voice", plan, name);
          return;
        }
        case "typed":
          clearTyping(event.senderId);
          deliver(event.senderId, event.text, "text", plan, name);
          return;
        case "typing":
          // Ηχητικό/απτικό σήμα μόνο για όποιον ακούει τα γραπτά. Η οπτική ένδειξη υπάρχει πάντα.
          if (markTyping(event.senderId) && wantsAudio(prefs.receiveText)) playCue();
          return;
        case "presence": {
          setPresence((current) => ({ ...current, [event.senderId]: event.status }));
          if (event.status === "left") {
            clearTyping(event.senderId);
            setPartials((current) => without(current, event.senderId));
          }
          const what = event.status === "joined" ? "μπήκε στη συζήτηση" : "βγήκε από τη συζήτηση";
          if (plan.announce) announce(`${name}: ${what}`);
          if (plan.visualAlert) flash(`${name}: ${what}`);
          return;
        }
      }
    },
    [announce, clearTyping, deliver, flash, markTyping, me.id, myProfile, prefs.receiveText, resolveProfile],
  );

  useEffect(() => {
    handleEventRef.current = handleEvent;
  }, [handleEvent]);

  // ── Είσοδος / έξοδος ──

  const join = useCallback(() => {
    if (roomRef.current) return;
    setPhase("live");
    let wasLost = false;
    roomRef.current = data.joinLiveRoom(
      conversationId,
      (event) => {
        // Με τη σειρά που ήρθαν (το πρώτο event ενός αποστολέα περιμένει το προφίλ του).
        eventChainRef.current = eventChainRef.current.then(() => handleEventRef.current(event)).catch(() => {});
      },
      (status) => {
        // "lost" → μήνυμα role=alert. "connected" μετά από "lost" → συνεχίζει μόνο του, και το λέμε.
        setConnectionLost(status === "lost");
        if (status === "lost") wasLost = true;
        else if (wasLost) {
          wasLost = false;
          announce("Η ζωντανή σύνδεση επανήλθε.");
        }
      },
    );
  }, [announce, conversationId]);

  const leave = useCallback(() => {
    wantListeningRef.current = false;
    setListening(false);
    listenRef.current?.stop();
    listenRef.current = null;
    cancelPartial();
    unfinishedPhraseRef.current = "";
    bridge.stopSpeaking();
    roomRef.current?.leave();
    roomRef.current = null;
    setConnectionLost(false);
    Object.values(typingTimersRef.current).forEach(clearTimeout);
    typingTimersRef.current = {};
    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
  }, [cancelPartial]);

  const endConversation = () => {
    leave();
    setTypingIds([]);
    setPartials({});
    setMyPartial("");
    setPhase("ended");
  };

  // ── «Αποθήκευση ως μηνύματα» (contract Ι7): μόνο τα ΔΙΚΑ μου, γιατί το sendMessage στέλνει ως εμένα ──

  const saveMine = async () => {
    if (savingRef.current) return; // όχι διπλή αποθήκευση αν πατηθεί δύο φορές
    const pending = entries.filter((e) => e.senderId === me.id && !savedIds[e.id]);
    if (pending.length === 0) return;
    savingRef.current = true;
    setSaveError(null);
    setSaveStatus("Αποθήκευση…");
    let saved = 0;
    for (const entry of pending) {
      try {
        // Ό,τι ειπώθηκε φωνητικά αποθηκεύεται ως "voice": ο παραλήπτης βλέπει «Μεταγραφή φωνής».
        await data.sendMessage({ conversationId, kind: entry.via === "sign" ? "text" : entry.via, text: entry.text });
        saved++;
        setSavedIds((current) => ({ ...current, [entry.id]: true }));
      } catch {
        setSaveStatus("");
        setSaveError(
          `Αποθηκεύτηκαν ${saved} από ${pending.length}. Πάτα ξανά «Αποθήκευσε τα δικά σου» για τα υπόλοιπα.`,
        );
        break;
      }
    }
    if (saved === pending.length) {
      focusSavedConfirmRef.current = true; // το κουμπί φεύγει: το focus πάει στην επιβεβαίωση, όχι στο «κενό»
      setSaveStatus(
        saved === 1 ? "Αποθηκεύτηκε 1 μήνυμα στη συνομιλία." : `Αποθηκεύτηκαν ${saved} μηνύματα στη συνομιλία.`,
      );
    }
    savingRef.current = false;
  };

  useEffect(() => {
    if (!focusSavedConfirmRef.current || !savedConfirmRef.current) return;
    focusSavedConfirmRef.current = false;
    savedConfirmRef.current.focus();
  }, [saveStatus]);

  useEffect(() => {
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [leave]);

  // Focus στο κύριο χειριστήριο μόλις μπει (ενέργεια του χρήστη) ή στον τίτλο όταν τελειώσει.
  useEffect(() => {
    if (phase === "live") (speaksFirst ? micButtonRef.current : textareaRef.current)?.focus();
    if (phase === "ended") endedHeadingRef.current?.focus();
  }, [phase, speaksFirst]);

  // ── Ποιοι είναι στη συνομιλία ──

  useEffect(() => {
    let active = true;
    data.listConversations().then(
      async (conversations) => {
        const conversation = conversations.find((c) => c.id === conversationId);
        if (!conversation) {
          if (active) setMembership("not-found");
          return;
        }
        const found = await Promise.all(conversation.memberIds.filter((id) => id !== me.id).map(resolveProfile));
        if (!active) return;
        setOthers(found.filter((p): p is PublicProfile => p !== null));
        setMembership("member");
      },
      () => active && setMembership("not-found"),
    );
    return () => {
      active = false;
    };
  }, [conversationId, me.id, resolveProfile]);

  // Όποιος ακούει τα γραπτά: ο ήχος των πιθανών φράσεων ετοιμάζεται από πριν, με τη φωνή του κάθε αποστολέα.
  useEffect(() => {
    if (phase !== "live" || !wantsAudio(prefs.receiveText)) return;
    for (const other of others) void prewarmSpeech(other.voiceId);
  }, [others, phase, prefs.receiveText]);

  // ── Έξυπνες απαντήσεις: μετά από κάθε νέο τελικό κείμενο του άλλου ──

  useEffect(() => {
    if (!prefs.smartReplies || phase !== "live") return;
    const last = entries.at(-1);
    if (!last || last.senderId === me.id || last.id === lastSuggestedForRef.current) return;
    lastSuggestedForRef.current = last.id;
    const history: Message[] = entries.slice(-10).map((e) => ({
      id: e.id,
      conversationId,
      senderId: e.senderId,
      createdAt: new Date(e.at).toISOString(),
      kind: e.via === "sign" ? "text" : e.via,
      text: e.text,
    }));
    bridge.suggestReplies(history, me.id).then(
      (replies) => {
        if (lastSuggestedForRef.current === last.id) setSuggestions(replies);
      },
      () => {},
    );
  }, [conversationId, entries, me.id, phase, prefs.smartReplies]);

  // Η συζήτηση μένει «κολλημένη» στο τέλος, εκτός αν ο χρήστης ανέβηκε να διαβάσει κάτι παλιότερο.
  useEffect(() => {
    const box = transcriptRef.current;
    if (!box) return;
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
    if (nearBottom) box.scrollTop = box.scrollHeight;
  }, [entries]);

  // ── Αποστολή γραπτού ──

  const onDraftChange = (value: string) => {
    setDraft(value);
    if (value.trim()) setDraftError(null);
    const now = Date.now();
    if (value.trim() && now - typingSentAtRef.current > TYPING_HEARTBEAT_MS) {
      typingSentAtRef.current = now;
      sendEvent({ type: "typing", senderId: me.id, at: now });
    }
  };

  const sendTyped = () => {
    const text = draft.trim();
    if (!text) {
      setDraftError("Γράψε πρώτα κάτι για να το στείλεις.");
      textareaRef.current?.focus();
      return;
    }
    sendEvent({ type: "typed", senderId: me.id, text, at: Date.now() });
    addEntry({ senderId: me.id, text, via: "text", at: Date.now() });
    setDraft("");
    setSuggestions([]);
    setSentStatus(`Στάλθηκε: ${text}`);
    typingSentAtRef.current = 0;
  };

  // ── Αποστολή νοηματικής (contract §3.7) ──

  const sendSignPartial = (gloss: string[]) =>
    sendEvent({ type: "caption", senderId: me.id, text: gloss.join(" · "), final: false, at: Date.now(), via: "sign", gloss });

  const sendSignFinal = (text: string, gloss: string[]) => {
    sendEvent({ type: "caption", senderId: me.id, text, final: true, at: Date.now(), via: "sign", gloss });
    addEntry({ senderId: me.id, text, via: "sign", at: Date.now() });
    setSuggestions([]);
    setSentStatus(`Στάλθηκε: ${text}`);
  };

  // ── Απόδοση ──

  const nameOf = (userId: string) => (userId === me.id ? "Εσύ" : (profiles[userId]?.displayName ?? "Συμμετέχων"));
  const otherNames = others.map((p) => p.displayName).join(", ");
  // «με τον Δημήτρη» (σωστή κλίση) όταν είναι ένα άτομο, αλλιώς «με Νίκος, Μαρία».
  const withOthers = others.length === 1 ? withPerson(others[0]) : otherNames ? `με ${otherNames}` : "";
  const otherLastFinal = [...entries].reverse().find((e) => e.senderId !== me.id);
  const liveCaptions = Object.entries(partials);
  const knownPresence = others.filter((p) => presence[p.id]);
  const myEntries = entries.filter((e) => e.senderId === me.id);
  const unsavedCount = myEntries.filter((e) => !savedIds[e.id]).length;

  const micPanel = (
    <MicPanel
      headingLevel={speaksFirst ? "primary" : "alternative"}
      large={large}
      listening={listening}
      speaking={speaking}
      supported={sttSupported}
      error={micError}
      myPartial={myPartial}
      reduceMotion={prefs.reduceMotion}
      buttonRef={micButtonRef}
      onToggle={toggleMic}
    />
  );

  const textPanel = (
    <TextPanel
      headingLevel={speaksFirst ? "alternative" : "primary"}
      large={large}
      draft={draft}
      error={draftError}
      sentStatus={sentStatus}
      suggestions={prefs.smartReplies ? suggestions : []}
      textareaRef={textareaRef}
      onDraftChange={onDraftChange}
      onSend={sendTyped}
      onPickSuggestion={(text) => {
        onDraftChange(text);
        textareaRef.current?.focus();
      }}
    />
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 sm:gap-6 sm:p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">
          Ζωντανή συζήτηση{withOthers ? ` ${withOthers}` : ""}
        </h1>
        {knownPresence.length > 0 && (
          <ul className="flex flex-wrap gap-x-6 text-lg">
            {knownPresence.map((p) => (
              <li key={p.id}>
                {p.displayName}: {presence[p.id] === "joined" ? "στη συζήτηση" : "βγήκε"}
              </li>
            ))}
          </ul>
        )}
      </header>

      {/* Οπτική ειδοποίηση (Κωφοί, βαρήκοοι). Χωρίς κίνηση: απλώς εμφανίζεται, και η πληροφορία είναι και στη συζήτηση. */}
      <div className={visualAlert ? "md:min-h-14" : "hidden md:block md:min-h-14"}>
        {visualAlert && (
          <p className="rounded-xl border-4 border-(--mark-accent) bg-(--hero) p-3 text-xl font-semibold text-(--on-hero)">
            <span aria-hidden="true">🔔 </span>
            {visualAlert}
          </p>
        )}
      </div>

      {/* role=alert μόνιμα στο DOM: έτσι ο screen reader ανακοινώνει το μήνυμα μόλις εμφανιστεί. */}
      <div role="alert">
        {phase === "live" && connectionLost && (
          <div className="flex flex-col gap-3 rounded-xl border-2 border-(--danger) bg-(--danger-bg) p-4">
            <p className="text-lg font-semibold">
              <span aria-hidden="true">⚠️ </span>
              Η ζωντανή σύνδεση χάθηκε. Προσπαθούμε να ξανασυνδεθούμε μόνοι μας.
            </p>
            <p className="text-lg">Αν δεν επανέλθει, συνεχίστε με γραπτά μηνύματα.</p>
            <Link href={`/chat/${conversationId}`} className={`${button.secondary(large)} self-start`}>
              Συνέχεια στα μηνύματα
            </Link>
          </div>
        )}
      </div>

      {membership === "loading" && <p role="status">Φόρτωση…</p>}

      {membership === "not-found" && (
        <section aria-labelledby="not-found-title" className="flex flex-col gap-3">
          <h2 id="not-found-title" className="text-2xl font-bold">
            Δεν βρέθηκε αυτή η συζήτηση
          </h2>
          <p className="text-lg">Δεν είναι στις συζητήσεις σου. Διάλεξε με ποιον θες να μιλήσεις από τη λίστα.</p>
          <Link href="/live" className={`${button.primary(large)} self-start`}>
            Πήγαινε στη λίστα
          </Link>
        </section>
      )}

      {membership === "member" && phase === "lobby" && (
        <section aria-labelledby="lobby-title" className="flex flex-col gap-4">
          <h2 id="lobby-title" className="text-2xl font-bold">
            Πριν μπεις
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-6 text-lg">
            <li>
              {speaksFirst
                ? "Μιλάς, και ό,τι λες γίνεται κείμενο που φτάνει στον άλλον με τον τρόπο που έχει διαλέξει."
                : "Γράφεις, και ό,τι γράφεις φτάνει στον άλλον με τον τρόπο που έχει διαλέξει (για παράδειγμα ως φωνή)."}
            </li>
            <li>
              {wantsAudio(prefs.receiveText)
                ? "Όσα γράφουν οι άλλοι θα τα ακούς αμέσως."
                : "Όσα γράφουν οι άλλοι θα τα διαβάζεις εδώ."}{" "}
              {wantsAudio(prefs.receiveVoice)
                ? "Όσα λένε θα τα ακούς."
                : "Όσα λένε θα εμφανίζονται ως ζωντανοί υπότιτλοι."}
            </li>
            <li>Μπορείς πάντα και να γράψεις και να μιλήσεις.</li>
          </ul>
          <ColocatedSwitch checked={colocated} onChange={setColocated} />
          <div className="flex flex-wrap gap-3">
            <button type="button" className={`${button.primary(true)} text-xl`} onClick={join}>
              Μπες στη ζωντανή συζήτηση
            </button>
            <Link href="/live" className={button.secondary(large)}>
              Πίσω στη λίστα
            </Link>
          </div>
        </section>
      )}

      {phase !== "lobby" && (
        <>
          <section aria-labelledby="captions-title" className="flex flex-col gap-2">
            <h2 id="captions-title" className="text-xl font-bold">
              Υπότιτλοι
            </h2>
            {/* role=status: αλλάζει μόνο όταν αρχίζει/σταματά να γράφει κάποιος (όχι ανά πλήκτρο). */}
            <p role="status" className="min-h-8 text-lg italic">
              {typingIds.map((id) => `${nameOf(id)}: γράφει…`).join(" · ")}
            </p>
            {/* Ζωντανοί υπότιτλοι: ΜΟΝΟ οπτικά (όχι aria-live). Τα τελικά ανακοινώνονται από το plan. */}
            <div className="min-h-28 rounded-xl border-2 border-(--line) p-4">
              {liveCaptions.length > 0 ? (
                liveCaptions.map(([senderId, text]) => (
                  <p key={senderId} className="text-3xl font-semibold leading-snug">
                    <span className="text-xl font-normal">
                      {nameOf(senderId)} ({signingIds[senderId] ? "κάνει νοήματα" : "μιλάει τώρα"}):{" "}
                    </span>
                    {text}…
                  </p>
                ))
              ) : otherLastFinal ? (
                <p className="text-3xl font-semibold leading-snug">
                  <span className="text-xl font-normal">{nameOf(otherLastFinal.senderId)}: </span>
                  {otherLastFinal.simplified && !showOriginal[otherLastFinal.id] ? otherLastFinal.simplified : otherLastFinal.text}
                </p>
              ) : (
                <p className="text-xl">Εδώ θα εμφανίζονται με μεγάλα γράμματα όσα λέει ή γράφει ο άλλος.</p>
              )}
            </div>
          </section>

          <section aria-labelledby="transcript-title" className="flex flex-col gap-2">
            <h2 id="transcript-title" className="text-xl font-bold">
              Η συζήτηση
            </h2>
            <div ref={transcriptRef} className="max-h-[45vh] overflow-y-auto rounded-xl border-2 border-(--line) p-3">
              {entries.length === 0 ? (
                <p className="text-lg">Δεν έχει ειπωθεί τίποτα ακόμα.</p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {entries.map((entry) => (
                    <TranscriptEntry
                      key={entry.id}
                      entry={entry}
                      name={nameOf(entry.senderId)}
                      own={entry.senderId === me.id}
                      large={large}
                      showOriginal={Boolean(showOriginal[entry.id])}
                      onToggleOriginal={() =>
                        setShowOriginal((current) => ({ ...current, [entry.id]: !current[entry.id] }))
                      }
                    />
                  ))}
                </ol>
              )}
            </div>
          </section>

          {phase === "live" ? (
            <>
              {speaksFirst ? micPanel : textPanel}
              <AlternativeInput
                open={alternativeOpen}
                onToggle={setAlternativeOpen}
                summary={speaksFirst ? "Θέλεις να γράψεις αντί να μιλήσεις;" : "Θέλεις να μιλήσεις αντί να γράψεις;"}
                large={large}
              >
                {speaksFirst ? textPanel : micPanel}
              </AlternativeInput>

              <SignPanel
                large={large}
                previous={otherLastFinal?.text}
                onPartial={sendSignPartial}
                onSend={sendSignFinal}
              />

              <section aria-labelledby="controls-title" className="flex flex-col gap-4">
                <h2 id="controls-title" className="text-xl font-bold">
                  Ρυθμίσεις συζήτησης
                </h2>
                <ColocatedSwitch checked={colocated} onChange={setColocated} />
                <div className="flex flex-wrap gap-3">
                  <button type="button" className={button.secondary(large)} onClick={() => bridge.stopSpeaking()}>
                    <span aria-hidden="true">⏹</span> Σταμάτα την εκφώνηση
                  </button>
                  <button type="button" className={`${button.danger(true)} text-xl`} onClick={endConversation}>
                    Τέλος συνομιλίας
                  </button>
                </div>
                {speaking && <p className="text-lg">Ακούγεται μήνυμα…</p>}
              </section>
            </>
          ) : (
            <section aria-labelledby="ended-title" className="flex flex-col gap-3">
              <h2 id="ended-title" ref={endedHeadingRef} tabIndex={-1} className={`text-2xl font-bold ${focusRing}`}>
                Η ζωντανή συζήτηση τελείωσε
              </h2>
              <p className="text-lg">
                Όσα ειπώθηκαν μένουν εδώ μέχρι να φύγεις από τη σελίδα. Δεν αποθηκεύονται αυτόματα.
              </p>
              {myEntries.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-lg">
                    Μπορείς να κρατήσεις όσα είπες ή έγραψες εσύ ως μηνύματα στη συνομιλία. Όσα είπαν οι άλλοι, τα
                    κρατούν οι ίδιοι αν θέλουν.
                  </p>
                  {unsavedCount > 0 ? (
                    <button type="button" className={`${button.primary(large)} self-start`} onClick={saveMine}>
                      Αποθήκευσε τα δικά σου ({unsavedCount}) ως μηνύματα
                    </button>
                  ) : (
                    <p ref={savedConfirmRef} tabIndex={-1} className={`text-lg ${focusRing}`}>
                      <span aria-hidden="true">✓ </span>
                      Τα δικά σου είναι αποθηκευμένα στη συνομιλία.
                    </p>
                  )}
                  <p role="status" className="text-lg">
                    {saveStatus}
                  </p>
                  {saveError && (
                    <p role="alert" className="text-lg font-semibold text-(--danger)">
                      <span aria-hidden="true">⚠️ </span>
                      {saveError}
                    </p>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <button type="button" className={button.primary(large)} onClick={join}>
                  Μπες ξανά στη συζήτηση
                </button>
                <Link href="/live" className={button.secondary(large)}>
                  Πίσω στη λίστα
                </Link>
              </div>
            </section>
          )}
        </>
      )}

      {/* Η ΜΟΝΗ περιοχή ανακοινώσεων: μόνο ό,τι λέει το plan (ποτέ partial, ποτέ ό,τι ήδη εκφωνείται). */}
      <div aria-live="polite" className="sr-only">
        {announcements.map((a) => (
          <p key={a.id}>{a.text}</p>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────

function ColocatedSwitch({ checked, onChange }: { checked: boolean; onChange(value: boolean): void }) {
  return (
    <div className="flex items-start gap-3">
      <input
        id="colocated"
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby="colocated-help"
        className={`mt-1 size-7 shrink-0 accent-(--accent) ${focusRing}`}
      />
      <div>
        <label htmlFor="colocated" className="text-lg font-semibold">
          Είμαστε στον ίδιο χώρο
        </label>
        <p id="colocated-help" className="text-base">
          Αν είστε στο ίδιο τραπέζι, δεν ξαναλέμε φωναχτά όσα λέει ο άλλος, γιατί τα ακούς ήδη. Όσα γράφει, συνεχίζουν να
          ακούγονται.
        </p>
      </div>
    </div>
  );
}

function TranscriptEntry({
  entry,
  name,
  own,
  large,
  showOriginal,
  onToggleOriginal,
}: {
  entry: Entry;
  name: string;
  own: boolean;
  large: boolean;
  showOriginal: boolean;
  onToggleOriginal(): void;
}) {
  const simplified = entry.simplified && !showOriginal;
  return (
    <li className={`flex flex-col gap-1 ${own ? "pl-6" : ""}`}>
      <p className={own ? "text-xl" : "text-2xl"}>
        <span className="font-bold">{name}: </span>
        {simplified ? entry.simplified : entry.text}
      </p>
      <p className="flex flex-wrap items-center gap-x-3 text-base">
        <span>{formatTime(entry.at)}</span>
        {/* Contract Ι5: ό,τι έφτιαξε το AI φαίνεται ως τέτοιο. */}
        {entry.via === "voice" && <span>· Μεταγραφή φωνής</span>}
        {entry.via === "sign" && <span>· Νοηματική → κείμενο</span>}
        {entry.simplified && (
          <>
            <span>· {simplified ? "Απλοποίηση από AI" : "Το πρωτότυπο"}</span>
            <button type="button" className={`${button.secondary(large)} min-h-11 text-base`} onClick={onToggleOriginal}>
              {simplified ? "Δείξε το πρωτότυπο" : "Δείξε την απλοποίηση"}
            </button>
          </>
        )}
      </p>
    </li>
  );
}

function AlternativeInput({
  open,
  onToggle,
  summary,
  large,
  children,
}: {
  open: boolean;
  onToggle(open: boolean): void;
  summary: string;
  large: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} onToggle={(e) => onToggle(e.currentTarget.open)} className="rounded-xl border-2 border-(--line) p-3">
      <summary className={`${large ? "min-h-16" : "min-h-11"} flex cursor-pointer items-center text-lg font-semibold ${focusRing}`}>
        {summary}
      </summary>
      <div className="pt-4">{children}</div>
    </details>
  );
}

function MicPanel({
  headingLevel,
  large,
  listening,
  speaking,
  supported,
  error,
  myPartial,
  reduceMotion,
  buttonRef,
  onToggle,
}: {
  headingLevel: "primary" | "alternative";
  large: boolean;
  listening: boolean;
  speaking: boolean;
  supported: boolean;
  error: string | null;
  myPartial: string;
  reduceMotion: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  onToggle(): void;
}) {
  return (
    <section aria-labelledby="mic-title" className="flex flex-col gap-3">
      <h2 id="mic-title" className={headingLevel === "primary" ? "text-2xl font-bold" : "text-xl font-bold"}>
        Μίλα
      </h2>
      {!supported && (
        <p className="text-lg">
          <span aria-hidden="true">⚠️ </span>
          Ο browser δεν υποστηρίζει αναγνώριση ομιλίας. Δοκίμασε Chrome ή Edge, ή γράψε το μήνυμα.
        </p>
      )}
      {/* Toggle: πάτημα για έναρξη, πάτημα για τέλος. Όχι κράτημα. Λειτουργεί με Space/Enter. */}
      <button
        ref={buttonRef}
        type="button"
        onClick={onToggle}
        className={`${listening ? button.danger(true) : button.primary(true)} min-h-20 text-2xl`}
      >
        <span aria-hidden="true">🎤</span>
        {listening ? "Σταμάτα το μικρόφωνο" : "Ξεκίνα να μιλάς"}
      </button>
      <p role="status" className="flex items-center gap-2 text-lg">
        {listening ? (
          <>
            <span
              aria-hidden="true"
              className={`inline-block size-4 rounded-full bg-(--danger) ${reduceMotion ? "" : "motion-safe:animate-pulse"}`}
            />
            Ηχογράφηση… Μίλα ελεύθερα. Πάτα ξανά το κουμπί για να σταματήσεις.
          </>
        ) : (
          "Το μικρόφωνο είναι κλειστό."
        )}
      </p>
      {listening && speaking && <p className="text-base">Το μικρόφωνο περιμένει όσο ακούγεται το μήνυμα.</p>}
      {listening && myPartial && (
        <p className="text-xl">
          <span className="font-semibold">Ακούω: </span>
          {myPartial}…
        </p>
      )}
      {error && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border-2 border-(--danger) bg-(--danger-bg) p-4">
          <p className="text-lg">
            <span aria-hidden="true">⚠️ </span>
            {error}
          </p>
          <button type="button" className={`${button.secondary(large)} self-start`} onClick={onToggle}>
            Ξαναδοκίμασε το μικρόφωνο
          </button>
        </div>
      )}
    </section>
  );
}

function TextPanel({
  headingLevel,
  large,
  draft,
  error,
  sentStatus,
  suggestions,
  textareaRef,
  onDraftChange,
  onSend,
  onPickSuggestion,
}: {
  headingLevel: "primary" | "alternative";
  large: boolean;
  draft: string;
  error: string | null;
  sentStatus: string;
  suggestions: string[];
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onDraftChange(value: string): void;
  onSend(): void;
  onPickSuggestion(text: string): void;
}) {
  return (
    <section aria-labelledby="write-title" className="flex flex-col gap-3">
      <h2 id="write-title" className={headingLevel === "primary" ? "text-2xl font-bold" : "text-xl font-bold"}>
        Γράψε
      </h2>

      {suggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 id="suggestions-title" className="text-lg font-semibold">
            Προτάσεις AI <span className="font-normal">(το πάτημα τη βάζει στο πεδίο, δεν τη στέλνει)</span>
          </h3>
          <ul aria-labelledby="suggestions-title" className="flex flex-wrap gap-3">
            {suggestions.map((text) => (
              <li key={text}>
                <button
                  type="button"
                  className={`${button.secondary(large)} flex-col py-2 text-lg`}
                  onClick={() => onPickSuggestion(text)}
                >
                  <span>{text}</span>
                  <span className="text-sm font-normal">Πρόταση AI</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
      >
        <label htmlFor="live-draft" className="text-lg font-semibold">
          Τι θέλεις να πεις;
        </label>
        <textarea
          id="live-draft"
          ref={textareaRef}
          rows={3}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onSend();
            }
          }}
          aria-describedby={error ? "live-draft-hint live-draft-error" : "live-draft-hint"}
          aria-invalid={error ? true : undefined}
          className={`w-full rounded-xl border-2 border-(--line) bg-(--surface) p-3 text-2xl ${focusRing}`}
        />
        <p id="live-draft-hint" className="text-base">
          Enter: αποστολή · Shift + Enter: νέα γραμμή
        </p>
        {error && (
          <p id="live-draft-error" role="alert" className="text-lg font-semibold text-(--danger)">
            <span aria-hidden="true">⚠️ </span>
            {error}
          </p>
        )}
        <button type="submit" className={`${button.primary(large)} self-start text-xl`}>
          Στείλε στη συζήτηση
        </button>
        <p role="status" className="sr-only">
          {sentStatus}
        </p>
      </form>
    </section>
  );
}
