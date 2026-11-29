"use client";

/**
 * Οι φωτογραφίες μου (έως 4). Κάθε φωτογραφία θέλει περιγραφή που γράφω/εγκρίνω ΕΓΩ (για screen readers):
 * μπορεί να αποκαλύπτει αναπηρία ή βοήθημα που δεν θέλω να πω, γι' αυτό δεν μπαίνει ποτέ αυτόματα.
 * «Μόνο μετά το match»: την επιβάλλει η βάση (οι άλλοι δεν παίρνουν ούτε τη διεύθυνση της εικόνας).
 */

import { useEffect, useId, useState } from "react";
import { useAnnounce } from "@/components/ui/announcer";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/fields";
import { ErrorNote } from "@/components/ui/notice";
import { SectionTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";
import {
  deleteProfilePhoto,
  getPhotosAfterMatch,
  listPhotos,
  PHOTO_TYPES,
  setPhotosAfterMatch,
  uploadProfilePhoto,
  type PhotoPosition,
  type ProfilePhoto,
} from "@/features/data";

const SLOTS: PhotoPosition[] = [1, 2, 3, 4];

function Slot({ position, photo, onChange }: { position: PhotoPosition; photo?: ProfilePhoto; onChange(): void }) {
  const id = useId();
  const announce = useAnnounce();
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState(photo?.alt ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload() {
    if (!file) {
      setError("Διάλεξε πρώτα μια φωτογραφία.");
      return;
    }
    if (!alt.trim()) {
      setError("Γράψε μια σύντομη περιγραφή: έτσι τη «βλέπουν» και όσοι χρησιμοποιούν screen reader.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await uploadProfilePhoto(file, position, alt);
      setFile(null);
      announce(`Η φωτογραφία ${position} ανέβηκε.`);
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Η φωτογραφία δεν ανέβηκε. Δοκίμασε ξανά.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="card flex flex-col gap-3 p-4">
      <h3 className="text-subheadline font-semibold">Φωτογραφία {position}</h3>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed URL από private storage
        <img src={photo.url} alt={photo.alt} className="aspect-[4/5] w-40 rounded-xl object-cover" />
      ) : null}
      <label htmlFor={`${id}-file`} className="text-subheadline font-semibold">
        {photo ? "Άλλαξέ τη" : "Διάλεξε φωτογραφία"} (JPG, PNG ή WebP, έως 5 MB)
      </label>
      <input
        id={`${id}-file`}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          setError(null);
        }}
        className="target text-body"
      />
      <label htmlFor={`${id}-alt`} className="text-subheadline font-semibold">
        Περιγραφή (τι δείχνει η φωτογραφία)
      </label>
      <input
        id={`${id}-alt`}
        value={alt}
        maxLength={300}
        onChange={(e) => setAlt(e.target.value)}
        placeholder="π.χ. Χαμογελάω σε ένα καφέ, με τον σκύλο μου"
        className="target w-full rounded-xl bg-surface px-4 py-3 text-body [border-width:var(--border-w)] border-solid border-line"
      />
      {error ? <ErrorNote title={error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={upload} busy={busy}>
          {busy ? "Ανέβασμα…" : photo ? "Αντικατάσταση" : "Ανέβασε"}
          <span className="sr-only"> τη φωτογραφία {position}</span>
        </Button>
        {photo ? (
          <Button
            variant="quiet"
            onClick={async () => {
              await deleteProfilePhoto(position).catch(() => setError("Δεν σβήστηκε. Δοκίμασε ξανά."));
              onChange();
            }}
          >
            Σβήσε<span className="sr-only"> τη φωτογραφία {position}</span>
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function PhotoEditor() {
  const { user } = useAccessibility();
  const [photos, setPhotos] = useState<ProfilePhoto[]>([]);
  const [afterMatch, setAfterMatch] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    Promise.all([listPhotos([user.id]), getPhotosAfterMatch()])
      .then(([p, a]) => {
        if (!alive) return;
        setPhotos(p[user.id] ?? []);
        setAfterMatch(a);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, version]);

  return (
    <section aria-labelledby="photos-title" className="flex flex-col gap-3">
      <SectionTitle id="photos-title">Οι φωτογραφίες μου</SectionTitle>
      <p className="px-1 text-subheadline text-ink-2">
        Πρώτα η κουβέντα: οι φωτογραφίες δεν είναι το πρώτο που κρίνεται. Η περιγραφή είναι δική σου: γράψε μόνο ό,τι
        θέλεις να ξέρουν οι άλλοι.
      </p>
      <div className="list-group">
        <Switch
          label="Δείξε τις φωτογραφίες μου μόνο μετά το match"
          description="Μέχρι τότε οι άλλοι βλέπουν μόνο τις απαντήσεις και το πώς επικοινωνείς."
          checked={afterMatch}
          onChange={async (v) => {
            setAfterMatch(v);
            await setPhotosAfterMatch(v).catch(() => setAfterMatch(!v));
          }}
        />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {SLOTS.map((position) => {
          const photo = photos.find((p) => p.position === position);
          return (
            <Slot
              key={`${position}-${photo?.id ?? "none"}-${version}`}
              position={position}
              photo={photo}
              onChange={() => setVersion((n) => n + 1)}
            />
          );
        })}
      </ul>
    </section>
  );
}
