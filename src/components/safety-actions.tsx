"use client";

/**
 * Αποκλεισμός / Αναφορά ενός χρήστη, με επιβεβαίωση που λέει ακριβώς τι θα γίνει (WCAG 3.3.4).
 * Το ίδιο component στη συνομιλία και στη σελίδα προφίλ (/people/[userId]).
 */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { thePerson } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { data } from "@/features/data";
import type { PublicProfile } from "@/lib/types";

/** Αποκλεισμός / Αναφορά, με επιβεβαίωση που λέει ακριβώς τι θα γίνει (WCAG 3.3.4). */
export function SafetyActions({ other }: { other: PublicProfile }) {
  const router = useRouter();
  const announce = useAnnounce();
  const [open, setOpen] = useState<"none" | "menu" | "block" | "report" | "reported">("none");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const panelId = "safety-panel";
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const prevOpen = useRef(open);

  // Κάθε βήμα αντικαθιστά τα κουμπιά του προηγούμενου, οπότε το focus θα χανόταν στην αρχή της σελίδας
  // (WCAG 2.4.3). Το πηγαίνουμε στο πρώτο στοιχείο του νέου βήματος ([data-autofocus]).
  // Εξαίρεση: όταν το μενού ανοίγει από το κουμπί «Ασφάλεια», το focus μένει εκεί (μοτίβο disclosure).
  useEffect(() => {
    const prev = prevOpen.current;
    prevOpen.current = open;
    if (open === "none" || prev === open || (prev === "none" && open === "menu")) return;
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [open]);

  // Escape κλείνει το πάνελ και γυρίζει το focus στο «Ασφάλεια».
  useEffect(() => {
    if (open === "none") return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen("none");
      setError(null);
      setReasonError(null);
      toggleRef.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function block() {
    try {
      await data.blockUser(other.id);
      announce(`Απέκλεισες ${other.displayName}.`);
      router.push("/discover");
    } catch {
      setError("Ο αποκλεισμός δεν έγινε. Δοκίμασε ξανά.");
    }
  }

  async function report() {
    if (!reason.trim()) {
      // Το λάθος δένεται με το πεδίο (aria-invalid + aria-describedby) και το focus πάει εκεί.
      setReasonError("Γράψε με λίγα λόγια τι συνέβη, για να μπορέσουμε να το ελέγξουμε.");
      reasonRef.current?.focus();
      return;
    }
    try {
      await data.reportUser(other.id, reason.trim());
      setOpen("reported");
      setReason("");
      setReasonError(null);
      setError(null);
    } catch {
      setError("Η αναφορά δεν στάλθηκε. Δοκίμασε ξανά.");
    }
  }

  return (
    <div className="contents">
      <Button
        ref={toggleRef}
        aria-expanded={open !== "none"}
        aria-controls={panelId}
        onClick={() => {
          setOpen(open === "none" ? "menu" : "none");
          setError(null);
          setReasonError(null);
        }}
      >
        Ασφάλεια
      </Button>
      {open !== "none" ? (
        <div id={panelId} ref={panelRef} className="card flex w-full flex-col gap-3 p-4 text-left">
          {open === "menu" ? (
            <div className="list-group bg-surface-2/40">
              <button
                type="button"
                data-autofocus
                className="target w-full px-4 py-3 text-left text-body text-danger"
                onClick={() => setOpen("block")}
              >
                Αποκλεισμός
              </button>
              <button type="button" className="target w-full px-4 py-3 text-left text-body text-danger" onClick={() => setOpen("report")}>
                Αναφορά
              </button>
            </div>
          ) : null}
          {open === "block" ? (
            <>
              <p tabIndex={-1} data-autofocus className="text-headline font-semibold">
                Να αποκλείσεις {thePerson(other)}; Δεν θα μπορεί να σου στέλνει μηνύματα και δεν θα
                εμφανίζεται στα Άτομα.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="danger" onClick={block}>
                  Ναι, αποκλεισμός
                </Button>
                <Button onClick={() => setOpen("menu")}>Άκυρο</Button>
              </div>
            </>
          ) : null}
          {open === "report" ? (
            <>
              <TextArea
                ref={reasonRef}
                data-autofocus
                label="Τι συνέβη;"
                hint="Η αναφορά πάει στην ομάδα ασφάλειας, όχι στον άλλον χρήστη."
                value={reason}
                error={reasonError ?? undefined}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError(null);
                }}
              />
              <div className="flex flex-wrap gap-3">
                <Button variant="danger" onClick={report}>
                  Αποστολή αναφοράς
                </Button>
                <Button onClick={() => setOpen("menu")}>Άκυρο</Button>
              </div>
            </>
          ) : null}
          {open === "reported" ? (
            <div tabIndex={-1} data-autofocus>
              <InfoNote live title="Η αναφορά στάλθηκε.">
                Θα την ελέγξουμε. Αν νιώθεις ότι κινδυνεύεις, κάλεσε το 112.
              </InfoNote>
            </div>
          ) : null}
          {error ? <ErrorNote title={error} /> : null}
        </div>
      ) : null}
    </div>
  );
}
