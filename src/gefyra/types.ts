import type { IconName } from './components/Icon';

/** Accessibility features a venue or event can offer. */
export type AccessFeature = 'ramp' | 'light' | 'guideDog' | 'quiet' | 'signLanguage' | 'captions' | 'toilet' | 'braille' | 'space';

/** How Γέφυρα translated a message. */
export type TranslationMode = 'sign-to-voice' | 'voice-to-text';

export interface Contact {
  name: string;
  /** One letter shown when there is no photo. */
  initial: string;
  /** e.g. "Νοηματική · κείμενο" — how this person prefers to communicate. */
  modes?: string;
  avatarUrl?: string;
}

export interface ChatMessage {
  id: string;
  side: 'in' | 'out';
  text: string;
  via?: TranslationMode;
  /** Plain-language version shown by "Πες το απλά". */
  simpleText?: string;
}

export interface Venue {
  id: string;
  name: string;
  distance: string;
  features: AccessFeature[];
  /** True when the venue fits the needs of both people. */
  matchesBoth?: boolean;
  /** Pin tip position in the map's 358×236 coordinate space. */
  pin: { x: number; y: number };
}

export type ZoneKind = 'numb' | 'pain' | 'like' | 'noTouch';

export type BodyRegion =
  | 'rightShoulder'
  | 'leftShoulder'
  | 'rightHand'
  | 'leftHand'
  | 'belly'
  | 'rightKnee'
  | 'leftKnee'
  | 'rightLowerLeg'
  | 'leftLowerLeg';

export type BoundaryMap = Partial<Record<BodyRegion, ZoneKind>>;

export interface Circle {
  id: string;
  label: string;
}

export interface CommunityEvent {
  id: string;
  circleId: string;
  title: string;
  when: string;
  features: AccessFeature[];
  imageUrl?: string;
  /** Alt text for the photo (and the placeholder caption while there is no photo). */
  imageAlt: string;
  /** Πού γίνεται. */
  where?: string;
  /** Τι δεν έχει ελεγχθεί ακόμα (αδιάσπαστη αλυσίδα: φτάνω → μπαίνω → …). */
  unknown?: string;
}

export interface ProfileTag {
  label: string;
  icon?: IconName;
}

export interface Profile {
  id: string;
  name: string;
  age: number;
  city: string;
  distance?: string;
  verified?: boolean;
  tags: ProfileTag[];
  /** Photo URLs. Leave empty to show the placeholder. */
  photos: string[];
  /** Number of photos, for the progress bar when photos are not loaded yet. */
  photoCount?: number;
  /** Περιγραφή της πρώτης φωτογραφίας, εγκεκριμένη από τον κάτοχο (αλλιώς «Φωτογραφία προφίλ: …»). */
  photoAlt?: string;
  /** Η φωτογραφία είναι εικόνα AI (π.χ. demo προφίλ): το λέμε. */
  photoIsAi?: boolean;
  /** «Πρώτα η κουβέντα»: μία απάντηση του ατόμου (ερώτηση + απάντηση). */
  quote?: { prompt: string; text: string };
}

export type SwipeDecision = 'pass' | 'like' | 'hello';

export type Tab = 'discover' | 'messages' | 'community' | 'profile';
