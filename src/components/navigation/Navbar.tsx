import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "../common/Logo";
import { ButtonLink } from "../ui/Button";
import { navItems } from "../../data/siteContent";
import { cn } from "../../utils/cn";
import { useIntro } from "../animations/introContext";
import { ease } from "../../animations/transitions";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const { played, phase } = useIntro();
  // During the intro the navbar waits: links appear as the hero reveals,
  // and the logo shows only once the intro's flying logo has landed on it.
  const chromeHidden = played && phase === "intro";
  const logoHidden = played && (phase === "intro" || phase === "reveal");
  const chromeIn = (delay: number) => ({
    initial: false as const,
    animate: chromeHidden ? { opacity: 0, y: -8 } : { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay: chromeHidden ? 0 : delay, ease: ease.out },
  });

  // Close the mobile menu whenever the route changes.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b bg-paper transition-colors duration-300",
        scrolled || open ? "border-line" : "border-transparent",
      )}
    >
      <nav aria-label="Main" className="container-page flex h-[72px] items-center justify-between gap-4">
        <Link to="/" aria-label="SlangVerse home" className="rounded-lg">
          <motion.span
            data-intro-target="logo"
            className="inline-flex"
            initial={false}
            animate={{ opacity: logoHidden ? 0 : 1 }}
            transition={{ duration: 0 }}
          >
            <Logo />
          </motion.span>
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {navItems.map((item, i) => (
            <motion.li key={item.to} {...chromeIn(0.25 + i * 0.05)}>
              <NavLink
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "relative block rounded-full px-2 py-2 text-[15px] font-medium whitespace-nowrap transition-colors min-[1120px]:px-3 xl:px-4",
                    isActive ? "text-ink" : "text-muted hover:text-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 -z-10 rounded-full bg-lavender"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    ) : null}
                    {item.label}
                  </>
                )}
              </NavLink>
            </motion.li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          {/* Wrapper controls visibility: the button's own `inline-flex` would override `hidden`. */}
          <motion.div className="hidden sm:block" {...chromeIn(0.55)}>
            <ButtonLink to="/translator" variant="primary" size="sm" icon={<ArrowRight className="size-4" aria-hidden />}>
              Try Translator
            </ButtonLink>
          </motion.div>
          <motion.button
            {...chromeIn(0.4)}
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full border-2 border-ink lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </motion.button>
        </div>
      </nav>

      <AnimatePresence>
        {open ? (
          <motion.div
            id="mobile-menu"
            className="fixed inset-x-0 top-[72px] bottom-0 overflow-y-auto bg-paper lg:hidden"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: ease.out }}
          >
            <ul className="container-page flex flex-col pt-4 pb-10">
              {navItems.map((item, i) => (
                <motion.li
                  key={item.to}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i, duration: 0.3 }}
                >
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center justify-between border-b border-line py-4 font-poster text-5xl tracking-wide",
                        isActive ? "text-violet-deep" : "text-ink",
                      )
                    }
                  >
                    {item.label}
                    <ArrowRight className="size-6" aria-hidden />
                  </NavLink>
                </motion.li>
              ))}
              <li className="mt-8 sm:hidden">
                <ButtonLink to="/translator" variant="primary" size="lg" className="w-full">
                  Try Translator
                </ButtonLink>
              </li>
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
