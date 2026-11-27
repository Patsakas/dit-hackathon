"use client";

import { useEffect, useRef } from "react";

/**
 * Ο τίτλος (h1) κάθε οθόνης. Με `focusOnMount` παίρνει το focus όταν εμφανιστεί,
 * ώστε ο screen reader να ξεκινά από την αρχή της νέας οθόνης (π.χ. κάθε βήμα του onboarding).
 */
export function PageTitle({
  children,
  focusOnMount = true,
  className = "",
  id,
}: {
  children: React.ReactNode;
  focusOnMount?: boolean;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnMount) ref.current?.focus({ preventScroll: false });
  }, [focusOnMount]);

  return (
    <h1
      ref={ref}
      id={id}
      tabIndex={-1}
      className={`font-display text-3xl font-black leading-tight tracking-tight text-ink sm:text-4xl ${className}`}
    >
      {children}
    </h1>
  );
}
