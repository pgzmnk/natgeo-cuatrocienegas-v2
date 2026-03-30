"use client";

import { FC } from "react";
import { Icon } from "@iconify/react";
import TransitionLink from "@/animations/TransitionLink";
import { cn } from "@/lib/utils";

/** Shared “Unfurl Map” CTA — Bamba (not UI sans), map icon + label (MapOverview + FooterMap). */
export const exploreMapButtonClassName =
  "bg-[#facc15] hover:bg-[#fbbf24] text-black font-bamba-bold font-bold px-11 py-4 rounded-[18px] shadow-[0_14px_30px_rgba(0,0,0,0.45)] hover:shadow-[0_10px_22px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3 cursor-pointer text-center min-h-[52px]";

const defaultLabelClassName = "text-base tracking-[0.18em]";

const ExploreMapButtonInner: FC<{ label: string; labelClassName?: string }> = ({
  label,
  labelClassName,
}) => (
  <>
    <Icon icon="material-symbols:map" width={24} aria-hidden />
    <span className={cn(defaultLabelClassName, labelClassName)}>{label}</span>
  </>
);

type ExploreMapButtonProps = {
  label: string;
  ariaLabel: string;
  /** Extra classes for the label span (defaults match Bamba + tracking). */
  labelClassName?: string;
} & (
  | {
      variant: "button";
      onClick: () => void;
      className?: string;
    }
  | {
      variant: "link";
      href: string;
      className?: string;
    }
);

const ExploreMapButton: FC<ExploreMapButtonProps> = (props) => {
  const className = cn(exploreMapButtonClassName, props.className);
  const inner = (
    <ExploreMapButtonInner label={props.label} labelClassName={props.labelClassName} />
  );
  if (props.variant === "link") {
    return (
      <TransitionLink href={props.href} aria-label={props.ariaLabel} className={className}>
        {inner}
      </TransitionLink>
    );
  }
  return (
    <button type="button" onClick={props.onClick} aria-label={props.ariaLabel} className={className}>
      {inner}
    </button>
  );
};

export default ExploreMapButton;
