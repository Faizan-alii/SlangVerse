import type { ReactNode } from "react";
import { motion } from "motion/react";
import { duration, ease } from "../../animations/transitions";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li" | "section";
}

/**
 * Fades a single block up once as it scrolls into view.
 * For groups of items use <ScrollReveal> with child variants instead.
 * Reduced-motion users get opacity only (handled by <MotionConfig reducedMotion="user">).
 */
export function Reveal({ children, delay = 0, className, as = "div" }: RevealProps) {
  const Component = motion[as];
  return (
    <Component
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -80px 0px" }}
      transition={{ duration: duration.card, delay, ease: ease.out }}
    >
      {children}
    </Component>
  );
}
