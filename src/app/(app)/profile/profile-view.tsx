"use client";

/**
 * Το δημόσιο προφίλ μου, σαν την καρτέλα επαφής και τις Ρυθμίσεις του iPhone:
 * πρώτα τι βλέπουν οι άλλοι (ίδια κάρτα με τα «Άτομα»), μετά συντομεύσεις, επεξεργασία και λογαριασμός.
 * Μόνο περιοχή (ποτέ διεύθυνση ή απόσταση). Η αναπηρία είναι προαιρετική, με δικά μου λόγια.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { InterestPicker } from "@/components/interest-picker";
import { DatingEditor } from "./dating-editor";
import { PhotoEditor } from "./photo-editor";
import { useAnnounce } from "@/components/ui/announcer";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Switch, TextArea, TextField } from "@/components/ui/fields";
import { ChevronIcon, HelpIcon, LockIcon, MicIcon, SettingsIcon, ShieldIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle, SectionTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";

const ROW = "target flex w-full items-center gap-3 px-4 py-3 text-left text-body no-underline hover:bg-surface-2/50";

/** Γραμμή λίστας-σύνδεσμος, όπως στις Ρυθμίσεις του iPhone: χρωματιστό εικονίδιο, κείμενο, βελάκι. */
function LinkRow({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className={`${ROW} text-ink`}>
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-on-accent">
          {icon}
        </span>
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronIcon className="size-5 text-ink-2" />
      </Link>
    </li>
  );
}

export function ProfileView() {
  const { user, updateUser, signOut } = useAccessibility();
  const router = useRouter();
  const announce = useAnnounce();
  const [area, setArea] = useState(user?.area ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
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
        interests,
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
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-6 sm:py-8">
      <PageTitle className="px-1">Το προφίλ μου</PageTitle>

      <section aria-labelledby="public-title" className="flex flex-col gap-2">
        <SectionTitle id="public-title">Έτσι σε βλέπουν οι άλλοι</SectionTitle>
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar name={user.displayName} tone="cta" className="size-14 text-title2" />
            <div className="flex min-w-0 flex-col">
              <p className="text-title3 font-semibold">
                {user.displayName}, {user.age}
              </p>
              {user.verified ? (
                <p className="flex items-center gap-1 text-subheadline font-semibold text-success">
                  <ShieldIcon className="size-4" />
                  <span className="min-w-0">Επαληθευμένο προφίλ</span>
                </p>
              ) : null}
            </div>
          </div>
          <p className="text-body">
            {user.area ? <span className="font-semibold">{user.area}, </span> : null}
            {user.communicationSummary}
          </p>
          {!user.visibleInDiscover ? (
            <p className="text-subheadline text-ink-2">
              Δεν εμφανίζεσαι στα Άτομα. Σε βλέπουν μόνο όσοι σου έχουν ήδη μιλήσει.
            </p>
          ) : null}
        </div>
      </section>

      <nav aria-label="Ρυθμίσεις και φωνή">
        <ul className="list-group">
          <LinkRow href="/settings" icon={<SettingsIcon className="size-5" />}>
            Ρυθμίσεις επικοινωνίας και εμφάνισης
          </LinkRow>
          <LinkRow href="/voice" icon={<MicIcon className="size-5" />}>
            Η φωνή μου
          </LinkRow>
          {user.age >= 18 ? (
            <LinkRow href="/profile/boundaries" icon={<LockIcon className="size-5" />}>
              Τα όριά μου (18+, μόνο αν το επιλέξεις)
            </LinkRow>
          ) : null}
        </ul>
      </nav>

      <section aria-labelledby="edit-title" className="flex flex-col gap-5">
        <SectionTitle id="edit-title">Επεξεργασία</SectionTitle>
        <TextField
          label="Περιοχή"
          hint="Μόνο η γειτονιά ή η πόλη (π.χ. Σεπόλια). Ποτέ διεύθυνση: δεν δείχνουμε ποτέ απόσταση."
          value={area}
          onChange={(e) => setArea(e.target.value)}
          autoComplete="address-level3"
        />
        <TextArea label="Λίγα λόγια για σένα" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} />
        <InterestPicker value={interests} onChange={setInterests} />
        <TextArea
          label="Κάτι για μένα (προαιρετικό)"
          hint="Αν θέλεις, με δικά σου λόγια. Δεν είναι υποχρεωτικό και δεν χρειάζεται διάγνωση."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
        />
        <div className="list-group">
          <Switch
            label="Εμφάνιση στα Άτομα"
            description="Αν το κλείσεις, δεν σε βρίσκουν νέα άτομα."
            checked={visible}
            onChange={setVisible}
          />
        </div>

        {status === "error" ? (
          <ErrorNote title="Η αποθήκευση δεν έγινε.">Έλεγξε τη σύνδεσή σου και πάτα ξανά «Αποθήκευση».</ErrorNote>
        ) : null}
        {status === "saved" ? <InfoNote title="Αποθηκεύτηκε." /> : null}

        <Button variant="primary" onClick={save} busy={status === "saving"} className="w-full py-3.5 sm:w-auto sm:min-w-44 sm:self-start">
          {status === "saving" ? "Αποθήκευση…" : "Αποθήκευση"}
        </Button>
      </section>

      <PhotoEditor />

      <DatingEditor />

      <section aria-labelledby="account-title" className="flex flex-col gap-2">
        <SectionTitle id="account-title">Λογαριασμός</SectionTitle>
        <ul className="list-group">
          <LinkRow href="/onboarding" icon={<HelpIcon className="size-5" />}>
            Ξανά οι ερωτήσεις «Πώς επικοινωνείς»
          </LinkRow>
          <li>
            {/* Όπως στο iOS: η αποσύνδεση είναι κόκκινο κείμενο. Το νόημα το λέει η λέξη, όχι το χρώμα. */}
            <button type="button" onClick={leave} className={`${ROW} justify-center font-semibold text-danger`}>
              Αποσύνδεση
            </button>
          </li>
        </ul>
      </section>
    </div>
  );
}
