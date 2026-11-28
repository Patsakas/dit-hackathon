"use client";

/**
 * Προσβάσιμοι χώροι (P2). Κανόνες: docs/accessibility-rules.md §6.
 *  - Ποτέ γενικό σήμα «Προσβάσιμο». Μόνο συγκεκριμένα χαρακτηριστικά, ως ΚΕΙΜΕΝΟ.
 *  - Λέμε ρητά τι ΔΕΝ έχει καταγραφεί (αδιάσπαστη αλυσίδα: φτάνω → μπαίνω → κινούμαι → εξυπηρετούμαι → τουαλέτα).
 *  - «Επαληθευμένο» μόνο από άνθρωπο ή φορέα.
 *  - «Ταιριάζει και στους δύο» χωρίς να φαίνονται οι ανάγκες του άλλου.
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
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

/** Με τη σειρά της αλυσίδας: μπαίνω → κινούμαι → εξυπηρετούμαι → τουαλέτα. */
const FEATURES: { key: PlaceFeature; label: string }[] = [
  { key: "stepFreeEntrance", label: "Είσοδος χωρίς σκαλοπάτια" },
  { key: "wideSpace", label: "Άνετος χώρος για αμαξίδιο" },
  { key: "visualService", label: "Οπτική εξυπηρέτηση (κατάλογος, παραγγελία χωρίς ομιλία)" },
  { key: "tactileOrBraille", label: "Απτική σήμανση ή braille" },
  { key: "quiet", label: "Ήσυχος χώρος" },
  { key: "accessibleToilet", label: "Προσβάσιμη τουαλέτα" },
];

const CATEGORY: Record<AccessiblePlace["category"], string> = {
  cafe: "Καφέ",
  restaurant: "Εστιατόριο",
  bar: "Μπαρ",
  cinema: "Σινεμά",
  culture: "Πολιτισμός",
  other: "Άλλο",
};

/** «στη Μαρία» / «στον Δημήτρη». Χωρίς γνωστό φύλο: «στο άτομο: Νίκος». */
function toPerson(p: PublicProfile) {
  if (p.gender === "Γυναίκα") return `στη ${p.displayName}`;
  if (p.gender === "Άνδρας") return `στον ${p.displayName}`;
  return `στο άτομο: ${p.displayName}`;
}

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

  return (
    // <div>, όχι <main>: το <main> το δίνει το AppShell του frontend (αλλιώς θα είχαμε δύο μετά το merge).
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Προσβάσιμοι χώροι</h1>
        <p className="text-lg">
          Δείχνουμε τι έχει καταγραφεί σε κάθε χώρο, όχι ένα γενικό «προσβάσιμο». Ό,τι δεν έχει ελεγχθεί, το λέμε.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={filterId} className="text-lg font-semibold">
          Δείξε χώρους που ταιριάζουν
        </label>
        <select
          id={filterId}
          value={filter}
          onChange={(e) => {
            setError(null);
            setFilter(e.target.value as Filter);
          }}
          className="min-h-11 rounded-xl border-2 border-current bg-transparent px-3 text-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600"
        >
          <option value="all">Όλοι οι χώροι</option>
          <option value="me">Στις δικές μου ανάγκες</option>
          {partners.map((p) => (
            <option key={p.id} value={`pair:${p.id}`}>
              Σε εμένα και {toPerson(p)}
            </option>
          ))}
        </select>
        {partner ? (
          <p>
            Οι ανάγκες του άλλου ατόμου δεν φαίνονται πουθενά. Βλέπεις μόνο τους χώρους που ταιριάζουν και στους δύο.
          </p>
        ) : null}
      </div>

      {filter === "me" && profile && !needsSet ? (
        <p className="rounded-xl border-2 border-current p-4">
          Δεν έχεις δηλώσει κάποια ανάγκη που αφορά χώρους, γι’ αυτό βλέπεις όλους τους χώρους.{" "}
          <Link href="/settings" className="font-semibold underline">
            Άλλαξε τις ρυθμίσεις σου
          </Link>
        </p>
      ) : null}
      {filter === "me" && !profile && places ? (
        <p className="rounded-xl border-2 border-current p-4">
          Για να φιλτράρουμε με βάση τις ανάγκες σου, συνδέσου και συμπλήρωσε τις ρυθμίσεις σου.{" "}
          <Link href="/" className="font-semibold underline">
            Σύνδεση
          </Link>
        </p>
      ) : null}

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border-2 border-red-700 p-4">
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
            className="min-h-11 rounded-xl border-2 border-current px-4 font-semibold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600"
          >
            Δοκίμασε ξανά
          </button>
        </div>
      ) : null}

      {/* Ανακοινώνεται μετά από κάθε αλλαγή φίλτρου, χωρίς να μετακινείται το focus. */}
      <output className="block text-lg">
        {shown === null ? (error ? "" : "Φόρτωση…") : shown.length === 0 ? "Δεν βρέθηκε χώρος." : `Βρέθηκαν ${placesCount(shown.length)}.`}
      </output>

      {shown && shown.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {shown.map((place) => (
            <li key={place.id}>
              <PlaceCard place={place} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function PlaceCard({ place }: { place: AccessiblePlace }) {
  const headingId = useId();
  const recorded = FEATURES.filter((f) => place.features[f.key]);
  const missing = FEATURES.filter((f) => !place.features[f.key]);

  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-3 rounded-2xl border-2 border-current p-4 sm:p-5">
      <h2 id={headingId} className="text-2xl font-bold">
        {place.name}
      </h2>
      <p className="text-lg">
        {CATEGORY[place.category]}
        <span aria-hidden="true"> · </span>
        <span className="sr-only">, </span>
        {place.area}
        <span aria-hidden="true"> · </span>
        <span className="sr-only">, </span>
        {place.address}
      </p>

      <p className="font-semibold">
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

      {recorded.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold">Τι έχει καταγραφεί</h3>
          <ul className="list-disc pl-6">
            {recorded.map((f) => (
              <li key={f.key}>{f.label}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-1">
        <h3 className="font-semibold">Τι δεν έχει καταγραφεί</h3>
        <ul className="list-disc pl-6">
          {/* Ο πρώτος κρίκος της αλυσίδας δεν υπάρχει ακόμα στα δεδομένα: το λέμε. */}
          <li>Πώς φτάνεις ως την είσοδο (στάση, πεζοδρόμιο)</li>
          {missing.map((f) => (
            <li key={f.key}>{f.label}</li>
          ))}
        </ul>
      </section>

      {place.notes ? <p>{place.notes}</p> : null}

      <ReportProblem place={place} />
    </article>
  );
}

const buttonClass =
  "min-h-11 self-start rounded-xl border-2 border-current px-4 font-semibold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600";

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
        <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-xl border-2 border-current p-4">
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
            className="rounded-xl border-2 border-current bg-transparent p-3 text-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600"
          />
          {error ? (
            <p id={errorId} className="font-semibold">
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
