/**
 * Supabase DataService. Ιδιοκτησία: branch `backend`.
 *
 *  - Schema + RLS: supabase/migrations/*.sql · Demo χρήστες: scripts/seed.mjs
 *  - Αποθηκεύει και μεταφέρει τα μηνύματα και τα live events ΑΥΤΟΥΣΙΑ (docs/communication-contract.md Ι2).
 *    Καμία μετατροπή εδώ: τη μετατροπή την κάνει ο παραλήπτης (`planDelivery`).
 *  - Το session μένει στο sessionStorage: ΞΕΧΩΡΙΣΤΟΣ χρήστης ανά καρτέλα, όπως στο mock.
 *  - Ποτέ περιεχόμενο μηνυμάτων ή δεδομένα αναπηρίας σε logs.
 */

import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import type { DataService } from "@/lib/contracts";
import {
  checkAnswer,
  checkComment,
  type Intent,
  type LikeState,
  type PromptAnswer,
  type PromptId,
} from "./dating";
import { checkAvatar, checkPlaceReport, type DataExtras } from "./extras";
import type { CallSignal } from "./call";
import { checkIntimateText, type Boundaries, type IntimacyState, type IntimateMessage } from "./intimacy";
import { checkPhoto, type PhotoPosition, type ProfilePhoto } from "./photos";
import type {
  AccessibilityProfile,
  AccessiblePlace,
  Conversation,
  LiveEvent,
  Message,
  PublicProfile,
} from "@/lib/types";
import { uuid } from "./uuid";

// Τα NEXT_PUBLIC_* γράφονται ρητά για να τα ενσωματώσει το Next στο bundle.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
/** Κοινός κωδικός των φανταστικών demo λογαριασμών (ίδιος με του scripts/seed.mjs). Δεν είναι secret. */
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";

export const hasSupabaseEnv = Boolean(SUPABASE_URL && SUPABASE_KEY);

/** Διάρκεια των signed URLs για τις ηχογραφήσεις. Ξαναϋπογράφονται σε κάθε ανάγνωση. */
const SIGNED_URL_SECONDS = 60 * 60;
const VOICE_BUCKET = "voice-messages";
const AVATAR_BUCKET = "avatars";

let client: SupabaseClient | null = null;

/** Lazy: δημιουργείται μόνο στον browser, την πρώτη φορά που χρειάζεται. */
function sb(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        storage: typeof window !== "undefined" ? window.sessionStorage : undefined,
        storageKey: "unify-auth",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

// ─────────────────────────────────────────────────────────────
// Γραμμές της βάσης (snake_case) ↔ τύποι της εφαρμογής (camelCase)
// ─────────────────────────────────────────────────────────────

interface ProfileRow {
  id: string;
  display_name: string;
  age: number;
  gender: string | null;
  area: string | null;
  bio: string | null;
  interests: string[] | null;
  avatar_url: string | null;
  avatar_alt: string | null;
  communication_summary: string;
  disability_note: string | null;
  voice_id: string | null;
  visible_in_discover: boolean;
  verified: boolean;
}

const PROFILE_COLUMNS =
  "id, display_name, age, gender, area, bio, interests, avatar_url, avatar_alt, communication_summary, disability_note, voice_id, visible_in_discover, verified";

function toProfile(r: ProfileRow): PublicProfile {
  return {
    id: r.id,
    displayName: r.display_name,
    age: r.age,
    gender: r.gender ?? undefined,
    area: r.area ?? undefined,
    bio: r.bio ?? undefined,
    interests: r.interests ?? [],
    avatarUrl: r.avatar_url ?? undefined,
    avatarAlt: r.avatar_alt ?? undefined,
    communicationSummary: r.communication_summary,
    disabilityNote: r.disability_note ?? undefined,
    voiceId: r.voice_id ?? undefined,
    visibleInDiscover: r.visible_in_discover,
    verified: r.verified,
  };
}

type ProfilePatch = Partial<Omit<PublicProfile, "id" | "verified">>;

const PROFILE_PATCH_COLUMNS: Record<keyof ProfilePatch, keyof ProfileRow> = {
  displayName: "display_name",
  age: "age",
  gender: "gender",
  area: "area",
  bio: "bio",
  interests: "interests",
  avatarUrl: "avatar_url",
  avatarAlt: "avatar_alt",
  communicationSummary: "communication_summary",
  disabilityNote: "disability_note",
  voiceId: "voice_id",
  visibleInDiscover: "visible_in_discover",
};

/** Όπως στο mock: ένα κλειδί με τιμή `undefined` σβήνει το πεδίο. Ό,τι δεν είναι στη λίστα (id, verified) αγνοείται. */
function toProfilePatchRow(patch: ProfilePatch): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    const column = PROFILE_PATCH_COLUMNS[key as keyof ProfilePatch];
    if (column) row[column] = value ?? null;
  }
  return row;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  created_at: string;
  kind: Message["kind"];
  text: string;
  audio_path: string | null;
  image_url: string | null;
  image_alt: string | null;
}

const MESSAGE_COLUMNS = "id, conversation_id, sender_id, created_at, kind, text, audio_path, image_url, image_alt";

/**
 * Γραμμές → Message, με το `audioUrl` ΗΔΗ υπογεγραμμένο (§3.3).
 * Αν η υπογραφή αποτύχει, το μήνυμα φτάνει χωρίς `audioUrl` (ο παραλήπτης παίρνει TTS, M7). Δεν χάνεται (Ι6).
 */
async function toMessages(rows: MessageRow[]): Promise<Message[]> {
  const paths = [...new Set(rows.map((r) => r.audio_path).filter((p): p is string => Boolean(p)))];
  const signed = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await sb().storage.from(VOICE_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl && !item.error) signed.set(item.path, item.signedUrl);
    }
  }
  return rows.map((r) => ({
    id: r.id,
    conversationId: r.conversation_id,
    senderId: r.sender_id,
    createdAt: r.created_at,
    kind: r.kind,
    text: r.text,
    audioUrl: r.audio_path ? signed.get(r.audio_path) : undefined,
    imageUrl: r.image_url ?? undefined,
    imageAlt: r.image_alt ?? undefined,
  }));
}

interface PlaceRow {
  id: string;
  name: string;
  category: AccessiblePlace["category"];
  area: string;
  address: string;
  features: AccessiblePlace["features"];
  verified: boolean;
  notes: string | null;
}

function toPlace(r: PlaceRow): AccessiblePlace {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    area: r.area,
    address: r.address,
    features: r.features,
    verified: r.verified,
    notes: r.notes ?? undefined,
  };
}

// ─────────────────────────────────────────────────────────────
// Βοηθητικά
// ─────────────────────────────────────────────────────────────

/** Πετάει ένα κατανοητό ελληνικό μήνυμα. Η αιτία (σφάλμα της βάσης) μένει στο `cause` για debugging. */
function fail(message: string, cause?: unknown): never {
  throw new Error(message, { cause });
}

async function currentUserId(): Promise<string | null> {
  const { data } = await sb().auth.getSession();
  return data.session?.user.id ?? null;
}

async function requireUserId(): Promise<string> {
  return (await currentUserId()) ?? fail("Δεν υπάρχει συνδεδεμένος χρήστης");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function fetchProfile(userId: string): Promise<PublicProfile | null> {
  if (!UUID_RE.test(userId)) return null;
  const { data, error } = await sb().from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle();
  if (error) fail("Το προφίλ δεν φορτώθηκε.", error);
  return data ? toProfile(data as ProfileRow) : null;
}

// Demo λογαριασμοί: id ή slug (π.χ. "demo-maria") → email
interface DemoAccount {
  profile: PublicProfile;
  slug: string;
  email: string;
}
let demoAccounts: DemoAccount[] | null = null;

async function loadDemoAccounts(): Promise<DemoAccount[]> {
  const { data, error } = await sb().rpc("list_demo_accounts");
  if (error) fail("Οι demo λογαριασμοί δεν φορτώθηκαν.", error);
  const rows = (data ?? []) as { profile: ProfileRow; email: string }[];
  demoAccounts = rows.map((r) => ({
    profile: toProfile(r.profile),
    email: r.email,
    slug: `demo-${r.email.split("@")[0]}`,
  }));
  return demoAccounts;
}

async function loadConversations(onlyIds?: string[]): Promise<Conversation[]> {
  let query = sb().from("conversations").select("id, created_at, conversation_members(user_id)");
  if (onlyIds) query = query.in("id", onlyIds);
  const { data, error } = await query;
  if (error) fail("Οι συνομιλίες δεν φορτώθηκαν.", error);

  const rows = (data ?? []) as { id: string; created_at: string; conversation_members: { user_id: string }[] }[];
  if (rows.length === 0) return [];

  const { data: lastRows, error: lastError } = await sb()
    .from("conversation_last_messages")
    .select(MESSAGE_COLUMNS)
    .in(
      "conversation_id",
      rows.map((r) => r.id),
    );
  if (lastError) fail("Οι συνομιλίες δεν φορτώθηκαν.", lastError);
  const lastMessages = new Map((await toMessages((lastRows ?? []) as MessageRow[])).map((m) => [m.conversationId, m]));

  return rows
    .map((r) => ({
      conversation: {
        id: r.id,
        memberIds: r.conversation_members.map((m) => m.user_id),
        lastMessage: lastMessages.get(r.id),
      } satisfies Conversation,
      sortKey: lastMessages.get(r.id)?.createdAt ?? r.created_at,
    }))
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey)) // πιο πρόσφατη δραστηριότητα πρώτα
    .map((x) => x.conversation);
}

/** Live rooms που κλείνουν: ένα νέο join στο ίδιο room περιμένει πρώτα να κλείσει το παλιό κανάλι
 * (το supabase-js θα επέστρεφε αλλιώς το ίδιο, μισοκλεισμένο κανάλι, π.χ. στο React StrictMode). */
const closingLiveRooms = new Map<string, Promise<unknown>>();

const PROMPT_AUDIO_BUCKET = "prompt-audio";
const PHOTO_BUCKET = "profile-photos";
const INTENT_ORDER: Intent[] = ["friendship", "relationship", "intimacy"];

interface AnswerRow {
  id: string;
  user_id: string;
  position: 1 | 2 | 3;
  prompt_id: PromptId;
  kind: "text" | "voice";
  text: string;
  audio_path: string | null;
}

const ANSWER_COLUMNS = "id, user_id, position, prompt_id, kind, text, audio_path";

/** Γραμμές → PromptAnswer, με την ηχογράφηση ΗΔΗ υπογεγραμμένη. Αν η υπογραφή αποτύχει: μόνο κείμενο (TTS). */
async function toAnswers(rows: AnswerRow[]): Promise<PromptAnswer[]> {
  const paths = rows.map((r) => r.audio_path).filter((p): p is string => Boolean(p));
  const signed = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await sb().storage.from(PROMPT_AUDIO_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
    for (const item of data ?? []) if (item.path && item.signedUrl && !item.error) signed.set(item.path, item.signedUrl);
  }
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    position: r.position,
    promptId: r.prompt_id,
    kind: r.kind,
    text: r.text,
    audioUrl: r.audio_path ? signed.get(r.audio_path) : undefined,
  }));
}

interface IntimateRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  kind: "text" | "voice";
  text: string;
  created_at: string;
}

const toIntimate = (r: IntimateRow): IntimateMessage => ({
  id: r.id,
  conversationId: r.conversation_id,
  senderId: r.sender_id,
  kind: r.kind,
  text: r.text,
  createdAt: r.created_at,
});

function toIntimacyState(data: unknown): IntimacyState {
  const d = (data ?? {}) as { i_consented?: boolean; active?: boolean; eligible?: boolean };
  return { iConsented: Boolean(d.i_consented), active: Boolean(d.active), eligible: Boolean(d.eligible) };
}

function audioExtension(mimeType: string): string {
  if (mimeType === "audio/mp4") return "m4a";
  if (mimeType === "audio/ogg") return "ogg";
  if (mimeType === "audio/mpeg") return "mp3";
  if (mimeType === "audio/wav") return "wav";
  return "webm";
}

// ─────────────────────────────────────────────────────────────
// DataService
// ─────────────────────────────────────────────────────────────

export const supabaseData: DataService = {
  // ── Ταυτότητα ──
  async listDemoAccounts() {
    return (await loadDemoAccounts()).map((a) => a.profile);
  },

  async signInAsDemo(userId) {
    if (!DEMO_PASSWORD) fail("Λείπει το NEXT_PUBLIC_DEMO_PASSWORD από το .env.local.");
    const accounts = demoAccounts ?? (await loadDemoAccounts());
    const account = accounts.find((a) => a.profile.id === userId || a.slug === userId);
    if (!account) fail(`Άγνωστος demo χρήστης: ${userId}`);

    const { data, error } = await sb().auth.signInWithPassword({ email: account.email, password: DEMO_PASSWORD });
    if (error || !data.user) fail("Η σύνδεση δεν έγινε. Δοκίμασε ξανά.", error);
    return (await fetchProfile(data.user.id)) ?? account.profile;
  },

  async getCurrentUser() {
    const me = await currentUserId();
    return me ? fetchProfile(me) : null;
  },

  async signOut() {
    // "local": μόνο αυτή η καρτέλα (ο ίδιος demo χρήστης μπορεί να είναι συνδεδεμένος και αλλού)
    await sb().auth.signOut({ scope: "local" });
  },

  // ── Προφίλ ──
  async getProfile(userId) {
    return fetchProfile(userId);
  },

  async updateMyProfile(patch) {
    const me = await requireUserId();
    const { data, error } = await sb()
      .from("profiles")
      .update(toProfilePatchRow(patch))
      .eq("id", me)
      .select(PROFILE_COLUMNS)
      .single();
    if (error || !data) fail("Το προφίλ δεν αποθηκεύτηκε.", error);
    const row = data as ProfileRow;
    if ("avatarUrl" in patch) await cleanupOldAvatars(me, row.avatar_url).catch(() => undefined);
    return toProfile(row);
  },

  async getMyAccessibilityProfile() {
    const me = await currentUserId();
    if (!me) return null;
    // Το RLS επιστρέφει ΜΟΝΟ το δικό μου, ό,τι κι αν ζητήσω. Το φίλτρο είναι για σαφήνεια.
    const { data, error } = await sb()
      .from("accessibility_profiles")
      .select("user_id, needs, prefs")
      .eq("user_id", me)
      .maybeSingle();
    if (error) fail("Οι ρυθμίσεις επικοινωνίας δεν φορτώθηκαν.", error);
    if (!data) return null;
    const row = data as { user_id: string; needs: AccessibilityProfile["needs"]; prefs: AccessibilityProfile["prefs"] };
    return { userId: row.user_id, needs: row.needs, prefs: row.prefs };
  },

  async saveMyAccessibilityProfile(profile) {
    const me = await requireUserId();
    const { error } = await sb()
      .from("accessibility_profiles")
      .upsert({ user_id: me, needs: profile.needs, prefs: profile.prefs, updated_at: new Date().toISOString() });
    if (error) fail("Οι ρυθμίσεις επικοινωνίας δεν αποθηκεύτηκαν.", error);
  },

  // ── Ανακάλυψη ──
  async listDiscover() {
    const me = await requireUserId();
    // Όσοι με έχουν μπλοκάρει κρύβονται ήδη από το RLS. Εδώ βγάζω όσους έχω μπλοκάρει εγώ.
    const [profiles, blocks] = await Promise.all([
      sb().from("profiles").select(PROFILE_COLUMNS).eq("visible_in_discover", true).neq("id", me).order("display_name"),
      sb().from("blocks").select("blocked_id").eq("blocker_id", me),
    ]);
    if (profiles.error || blocks.error) fail("Η Ανακάλυψη δεν φορτώθηκε.", profiles.error ?? blocks.error);
    const blocked = new Set((blocks.data ?? []).map((b) => (b as { blocked_id: string }).blocked_id));
    return (profiles.data as ProfileRow[]).filter((p) => !blocked.has(p.id)).map(toProfile);
  },

  // ── Συνομιλίες ──
  async listConversations() {
    await requireUserId();
    return loadConversations();
  },

  async getOrCreateConversation(otherUserId) {
    await requireUserId();
    const { data, error } = await sb().rpc("get_or_create_conversation", { other_user_id: otherUserId });
    if (error || !data) fail("Η συνομιλία δεν άνοιξε. Ο χρήστης μπορεί να μην είναι διαθέσιμος.", error);
    const [conversation] = await loadConversations([data as string]);
    return conversation ?? fail("Η συνομιλία δεν άνοιξε.");
  },

  async listMessages(conversationId) {
    const { data, error } = await sb()
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    if (error) fail("Τα μηνύματα δεν φορτώθηκαν.", error);
    return toMessages((data ?? []) as MessageRow[]);
  },

  async sendMessage(input) {
    await requireUserId();
    if (!input.text.trim()) fail("Το μήνυμα είναι κενό. Γράψε ή πες κάτι πριν το στείλεις.");
    // Δεκτή μόνο ηχογράφηση από το uploadVoiceNote ΑΥΤΗΣ της συνομιλίας. Αλλιώς στέλνουμε μόνο το κείμενο,
    // για να μη χαθεί το μήνυμα (Ι6).
    const audioPath = input.audioUrl?.startsWith(`${input.conversationId}/`) ? input.audioUrl : null;
    // id, sender_id, created_at τα γράφει η βάση (trigger) από το session.
    const { data, error } = await sb()
      .from("messages")
      .insert({
        conversation_id: input.conversationId,
        kind: input.kind,
        text: input.text,
        audio_path: audioPath,
        image_url: input.imageUrl ?? null,
        image_alt: input.imageAlt ?? null,
      })
      .select(MESSAGE_COLUMNS)
      .single();
    if (error || !data) fail("Το μήνυμα δεν στάλθηκε. Έλεγξε τη σύνδεση και πάτα ξανά «Αποστολή».", error);
    const [message] = await toMessages([data as MessageRow]);
    return message;
  },

  async uploadVoiceNote(conversationId, audio) {
    await requireUserId();
    const contentType = (audio.type || "audio/webm").split(";")[0].trim();
    const path = `${conversationId}/${uuid()}.${audioExtension(contentType)}`;
    // Το RLS του Storage επιτρέπει upload μόνο σε μέλη της συνομιλίας.
    const { error } = await sb().storage.from(VOICE_BUCKET).upload(path, audio, { contentType, upsert: false });
    if (error) fail("Η ηχογράφηση δεν ανέβηκε. Το μήνυμα θα σταλεί μόνο ως κείμενο.", error);
    return path;
  },

  subscribeToMessages(conversationId, onMessage) {
    let active = true;
    let joinedOnce = false;
    const seen = new Set<string>();
    const deliver = (m: Message) => {
      if (!active || seen.has(m.id)) return;
      seen.add(m.id);
      onMessage(m);
    };

    // Μοναδικό topic ανά συνδρομή: το supabase-js επιστρέφει το ΙΔΙΟ κανάλι για ίδιο topic,
    // και το removeChannel μιας οθόνης θα έκοβε και την άλλη.
    const channel = sb()
      .channel(`messages:${conversationId}:${uuid()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        async (payload) => {
          const [message] = await toMessages([payload.new as MessageRow]);
          deliver(message);
        },
      );

    void (async () => {
      await sb().realtime.setAuth(); // το JWT του χρήστη, για να εφαρμοστεί το RLS στο realtime
      if (!active) return;
      channel.subscribe(async (status) => {
        if (status !== "SUBSCRIBED") return;
        // Επανασύνδεση (§7): ό,τι ήρθε όσο ήμασταν εκτός, χωρίς διπλά (συγχώνευση κατά id).
        // Στην πρώτη σύνδεση απλώς σημειώνω τι υπάρχει: την αρχική λίστα τη φέρνει η οθόνη με listMessages.
        const firstJoin = !joinedOnce;
        joinedOnce = true;
        const messages = await supabaseData.listMessages(conversationId).catch(() => null);
        for (const m of messages ?? []) {
          if (firstJoin) seen.add(m.id);
          else deliver(m);
        }
      });
    })();

    return () => {
      active = false;
      void sb().removeChannel(channel);
    };
  },

  // ── Live mode: Broadcast + Presence, χωρίς αποθήκευση, χωρίς echo (§3.2) ──
  joinLiveRoom(roomId, onEvent, onStatus) {
    let me: string | null = null;
    let channel: RealtimeChannel | null = null;
    let ready = false;
    let left = false;
    let lastStatus: "connected" | "lost" | null = null;
    const queue: LiveEvent[] = [];

    // Μόνο αλλαγές κατάστασης (όχι ένα "lost" σε κάθε αποτυχημένη επανασύνδεση), και τίποτα μετά το leave().
    const report = (status: "connected" | "lost") => {
      if (left || status === lastStatus) return;
      lastStatus = status;
      onStatus?.(status);
    };

    const push = (event: LiveEvent) => {
      // Το senderId το βάζουμε εμείς από το session, όχι ο caller.
      void channel?.send({ type: "broadcast", event: "live", payload: { ...event, senderId: me } });
    };

    void (async () => {
      me = await currentUserId();
      if (left) return;
      if (!me) return report("lost"); // χωρίς σύνδεση χρήστη δεν μπαίνουμε σε private room
      await closingLiveRooms.get(roomId);
      try {
        await sb().realtime.setAuth();
      } catch {
        return report("lost");
      }
      if (left) return;

      // Private κανάλι: το RLS (realtime.messages) αφήνει μόνο τα μέλη της συνομιλίας `roomId`.
      const ch = sb().channel(`live:${roomId}`, {
        config: { private: true, broadcast: { self: false }, presence: { key: me } },
      });
      channel = ch;
      ch.on("broadcast", { event: "live" }, ({ payload }) => {
        const event = payload as LiveEvent;
        if (event.senderId !== me) onEvent(event);
      })
        // presence: «Ο Νίκος μπήκε / βγήκε» (L14). Πιάνει και το κλείσιμο καρτέλας ή την απώλεια σύνδεσης.
        .on("presence", { event: "join" }, ({ key }) => {
          if (key !== me) onEvent({ type: "presence", senderId: key, status: "joined", at: Date.now() });
        })
        .on("presence", { event: "leave" }, ({ key }) => {
          if (key !== me) onEvent({ type: "presence", senderId: key, status: "left", at: Date.now() });
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            ready = true;
            report("connected");
            await ch.track({ at: Date.now() });
            queue.splice(0).forEach(push);
          } else {
            // CHANNEL_ERROR / TIMED_OUT / CLOSED. Το supabase-js ξαναπροσπαθεί μόνο του → "connected" ξανά.
            ready = false;
            report("lost");
          }
        });
    })();

    return {
      send(event) {
        if (left) return;
        if (ready) push(event);
        else queue.push(event); // πριν ολοκληρωθεί η σύνδεση
      },
      leave() {
        left = true;
        ready = false;
        if (channel) {
          const ch = channel;
          channel = null;
          // Το removeChannel κάνει unsubscribe: οι άλλοι παίρνουν presence "leave".
          const closing = sb()
            .removeChannel(ch)
            .catch(() => undefined)
            .finally(() => {
              if (closingLiveRooms.get(roomId) === closing) closingLiveRooms.delete(roomId);
            });
          closingLiveRooms.set(roomId, closing);
        }
      },
    };
  },

  // ── Ασφάλεια ──
  async blockUser(userId) {
    const me = await requireUserId();
    const { error } = await sb().from("blocks").insert({ blocker_id: me, blocked_id: userId });
    if (error && error.code !== "23505") fail("Ο αποκλεισμός δεν έγινε. Δοκίμασε ξανά.", error); // 23505: ήδη μπλοκαρισμένος
  },

  async reportUser(userId, reason) {
    const me = await requireUserId();
    const { error } = await sb().from("reports").insert({ reporter_id: me, reported_id: userId, reason });
    if (error) fail("Η αναφορά δεν στάλθηκε. Δοκίμασε ξανά.", error);
  },

  // ── Χώροι (P2) ──
  async listPlaces() {
    const { data, error } = await sb().from("places").select("*").order("name");
    if (error) fail("Οι χώροι δεν φορτώθηκαν.", error);
    return ((data ?? []) as PlaceRow[]).map(toPlace);
  },
};

/** Ό,τι δεν είναι (ακόμα) στο `DataService`. Βλ. extras.ts. */
export const supabaseExtras: DataExtras = {
  async placesForPair(otherUserId) {
    await requireUserId();
    // Υπολογίζεται στη βάση (`places_for_pair`): οι ανάγκες του άλλου δεν φτάνουν ποτέ σε αυτόν τον client.
    const { data, error } = await sb().rpc("places_for_pair", { other_user_id: otherUserId });
    if (error) fail("Οι κοινοί χώροι δεν φορτώθηκαν.", error);
    return ((data ?? []) as PlaceRow[]).map(toPlace);
  },

  async getAuthHeaders(): Promise<Record<string, string>> {
    const { data } = await sb().auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  },

  async uploadAvatar(image) {
    const me = await requireUserId();
    checkAvatar(image);
    const ext = image.type === "image/png" ? "png" : image.type === "image/webp" ? "webp" : "jpg";
    // Νέο αρχείο κάθε φορά (όχι overwrite): η τρέχουσα φωτογραφία μένει μέχρι να εγκριθεί η νέα.
    const path = `${me}/${uuid()}.${ext}`;
    const { error } = await sb().storage.from(AVATAR_BUCKET).upload(path, image, { contentType: image.type });
    if (error) fail("Η φωτογραφία δεν ανέβηκε. Δοκίμασε ξανά.", error);
    return sb().storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  },

  async deleteMyAccount() {
    await requireUserId();
    // 1. Τα αρχεία μου (ηχογραφήσεις, avatars): δεν σβήνονται με cascade.
    const { data: objects, error } = await sb().rpc("my_storage_objects");
    if (error) fail("Η διαγραφή δεν ξεκίνησε. Ο λογαριασμός σου δεν άλλαξε. Δοκίμασε ξανά.", error);
    const byBucket = new Map<string, string[]>();
    for (const o of (objects ?? []) as { bucket_id: string; name: string }[]) {
      byBucket.set(o.bucket_id, [...(byBucket.get(o.bucket_id) ?? []), o.name]);
    }
    for (const [bucket, paths] of byBucket) {
      const { error: removeError } = await sb().storage.from(bucket).remove(paths);
      if (removeError) fail("Η διαγραφή δεν ολοκληρώθηκε. Δοκίμασε ξανά.", removeError);
    }
    // 2. Ο λογαριασμός: cascade σε profile, accessibility profile, μηνύματα, blocks, reports.
    const { error: deleteError } = await sb().rpc("delete_my_account");
    if (deleteError) fail("Η διαγραφή δεν ολοκληρώθηκε. Δοκίμασε ξανά.", deleteError);
    demoAccounts = null;
    await sb()
      .auth.signOut({ scope: "local" })
      .catch(() => undefined);
  },

  async reportPlaceProblem(placeId, description) {
    const me = await requireUserId();
    checkPlaceReport(description);
    const { error } = await sb()
      .from("place_reports")
      .insert({ place_id: placeId, reporter_id: me, description: description.trim() });
    if (error) fail("Η αναφορά δεν στάλθηκε. Δοκίμασε ξανά.", error);
  },

  // ── Γνωριμίες ──
  async getDatingProfile(userId) {
    await requireUserId();
    if (!UUID_RE.test(userId)) return { intents: [], answers: [] };
    const [intents, answers] = await Promise.all([
      sb().rpc("intents_of", { other: userId }),
      sb().from("prompt_answers").select(ANSWER_COLUMNS).eq("user_id", userId).order("position"),
    ]);
    if (intents.error || answers.error) fail("Το προφίλ δεν φορτώθηκε.", intents.error ?? answers.error);
    return { intents: (intents.data ?? []) as Intent[], answers: await toAnswers((answers.data ?? []) as AnswerRow[]) };
  },

  async getMyDatingProfile() {
    const me = await requireUserId();
    const [intents, answers] = await Promise.all([
      sb().from("user_intents").select("friendship, relationship, intimacy").eq("user_id", me).maybeSingle(),
      sb().from("prompt_answers").select(ANSWER_COLUMNS).eq("user_id", me).order("position"),
    ]);
    if (intents.error || answers.error) fail("Το προφίλ δεν φορτώθηκε.", intents.error ?? answers.error);
    const row = intents.data as { friendship: boolean; relationship: boolean; intimacy: boolean } | null;
    const list: Intent[] = row ? INTENT_ORDER.filter((i) => row[i]) : [];
    return { intents: list, answers: await toAnswers((answers.data ?? []) as AnswerRow[]) };
  },

  async saveMyIntents(intents) {
    const me = await requireUserId();
    const { error } = await sb()
      .from("user_intents")
      .upsert({
        user_id: me,
        friendship: intents.includes("friendship"),
        relationship: intents.includes("relationship"),
        intimacy: intents.includes("intimacy"),
        updated_at: new Date().toISOString(),
      });
    if (error) fail("Η πρόθεση δεν αποθηκεύτηκε. Δοκίμασε ξανά.", error);
  },

  async saveMyAnswer(answer) {
    const me = await requireUserId();
    checkAnswer(answer);
    const audioPath = answer.kind === "voice" && answer.audioUrl?.startsWith(`${me}/`) ? answer.audioUrl : null;
    // Αν η ίδια ερώτηση ήταν σε άλλη θέση, φεύγει από εκεί (μία απάντηση ανά ερώτηση).
    await sb().from("prompt_answers").delete().eq("user_id", me).eq("prompt_id", answer.promptId).neq("position", answer.position);
    const { data, error } = await sb()
      .from("prompt_answers")
      .upsert(
        {
          user_id: me,
          position: answer.position,
          prompt_id: answer.promptId,
          kind: answer.kind,
          text: answer.text.trim(),
          audio_path: audioPath,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,position" },
      )
      .select(ANSWER_COLUMNS)
      .single();
    if (error || !data) fail("Η απάντηση δεν αποθηκεύτηκε. Δοκίμασε ξανά.", error);
    const [saved] = await toAnswers([data as AnswerRow]);
    return saved;
  },

  async deleteMyAnswer(position) {
    const me = await requireUserId();
    const { data } = await sb().from("prompt_answers").select("audio_path").eq("user_id", me).eq("position", position).maybeSingle();
    const { error } = await sb().from("prompt_answers").delete().eq("user_id", me).eq("position", position);
    if (error) fail("Η απάντηση δεν σβήστηκε. Δοκίμασε ξανά.", error);
    const audio = (data as { audio_path: string | null } | null)?.audio_path;
    if (audio) await sb().storage.from(PROMPT_AUDIO_BUCKET).remove([audio]);
  },

  async uploadAnswerAudio(audio) {
    const me = await requireUserId();
    const contentType = (audio.type || "audio/webm").split(";")[0].trim();
    const path = `${me}/${uuid()}.${audioExtension(contentType)}`;
    const { error } = await sb().storage.from(PROMPT_AUDIO_BUCKET).upload(path, audio, { contentType, upsert: false });
    if (error) fail("Η ηχογράφηση δεν ανέβηκε. Η απάντηση θα αποθηκευτεί μόνο ως κείμενο.", error);
    return path;
  },

  async sendLike(toUserId, options) {
    await requireUserId();
    checkComment(options?.comment);
    const { data, error } = await sb().rpc("send_like", {
      to_user: toUserId,
      answer: options?.answerId ?? null,
      comment: options?.comment?.trim() || null,
    });
    if (error || !data) fail("Το like δεν στάλθηκε. Δοκίμασε ξανά.", error);
    const result = data as { matched: boolean; conversation_id?: string };
    return { matched: result.matched, conversationId: result.conversation_id ?? undefined };
  },

  async getLikeState(userId) {
    await requireUserId();
    const empty: LikeState = { iLiked: false, likedMe: null, conversationId: null };
    if (!UUID_RE.test(userId)) return empty;
    const { data, error } = await sb().rpc("like_state", { other: userId });
    if (error) fail("Η κατάσταση γνωριμίας δεν φορτώθηκε.", error);
    if (!data) return empty;
    const row = data as {
      i_liked: boolean;
      liked_me: { prompt_id: PromptId | null; answer_text: string | null; comment: string | null; created_at: string } | null;
      conversation_id: string | null;
    };
    return {
      iLiked: row.i_liked,
      conversationId: row.conversation_id,
      likedMe: row.liked_me
        ? {
            answer: row.liked_me.prompt_id && row.liked_me.answer_text
              ? { promptId: row.liked_me.prompt_id, text: row.liked_me.answer_text }
              : undefined,
            comment: row.liked_me.comment ?? undefined,
            createdAt: row.liked_me.created_at,
          }
        : null,
    };
  },

  async listLikesForMe() {
    await requireUserId();
    const { data, error } = await sb().rpc("list_likes_for_me");
    if (error) fail("Τα likes δεν φορτώθηκαν.", error);
    const rows = (data ?? []) as {
      from_id: string;
      prompt_id: PromptId | null;
      answer_text: string | null;
      comment: string | null;
      created_at: string;
    }[];
    const profiles = await Promise.all(rows.map((r) => fetchProfile(r.from_id)));
    return rows.flatMap((r, i) => {
      const from = profiles[i];
      if (!from) return [];
      return [
        {
          from,
          answer: r.prompt_id && r.answer_text ? { promptId: r.prompt_id, text: r.answer_text } : undefined,
          comment: r.comment ?? undefined,
          createdAt: r.created_at,
        },
      ];
    });
  },

  // ── Φωτογραφίες προφίλ ──
  async listPhotos(userIds) {
    await requireUserId();
    const ids = userIds.filter((id) => UUID_RE.test(id));
    const out: Record<string, ProfilePhoto[]> = {};
    if (ids.length === 0) return out;
    // Το RLS (can_see_photos) αφήνει μόνο όσες επιτρέπεται να δω (π.χ. όχι πριν το match, αν το ζήτησε).
    const { data, error } = await sb()
      .from("profile_photos")
      .select("id, user_id, position, path, alt, ai_generated")
      .in("user_id", ids)
      .order("position");
    if (error) fail("Οι φωτογραφίες δεν φορτώθηκαν.", error);
    const rows = (data ?? []) as {
      id: string;
      user_id: string;
      position: PhotoPosition;
      path: string;
      alt: string;
      ai_generated: boolean;
    }[];
    const signed = new Map<string, string>();
    if (rows.length > 0) {
      const { data: urls } = await sb()
        .storage.from(PHOTO_BUCKET)
        .createSignedUrls(
          rows.map((r) => r.path),
          SIGNED_URL_SECONDS,
        );
      for (const u of urls ?? []) if (u.path && u.signedUrl && !u.error) signed.set(u.path, u.signedUrl);
    }
    for (const r of rows) {
      const url = signed.get(r.path);
      if (!url) continue;
      (out[r.user_id] ??= []).push({
        id: r.id,
        userId: r.user_id,
        position: r.position,
        url,
        alt: r.alt,
        aiGenerated: r.ai_generated,
      });
    }
    return out;
  },

  async uploadProfilePhoto(image, position, alt) {
    const me = await requireUserId();
    checkPhoto(image, alt);
    const ext = image.type === "image/png" ? "png" : image.type === "image/webp" ? "webp" : "jpg";
    const path = `${me}/${uuid()}.${ext}`;
    const up = await sb().storage.from(PHOTO_BUCKET).upload(path, image, { contentType: image.type });
    if (up.error) fail("Η φωτογραφία δεν ανέβηκε. Δοκίμασε ξανά.", up.error);
    // Η παλιά φωτογραφία της ίδιας θέσης φεύγει (και από το Storage).
    const { data: old } = await sb().from("profile_photos").select("path").eq("user_id", me).eq("position", position).maybeSingle();
    const { data, error } = await sb()
      .from("profile_photos")
      .upsert({ user_id: me, position, path, alt: alt.trim(), ai_generated: false }, { onConflict: "user_id,position" })
      .select("id")
      .single();
    if (error || !data) fail("Η φωτογραφία δεν αποθηκεύτηκε. Δοκίμασε ξανά.", error);
    const oldPath = (old as { path: string } | null)?.path;
    if (oldPath && oldPath !== path) await sb().storage.from(PHOTO_BUCKET).remove([oldPath]);
    const { data: url } = await sb().storage.from(PHOTO_BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
    return {
      id: (data as { id: string }).id,
      userId: me,
      position,
      url: url?.signedUrl ?? "",
      alt: alt.trim(),
      aiGenerated: false,
    };
  },

  async deleteProfilePhoto(position) {
    const me = await requireUserId();
    const { data } = await sb().from("profile_photos").select("path").eq("user_id", me).eq("position", position).maybeSingle();
    const { error } = await sb().from("profile_photos").delete().eq("user_id", me).eq("position", position);
    if (error) fail("Η φωτογραφία δεν σβήστηκε. Δοκίμασε ξανά.", error);
    const path = (data as { path: string } | null)?.path;
    if (path) await sb().storage.from(PHOTO_BUCKET).remove([path]);
  },

  async getPhotosAfterMatch() {
    const me = await requireUserId();
    const { data } = await sb().from("profiles").select("photos_after_match").eq("id", me).maybeSingle();
    return Boolean((data as { photos_after_match?: boolean } | null)?.photos_after_match);
  },

  async setPhotosAfterMatch(value) {
    const me = await requireUserId();
    const { error } = await sb().from("profiles").update({ photos_after_match: value }).eq("id", me);
    if (error) fail("Η ρύθμιση δεν αποθηκεύτηκε. Δοκίμασε ξανά.", error);
  },

  // ── Έρωτας · 18+ ──
  async getIntimacyState(otherUserId) {
    await requireUserId();
    if (!UUID_RE.test(otherUserId)) return { iConsented: false, active: false, eligible: false };
    const { data, error } = await sb().rpc("intimacy_state", { other: otherUserId });
    if (error) fail("Η κατάσταση δεν φορτώθηκε.", error);
    return toIntimacyState(data);
  },

  async setIntimacyConsent(otherUserId, consent) {
    await requireUserId();
    const { data, error } = await sb().rpc("set_intimacy_consent", { other: otherUserId, consent });
    if (error) fail(consent ? "Η συναίνεση δεν καταχωρίστηκε. Δοκίμασε ξανά." : "Η ανάκληση δεν έγινε. Δοκίμασε ξανά.", error);
    return toIntimacyState(data);
  },

  async getMyBoundaries() {
    const me = await requireUserId();
    const { data, error } = await sb().from("boundaries").select("map").eq("user_id", me).maybeSingle();
    if (error) fail("Τα όριά σου δεν φορτώθηκαν.", error);
    return ((data as { map: Boundaries } | null)?.map ?? {}) as Boundaries;
  },

  async saveMyBoundaries(boundaries) {
    const me = await requireUserId();
    const { error } = await sb()
      .from("boundaries")
      .upsert({ user_id: me, map: boundaries, updated_at: new Date().toISOString() });
    if (error) fail("Τα όριά σου δεν αποθηκεύτηκαν. Δοκίμασε ξανά.", error);
  },

  async getPartnerBoundaries(otherUserId) {
    await requireUserId();
    const { data, error } = await sb().rpc("boundaries_of", { other: otherUserId });
    if (error) fail("Τα όρια δεν φορτώθηκαν.", error);
    return (data as Boundaries | null) ?? null;
  },

  async listIntimateMessages(conversationId) {
    await requireUserId();
    const { data, error } = await sb()
      .from("intimate_messages")
      .select("id, conversation_id, sender_id, kind, text, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at");
    if (error) fail("Τα μηνύματα δεν φορτώθηκαν.", error);
    return ((data ?? []) as IntimateRow[]).map(toIntimate);
  },

  async sendIntimateMessage(conversationId, text, kind = "text") {
    await requireUserId();
    checkIntimateText(text);
    const { data, error } = await sb()
      .from("intimate_messages")
      .insert({ conversation_id: conversationId, text: text.trim(), kind })
      .select("id, conversation_id, sender_id, kind, text, created_at")
      .single();
    if (error || !data) fail("Το μήνυμα δεν στάλθηκε. Ίσως ανακλήθηκε η συναίνεση.", error);
    return toIntimate(data as IntimateRow);
  },

  subscribeIntimateMessages(conversationId, onMessage) {
    let active = true;
    const channel = sb()
      .channel(`intimate:${conversationId}:${uuid()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "intimate_messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          if (active) onMessage(toIntimate(payload.new as IntimateRow));
        },
      );
    void (async () => {
      await sb().realtime.setAuth();
      if (active) channel.subscribe();
    })();
    return () => {
      active = false;
      void sb().removeChannel(channel);
    };
  },

  // ── Βιντεοκλήση: χειραψία WebRTC σε private κανάλι (μόνο τα μέλη) ──
  joinCall(conversationId, onSignal, onReady) {
    let me: string | null = null;
    let channel: RealtimeChannel | null = null;
    let left = false;
    const queue: object[] = [];
    const push = (signal: object) =>
      void channel?.send({ type: "broadcast", event: "rtc", payload: { ...signal, from: me } });
    void (async () => {
      me = await currentUserId();
      if (!me || left) return;
      await sb().realtime.setAuth();
      if (left) return;
      const ch = sb().channel(`call:${conversationId}`, { config: { private: true, broadcast: { self: false } } });
      channel = ch;
      ch.on("broadcast", { event: "rtc" }, ({ payload }) => {
        const signal = payload as CallSignal;
        if (signal.from !== me) onSignal(signal);
      }).subscribe((status) => {
        if (status === "SUBSCRIBED") {
          queue.splice(0).forEach(push);
          onReady?.();
        }
      });
    })();
    return {
      send(signal) {
        if (left) return;
        if (channel?.state === "joined") push(signal);
        else queue.push(signal);
      },
      leave() {
        left = true;
        if (channel) {
          push({ kind: "bye" });
          void sb().removeChannel(channel);
          channel = null;
        }
      },
    };
  },
};

/** Μετά την αλλαγή avatar: σβήνει τις παλιές φωτογραφίες του φακέλου μου (best effort). */
async function cleanupOldAvatars(me: string, currentUrl: string | null) {
  const marker = `/object/public/${AVATAR_BUCKET}/`;
  const current = currentUrl?.includes(marker) ? decodeURIComponent(currentUrl.split(marker)[1]) : null;
  const { data } = await sb().storage.from(AVATAR_BUCKET).list(me);
  const old = (data ?? []).map((f) => `${me}/${f.name}`).filter((path) => path !== current);
  if (old.length > 0) await sb().storage.from(AVATAR_BUCKET).remove(old);
}
