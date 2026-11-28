/**
 * Εικονίδια: ΠΑΝΤΑ διακοσμητικά (aria-hidden). Το νόημα το δίνει το κείμενο ή το aria-label
 * του κουμπιού που τα περιέχει. Ποτέ εικονίδιο μόνο του ως πληροφορία.
 */

type IconProps = { className?: string };

function Svg({ className = "size-6", children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
      // Το πάχος γραμμής το ορίζει το θέμα (λεπτότερο = πιο «ενήλικο»).
      style={{ strokeWidth: "var(--icon-stroke, 2)" }}
    >
      {children}
    </svg>
  );
}

export const MicIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Svg>
);
export const StopIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </Svg>
);
export const PlayIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 4.5v15l12-7.5z" />
  </Svg>
);
export const SendIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 12l16-8-6 16-2.5-6.5z" />
  </Svg>
);
export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);
export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3l10 18H2z" />
    <path d="M12 10v4M12 17.5v.01" />
  </Svg>
);
export const InfoIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v6M12 7.5v.01" />
  </Svg>
);
export const PeopleIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" />
    <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.4 3.5 5.2" />
  </Svg>
);
export const ChatIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
  </Svg>
);
export const PlaceIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Svg>
);
export const UserIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-4.4 4.2-6.5 8-6.5s7 2.1 8 6.5" />
  </Svg>
);
export const HelpIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.9M12 17.5v.01" />
  </Svg>
);
export const SparkleIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
  </Svg>
);
export const ShieldIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </Svg>
);
export const BackIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const CloseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
export const LiveIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 9v6M10 6v12M14 8v8M18 10v4" />
  </Svg>
);
export const ChevronIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 5l7 7-7 7" />
  </Svg>
);
export const SettingsIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </Svg>
);

/** Το σήμα του UNIFY (φούσκα με μπάρες ομιλίας), όπως στο βίντεο. Διακοσμητικό. */
export function UnifyMark({ className = "h-8 w-9" }: IconProps) {
  return (
    <svg viewBox="0 0 120 110" aria-hidden="true" focusable="false" className={className}>
      <path
        fill="currentColor"
        d="M20 8 H100 A14 14 0 0 1 114 22 V68 A14 14 0 0 1 100 82 H54 L30 104 L33 82 H20 A14 14 0 0 1 6 68 V22 A14 14 0 0 1 20 8 Z"
      />
      <g style={{ fill: "var(--mark-bars, var(--brand))" }}>
        <rect x="38" y="33" width="10" height="24" rx="5" />
        <rect x="55" y="23" width="10" height="44" rx="5" />
        <rect x="72" y="30" width="10" height="30" rx="5" />
      </g>
    </svg>
  );
}

/**
 * Το «εικονίδιο εφαρμογής» του UNIFY (κίτρινο τετράγωνο με στρογγυλές γωνίες, όπως στο iOS).
 * Το μόνο σημείο όπου εμφανίζεται το κίτρινο της ταυτότητας. Διακοσμητικό.
 */
export function AppIcon({ className = "size-8" }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-[22%] bg-brand shadow-sm ${className}`}
      style={{ ["--mark-bars" as string]: "var(--brand)" }}
    >
      <UnifyMark className="h-[58%] w-[64%] text-[#14171c]" />
    </span>
  );
}
