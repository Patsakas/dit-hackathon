/**
 * Σημείο εισόδου του DataService. Ιδιοκτησία: branch `backend`.
 *
 * Όλη η εφαρμογή κάνει `import { data } from "@/features/data"`.
 *  - Με NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY στο .env.local → Supabase.
 *  - Χωρίς αυτά → mock (localStorage + BroadcastChannel), ώστε το demo να δουλεύει και χωρίς internet.
 */

import type { DataService } from "@/lib/contracts";
import type { DataExtras } from "./extras";
import { mockData, mockExtras } from "./mock";
import { hasSupabaseEnv, supabaseData, supabaseExtras } from "./supabase";

export const data: DataService = hasSupabaseEnv ? supabaseData : mockData;

/**
 * Λειτουργίες εκτός `DataService` (μέχρι να συμφωνήσει η ομάδα να μπουν στο contract). Βλ. extras.ts.
 *   placesForPair · getAuthHeaders · uploadAvatar · deleteMyAccount · reportPlaceProblem
 */
const extras: DataExtras = hasSupabaseEnv ? supabaseExtras : mockExtras;
export const {
  placesForPair,
  getAuthHeaders,
  uploadAvatar,
  deleteMyAccount,
  reportPlaceProblem,
  getDatingProfile,
  getMyDatingProfile,
  saveMyIntents,
  saveMyAnswer,
  deleteMyAnswer,
  uploadAnswerAudio,
  sendLike,
  getLikeState,
  listLikesForMe,
  listPhotos,
  uploadProfilePhoto,
  deleteProfilePhoto,
  getPhotosAfterMatch,
  setPhotosAfterMatch,
  getIntimacyState,
  setIntimacyConsent,
  getMyBoundaries,
  saveMyBoundaries,
  getPartnerBoundaries,
  listIntimateMessages,
  sendIntimateMessage,
  subscribeIntimateMessages,
  joinCall,
} = extras;

export { AVATAR_MAX_BYTES, AVATAR_TYPES, type DataExtras } from "./extras";
export { placeFitsNeeds, requiredFeatures, type PlaceFeature } from "./place-matching";
export { MAX_PHOTOS, PHOTO_TYPES, type PhotoPosition, type ProfilePhoto } from "./photos";
export type { Boundaries, IntimacyState, IntimateMessage, ZoneKind } from "./intimacy";
export type { CallChannel, CallSignal } from "./call";
export {
  INTENTS,
  MAX_ANSWERS,
  PROMPT_IDS,
  PROMPTS,
  type DatingProfile,
  type IncomingLike,
  type Intent,
  type LikeResult,
  type LikeState,
  type NewPromptAnswer,
  type PromptAnswer,
  type PromptId,
} from "./dating";
