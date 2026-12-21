import { Component, Suspense, useEffect, useRef, type ReactNode } from "react";
import { useLocation, useOutlet } from "react-router";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Navbar } from "../navigation/Navbar";
import { Footer } from "./Footer";
import { IntroProvider } from "../animations/IntroProvider";
import { CinematicIntro } from "../animations/CinematicIntro";
import { useIntro } from "../animations/introContext";
import { ease } from "../../animations/transitions";

/**
 * App shell: navbar, animated page area, footer, and the one-time cinematic intro.
 * `useOutlet` freezes the outgoing page so it can animate out
 * without rendering the next route inside it.
 */
export function RootLayout() {
  return (
    <MotionConfig reducedMotion="user">
      <IntroProvider>
        <Shell />
      </IntroProvider>
    </MotionConfig>
  );
}

/** If the intro ever throws while rendering, drop it and show the page: an animation must never hide the website. */
class IntroBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Shell() {
  const location = useLocation();
  const outlet = useOutlet();
  const { played, phase, skip } = useIntro();
  // Skip the page fade on the very first page only. This must live on <motion.main>, NOT on
  // <AnimatePresence initial={false}>: that setting is inherited by every motion element in the page,
  // which made all scroll reveals start already "shown" on first load.
  const isFirstPage = useRef(true);
  useEffect(() => {
    isFirstPage.current = false;
  }, [location.pathname]);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <Navbar />
      <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo({ top: 0 })}>
        <motion.main
          id="main"
          key={location.pathname}
          initial={isFirstPage.current ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3, ease: ease.out }}
        >
          {/* Pages are lazy-loaded; a min-height placeholder avoids the footer jumping up while a chunk loads. */}
          <Suspense fallback={<div className="min-h-[70vh]" aria-busy="true" />}>{outlet}</Suspense>
        </motion.main>
      </AnimatePresence>
      <Footer />
      <IntroBoundary onError={skip}>
        <AnimatePresence>{played && phase !== "done" ? <CinematicIntro key="intro" /> : null}</AnimatePresence>
      </IntroBoundary>
    </>
  );
}
