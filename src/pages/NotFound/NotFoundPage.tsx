import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "../../components/ui/Button";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

export default function NotFoundPage() {
  useDocumentTitle("Not found");
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-start justify-center py-20">
      <p className="font-display font-bold text-muted">404 · rejected state</p>
      <h1 className="mt-3 font-poster text-[clamp(4rem,14vw,9rem)] leading-[0.85] font-normal tracking-wide">This page is not it.</h1>
      <p className="mt-4 max-w-md text-lg text-muted">The automaton read your URL and landed nowhere. Let's get you back.</p>
      <ButtonLink to="/" className="mt-8" size="lg" icon={<ArrowLeft className="size-5" aria-hidden />}>
        Back home
      </ButtonLink>
    </section>
  );
}
