import { Link } from "react-router";
import { motion } from "motion/react";
import { ScrollReveal } from "../animations/ScrollReveal";
import { fadeUp } from "../../animations/variants";
import { Logo } from "../common/Logo";
import { navItems, SITE } from "../../data/siteContent";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 bg-ink text-paper">
      {/* Simple reveal: the two columns fade up once. */}
      <ScrollReveal gap={0.1} amount={0.3} className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_1fr]">
        <motion.div variants={fadeUp} className="max-w-sm">
          <Logo inverted />
          <p className="mt-4 leading-relaxed text-paper/70">
            Translate Gen-Z slang into plain English, powered by finite automata and regular expressions.
          </p>
        </motion.div>

        <motion.div variants={fadeUp}>
          <h2 className="font-display text-sm font-bold text-paper/50">Explore</h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 md:grid-cols-1">
            {navItems.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="text-paper/85 transition-colors hover:text-mint">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </motion.div>
      </ScrollReveal>

      <div className="border-t border-paper/10">
        <div className="container-page flex flex-col gap-2 py-6 text-sm text-paper/55 sm:flex-row sm:justify-between">
          <p>© {year} {SITE.name}. All rights reserved.</p>
          <p>{SITE.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
