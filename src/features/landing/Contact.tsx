import type { ReactNode } from "react";

export const contactEmail = "admin@klydie.com";
const subjects = {
  sales: "Klydie custom plan inquiry",
  support: "Klydie support request",
  privacy: "Klydie privacy request",
};

type Props = {
  purpose: keyof typeof subjects;
  className?: string;
  children?: ReactNode;
};

export function Contact({ purpose, children, ...props }: Props) {
  return <a {...props} href={`mailto:${contactEmail}?subject=${encodeURIComponent(subjects[purpose])}`}>
    {children ?? contactEmail}
  </a>;
}
