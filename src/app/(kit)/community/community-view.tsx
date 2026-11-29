"use client";

/**
 * Κοινότητα (σχέδιο «Γέφυρα», οθόνη 6): ομάδες και εκδηλώσεις με «Θα έρθω».
 * Προσαρμογές στους κανόνες μας:
 *  - Τα χαρακτηριστικά προσβασιμότητας με εικονίδιο ΚΑΙ κείμενο (στο σχέδιο ήταν μόνο εικονίδια), και ό,τι
 *    δεν έχει ελεγχθεί λέγεται (§6).
 *  - Η εικονογράφηση έχει ορατή περιγραφή (στο σχέδιο ήταν placeholder).
 *  - Επιβεβαίωση «Θα έρθω» που μένει (role=status), όχι toast που χάνεται.
 */

import { useState } from "react";
import { useAnnounce } from "@/components/ui/announcer";
import { Button } from "@/components/ui/button";
import {
  CalendarIcon,
  CaptionsIcon,
  CheckIcon,
  DogIcon,
  PlaceIcon,
  QuietIcon,
  SignIcon,
  WheelchairIcon,
} from "@/components/ui/icons";
import { PageTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";
import {
  EVENT_FEATURES,
  EVENTS,
  GROUPS,
  loadGoing,
  saveGoing,
  type CommunityEvent,
  type EventFeature,
  type Group,
} from "@/features/community/demo";

const FEATURE_ICON: Record<EventFeature, (p: { className?: string }) => React.ReactNode> = {
  stepFree: WheelchairIcon,
  sign: SignIcon,
  captions: CaptionsIcon,
  quiet: QuietIcon,
  toilet: WheelchairIcon,
  guideDog: DogIcon,
};

export function CommunityView() {
  const { user } = useAccessibility();
  const announce = useAnnounce();
  const userId = user?.id ?? "anonymous";
  const [group, setGroup] = useState<Group | "all">("all");
  const [going, setGoing] = useState<string[]>(() => (typeof window === "undefined" ? [] : loadGoing(userId)));

  const shown = group === "all" ? EVENTS : EVENTS.filter((e) => e.group === group);

  function toggle(event: CommunityEvent) {
    const isGoing = going.includes(event.id);
    const next = isGoing ? going.filter((id) => id !== event.id) : [...going, event.id];
    setGoing(next);
    saveGoing(userId, next);
    announce(isGoing ? `Ακύρωσες τη συμμετοχή σου: ${event.title}.` : `Θα είσαι εκεί: ${event.title}, ${event.when}.`);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-1 px-1">
        <PageTitle>Κοινότητα</PageTitle>
        <p className="text-body text-ink-2">Ομάδες και εκδηλώσεις. Κάθε εκδήλωση λέει ακριβώς τι προσβασιμότητα έχει.</p>
      </div>

      <div role="group" aria-label="Ομάδες" className="flex flex-wrap gap-2">
        {(["all", ...GROUPS] as const).map((g) => (
          <Button
            key={g}
            variant={group === g ? "primary" : "secondary"}
            aria-pressed={group === g}
            onClick={() => setGroup(g)}
            className="rounded-full py-2 text-subheadline"
          >
            {group === g ? <CheckIcon className="size-4" /> : null}
            {g === "all" ? "Όλες" : g}
          </Button>
        ))}
      </div>

      <output className="px-1 text-subheadline font-semibold text-ink-2">
        {shown.length === 1 ? "1 εκδήλωση" : `${shown.length} εκδηλώσεις`}
      </output>

      <ul className="flex flex-col gap-5">
        {shown.map((event, index) => {
          const isGoing = going.includes(event.id);
          return (
            <li key={event.id}>
              <article
                aria-labelledby={`${event.id}-title`}
                className="card overflow-hidden rounded-3xl shadow-[var(--shadow-card)]"
              >
                <figure className="m-0">
                  <EventPicture variant={index % 3} />
                  <figcaption className="bg-surface-2 px-4 py-2 text-footnote font-medium text-ink-2">
                    <span className="sr-only">Εικονογράφηση: </span>
                    {event.picture}
                  </figcaption>
                </figure>
                <div className="flex flex-col gap-3 p-5">
                  <div className="flex flex-col gap-1">
                    <p className="text-footnote font-bold text-accent">{event.group}</p>
                    <h2 id={`${event.id}-title`} className="text-title2 font-extrabold">
                      {event.title}
                    </h2>
                    <p className="flex items-center gap-2 text-body font-semibold">
                      <CalendarIcon className="size-5 text-accent" />
                      {event.when}
                    </p>
                    <p className="flex items-center gap-2 text-body">
                      <PlaceIcon className="size-5 text-accent" />
                      {event.where}
                    </p>
                  </div>

                  <section aria-label="Προσβασιμότητα" className="flex flex-col gap-2">
                    <ul className="flex flex-wrap gap-2">
                      {event.features.map((f) => {
                        const Icon = FEATURE_ICON[f];
                        return (
                          <li
                            key={f}
                            className="flex items-center gap-1.5 rounded-xl bg-tint px-3 py-2 text-subheadline font-semibold"
                          >
                            <Icon className="size-5 text-accent" />
                            {EVENT_FEATURES[f]}
                          </li>
                        );
                      })}
                    </ul>
                    {event.unknown ? <p className="text-subheadline text-ink-2">Δεν ξέρουμε ακόμα: {event.unknown}</p> : null}
                  </section>

                  <p className="text-subheadline text-ink-2">
                    {event.going + (isGoing ? 1 : 0)} άτομα θα είναι εκεί
                  </p>

                  {isGoing ? (
                    <div className="flex flex-col gap-2">
                      <p className="flex items-center gap-2 rounded-2xl bg-tint p-3 text-body font-bold">
                        <CheckIcon className="size-5 text-accent" />
                        Θα είσαι εκεί
                      </p>
                      <Button variant="quiet" onClick={() => toggle(event)} className="self-start">
                        Δεν θα έρθω τελικά<span className="sr-only">: {event.title}</span>
                      </Button>
                    </div>
                  ) : (
                    <Button variant="cta" onClick={() => toggle(event)} className="w-full rounded-2xl py-3.5 text-title3">
                      Θα έρθω<span className="sr-only">: {event.title}, {event.when}</span>
                    </Button>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Εικονογράφηση της κάρτας (σχέδιο «Γέφυρα»): σιλουέτες σε διαβάθμιση. Διακοσμητική· η περιγραφή είναι από κάτω. */
function EventPicture({ variant }: { variant: number }) {
  const people = [
    [44, 46],
    [156, 30],
    [268, 50],
  ];
  return (
    <svg viewBox="0 0 358 170" aria-hidden="true" className="block h-auto w-full">
      <defs>
        <linearGradient id={`ev-grad-${variant}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={["#ff7a45", "#6d3bff", "#2a1257"][variant]} />
          <stop offset="1" stopColor={["#6d3bff", "#ff7a45", "#6d3bff"][variant]} />
        </linearGradient>
      </defs>
      <rect width="358" height="170" fill={`url(#ev-grad-${variant})`} />
      {people.map(([x, y]) => (
        <g key={x} fill="rgb(255 255 255 / 0.28)">
          <circle cx={x + 23} cy={y + 23} r="23" />
          <path d={`M${x - 20} 170 v-40 a43 43 0 0 1 86 0 v40 z`} transform={`translate(0 ${y - 30})`} />
        </g>
      ))}
    </svg>
  );
}
