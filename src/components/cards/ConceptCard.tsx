import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, Regex, Waypoints, Workflow } from "lucide-react";
import { Link } from "react-router";
import type { ToaConcept, ToaConceptId } from "../../data/siteContent";

const icons: Record<ToaConceptId, LucideIcon> = {
  dfa: Workflow,
  regex: Regex,
  transitions: Waypoints,
};

export function ConceptCard({ concept }: { concept: ToaConcept }) {
  const Icon = icons[concept.id];
  return (
    <article className="flex h-full flex-col rounded-card border-2 border-ink bg-paper p-6 transition-[transform,box-shadow] duration-300 ease-snap hover:-translate-y-1 hover:shadow-sticker">
      <div className="flex items-center justify-between gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl border-2 border-ink bg-mint">
          <Icon className="size-6" aria-hidden />
        </span>
      </div>
      <h3 className="mt-6 text-2xl font-bold">{concept.title}</h3>
      <p className="mt-2 leading-relaxed text-muted">{concept.description}</p>
      <Link to={concept.to} className="mt-auto inline-flex items-center gap-1.5 pt-5 font-display text-sm font-bold underline-offset-4 hover:underline">
        {concept.linkLabel}
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </article>
  );
}
