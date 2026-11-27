"use client";

/**
 * Το δημόσιο προφίλ μου: τι βλέπουν οι άλλοι, και επεξεργασία.
 * Μόνο περιοχή (ποτέ διεύθυνση ή απόσταση). Η αναπηρία είναι προαιρετική, με δικά μου λόγια.
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAnnounce } from "@/components/ui/announcer";
import { Button, ButtonLink } from "@/components/ui/button";
import { Switch, TextArea, TextField } from "@/components/ui/fields";
import { MicIcon, SettingsIcon, ShieldIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";

export function ProfileView() {
  const { user, updateUser, signOut } = useAccessibility();
  const router = useRouter();
  const announce = useAnnounce();
  const [area, setArea] = useState(user?.area ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [interests, setInterests] = useState(user?.interests.join(", ") ?? "");
  const [note, setNote] = useState(user?.disabilityNote ?? "");
  const [visible, setVisible] = useState(user?.visibleInDiscover ?? false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  if (!user) return null;

  async function save() {
    setStatus("saving");
    try {
      await updateUser({
        area: area.trim() || undefined,
        bio: bio.trim() || undefined,
        interests: interests
          .split(",")
          .map((i) => i.trim())
          .filter(Boolean),
        disabilityNote: note.trim() || undefined,
        visibleInDiscover: visible,
      });
      setStatus("saved");
      announce("Το προφίλ αποθηκεύτηκε.");
    } catch {
      setStatus("error");
    }
  }

  async function leave() {
    await signOut();
    router.push("/");
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8 sm:px-8">
      <PageTitle>Το προφίλ μου</PageTitle>

      <section aria-labelledby="public-title" className="flex flex-col gap-3">
        <h2 id="public-title" className="font-display text-2xl font-black">
          Έτσι σε βλέπουν οι άλλοι
        </h2>
        <div className="flex flex-col gap-2 rounded-3xl bg-surface p-5 [border-width:var(--border-w)] border-solid border-line">
          <p className="font-display text-2xl font-black">
            {user.displayName}, {user.age}
          </p>
          <p className="text-lg">
            {user.area ? <span className="font-semibold">{user.area}, </span> : null}
            {user.communicationSummary}
          </p>
          {user.verified ? (
            <p className="flex items-center gap-2 font-semibold text-success">
              <ShieldIcon className="size-5" />
              Επαληθευμένο προφίλ
            </p>
          ) : null}
          {!user.visibleInDiscover ? (
            <p className="font-semibold">Δεν εμφανίζεσαι στα Άτομα (μόνο όσοι σου έχουν ήδη μιλήσει).</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/settings">
            <SettingsIcon />
            Ρυθμίσεις επικοινωνίας και εμφάνισης
          </ButtonLink>
          <ButtonLink href="/voice">
            <MicIcon />Η φωνή μου
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="edit-title" className="flex flex-col gap-5">
        <h2 id="edit-title" className="font-display text-2xl font-black">
          Επεξεργασία
        </h2>
        <TextField
          label="Περιοχή"
          hint="Μόνο η γειτονιά ή η πόλη (π.χ. Σεπόλια). Ποτέ διεύθυνση: δεν δείχνουμε ποτέ απόσταση."
          value={area}
          onChange={(e) => setArea(e.target.value)}
          autoComplete="address-level3"
        />
        <TextArea label="Λίγα λόγια για σένα" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} />
        <TextField
          label="Ενδιαφέροντα"
          hint="Χώρισέ τα με κόμμα, π.χ. Μουσική, Σινεμά"
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
        />
        <TextArea
          label="Κάτι για μένα (προαιρετικό)"
          hint="Αν θέλεις, με δικά σου λόγια. Δεν είναι υποχρεωτικό και δεν χρειάζεται διάγνωση."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
        />
        <Switch
          label="Εμφάνιση στα Άτομα"
          description="Αν το κλείσεις, δεν σε βρίσκουν νέα άτομα."
          checked={visible}
          onChange={setVisible}
        />

        {status === "error" ? (
          <ErrorNote title="Η αποθήκευση δεν έγινε.">Έλεγξε τη σύνδεσή σου και πάτα ξανά «Αποθήκευση».</ErrorNote>
        ) : null}
        {status === "saved" ? <InfoNote title="Αποθηκεύτηκε." /> : null}

        <Button variant="primary" onClick={save} busy={status === "saving"} className="self-start text-lg">
          {status === "saving" ? "Αποθήκευση…" : "Αποθήκευση"}
        </Button>
      </section>

      <section aria-labelledby="account-title" className="flex flex-col gap-3">
        <h2 id="account-title" className="font-display text-2xl font-black">
          Λογαριασμός
        </h2>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/onboarding">Ξανά οι ερωτήσεις «Πώς επικοινωνείς»</ButtonLink>
          <Button onClick={leave}>Αποσύνδεση</Button>
        </div>
      </section>
    </div>
  );
}
