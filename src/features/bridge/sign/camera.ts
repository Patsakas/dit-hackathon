/**
 * Κάμερα → σημεία χεριών (MediaPipe Hand Landmarker), ΜΟΝΟ στον browser. Ιδιοκτησία: `ai-bridge`.
 * Το βίντεο δεν φεύγει ποτέ από τη συσκευή (contract Ι12): εδώ βγαίνουν μόνο αριθμοί (21 σημεία/χέρι).
 *
 * Αρχεία του μοντέλου: πρώτα τοπικά από το `public/mediapipe/` (δουλεύει και χωρίς internet στη σκηνή),
 * αλλιώς από τα επίσημα CDN. Τα τοπικά ΔΕΝ μπαίνουν στο git (≈ 37 MB).
 */

import type { HandLandmarker } from "@mediapipe/tasks-vision";
import type { HandFrame } from "./engine";

const VERSION = "1.2.3"; // ίδια με το @mediapipe/tasks-vision του package.json
const LOCAL = { wasm: "/mediapipe/wasm", model: "/mediapipe/hand_landmarker.task" };
const CDN = {
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`,
  model: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
};

let loading: Promise<HandLandmarker> | null = null;

async function hasLocalFiles(): Promise<boolean> {
  try {
    const response = await fetch(LOCAL.model, { method: "HEAD" });
    return response.ok;
  } catch {
    return false;
  }
}

/** Ένα HandLandmarker για όλη την εφαρμογή (το μοντέλο φορτώνει μία φορά). */
export function loadHandLandmarker(): Promise<HandLandmarker> {
  loading ??= (async () => {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const paths = (await hasLocalFiles()) ? LOCAL : CDN;
    const fileset = await FilesetResolver.forVisionTasks(paths.wasm);
    const options = (delegate: "GPU" | "CPU") => ({
      baseOptions: { modelAssetPath: paths.model, delegate },
      runningMode: "VIDEO" as const,
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try {
      return await HandLandmarker.createFromOptions(fileset, options("GPU"));
    } catch {
      return await HandLandmarker.createFromOptions(fileset, options("CPU")); // χωρίς WebGL
    }
  })();
  loading.catch(() => {
    loading = null; // να ξαναδοκιμάσει την επόμενη φορά
  });
  return loading;
}

export type CameraErrorCode = "permission" | "no-camera" | "insecure" | "model" | "other";

/** Τι πήγε στραβά + τι να κάνει ο χρήστης (contract §7). */
export function describeCameraError(code: CameraErrorCode): string {
  switch (code) {
    case "permission":
      return "Η κάμερα δεν άνοιξε: δεν έχεις δώσει άδεια. Επίτρεψέ την από το εικονίδιο της κάμερας στη γραμμή διευθύνσεων, ή γράψε το μήνυμα.";
    case "no-camera":
      return "Η κάμερα δεν άνοιξε: δεν βρέθηκε κάμερα σε αυτή τη συσκευή. Γράψε το μήνυμα.";
    case "insecure":
      return "Η κάμερα δεν άνοιξε: χρειάζεται ασφαλής σύνδεση (https ή localhost). Γράψε το μήνυμα.";
    case "model":
      return "Η αναγνώριση νοημάτων δεν φόρτωσε. Έλεγξε τη σύνδεση και πάτα ξανά «Νοηματική», ή γράψε το μήνυμα.";
    default:
      return "Η κάμερα δεν άνοιξε. Πάτα ξανά «Νοηματική», ή γράψε το μήνυμα.";
  }
}

export function cameraErrorCode(error: unknown): CameraErrorCode {
  if (typeof window !== "undefined" && !window.isSecureContext) return "insecure";
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "permission";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "no-camera";
  return "other";
}

/**
 * Εικόνα από άλλη καρτέλα ή την οθόνη (π.χ. βίντεο λεξικού ΕΝΓ που παίζει σε άλλη καρτέλα), αντί για κάμερα.
 * Δεν κατεβάζουμε και δεν αποθηκεύουμε το βίντεο: κρατάμε μόνο τα σημεία των χεριών.
 */
export async function openScreen(): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
    throw new DOMException("no getDisplayMedia", window.isSecureContext ? "NotFoundError" : "SecurityError");
  }
  return navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false });
}

export async function openCamera(): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new DOMException("no getUserMedia", window.isSecureContext ? "NotFoundError" : "SecurityError");
  }
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
}

/** Ένα frame του βίντεο → χέρια, ή `null` αν δεν φαίνεται κανένα. */
export function detectHands(landmarker: HandLandmarker, video: HTMLVideoElement, now: number): HandFrame | null {
  const result = landmarker.detectForVideo(video, now);
  if (!result.landmarks.length) return null;
  return {
    hands: result.landmarks.map((points, i) => ({
      handedness: result.handedness[i]?.[0]?.categoryName ?? "Right",
      points: points.map((p) => ({ x: p.x, y: p.y, z: p.z })),
    })),
  };
}
