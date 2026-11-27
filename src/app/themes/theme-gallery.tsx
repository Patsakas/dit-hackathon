"use client";

/**
 * Παραλλαγές εμφάνισης δίπλα-δίπλα, για να διαλέξει η ομάδα.
 * Κάθε προεπισκόπηση είναι τα ΠΡΑΓΜΑΤΙΚΑ components μέσα σε data-theme, οπότε φαίνεται ακριβώς
 * όπως θα είναι η εφαρμογή. Οι προεπισκοπήσεις είναι `inert` (δεν μπαίνουν στη σειρά του Tab και
 * δεν διαβάζονται 8 φορές): για κάθε θέμα υπάρχει περιγραφή σε κείμενο.
 */

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { applyTheme, currentTheme, DEFAULT_THEME, subscribeTheme } from "@/components/theme";
import { THEMES, type ThemeMeta } from "@/components/themes";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/fields";
import { CheckIcon, ChatIcon, HelpIcon, LiveIcon, MicIcon, PeopleIcon, PlaceIcon, PlayIcon, SendIcon, ShieldIcon, UnifyMark, UserIcon } from "@/components/ui/icons";
import { ErrorNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { useAnnounce } from "@/components/ui/announcer";

export function ThemeGallery() {
  const active = useSyncExternalStore(subscribeTheme, currentTheme, () => DEFAULT_THEME);
  const announce = useAnnounce();
  const activeName = THEMES.find((t) => t.id === active)?.name ?? "";

  function choose(theme: ThemeMeta) {
    applyTheme(theme.id);
    announce(`Ενεργό θέμα: ${theme.name}. Ισχύει σε όλη την εφαρμογή.`);
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-8">
      <div className="flex max-w-3xl flex-col gap-3">
        <PageTitle>Παραλλαγές εμφάνισης</PageTitle>
        <p className="text-lg text-ink-2">
          {THEMES.length} κατευθύνσεις με διαφορετικά χρώματα, γραμματοσειρές, γωνίες και πάχος γραμμών. Πάτα «Δοκίμασέ
          το» για να δεις μία σε όλη την εφαρμογή, και μετά πήγαινε στα{" "}
          <Link href="/discover">Άτομα</Link> ή σε μια <Link href="/chat">συνομιλία</Link>.
        </p>
        <p className="text-ink-2">
          Όλες περνούν τους ελέγχους αντίθεσης WCAG AA, και σε όλες δουλεύουν οι ρυθμίσεις του χρήστη (μεγάλα γράμματα,
          υψηλή αντίθεση, μεγάλα κουμπιά).
        </p>
        <p className="font-semibold">Ενεργό τώρα: {activeName}</p>
      </div>

      <ul className="grid gap-8 lg:grid-cols-2">
        {THEMES.map((theme, index) => {
          const isActive = theme.id === active;
          return (
            <li key={theme.id}>
              <section
                data-theme={theme.id}
                aria-labelledby={`theme-${theme.id}`}
                className="flex h-full flex-col overflow-hidden rounded-3xl bg-bg font-sans text-ink [border-width:var(--border-w)] border-solid border-line"
              >
                <div className="flex flex-col gap-2 p-5">
                  <h2 id={`theme-${theme.id}`} className="font-display text-2xl font-black">
                    {index + 1}. {theme.name}
                  </h2>
                  <p className="text-ink-2">{theme.description}</p>
                  <p className="text-sm text-ink-2">
                    Γραμματοσειρές: {theme.fonts} · Μικρότερη αντίθεση κειμένου: {theme.minTextContrast}:1
                  </p>
                  <ul aria-label="Βασικά χρώματα" className="flex flex-wrap gap-2">
                    {theme.swatches.map((hex, i) => (
                      <li key={`${i}-${hex}`} className="flex items-center gap-1 text-xs text-ink-2">
                        <span
                          aria-hidden="true"
                          className="size-6 rounded-md [border-width:var(--border-w)] border-solid border-line"
                          style={{ background: hex }}
                        />
                        {hex}
                      </li>
                    ))}
                  </ul>
                </div>

                <Preview />

                <div className="mt-auto flex flex-wrap items-center gap-3 p-5">
                  {isActive ? (
                    <p className="flex items-center gap-2 font-bold text-success">
                      <CheckIcon className="size-5" />
                      Ενεργό σε όλη την εφαρμογή
                    </p>
                  ) : (
                    <Button variant="primary" onClick={() => choose(theme)}>
                      Δοκίμασέ το σε όλη την εφαρμογή
                      <span className="sr-only">: {theme.name}</span>
                    </Button>
                  )}
                </div>
              </section>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Μια μικρή εκδοχή της εφαρμογής με τα πραγματικά components. Μόνο για να τη δεις (inert). */
function Preview() {
  return (
    <div inert className="flex flex-col border-y-[length:var(--border-w)] border-line">
      <div className="flex items-center justify-between bg-surface px-4 py-2">
        <span className="flex items-center gap-2 font-display text-xl font-black">
          <UnifyMark className="h-6 w-7 text-ink" />
          UNIFY
        </span>
        <span className="flex items-center gap-1 text-sm font-semibold">
          <HelpIcon className="size-5" />
          Βοήθεια
        </span>
      </div>

      <div className="hero-band flex flex-col gap-2 px-5 py-6">
        <UnifyMark className="h-10 w-11" />
        <p className="font-display text-3xl font-black leading-tight">Η επικοινωνία δεν πρέπει να έχει εμπόδια.</p>
        <p className="font-semibold">Διαφορετικοί τρόποι. Μία συζήτηση.</p>
      </div>

      <div className="flex flex-col gap-4 p-5">
        <p className="font-display text-2xl font-black">Άτομα κοντά σου</p>

        <div className="flex flex-col gap-2 rounded-3xl bg-surface p-4 [border-width:var(--border-w)] border-solid border-line">
          <p className="font-display text-xl font-black">Δημήτρης, 23</p>
          <p>
            <span className="font-semibold">Σεπόλια</span> · Ακούω τα μηνύματα · Απαντάω φωνητικά
          </p>
          <div className="flex flex-wrap gap-2">
            {["Μουσική", "Τεχνολογία"].map((i) => (
              <span
                key={i}
                className="rounded-lg bg-surface-2 px-3 py-1 text-sm font-semibold [border-width:var(--border-w)] border-solid border-line"
              >
                {i}
              </span>
            ))}
          </div>
          <p className="flex items-center gap-2 text-sm font-semibold text-success">
            <ShieldIcon className="size-5" />
            Επαληθευμένο προφίλ
          </p>
          <Button variant="primary" className="self-start">
            <SendIcon className="size-5" />
            Στείλε μήνυμα στον Δημήτρη
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex max-w-[85%] flex-col gap-1 self-start rounded-3xl rounded-bl-md bg-surface px-4 py-3 [border-width:var(--border-w)] border-solid border-line">
            <p className="text-sm font-bold">Δημήτρης</p>
            <p className="flex items-center gap-1 text-sm font-semibold">
              <MicIcon className="size-4" />
              Μεταγραφή φωνής
            </p>
            <p className="text-lg">Κι εγώ! Θες να πάμε για καφέ το Σάββατο;</p>
            <p className="text-sm">10:42</p>
            <Button className="self-start">
              <PlayIcon className="size-5" />
              Άκου
            </Button>
          </div>
          <div className="flex max-w-[85%] flex-col gap-1 self-end rounded-3xl rounded-br-md bg-ink px-4 py-3 text-bg [border-width:var(--border-w)] border-solid border-ink">
            <p className="text-sm font-bold">Εσύ</p>
            <p className="text-lg">Ναι, γιατί όχι!</p>
            <p className="text-sm">10:43</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 rounded-2xl bg-primary p-3 text-on-primary [border-width:var(--border-w)] border-solid border-primary-border">
            <span className="grid size-7 place-items-center rounded-full bg-on-primary text-primary">
              <CheckIcon className="size-4" />
            </span>
            <span className="font-bold">Γράφοντας</span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 [border-width:var(--border-w)] border-solid border-line">
            <span className="size-7 rounded-full bg-surface [border-width:var(--border-w)] border-solid border-line" />
            <span className="font-bold">Μιλώντας</span>
          </div>
        </div>

        <Switch label="Αυτόματη εκφώνηση" description="Τα νέα μηνύματα διαβάζονται φωναχτά" checked onChange={() => {}} />

        <ErrorNote live={false} title="Το μήνυμα είναι κενό.">
          Γράψε κάτι πριν την αποστολή.
        </ErrorNote>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary">
            <SendIcon className="size-5" />
            Αποστολή
          </Button>
          <Button variant="accent">
            <LiveIcon />
            Ζωντανή συζήτηση
          </Button>
          <Button>Ασφάλεια</Button>
        </div>
      </div>

      <div className="grid grid-cols-4 bg-surface">
        {[
          { label: "Άτομα", Icon: PeopleIcon, current: true },
          { label: "Μηνύματα", Icon: ChatIcon },
          { label: "Χώροι", Icon: PlaceIcon },
          { label: "Προφίλ", Icon: UserIcon },
        ].map(({ label, Icon, current }) => (
          <span
            key={label}
            className={`flex flex-col items-center gap-1 py-2 text-xs font-semibold ${
              current ? "bg-primary text-on-primary" : "text-ink"
            }`}
          >
            <Icon className="size-6" />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
