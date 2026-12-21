import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { RootLayout } from "./components/layout/RootLayout";
import HomePage from "./pages/Home/HomePage";

// Home ships in the main bundle (it's the landing page with the intro); other pages load on demand.
const TranslatorPage = lazy(() => import("./pages/Translator/TranslatorPage"));
const DictionaryPage = lazy(() => import("./pages/Dictionary/DictionaryPage"));
const SlangDetailPage = lazy(() => import("./pages/Dictionary/SlangDetailPage"));
const DfaLabPage = lazy(() => import("./pages/DfaLab/DfaLabPage"));
const RegexLabPage = lazy(() => import("./pages/RegexLab/RegexLabPage"));
const HistoryPage = lazy(() => import("./pages/History/HistoryPage"));
const QuizPage = lazy(() => import("./pages/Quiz/QuizPage"));
const AboutPage = lazy(() => import("./pages/About/AboutPage"));
const NotFoundPage = lazy(() => import("./pages/NotFound/NotFoundPage"));

/** Every route of the app. Separate from the router so tests can mount it in a MemoryRouter. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route index element={<HomePage />} />
        <Route path="translator" element={<TranslatorPage />} />
        <Route path="dictionary" element={<DictionaryPage />} />
        <Route path="dictionary/:entryId" element={<SlangDetailPage />} />
        <Route path="dfa-lab" element={<DfaLabPage />} />
        <Route path="regex-lab" element={<RegexLabPage />} />
        <Route path="quiz" element={<QuizPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
