import type { ReactNode } from "react";
import { motion } from "motion/react";
import { stagger } from "../../animations/variants";

interface ScrollRevealProps {
  children: ReactNode;
  as?: "div" | "ul" | "ol" | "section";
  /** Seconds between each child's entrance. */
  gap?: number;
  delay?: number;
  className?: string;
  /** Portion of the element that must be visible before it plays (0–1). */
  amount?: number;
}

/**
 * Plays "hidden" → "show" once when scrolled into view. It animates nothing itself:
 * children opt in with `variants` (fadeUp, slideIn, …) and are staggered in order.
 */
export function ScrollReveal({ children, as = "div", gap = 0.08, delay = 0, className, amount = 0.2 }: ScrollRevealProps) {
  const Component = motion[as];
  return (
    <Component className={className} variants={stagger(gap, delay)} initial="hidden" whileInView="show" viewport={{ once: true, amount }}>
      {children}
    </Component>
  );
}
