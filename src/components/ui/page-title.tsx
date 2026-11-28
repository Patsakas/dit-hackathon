"use client";

import { useEffect, useRef } from "react";

/**
 * Ο τίτλος (h1) κάθε οθόνης, ως «Large Title» του iOS (34, bold).
 * Με `focusOnMount` παίρνει το focus όταν εμφανιστεί, ώστε ο screen reader να ξεκινά από
 * την αρχή της νέας οθόνης (π.χ. κάθε βήμα του onboarding).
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
    <h1 ref={ref} id={id} tabIndex={-1} className={`text-large-title font-bold text-ink ${className}`}>
      {children}
    </h1>
  );
}

/** Τίτλος ενότητας (Title 3, semibold), όπως οι επικεφαλίδες ομάδων στις εφαρμογές της Apple. */
export function SectionTitle({
  children,
  id,
  as: Tag = "h2",
  className = "",
}: {
  children: React.ReactNode;
  id?: string;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <Tag id={id} className={`px-1 text-title3 font-semibold text-ink ${className}`}>
      {children}
    </Tag>
  );
}
