import { History } from "lucide-react";
import { ButtonLink } from "../ui/Button";

export function HistoryEmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-ink/25 px-6 py-14 text-center" data-testid="history-empty">
      <History className="size-9 text-muted" aria-hidden />
      <p className="font-display text-xl font-bold">{filtered ? "No searches match" : "No searches yet"}</p>
      <p className="max-w-md text-sm text-muted">{filtered ? "Try a different word, or clear the filter." : "Translate something on the Translator page and it will appear here."}</p>
      {filtered ? null : (
        <ButtonLink to="/translator" variant="primary" size="sm">
          Open the Translator
        </ButtonLink>
      )}
    </div>
  );
}
