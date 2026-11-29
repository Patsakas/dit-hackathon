/**
 * MOCK DataService: δουλεύει χωρίς backend, μέσα στον browser.
 *
 *  - Τα δεδομένα μένουν στο localStorage (κοινά για όλες τις καρτέλες).
 *  - Ο συνδεδεμένος χρήστης μένει στο sessionStorage (ΞΕΧΩΡΙΣΤΟΣ ανά καρτέλα).
 *  - Realtime μέσω BroadcastChannel: άνοιξε 2 καρτέλες, μπες ως Μαρία και ως Δημήτρης
 *    και τα μηνύματα/live events περνάνε ζωντανά από τη μία στην άλλη.
 *
 * Το branch `backend` τον αντικαθιστά με Supabase, αλλά ΤΟΝ ΚΡΑΤΑΕΙ ως fallback για το demo.
 */

import type { DataService } from "@/lib/contracts";
import { DEMO_ACCESSIBILITY, DEMO_PLACES, DEMO_USERS } from "@/lib/demo-data";
import { checkAnswer, checkComment, type Intent, type PromptAnswer } from "./dating";
import { DEMO_DATING } from "./dating-demo";
import type { CallSignal } from "./call";
import { checkIntimateText, type Boundaries, type IntimacyState, type IntimateMessage } from "./intimacy";
import { checkPhoto, type ProfilePhoto } from "./photos";
import { checkAvatar, checkPlaceReport, type DataExtras } from "./extras";
import { placeFitsNeeds } from "./place-matching";
import type {
  AccessibilityProfile,
  Conversation,
  LiveEvent,
  Message,
  PublicProfile,
} from "@/lib/types";
import { uuid } from "./uuid";

const STORE_KEY = "unify-mock-store-v1";
const SESSION_KEY = "unify-mock-user";
const CHANNEL_NAME = "unify-mock";

interface Store {
  profiles: Record<string, PublicProfile>;
  accessibility: Record<string, AccessibilityProfile>;
  conversations: Conversation[];
  messages: Message[];
  blocked: Record<string, string[]>;
  reports: { by: string; userId: string; reason: string; at: string }[];
  /** Optional: δεν υπήρχε σε παλιότερα stores του localStorage. */
  placeReports?: { by: string; placeId: string; description: string; at: string }[];
  /** Γνωριμίες (optional για τα παλιά stores· γεμίζουν από το DEMO_DATING). */
  answers?: Record<string, PromptAnswer[]>;
  intents?: Record<string, Intent[]>;
  likes?: { from: string; to: string; answerId?: string; comment?: string; at: string }[];
  /** Φωτογραφίες (data URLs) ανά χρήστη, και ποιοι τις δείχνουν μόνο μετά το match. */
  photos?: Record<string, ProfilePhoto[]>;
  photosAfterMatch?: string[];
  /** Έρωτας · 18+ (ίδιοι κανόνες με τη βάση). */
  boundaries?: Record<string, Boundaries>;
  intimacyConsents?: { from: string; to: string }[];
  intimateMessages?: IntimateMessage[];
}

type BusEvent =
  | { kind: "message"; message: Message }
  | { kind: "live"; roomId: string; event: LiveEvent };

function seed(): Store {
  return {
    profiles: Object.fromEntries(DEMO_USERS.map((u) => [u.id, u])),
    accessibility: Object.fromEntries(DEMO_ACCESSIBILITY.map((a) => [a.userId, a])),
    conversations: [],
    messages: [],
    blocked: {},
    reports: [],
    ...demoDating(),
  };
}

function demoDating(): Pick<Store, "answers" | "intents" | "likes"> {
  const answers: Record<string, PromptAnswer[]> = {};
  const intents: Record<string, Intent[]> = {};
  for (const [userId, demo] of Object.entries(DEMO_DATING)) {
    intents[userId] = demo.intents;
    answers[userId] = demo.answers.map((a) => ({ ...a, id: `ans_${userId}_${a.position}`, userId }));
  }
  return { answers, intents, likes: [] };
}

/** Παλιό store χωρίς γνωριμίες → προσθήκη των demo απαντήσεων (χωρίς να χαθεί τίποτα άλλο). */
function withDating(store: Store): Store {
  if (store.answers && store.intents && store.likes) return store;
  const demo = demoDating();
  return { ...store, answers: store.answers ?? demo.answers, intents: store.intents ?? demo.intents, likes: store.likes ?? [] };
}

function hasMutualLike(store: Store, a: string, b: string) {
  const likes = store.likes ?? [];
  return likes.some((l) => l.from === a && l.to === b) && likes.some((l) => l.from === b && l.to === a);
}

function load(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return withDating(JSON.parse(raw) as Store);
  } catch {
    /* κατεστραμμένο store → νέο seed */
  }
  const fresh = seed();
  save(fresh);
  return fresh;
}

function save(store: Store) {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function currentUserId(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function requireUserId(): string {
  const id = currentUserId();
  if (!id) throw new Error("Δεν υπάρχει συνδεδεμένος χρήστης");
  return id;
}

// ── Event bus: BroadcastChannel για άλλες καρτέλες + τοπικοί listeners για την ίδια καρτέλα ──
let channel: BroadcastChannel | null = null;
const localListeners = new Set<(e: BusEvent) => void>();

function getChannel(): BroadcastChannel | null {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

function emit(event: BusEvent) {
  getChannel()?.postMessage(event);
  localListeners.forEach((l) => l(event));
}

function onBus(listener: (e: BusEvent) => void): () => void {
  const handler = (e: MessageEvent<BusEvent>) => listener(e.data);
  getChannel()?.addEventListener("message", handler);
  localListeners.add(listener);
  return () => {
    getChannel()?.removeEventListener("message", handler);
    localListeners.delete(listener);
  };
}

function conversationIdFor(a: string, b: string) {
  return `conv_${[a, b].sort().join("__")}`;
}

function withLastMessage(store: Store, c: Conversation): Conversation {
  const msgs = store.messages.filter((m) => m.conversationId === c.id);
  return { ...c, lastMessage: msgs[msgs.length - 1] };
}

export const mockData: DataService = {
  async listDemoAccounts() {
    return Object.values(load().profiles);
  },

  async signInAsDemo(userId) {
    const profile = load().profiles[userId];
    if (!profile) throw new Error(`Άγνωστος demo χρήστης: ${userId}`);
    sessionStorage.setItem(SESSION_KEY, userId);
    return profile;
  },

  async getCurrentUser() {
    const id = currentUserId();
    return id ? (load().profiles[id] ?? null) : null;
  },

  async signOut() {
    sessionStorage.removeItem(SESSION_KEY);
  },

  async getProfile(userId) {
    return load().profiles[userId] ?? null;
  },

  async updateMyProfile(patch) {
    const me = requireUserId();
    const store = load();
    store.profiles[me] = { ...store.profiles[me], ...patch, id: me };
    save(store);
    return store.profiles[me];
  },

  async getMyAccessibilityProfile() {
    const me = currentUserId();
    return me ? (load().accessibility[me] ?? null) : null;
  },

  async saveMyAccessibilityProfile(profile) {
    const me = requireUserId();
    const store = load();
    store.accessibility[me] = { ...profile, userId: me };
    save(store);
  },

  async listDiscover() {
    const me = currentUserId();
    const store = load();
    const blocked = new Set(me ? (store.blocked[me] ?? []) : []);
    return Object.values(store.profiles).filter(
      (p) => p.visibleInDiscover && p.id !== me && !blocked.has(p.id),
    );
  },

  async listConversations() {
    const me = requireUserId();
    const store = load();
    return store.conversations
      .filter((c) => c.memberIds.includes(me))
      .map((c) => withLastMessage(store, c));
  },

  async getOrCreateConversation(otherUserId) {
    const me = requireUserId();
    const store = load();
    const id = conversationIdFor(me, otherUserId);
    let conv = store.conversations.find((c) => c.id === id);
    if (!conv) {
      // Όπως στη βάση: συνομιλία ΜΟΝΟ μετά από αμοιβαίο like (match).
      if (!hasMutualLike(store, me, otherUserId)) throw new Error("Δεν έχετε κάνει ακόμα match.");
      conv = { id, memberIds: [me, otherUserId] };
      store.conversations.push(conv);
      save(store);
    }
    return withLastMessage(store, conv);
  },

  async listMessages(conversationId) {
    return load().messages.filter((m) => m.conversationId === conversationId);
  },

  async sendMessage(input) {
    const me = requireUserId();
    const store = load();
    const message: Message = {
      ...input,
      id: uuid(),
      senderId: me,
      createdAt: new Date().toISOString(),
    };
    store.messages.push(message);
    save(store);
    emit({ kind: "message", message });
    return message;
  },

  async uploadVoiceNote(conversationId, audio) {
    const me = requireUserId();
    const conv = load().conversations.find((c) => c.id === conversationId);
    if (!conv?.memberIds.includes(me)) throw new Error("Δεν είσαι μέλος αυτής της συνομιλίας.");
    // Mock: data URL μέσα στο localStorage (λίγα δευτερόλεπτα ήχου χωράνε). Το Supabase: private bucket.
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error("Η ηχογράφηση δεν διαβάστηκε."));
      reader.readAsDataURL(audio);
    });
  },

  subscribeToMessages(conversationId, onMessage) {
    return onBus((e) => {
      if (e.kind === "message" && e.message.conversationId === conversationId) {
        onMessage(e.message);
      }
    });
  },

  joinLiveRoom(roomId, onEvent, onStatus) {
    const me = currentUserId() ?? "anonymous";
    let left = false;
    // Το BroadcastChannel του browser δεν «χάνεται»: συνδεδεμένο αμέσως (ασύγχρονα, όπως στο Supabase).
    queueMicrotask(() => {
      if (!left) onStatus?.("connected");
    });
    const unsubscribe = onBus((e) => {
      // Τα δικά μου events δεν τα ξαναπαίρνω πίσω
      if (e.kind === "live" && e.roomId === roomId && e.event.senderId !== me) onEvent(e.event);
    });
    emit({ kind: "live", roomId, event: { type: "presence", senderId: me, status: "joined", at: Date.now() } });
    return {
      send(event) {
        emit({ kind: "live", roomId, event });
      },
      leave() {
        left = true;
        emit({ kind: "live", roomId, event: { type: "presence", senderId: me, status: "left", at: Date.now() } });
        unsubscribe();
      },
    };
  },

  async blockUser(userId) {
    const me = requireUserId();
    const store = load();
    store.blocked[me] = Array.from(new Set([...(store.blocked[me] ?? []), userId]));
    save(store);
  },

  async reportUser(userId, reason) {
    const me = requireUserId();
    const store = load();
    store.reports.push({ by: me, userId, reason, at: new Date().toISOString() });
    save(store);
  },

  async listPlaces() {
    return DEMO_PLACES;
  },
};

/** Ό,τι δεν είναι (ακόμα) στο `DataService`. Βλ. extras.ts. */
export const mockExtras: DataExtras = {
  /** Στο mock τα προφίλ είναι στον ίδιο browser, αλλά επιστρέφουμε ΜΟΝΟ τη λίστα, όπως η βάση. */
  async placesForPair(otherUserId) {
    const me = requireUserId();
    const store = load();
    const shared = store.conversations.some((c) => c.memberIds.includes(me) && c.memberIds.includes(otherUserId));
    const blocked =
      (store.blocked[me] ?? []).includes(otherUserId) || (store.blocked[otherUserId] ?? []).includes(me);
    if (!shared || blocked) throw new Error("Ο χρήστης δεν είναι διαθέσιμος.");
    const mine = store.accessibility[me]?.needs;
    const theirs = store.accessibility[otherUserId]?.needs;
    return DEMO_PLACES.filter((p) => placeFitsNeeds(p, mine) && placeFitsNeeds(p, theirs));
  },

  async getAuthHeaders() {
    return {}; // ο server, χωρίς Supabase, δέχεται τον demo χρήστη
  },

  async uploadAvatar(image) {
    requireUserId();
    checkAvatar(image);
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error("Η φωτογραφία δεν διαβάστηκε."));
      reader.readAsDataURL(image);
    });
  },

  async deleteMyAccount() {
    const me = requireUserId();
    const store = load();
    delete store.profiles[me];
    delete store.accessibility[me];
    delete store.blocked[me];
    store.messages = store.messages.filter((m) => m.senderId !== me);
    store.reports = store.reports.filter((r) => r.by !== me);
    store.placeReports = (store.placeReports ?? []).filter((r) => r.by !== me);
    store.likes = (store.likes ?? []).filter((l) => l.from !== me && l.to !== me);
    if (store.answers) delete store.answers[me];
    if (store.intents) delete store.intents[me];
    store.conversations = store.conversations.filter((c) => !c.memberIds.includes(me));
    save(store);
    sessionStorage.removeItem(SESSION_KEY);
  },

  async reportPlaceProblem(placeId, description) {
    const me = requireUserId();
    checkPlaceReport(description);
    const store = load();
    store.placeReports = [
      ...(store.placeReports ?? []),
      { by: me, placeId, description: description.trim(), at: new Date().toISOString() },
    ];
    save(store);
  },

  // ── Γνωριμίες: ίδιοι κανόνες με τη βάση (dating migration) ──
  async getDatingProfile(userId) {
    const me = requireUserId();
    const store = load();
    const mine = store.intents?.[me] ?? [];
    const intents = (store.intents?.[userId] ?? []).filter(
      (i) => i !== "intimacy" || userId === me || mine.includes("intimacy"),
    );
    return { intents, answers: store.answers?.[userId] ?? [] };
  },

  async getMyDatingProfile() {
    const me = requireUserId();
    const store = load();
    return { intents: store.intents?.[me] ?? [], answers: store.answers?.[me] ?? [] };
  },

  async saveMyIntents(intents) {
    const me = requireUserId();
    const store = load();
    store.intents = { ...store.intents, [me]: [...new Set(intents)] };
    save(store);
  },

  async saveMyAnswer(answer) {
    const me = requireUserId();
    checkAnswer(answer);
    const store = load();
    const saved: PromptAnswer = {
      id: `ans_${me}_${answer.position}`,
      userId: me,
      position: answer.position,
      promptId: answer.promptId,
      kind: answer.kind,
      text: answer.text.trim(),
      audioUrl: answer.kind === "voice" ? answer.audioUrl : undefined,
    };
    const others = (store.answers?.[me] ?? []).filter((a) => a.position !== answer.position && a.promptId !== answer.promptId);
    store.answers = { ...store.answers, [me]: [...others, saved].sort((a, b) => a.position - b.position) };
    save(store);
    return saved;
  },

  async deleteMyAnswer(position) {
    const me = requireUserId();
    const store = load();
    store.answers = { ...store.answers, [me]: (store.answers?.[me] ?? []).filter((a) => a.position !== position) };
    save(store);
  },

  async uploadAnswerAudio(audio) {
    requireUserId();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error("Η ηχογράφηση δεν διαβάστηκε."));
      reader.readAsDataURL(audio);
    });
  },

  async sendLike(toUserId, options) {
    const me = requireUserId();
    checkComment(options?.comment);
    const store = load();
    if (toUserId === me) throw new Error("Δεν μπορείς να κάνεις like στον εαυτό σου.");
    if ((store.blocked[toUserId] ?? []).includes(me) || (store.blocked[me] ?? []).includes(toUserId)) {
      throw new Error("Ο χρήστης δεν είναι διαθέσιμος.");
    }
    const id = conversationIdFor(me, toUserId);
    if (store.conversations.some((c) => c.id === id)) return { matched: true, conversationId: id };

    const comment = options?.comment?.trim() || undefined;
    const likes = (store.likes ?? []).filter((l) => !(l.from === me && l.to === toUserId));
    const previous = (store.likes ?? []).find((l) => l.from === me && l.to === toUserId);
    likes.push({
      from: me,
      to: toUserId,
      answerId: options?.answerId ?? previous?.answerId,
      comment: comment ?? previous?.comment,
      at: previous?.at ?? new Date().toISOString(),
    });
    store.likes = likes;

    if (!hasMutualLike(store, me, toUserId)) {
      save(store);
      return { matched: false };
    }

    // Match: νέα συνομιλία, με τα σχόλια των δύο ως πρώτα μηνύματα (με τη σειρά των likes).
    store.conversations.push({ id, memberIds: [me, toUserId] });
    const firsts = likes
      .filter((l) => (l.from === me && l.to === toUserId) || (l.from === toUserId && l.to === me))
      .filter((l) => l.comment)
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((l, i): Message => ({
        id: uuid(),
        conversationId: id,
        senderId: l.from,
        createdAt: new Date(Date.now() + i).toISOString(),
        kind: "text",
        text: l.comment as string,
      }));
    store.messages.push(...firsts);
    save(store);
    firsts.forEach((message) => emit({ kind: "message", message }));
    return { matched: true, conversationId: id };
  },

  async getLikeState(userId) {
    const me = requireUserId();
    const store = load();
    const id = conversationIdFor(me, userId);
    const theirs = (store.likes ?? []).find((l) => l.from === userId && l.to === me);
    const answer = theirs?.answerId ? (store.answers?.[me] ?? []).find((a) => a.id === theirs.answerId) : undefined;
    return {
      iLiked: (store.likes ?? []).some((l) => l.from === me && l.to === userId),
      conversationId: store.conversations.some((c) => c.id === id) ? id : null,
      likedMe: theirs
        ? {
            answer: answer ? { promptId: answer.promptId, text: answer.text } : undefined,
            comment: theirs.comment,
            createdAt: theirs.at,
          }
        : null,
    };
  },

  async listPhotos(userIds) {
    const me = requireUserId();
    const store = load();
    const out: Record<string, ProfilePhoto[]> = {};
    for (const id of userIds) {
      const hidden = id !== me && (store.photosAfterMatch ?? []).includes(id) &&
        !store.conversations.some((c) => c.id === conversationIdFor(me, id));
      if (!hidden && store.photos?.[id]?.length) out[id] = store.photos[id];
    }
    return out;
  },

  async uploadProfilePhoto(image, position, alt) {
    const me = requireUserId();
    checkPhoto(image, alt);
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error("Η φωτογραφία δεν διαβάστηκε."));
      reader.readAsDataURL(image);
    });
    const store = load();
    const photo: ProfilePhoto = { id: uuid(), userId: me, position, url, alt: alt.trim(), aiGenerated: false };
    const list = (store.photos?.[me] ?? []).filter((p) => p.position !== position);
    store.photos = { ...store.photos, [me]: [...list, photo].sort((a, b) => a.position - b.position) };
    save(store);
    return photo;
  },

  async deleteProfilePhoto(position) {
    const me = requireUserId();
    const store = load();
    store.photos = { ...store.photos, [me]: (store.photos?.[me] ?? []).filter((p) => p.position !== position) };
    save(store);
  },

  async getPhotosAfterMatch() {
    return (load().photosAfterMatch ?? []).includes(requireUserId());
  },

  async setPhotosAfterMatch(value) {
    const me = requireUserId();
    const store = load();
    const set = new Set(store.photosAfterMatch ?? []);
    if (value) set.add(me);
    else set.delete(me);
    store.photosAfterMatch = [...set];
    save(store);
  },

  async getIntimacyState(otherUserId) {
    return intimacyState(load(), requireUserId(), otherUserId);
  },

  async setIntimacyConsent(otherUserId, consent) {
    const me = requireUserId();
    const store = load();
    const st = intimacyState(store, me, otherUserId);
    if (consent && !st.eligible) throw new Error("Μόνο μετά από match, και μόνο για ενήλικες.");
    const rest = (store.intimacyConsents ?? []).filter((c) => !(c.from === me && c.to === otherUserId));
    store.intimacyConsents = consent ? [...rest, { from: me, to: otherUserId }] : rest;
    if (!consent) {
      const id = conversationIdFor(me, otherUserId);
      store.intimateMessages = (store.intimateMessages ?? []).filter((m) => m.conversationId !== id);
    }
    save(store);
    return intimacyState(store, me, otherUserId);
  },

  async getMyBoundaries() {
    return load().boundaries?.[requireUserId()] ?? {};
  },

  async saveMyBoundaries(boundaries) {
    const me = requireUserId();
    const store = load();
    store.boundaries = { ...store.boundaries, [me]: boundaries };
    save(store);
  },

  async getPartnerBoundaries(otherUserId) {
    const me = requireUserId();
    const store = load();
    return intimacyState(store, me, otherUserId).active ? (store.boundaries?.[otherUserId] ?? {}) : null;
  },

  async listIntimateMessages(conversationId) {
    const me = requireUserId();
    const store = load();
    const conv = store.conversations.find((c) => c.id === conversationId);
    const other = conv?.memberIds.find((id) => id !== me);
    if (!other || !intimacyState(store, me, other).active) return [];
    return (store.intimateMessages ?? []).filter((m) => m.conversationId === conversationId);
  },

  async sendIntimateMessage(conversationId, text, kind = "text") {
    const me = requireUserId();
    checkIntimateText(text);
    const store = load();
    const conv = store.conversations.find((c) => c.id === conversationId);
    const other = conv?.memberIds.find((id) => id !== me);
    if (!other || !intimacyState(store, me, other).active) throw new Error("Το μήνυμα δεν στάλθηκε. Ίσως ανακλήθηκε η συναίνεση.");
    const message: IntimateMessage = { id: uuid(), conversationId, senderId: me, kind, text: text.trim(), createdAt: new Date().toISOString() };
    store.intimateMessages = [...(store.intimateMessages ?? []), message];
    save(store);
    intimateListeners.forEach((l) => l(message));
    getChannel()?.postMessage({ kind: "intimate", message });
    return message;
  },

  subscribeIntimateMessages(conversationId, onMessage) {
    const listener = (m: IntimateMessage) => {
      if (m.conversationId === conversationId) onMessage(m);
    };
    const handler = (e: MessageEvent<{ kind?: string; message?: IntimateMessage }>) => {
      if (e.data?.kind === "intimate" && e.data.message) listener(e.data.message);
    };
    intimateListeners.add(listener);
    getChannel()?.addEventListener("message", handler);
    return () => {
      intimateListeners.delete(listener);
      getChannel()?.removeEventListener("message", handler);
    };
  },

  joinCall(conversationId, onSignal, onReady) {
    const me = currentUserId() ?? "anonymous";
    const bus = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("unify-mock-call") : null;
    const handler = (e: MessageEvent<{ conversationId: string; signal: CallSignal }>) => {
      if (e.data?.conversationId === conversationId && e.data.signal.from !== me) onSignal(e.data.signal);
    };
    bus?.addEventListener("message", handler);
    queueMicrotask(() => onReady?.());
    return {
      send(signal) {
        bus?.postMessage({ conversationId, signal: { ...signal, from: me } });
      },
      leave() {
        bus?.postMessage({ conversationId, signal: { kind: "bye", from: me } });
        bus?.removeEventListener("message", handler);
        bus?.close();
      },
    };
  },

  async listLikesForMe() {
    const me = requireUserId();
    const store = load();
    return (store.likes ?? [])
      .filter((l) => l.to === me)
      .filter((l) => !store.conversations.some((c) => c.id === conversationIdFor(me, l.from)))
      .filter((l) => !(store.blocked[me] ?? []).includes(l.from) && !(store.blocked[l.from] ?? []).includes(me))
      .sort((a, b) => b.at.localeCompare(a.at))
      .flatMap((l) => {
        const from = store.profiles[l.from];
        if (!from) return [];
        const answer = l.answerId ? (store.answers?.[me] ?? []).find((a) => a.id === l.answerId) : undefined;
        return [
          {
            from,
            answer: answer ? { promptId: answer.promptId, text: answer.text } : undefined,
            comment: l.comment,
            createdAt: l.at,
          },
        ];
      });
  },
};

const intimateListeners = new Set<(m: IntimateMessage) => void>();

/** Ίδιοι όροι με τη βάση: match, 18+, χωρίς αποκλεισμό, συναίνεση και των δύο. */
function intimacyState(store: Store, me: string, other: string): IntimacyState {
  const matched = store.conversations.some((c) => c.id === conversationIdFor(me, other));
  const adults = (store.profiles[me]?.age ?? 0) >= 18 && (store.profiles[other]?.age ?? 0) >= 18;
  const blocked = (store.blocked[me] ?? []).includes(other) || (store.blocked[other] ?? []).includes(me);
  const consents = store.intimacyConsents ?? [];
  const mine = consents.some((c) => c.from === me && c.to === other);
  const theirs = consents.some((c) => c.from === other && c.to === me);
  return { iConsented: mine, eligible: matched && adults, active: matched && adults && !blocked && mine && theirs };
}

/** Για development: επαναφορά των demo δεδομένων. */
export function resetMockStore() {
  save(seed());
}
