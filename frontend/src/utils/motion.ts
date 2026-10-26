import { useReducedMotion, type Transition, type Variants } from "motion/react";

// Shared motion tokens so every animation has the same rhythm.
// Exits are ~65% of entries so dismissing feels responsive.
export const ENTER: Transition = { duration: 0.2, ease: [0.16, 1, 0.3, 1] };
export const EXIT: Transition = { duration: 0.13, ease: [0.7, 0, 0.84, 0] };

/** Gentle spring for content reveals (slight overshoot, settles fast). */
const REVEAL: Transition = { type: "spring", stiffness: 260, damping: 26, mass: 0.9 };

/** Parent that staggers its children (bento cards, product rows). */
export const staggerContainer = (stagger = 0.06, from: "first" | "center" = "first"): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, staggerDirection: 1, delayChildren: from === "center" ? 0.05 : 0 } },
});

/** Child: rises and fades in. Transform + opacity only (no layout shift). */
export const riseIn: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: REVEAL },
};

/** Viewport options for reveal-on-scroll: play once, a bit before fully in view. */
export const inViewOnce = { once: true, amount: 0.2 } as const;

/**
 * Initial state for reveal animations. With "reduce motion" on, content
 * renders directly in its final, readable state (no fade, no movement).
 */
export function useRevealInitial(): false | "hidden" {
  return useReducedMotion() ? false : "hidden";
}
