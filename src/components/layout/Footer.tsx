import { Link } from "react-router";
import { Logo } from "../common/Logo";
import { navItems, SITE } from "../../data/siteContent";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 bg-ink text-paper">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo inverted />
          <p className="mt-4 leading-relaxed text-paper/70">
            Translate Gen-Z slang into plain English. A {SITE.course} project that turns finite automata into something you can actually use.
          </p>
        </div>

        <div>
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
        </div>

        <div>
          <h2 className="font-display text-sm font-bold text-paper/50">Project</h2>
          <dl className="mt-4 space-y-2.5 text-paper/85">
            <div>
              <dt className="sr-only">Course</dt>
              <dd>{SITE.course} semester project</dd>
            </div>
            <div>
              <dt className="sr-only">Team</dt>
              <dd>{SITE.team}</dd>
            </div>
            <div>
              <dt className="sr-only">Institution</dt>
              <dd>{SITE.institution}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="border-t border-paper/10">
        <div className="container-page flex flex-col gap-2 py-6 text-sm text-paper/55 sm:flex-row sm:justify-between">
          <p>© {year} {SITE.name}. Built for academic purposes.</p>
          <p>{SITE.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
