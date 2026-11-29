/*
 * Sample content that matches the mockups. Replace with real API data.
 * Names, ages and places are placeholders.
 */
import type {
  BoundaryMap,
  ChatMessage,
  Circle,
  CommunityEvent,
  Contact,
  Profile,
  Venue,
} from '../types';

export const me: Contact = { name: 'Μαρία', initial: 'Μ' };

export const nikos: Contact = { name: 'Νίκος', initial: 'Ν', modes: 'Νοηματική · κείμενο' };

export const chatMessages: ChatMessage[] = [
  { id: 'm1', side: 'in', text: 'Γεια σου Μαρία! Είμαι ο Νίκος.', via: 'sign-to-voice' },
  { id: 'm2', side: 'out', text: 'Χαίρομαι πολύ!', via: 'voice-to-text' },
  {
    id: 'm3',
    side: 'in',
    text: 'Πάμε για καφέ το Σάββατο;',
    simpleText: 'Ο Νίκος ρωτάει αν θέλεις να πιείτε καφέ μαζί αυτό το Σάββατο.',
  },
];

export const venues: Venue[] = [
  {
    id: 'faros',
    name: 'Καφέ Φάρος',
    distance: '450 μ.',
    features: ['ramp', 'light', 'guideDog', 'quiet'],
    matchesBoth: true,
    pin: { x: 127, y: 92 },
  },
  {
    id: 'avli',
    name: 'Αυλή',
    distance: '1,2 χλμ.',
    features: ['ramp', 'guideDog', 'light'],
    pin: { x: 245, y: 170 },
  },
];

export const scamMessage = {
  sender: 'Άγνωστος χρήστης',
  text: 'Στείλε μου 50€ και…',
  warning: 'Αυτό το άτομο ζητάει χρήματα. Συχνά είναι απάτη.',
};

export const defaultBoundaries: BoundaryMap = {
  rightShoulder: 'like',
  rightHand: 'like',
  leftHand: 'like',
  leftShoulder: 'pain',
  rightKnee: 'pain',
  rightLowerLeg: 'numb',
  leftLowerLeg: 'numb',
  belly: 'noTouch',
};

export const circles: Circle[] = [
  { id: 'coffee', label: 'Καφές & κουβέντα' },
  { id: 'queer', label: 'Queer κύκλος' },
  { id: 'music', label: 'Μουσική' },
  { id: 'parents', label: 'Γονείς' },
];

export const events: CommunityEvent[] = [
  {
    id: 'meetup-fri',
    circleId: 'coffee',
    title: 'Βραδιά γνωριμίας',
    when: 'Παρασκευή 19:00',
    features: ['ramp', 'signLanguage', 'captions'],
    imageAlt: 'Φίλοι γελάνε σε υπαίθριο καφέ, ανάμεσά τους χρήστης αμαξιδίου και άτομο με λευκό μπαστούνι',
  },
];

export const profiles: Profile[] = [
  {
    id: 'eleni',
    name: 'Ελένη',
    age: 29,
    city: 'Θεσσαλονίκη',
    distance: '3 χλμ.',
    verified: true,
    photos: [],
    photoCount: 3,
    tags: [
      { label: 'Αμαξίδιο', icon: 'wheelchair' },
      { label: 'Φωνή · κείμενο', icon: 'mic' },
      { label: 'Καφές & βιβλία' },
    ],
  },
  {
    id: 'nikos',
    name: 'Νίκος',
    age: 34,
    city: 'Αθήνα',
    distance: '2 χλμ.',
    verified: true,
    photos: [],
    photoCount: 2,
    tags: [{ label: 'Νοηματική', icon: 'hand' }, { label: 'Μουσική' }],
  },
  {
    id: 'sofia',
    name: 'Σοφία',
    age: 31,
    city: 'Πάτρα',
    photos: [],
    tags: [{ label: 'Χρόνιος πόνος' }, { label: 'Ήσυχα μέρη', icon: 'quiet' }, { label: 'Σινεμά' }],
  },
  {
    id: 'aris',
    name: 'Άρης',
    age: 27,
    city: 'Αθήνα',
    distance: '5 χλμ.',
    verified: true,
    photos: [],
    photoCount: 4,
    tags: [{ label: 'Σκύλος-οδηγός', icon: 'dog' }, { label: 'Τζαζ' }],
  },
];
