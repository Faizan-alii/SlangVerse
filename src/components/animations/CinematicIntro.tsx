import { useEffect, useState } from "react";
import { motion, useAnimate } from "motion/react";
import { LOGO_ROOT_CLASS, LogoMark, WORDMARK_CLASS } from "../common/Logo";
import { SlangBubble } from "../common/SlangBubble";
import { heroSlabs } from "../../pages/Home/heroSlabs";
import { ease } from "../../animations/transitions";
import { useIntro } from "./introContext";

/**
 * Six slang tokens framing the wordmark. The three with a `target` fly into the
 * matching hero slab bubble; the rest step back and fade.
 * Positions are % of the viewport; each token is centred on its point.
 */
const tokens = [
  { term: "Rizz", target: "rizz", x: "22%", y: "27%", rotate: -6 },
  { term: "No Cap", x: "51%", y: "18%", rotate: 3 },
  { term: "Sus", target: "sus", x: "79%", y: "29%", rotate: 6 },
  { term: "Slay", x: "20%", y: "73%", rotate: 4 },
  { term: "Delulu", target: "delulu", x: "52%", y: "81%", rotate: -3 },
  { term: "Ate", x: "80%", y: "71%", rotate: -5 },
] as const;

const slabRotation: Record<string, number> = Object.fromEntries(heroSlabs.map((slab) => [slab.id, slab.rotate]));

const RING = "0 0 0 2px rgba(21, 21, 21, 1)";
const RING_GONE = "0 0 0 2px rgba(21, 21, 21, 0)";

/** Translation that moves `from`'s centre onto `to`'s centre (both measured in the viewport). */
function offsetBetween(from: Element, to: Element) {
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  return { x: b.left + b.width / 2 - (a.left + a.width / 2), y: b.top + b.height / 2 - (a.top + a.height / 2) };
}

/** Motion's playback handle is thenable but not a real Promise; this adapts it for Promise.all. */
const finished = (controls: { then: (onResolve: () => void) => unknown }) => new Promise<void>((resolve) => void controls.then(resolve));

const sleep = (seconds: number) => new Promise((resolve) => window.setTimeout(resolve, seconds * 1000));

export function CinematicIntro() {
  const { phase, advance, skip } = useIntro();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [compact] = useState(() => !window.matchMedia("(min-width: 640px)").matches);
  const logoScale = compact ? 1.7 : 2.6;
  const tokenScale = compact ? 0.56 : 0.8;
  const showLogo = phase === "intro" || phase === "reveal";

  // Any real interaction ends the intro immediately, so it never blocks the page.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) skip();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
    };
  }, [skip]);

  useEffect(() => {
    let alive = true;
    const root = scope.current;
    const mark = root.querySelector("[data-intro-mark]");
    const word = root.querySelector("[data-intro-word]");
    const logo = root.querySelector("[data-intro-logo]");
    const backdrop = root.querySelector("[data-intro-backdrop]");
    const tokenEls = Array.from(root.querySelectorAll<HTMLElement>("[data-intro-token]"));
    if (!mark || !word || !logo || !backdrop) return;

    async function run() {
      // Scene 01 · 0–600ms: the mark arrives.
      animate(mark!, { opacity: [0, 1], scale: [0.7, 1], y: [14, 0] }, { duration: 0.6, ease: ease.outExpo });

      // Scene 02 · 450–1300ms: wordmark settles from wide tracking into its real spacing.
      animate(word!, { opacity: [0, 1], letterSpacing: ["0.22em", "-0.025em"] }, { delay: 0.45, duration: 0.85, ease: ease.outExpo });

      // Scene 03 · 1150–2050ms: slang tokens appear around the wordmark.
      tokenEls.forEach((el, i) => {
        animate(el, { opacity: [0, 1], y: [18, 0], scale: [tokenScale * 0.9, tokenScale] }, { delay: 1.15 + i * 0.07, duration: 0.55, ease: ease.out });
      });

      await sleep(2.05);
      if (!alive) return;

      // Scene 04 · 2050–3000ms: everything travels to its real place on the homepage.
      advance("reveal");
      animate(backdrop!, { opacity: 0 }, { duration: 0.6, ease: ease.soft });

      const flights: Promise<void>[] = [];
      const navLogo = document.querySelector('[data-intro-target="logo"]');
      if (navLogo) {
        flights.push(finished(animate(logo!, { ...offsetBetween(logo!, navLogo), scale: 1 }, { duration: 0.95, ease: ease.inOut })));
      }

      tokenEls.forEach((el, i) => {
        const id = el.dataset.introToken;
        const target = id ? document.querySelector(`[data-intro-target="${id}"]`) : null;
        if (!id || !target) {
          animate(el, { opacity: 0, y: -12, scale: tokenScale * 0.92 }, { duration: 0.35, delay: i * 0.03, ease: ease.out });
          return;
        }
        // On short screens the hero slabs can sit below the fold: fly there and fade out on the way.
        const belowFold = target.getBoundingClientRect().top > window.innerHeight - 24;
        flights.push(
          finished(animate(
            el,
            {
              ...offsetBetween(el, target),
              scale: 1,
              rotate: slabRotation[id] ?? 0,
              boxShadow: RING_GONE,
              ...(belowFold ? { opacity: 0 } : {}),
            },
            { duration: 0.9, delay: 0.08 + i * 0.04, ease: ease.inOut },
          )),
        );
      });

      // Wall-clock cap: if frames are paused (background tab), don't wait on the animations forever.
      await Promise.race([Promise.all(flights), sleep(1.3)]);
      if (!alive) return;

      // Scene 05: real navbar logo and hero slabs replace the copies, which sit exactly on top of them.
      advance("land");
      await sleep(0.4);
      if (alive) advance("done");
    }

    void run();
    // Hard limit: whatever happens, the real page is fully in control after 5 seconds.
    const failsafe = window.setTimeout(() => advance("done"), 5000);
    return () => {
      alive = false;
      window.clearTimeout(failsafe);
    };
    // Runs once per mount; the sequence reads layout at the moment of hand-off.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div className="pointer-events-none fixed inset-0 z-[70]" exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: ease.soft }}>
      <div ref={scope} aria-hidden className="absolute inset-0">
        <div data-intro-backdrop className="absolute inset-0 bg-paper" />

        {tokens.map((token) => (
          <div key={token.term} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: token.x, top: token.y }}>
            <motion.div
              data-intro-token={"target" in token ? token.target : ""}
              className="w-max rounded-[1.1rem]"
              style={{ opacity: 0, scale: tokenScale, rotate: token.rotate, boxShadow: RING }}
            >
              <SlangBubble term={token.term} />
            </motion.div>
          </div>
        ))}

        {showLogo ? (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <motion.div data-intro-logo className="flex" style={{ scale: logoScale }}>
              <span className={LOGO_ROOT_CLASS}>
                <motion.span data-intro-mark className="inline-flex" style={{ opacity: 0 }}>
                  <LogoMark />
                </motion.span>
                {/* An invisible copy holds the final width, so the composition never re-centres
                    while the visible wordmark tightens its tracking toward the mark. */}
                <span className={`${WORDMARK_CLASS} relative`}>
                  <span className="invisible">
                    slangverse<span>.</span>
                  </span>
                  <motion.span data-intro-word className="absolute top-0 left-0 whitespace-nowrap text-ink" style={{ opacity: 0 }}>
                    slangverse<span className="text-coral">.</span>
                  </motion.span>
                </span>
              </span>
            </motion.div>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={skip}
        className="pointer-events-auto fixed right-4 bottom-4 inline-flex h-10 items-center rounded-full border-2 border-ink bg-white px-4 font-display text-sm font-bold transition-colors hover:bg-lavender sm:right-6 sm:bottom-6"
      >
        Skip intro
      </button>
    </motion.div>
  );
}
