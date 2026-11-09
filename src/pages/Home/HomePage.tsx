import { HeroSection } from "./HeroSection";
import { TranslatorPreviewSection } from "./TranslatorPreviewSection";
import { PopularSlangSection } from "./PopularSlangSection";
import { HowItWorksSection } from "./HowItWorksSection";
import { ToaPreviewSection } from "./ToaPreviewSection";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

export default function HomePage() {
  useDocumentTitle();
  return (
    <>
      <HeroSection />
      <TranslatorPreviewSection />
      <PopularSlangSection />
      <HowItWorksSection />
      <ToaPreviewSection />
    </>
  );
}
