import { BrowserRouter, Route, Routes } from "react-router";
import { RootLayout } from "./components/layout/RootLayout";
import HomePage from "./pages/Home/HomePage";
import TranslatorPage from "./pages/Translator/TranslatorPage";
import DictionaryPage from "./pages/Dictionary/DictionaryPage";
import DfaLabPage from "./pages/DfaLab/DfaLabPage";
import QuizPage from "./pages/Quiz/QuizPage";
import AboutPage from "./pages/About/AboutPage";
import NotFoundPage from "./pages/NotFound/NotFoundPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<HomePage />} />
          <Route path="translator" element={<TranslatorPage />} />
          <Route path="dictionary" element={<DictionaryPage />} />
          <Route path="dfa-lab" element={<DfaLabPage />} />
          <Route path="quiz" element={<QuizPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
