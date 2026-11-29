"use client";

/**
 * «Έρωτας · 18+» με ένα match: αμοιβαία κοινοποίηση ορίων και sex chat.
 * Σχέδιο: η οθόνη «Τα όριά μου» του UI kit (μωβ διαβάθμιση, χάρτης σώματος, υπόμνημα).
 *
 * Συναίνεση (κανόνες στη βάση, όχι μόνο εδώ):
 *  - Ο καθένας πατά μόνος του «Θέλω», με επιβεβαίωση που λέει ΑΚΡΙΒΩΣ τι θα γίνει.
 *  - ΔΕΝ δείχνουμε αν ο άλλος το έχει ήδη πατήσει (όχι πίεση). Μόνο «ενεργό» όταν το θέλετε και οι δύο.
 *  - Ανάκληση με ένα πάτημα: κλείνει για τους δύο και τα μηνύματα σβήνονται για πάντα.
 * Ιδιωτικότητα: τα μηνύματα είναι θολά μέχρι το «Δείξε», και δεν εκφωνούνται ποτέ αυτόματα.
 */

import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { thePerson, withPerson } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { useAccessibility } from "@/features/accessibility/provider";
import { bridge } from "@/features/bridge";
import {
  data,
  getIntimacyState,
  getMyBoundaries,
  getPartnerBoundaries,
  listIntimateMessages,
  saveMyBoundaries,
  sendIntimateMessage,
  setIntimacyConsent,
  subscribeIntimateMessages,
  type Boundaries,
  type IntimacyState,
  type IntimateMessage,
} from "@/features/data";
import { BODY_REGIONS, BodyMap, ZONE_LABELS } from "@/gefyra/components/boundaries/BodyMap";
import { BoundaryLegend } from "@/gefyra/components/boundaries/BoundaryLegend";
import { Button, IconButton } from "@/gefyra/components/Button";
import { Icon } from "@/gefyra/components/Icon";
import { Screen } from "@/gefyra/components/Screen";
import type { BodyRegion, ZoneKind } from "@/gefyra/types";
import type { PublicProfile } from "@/lib/types";

/** «Ρώτα πριν»: έτοιμες φράσεις συναίνεσης. Γεμίζουν το πεδίο, δεν στέλνουν μόνες τους. */
const ASK_FIRST = ["Είναι εντάξει αυτό;", "Θέλεις να συνεχίσουμε;", "Ας κάνουμε μια παύση.", "Όχι, δεν το θέλω."];

/** Τα όρια ως κείμενο (για όποιον δεν βλέπει τον χάρτη). */
function BoundaryList({ value }: { value: Boundaries }) {
  const marked = BODY_REGIONS.filter((r) => value[r.id]);
  if (marked.length === 0) return <p className="gf-bounds__hint">Δεν έχει σημειώσει κάτι ακόμα.</p>;
  return (
    <ul style={{ display: "grid", gap: 4 }}>
      {marked.map((r) => (
        <li key={r.id} className="gf-bounds__hint">
          {r.label}: <strong>{ZONE_LABELS[value[r.id] as ZoneKind]}</strong>
        </li>
      ))}
    </ul>
  );
}

const card: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
  padding: 16,
  borderRadius: 20,
  background: "rgba(255,255,255,0.08)",
};

export function Romance({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = use(params);
  const { user } = useAccessibility();
  const announce = useAnnounce();
  const [other, setOther] = useState<PublicProfile | null>(null);
  const [state, setState] = useState<IntimacyState | null>(null);
  const [confirming, setConfirming] = useState<"consent" | "revoke" | null>(null);
  const [mine, setMine] = useState<Boundaries>({});
  const [brush, setBrush] = useState<ZoneKind>("like");
  const [theirs, setTheirs] = useState<Boundaries | null>(null);
  const [messages, setMessages] = useState<IntimateMessage[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(
    async (otherId: string) => {
      const st = await getIntimacyState(otherId);
      setState(st);
      if (st.active) {
        const [b, list] = await Promise.all([getPartnerBoundaries(otherId), listIntimateMessages(conversationId)]);
        setTheirs(b ?? {});
        setMessages(list);
      } else {
        setTheirs(null);
        setMessages([]);
      }
    },
    [conversationId],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const conversations = await data.listConversations();
        const conv = conversations.find((c) => c.id === conversationId);
        const otherId = conv?.memberIds.find((id) => id !== user?.id);
        if (!otherId) {
          if (alive) setNote("Δεν βρέθηκε αυτή η συνομιλία.");
          return;
        }
        const [person, b] = await Promise.all([data.getProfile(otherId), getMyBoundaries()]);
        if (!alive) return;
        setOther(person);
        setMine(b);
        await refresh(otherId);
      } catch {
        if (alive) setNote("Δεν φορτώθηκε. Έλεγξε τη σύνδεσή σου και άνοιξε ξανά τη σελίδα.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [conversationId, user?.id, refresh]);

  // Νέα μηνύματα σε πραγματικό χρόνο (μόνο όσο είναι ενεργό). Ποτέ αυτόματη εκφώνηση.
  useEffect(() => {
    if (!state?.active) return;
    return subscribeIntimateMessages(conversationId, (m) => {
      setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
      if (m.senderId !== user?.id) announce("Νέο μήνυμα στον Έρωτα.");
    });
  }, [state?.active, conversationId, user?.id, announce]);

  async function consent(value: boolean) {
    if (!other) return;
    setConfirming(null);
    try {
      const st = await setIntimacyConsent(other.id, value);
      await refresh(other.id);
      setRevealed(false);
      announce(
        value
          ? st.active
            ? `Ο Έρωτας άνοιξε: το θέλετε και οι δύο.`
            : "Καταχωρίστηκε. Θα ανοίξει μόνο αν το θέλει κι εκείνο το άτομο."
          : "Ανακλήθηκε. Ο Έρωτας έκλεισε για τους δύο και τα μηνύματα σβήστηκαν.",
      );
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Δεν έγινε. Δοκίμασε ξανά.");
    }
  }

  function press(region: BodyRegion) {
    setSaved(false);
    setMine((prev) => {
      const next = { ...prev };
      if (next[region] === brush) delete next[region];
      else next[region] = brush;
      return next;
    });
  }

  async function send() {
    if (!draft.trim()) {
      setNote("Το μήνυμα είναι κενό. Γράψε κάτι πριν το στείλεις.");
      input.current?.focus();
      return;
    }
    try {
      const m = await sendIntimateMessage(conversationId, draft);
      setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
      setDraft("");
      setNote(null);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Το μήνυμα δεν στάλθηκε.");
      if (other) await refresh(other.id);
    }
  }

  const name = other ? withPerson(other) : "";

  return (
    <Screen theme="gradient" label="Έρωτας · 18+">
      <div className="gf-bounds">
        <header className="gf-bounds__head">
          <Link
            href={`/chat/${conversationId}`}
            className="gf-icon-btn gf-icon-btn--glass"
            style={{ "--size": "44px" } as React.CSSProperties}
            aria-label="Πίσω στη συνομιλία"
          >
            <Icon name="back" size={24} />
          </Link>
          <span className="gf-pill-outline">18+ · μόνο αν το θέλετε και οι δύο</span>
          <h1 className="gf-page-title">Έρωτας {name}</h1>
          <p className="gf-bounds__hint">
            Όρια, συναίνεση και κουβέντα για τον έρωτα. Ό,τι γίνεται εδώ μένει ανάμεσά σας, και σβήνεται με ένα πάτημα.
          </p>
        </header>

        {note ? (
          <p className="gf-note gf-note--strong" role="alert">
            {note}
          </p>
        ) : null}

        {/* 1. Συναίνεση */}
        {state && other ? (
          <section aria-labelledby="consent-title" style={card}>
            <h2 id="consent-title" className="gf-heading" style={{ fontSize: 22 }}>
              Συναίνεση
            </h2>
            {!state.eligible ? (
              <p className="gf-bounds__hint">Ο Έρωτας ανοίγει μόνο ανάμεσα σε ενήλικες που έχουν κάνει match.</p>
            ) : state.active ? (
              <>
                <p className="gf-match" role="status" style={{ alignSelf: "flex-start" }}>
                  <Icon name="check" size={14} strokeWidth={3} />
                  <span>Ενεργό · το θέλετε και οι δύο</span>
                </p>
                {confirming === "revoke" ? (
                  <>
                    <p className="gf-bounds__hint" role="alert">
                      Θα κλείσει για τους δύο, τα όρια δεν θα φαίνονται και όλα τα μηνύματα εδώ θα σβηστούν για πάντα.
                    </p>
                    <div className="gf-alert__actions">
                      <Button variant="accent" onClick={() => void consent(false)}>
                        Ναι, σταμάτα
                      </Button>
                      <Button variant="outline" onClick={() => setConfirming(null)}>
                        Άκυρο
                      </Button>
                    </div>
                  </>
                ) : (
                  <Button variant="accent" icon="close" block onClick={() => setConfirming("revoke")}>
                    Σταμάτα · ανάκληση συναίνεσης
                  </Button>
                )}
              </>
            ) : state.iConsented ? (
              <>
                <p className="gf-bounds__hint" role="status">
                  Το είπες. Θα ανοίξει μόνο αν το θέλει κι {thePerson(other)}. Δεν του/της λέμε ότι το πάτησες.
                </p>
                <Button variant="outline" onClick={() => void consent(false)}>
                  Το παίρνω πίσω
                </Button>
              </>
            ) : confirming === "consent" ? (
              <>
                <p className="gf-bounds__hint" role="alert">
                  Αν το θέλει κι {thePerson(other)}: θα βλέπει τα όριά σου, θα βλέπεις τα δικά του/της, και θα ανοίξει ένα
                  ιδιωτικό chat για τον έρωτα. Μπορείς να το σταματήσεις όποτε θέλεις, με ένα πάτημα.
                </p>
                <div className="gf-alert__actions">
                  <Button variant="accent" onClick={() => void consent(true)}>
                    Ναι, το θέλω
                  </Button>
                  <Button variant="outline" onClick={() => setConfirming(null)}>
                    Όχι τώρα
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="gf-bounds__hint">
                  Δεν θα μάθει ότι το πάτησες, εκτός αν το θέλει κι εκείνο το άτομο. Ποτέ πίεση.
                </p>
                <Button variant="accent" icon="heart" block onClick={() => setConfirming("consent")}>
                  Θέλω τον Έρωτα {name}
                </Button>
              </>
            )}
          </section>
        ) : null}

        {/* 2. Τα όριά μου (πάντα ιδιωτικά) */}
        <section aria-labelledby="mine-title" style={card}>
          <h2 id="mine-title" className="gf-heading" style={{ fontSize: 22 }}>
            Τα όριά μου
          </h2>
          <p className="gf-bounds__hint">Διάλεξε τι θέλεις να δείξεις και πάτησε σε ένα σημείο.</p>
          <div className="gf-bodymap">
            <BodyMap value={mine} onRegionPress={press} />
          </div>
          <BoundaryLegend active={brush} onChange={setBrush} />
          <p className="gf-bounds__privacy">
            <Icon name="lock" size={18} />
            <span>Φαίνεται μόνο με αμοιβαία συναίνεση</span>
          </p>
          <Button
            variant="accent"
            block
            onClick={async () => {
              try {
                await saveMyBoundaries(mine);
                setSaved(true);
                announce("Τα όριά σου αποθηκεύτηκαν.");
              } catch (e) {
                setNote(e instanceof Error ? e.message : "Δεν αποθηκεύτηκαν.");
              }
            }}
          >
            {saved ? "Αποθηκεύτηκε" : "Αποθήκευση"}
          </Button>
        </section>

        {/* 3. Τα όρια του άλλου + sex chat: μόνο όταν είναι ενεργό */}
        {state?.active && other ? (
          <>
            <section aria-labelledby="theirs-title" style={card}>
              <h2 id="theirs-title" className="gf-heading" style={{ fontSize: 22 }}>
                Τα όρια {other.gender === "Γυναίκα" ? "της" : "του"} {other.displayName}
              </h2>
              <div className="gf-bodymap">
                <BodyMap value={theirs ?? {}} readOnly />
              </div>
              <BoundaryList value={theirs ?? {}} />
              <p className="gf-bounds__privacy">
                <Icon name="lock" size={18} />
                <span>Ρώτα πάντα πριν. Τα όρια αλλάζουν, και το «όχι» ισχύει πάντα.</span>
              </p>
            </section>

            <section aria-labelledby="chat-title" style={card}>
              <h2 id="chat-title" className="gf-heading" style={{ fontSize: 22 }}>
                Sex chat
              </h2>
              <Button variant="outline" size="md" aria-pressed={revealed} onClick={() => setRevealed((r) => !r)}>
                {revealed ? "Κρύψε τα μηνύματα" : "Δείξε τα μηνύματα"}
              </Button>
              {messages.length === 0 ? (
                <p className="gf-bounds__hint">Δεν υπάρχουν μηνύματα ακόμα.</p>
              ) : (
                <ol className="gf-messages" style={{ padding: 0 }} aria-hidden={!revealed || undefined}>
                  {messages.map((m) => {
                    const own = m.senderId === user?.id;
                    return (
                      <li key={m.id} className={`gf-msg gf-msg--${own ? "out" : "in"}`}>
                        <span className="gf-sr-only">{own ? "Εσύ" : other.displayName}:</span>
                        <div className={`gf-bubble ${revealed ? "" : "gf-bubble--blurred"}`} style={revealed ? undefined : { filter: "blur(7px)" }}>
                          <p className="gf-bubble__text">{m.text}</p>
                        </div>
                        {revealed && !own ? (
                          <Button variant="soft" size="md" icon="play" onClick={() => void bridge.speak(m.text, { voiceId: other.voiceId })}>
                            Άκου (με ακουστικά)
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
              <p className="gf-bounds__hint">Ρώτα πριν:</p>
              <ul className="gf-chips" style={{ padding: 0, flexWrap: "wrap" }}>
                {ASK_FIRST.map((t) => (
                  <li key={t}>
                    <button
                      type="button"
                      className="gf-chip"
                      onClick={() => {
                        setDraft(t);
                        input.current?.focus();
                      }}
                    >
                      {t}
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="gf-composer"
                style={{ position: "static", borderRadius: 20, padding: 10 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <label htmlFor="intimate-input" className="gf-sr-only">
                  Μήνυμα στον Έρωτα
                </label>
                <input
                  ref={input}
                  id="intimate-input"
                  className="gf-input"
                  placeholder="Γράψε…"
                  value={draft}
                  autoComplete="off"
                  onChange={(e) => setDraft(e.target.value)}
                />
                <IconButton type="submit" label="Στείλε" icon="send" variant="violet" size={56} />
              </form>
            </section>
          </>
        ) : null}
      </div>
    </Screen>
  );
}
