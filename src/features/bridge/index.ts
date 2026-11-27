/**
 * Σημείο εισόδου του BridgeService. Ιδιοκτησία: branch `ai-bridge`.
 *
 * Όλη η εφαρμογή κάνει `import { bridge, planDelivery } from "@/features/bridge"`.
 * Το ai-bridge branch αλλάζει αυτό το αρχείο για να βάλει την πραγματική υλοποίηση
 * (cloud TTS/STT + LLM μέσω /api/ai/*), κρατώντας το mock ως fallback.
 */

import type { BridgeService } from "@/lib/contracts";
import { mockBridge } from "./mock";

export const bridge: BridgeService = mockBridge;
export { planDelivery, planLiveDelivery, type DeliveryPlan, type LiveDeliveryPlan } from "./delivery";
