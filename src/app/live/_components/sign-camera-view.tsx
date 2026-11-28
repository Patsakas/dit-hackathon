"use client";

/**
 * Η κάμερα της νοηματικής (σχέδιο «Γέφυρα», οθόνη 2: σκούρο κάδρο, ετικέτα «Νοηματική → φωνή»).
 * Το βίντεο είναι ΜΟΝΟ για τον ίδιο τον χρήστη (καθρέφτης), και δεν φεύγει από τη συσκευή (Ι12).
 * Τα σημεία των χεριών (πορτοκαλί) δείχνουν ότι η Γέφυρα βλέπει τα χέρια.
 */

import type { RefObject } from "react";
import { SignIcon } from "@/components/ui/icons";
import type { SignCameraStatus } from "@/features/bridge/sign/use-sign-camera";

export function SignCameraView({
  videoRef,
  canvasRef,
  status,
  error,
  handsVisible,
  mirrored = true,
  children,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  status: SignCameraStatus;
  error: string | null;
  handsVisible: boolean;
  /** Καθρέφτης μόνο για την κάμερα (όχι για βίντεο από άλλη καρτέλα). */
  mirrored?: boolean;
  /** Υπότιτλοι / νοήματα πάνω στο βίντεο. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-[#120a24] text-white">
        {/* Καθρέφτης, όπως κάθε selfie κάμερα. Το βίντεο είναι διακοσμητικό για τον screen reader:
            ό,τι σημαίνει (αναγνωρισμένα νοήματα) υπάρχει και ως κείμενο. */}
        <div aria-hidden="true" className="absolute inset-0">
          <video
            ref={videoRef}
            muted
            playsInline
            className={`absolute inset-0 size-full object-contain ${mirrored ? "-scale-x-100" : ""}`}
          />
          <canvas
            ref={canvasRef}
            className={`absolute inset-0 size-full object-contain ${mirrored ? "-scale-x-100" : ""}`}
          />
        </div>

        <p className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-footnote font-bold text-on-primary">
          <SignIcon className="size-4" />
          Νοηματική → φωνή
        </p>
        {status === "ready" ? (
          <p className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-footnote font-bold">
            <span
              aria-hidden="true"
              className={`size-2.5 rounded-full ${handsVisible ? "bg-[#34c77b]" : "bg-white/60"}`}
            />
            {handsVisible ? "Βλέπω τα χέρια σου" : "Σήκωσε τα χέρια σου"}
          </p>
        ) : null}
        {status === "starting" ? (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-body font-semibold">
            Ανοίγει η κάμερα και φορτώνει η αναγνώριση νοημάτων…
          </p>
        ) : null}
        {children ? <div className="absolute inset-x-3 bottom-3">{children}</div> : null}
      </div>
      {status === "error" && error ? (
        <p role="alert" className="rounded-xl border-2 border-(--danger) bg-(--danger-bg) p-3 font-semibold text-(--danger)">
          <span aria-hidden="true">⚠️ </span>
          {error}
        </p>
      ) : null}
      <p className="text-footnote text-(--ink-2)">
        Η εικόνα μένει σε αυτή τη συσκευή: δεν αποθηκεύεται. Κρατάμε μόνο τα σημεία των χεριών.
      </p>
    </div>
  );
}
