import type { LucideIcon } from "lucide-react";
import { Regex, Waypoints, Workflow } from "lucide-react";
import type { ToaConcept, ToaConceptId } from "../../data/siteContent";
import { Badge } from "../ui/Badge";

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
        <Badge tone="neutral">Planned · {concept.plannedPhase}</Badge>
      </div>
      <h3 className="mt-6 text-2xl font-bold">{concept.title}</h3>
      <p className="mt-2 leading-relaxed text-muted">{concept.description}</p>
    </article>
  );
}
