/**
 * Βιντεοκλήση: μηνύματα «χειραψίας» WebRTC. Ιδιοκτησία: branch `backend`.
 * Περνούν από private κανάλι `call:<conversationId>` (μόνο τα μέλη, βλ. *_call_signaling.sql).
 * Το βίντεο/ήχος πηγαίνουν απευθείας από συσκευή σε συσκευή: δεν περνούν και δεν αποθηκεύονται.
 */

export type CallSignal =
  /** «Μπήκα»: όποιος ήδη περιμένει ξεκινά τη σύνδεση και απαντά «welcome» (όχι «hello», για να μη γίνει κύκλος). */
  | { kind: "hello"; from: string }
  | { kind: "welcome"; from: string }
  | { kind: "offer" | "answer"; from: string; sdp: RTCSessionDescriptionInit }
  | { kind: "candidate"; from: string; candidate: RTCIceCandidateInit }
  | { kind: "bye"; from: string };

export interface CallChannel {
  /** Το `from` το βάζει το backend από το session. */
  send(signal: DistributiveOmit<CallSignal, "from">): void;
  leave(): void;
}

type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;
