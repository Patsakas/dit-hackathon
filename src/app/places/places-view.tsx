"use client";

/**
 * Προσβάσιμοι χώροι (P2), με την εμφάνιση της «Γέφυρας Χώρου». Κανόνες: docs/accessibility-rules.md §6.
 *  - Με συνομιλητή (`?with=`): «Μέρος για τους δυο σας», επιλογή χώρου και «Πρότεινέ το» → ανοίγει η
 *    συνομιλία με την πρόταση ΣΤΟ ΠΕΔΙΟ (όχι αποστολή: ο χρήστης αποφασίζει). Ποτέ απόσταση σε μέτρα.
 *  - Ποτέ γενικό σήμα «Προσβάσιμο». Μόνο συγκεκριμένα χαρακτηριστικά, ως ΚΕΙΜΕΝΟ.
 *  - Λέμε ρητά τι ΔΕΝ έχει καταγραφεί (αδιάσπαστη αλυσίδα: φτάνω → μπαίνω → κινούμαι → εξυπηρετούμαι → τουαλέτα).
 *  - «Επαληθευμένο» μόνο από άνθρωπο ή φορέα.
 *  - «Ταιριάζει και στους δύο» χωρίς να φαίνονται οι ανάγκες του άλλου.
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toPerson as toPersonGreek } from "@/components/greek";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonClasses } from "@/components/ui/button";
import {
  CaptionsIcon,
  CheckIcon,
  QuietIcon,
  SendIcon,
  SignIcon,
  WheelchairIcon,
} from "@/components/ui/icons";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  data,
  placeFitsNeeds,
  placesForPair,
  reportPlaceProblem,
  requiredFeatures,
  type PlaceFeature,
} from "@/features/data";
import type { AccessibilityProfile, AccessiblePlace, PublicProfile } from "@/lib/types";

/** Με τη σειρά της αλυσίδας: μπαίνω → κινούμαι → εξυπηρετούμαι → τουαλέτα. Εικονίδιο ΜΑΖΙ με κείμενο. */
const FEATURES: { key: PlaceFeature; label: string; Icon: (p: { className?: string }) => React.ReactNode }[] = [
  { key: "stepFreeEntrance", label: "Είσοδος χωρίς σκαλοπάτια", Icon: WheelchairIcon },
  { key: "wideSpace", label: "Άνετος χώρος για αμαξίδιο", Icon: WheelchairIcon },
  { key: "visualService", label: "Οπτική εξυπηρέτηση (κατάλογος, παραγγελία χωρίς ομιλία)", Icon: CaptionsIcon },
  { key: "tactileOrBraille", label: "Απτική σήμανση ή braille", Icon: SignIcon },
  { key: "quiet", label: "Ήσυχος χώρος", Icon: QuietIcon },
  { key: "accessibleToilet", label: "Προσβάσιμη τουαλέτα", Icon: WheelchairIcon },
];

const CATEGORY: Record<AccessiblePlace["category"], string> = {
  cafe: "Καφέ",
  restaurant: "Εστιατόριο",
  bar: "Μπαρ",
  cinema: "Σινεμά",
  culture: "Πολιτισμός",
  other: "Άλλο",
};

const placesCount = (n: number) => (n === 1 ? "1 χώρος" : `${n} χώροι`);

type Filter = "all" | "me" | `pair:${string}`;

export function PlacesView() {
  const filterId = useId();
  const [places, setPlaces] = useState<AccessiblePlace[] | null>(null);
  const [profile, setProfile] = useState<AccessibilityProfile | null>(null);
  const [partners, setPartners] = useState<PublicProfile[]>([]);
  // `/places?with=<userId>` (από το προφίλ ατόμου): ανοίγει κατευθείαν στο «Σε εμένα και …».
  const withId = useSearchParams().get("with");
  const [filter, setFilter] = useState<Filter>(withId ? `pair:${withId}` : "all");
  const [pairPlaces, setPairPlaces] = useState<{ partnerId: string; places: AccessiblePlace[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [me, setMe] = useState<PublicProfile | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [list, me] = await Promise.all([data.listPlaces(), data.getMyAccessibilityProfile()]);
        if (!alive) return;
        setPlaces(list);
        setProfile(me);
        // Άτομα με τα οποία έχω συνομιλία, για το «Ταιριάζει και στους δύο». Χωρίς σύνδεση: κανένα.
        const user = await data.getCurrentUser();
        if (!user) return;
        if (alive) setMe(user);
        const conversations = await data.listConversations();
        const otherIds = [...new Set(conversations.flatMap((c) => c.memberIds).filter((id) => id !== user.id))];
        const profiles = (await Promise.all(otherIds.map((id) => data.getProfile(id)))).filter(
          (p): p is PublicProfile => p !== null,
        );
        if (alive) setPartners(profiles);
      } catch {
        if (alive) setError("Οι χώροι δεν φορτώθηκαν.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);

  const partnerId = filter.startsWith("pair:") ? filter.slice(5) : null;
  const partner = partners.find((p) => p.id === partnerId) ?? null;

  useEffect(() => {
    if (!partnerId) return;
    let alive = true;
    placesForPair(partnerId)
      .then((list) => alive && setPairPlaces({ partnerId, places: list }))
      .catch(() => alive && setError("Οι κοινοί χώροι δεν φορτώθηκαν."));
    return () => {
      alive = false;
    };
  }, [partnerId]);

  const needsSet = requiredFeatures(profile?.needs).length > 0;
  const shown = useMemo(() => {
    if (!places) return null;
    if (filter === "me") return places.filter((p) => placeFitsNeeds(p, profile?.needs));
    if (partnerId) return pairPlaces?.partnerId === partnerId ? pairPlaces.places : null;
    return places;
  }, [places, filter, profile, partnerId, pairPlaces]);

  const selected = (partnerId && shown?.find((p) => p.id === selectedId)) || null;

  /** «Πρότεινέ το»: η συνομιλία ανοίγει με την πρόταση στο πεδίο. Τίποτα δεν στέλνεται αυτόματα. */
  async function suggest() {
    setSuggestError(null);
    if (!partner) return;
    if (!selected) {
      setSuggestError("Διάλεξε πρώτα έναν χώρο από τη λίστα.");
      return;
    }
    try {
      const conversation = (await data.listConversations()).find((c) => c.memberIds.includes(partner.id));
      if (!conversation) throw new Error();
      const draft = `Τι λες να πάμε στο ${selected.name} (${selected.area}); Ταιριάζει και στους δυο μας.`;
      router.push(`/chat/${encodeURIComponent(conversation.id)}?draft=${encodeURIComponent(draft)}`);
    } catch {
      setSuggestError("Η συνομιλία δεν άνοιξε. Δοκίμασε ξανά.");
    }
  }

  return (
    // <div>, όχι <main>: το <main> το δίνει το AppShell του frontend (αλλιώς θα είχαμε δύο μετά το merge).
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-large-title font-extrabold">{partner ? "Μέρος για τους δυο σας" : "Προσβάσιμοι χώροι"}</h1>
          {partner ? (
            <div className="flex items-center" aria-hidden="true">
              <Avatar name={me?.displayName ?? "Εσύ"} tone="cta" className="size-11 text-headline" />
              <span className="h-1 w-6 rounded-full bg-primary" />
              <Avatar name={partner.displayName} tone="primary" className="size-11 text-headline" />
            </div>
          ) : null}
        </div>
        <p className="text-body text-ink-2">
          Δείχνουμε τι έχει καταγραφεί σε κάθε χώρο, όχι ένα γενικό «προσβάσιμο». Ό,τι δεν έχει ελεγχθεί, το λέμε.
        </p>
        {partner ? <MapIllustration /> : null}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={filterId} className="text-headline font-bold">
          Δείξε χώρους που ταιριάζουν
        </label>
        <select
          id={filterId}
          value={filter}
          onChange={(e) => {
            setError(null);
            setFilter(e.target.value as Filter);
          }}
          className="target rounded-xl border-[length:var(--border-w)] border-line bg-surface px-3 text-body"
        >
          <option value="all">Όλοι οι χώροι</option>
          <option value="me">Στις δικές μου ανάγκες</option>
          {partners.map((p) => (
            <option key={p.id} value={`pair:${p.id}`}>
              Σε εμένα και {toPersonGreek(p)}
            </option>
          ))}
        </select>
        {partner ? (
          <p className="flex items-start gap-2 rounded-2xl bg-tint p-3 text-subheadline font-semibold">
            <CheckIcon className="mt-0.5 size-5 text-accent" />
            Οι ανάγκες του άλλου ατόμου δεν φαίνονται πουθενά. Βλέπεις μόνο τους χώρους που ταιριάζουν και στους δύο.
          </p>
        ) : null}
      </div>

      {filter === "me" && profile && !needsSet ? (
        <p className="card p-4">
          Δεν έχεις δηλώσει κάποια ανάγκη που αφορά χώρους, γι’ αυτό βλέπεις όλους τους χώρους.{" "}
          <Link href="/settings" className="font-semibold underline">
            Άλλαξε τις ρυθμίσεις σου
          </Link>
        </p>
      ) : null}
      {filter === "me" && !profile && places ? (
        <p className="card p-4">
          Για να φιλτράρουμε με βάση τις ανάγκες σου, συνδέσου και συμπλήρωσε τις ρυθμίσεις σου.{" "}
          <Link href="/" className="font-semibold underline">
            Σύνδεση
          </Link>
        </p>
      ) : null}

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border-2 border-danger bg-danger-bg p-4">
          <p className="font-semibold">
            <span aria-hidden="true">⚠ </span>
            {error}
          </p>
          <p>Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setPairPlaces(null);
              setAttempt((n) => n + 1);
            }}
            className={buttonClasses("secondary")}
          >
            Δοκίμασε ξανά
          </button>
        </div>
      ) : null}

      {/* Ανακοινώνεται μετά από κάθε αλλαγή φίλτρου, χωρίς να μετακινείται το focus. */}
      <output className="block text-body font-semibold">
        {shown === null ? (error ? "" : "Φόρτωση…") : shown.length === 0 ? "Δεν βρέθηκε χώρος." : `Βρέθηκαν ${placesCount(shown.length)}.`}
      </output>

      {shown && shown.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {shown.map((place) => (
            <li key={place.id}>
              <PlaceCard
                place={place}
                fitsBoth={Boolean(partner)}
                selected={selectedId === place.id}
                onSelect={partner ? () => setSelectedId(place.id) : undefined}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {partner && shown && shown.length > 0 ? (
        <div className="sticky bottom-[calc(96px+env(safe-area-inset-bottom))] flex flex-col gap-2 md:bottom-4">
          {suggestError ? (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 font-semibold text-danger">
              {suggestError}
            </p>
          ) : null}
          <Button variant="primary" onClick={suggest} className="w-full rounded-2xl py-4 text-title3 shadow-[var(--shadow-primary)]">
            <SendIcon className="size-6" />
            Πρότεινέ το {toPersonGreek(partner)}
            {selected ? <span className="sr-only">: {selected.name}</span> : null}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Εικονογράφηση χάρτη (σχέδιο «Γέφυρα»). Διακοσμητική: τις πληροφορίες τις λέει η λίστα από κάτω. */
function MapIllustration() {
  return (
    <svg viewBox="0 0 358 180" aria-hidden="true" className="h-auto w-full rounded-3xl">
      <rect width="358" height="180" fill="var(--tint)" />
      <g fill="var(--separator)">
        <rect x="12" y="12" width="40" height="60" rx="6" />
        <rect x="72" y="12" width="64" height="60" rx="6" />
        <rect x="216" y="12" width="44" height="60" rx="6" />
        <rect x="12" y="108" width="40" height="44" rx="6" />
        <rect x="72" y="108" width="64" height="36" rx="6" />
        <rect x="166" y="108" width="96" height="30" rx="6" />
        <rect x="282" y="108" width="68" height="60" rx="6" />
      </g>
      <rect x="282" y="10" width="68" height="64" rx="12" fill="#cfe9d6" />
      <g stroke="var(--surface)">
        <path d="M0 90 H358" strokeWidth="16" />
        <path d="M152 0 V180" strokeWidth="16" />
        <path d="M-10 170 L368 130" strokeWidth="12" />
        <path d="M62 0 V180" strokeWidth="7" />
        <path d="M271 0 V180" strokeWidth="7" />
      </g>
      {[
        [100, 34],
        [218, 104],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(1.6)`}>
          <path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0" fill="var(--cta)" stroke="#2a1257" strokeWidth="1.2" />
          <circle cx="12" cy="10" r="3" fill="#2a1257" />
        </g>
      ))}
    </svg>
  );
}

function PlaceCard({
  place,
  fitsBoth,
  selected,
  onSelect,
}: {
  place: AccessiblePlace;
  fitsBoth: boolean;
  selected: boolean;
  onSelect?: () => void;
}) {
  const headingId = useId();
  const recorded = FEATURES.filter((f) => place.features[f.key]);
  const missing = FEATURES.filter((f) => !place.features[f.key]);

  return (
    <article
      aria-labelledby={headingId}
      className={`card flex flex-col gap-3 rounded-3xl p-4 shadow-[var(--shadow-card)] sm:p-5 ${
        selected ? "outline-[3px] outline-offset-0 outline-primary outline-solid" : ""
      }`}
    >
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 id={headingId} className="text-title2 font-extrabold">
          {place.name}
        </h2>
        <p className="text-subheadline font-semibold text-ink-2">
          {CATEGORY[place.category]}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {place.area}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {place.address}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {fitsBoth ? (
          <p className="flex items-center gap-1 rounded-full bg-cta px-3 py-1 text-footnote font-extrabold text-on-cta">
            <CheckIcon className="size-4" />
            Ταιριάζει και στους δύο
          </p>
        ) : null}
        <p className="rounded-full bg-tint px-3 py-1 text-footnote font-bold text-accent">
          {place.verified ? (
            <>
              <span aria-hidden="true">✓ </span>Επαληθευμένο από άνθρωπο
            </>
          ) : (
            <>
              <span aria-hidden="true">? </span>Δεν έχει επιβεβαιωθεί: τα στοιχεία μπορεί να μην ισχύουν
            </>
          )}
        </p>
      </div>

      {recorded.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-subheadline font-bold">Τι έχει καταγραφεί</h3>
          <ul className="flex flex-wrap gap-2">
            {recorded.map((f) => (
              <li key={f.key} className="flex items-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-subheadline font-semibold">
                <f.Icon className="size-5 text-accent" />
                {f.label}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-1">
        <h3 className="text-subheadline font-bold">Τι δεν έχει καταγραφεί</h3>
        <ul className="list-disc pl-6 text-subheadline text-ink-2">
          {/* Ο πρώτος κρίκος της αλυσίδας δεν υπάρχει ακόμα στα δεδομένα: το λέμε. */}
          <li>Πώς φτάνεις ως την είσοδο (στάση, πεζοδρόμιο)</li>
          {missing.map((f) => (
            <li key={f.key}>{f.label}</li>
          ))}
        </ul>
      </section>

      {place.notes ? <p className="text-subheadline">{place.notes}</p> : null}

      <div className="flex flex-wrap items-start gap-2">
        {onSelect ? (
          <Button variant={selected ? "primary" : "accent"} aria-pressed={selected} onClick={onSelect} className="rounded-full">
            {selected ? <CheckIcon className="size-5" /> : null}
            {selected ? "Επιλεγμένος" : "Διάλεξε αυτόν τον χώρο"}
            <span className="sr-only">: {place.name}</span>
          </Button>
        ) : null}
      </div>
      <ReportProblem place={place} />
    </article>
  );
}

const buttonClass = buttonClasses("secondary", "self-start rounded-full");

/**
 * «Ανέφερε πρόβλημα στον χώρο» (προσωρινά εμπόδια: χαλασμένος ανελκυστήρας, έργα).
 * Πάτημα → φόρμα (όχι αυτόματη αποστολή). Το κουμπί αποστολής λέει ΑΚΡΙΒΩΣ τι θα γίνει.
 * Άδειο πεδίο: το κουμπί μένει ενεργό και, αν πατηθεί, λέει τι λείπει και φέρνει το focus στο πεδίο.
 */
function ReportProblem({ place }: { place: AccessiblePlace }) {
  const fieldId = useId();
  const hintId = useId();
  const errorId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    if (!text.trim()) {
      setError("Γράψε τι πρόβλημα βρήκες για να στείλεις την αναφορά.");
      field.current?.focus();
      return;
    }
    setSending(true);
    setError(null);
    try {
      await reportPlaceProblem(place.id, text);
      setSent(true);
      setOpen(false);
      setText("");
      requestAnimationFrame(() => opener.current?.focus()); // η φόρμα κλείνει: το focus δεν χάνεται
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(
        message.startsWith("Δεν υπάρχει συνδεδεμένος")
          ? "Συνδέσου για να στείλεις αναφορά."
          : message || "Η αναφορά δεν στάλθηκε. Δοκίμασε ξανά.",
      );
      field.current?.focus();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Μένει στο DOM για να ανακοινωθεί η επιτυχία χωρίς μετακίνηση focus. */}
      <output className="block">
        {sent ? "Ευχαριστούμε. Η αναφορά στάλθηκε στην ομάδα του UNIFY, που θα ξαναελέγξει τον χώρο." : ""}
      </output>

      {!open ? (
        <button
          ref={opener}
          type="button"
          aria-expanded={false}
          onClick={() => {
            setSent(false);
            setOpen(true);
          }}
          className={buttonClass}
        >
          Ανέφερε πρόβλημα στον χώρο
          <span className="sr-only"> {place.name}</span>
        </button>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-4">
          <label htmlFor={fieldId} className="font-semibold">
            Τι πρόβλημα βρήκες στον χώρο {place.name};
          </label>
          <p id={hintId}>
            Π.χ. «Ο ανελκυστήρας δεν λειτουργεί» ή «Έργα μπροστά στην είσοδο». Η αναφορά φτάνει μόνο στην ομάδα του
            UNIFY. Δεν εμφανίζεται δημόσια.
          </p>
          <textarea
            ref={field}
            id={fieldId}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={4}
            aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            aria-invalid={error ? true : undefined}
            className="rounded-xl border-[length:var(--border-w)] border-line bg-surface p-3 text-body"
          />
          {error ? (
            <p id={errorId} className="font-semibold text-danger">
              <span aria-hidden="true">⚠ </span>
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" aria-busy={sending || undefined} className={buttonClass}>
              {sending ? "Αποστολή…" : `Στείλε την αναφορά για τον χώρο ${place.name}`}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
                // Το focus επιστρέφει στο κουμπί που άνοιξε τη φόρμα.
                requestAnimationFrame(() => opener.current?.focus());
              }}
              className={buttonClass}
            >
              Άκυρο
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
