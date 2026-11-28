/**
 * Demo δεδομένα: χρησιμοποιούνται από τα mocks ΚΑΙ ως seed για τη βάση (branch backend).
 * Όλα τα πρόσωπα και οι χώροι είναι φανταστικά.
 */

import type { AccessibilityProfile, AccessiblePlace, PublicProfile } from "./types";

export const DEMO_USERS: PublicProfile[] = [
  {
    id: "demo-dimitris",
    displayName: "Δημήτρης",
    age: 23,
    gender: "Άνδρας",
    area: "Σεπόλια",
    bio: "Φοιτητής πληροφορικής. Μου αρέσει η μουσική και τα podcasts.",
    interests: ["Μουσική", "Τεχνολογία", "Ποδόσφαιρο"],
    communicationSummary: "Ακούω τα μηνύματα · Απαντάω φωνητικά",
    disabilityNote: "Είμαι τυφλός.",
    voiceId: "el-male-1",
    visibleInDiscover: true,
    verified: true,
  },
  {
    id: "demo-maria",
    displayName: "Μαρία",
    age: 26,
    gender: "Γυναίκα",
    area: "Κολωνός",
    bio: "Γραφίστρια. Λατρεύω τον κινηματογράφο και τα επιτραπέζια.",
    interests: ["Σινεμά", "Επιτραπέζια", "Σχέδιο"],
    communicationSummary: "Γράφω τα μηνύματά μου · Διαβάζω ό,τι μου λένε",
    disabilityNote: "Δεν χρησιμοποιώ προφορικό λόγο.",
    voiceId: "el-female-1",
    visibleInDiscover: true,
    verified: true,
  },
  {
    id: "demo-nikos",
    displayName: "Νίκος",
    age: 31,
    gender: "Άνδρας",
    area: "Περιστέρι",
    bio: "Μάγειρας. Ψάχνω παρέα για gaming τα βράδια.",
    interests: ["Gaming", "Μαγειρική"],
    communicationSummary: "Γραπτά μηνύματα · Νοηματική σε βιντεοκλήση",
    disabilityNote: "Κωφός.",
    visibleInDiscover: true,
    verified: true,
  },
  {
    id: "demo-eleni",
    displayName: "Ελένη",
    age: 29,
    gender: "Γυναίκα",
    area: "Πατήσια",
    bio: "Δασκάλα. Μου αρέσουν οι βόλτες και τα ταξίδια.",
    interests: ["Ταξίδια", "Βιβλία", "Καφές"],
    communicationSummary: "Υπαγορεύω μηνύματα · Διαβάζω ή ακούω",
    disabilityNote: "Χρησιμοποιώ αμαξίδιο.",
    voiceId: "el-female-2",
    visibleInDiscover: true,
    verified: true,
  },
  {
    id: "demo-giannis",
    displayName: "Γιάννης",
    age: 35,
    gender: "Άνδρας",
    area: "Αιγάλεω",
    bio: "Δουλεύω σε αρτοποιείο. Μου αρέσουν τα ζώα.",
    interests: ["Ζώα", "Περίπατοι"],
    communicationSummary: "Προτιμώ απλά και σύντομα μηνύματα",
    visibleInDiscover: true,
    verified: true,
  },
];

const basePrefs: AccessibilityProfile["prefs"] = {
  sendMode: "text",
  receiveText: "text",
  receiveVoice: "both",
  autoPlayAudio: false,
  easyRead: false,
  smartReplies: false,
  textScale: 1,
  highContrast: false,
  reduceMotion: false,
  largeTargets: false,
  visualAlerts: false,
};

const noNeeds: AccessibilityProfile["needs"] = {
  vision: "none",
  hearing: "none",
  speech: "none",
  mobility: "none",
  dexterity: "none",
  cognitive: "none",
};

export const DEMO_ACCESSIBILITY: AccessibilityProfile[] = [
  {
    userId: "demo-dimitris",
    needs: { ...noNeeds, vision: "blind" },
    prefs: { ...basePrefs, sendMode: "voice", receiveText: "audio", receiveVoice: "audio", autoPlayAudio: true },
  },
  {
    userId: "demo-maria",
    needs: { ...noNeeds, speech: "non_speaking" },
    prefs: { ...basePrefs, sendMode: "text", receiveText: "text", receiveVoice: "text", smartReplies: true },
  },
  {
    userId: "demo-nikos",
    needs: { ...noNeeds, hearing: "deaf" },
    prefs: { ...basePrefs, receiveVoice: "text", easyRead: false, visualAlerts: true },
  },
  {
    userId: "demo-eleni",
    needs: { ...noNeeds, mobility: "wheelchair", dexterity: "limited" },
    prefs: { ...basePrefs, sendMode: "voice", receiveText: "both", largeTargets: true },
  },
  {
    userId: "demo-giannis",
    needs: { ...noNeeds, cognitive: "easy_read" },
    prefs: { ...basePrefs, easyRead: true, receiveText: "both", textScale: 1.25 },
  },
];

const allFalse: AccessiblePlace["features"] = {
  stepFreeEntrance: false,
  accessibleToilet: false,
  wideSpace: false,
  tactileOrBraille: false,
  visualService: false,
  quiet: false,
};

/** Φανταστικοί χώροι, ΟΧΙ πραγματικά καταστήματα (για να μην αποδώσουμε λάθος στοιχεία σε υπαρκτές επιχειρήσεις). */
export const DEMO_PLACES: AccessiblePlace[] = [
  {
    id: "place-1",
    name: "Καφέ «Ράμπα»",
    category: "cafe",
    area: "Σεπόλια",
    address: "Οδός Παραδείγματος 1",
    features: { ...allFalse, stepFreeEntrance: true, accessibleToilet: true, wideSpace: true, quiet: true },
    verified: true,
    notes: "Είσοδος χωρίς σκαλοπάτια, ήσυχος χώρος στο πίσω μέρος.",
  },
  {
    id: "place-2",
    name: "Ταβέρνα «Η Αυλή»",
    category: "restaurant",
    area: "Κολωνός",
    address: "Οδός Παραδείγματος 22",
    features: { ...allFalse, stepFreeEntrance: true, wideSpace: true, visualService: true },
    verified: true,
  },
  {
    id: "place-3",
    name: "Σινεμά «Φως»",
    category: "cinema",
    area: "Περιστέρι",
    address: "Οδός Παραδείγματος 5",
    features: { ...allFalse, stepFreeEntrance: true, accessibleToilet: true, tactileOrBraille: true },
    verified: false,
    notes: "Προβολές με υπότιτλους κάθε Πέμπτη (δεν έχει επιβεβαιωθεί).",
  },
  {
    // Ταιριάζει σε όλα τα demo πρόσωπα (π.χ. «καφές με τη Μαρία» για τον Δημήτρη). Φανταστικός χώρος.
    id: "place-4",
    name: "Καφέ «Ανοιχτή Πόρτα»",
    category: "cafe",
    area: "Κολωνός",
    address: "Οδός Παραδείγματος 14",
    features: {
      ...allFalse,
      stepFreeEntrance: true,
      accessibleToilet: true,
      wideSpace: true,
      tactileOrBraille: true,
      visualService: true,
    },
    verified: true,
    notes: "Κατάλογος σε braille και παραγγελία από οθόνη στο ταμείο. Τις ώρες αιχμής έχει φασαρία.",
  },
];
