/**
 * Σημείο εισόδου του BridgeService. Ιδιοκτησία: branch `ai-bridge`.
 *
 * Όλη η εφαρμογή κάνει `import { bridge, planDelivery } from "@/features/bridge"`.
 * Το `cloudBridge` καλεί τις cloud υπηρεσίες (/api/ai/*) και, αν αποτύχουν ή δεν έχουν ρυθμιστεί,
 * πέφτει μόνο του στο mock (browser speech, έτοιμες προτάσεις). Το demo δεν «σπάει» ποτέ.
 */

import type { BridgeService } from "@/lib/contracts";
import { cloudBridge } from "./cloud";

export const bridge: BridgeService = cloudBridge;
export { planDelivery, planLiveDelivery, type DeliveryPlan, type LiveDeliveryPlan } from "./delivery";
/** Βελτιστοποίηση (όχι μέρος του BridgeService): ετοιμάζει από πριν τον ήχο πιθανών φράσεων. */
export { prewarmSpeech } from "./cloud";
/** Σφάλματα μικροφώνου: κωδικός (`error.message`/`error.cause`) → μήνυμα στα ελληνικά. */
export { describeSpeechError, speechErrorCode } from "./speech-errors";
/** Φύλακας: προειδοποίηση για πιθανή απάτη, μόνο στη συσκευή του παραλήπτη. */
export { checkMessage, type GuardWarning } from "./guard";
/** Νοηματική (contract §3.7): νοήματα → πρόταση με AI, με fallback. */
export { signToSentence } from "./cloud";
