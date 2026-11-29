"use client";

/**
 * Από το QR της κλήσης: το κινητό μπαίνει ως το ΑΛΛΟ demo πρόσωπο της συνομιλίας και ανοίγει την κλήση
 * («δεύτερη κάμερα» για το demo). Δουλεύει ΜΟΝΟ για τους φανταστικούς demo λογαριασμούς (signInAsDemo).
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAccessibility } from "@/features/accessibility/provider";
import { Button } from "@/gefyra/components/Button";
import { Screen } from "@/gefyra/components/Screen";

export function JoinCall() {
  const params = useSearchParams();
  const router = useRouter();
  const { signIn } = useAccessibility();
  const [error, setError] = useState<string | null>(null);
  const conversationId = params.get("c") ?? "";
  const as = params.get("as") ?? "";

  useEffect(() => {
    if (!conversationId || !as) return;
    let alive = true;
    signIn(as)
      .then(() => alive && router.replace(`/call/${encodeURIComponent(conversationId)}`))
      .catch(() => alive && setError("Η σύνδεση δεν έγινε. Σκάναρε ξανά το QR από την οθόνη της κλήσης."));
    return () => {
      alive = false;
    };
  }, [conversationId, as, signIn, router]);

  return (
    <Screen label="Μπες στην κλήση">
      <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: 24 }}>
        <h1 className="gf-page-title">Μπαίνεις στην κλήση…</h1>
        {!conversationId || !as ? (
          <p className="gf-note gf-note--strong" role="alert">
            Ο σύνδεσμος δεν είναι πλήρης. Σκάναρε ξανά το QR από την οθόνη της κλήσης.
          </p>
        ) : error ? (
          <>
            <p className="gf-note gf-note--strong" role="alert">
              {error}
            </p>
            <Button onClick={() => router.push("/")}>Στην αρχική</Button>
          </>
        ) : (
          <p role="status" className="gf-empty">
            Σύνδεση…
          </p>
        )}
      </div>
    </Screen>
  );
}
