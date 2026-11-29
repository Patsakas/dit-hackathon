"use client";

/**
 * Γνωριμίες, ΑΚΡΙΒΩΣ όπως το UI kit (src/gefyra/screens/DiscoverScreen), με πραγματικά δεδομένα:
 *  - Κουμπιά Πάσο · Μου αρέσει · Πες γεια (το σύρσιμο είναι προαιρετικό, ποτέ ο μόνος τρόπος).
 *  - «Πρώτα η κουβέντα»: η κάρτα δείχνει μία απάντηση και πώς επικοινωνεί κάποιος, ποτέ διάγνωση.
 *  - Μου αρέσει / Πες γεια → like (το «Γεια σου!» γίνεται το πρώτο μήνυμα αν κάνετε match).
 *  - Η συνομιλία ανοίγει ΜΟΝΟ μετά από αμοιβαίο like (το επιβάλλει η βάση).
 *  - Καθόλου φίλτρο αναπηρίας.
 */

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { withPerson } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { useAccessibility } from "@/features/accessibility/provider";
import {
  data,
  getDatingProfile,
  listLikesForMe,
  listPhotos,
  PROMPTS,
  sendLike,
  type IncomingLike,
} from "@/features/data";
import { Button } from "@/gefyra/components/Button";
import type { IconName } from "@/gefyra/components/Icon";
import { DiscoverScreen } from "@/gefyra/screens/DiscoverScreen";
import { TAB_HREF } from "@/gefyra/routes";
import type { Profile, SwipeDecision } from "@/gefyra/types";
import type { PublicProfile } from "@/lib/types";


/** Εικονίδιο για το «πώς επικοινωνεί» (μόνο για όψη: το κείμενο υπάρχει πάντα). */
function commIcon(summary: string): IconName | undefined {
  const s = summary.toLocaleLowerCase("el");
  if (s.includes("νοηματ")) return "hand";
  if (s.includes("φων") || s.includes("υπαγορ")) return "mic";
  if (s.includes("γραπτ") || s.includes("γράφω")) return "message";
  return undefined;
}

type Notice = { kind: "match"; person: PublicProfile; conversationId: string } | { kind: "sent"; person: PublicProfile };

export function DiscoverList() {
  const router = useRouter();
  const announce = useAnnounce();
  const { user } = useAccessibility();
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [people, setPeople] = useState<Record<string, PublicProfile>>({});
  const [likes, setLikes] = useState<IncomingLike[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [list, conversations, incoming] = await Promise.all([
          data.listDiscover(),
          data.listConversations(),
          listLikesForMe().catch(() => [] as IncomingLike[]),
        ]);
        // Όσοι έχουμε ήδη match είναι στα Μηνύματα, όχι στη στοίβα.
        const fresh = list.filter((p) => !conversations.some((c) => c.memberIds.includes(p.id)));
        const ids = fresh.map((p) => p.id);
        const [photos, dating] = await Promise.all([
          listPhotos(ids).catch(() => ({}) as Awaited<ReturnType<typeof listPhotos>>),
          Promise.all(ids.map((id) => getDatingProfile(id).catch(() => null))),
        ]);
        if (!alive) return;
        setLikes(incoming);
        setPeople(Object.fromEntries(fresh.map((p) => [p.id, p])));
        setProfiles(
          fresh.map((p, i): Profile => {
            const own = photos[p.id] ?? [];
            const first = dating[i]?.answers[0];
            const icon = commIcon(p.communicationSummary);
            return {
              id: p.id,
              name: p.displayName,
              age: p.age,
              city: p.area ?? "",
              verified: p.verified,
              photos: own.map((ph) => ph.url),
              photoCount: Math.max(own.length, 1),
              photoAlt: own[0]?.alt || undefined,
              photoIsAi: own[0]?.aiGenerated,
              quote: first ? { prompt: PROMPTS[first.promptId], text: first.text } : undefined,
              tags: [
                { label: p.communicationSummary, ...(icon ? { icon } : {}) },
                ...p.interests.slice(0, 2).map((label) => ({ label })),
              ],
            };
          }),
        );
      } catch {
        if (alive) setError("Δεν φορτώθηκαν οι γνωριμίες. Έλεγξε τη σύνδεσή σου και άνοιξε ξανά τη σελίδα.");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function decide(profile: Profile, decision: SwipeDecision) {
    const person = people[profile.id];
    if (!person || decision === "pass") return;
    try {
      const result = await sendLike(person.id, decision === "hello" ? { comment: "Γεια σου!" } : undefined);
      if (result.matched && result.conversationId) {
        setNotice({ kind: "match", person, conversationId: result.conversationId });
        announce(`Κάνατε match ${withPerson(person)}. Η συνομιλία άνοιξε.`);
      } else {
        setNotice({ kind: "sent", person });
        announce(`Το like στάλθηκε ${person.gender === "Γυναίκα" ? "στη" : "στον"} ${person.displayName}.`);
      }
    } catch {
      setError("Το like δεν στάλθηκε. Δοκίμασε ξανά.");
    }
  }

  const banner =
    error || notice || likes.length > 0 ? (
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 16px 0" }}>
        {error ? (
          <p className="gf-note gf-note--strong" role="alert">
            {error}
          </p>
        ) : null}
        {notice?.kind === "match" ? (
          <div className="gf-note gf-note--strong" role="status" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <span>Κάνατε match {withPerson(notice.person)}! Η συνομιλία άνοιξε.</span>
            <Button size="md" onClick={() => router.push(`/chat/${notice.conversationId}`)}>
              Πήγαινε στη συνομιλία
            </Button>
          </div>
        ) : notice?.kind === "sent" ? (
          <p className="gf-note gf-note--strong" role="status">
            Το like στάλθηκε. Αν σου κάνει κι εκείνο το άτομο like, ανοίγει η συνομιλία.
          </p>
        ) : null}
        {likes.length > 0 && !notice ? (
          <div className="gf-note gf-note--strong" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <span>
              Σου έκαναν like: {likes.map((l) => l.from.displayName).join(", ")}
            </span>
            <Button
              size="md"
              variant="accent"
              onClick={() => router.push(`/people/${encodeURIComponent(likes[0].from.id)}`)}
            >
              Δες ποιος και απάντησε
            </Button>
          </div>
        ) : null}
      </div>
    ) : null;

  if (profiles === null && !error) {
    return (
      <p role="status" className="gf-screen gf-screen--light gf-empty">
        Φόρτωση γνωριμιών…
      </p>
    );
  }

  return (
    <DiscoverScreen
      // key: όταν φορτωθούν νέα προφίλ, η στοίβα ξεκινά από την αρχή
      key={profiles?.length ?? 0}
      profiles={profiles ?? []}
      banner={banner}
      emptyText={user ? "Είδες όλα τα προφίλ για τώρα. Ξαναδές αργότερα." : "Συνδέσου για να δεις γνωριμίες."}
      onDecision={decide}
      onOpenProfile={(p) => router.push(`/people/${encodeURIComponent(p.id)}`)}
      onOpenFilters={() => router.push("/profile")}
      onNavigate={(tab) => router.push(TAB_HREF[tab])}
    />
  );
}
