import { PageHeader } from "../../components/layout/PageHeader";
import { TranslatorPanel } from "../../components/translator/TranslatorPanel";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

export default function TranslatorPage() {
  useDocumentTitle("Translator");
  return (
    <>
      <PageHeader
        surface="mint"
        title="Translator"
        description="Type the message that left you on read. SlangVerse turns it into plain English and shows you every slang term it found."
      />
      <section aria-label="Translator" className="container-page mt-6">
        <TranslatorPanel variant="full" />
      </section>
    </>
  );
}
