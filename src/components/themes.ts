/** Οι παραλλαγές εμφάνισης (προσωρινό, για επιλογή). Τα χρώματά τους είναι στο src/app/themes.css. */

export interface ThemeMeta {
  id: string;
  name: string;
  description: string;
  fonts: string;
  swatches: string[];
  /** Η μικρότερη αντίθεση κειμένου του θέματος (WCAG AA: ≥ 4.5). */
  minTextContrast: number;
}

export const THEMES: ThemeMeta[] = [
  {
    "id": "tactile",
    "name": "Απτική όδευση (τωρινό)",
    "description": "Το τωρινό: έντονο κίτρινο, βαριοί τίτλοι, στρογγυλές γωνίες. Ίδιο με το βίντεο.",
    "fonts": "Fira Sans (τίτλοι) · Inter (κείμενο)",
    "swatches": [
      "#f4f1ea",
      "#111418",
      "#ffd21f",
      "#0b4da2",
      "#ffd21f"
    ],
    "minTextContrast": 6.5
  },
  {
    "id": "mature",
    "name": "Κίτρινο, ώριμο",
    "description": "Κρατά το κίτρινο του βίντεο μόνο ως υπογραφή. Μαύρα κουμπιά, λεπτότερα γράμματα, μικρές γωνίες.",
    "fonts": "Commissioner (τίτλοι) · Inter (κείμενο)",
    "swatches": [
      "#f7f6f2",
      "#14171c",
      "#14171c",
      "#0b4da2",
      "#ffd21f"
    ],
    "minTextContrast": 6.5
  },
  {
    "id": "civic",
    "name": "Δημόσια υπηρεσία",
    "description": "Νηφάλιο και αξιόπιστο: λευκό, σχεδόν τετράγωνες γωνίες, πράσινα κουμπιά δράσης, IBM Plex.",
    "fonts": "IBM Plex Sans",
    "swatches": [
      "#ffffff",
      "#0b0c0c",
      "#1d6b3c",
      "#1a5ba6",
      "#1a5ba6"
    ],
    "minTextContrast": 5.9
  },
  {
    "id": "editorial",
    "name": "Εκδοτικό",
    "description": "Σαν καλό περιοδικό: χαρτί, serif τίτλοι (Literata), μελάνι και τερακότα. Ήρεμο και ενήλικο.",
    "fonts": "Literata (τίτλοι) · Inter (κείμενο)",
    "swatches": [
      "#faf7f2",
      "#1f1b16",
      "#1f1b16",
      "#9a3412",
      "#f1ece3"
    ],
    "minTextContrast": 6.3
  },
  {
    "id": "calm",
    "name": "Ήρεμο",
    "description": "Σαν εφαρμογή υγείας: απαλό πράσινο, μαλακές (όχι στρογγυλές) γωνίες, Manrope.",
    "fonts": "Manrope",
    "swatches": [
      "#f4f6f3",
      "#1b2420",
      "#2c6a55",
      "#2c6a55",
      "#dfe9e2"
    ],
    "minTextContrast": 5.9
  },
  {
    "id": "trust",
    "name": "Μπλε εμπιστοσύνης",
    "description": "Καθαρό και επαγγελματικό, σαν τράπεζα ή νοσοκομείο: μπλε κουμπιά, Noto Sans.",
    "fonts": "Noto Sans",
    "swatches": [
      "#f5f8fc",
      "#0e1a2b",
      "#1554c0",
      "#1554c0",
      "#1554c0"
    ],
    "minTextContrast": 5.9
  },
  {
    "id": "swiss",
    "name": "Ελβετικό",
    "description": "Μαύρο, λευκό και ένα πορτοκαλί. Καθόλου γωνίες, αυστηρό πλέγμα, Inter Tight.",
    "fonts": "Inter Tight (τίτλοι) · Inter (κείμενο)",
    "swatches": [
      "#ffffff",
      "#000000",
      "#000000",
      "#c2410c",
      "#000000"
    ],
    "minTextContrast": 5.2
  },
  {
    "id": "night",
    "name": "Νυχτερινό",
    "description": "Σκούρο θέμα, ξεκούραστο για τα μάτια: ανθρακί, τιρκουάζ κουμπιά, Geologica.",
    "fonts": "Geologica (τίτλοι) · Inter (κείμενο)",
    "swatches": [
      "#0f1115",
      "#eceff4",
      "#8bd3c7",
      "#7cc4ff",
      "#171a21"
    ],
    "minTextContrast": 7.2
  }
];
