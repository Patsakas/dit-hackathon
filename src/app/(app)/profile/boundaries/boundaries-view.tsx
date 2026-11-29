"use client";

/**
 * «Τα όριά μου» (σχέδιο «Γέφυρα», οθόνη 5, 18+): χάρτης σώματος με ζώνες
 * «Μου αρέσει · Πονάω · Δεν έχω αίσθηση · Μην αγγίζεις».
 *
 * Πολύ ευαίσθητα δεδομένα (υγεία, σεξουαλικότητα), οπότε σε σχέση με το σχέδιο:
 *  - Μόνο αν το επιλέξεις: πρώτα εξήγηση και ρητή επιλογή. Μόνο για 18+.
 *  - ΜΟΝΟ στη συσκευή (localStorage). Δεν φεύγει από εδώ και δεν το βλέπει κανείς. Η κοινοποίηση με
 *    αμοιβαία συναίνεση ΔΕΝ υπάρχει ακόμα, και το λέμε, αντί να υποσχόμαστε κάτι που δεν κάνει η εφαρμογή.
 *  - Όχι μόνο χρώμα (WCAG 1.4.1): κάθε κατάσταση έχει και σύμβολο (✓ ! ~ ✕) και μοτίβο.
 *  - Εναλλακτική χωρίς τη φιγούρα: λίστα με μία επιλογή ανά ζώνη (screen reader, πληκτρολόγιο, μικροί στόχοι).
 *  - Επιβεβαίωση αποθήκευσης που μένει, και «Σβήσε τα όριά μου».
 */

import { useEffect, useRef, useState } from "react";
import { useAnnounce } from "@/components/ui/announcer";
import { Button, ButtonLink } from "@/components/ui/button";
import { LockIcon } from "@/components/ui/icons";
import { PageTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";

type ZoneState = "like" | "pain" | "numb" | "noTouch";

const STATES: { key: ZoneState; label: string; symbol: string; color: string }[] = [
  { key: "like", label: "Μου αρέσει", symbol: "✓", color: "#34c77b" },
  { key: "pain", label: "Πονάω", symbol: "!", color: "#e5484d" },
  { key: "numb", label: "Δεν έχω αίσθηση", symbol: "~", color: "#c9c2da" },
  { key: "noTouch", label: "Μην αγγίζεις", symbol: "✕", color: "transparent" },
];
const stateOf = (key: ZoneState) => STATES.find((s) => s.key === key)!;

interface Zone {
  id: string;
  label: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** Οι ζώνες του σχεδίου. Όλες ξεκινούν «Δεν έχω πει»: τίποτα δεν προσυμπληρώνεται για τον χρήστη. */
const ZONES: Zone[] = [
  { id: "shoulder-l", label: "Αριστερός ώμος", cx: 63, cy: 96, rx: 14, ry: 10 },
  { id: "shoulder-r", label: "Δεξιός ώμος", cx: 137, cy: 96, rx: 14, ry: 10 },
  { id: "chest", label: "Στήθος", cx: 100, cy: 140, rx: 24, ry: 18 },
  { id: "hand-l", label: "Αριστερό χέρι", cx: 39, cy: 178, rx: 11, ry: 12 },
  { id: "hand-r", label: "Δεξί χέρι", cx: 161, cy: 178, rx: 11, ry: 12 },
  { id: "hip-l", label: "Αριστερός γοφός", cx: 78, cy: 230, rx: 13, ry: 13 },
  { id: "hip-r", label: "Δεξιός γοφός", cx: 122, cy: 230, rx: 13, ry: 13 },
  { id: "leg-l", label: "Αριστερό πόδι", cx: 78, cy: 295, rx: 13, ry: 26 },
  { id: "leg-r", label: "Δεξί πόδι", cx: 122, cy: 295, rx: 13, ry: 26 },
];

const BODY_OUTLINE =
  "M90 66 C90 74 80 78 66 80 C52 82 44 92 42 106 L32 172 C30 184 46 186 46 174 L56 118 L60 196 L62 330 C62 342 92 342 94 330 L96 222 C97 212 103 212 104 222 L106 330 C108 342 138 342 138 330 L140 196 L144 118 L154 174 C154 186 170 184 168 172 L158 106 C156 92 148 82 134 80 C120 78 110 74 110 66";

type Saved = { optedIn: boolean; zones: Record<string, ZoneState> };
const KEY = "unify-boundaries-v1";

function load(userId: string): Saved {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Saved>;
    return all[userId] ?? { optedIn: false, zones: {} };
  } catch {
    return { optedIn: false, zones: {} };
  }
}

function store(userId: string, value: Saved | null) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Saved>;
    if (value) all[userId] = value;
    else delete all[userId];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* χωρίς αποθήκευση: μένει μόνο σε αυτή τη σελίδα */
  }
}

export function BoundariesView() {
  const { user } = useAccessibility();
  const announce = useAnnounce();
  const userId = user?.id ?? "anonymous";
  const [saved, setSaved] = useState<Saved>(() =>
    typeof window === "undefined" ? { optedIn: false, zones: {} } : load(userId),
  );
  const [zones, setZones] = useState<Record<string, ZoneState>>(saved.zones);
  const [status, setStatus] = useState<string | null>(null);
  // Πάντα από την πιο πρόσφατη κατάσταση (και με γρήγορα διαδοχικά πατήματα).
  const latest = useRef(zones);
  useEffect(() => {
    latest.current = zones;
  });

  if (user && user.age < 18) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-8">
        <PageTitle>Τα όριά μου</PageTitle>
        <p className="text-body">Αυτή η σελίδα είναι μόνο για ενήλικες.</p>
        <ButtonLink href="/profile" variant="primary" className="self-start">
          Πίσω στο Προφίλ
        </ButtonLink>
      </div>
    );
  }

  function optIn() {
    const next = { optedIn: true, zones };
    setSaved(next);
    store(userId, next);
  }

  function setZone(id: string, value: ZoneState | "") {
    setStatus(null);
    setZones((z) => {
      const next = { ...z };
      if (value) next[id] = value;
      else delete next[id];
      return next;
    });
  }

  function cycle(zone: Zone) {
    const current = latest.current[zone.id];
    const i = current ? STATES.findIndex((s) => s.key === current) : -1;
    const next = STATES[(i + 1) % STATES.length].key;
    latest.current = { ...latest.current, [zone.id]: next };
    setZone(zone.id, next);
    announce(`${zone.label}: ${stateOf(next).label}`);
  }

  function save() {
    const next = { optedIn: true, zones };
    setSaved(next);
    store(userId, next);
    setStatus("Τα όριά σου αποθηκεύτηκαν σε αυτή τη συσκευή.");
  }

  function erase() {
    store(userId, null);
    setZones({});
    setSaved({ optedIn: false, zones: {} });
    setStatus(null);
    announce("Τα όριά σου σβήστηκαν από αυτή τη συσκευή.");
  }

  return (
    <div className="flex flex-1 flex-col bg-linear-to-b from-(--hero-from) to-(--hero-to) text-white">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
        <div className="flex flex-col gap-3">
          <p className="self-start rounded-full border-2 border-white/80 px-3 py-1 text-footnote font-bold">
            18+ · μόνο αν το επιλέξεις
          </p>
          <PageTitle className="text-white!">Τα όριά μου</PageTitle>
          <p className="text-body">
            Δείξε πού σου αρέσει να σε αγγίζουν, πού πονάς, πού δεν έχεις αίσθηση και πού δεν θέλεις να σε αγγίζουν.
          </p>
          <p className="flex items-start gap-2 rounded-2xl bg-white/12 p-3 text-subheadline font-semibold">
            <LockIcon className="mt-0.5 size-5" />
            Μένει μόνο σε αυτή τη συσκευή και δεν το βλέπει κανείς άλλος. Η κοινοποίηση με αμοιβαία συναίνεση (μόνο αν
            το θέλετε και οι δύο) δεν υπάρχει ακόμα.
          </p>
        </div>

        {!saved.optedIn ? (
          <div className="flex flex-col gap-3">
            <Button variant="cta" onClick={optIn} className="w-full rounded-2xl py-4 text-title3">
              Θέλω να συμπληρώσω τα όριά μου
            </Button>
            <ButtonLink href="/profile" className="w-full rounded-2xl">
              Όχι τώρα
            </ButtonLink>
          </div>
        ) : (
          <>
            <section aria-labelledby="figure-title" className="flex flex-col items-center gap-4">
              <h2 id="figure-title" className="sr-only">
                Χάρτης σώματος
              </h2>
              <svg width="220" height="380" viewBox="0 0 200 350" role="group" aria-label="Χάρτης σώματος: πάτα μια ζώνη για να αλλάξει">
                <defs>
                  <filter id="zone-soft" x="-60%" y="-60%" width="220%" height="220%">
                    <feGaussianBlur stdDeviation="1.5" />
                  </filter>
                </defs>
                <g pointerEvents="none" fill="rgb(255 255 255 / 0.06)" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="100" cy="40" r="26" />
                  <path d={BODY_OUTLINE} />
                </g>
                {ZONES.map((zone) => {
                  const value = zones[zone.id];
                  const s = value ? stateOf(value) : null;
                  return (
                    <g
                      key={zone.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${zone.label}: ${s ? s.label : "δεν έχεις πει"}. Πάτα για αλλαγή.`}
                      onClick={() => cycle(zone)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          cycle(zone);
                        }
                      }}
                      className="cursor-pointer outline-none [&:focus-visible>ellipse:first-child]:stroke-[#ff7a45] [&:focus-visible>ellipse:first-child]:stroke-[4]"
                    >
                      <ellipse
                        cx={zone.cx}
                        cy={zone.cy}
                        rx={zone.rx + 4}
                        ry={zone.ry + 4}
                        fill={s && s.key !== "noTouch" ? s.color : "rgb(255 255 255 / 0.08)"}
                        stroke="#fff"
                        strokeWidth={s?.key === "noTouch" ? 2 : s ? 0 : 1}
                        strokeDasharray={s?.key === "noTouch" ? "5 4" : s ? undefined : "2 4"}
                        opacity={0.92}
                        filter={s && s.key !== "noTouch" ? "url(#zone-soft)" : undefined}
                      />
                      {s ? (
                        <text
                          x={zone.cx}
                          y={zone.cy + 5}
                          textAnchor="middle"
                          fontSize="15"
                          fontWeight="800"
                          fill={s.key === "numb" ? "#2a1257" : "#fff"}
                          aria-hidden="true"
                        >
                          {s.symbol}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>

              <ul aria-label="Υπόμνημα" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
                {STATES.map((s) => (
                  <li key={s.key} className="flex items-center gap-2 text-subheadline font-semibold">
                    <span
                      aria-hidden="true"
                      className="grid size-6 place-items-center rounded-full text-footnote font-extrabold"
                      style={{
                        background: s.key === "noTouch" ? "transparent" : s.color,
                        border: s.key === "noTouch" ? "2px dashed #fff" : undefined,
                        color: s.key === "numb" ? "#2a1257" : "#fff",
                      }}
                    >
                      {s.symbol}
                    </span>
                    {s.label}
                  </li>
                ))}
              </ul>
            </section>

            {/* Η ίδια πληροφορία χωρίς τη φιγούρα: μία επιλογή ανά ζώνη. */}
            <section aria-labelledby="list-title" className="flex flex-col gap-2 rounded-3xl bg-surface p-4 text-ink">
              <h2 id="list-title" className="text-title3 font-extrabold">
                Ζώνη προς ζώνη
              </h2>
              <ul className="flex flex-col gap-3">
                {ZONES.map((zone) => (
                  <li key={zone.id} className="flex flex-col gap-1">
                    <label htmlFor={`zone-${zone.id}`} className="text-subheadline font-bold">
                      {zone.label}
                    </label>
                    <select
                      id={`zone-${zone.id}`}
                      value={zones[zone.id] ?? ""}
                      onChange={(e) => setZone(zone.id, e.target.value as ZoneState | "")}
                      className="target rounded-xl border-[length:var(--border-w)] border-line bg-surface px-3 text-body"
                    >
                      <option value="">Δεν έχω πει</option>
                      {STATES.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.symbol} {s.label}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </section>

            <div className="flex flex-col gap-3">
              <Button variant="cta" onClick={save} className="w-full rounded-2xl py-4 text-title3">
                Αποθήκευση
              </Button>
              <p role="status" className="min-h-6 text-center text-body font-bold">
                {status}
              </p>
              <Button variant="quiet" onClick={erase} className="self-center text-white! underline">
                Σβήσε τα όριά μου από αυτή τη συσκευή
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
